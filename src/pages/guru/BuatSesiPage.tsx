// Guru: buat sesi Tarik Tambang Matematika — docs/PRD.md §11, §12.3, docs/API_CONTRACT.md §5.

import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../lib/api'
import { gameApi } from '../../lib/gameApi'

type KelasOption = { id: string; namaKelas: string }
type PaketOption = { id: string; namaPaket: string; bankSoalIds: string[] }

const OPERASI_OPTIONS = [
  { simbol: '+', label: 'Tambah' },
  { simbol: '-', label: 'Kurang' },
  { simbol: 'x', label: 'Kali' },
  { simbol: ':', label: 'Bagi' },
]

export function BuatSesiPage() {
  const navigate = useNavigate()
  const [kelasList, setKelasList] = useState<KelasOption[]>([])
  const [kelasId, setKelasId] = useState('')
  const [sumberSoal, setSumberSoal] = useState<'acak' | 'paket'>('acak')
  const [paketList, setPaketList] = useState<PaketOption[]>([])
  const [paketSoalId, setPaketSoalId] = useState('')
  const [level, setLevel] = useState(1)
  const [operasi, setOperasi] = useState<string[]>([])
  const [jumlahSoal, setJumlahSoal] = useState(10)
  const [jumlahKelompok, setJumlahKelompok] = useState(2)
  const [metodePembagian, setMetodePembagian] = useState<'acak' | 'manual'>('acak')
  const [modeDevice, setModeDevice] = useState<'personal' | 'sharing'>('personal')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<KelasOption[]>('/sekolah/kelas').then(setKelasList).catch(() => {})
  }, [])

  useEffect(() => {
    setPaketSoalId('')
    if (!kelasId) { setPaketList([]); return }
    api.get<PaketOption[]>(`/guru/paket-soal?kelasId=${kelasId}`).then(setPaketList).catch(() => setPaketList([]))
  }, [kelasId])

  const toggleOperasi = (simbol: string) => {
    setOperasi((prev) => (prev.includes(simbol) ? prev.filter((o) => o !== simbol) : [...prev, simbol]))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!kelasId) {
      setError('Pilih kelas dulu ya.')
      return
    }
    if (sumberSoal === 'paket' && !paketSoalId) {
      setError('Pilih paket soal dulu ya.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const sesi = await gameApi.buatSesi({
        kelasId,
        sumberSoal,
        paketSoalId: sumberSoal === 'paket' ? paketSoalId : null,
        level: sumberSoal === 'acak' ? level : null,
        operasi: sumberSoal === 'acak' && operasi.length > 0 ? operasi : null,
        jumlahSoal: sumberSoal === 'acak' ? jumlahSoal : null,
        jumlahKelompok,
        metodePembagian,
        modeDevice,
      })
      navigate(`/guru/sesi/${sesi.id}/host`)
    } catch {
      setError('Gagal membuat sesi. Coba lagi.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ maxWidth: 480, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>🪢 Buat Sesi — Tarik Tambang Matematika</h2>
      <form onSubmit={submit} style={{ background: '#fff', borderRadius: 20, padding: 24, boxShadow: '0 12px 30px rgba(0,0,0,0.08)' }}>
        <label className="field-label" htmlFor="kelas">Kelas</label>
        <select id="kelas" className="text-input" style={{ marginBottom: 14 }} value={kelasId} onChange={(e) => setKelasId(e.target.value)}>
          <option value="">Pilih kelas...</option>
          {kelasList.map((k) => (
            <option key={k.id} value={k.id}>{k.namaKelas}</option>
          ))}
        </select>

        <label className="field-label">Sumber Soal</label>
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button type="button" onClick={() => setSumberSoal('acak')}
            className={sumberSoal === 'acak' ? 'btn-fun merah' : 'btn-outline'}>Acak dari Bank Soal</button>
          <button type="button" onClick={() => setSumberSoal('paket')}
            className={sumberSoal === 'paket' ? 'btn-fun merah' : 'btn-outline'}>Pakai Paket Soal</button>
        </div>

        {sumberSoal === 'paket' && (
          <>
            <label className="field-label" htmlFor="paket">Paket Soal</label>
            <select id="paket" className="text-input" style={{ marginBottom: 14 }} value={paketSoalId} onChange={(e) => setPaketSoalId(e.target.value)}>
              <option value="">Pilih paket...</option>
              {paketList.map((p) => (
                <option key={p.id} value={p.id}>{p.namaPaket} ({p.bankSoalIds.length} soal)</option>
              ))}
            </select>
            {kelasId && paketList.length === 0 && (
              <p style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: -8, marginBottom: 14 }}>
                Belum ada paket soal untuk kelas ini — buat dulu di halaman Paket Soal.
              </p>
            )}
          </>
        )}

        {sumberSoal === 'acak' && (
          <>
            <label className="field-label" htmlFor="level">Level</label>
            <input id="level" type="number" min={1} className="text-input" style={{ marginBottom: 14 }}
              value={level} onChange={(e) => setLevel(Number(e.target.value))} />

            <label className="field-label">Jenis Operasi (kosongkan = semua)</label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
              {OPERASI_OPTIONS.map((op) => (
                <button
                  type="button"
                  key={op.simbol}
                  onClick={() => toggleOperasi(op.simbol)}
                  className={operasi.includes(op.simbol) ? 'pill merah' : 'pill'}
                  style={{ border: '1.5px solid #E5D9C3', background: operasi.includes(op.simbol) ? undefined : '#fff', cursor: 'pointer' }}
                >
                  {op.label} ({op.simbol})
                </button>
              ))}
            </div>

            <label className="field-label" htmlFor="jumlahSoal">Jumlah Soal</label>
            <input id="jumlahSoal" type="number" min={1} className="text-input" style={{ marginBottom: 14 }}
              value={jumlahSoal} onChange={(e) => setJumlahSoal(Number(e.target.value))} />
          </>
        )}

        <label className="field-label" htmlFor="jumlahKelompok">Jumlah Kelompok</label>
        <input id="jumlahKelompok" type="number" min={2} className="text-input" style={{ marginBottom: 14 }}
          value={jumlahKelompok} onChange={(e) => setJumlahKelompok(Number(e.target.value))} />

        <label className="field-label">Metode Pembagian</label>
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          <button type="button" onClick={() => setMetodePembagian('acak')}
            className={metodePembagian === 'acak' ? 'btn-fun merah' : 'btn-outline'}>Acak Otomatis</button>
          <button type="button" onClick={() => setMetodePembagian('manual')}
            className={metodePembagian === 'manual' ? 'btn-fun merah' : 'btn-outline'}>Atur Manual</button>
        </div>

        <label className="field-label">Mode Device</label>
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          <button type="button" onClick={() => setModeDevice('personal')}
            className={modeDevice === 'personal' ? 'btn-fun merah' : 'btn-outline'}>Personal (1 siswa 1 HP)</button>
          <button type="button" onClick={() => setModeDevice('sharing')}
            className={modeDevice === 'sharing' ? 'btn-fun merah' : 'btn-outline'}>Sharing/Bergiliran</button>
        </div>
        {modeDevice === 'sharing' && (
          <p style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: -12, marginBottom: 18 }}>
            Beberapa siswa bergantian pakai 1 HP — cocok untuk SD (docs/PRD.md §5.3.1).
          </p>
        )}

        {error && <p className="error-text" style={{ marginBottom: 14 }}>{error}</p>}

        <button type="submit" className="btn-fun merah" disabled={submitting}>
          {submitting ? 'Membuat sesi...' : 'Buat Sesi & Buka Lobby 🚀'}
        </button>
      </form>
    </div>
  )
}
