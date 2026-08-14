// Manajemen Kelas — docs/API_CONTRACT.md §4.

import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'

type Kelas = { id: string; namaKelas: string; tahunAjaran: string; semester: number; namaWaliKelas: string | null }

export function KelasListPage() {
  const [list, setList] = useState<Kelas[] | null>(null)
  const [namaKelas, setNamaKelas] = useState('')
  const [tahunAjaran, setTahunAjaran] = useState('2025/2026')
  const [semester, setSemester] = useState(1)

  const muat = () => api.get<Kelas[]>('/sekolah/kelas').then(setList).catch(() => setList([]))
  useEffect(() => { muat() }, [])

  const tambah = async (e: FormEvent) => {
    e.preventDefault()
    await api.post('/sekolah/kelas', { namaKelas, tahunAjaran, semester })
    setNamaKelas('')
    muat()
  }

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>🏫 Manajemen Kelas</h2>
      <form onSubmit={tambah} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <label className="field-label">Nama Kelas</label>
          <input className="text-input" placeholder="4A" value={namaKelas} onChange={(e) => setNamaKelas(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">Tahun Ajaran</label>
          <input className="text-input" value={tahunAjaran} onChange={(e) => setTahunAjaran(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">Semester</label>
          <select className="text-input" value={semester} onChange={(e) => setSemester(Number(e.target.value))}>
            <option value={1}>1</option>
            <option value={2}>2</option>
          </select>
        </div>
        <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '12px 18px' }}>+ Tambah</button>
      </form>

      {list?.length === 0 && (
        <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
          <div className="empty-icon">🏫</div>
          <p style={{ color: 'var(--ink-soft)' }}>Belum ada kelas — Tambah Kelas Pertama</p>
        </div>
      )}
      {list?.map((k) => (
        <div key={k.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{k.namaKelas}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
              {k.tahunAjaran} · Semester {k.semester} · Wali: {k.namaWaliKelas ?? '(belum ditugaskan)'}
            </div>
          </div>
          <Link to={`/sekolah/siswa?kelasId=${k.id}`} className="btn-outline" style={{ width: 'auto', padding: '8px 14px', textDecoration: 'none' }}>Lihat Siswa</Link>
        </div>
      ))}
    </div>
  )
}
