// Titik masuk aplikasi — dua jalur eksplisit karena siswa tidak login
// (join lewat token). Lihat docs/PRD.md §8.

import { Link } from 'react-router-dom'

export function LandingPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div
        className="center-text"
        style={{ background: '#fff', borderRadius: 24, padding: '40px 32px', maxWidth: 380, width: '100%', boxShadow: '0 20px 50px rgba(0,0,0,0.12)' }}
      >
        <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '.05em', color: 'var(--merah-deep)' }}>🪢 PINTARIA</div>
        <p style={{ color: 'var(--ink-soft)', fontSize: 13.5, margin: '4px 0 28px' }}>
          Platform game edukasi interaktif
        </p>

        <div style={{ marginBottom: 22 }}>
          <div style={{ fontWeight: 700, marginBottom: 10 }}>🎮 Mau bermain?</div>
          <Link to="/gabung" className="btn-fun merah" style={{ display: 'block', textDecoration: 'none' }}>
            GABUNG GAME
          </Link>
        </div>

        <hr style={{ border: 'none', borderTop: '2px dashed #E5D9C3', margin: '22px 0' }} />

        <div>
          <div style={{ fontWeight: 700, marginBottom: 10 }}>👨‍🏫 Guru / Sekolah</div>
          <Link to="/login" className="btn-outline" style={{ display: 'block', textDecoration: 'none' }}>
            LOGIN
          </Link>
        </div>
      </div>
    </div>
  )
}
