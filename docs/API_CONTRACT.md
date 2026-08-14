# API Contract — Pintaria

Base URL: `https://api.pintaria.app` (contoh)
Auth: JWT Bearer token, di-issue saat login. Token menyimpan `pengguna_id`, `sekolah_id`, `role`.
Semua endpoint list mendukung `?page=&size=` (pagination wajib — lihat DATABASE_SCHEMA.md §6).

Format response standar:
```json
{ "data": ..., "meta": { "page": 1, "size": 20, "total": 134 } }
```
Format error standar:
```json
{ "error": { "code": "AKUN_NONAKTIF", "message": "Akun kamu sedang nonaktif." } }
```

---

## 1. Auth

| Method | Path | Role | Keterangan |
|---|---|---|---|
| POST | `/auth/login` | publik | body: `email`, `password`. Validasi 2 level: status akun → status sekolah |
| POST | `/auth/logout` | semua | |
| POST | `/auth/reset-password/{pengguna_id}` | super_admin (target: admin), admin/kepala_sekolah (target: guru/kepsek/wakepsek) | tercatat ke audit_log |

---

## 2. Super Admin — Sekolah

| Method | Path | Keterangan |
|---|---|---|
| GET | `/superadmin/sekolah` | list semua sekolah, pagination |
| POST | `/superadmin/sekolah` | daftarkan sekolah baru manual (generate akun admin awal) |
| PATCH | `/superadmin/sekolah/{id}` | edit data sekolah |
| PATCH | `/superadmin/sekolah/{id}/status` | aktif/nonaktif (cascading ke semua akun sekolah) |
| GET | `/superadmin/sekolah/{id}/detail` | read-only: guru, siswa, sesi ringkas |

---

## 3. Super Admin — Bank Soal Global

| Method | Path | Keterangan |
|---|---|---|
| GET | `/superadmin/bank-soal?jenjang_pendidikan=&mapel_id=` | list soal global |
| POST | `/superadmin/bank-soal` | tambah manual, wajib isi `jenjang_pendidikan` |
| POST | `/superadmin/bank-soal/import` | import Excel (multipart) |
| PATCH | `/superadmin/bank-soal/{id}` | |
| DELETE | `/superadmin/bank-soal/{id}` | |

---

## 4. Admin Sekolah / Kepala Sekolah / Wakil Kepsek

### Guru
| Method | Path | Keterangan |
|---|---|---|
| GET | `/sekolah/guru` | list guru (termasuk kepsek/wakepsek), filter role |
| POST | `/sekolah/guru` | tambah manual |
| POST | `/sekolah/guru/import` | import Excel (multipart) |
| PATCH | `/sekolah/guru/{id}` | edit |
| PATCH | `/sekolah/guru/{id}/status` | aktif/nonaktif |
| POST | `/sekolah/guru/{id}/reset-password` | |

### Kelas
| Method | Path | Keterangan |
|---|---|---|
| GET | `/sekolah/kelas?tahun_ajaran=&semester=` | list |
| POST | `/sekolah/kelas` | buat kelas, assign wali kelas |
| PATCH | `/sekolah/kelas/{id}` | edit, ganti wali kelas |
| POST | `/sekolah/kelas/{id}/guru-mapel` | assign guru mapel ke kelas (guru_id, mapel_id, tahun_ajaran, semester) |

### Siswa (lintas kelas)
| Method | Path | Keterangan |
|---|---|---|
| GET | `/sekolah/siswa?kelas_id=&status=` | list |
| PATCH | `/sekolah/siswa/{id}/status` | aktif/nonaktif |

### Mapel
| Method | Path | Keterangan |
|---|---|---|
| GET | `/sekolah/mapel` | |
| POST | `/sekolah/mapel` | |
| PATCH | `/sekolah/mapel/{id}` | |
| DELETE | `/sekolah/mapel/{id}` | |

### Audit Log
| Method | Path | Keterangan |
|---|---|---|
| GET | `/sekolah/audit-log?page=&size=` | |
| GET | `/sekolah/audit-log/export` | list file Excel hasil auto-export |
| GET | `/sekolah/audit-log/export/{batch_id}/download` | download 1 file |
| DELETE | `/sekolah/audit-log?sampai_id=` | validasi sequential + sudah-export (lihat DATABASE_SCHEMA.md §4) |

### Profil
| Method | Path | Keterangan |
|---|---|---|
| GET | `/me/profil` | |
| PATCH | `/me/profil` | nama, dll |
| POST | `/me/profil/foto` | upload foto (multipart) |

---

## 5. Guru

### Siswa Kelas
| Method | Path | Role | Keterangan |
|---|---|---|---|
| GET | `/guru/kelas/{kelas_id}/siswa` | wali & mapel | wali: full data; mapel: read-only (enforced di RLS, bukan di endpoint) |
| POST | `/guru/kelas/{kelas_id}/siswa` | wali only | tambah manual |
| POST | `/guru/kelas/{kelas_id}/siswa/import` | wali only | import Excel |
| PATCH | `/guru/siswa/{id}` | wali only | termasuk upload foto siswa |

### Bank Soal
| Method | Path | Keterangan |
|---|---|---|
| GET | `/guru/bank-soal?mapel_id=&level=&dibuat_oleh=` | shared se-sekolah |
| POST | `/guru/bank-soal` | tambah manual |
| POST | `/guru/bank-soal/import` | import Excel |
| PATCH | `/guru/bank-soal/{id}` | hanya oleh pembuat *(pending konfirmasi — lihat PRD §14)* |
| DELETE | `/guru/bank-soal/{id}` | hanya oleh pembuat |

### Paket Soal
| Method | Path | Keterangan |
|---|---|---|
| GET | `/guru/paket-soal?kelas_id=` | |
| POST | `/guru/paket-soal` | body: nama, kelas_id, jadwal, list bank_soal_id + urutan |
| PATCH | `/guru/paket-soal/{id}` | |
| DELETE | `/guru/paket-soal/{id}` | |

### Sesi Game
| Method | Path | Keterangan |
|---|---|---|
| POST | `/guru/sesi` | buat sesi → generate token 7 karakter. body: kelas_id, sumber_soal (acak/paket), level, operasi, jumlah_soal, jumlah_kelompok, metode_pembagian (acak/manual + assignment jika manual) |
| GET | `/guru/sesi/{id}` | detail + status realtime peserta |
| PATCH | `/guru/sesi/{id}/mulai` | ubah status → berlangsung |
| PATCH | `/guru/sesi/{id}/selesai` | finalisasi skor & ranking |
| GET | `/guru/sesi?kelas_id=&page=` | riwayat sesi |
| GET | `/guru/sesi/{id}/hasil` | skor individu, skor tim, ranking |

### Leaderboard
| Method | Path | Keterangan |
|---|---|---|
| GET | `/guru/kelas/{kelas_id}/leaderboard?filter=individu\|tim&dari=&sampai=` | agregat on-the-fly dari `sesi_jawaban`/`sesi_peserta` |

---

## 6. Gameplay (Spring Boot menulis, Supabase Postgres Changes menyiarkan — lihat DATABASE_SCHEMA.md §8)

Endpoint REST di bawah ini adalah **satu-satunya jalur tulis** untuk state sesi & skor (server otoritatif — lihat PRD §6A.6). Klien tidak pernah menghitung/menyiarkan skor sendiri; mereka subscribe ke perubahan baris `sesi_game`/`sesi_team`/`sesi_peserta` lewat Supabase Realtime (Postgres Changes) untuk menerima update.

| Method | Path | Role | Keterangan |
|---|---|---|---|
| GET | `/sesi/{token}` | publik (device siswa) | validasi token & status sesi |
| GET | `/sesi/{token}/siswa-list` | publik | daftar nama siswa dari kelas yang terikat sesi (untuk dipilih saat join) |
| POST | `/sesi/{token}/join` | publik | body: `siswa_id`. Validasi: siswa belum dipilih peserta lain di sesi ini, status sesi masih `menunggu` (ditolak jika sudah `berlangsung` — lihat PRD §6A.4) |
| POST | `/guru/sesi/{id}/mulai-ronde` | guru (pemilik sesi) | generate `sesi_soal` sekali di awal jika belum ada (PRD §6A.1), set `soal_aktif_urutan=1`, `soal_mulai_at=now()`, `status='berlangsung'` |
| POST | `/sesi/{token}/jawab` | peserta sesi | body: `sesi_peserta_id`, `jawaban`. Server memvalidasi: ronde ini memang sedang aktif, belum lewat batas waktu (dihitung dari `soal_mulai_at`, bukan waktu klien), siswa belum submit untuk `sesi_soal_id` ini → tulis `sesi_jawaban` + update `skor_individu` + `total_skor` dalam 1 transaction |
| POST | `/guru/sesi/{id}/ronde-berikutnya` | guru | pindah ke `soal_aktif_urutan` selanjutnya, reset `soal_mulai_at`; jika sudah soal terakhir → set `status='selesai'` (finalisasi ranking) |
| PATCH | `/guru/sesi/{id}/jeda` | guru | set `is_paused=true`, bekukan sisa waktu ronde berjalan |
| PATCH | `/guru/sesi/{id}/lanjutkan` | guru | set `is_paused=false`, lanjutkan timer dari sisa waktu yang dibekukan |

---

## 7. Konvensi Umum

- Semua endpoint yang mengubah status akun (aktif/nonaktif) dan reset password otomatis menulis ke `audit_log`
- Endpoint list wajib mendukung pagination (`page`, `size`) — tidak ada endpoint yang mengembalikan seluruh data tanpa batas
- Validasi RLS di level database (Supabase) adalah lapisan terakhir; validasi role di endpoint Spring Boot adalah lapisan pertama (defense in depth)

## 8. Keamanan Endpoint (lihat PRD §17 untuk kebijakan lengkap)

- `POST /auth/login` dan `POST /sesi/{token}/join` dikenakan **rate limiting** (per IP dan/atau per akun/token) untuk mencegah brute-force menebak password maupun token sesi
- Access token JWT bersifat short-lived; refresh token disimpan di httpOnly cookie (lihat TECH_SPEC.md §5) — tidak ada token permanen
- Endpoint `/sesi/{token}/*` (jalur siswa, tanpa login) hanya menerima `siswa_id` yang ada di daftar kelas terkait sesi tersebut — request dengan `siswa_id` di luar kelas itu ditolak, bukan hanya difilter di UI
- Endpoint yang mengembalikan foto (`foto_url`, `logo_url`) menghasilkan signed URL bermasa berlaku singkat, bukan URL permanen publik
