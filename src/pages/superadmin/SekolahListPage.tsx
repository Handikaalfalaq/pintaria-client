// Super Admin — Manajemen Sekolah — docs/API_CONTRACT.md §2, docs/PRD.md §7.1.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'

type Jenjang = 'tk' | 'sd' | 'smp' | 'sma' | 'kuliah'
type Sekolah = { id: string; nama: string; kota: string | null; jenjangPendidikan: Jenjang; status: 'aktif' | 'nonaktif' }

export function SekolahListPage() {
  const [list, setList] = useState<Sekolah[] | null>(null)
  const [nama, setNama] = useState('')
  const [kota, setKota] = useState('')
  const [jenjang, setJenjang] = useState<Jenjang>('sd')
  const [namaAdmin, setNamaAdmin] = useState('')
  const [emailAdmin, setEmailAdmin] = useState('')
  const [passwordBaru, setPasswordBaru] = useState<string | null>(null)

  const muat = () => api.get<Sekolah[]>('/superadmin/sekolah').then(setList).catch(() => setList([]))
  useEffect(() => { muat() }, [])

  const tambah = async (e: FormEvent) => {
    e.preventDefault()
    const result = await api.post<{ passwordSementara: string }>('/superadmin/sekolah', {
      nama, kota, jenjangPendidikan: jenjang, namaAdmin, emailAdmin,
    })
    setPasswordBaru(result.passwordSementara)
    setNama(''); setKota(''); setNamaAdmin(''); setEmailAdmin('')
    muat()
  }

  const toggleStatus = async (s: Sekolah) => {
    await api.patch(`/superadmin/sekolah/${s.id}/status`, { status: s.status === 'aktif' ? 'nonaktif' : 'aktif' })
    muat()
  }

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>🏢 Manajemen Sekolah</h2>

      {passwordBaru && (
        <div style={{ background: '#FFF0CC', borderRadius: 12, padding: 14, marginBottom: 16 }}>
          Password admin sementara: <code>{passwordBaru}</code>
          <button className="btn-outline" style={{ width: 'auto', marginLeft: 12, padding: '4px 10px' }} onClick={() => setPasswordBaru(null)}>Tutup</button>
        </div>
      )}

      <form onSubmit={tambah} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <div><label className="field-label">Nama Sekolah</label><input className="text-input" value={nama} onChange={(e) => setNama(e.target.value)} required /></div>
          <div><label className="field-label">Kota</label><input className="text-input" value={kota} onChange={(e) => setKota(e.target.value)} /></div>
          <div>
            <label className="field-label">Jenjang</label>
            <select className="text-input" value={jenjang} onChange={(e) => setJenjang(e.target.value as Jenjang)}>
              <option value="tk">TK</option><option value="sd">SD</option><option value="smp">SMP</option>
              <option value="sma">SMA</option><option value="kuliah">Kuliah</option>
            </select>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <div><label className="field-label">Nama Admin Awal</label><input className="text-input" value={namaAdmin} onChange={(e) => setNamaAdmin(e.target.value)} required /></div>
          <div><label className="field-label">Email Admin</label><input className="text-input" type="email" value={emailAdmin} onChange={(e) => setEmailAdmin(e.target.value)} required /></div>
        </div>
        <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '10px 20px' }}>+ Daftarkan Sekolah</button>
      </form>

      {list?.map((s) => (
        <div key={s.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{s.nama}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{s.kota} · {s.jenjangPendidikan.toUpperCase()}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className={`pill ${s.status === 'aktif' ? 'hijau' : 'merah'}`}>{s.status}</span>
            <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => toggleStatus(s)}>
              {s.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
