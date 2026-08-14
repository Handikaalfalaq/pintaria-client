// Bank Soal — docs/API_CONTRACT.md §5, docs/PRD.md §12.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { ImportExcelPanel } from '../../components/platform/ImportExcelPanel'

type Mapel = { id: string; namaMapel: string }
type Soal = {
  id: string; mapelNama: string; tipeSoal: 'pilihan_ganda' | 'essay'; level: number
  operasi: string | null; pertanyaan: string; opsiJawaban: string[] | null; jawabanBenar: string
  dibuatOlehNama: string; kompatibelTarikTambang: boolean
}
type ImportRow = { baris: number; pertanyaan: string; valid: boolean; alasan: string | null }

export function BankSoalListPage() {
  const [list, setList] = useState<Soal[] | null>(null)
  const [mapelList, setMapelList] = useState<Mapel[]>([])
  const [mapelId, setMapelId] = useState('')
  const [tipeSoal, setTipeSoal] = useState<'pilihan_ganda' | 'essay'>('pilihan_ganda')
  const [level, setLevel] = useState(1)
  const [operasi, setOperasi] = useState('')
  const [pertanyaan, setPertanyaan] = useState('')
  const [opsi, setOpsi] = useState('')
  const [jawabanBenar, setJawabanBenar] = useState('')

  const muat = () => api.get<Soal[]>('/guru/bank-soal').then(setList).catch(() => setList([]))
  useEffect(() => {
    muat()
    api.get<Mapel[]>('/sekolah/mapel').then(setMapelList).catch(() => {})
  }, [])

  const tambah = async (e: FormEvent) => {
    e.preventDefault()
    await api.post('/guru/bank-soal', {
      mapelId, tipeSoal, level, operasi: operasi || null, pertanyaan,
      opsiJawaban: tipeSoal === 'pilihan_ganda' ? opsi.split(',').map((o) => o.trim()).filter(Boolean) : null,
      jawabanBenar,
    })
    setPertanyaan(''); setOpsi(''); setJawabanBenar('')
    muat()
  }

  const hapus = async (id: string) => {
    await api.delete(`/guru/bank-soal/${id}`)
    muat()
  }

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>📝 Bank Soal</h2>
      <form onSubmit={tambah} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <div>
            <label className="field-label">Mapel</label>
            <select className="text-input" value={mapelId} onChange={(e) => setMapelId(e.target.value)} required>
              <option value="">Pilih...</option>
              {mapelList.map((m) => <option key={m.id} value={m.id}>{m.namaMapel}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label">Tipe</label>
            <select className="text-input" value={tipeSoal} onChange={(e) => setTipeSoal(e.target.value as 'pilihan_ganda' | 'essay')}>
              <option value="pilihan_ganda">Pilihan Ganda</option>
              <option value="essay">Essay</option>
            </select>
          </div>
          <div>
            <label className="field-label">Level</label>
            <input type="number" min={1} className="text-input" style={{ width: 80 }} value={level} onChange={(e) => setLevel(Number(e.target.value))} />
          </div>
          <div>
            <label className="field-label">Operasi (khusus Matematika)</label>
            <select className="text-input" value={operasi} onChange={(e) => setOperasi(e.target.value)}>
              <option value="">-</option>
              <option value="+">+</option>
              <option value="-">-</option>
              <option value="x">x</option>
              <option value=":">:</option>
            </select>
          </div>
        </div>
        <label className="field-label">Pertanyaan</label>
        <input className="text-input" style={{ marginBottom: 10 }} value={pertanyaan} onChange={(e) => setPertanyaan(e.target.value)} required />
        {tipeSoal === 'pilihan_ganda' && (
          <>
            <label className="field-label">Opsi Jawaban (pisah koma)</label>
            <input className="text-input" style={{ marginBottom: 10 }} placeholder="54, 56, 48, 64" value={opsi} onChange={(e) => setOpsi(e.target.value)} />
          </>
        )}
        <label className="field-label">Jawaban Benar</label>
        <input className="text-input" style={{ marginBottom: 14 }} value={jawabanBenar} onChange={(e) => setJawabanBenar(e.target.value)} required />
        <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '10px 20px' }}>+ Tambah Soal</button>
      </form>

      <ImportExcelPanel<ImportRow>
        title="Import Bank Soal dari Excel (kolom: Mapel, TipeSoal, Level, Operasi, Pertanyaan, OpsiJawaban(|), JawabanBenar)"
        previewUrl="/guru/bank-soal/import"
        commitUrl="/guru/bank-soal/import/commit"
        renderRow={(r) => r.pertanyaan}
        onDone={muat}
      />

      {list?.map((s) => (
        <div key={s.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{s.pertanyaan}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
                {s.mapelNama} · Level {s.level} · {s.tipeSoal} · dibuat oleh {s.dibuatOlehNama}
                {!s.kompatibelTarikTambang && ' · 🔒 Tidak tersedia untuk Tarik Tambang'}
              </div>
            </div>
            <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => hapus(s.id)}>Hapus</button>
          </div>
        </div>
      ))}
    </div>
  )
}
