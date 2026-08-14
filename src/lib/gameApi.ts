// Klien tipis untuk endpoint game — docs/API_CONTRACT.md §5, §6.
import { api } from './api'

export type SesiStatus = 'menunggu' | 'berlangsung' | 'selesai'
export type MetodePembagian = 'acak' | 'manual'

export type SesiResponse = {
  id: string
  token: string
  kelasId: string
  namaKelas: string
  jumlahSoal: number
  jumlahKelompok: number
  metodePembagian: MetodePembagian
  modeDevice: string | null
  status: SesiStatus
  isPaused: boolean
  soalAktifUrutan: number | null
  createdAt: string
  realtimeToken: string | null
}

export type PesertaDetail = { id: string; siswaId: string; nama: string; teamId: string | null; skorIndividu: number }
export type TeamDetail = { id: string; namaTeam: string; totalSkor: number; anggota: PesertaDetail[] }
export type SesiDetailResponse = { sesi: SesiResponse; teams: TeamDetail[]; pesertaTanpaTim: PesertaDetail[] }

export type SoalAktifResponse = {
  urutan: number
  totalSoal: number
  pertanyaan: string
  opsiJawaban: string[] | null
  soalMulaiAt: string
  durasiDetik: number
  isPaused: boolean
}

export type PembahasanResponse = { urutan: number; pertanyaan: string; jawabanBenar: string }
export type JawabResponse = { benar: boolean; poinDidapat: number; skorIndividuTerkini: number }

export type RankedTeam = { id: string; namaTeam: string; totalSkor: number; ranking: number }
export type RankedIndividu = { siswaId: string; nama: string; skorIndividu: number; ranking: number }
export type HasilResponse = { rankingTim: RankedTeam[]; rankingIndividu: RankedIndividu[]; seriTim: boolean }

export type SesiCreateRequest = {
  kelasId: string
  sumberSoal: 'acak' | 'paket'
  paketSoalId?: string | null
  level?: number | null
  operasi?: string[] | null
  jumlahSoal?: number | null
  jumlahKelompok: number
  metodePembagian: MetodePembagian
  modeDevice?: string | null
}

export type LeaderboardIndividuEntry = { siswaId: string; nama: string; totalSkor: number; jumlahSesiIkut: number; jumlahMenang: number }
export type LeaderboardTimEntry = { sesiId: string; tanggal: string; namaTeam: string; totalSkor: number; menang: boolean }

export const gameApi = {
  buatSesi: (body: SesiCreateRequest) => api.post<SesiResponse>('/guru/sesi', body),
  detail: (sesiId: string) => api.get<SesiDetailResponse>(`/guru/sesi/${sesiId}`),
  mulaiRonde: (sesiId: string) => api.post<SesiResponse>(`/guru/sesi/${sesiId}/mulai-ronde`),
  rondeBerikutnya: (sesiId: string) => api.post<SesiResponse>(`/guru/sesi/${sesiId}/ronde-berikutnya`),
  selesai: (sesiId: string) => api.patch<SesiResponse>(`/guru/sesi/${sesiId}/selesai`),
  jeda: (sesiId: string) => api.patch<SesiResponse>(`/guru/sesi/${sesiId}/jeda`),
  lanjutkan: (sesiId: string) => api.patch<SesiResponse>(`/guru/sesi/${sesiId}/lanjutkan`),
  assignTeam: (sesiId: string, pesertaId: string, teamId: string) =>
    api.post<void>(`/guru/sesi/${sesiId}/peserta/${pesertaId}/team?teamId=${teamId}`),
  hasil: (sesiId: string) => api.get<HasilResponse>(`/guru/sesi/${sesiId}/hasil`),
  hasilPublik: (sesiId: string) => api.get<HasilResponse>(`/sesi-hasil/${sesiId}`),
  riwayat: (kelasId?: string) => api.get<SesiResponse[]>(`/guru/sesi${kelasId ? `?kelasId=${kelasId}` : ''}`),

  soalAktif: (token: string) => api.get<SoalAktifResponse>(`/sesi/${token}/soal-aktif`),
  pembahasan: (token: string, urutan: number) => api.get<PembahasanResponse>(`/sesi/${token}/pembahasan?urutan=${urutan}`),
  jawab: (token: string, sesiPesertaId: string, jawaban: string) =>
    api.post<JawabResponse>(`/sesi/${token}/jawab`, { sesiPesertaId, jawaban }),
  realtimeToken: (token: string) => api.get<string>(`/sesi/${token}/realtime-token`),

  leaderboardIndividu: (kelasId: string) =>
    api.get<LeaderboardIndividuEntry[]>(`/guru/kelas/${kelasId}/leaderboard?filter=individu`),
  leaderboardTim: (kelasId: string) =>
    api.get<LeaderboardTimEntry[]>(`/guru/kelas/${kelasId}/leaderboard?filter=tim`),
}
