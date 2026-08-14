// Riwayat sesi — docs/API_CONTRACT.md §5 (`GET /guru/sesi`).

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { gameApi, type SesiResponse } from '../../lib/gameApi'

export function RiwayatSesiPage() {
  const [sesiList, setSesiList] = useState<SesiResponse[] | null>(null)

  useEffect(() => {
    gameApi.riwayat().then(setSesiList).catch(() => setSesiList([]))
  }, [])

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>🪢 Riwayat Sesi</h2>
        <Link to="/guru/sesi/baru" className="btn-fun merah" style={{ width: 'auto', padding: '10px 18px', textDecoration: 'none' }}>
          + Sesi Baru
        </Link>
      </div>

      {sesiList === null && <p>Memuat...</p>}
      {sesiList?.length === 0 && (
        <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
          <div className="empty-icon">🪢</div>
          <p style={{ color: 'var(--ink-soft)' }}>Belum ada sesi — buat sesi pertama!</p>
        </div>
      )}
      {sesiList?.map((s) => (
        <div key={s.id} style={{ background: '#fff', borderRadius: 14, padding: 16, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{s.namaKelas} — {new Date(s.createdAt).toLocaleString('id-ID')}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>Token {s.token} · {s.jumlahSoal} soal · {s.jumlahKelompok} kelompok</div>
          </div>
          <span className={`pill ${s.status === 'selesai' ? 'hijau' : s.status === 'berlangsung' ? 'gold' : 'biru'}`}>{s.status}</span>
          {s.status !== 'selesai' && (
            <Link to={`/guru/sesi/${s.id}/host`} className="btn-outline" style={{ width: 'auto', padding: '8px 14px', textDecoration: 'none', marginLeft: 12 }}>
              Buka Host
            </Link>
          )}
        </div>
      ))}
    </div>
  )
}
