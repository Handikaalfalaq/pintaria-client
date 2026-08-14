// Paket Soal — docs/API_CONTRACT.md §5, docs/PRD.md §12.3.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'

type Kelas = { id: string; namaKelas: string }
type Soal = { id: string; pertanyaan: string; kompatibelTarikTambang: boolean }
type Paket = { id: string; namaPaket: string; kelasId: string; namaKelas: string; jadwalTanggal: string; jadwalJam: string; bankSoalIds: string[] }

export function PaketSoalListPage() {
  const [kelasList, setKelasList] = useState<Kelas[]>([])
  const [soalList, setSoalList] = useState<Soal[]>([])
  const [kelasId, setKelasId] = useState('')
  const [paketList, setPaketList] = useState<Paket[] | null>(null)

  const [namaPaket, setNamaPaket] = useState('')
  const [jadwalTanggal, setJadwalTanggal] = useState('')
  const [jadwalJam, setJadwalJam] = useState('07:00')
  const [dipilih, setDipilih] = useState<string[]>([])

  useEffect(() => {
    api.get<Kelas[]>('/sekolah/kelas').then(setKelasList).catch(() => {})
    api.get<Soal[]>('/guru/bank-soal').then((soal) => setSoalList(soal.filter((s) => s.kompatibelTarikTambang))).catch(() => {})
  }, [])

  useEffect(() => {
    if (!kelasId) { setPaketList(null); return }
    api.get<Paket[]>(`/guru/paket-soal?kelasId=${kelasId}`).then(setPaketList).catch(() => setPaketList([]))
  }, [kelasId])

  const toggleSoal = (id: string) => {
    setDipilih((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]))
  }

  const buat = async (e: FormEvent) => {
    e.preventDefault()
    if (!kelasId || dipilih.length === 0) return
    await api.post('/guru/paket-soal', {
      namaPaket, kelasId, jadwalTanggal, jadwalJam: `${jadwalJam}:00`, bankSoalIds: dipilih,
    })
    setNamaPaket(''); setDipilih([])
    api.get<Paket[]>(`/guru/paket-soal?kelasId=${kelasId}`).then(setPaketList)
  }

  const hapus = async (id: string) => {
    await api.delete(`/guru/paket-soal/${id}`)
    api.get<Paket[]>(`/guru/paket-soal?kelasId=${kelasId}`).then(setPaketList)
  }

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>📦 Paket Soal</h2>
      <p style={{ color: 'var(--ink-soft)', fontSize: 13.5, marginTop: -8 }}>
        Kelompokkan soal terpilih untuk dipakai sebagai sumber soal saat buat sesi (docs/PRD.md §12.3).
      </p>

      <label className="field-label">Kelas</label>
      <select className="text-input" style={{ marginBottom: 20, maxWidth: 260 }} value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
        <option value="">Pilih kelas...</option>
        {kelasList.map((k) => <option key={k.id} value={k.id}>{k.namaKelas}</option>)}
      </select>

      {kelasId && (
        <>
          <form onSubmit={buat} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <div>
                <label className="field-label">Nama Paket</label>
                <input className="text-input" value={namaPaket} onChange={(e) => setNamaPaket(e.target.value)} required />
              </div>
              <div>
                <label className="field-label">Tanggal</label>
                <input type="date" className="text-input" value={jadwalTanggal} onChange={(e) => setJadwalTanggal(e.target.value)} required />
              </div>
              <div>
                <label className="field-label">Jam</label>
                <input type="time" className="text-input" value={jadwalJam} onChange={(e) => setJadwalJam(e.target.value)} required />
              </div>
            </div>

            <label className="field-label">Pilih Soal (hanya pilihan ganda — kompatibel Tarik Tambang)</label>
            <div style={{ maxHeight: 220, overflow: 'auto', border: '1px solid #F0E6D2', borderRadius: 12, padding: 8, marginBottom: 14 }}>
              {soalList.length === 0 && <p style={{ fontSize: 13, color: 'var(--ink-soft)' }}>Belum ada soal pilihan ganda di bank soal.</p>}
              {soalList.map((s) => (
                <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 4px', fontSize: 13.5, cursor: 'pointer' }}>
                  <input type="checkbox" checked={dipilih.includes(s.id)} onChange={() => toggleSoal(s.id)} />
                  {s.pertanyaan}
                </label>
              ))}
            </div>

            <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '10px 20px' }} disabled={dipilih.length === 0}>
              + Buat Paket ({dipilih.length} soal)
            </button>
          </form>

          {paketList?.length === 0 && (
            <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 30 }}>
              <p style={{ color: 'var(--ink-soft)' }}>Belum ada paket soal untuk kelas ini.</p>
            </div>
          )}
          {paketList?.map((p) => (
            <div key={p.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{p.namaPaket}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{p.jadwalTanggal} {p.jadwalJam?.slice(0, 5)} · {p.bankSoalIds.length} soal</div>
              </div>
              <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => hapus(p.id)}>Hapus</button>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
