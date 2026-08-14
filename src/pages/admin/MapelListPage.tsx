// Manajemen Mapel — docs/API_CONTRACT.md §4, docs/PRD.md §10.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'

type Mapel = { id: string; namaMapel: string; global: boolean }

export function MapelListPage() {
  const [list, setList] = useState<Mapel[] | null>(null)
  const [nama, setNama] = useState('')

  const muat = () => api.get<Mapel[]>('/sekolah/mapel').then(setList).catch(() => setList([]))
  useEffect(() => { muat() }, [])

  const tambah = async (e: FormEvent) => {
    e.preventDefault()
    await api.post('/sekolah/mapel', { namaMapel: nama })
    setNama('')
    muat()
  }

  const hapus = async (id: string) => {
    await api.delete(`/sekolah/mapel/${id}`)
    muat()
  }

  return (
    <div style={{ maxWidth: 560, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>📚 Manajemen Mapel</h2>
      <form onSubmit={tambah} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}>
          <label className="field-label">Nama Mapel</label>
          <input className="text-input" value={nama} onChange={(e) => setNama(e.target.value)} required />
        </div>
        <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '12px 18px' }}>+ Tambah</button>
      </form>

      {list?.map((m) => (
        <div key={m.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>
            {m.namaMapel} {m.global && <span className="pill gold" style={{ marginLeft: 8 }}>Global</span>}
          </div>
          {!m.global && <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => hapus(m.id)}>Hapus</button>}
        </div>
      ))}
    </div>
  )
}
