// Audit Log — docs/API_CONTRACT.md §4, docs/PRD.md §13.

import { useEffect, useState } from 'react'
import { api } from '../../lib/api'

type LogEntry = { id: number; namaTarget: string; namaDilakukanOleh: string; aksi: string; keterangan: string | null; waktu: string; sudahDiexport: boolean }
type ExportBatch = { batchId: string; exportedAt: string; jumlah: number }

export function AuditLogPage() {
  const [list, setList] = useState<LogEntry[] | null>(null)
  const [batches, setBatches] = useState<ExportBatch[]>([])
  const [sampaiId, setSampaiId] = useState('')
  const [error, setError] = useState<string | null>(null)

  const muat = () => {
    api.get<LogEntry[]>('/sekolah/audit-log').then(setList).catch(() => setList([]))
    api.get<ExportBatch[]>('/sekolah/audit-log/export').then(setBatches).catch(() => {})
  }
  useEffect(() => { muat() }, [])

  const hapus = async () => {
    setError(null)
    try {
      await api.delete(`/sekolah/audit-log?sampai_id=${sampaiId}`)
      setSampaiId('')
      muat()
    } catch {
      setError('Gagal hapus — masih ada entri dalam rentang ini yang belum di-export.')
    }
  }

  const download = async (batchId: string) => {
    const result = await api.get<{ url: string }>(`/sekolah/audit-log/export/${batchId}/download`)
    if (result.url) window.open(result.url, '_blank')
  }

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>📋 Audit Log</h2>

      {batches.length > 0 && (
        <div style={{ background: '#fff', borderRadius: 16, padding: 16, marginBottom: 20 }}>
          <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, marginBottom: 8 }}>File Export</div>
          {batches.map((b) => (
            <div key={b.batchId} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
              <span style={{ fontSize: 13 }}>{new Date(b.exportedAt).toLocaleString('id-ID')} · {b.jumlah} entri</span>
              <button className="btn-outline" style={{ width: 'auto', padding: '4px 10px' }} onClick={() => download(b.batchId)}>Download</button>
            </div>
          ))}
        </div>
      )}

      <div style={{ background: '#fff', borderRadius: 16, padding: 16, marginBottom: 20, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <div>
          <label className="field-label">Hapus sampai ID</label>
          <input className="text-input" value={sampaiId} onChange={(e) => setSampaiId(e.target.value)} placeholder="cth. 100" />
        </div>
        <button className="btn-outline" style={{ width: 'auto', padding: '10px 16px' }} onClick={hapus} disabled={!sampaiId}>Hapus Berurutan</button>
      </div>
      {error && <p className="error-text">{error}</p>}

      {list?.map((l) => (
        <div key={l.id} style={{ background: '#fff', borderRadius: 12, padding: 12, marginBottom: 6, fontSize: 13 }}>
          <b>#{l.id}</b> · {l.aksi} · target: {l.namaTarget} · oleh: {l.namaDilakukanOleh} · {new Date(l.waktu).toLocaleString('id-ID')}
          {' '}<span className={`pill ${l.sudahDiexport ? 'hijau' : 'amber'}`}>{l.sudahDiexport ? 'sudah export' : 'belum export'}</span>
        </div>
      ))}
    </div>
  )
}
