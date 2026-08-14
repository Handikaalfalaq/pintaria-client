// Riwayat & Peringkat — docs/API_CONTRACT.md §5, docs/PRD.md §11
// ("History tersimpan: skor individu, skor tim, jumlah menang individu/tim").

import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { gameApi, type LeaderboardIndividuEntry, type LeaderboardTimEntry } from '../../lib/gameApi'

type Kelas = { id: string; namaKelas: string }

export function LeaderboardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [kelasList, setKelasList] = useState<Kelas[]>([])
  const kelasId = searchParams.get('kelasId') ?? ''
  const filter = (searchParams.get('filter') as 'individu' | 'tim') ?? 'individu'
  const [individu, setIndividu] = useState<LeaderboardIndividuEntry[] | null>(null)
  const [tim, setTim] = useState<LeaderboardTimEntry[] | null>(null)

  useEffect(() => {
    api.get<Kelas[]>('/sekolah/kelas').then(setKelasList).catch(() => {})
  }, [])

  useEffect(() => {
    if (!kelasId) return
    setIndividu(null)
    setTim(null)
    if (filter === 'tim') {
      gameApi.leaderboardTim(kelasId).then(setTim).catch(() => setTim([]))
    } else {
      gameApi.leaderboardIndividu(kelasId).then(setIndividu).catch(() => setIndividu([]))
    }
  }, [kelasId, filter])

  const setFilter = (f: 'individu' | 'tim') => {
    const next = new URLSearchParams(searchParams)
    next.set('filter', f)
    setSearchParams(next)
  }

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>🏆 Riwayat &amp; Peringkat</h2>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <select className="text-input" style={{ maxWidth: 220 }} value={kelasId}
          onChange={(e) => {
            const next = new URLSearchParams(searchParams)
            next.set('kelasId', e.target.value)
            setSearchParams(next)
          }}>
          <option value="">Pilih kelas...</option>
          {kelasList.map((k) => <option key={k.id} value={k.id}>{k.namaKelas}</option>)}
        </select>
        <button className={filter === 'individu' ? 'btn-fun merah' : 'btn-outline'} style={{ width: 'auto', padding: '10px 16px' }} onClick={() => setFilter('individu')}>Individu</button>
        <button className={filter === 'tim' ? 'btn-fun merah' : 'btn-outline'} style={{ width: 'auto', padding: '10px 16px' }} onClick={() => setFilter('tim')}>Tim</button>
      </div>

      {!kelasId && <p style={{ color: 'var(--ink-soft)' }}>Pilih kelas dulu untuk melihat peringkat.</p>}

      {kelasId && filter === 'individu' && (
        <>
          {individu === null && <p>Memuat...</p>}
          {individu?.length === 0 && (
            <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
              <div className="empty-icon">🏆</div>
              <p style={{ color: 'var(--ink-soft)' }}>Belum ada riwayat sesi selesai di kelas ini.</p>
            </div>
          )}
          {individu?.map((r, i) => (
            <div key={r.siswaId} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 16, width: 28 }}>
                  {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                </span>
                <div>
                  <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{r.nama}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{r.jumlahSesiIkut} sesi diikuti · {r.jumlahMenang}x juara individu</div>
                </div>
              </div>
              <div className="pill gold">{r.totalSkor} poin</div>
            </div>
          ))}
        </>
      )}

      {kelasId && filter === 'tim' && (
        <>
          {tim === null && <p>Memuat...</p>}
          {tim?.length === 0 && (
            <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
              <div className="empty-icon">🪢</div>
              <p style={{ color: 'var(--ink-soft)' }}>Belum ada riwayat sesi selesai di kelas ini.</p>
            </div>
          )}
          {tim?.map((r) => (
            <div key={`${r.sesiId}-${r.namaTeam}`} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{r.namaTeam} {r.menang && '👑'}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{new Date(r.tanggal).toLocaleDateString('id-ID')}</div>
              </div>
              <div className="pill biru">{r.totalSkor} poin</div>
            </div>
          ))}
        </>
      )}

      <p style={{ marginTop: 20 }}>
        <Link to="/guru/sesi" style={{ color: 'var(--ink-soft)', fontSize: 13 }}>&larr; Kembali ke riwayat sesi</Link>
      </p>
    </div>
  )
}
