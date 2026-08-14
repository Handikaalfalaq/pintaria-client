// Layar host (proyektor/TV kelas) — docs/PRD.md §6A.1, §6A.3, §11,
// docs/pintaria-game-experience.html (prototype visual acuan).

import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { gameApi, type SesiDetailResponse, type SoalAktifResponse, type HasilResponse } from '../../lib/gameApi'
import { subscribeSesiRealtime, type PresenceInfo } from '../../lib/realtime'

const WARNA_HEX: Record<string, string> = {
  Merah: 'var(--merah-deep)', Biru: 'var(--biru-deep)', Hijau: 'var(--hijau-deep)',
  Kuning: 'var(--gold-deep)', Ungu: 'var(--ungu-deep)', Oranye: 'var(--amber-deep)',
}

function warnaTeam(nama: string) {
  return WARNA_HEX[nama.replace('Tim ', '')] ?? 'var(--merah-deep)'
}

type Phase = 'lobby' | 'countdown' | 'gameplay' | 'pembahasan' | 'selesai'

export function HostSesiPage() {
  const { id } = useParams<{ id: string }>()
  const sesiId = id!
  const [detail, setDetail] = useState<SesiDetailResponse | null>(null)
  const [phase, setPhase] = useState<Phase>('lobby')
  const [soal, setSoal] = useState<SoalAktifResponse | null>(null)
  const [sisaDetik, setSisaDetik] = useState(0)
  const [pembahasanTeks, setPembahasanTeks] = useState<{ pertanyaan: string; jawabanBenar: string } | null>(null)
  const [hasil, setHasil] = useState<HasilResponse | null>(null)
  const lastUrutanRef = useRef<number | null>(null)
  const advancingRef = useRef(false)
  const finishedRef = useRef(false)
  const [toasts, setToasts] = useState<{ id: string; text: string; warna: boolean }[]>([])

  function pushToast(text: string, warna = false) {
    const id = crypto.randomUUID()
    setToasts((prev) => [...prev, { id, text, warna }])
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000)
  }

  const muatDetail = async () => {
    const d = await gameApi.detail(sesiId)
    setDetail(d)
    return d
  }

  // Realtime (Supabase Postgres Changes) adalah *pelengkap* untuk auto-sync —
  // tiap aksi guru tetap proaktif refresh+handleStatus sendiri di sini,
  // supaya UI tidak macet kalau realtime lambat/putus (docs/PRD.md §5.5).
  const refresh = async () => {
    const d = await muatDetail()
    handleStatus(d)
    return d
  }

  // docs/PRD.md §6B.2 — recovery kalau host reload di tengah sesi: fetch state
  // terkini lalu langsung tentukan fase yang tepat (bukan mulai dari lobby lagi).
  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sesiId])

  useEffect(() => {
    if (!detail?.sesi.realtimeToken) return
    // docs/PRD.md §5.5 — bedakan "bergabung" (pertama kali) vs "kembali" (reconnect).
    const pernahTerlihat = new Set<string>()
    const unsubscribe = subscribeSesiRealtime(sesiId, detail.sesi.realtimeToken, {
      onChange: (table) => {
        if (table === 'sesi_peserta' || table === 'sesi_team' || table === 'sesi_game') {
          muatDetail().then((d) => handleStatus(d))
        }
      },
      onPresenceJoin: (p: PresenceInfo) => {
        if (pernahTerlihat.has(p.sesiPesertaId)) {
          pushToast(`🟢 ${p.nama} kembali`)
        } else {
          pernahTerlihat.add(p.sesiPesertaId)
          pushToast(`🎉 ${p.nama} bergabung!`)
        }
      },
      onPresenceLeave: (p: PresenceInfo) => pushToast(`⚠️ ${p.nama} terputus — skornya tetap aman`, true),
    })
    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.sesi.realtimeToken])

  function handleStatus(d: SesiDetailResponse) {
    if (d.sesi.status === 'selesai') {
      if (!finishedRef.current) {
        finishedRef.current = true
        gameApi.hasilPublik(sesiId).then((h) => {
          setHasil(h)
          setPhase('selesai')
        })
      }
      return
    }
    if (d.sesi.status === 'berlangsung' && d.sesi.soalAktifUrutan != null) {
      if (d.sesi.soalAktifUrutan !== lastUrutanRef.current) {
        lastUrutanRef.current = d.sesi.soalAktifUrutan
        advancingRef.current = false
        setPhase('gameplay')
        muatSoal(d.sesi.token)
      }
    }
  }

  async function muatSoal(token: string) {
    const soalData = await gameApi.soalAktif(token)
    applySoal(soalData)
  }

  function applySoal(s: SoalAktifResponse) {
    setSoal(s)
    const habisAt = new Date(s.soalMulaiAt).getTime() + s.durasiDetik * 1000
    setSisaDetik(Math.max(0, Math.round((habisAt - Date.now()) / 1000)))
  }

  useEffect(() => {
    if (phase !== 'gameplay' || !soal) return
    if (sisaDetik <= 0) {
      tutupRonde()
      return
    }
    const t = setTimeout(() => setSisaDetik((s) => s - 1), 1000)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, soal, sisaDetik])

  async function tutupRonde() {
    if (advancingRef.current || !soal || !detail) return
    advancingRef.current = true
    const p = await gameApi.pembahasan(detail.sesi.token, soal.urutan).catch(() => null)
    setPembahasanTeks(p)
    setPhase('pembahasan')
    setTimeout(async () => {
      await gameApi.rondeBerikutnya(sesiId)
      await refresh()
    }, 5000)
  }

  const [mulaiError, setMulaiError] = useState<string | null>(null)

  const mulai = async () => {
    // docs/PRD.md §6A.4 — mode manual: peringatan non-blocking jika selisih > 1, tapi
    // tetap wajib seluruh peserta sudah ditugaskan ke tim (backend menolak jika belum).
    if (detail && detail.sesi.metodePembagian === 'manual') {
      const jumlahAnggota = detail.teams.map((t) => t.anggota.length)
      const selisih = Math.max(...jumlahAnggota) - Math.min(...jumlahAnggota)
      if (selisih > 1) {
        const lanjut = window.confirm(
          `Selisih jumlah anggota antar tim lebih dari 1 (${jumlahAnggota.join(' vs ')}). Tetap mulai?`,
        )
        if (!lanjut) return
      }
    }
    setMulaiError(null)
    try {
      await gameApi.mulaiRonde(sesiId)
      setPhase('countdown')
      setTimeout(() => refresh(), 1500)
    } catch {
      setMulaiError('Gagal memulai — pastikan semua peserta sudah ditugaskan ke tim.')
    }
  }

  const assignTeam = async (pesertaId: string, teamId: string) => {
    await gameApi.assignTeam(sesiId, pesertaId, teamId)
    muatDetail()
  }

  if (!detail) {
    return <div className="center-text" style={{ marginTop: 80 }}>Memuat sesi...</div>
  }

  return (
    <div style={{ minHeight: '100vh', padding: 24 }}>
      <div style={{ position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 50, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
        {toasts.map((t) => (
          <div key={t.id} style={{ background: t.warna ? 'var(--merah-deep)' : 'var(--ink)', color: '#fff', padding: '10px 18px', borderRadius: 999, fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap' }}>
            {t.text}
          </div>
        ))}
      </div>
      <div style={{ maxWidth: 900, margin: '0 auto', background: 'linear-gradient(160deg,#FFF3DC,#FFE3EE)', borderRadius: 20, padding: 32, minHeight: 500 }}>
        {phase === 'lobby' && <Lobby detail={detail} onMulai={mulai} onAssignTeam={assignTeam} error={mulaiError} />}
        {phase === 'countdown' && (
          <div className="center-text" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: 400 }}>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 120, color: 'var(--merah)' }}>3</div>
          </div>
        )}
        {phase === 'gameplay' && soal && <Gameplay detail={detail} soal={soal} sisaDetik={sisaDetik} sesiId={sesiId} onRefresh={refresh} />}
        {phase === 'pembahasan' && pembahasanTeks && (
          <div className="center-text">
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 20, marginBottom: 14 }}>📖 Pembahasan</div>
            <div style={{ background: '#fff', borderRadius: 18, padding: 20, maxWidth: 460, margin: '0 auto', textAlign: 'left' }}>
              <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 20, marginBottom: 8 }}>{pembahasanTeks.pertanyaan}</div>
              <div style={{ fontSize: 14, color: 'var(--hijau-deep)', fontWeight: 700 }}>Jawaban: {pembahasanTeks.jawabanBenar}</div>
            </div>
            <div style={{ marginTop: 16, fontSize: 13, color: 'var(--ink-soft)' }}>Lanjut ke soal berikutnya sebentar lagi...</div>
          </div>
        )}
        {phase === 'selesai' && hasil && <Hasil hasil={hasil} />}
      </div>
    </div>
  )
}

function Lobby({ detail, onMulai, onAssignTeam, error }: {
  detail: SesiDetailResponse
  onMulai: () => void
  onAssignTeam: (pesertaId: string, teamId: string) => void
  error: string | null
}) {
  const totalPeserta = detail.teams.reduce((n, t) => n + t.anggota.length, 0) + detail.pesertaTanpaTim.length
  const manual = detail.sesi.metodePembagian === 'manual'
  const belumLengkap = manual && detail.pesertaTanpaTim.length > 0

  return (
    <div>
      <div className="center-text">
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 15, color: 'var(--merah-deep)' }}>🪢 PINTARIA</div>
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 22, margin: '4px 0 18px' }}>TARIK TAMBANG MATEMATIKA</div>
        <div style={{ fontSize: 12, fontFamily: 'Space Mono, monospace', color: 'var(--ink-soft)', textTransform: 'uppercase' }}>Join Code</div>
        <div style={{ fontFamily: 'Space Mono, monospace', fontWeight: 700, fontSize: 52, letterSpacing: '.15em', margin: '4px 0 20px' }}>{detail.sesi.token}</div>
      </div>

      {manual && detail.pesertaTanpaTim.length > 0 && (
        <div style={{ background: '#fff', borderRadius: 18, padding: 14, marginBottom: 16 }}>
          <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 13, marginBottom: 8 }}>
            ⚠️ Belum ditugaskan ke tim ({detail.pesertaTanpaTim.length})
          </div>
          {detail.pesertaTanpaTim.map((p) => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 4px', fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 14 }}>
              {p.nama}
              <div style={{ display: 'flex', gap: 6 }}>
                {detail.teams.map((t) => (
                  <button key={t.id} className="btn-outline" style={{ width: 'auto', padding: '4px 10px', fontSize: 12, color: warnaTeam(t.namaTeam) }}
                    onClick={() => onAssignTeam(p.id, t.id)}>
                    {t.namaTeam}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(detail.teams.length, 3)}, 1fr)`, gap: 16 }}>
        {detail.teams.map((t) => (
          <div key={t.id} style={{ background: '#fff', borderRadius: 18, padding: 14 }}>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 13, color: warnaTeam(t.namaTeam), marginBottom: 8 }}>
              {t.namaTeam} <span style={{ fontWeight: 400, color: 'var(--ink-soft)' }}>({t.anggota.length})</span>
            </div>
            {t.anggota.map((a) => (
              <div key={a.id} style={{ padding: '6px 4px', fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 14 }}>
                {a.nama} <span style={{ color: 'var(--hijau-deep)' }}>●</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="center-text" style={{ marginTop: 20 }}>
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, color: 'var(--hijau-deep)', marginBottom: 12 }}>
          🟢 {totalPeserta} siswa terhubung
        </div>
        {error && <p className="error-text" style={{ marginBottom: 10 }}>{error}</p>}
        <button className="btn-fun merah" style={{ maxWidth: 260, margin: '0 auto' }} onClick={onMulai} disabled={totalPeserta === 0 || belumLengkap}>
          Mulai! 🚀
        </button>
        {belumLengkap && (
          <p style={{ fontSize: 12, color: 'var(--ink-soft)', marginTop: 8 }}>Tugaskan semua peserta ke tim dulu sebelum mulai.</p>
        )}
      </div>
    </div>
  )
}

function Gameplay({ detail, soal, sisaDetik, sesiId, onRefresh }: {
  detail: SesiDetailResponse
  soal: SoalAktifResponse
  sisaDetik: number
  sesiId: string
  onRefresh: () => void
}) {
  const teams = detail.teams
  const totalSkor = teams.reduce((n, t) => n + t.totalSkor, 0)
  const posisi = totalSkor === 0 ? 50 : (teams[0]?.totalSkor ?? 0) * 100 / totalSkor

  const jeda = async () => { await gameApi.jeda(sesiId); onRefresh() }
  const lanjutkan = async () => { await gameApi.lanjutkan(sesiId); onRefresh() }

  return (
    <div>
      <div className="center-text" style={{ marginBottom: 6 }}>
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 13, letterSpacing: '.05em', color: 'var(--ink-soft)' }}>🪢 TARIK TAMBANG MATEMATIKA</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 28, marginBottom: 4, flexWrap: 'wrap' }}>
        {teams.map((t) => (
          <div key={t.id} style={{ textAlign: 'center' }}>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 16, color: warnaTeam(t.namaTeam) }}>{t.namaTeam}</div>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 48, lineHeight: 1, color: warnaTeam(t.namaTeam) }}>{t.totalSkor}</div>
          </div>
        ))}
      </div>
      {teams.length === 2 ? (
        <div style={{ height: 26, borderRadius: 999, position: 'relative', background: 'repeating-linear-gradient(135deg,#F0D8A8 0 8px,#E0BE80 8px 16px)', margin: '20px 0' }}>
          <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, borderRadius: 999, width: `${posisi}%`, background: 'repeating-linear-gradient(135deg,var(--merah) 0 8px,var(--merah-deep) 8px 16px)' }} />
          <div style={{ position: 'absolute', top: '50%', left: `${posisi}%`, width: 34, height: 34, borderRadius: '50%', background: '#fff', border: '3px solid var(--ink)', transform: 'translate(-50%,-50%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🪢</div>
        </div>
      ) : (
        // docs/PRD.md §6A.3 — >2 tim: progress bar per tim relatif terhadap skor tertinggi.
        <div style={{ margin: '20px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {teams.map((t) => {
            const maxSkor = Math.max(...teams.map((x) => x.totalSkor), 1)
            const pct = (t.totalSkor / maxSkor) * 100
            return (
              <div key={t.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 90, fontSize: 12, fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, color: warnaTeam(t.namaTeam) }}>{t.namaTeam}</span>
                <div style={{ flex: 1, height: 16, borderRadius: 999, background: '#F0E6D2', position: 'relative' }}>
                  <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, borderRadius: 999, width: `${pct}%`, background: warnaTeam(t.namaTeam) }} />
                </div>
              </div>
            )
          })}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '14px 0 10px' }}>
        <span className="pill merah">SOAL {soal.urutan}/{soal.totalSoal}</span>
        <span className="mono" style={{ background: 'var(--ink)', color: '#fff', padding: '5px 14px', borderRadius: 999, fontSize: 13 }}>⏱ {String(sisaDetik).padStart(2, '0')}</span>
      </div>
      <div style={{ background: 'linear-gradient(160deg,var(--ink),#0E1420)', borderRadius: 18, padding: 20, color: '#fff', textAlign: 'center', marginBottom: 8 }}>
        <div style={{ fontSize: 11, opacity: 0.7, fontFamily: 'Space Mono, monospace', textTransform: 'uppercase' }}>Soal untuk semua — siapa cepat &amp; tepat, bantu timnya!</div>
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontSize: 32, fontWeight: 800, marginTop: 4 }}>{soal.pertanyaan}</div>
      </div>
      <div className="center-text" style={{ marginTop: 12 }}>
        {detail.sesi.isPaused ? (
          <button className="btn-outline" style={{ maxWidth: 200, margin: '0 auto' }} onClick={lanjutkan}>▶ Lanjutkan</button>
        ) : (
          <button className="btn-outline" style={{ maxWidth: 200, margin: '0 auto' }} onClick={jeda}>⏸ Jeda</button>
        )}
      </div>
    </div>
  )
}

function Hasil({ hasil }: { hasil: HasilResponse }) {
  const pemenang = hasil.rankingTim.find((t) => t.ranking === 1)
  return (
    <div className="center-text">
      <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 16, color: 'var(--ink-soft)' }}>🎉 GAME SELESAI! 🎉</div>
      <div style={{ fontSize: 64, margin: '6px 0' }}>🏆</div>
      <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 28, color: 'var(--merah-deep)' }}>
        {hasil.seriTim ? '🤝 SERI' : `${pemenang?.namaTeam} MENANG`}
      </div>
      {!hasil.seriTim && <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 18, margin: '6px 0 18px' }}>{pemenang?.totalSkor} POIN</div>}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 18, marginBottom: 10 }}>
        {hasil.rankingIndividu.slice(0, 3).map((r, i) => (
          <div key={r.siswaId}>
            {i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 13 }}>{r.nama}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
