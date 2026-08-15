// Audit Log — docs/API_CONTRACT.md §4, docs/PRD.md §13.

import { useEffect, useState } from 'react'
import { api } from '../../lib/api'
import { useLanguage } from '../../context/LanguageContext'

type LogEntry = { id: number; nameTarget: string; namePerformedBy: string; aksi: string; description: string | null; time: string; alreadyExported: boolean }
type ExportBatch = { batchId: string; exportedAt: string; count: number }

export function AuditLogPage() {
  const { t } = useLanguage()
  const [list, setList] = useState<LogEntry[] | null>(null)
  const [batches, setBatches] = useState<ExportBatch[]>([])
  const [untilId, setUntilId] = useState('')
  const [error, setError] = useState<string | null>(null)

  const load = () => {
    api.get<LogEntry[]>('/school/audit-log').then(setList).catch(() => setList([]))
    api.get<ExportBatch[]>('/school/audit-log/export').then(setBatches).catch(() => {})
  }
  useEffect(() => { load() }, [])

  const remove = async () => {
    setError(null)
    try {
      await api.delete(`/school/audit-log?until_id=${untilId}`)
      setUntilId('')
      load()
    } catch {
      setError(t('admin.auditLog.errorDelete'))
    }
  }

  const download = async (batchId: string) => {
    const result = await api.get<{ url: string }>(`/school/audit-log/export/${batchId}/download`)
    if (result.url) window.open(result.url, '_blank')
  }

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>{t('admin.auditLog.title')}</h2>

      {batches.length > 0 && (
        <div style={{ background: '#fff', borderRadius: 16, padding: 16, marginBottom: 20 }}>
          <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, marginBottom: 8 }}>{t('admin.auditLog.exportFilesTitle')}</div>
          {batches.map((b) => (
            <div key={b.batchId} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
              <span style={{ fontSize: 13 }}>{new Date(b.exportedAt).toLocaleString('id-ID')} · {t('admin.auditLog.entriesLabel', { count: b.count })}</span>
              <button className="btn-outline" style={{ width: 'auto', padding: '4px 10px' }} onClick={() => download(b.batchId)}>{t('common.download')}</button>
            </div>
          ))}
        </div>
      )}

      <div style={{ background: '#fff', borderRadius: 16, padding: 16, marginBottom: 20, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <div>
          <label className="field-label">{t('admin.auditLog.deleteUntilIdLabel')}</label>
          <input className="text-input" value={untilId} onChange={(e) => setUntilId(e.target.value)} placeholder={t('admin.auditLog.deleteUntilIdPlaceholder')} />
        </div>
        <button className="btn-outline" style={{ width: 'auto', padding: '10px 16px' }} onClick={remove} disabled={!untilId}>{t('admin.auditLog.deleteSequential')}</button>
      </div>
      {error && <p className="error-text">{error}</p>}

      {list?.map((l) => (
        <div key={l.id} style={{ background: '#fff', borderRadius: 12, padding: 12, marginBottom: 6, fontSize: 13 }}>
          <b>#{l.id}</b> · {l.aksi} · {t('admin.auditLog.targetLabel', { name: l.nameTarget })} · {t('admin.auditLog.performedByLabel', { name: l.namePerformedBy })} · {new Date(l.time).toLocaleString('id-ID')}
          {' '}<span className={`pill ${l.alreadyExported ? 'hijau' : 'amber'}`}>{l.alreadyExported ? t('admin.auditLog.exported') : t('admin.auditLog.notExported')}</span>
        </div>
      ))}
    </div>
  )
}
