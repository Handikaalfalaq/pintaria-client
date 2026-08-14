// Gameplay sisi HP siswa — docs/PRD.md §5.6 (daftar state wajib), §6A.1
// (satu soal untuk semua), §6A.6 (skor otoritatif dari server), §11.1
// (pembahasan setelah ronde). Terisolasi dari state platform (TECH_SPEC §4)
// — hanya menerima props dari JoinPage.

import { useEffect, useRef, useState } from 'react'
import { api } from '../../../lib/api'
import { gameApi, type SoalAktifResponse, type HasilResponse } from '../../../lib/gameApi'
import { subscribeSesiRealtime } from '../../../lib/realtime'

type Props = {
  token: string
  sesiId: string
  sesiPesertaId: string
  namaSiswa: string
  initialTeamId: string | null
  initialNamaTeam: string | null
  realtimeToken: string
}

type Phase =
  | { kind: 'menunggu' }
  | { kind: 'dijeda' }
  | { kind: 'soal'; soal: SoalAktifResponse; sisaDetik: number }
  | { kind: 'terkirim'; benar: boolean; poin: number }
  | { kind: 'waktu-habis' }
  | { kind: 'pembahasan'; jawabanBenar: string }
  | { kind: 'terputus' }
  | { kind: 'selesai'; hasil: HasilResponse }

const TEAM_WARNA: Record<string, string> = {
  Merah: 'merah', Biru: 'biru', Hijau: 'hijau', Kuning: 'gold', Ungu: 'biru', Oranye: 'amber',
}

export function SiswaGameplay({ token, sesiId, sesiPesertaId, namaSiswa, initialTeamId, initialNamaTeam, realtimeToken }: Props) {
  const [teamId, setTeamId] = useState(initialTeamId)
  const [teamNames, setTeamNames] = useState<Record<string, string>>(
    initialTeamId && initialNamaTeam ? { [initialTeamId]: initialNamaTeam } : {},
  )
  const [phase, setPhase] = useState<Phase>({ kind: 'menunggu' })
  const [skorTerkini, setSkorTerkini] = useState(0)
  const lastUrutanRef = useRef<number | null>(null)
  const sudahJawabRef = useRef<Set<number>>(new Set())

  const namaTeam = teamId ? (teamNames[teamId] ?? null) : null
  const wasDisconnectedRef = useRef(false)

  useEffect(() => {
    const unsubscribe = subscribeSesiRealtime(sesiId, realtimeToken, {
      trackSelf: { sesiPesertaId, nama: namaSiswa },
      onChange: (table, payload) => {
        const row = payload.new as Record<string, unknown>
        if (table === 'sesi_game') {
          handleSesiChange(row)
        } else if (table === 'sesi_peserta' && row.id === sesiPesertaId) {
          if (typeof row.team_id === 'string') setTeamId(row.team_id)
          if (typeof row.skor_individu === 'number') setSkorTerkini(row.skor_individu)
        } else if (table === 'sesi_team' && typeof row.id === 'string' && typeof row.nama_team === 'string') {
          setTeamNames((prev) => ({ ...prev, [row.id as string]: row.nama_team as string }))
        }
      },
      onStatus: (status) => {
        if (status === 'SUBSCRIBED' && wasDisconnectedRef.current) {
          wasDisconnectedRef.current = false
          reconcile()
        } else if (status !== 'SUBSCRIBED') {
          wasDisconnectedRef.current = true
          setPhase((prev) => (prev.kind === 'selesai' ? prev : { kind: 'terputus' }))
        }
      },
    })
    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sesiId])

  // Polling cadangan (di luar realtime) — realtime adalah percepatan, bukan
  // satu-satunya jalur sinkron, supaya gameplay tetap jalan walau koneksi
  // realtime lambat/gagal connect (docs/PRD.md §5.5).
  const phaseRef = useRef(phase)
  useEffect(() => {
    phaseRef.current = phase
  }, [phase])
  useEffect(() => {
    const interval = setInterval(() => {
      if (phaseRef.current.kind !== 'selesai') reconcile()
    }, 5000)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // docs/PRD.md §5.5 — siswa yang reconnect melanjutkan dari state terakhir, bukan mengulang dari awal.
  // Kalau fase sekarang sudah mencerminkan ronde aktif (soal/terkirim/waktu-habis/dijeda),
  // JANGAN timpa — muatSoalAktif() akan salah menganggap sudah-jawab = benar:false dan
  // menghapus feedback "BENAR! +10 poin" yang sedang tampil. Hanya re-fetch kalau state
  // kita benar-benar basi (menunggu/terputus).
  async function reconcile() {
    try {
      const info = await api.get<{ status: 'menunggu' | 'berlangsung' | 'selesai' }>(`/sesi/${token}`)
      if (info.status === 'selesai') {
        if (phaseRef.current.kind !== 'selesai') {
          const hasil = await gameApi.hasilPublik(sesiId)
          setPhase({ kind: 'selesai', hasil })
        }
      } else if (info.status === 'berlangsung') {
        if (phaseRef.current.kind === 'menunggu' || phaseRef.current.kind === 'terputus') {
          muatSoalAktif()
        }
      } else {
        setPhase({ kind: 'menunggu' })
      }
    } catch {
      setPhase({ kind: 'terputus' })
    }
  }

  function handleSesiChange(row: Record<string, unknown>) {
    const status = row.status as string
    const isPaused = row.is_paused as boolean
    const soalAktifUrutan = row.soal_aktif_urutan as number | null

    if (status === 'selesai') {
      gameApi.hasilPublik(sesiId).then((hasil) => setPhase({ kind: 'selesai', hasil })).catch(() => {})
      return
    }
    if (isPaused) {
      setPhase({ kind: 'dijeda' })
      return
    }
    if (status === 'berlangsung' && soalAktifUrutan != null) {
      if (soalAktifUrutan !== lastUrutanRef.current) {
        lastUrutanRef.current = soalAktifUrutan
        muatSoalAktif()
      }
    }
  }

  async function muatSoalAktif() {
    try {
      const soal = await gameApi.soalAktif(token)
      const habisAt = new Date(soal.soalMulaiAt).getTime() + soal.durasiDetik * 1000
      const sisa = Math.max(0, Math.round((habisAt - Date.now()) / 1000))
      if (sudahJawabRef.current.has(soal.urutan)) {
        setPhase({ kind: 'terkirim', benar: false, poin: 0 })
      } else if (sisa <= 0) {
        setPhase({ kind: 'waktu-habis' })
      } else {
        setPhase({ kind: 'soal', soal, sisaDetik: sisa })
      }
    } catch {
      setPhase({ kind: 'terputus' })
    }
  }

  useEffect(() => {
    if (phase.kind !== 'soal') return
    if (phase.sisaDetik <= 0) {
      setPhase({ kind: 'waktu-habis' })
      return
    }
    const t = setTimeout(() => setPhase({ kind: 'soal', soal: phase.soal, sisaDetik: phase.sisaDetik - 1 }), 1000)
    return () => clearTimeout(t)
  }, [phase])

  async function jawab(pilihan: string) {
    if (phase.kind !== 'soal') return
    sudahJawabRef.current.add(phase.soal.urutan)
    try {
      const hasil = await gameApi.jawab(token, sesiPesertaId, pilihan)
      setSkorTerkini(hasil.skorIndividuTerkini)
      setPhase({ kind: 'terkirim', benar: hasil.benar, poin: hasil.poinDidapat })
    } catch {
      setPhase({ kind: 'waktu-habis' })
    }
  }

  const warna = namaTeam ? TEAM_WARNA[namaTeam.replace('Tim ', '')] ?? 'merah' : 'merah'

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      {namaTeam && (
        <div className={`pill ${warna}`} style={{ margin: '0 auto 10px' }}>
          {namaTeam}
        </div>
      )}

      {phase.kind === 'menunggu' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
          <h3 style={{ margin: 0 }}>Halo, {namaSiswa}! 👋</h3>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>Menunggu guru memulai permainan...</p>
          <div style={{ fontSize: 28 }}>⏳</div>
        </div>
      )}

      {phase.kind === 'dijeda' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
          <div style={{ fontSize: 44 }}>⏸</div>
          <h3 style={{ margin: 0 }}>Dijeda oleh guru</h3>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>Mohon tunggu sebentar ya.</p>
        </div>
      )}

      {phase.kind === 'soal' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span className={`pill ${warna}`}>SOAL {phase.soal.urutan}/{phase.soal.totalSoal}</span>
            <span className="mono" style={{ background: 'var(--ink)', color: '#fff', padding: '4px 12px', borderRadius: 999, fontSize: 12 }}>
              ⏱ {String(phase.sisaDetik).padStart(2, '0')}
            </span>
          </div>
          <div style={{ background: 'linear-gradient(160deg,var(--merah),var(--merah-deep))', color: '#fff', borderRadius: 20, padding: 20, textAlign: 'center', margin: '10px 0' }}>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontSize: 30, fontWeight: 800 }}>{phase.soal.pertanyaan}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, flex: 1 }}>
            {(phase.soal.opsiJawaban ?? []).map((opsi) => (
              <button
                key={opsi}
                onClick={() => jawab(opsi)}
                style={{ background: '#fff', border: 'none', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 20, boxShadow: '0 4px 0 #E5D9C3', cursor: 'pointer', minHeight: 64 }}
              >
                {opsi}
              </button>
            ))}
          </div>
        </>
      )}

      {phase.kind === 'terkirim' && phase.benar && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
          <div style={{ fontSize: 56 }}>🎉</div>
          <h1 style={{ margin: 0, color: 'var(--hijau-deep)' }}>BENAR!</h1>
          <div className="pill hijau" style={{ margin: '0 auto', fontSize: 16, padding: '8px 20px' }}>+{phase.poin} poin ⚡</div>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13, marginTop: 8 }}>Skor kamu sekarang: {skorTerkini}</p>
        </div>
      )}

      {phase.kind === 'terkirim' && !phase.benar && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
          <div style={{ fontSize: 48 }}>😅</div>
          <h2 style={{ margin: 0, color: 'var(--amber-deep)' }}>BELUM TEPAT</h2>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>Pembahasan muncul setelah ronde ini selesai.</p>
        </div>
      )}

      {phase.kind === 'waktu-habis' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
          <div style={{ fontSize: 44 }}>⏰</div>
          <h2 style={{ margin: 0, color: 'var(--biru-deep)' }}>WAKTUNYA HABIS!</h2>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>Tidak apa-apa, lanjut soal berikutnya!</p>
        </div>
      )}

      {phase.kind === 'terputus' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
          <div style={{ fontSize: 44 }}>📡</div>
          <h3 style={{ margin: 0 }}>Koneksi terputus</h3>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>Jangan khawatir, jawaban dan skormu tetap aman!</p>
          <button className="btn-fun biru" onClick={reconcile}>Coba Lagi</button>
        </div>
      )}

      {phase.kind === 'selesai' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink-soft)' }}>GAME SELESAI!</div>
          <div style={{ fontSize: 54 }}>🏆</div>
          {phase.hasil.rankingTim[0] && (
            <h2 style={{ margin: 0 }}>
              {phase.hasil.seriTim ? '🤝 SERI' : `${phase.hasil.rankingTim.find((t) => t.ranking === 1)?.namaTeam} Menang!`}
            </h2>
          )}
          {(() => {
            const posisiku = phase.hasil.rankingIndividu.findIndex((r) => r.nama === namaSiswa) + 1
            return posisiku > 0 ? (
              <div style={{ fontSize: 13, color: 'var(--ink-soft)' }}>
                Kamu di posisi <b>#{posisiku}</b> individu {posisiku === 1 ? '🥇' : posisiku === 2 ? '🥈' : posisiku === 3 ? '🥉' : ''}
              </div>
            ) : null
          })()}
        </div>
      )}
    </div>
  )
}
