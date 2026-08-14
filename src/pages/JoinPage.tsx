// Alur join siswa lewat token — docs/PRD.md §5.2, §5.6. Generik lintas
// game (sesi_game generik — DATABASE_SCHEMA.md §3): halaman ini hanya
// menangani token+pilih nama, lalu menyerahkan ke komponen game spesifik
// (components/games/tarik-tambang/SiswaGameplay*) — TECH_SPEC §4.
//
// Mode Sharing/Bergiliran (docs/PRD.md §5.3.1): kalau sesi dibuat dengan
// mode_device='sharing', setelah join pertama device menawarkan "tambah
// teman" (siswa lain pilih nama di device yang sama) sebelum mulai main
// bareng lewat SiswaGameplaySharing.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../lib/api'
import { SiswaGameplay } from '../components/games/tarik-tambang/SiswaGameplay'
import { SiswaGameplaySharing, type RosterMember } from '../components/games/tarik-tambang/SiswaGameplaySharing'

type SesiStatus = 'menunggu' | 'berlangsung' | 'selesai'

type SesiInfo = { sesiId: string; namaKelas: string; status: SesiStatus; modeDevice: string | null }
type SiswaOption = { siswaId: string; nama: string; sudahDipakai: boolean }
type JoinResult = { sesiPesertaId: string; teamId: string | null; namaTeam: string | null; realtimeToken: string }

type Step =
  | { kind: 'kode' }
  | { kind: 'loading-validasi' }
  | { kind: 'kode-salah' }
  | { kind: 'sudah-berakhir' }
  | { kind: 'sudah-dimulai' } // status berlangsung — tidak menerima peserta baru (PRD §6A.4)
  | { kind: 'pilih-nama'; sesi: SesiInfo; siswaList: SiswaOption[]; roster: RosterMember[] }
  | { kind: 'nama-dipakai'; sesi: SesiInfo; siswaList: SiswaOption[]; roster: RosterMember[] }
  | { kind: 'kumpul-teman'; sesi: SesiInfo; roster: RosterMember[]; realtimeToken: string }
  | { kind: 'gameplay'; sesi: SesiInfo; namaSiswa: string; join: JoinResult }
  | { kind: 'gameplay-sharing'; sesi: SesiInfo; roster: RosterMember[]; realtimeToken: string }

export function JoinPage() {
  const [token, setToken] = useState('')
  const [step, setStep] = useState<Step>({ kind: 'kode' })

  const submitToken = async () => {
    const trimmed = token.trim().toUpperCase()
    if (!trimmed) return
    setStep({ kind: 'loading-validasi' })
    try {
      const sesi = await api.get<SesiInfo>(`/sesi/${trimmed}`)
      if (sesi.status === 'selesai') {
        setStep({ kind: 'sudah-berakhir' })
        return
      }
      if (sesi.status === 'berlangsung') {
        setStep({ kind: 'sudah-dimulai' })
        return
      }
      const siswaList = await api.get<SiswaOption[]>(`/sesi/${trimmed}/siswa-list`)
      setStep({ kind: 'pilih-nama', sesi, siswaList, roster: [] })
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setStep({ kind: 'kode-salah' })
      } else {
        setStep({ kind: 'kode-salah' })
      }
    }
  }

  const pilihNama = async (sesi: SesiInfo, siswaList: SiswaOption[], roster: RosterMember[], siswa: SiswaOption) => {
    if (siswa.sudahDipakai) return
    try {
      const join = await api.post<JoinResult>(`/sesi/${token.trim().toUpperCase()}/join`, { siswaId: siswa.siswaId })
      if (sesi.modeDevice === 'sharing') {
        const rosterBaru = [...roster, { sesiPesertaId: join.sesiPesertaId, nama: siswa.nama, teamId: join.teamId, namaTeam: join.namaTeam }]
        setStep({ kind: 'kumpul-teman', sesi, roster: rosterBaru, realtimeToken: join.realtimeToken })
      } else {
        setStep({ kind: 'gameplay', sesi, namaSiswa: siswa.nama, join })
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'NAMA_SUDAH_DIPAKAI') {
        setStep({ kind: 'nama-dipakai', sesi, siswaList, roster })
      }
    }
  }

  const tambahTeman = async (sesi: SesiInfo, roster: RosterMember[]) => {
    const siswaList = await api.get<SiswaOption[]>(`/sesi/${token.trim().toUpperCase()}/siswa-list`)
    setStep({ kind: 'pilih-nama', sesi, siswaList, roster })
  }

  const mulaiMainBareng = (sesi: SesiInfo, roster: RosterMember[], realtimeToken: string) => {
    setStep({ kind: 'gameplay-sharing', sesi, roster, realtimeToken })
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="phone-shell" style={{ background: '#fff', borderRadius: 24, padding: '32px 26px', maxWidth: 340, width: '100%', minHeight: 420, display: 'flex', flexDirection: 'column', boxShadow: '0 20px 50px rgba(0,0,0,0.12)' }}>
        {step.kind === 'kode' && (
          <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14 }}>
            <div style={{ fontSize: 40 }}>🎮</div>
            <h2 style={{ margin: 0 }}>Yuk gabung main!</h2>
            <p style={{ color: 'var(--ink-soft)', margin: '0 0 8px', fontSize: 13.5 }}>Masukkan kode dari layar depan kelas</p>
            <input
              className="token-input"
              placeholder="KODE"
              maxLength={7}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submitToken()}
            />
            <button className="btn-fun merah" onClick={submitToken} disabled={!token.trim()}>
              Gabung! 🚀
            </button>
          </div>
        )}

        {step.kind === 'loading-validasi' && (
          <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
            <div style={{ fontSize: 44 }}>🪢</div>
            <h3 style={{ margin: 0 }}>Sebentar ya...</h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: 13 }}>Mengecek kode kamu</p>
          </div>
        )}

        {step.kind === 'kode-salah' && (
          <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
            <div style={{ fontSize: 44 }}>🤔</div>
            <h3 style={{ margin: 0 }}>Kode tidak ditemukan</h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>Coba tanya lagi kodenya ke gurumu ya</p>
            <button className="btn-fun merah" onClick={() => setStep({ kind: 'kode' })}>Coba Lagi</button>
          </div>
        )}

        {step.kind === 'sudah-berakhir' && (
          <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
            <div style={{ fontSize: 44 }}>🌙</div>
            <h3 style={{ margin: 0 }}>Sesi ini sudah selesai</h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>Kode ini sudah tidak berlaku. Minta kode baru ke gurumu.</p>
          </div>
        )}

        {step.kind === 'sudah-dimulai' && (
          <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
            <div style={{ fontSize: 44 }}>🚦</div>
            <h3 style={{ margin: 0 }}>Sesi sudah dimulai</h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>Tanya guru untuk sesi berikutnya ya.</p>
          </div>
        )}

        {(step.kind === 'pilih-nama' || step.kind === 'nama-dipakai') && (
          <>
            <div style={{ fontSize: 11, fontFamily: 'Space Mono, monospace', color: 'var(--ink-soft)', textTransform: 'uppercase', marginBottom: 8 }}>
              Langkah 2 dari 2
            </div>
            <h3 style={{ margin: '0 0 4px' }}>Kamu yang mana?</h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: 13, margin: '0 0 14px' }}>
              Pilih namamu dari daftar kelas {step.sesi.namaKelas}
            </p>
            {step.kind === 'nama-dipakai' && (
              <p className="error-text" style={{ marginTop: -6, marginBottom: 10 }}>
                Sepertinya temanmu sudah menggunakan nama ini. Pilih nama lain ya.
              </p>
            )}
            <div style={{ flex: 1, overflow: 'auto' }}>
              {step.siswaList.map((s) => (
                <div
                  key={s.siswaId}
                  className="siswa-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => pilihNama(step.sesi, step.siswaList, step.roster, s)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12, background: '#fff', borderRadius: 16,
                    padding: '12px 14px', marginBottom: 8, fontFamily: 'Baloo 2, sans-serif', fontWeight: 700,
                    fontSize: 15, border: '2px solid #F0E6D2', cursor: s.sudahDipakai ? 'not-allowed' : 'pointer',
                    opacity: s.sudahDipakai ? 0.4 : 1,
                  }}
                >
                  {s.nama}
                  {s.sudahDipakai && <span className="pill merah" style={{ marginLeft: 'auto' }}>Sudah dipakai</span>}
                </div>
              ))}
            </div>
          </>
        )}

        {step.kind === 'kumpul-teman' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
            <div className="center-text">
              <div style={{ fontSize: 36 }}>✅</div>
              <h3 style={{ margin: '4px 0' }}>Device ini dipakai bareng</h3>
            </div>
            <div style={{ background: '#fff', borderRadius: 14, padding: 12 }}>
              {step.roster.map((r) => (
                <div key={r.sesiPesertaId} style={{ padding: '4px 0', fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 14 }}>
                  {r.nama} {r.namaTeam && <span style={{ color: 'var(--ink-soft)', fontWeight: 400, fontSize: 12 }}>({r.namaTeam})</span>}
                </div>
              ))}
            </div>
            <button className="btn-outline" onClick={() => tambahTeman(step.sesi, step.roster)}>+ Tambah Teman Lagi</button>
            <button className="btn-fun merah" onClick={() => mulaiMainBareng(step.sesi, step.roster, step.realtimeToken)}>Selesai, Main Bareng! 🚀</button>
          </div>
        )}

        {step.kind === 'gameplay' && (
          <SiswaGameplay
            token={token.trim().toUpperCase()}
            sesiId={step.sesi.sesiId}
            sesiPesertaId={step.join.sesiPesertaId}
            namaSiswa={step.namaSiswa}
            initialTeamId={step.join.teamId}
            initialNamaTeam={step.join.namaTeam}
            realtimeToken={step.join.realtimeToken}
          />
        )}

        {step.kind === 'gameplay-sharing' && (
          <SiswaGameplaySharing
            token={token.trim().toUpperCase()}
            sesiId={step.sesi.sesiId}
            roster={step.roster}
            realtimeToken={step.realtimeToken}
          />
        )}

        <p className="center-text" style={{ marginTop: 14, fontSize: 12 }}>
          <Link to="/" style={{ color: 'var(--ink-soft)' }}>&larr; Kembali</Link>
        </p>
      </div>
    </div>
  )
}
