// Generic Excel import panel with preview-before-commit — docs/PRD.md §6B.3:
// "each row is marked valid/invalid with a reason... only valid rows are
// committed... failed rows are reported in the final summary".

import { useState } from 'react'
import { api } from '../../lib/api'
import { useLanguage } from '../../context/LanguageContext'

type BaseRow = { row: number; valid: boolean; reason: string | null }

export function ImportExcelPanel<TRow extends BaseRow>({
  title, previewUrl, commitUrl, renderRow, onDone,
}: {
  title: string
  previewUrl: string
  commitUrl: string
  renderRow: (row: TRow) => string
  onDone: () => void
}) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<TRow[] | null>(null)
  const [summary, setSummary] = useState<{ succeeded: number; failed: number } | null>(null)
  const [busy, setBusy] = useState(false)

  const pickFile = async (f: File) => {
    setFile(f)
    setSummary(null)
    setBusy(true)
    try {
      const form = new FormData()
      form.append('file', f)
      const rows = await api.postForm<TRow[]>(previewUrl, form)
      setPreview(rows)
    } finally {
      setBusy(false)
    }
  }

  const commit = async () => {
    if (!file) return
    setBusy(true)
    try {
      const form = new FormData()
      form.append('file', file)
      const result = await api.postForm<{ succeeded: number; failed: number }>(commitUrl, form)
      setSummary(result)
      setPreview(null)
      setFile(null)
      onDone()
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <button className="btn-outline" style={{ width: 'auto', padding: '10px 16px', marginBottom: 20 }} onClick={() => setOpen(true)}>
        {t('importPanel.openButton')}
      </button>
    )
  }

  const countValid = preview?.filter((r) => r.valid).length ?? 0
  const countInvalid = (preview?.length ?? 0) - countValid

  return (
    <div style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{title}</div>
        <button className="btn-outline" style={{ width: 'auto', padding: '4px 10px' }} onClick={() => { setOpen(false); setPreview(null); setFile(null) }}>{t('common.close')}</button>
      </div>

      {summary && (
        <p style={{ fontSize: 13.5 }}>
          {t('importPanel.summary', { succeeded: summary.succeeded, failed: summary.failed })}
        </p>
      )}

      {!preview && (
        <input type="file" accept=".xlsx" onChange={(e) => e.target.files?.[0] && pickFile(e.target.files[0])} disabled={busy} />
      )}

      {preview && (
        <>
          <p style={{ fontSize: 13.5, marginBottom: 10 }}>
            {t('importPanel.previewSummary', { valid: countValid, invalid: countInvalid, total: preview.length })}
          </p>
          <div style={{ maxHeight: 260, overflow: 'auto', border: '1px solid #F0E6D2', borderRadius: 12, padding: 8, marginBottom: 14 }}>
            {preview.map((r) => (
              <div key={r.row} style={{ fontSize: 13, padding: '4px 2px', color: r.valid ? 'var(--ink)' : 'var(--merah-deep)' }}>
                {r.valid ? '✅' : '❌'} {t('importPanel.rowLabel', { row: r.row, content: renderRow(r) })} {!r.valid && `— ${r.reason}`}
              </div>
            ))}
          </div>
          <button className="btn-fun merah" style={{ width: 'auto', padding: '10px 20px' }} onClick={commit} disabled={busy || countValid === 0}>
            {busy ? t('importPanel.processing') : t('importPanel.commitButton', { count: countValid })}
          </button>
        </>
      )}
    </div>
  )
}
