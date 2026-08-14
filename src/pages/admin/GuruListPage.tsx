// Manajemen Guru/Kepsek/Wakepsek — docs/API_CONTRACT.md §4, docs/PRD.md §7.3.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { ImportExcelPanel } from '../../components/platform/ImportExcelPanel'

type ImportRow = { baris: number; nama: string; email: string; valid: boolean; alasan: string | null }

type Role = 'kepala_sekolah' | 'wakil_kepala_sekolah' | 'guru'
type Pengguna = { id: string; nama: string; email: string; role: Role; status: 'aktif' | 'nonaktif' }

const ROLE_LABEL: Record<Role, string> = {
  kepala_sekolah: 'Kepala Sekolah', wakil_kepala_sekolah: 'Wakil Kepsek', guru: 'Guru',
}

export function GuruListPage() {
  const [list, setList] = useState<Pengguna[] | null>(null)
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('guru')
  const [passwordBaru, setPasswordBaru] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const muat = () => api.get<Pengguna[]>('/sekolah/guru').then(setList).catch(() => setList([]))

  useEffect(() => { muat() }, [])

  const tambah = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      const result = await api.post<{ passwordSementara: string }>('/sekolah/guru', { nama, email, role })
      setPasswordBaru(result.passwordSementara)
      setNama(''); setEmail('')
      muat()
    } catch {
      setError('Gagal menambah akun. Cek kembali data yang dimasukkan.')
    }
  }

  const toggleStatus = async (p: Pengguna) => {
    await api.patch(`/sekolah/guru/${p.id}/status`, { status: p.status === 'aktif' ? 'nonaktif' : 'aktif' })
    muat()
  }

  const resetPassword = async (p: Pengguna) => {
    const result = await api.post<{ passwordSementara: string }>(`/sekolah/guru/${p.id}/reset-password`)
    setPasswordBaru(result.passwordSementara)
  }

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>👨‍🏫 Manajemen Guru</h2>

      {passwordBaru && (
        <div style={{ background: '#FFF0CC', borderRadius: 12, padding: 14, marginBottom: 16 }}>
          Password sementara: <code>{passwordBaru}</code> — sampaikan ke yang bersangkutan sekarang, tidak akan ditampilkan lagi.
          <button className="btn-outline" style={{ width: 'auto', marginLeft: 12, padding: '4px 10px' }} onClick={() => setPasswordBaru(null)}>Tutup</button>
        </div>
      )}

      <form onSubmit={tambah} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <label className="field-label">Nama</label>
          <input className="text-input" value={nama} onChange={(e) => setNama(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">Email</label>
          <input className="text-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">Role</label>
          <select className="text-input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="guru">Guru</option>
            <option value="kepala_sekolah">Kepala Sekolah</option>
            <option value="wakil_kepala_sekolah">Wakil Kepsek</option>
          </select>
        </div>
        <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '12px 18px' }}>+ Tambah</button>
      </form>
      {error && <p className="error-text">{error}</p>}

      <ImportExcelPanel<ImportRow>
        title="Import Guru/Kepsek/Wakepsek dari Excel (kolom: Nama, Email, Role)"
        previewUrl="/sekolah/guru/import"
        commitUrl="/sekolah/guru/import/commit"
        renderRow={(r) => `${r.nama} (${r.email})`}
        onDone={muat}
      />

      {list?.length === 0 && (
        <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
          <div className="empty-icon">👨‍🏫</div>
          <p style={{ color: 'var(--ink-soft)' }}>Belum ada guru di sekolah ini — Tambah Guru Pertama</p>
        </div>
      )}
      {list?.map((p) => (
        <div key={p.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{p.nama}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{p.email} · {ROLE_LABEL[p.role]}</div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span className={`pill ${p.status === 'aktif' ? 'hijau' : 'merah'}`}>{p.status}</span>
            <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => toggleStatus(p)}>
              {p.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
            <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => resetPassword(p)}>Reset Password</button>
          </div>
        </div>
      ))}
    </div>
  )
}
