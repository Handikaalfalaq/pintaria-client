// Dashboard pasca-login — menu navigasi disesuaikan role (docs/PRD.md §7).

import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

const MENU_SEKOLAH = [
  { to: '/guru/sesi', label: '🪢 Sesi Game', desc: 'Buat & kelola sesi Tarik Tambang Matematika' },
  { to: '/guru/leaderboard', label: '🏆 Peringkat', desc: 'Riwayat & peringkat individu/tim per kelas' },
  { to: '/sekolah/guru', label: '👨‍🏫 Guru', desc: 'Kelola akun guru/kepsek/wakepsek' },
  { to: '/sekolah/kelas', label: '🏫 Kelas', desc: 'Kelola kelas & wali kelas' },
  { to: '/sekolah/siswa', label: '🧒 Siswa', desc: 'Data siswa lintas kelas' },
  { to: '/sekolah/mapel', label: '📚 Mapel', desc: 'Kelola mata pelajaran' },
  { to: '/sekolah/bank-soal', label: '📝 Bank Soal', desc: 'Kelola soal bank soal' },
  { to: '/sekolah/paket-soal', label: '📦 Paket Soal', desc: 'Kelompokkan soal + jadwal per kelas' },
  { to: '/sekolah/audit-log', label: '📋 Audit Log', desc: 'Riwayat aktivitas administratif' },
]

const MENU_SUPER_ADMIN = [
  { to: '/superadmin/sekolah', label: '🏢 Sekolah', desc: 'Daftarkan & kelola akun sekolah' },
  { to: '/sekolah/bank-soal', label: '📝 Bank Soal Global', desc: 'Soal lintas sekolah per jenjang' },
]

export function DashboardPlaceholder() {
  const { pengguna, logout } = useAuth()

  if (!pengguna) {
    return <p className="center-text">Kamu belum login.</p>
  }

  const menu = pengguna.role === 'super_admin' ? MENU_SUPER_ADMIN : MENU_SEKOLAH

  return (
    <div style={{ maxWidth: 720, margin: '50px auto', padding: '0 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0 }}>Halo, {pengguna.nama} 👋</h2>
          <p style={{ color: 'var(--ink-soft)', margin: '4px 0 0' }}>Role: <strong>{pengguna.role}</strong></p>
        </div>
        <button className="btn-outline" style={{ width: 'auto', padding: '10px 16px' }} onClick={logout}>Logout</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
        {menu.map((m) => (
          <Link key={m.to} to={m.to} style={{ textDecoration: 'none', color: 'inherit' }}>
            <div style={{ background: '#fff', borderRadius: 16, padding: 18, height: '100%', boxShadow: '0 6px 16px rgba(0,0,0,0.06)' }}>
              <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{m.label}</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-soft)' }}>{m.desc}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
