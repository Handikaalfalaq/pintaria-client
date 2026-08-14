// Manajemen Siswa — docs/API_CONTRACT.md §4 (lintas kelas), §5 (per kelas, wali).

import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { ImportExcelPanel } from '../../components/platform/ImportExcelPanel'

type Siswa = { id: string; nama: string; status: 'aktif' | 'nonaktif' }
type ImportRow = { baris: number; nama: string; valid: boolean; alasan: string | null }

export function SiswaListPage() {
  const [params] = useSearchParams()
  const kelasId = params.get('kelasId')
  const [list, setList] = useState<Siswa[] | null>(null)
  const [nama, setNama] = useState('')

  const muat = () => {
    const path = kelasId ? `/guru/kelas/${kelasId}/siswa` : '/sekolah/siswa'
    api.get<Siswa[]>(path).then(setList).catch(() => setList([]))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { muat() }, [kelasId])

  const tambah = async (e: FormEvent) => {
    e.preventDefault()
    if (!kelasId) return
    await api.post(`/guru/kelas/${kelasId}/siswa`, { nama, tahunAjaran: '2025/2026', semester: 1 })
    setNama('')
    muat()
  }

  const toggleStatus = async (s: Siswa) => {
    await api.patch(`/sekolah/siswa/${s.id}/status`, { status: s.status === 'aktif' ? 'nonaktif' : 'aktif' })
    muat()
  }

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>🧒 Manajemen Siswa {!kelasId && <span style={{ fontSize: 13, color: 'var(--ink-soft)' }}>(semua kelas)</span>}</h2>

      {kelasId && (
        <form onSubmit={tambah} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label className="field-label">Nama Siswa</label>
            <input className="text-input" value={nama} onChange={(e) => setNama(e.target.value)} required />
          </div>
          <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '12px 18px' }}>+ Tambah</button>
        </form>
      )}

      {kelasId && (
        <ImportExcelPanel<ImportRow>
          title="Import Siswa dari Excel (kolom: Nama)"
          previewUrl={`/guru/kelas/${kelasId}/siswa/import`}
          commitUrl={`/guru/kelas/${kelasId}/siswa/import/commit?tahunAjaran=2025%2F2026&semester=1`}
          renderRow={(r) => r.nama}
          onDone={muat}
        />
      )}

      {list?.length === 0 && (
        <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
          <div className="empty-icon">🧒</div>
          <p style={{ color: 'var(--ink-soft)' }}>Belum ada siswa di kelas ini — Tambah Siswa Pertama</p>
        </div>
      )}
      {list?.map((s) => (
        <div key={s.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{s.nama}</div>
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
