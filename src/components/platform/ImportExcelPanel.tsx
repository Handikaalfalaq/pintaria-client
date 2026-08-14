// Panel import Excel generik dengan preview-sebelum-commit — docs/PRD.md §6B.3:
// "setiap baris ditandai status valid/tidak dengan alasan... hanya baris valid
// yang di-commit... baris gagal dilaporkan di ringkasan akhir".

import { useState } from 'react'
import { api } from '../../lib/api'

type BaseRow = { baris: number; valid: boolean; alasan: string | null }

export function ImportExcelPanel<TRow extends BaseRow>({
  title, previewUrl, commitUrl, renderRow, onDone,
}: {
  title: string
  previewUrl: string
  commitUrl: string
  renderRow: (row: TRow) => string
  onDone: () => void
}) {
  const [open, setOpen] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<TRow[] | null>(null)
  const [summary, setSummary] = useState<{ berhasil: number; gagal: number } | null>(null)
  const [busy, setBusy] = useState(false)

  const pilihFile = async (f: File) => {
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
      const result = await api.postForm<{ berhasil: number; gagal: number }>(commitUrl, form)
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
        📥 Import Excel
      </button>
    )
  }

  const jumlahValid = preview?.filter((r) => r.valid).length ?? 0
  const jumlahInvalid = (preview?.length ?? 0) - jumlahValid

  return (
    <div style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{title}</div>
        <button className="btn-outline" style={{ width: 'auto', padding: '4px 10px' }} onClick={() => { setOpen(false); setPreview(null); setFile(null) }}>Tutup</button>
      </div>

      {summary && (
        <p style={{ fontSize: 13.5 }}>
          ✅ {summary.berhasil} berhasil, ❌ {summary.gagal} gagal — lihat detail di daftar utama.
        </p>
      )}

      {!preview && (
        <input type="file" accept=".xlsx" onChange={(e) => e.target.files?.[0] && pilihFile(e.target.files[0])} disabled={busy} />
      )}

      {preview && (
        <>
          <p style={{ fontSize: 13.5, marginBottom: 10 }}>
            {jumlahValid} valid, {jumlahInvalid} tidak valid dari {preview.length} baris.
          </p>
          <div style={{ maxHeight: 260, overflow: 'auto', border: '1px solid #F0E6D2', borderRadius: 12, padding: 8, marginBottom: 14 }}>
            {preview.map((r) => (
              <div key={r.baris} style={{ fontSize: 13, padding: '4px 2px', color: r.valid ? 'var(--ink)' : 'var(--merah-deep)' }}>
                {r.valid ? '✅' : '❌'} Baris {r.baris}: {renderRow(r)} {!r.valid && `— ${r.alasan}`}
              </div>
            ))}
          </div>
          <button className="btn-fun merah" style={{ width: 'auto', padding: '10px 20px' }} onClick={commit} disabled={busy || jumlahValid === 0}>
            {busy ? 'Memproses...' : `Commit ${jumlahValid} baris valid`}
          </button>
        </>
      )}
    </div>
  )
}
