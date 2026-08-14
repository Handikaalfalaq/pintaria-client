// Gameplay sisi HP siswa — mode Sharing/Bergiliran (1 device, beberapa
// siswa bergantian) — docs/PRD.md §5.3.1, §6B.1. Rotasi giliran murni logic
// frontend/session (bukan perubahan struktur data backend, docs/PRD.md
// §5.4) — setiap anggota roster tetap punya `sesiPesertaId` sendiri, jadi
// skor tetap tercatat akurat per siswa.

import { useEffect, useRef, useState } from 'react'
import { api } from '../../../lib/api'
import { gameApi, type SoalAktifResponse, type HasilResponse } from '../../../lib/gameApi'
import { subscribeSesiRealtime } from '../../../lib/realtime'

export type RosterMember = { sesiPesertaId: string; nama: string; teamId: string | null; namaTeam: string | null }

type Props = {
  token: string
  sesiId: string
  roster: RosterMember[]
  realtimeToken: string
}

type Phase =
  | { kind: 'menunggu' }
  | { kind: 'dijeda' }
  | { kind: 'giliran-mulai'; soal: SoalAktifResponse }
  | { kind: 'soal'; soal: SoalAktifResponse; sisaDetik: number }
  | { kind: 'terkirim'; benar: boolean; poin: number }
  | { kind: 'waktu-habis' }
  | { kind: 'terputus' }
  | { kind: 'selesai'; hasil: HasilResponse }

export function SiswaGameplaySharing({ token, sesiId, roster, realtimeToken }: Props) {
  const [giliranIndex, setGiliranIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>({ kind: 'menunggu' })
  const lastUrutanRef = useRef<number | null>(null)
  const wasDisconnectedRef = useRef(false)

  const pemainSekarang = roster[giliranIndex % roster.length]

  useEffect(() => {
    const unsubscribe = subscribeSesiRealtime(sesiId, realtimeToken, {
      onChange: (table, payload) => {
        if (table === 'sesi_game') {
          handleSesiChange(payload.new as Record<string, unknown>)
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
    if (status === 'berlangsung' && soalAktifUrutan != null && soalAktifUrutan !== lastUrutanRef.current) {
      // Ronde baru = giliran siswa berikutnya dalam roster device ini.
      if (lastUrutanRef.current !== null) {
        setGiliranIndex((i) => i + 1)
      }
      lastUrutanRef.current = soalAktifUrutan
      muatSoalUntukGiliran()
    }
  }

  async function muatSoalUntukGiliran() {
    try {
      const soal = await gameApi.soalAktif(token)
      setPhase({ kind: 'giliran-mulai', soal })
    } catch {
      setPhase({ kind: 'terputus' })
    }
  }

  async function reconcile() {
    try {
      const info = await api.get<{ status: 'menunggu' | 'berlangsung' | 'selesai' }>(`/sesi/${token}`)
      if (info.status === 'selesai') {
        const hasil = await gameApi.hasilPublik(sesiId)
        setPhase({ kind: 'selesai', hasil })
      } else if (info.status === 'berlangsung') {
        muatSoalUntukGiliran()
      } else {
        setPhase({ kind: 'menunggu' })
      }
    } catch {
      setPhase({ kind: 'terputus' })
    }
  }

  function mulaiMenjawab() {
    if (phase.kind !== 'giliran-mulai') return
    const habisAt = new Date(phase.soal.soalMulaiAt).getTime() + phase.soal.durasiDetik * 1000
    const sisa = Math.max(0, Math.round((habisAt - Date.now()) / 1000))
    if (sisa <= 0) {
      setPhase({ kind: 'waktu-habis' })
      return
    }
    setPhase({ kind: 'soal', soal: phase.soal, sisaDetik: sisa })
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
    try {
      const hasil = await gameApi.jawab(token, pemainSekarang.sesiPesertaId, pilihan)
      setPhase({ kind: 'terkirim', benar: hasil.benar, poin: hasil.poinDidapat })
    } catch {
      setPhase({ kind: 'waktu-habis' })
    }
  }

  const berikutnya = roster[(giliranIndex + 1) % roster.length]

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      {phase.kind === 'menunggu' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
          <h3 style={{ margin: 0 }}>Siap main bareng! 👋</h3>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>{roster.map((r) => r.nama).join(', ')}</p>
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

      {phase.kind === 'giliran-mulai' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
          <div style={{ fontSize: 12, fontFamily: 'Space Mono, monospace', color: 'var(--ink-soft)', textTransform: 'uppercase' }}>Sekarang giliran</div>
          <h2 style={{ margin: 0 }}>{pemainSekarang.nama.toUpperCase()}</h2>
          {pemainSekarang.namaTeam && <span className="pill merah" style={{ margin: '0 auto' }}>{pemainSekarang.namaTeam}</span>}
          <button className="btn-fun gold" style={{ marginTop: 8 }} onClick={mulaiMenjawab}>MULAI MENJAWAB 🚀</button>
        </div>
      )}

      {phase.kind === 'soal' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span className="pill merah">{pemainSekarang.nama} · SOAL {phase.soal.urutan}/{phase.soal.totalSoal}</span>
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

      {(phase.kind === 'terkirim' || phase.kind === 'waktu-habis') && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
          <div style={{ fontSize: 44 }}>{phase.kind === 'terkirim' && phase.benar ? '🎉' : phase.kind === 'waktu-habis' ? '⏰' : '😅'}</div>
          <h2 style={{ margin: 0 }}>SELESAI!</h2>
          {phase.kind === 'terkirim' && (
            <div className={`pill ${phase.benar ? 'hijau' : 'merah'}`} style={{ margin: '6px auto', fontSize: 14 }}>
              Jawaban: {phase.benar ? 'BENAR' : 'BELUM TEPAT'} {phase.benar && `+${phase.poin} poin`}
            </div>
          )}
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5, marginTop: 10 }}>👋 Serahkan HP ke temanmu</p>
          {roster.length > 1 && (
            <div style={{ background: '#fff', borderRadius: 14, padding: 12, marginTop: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--ink-soft)', fontFamily: 'Space Mono, monospace', textTransform: 'uppercase' }}>Selanjutnya</div>
              <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 18 }}>{berikutnya.nama}</div>
            </div>
          )}
          <p style={{ color: 'var(--ink-soft)', fontSize: 12.5, marginTop: 8 }}>Menunggu ronde berikutnya dari guru...</p>
        </div>
      )}

      {phase.kind === 'terputus' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
          <div style={{ fontSize: 44 }}>📡</div>
          <h3 style={{ margin: 0 }}>Koneksi terputus</h3>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>Jangan khawatir, jawaban dan skor tetap aman!</p>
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
        </div>
      )}
    </div>
  )
}
