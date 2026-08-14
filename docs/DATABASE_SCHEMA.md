# Database Schema — Pintaria

Database: **PostgreSQL (Supabase)**. Semua tabel multi-tenant menggunakan `sekolah_id` untuk isolasi antar sekolah, ditegakkan lewat **Row Level Security (RLS)**.

Prinsip desain (lihat PRD §6 & §5.4):
- Generik lintas game — tabel sesi/peserta/skor tidak spesifik ke satu game
- Device-agnostic — tidak ada identitas device permanen di tabel inti
- "Menang" adalah hasil turunan dari ranking skor, bukan kolom status tetap
- Soft delete untuk data penting; index pada kolom yang sering difilter/join

---

## 1. Tenant & Identitas

### `sekolah`
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| nama | text | |
| kota | text | |
| jenjang_pendidikan | enum('tk','sd','smp','sma','kuliah') | dipakai untuk memfilter bank soal global mana yang relevan |
| logo_url | text nullable | foto/logo profil sekolah |
| status | enum('aktif','nonaktif') | dikontrol super admin |
| created_at | timestamptz | |
| deleted_at | timestamptz nullable | soft delete |

### `pengguna_sekolah`
Menampung Super Admin (lintas sekolah, `sekolah_id` null), Admin Sekolah, Kepala Sekolah, Wakil Kepala Sekolah, dan Guru.

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| sekolah_id | uuid FK → sekolah, nullable | null khusus untuk super_admin |
| nama | text | |
| email | text unique | |
| password_hash | text | hash bcrypt/Argon2 — tidak pernah plain text (lihat PRD §17.1) |
| foto_url | text nullable | foto profil |
| role | enum('super_admin','admin','kepala_sekolah','wakil_kepala_sekolah','guru') | |
| status | enum('aktif','nonaktif') | |
| created_at | timestamptz | |
| deleted_at | timestamptz nullable | |

**Index:** `(sekolah_id)`, `(email)`, `(role)`

### `mapel`
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| sekolah_id | uuid FK → sekolah, nullable | null = mapel global/master (misal Matematika, IPA — dipakai lintas sekolah); diisi = mapel custom milik 1 sekolah |
| nama_mapel | text | |

### `kelas`
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| sekolah_id | uuid FK → sekolah | |
| nama_kelas | text | misal "4A" |
| tahun_ajaran | text | format "2025/2026" |
| semester | smallint | 1 atau 2 |
| wali_kelas_id | uuid FK → pengguna_sekolah, nullable | |

**Constraint:** unique `(kelas_id sumber, tahun_ajaran, semester)` tidak berlaku ganda untuk `wali_kelas_id` yang sama di kelas & periode yang sama.
**Index:** `(sekolah_id, tahun_ajaran, semester)`

### `guru_kelas_mapel`
Relasi guru ↔ kelas ↔ mapel, per tahun ajaran & semester (guru bisa merangkap wali kelas + guru mapel, lintas kelas).

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| guru_id | uuid FK → pengguna_sekolah | |
| kelas_id | uuid FK → kelas | |
| mapel_id | uuid FK → mapel, nullable | null jika baris ini murni untuk sub_role wali |
| tahun_ajaran | text | |
| semester | smallint | |
| sub_role | enum('wali','mapel') | |

**Index:** `(guru_id)`, `(kelas_id, tahun_ajaran, semester)`

### `siswa`
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| sekolah_id | uuid FK → sekolah | |
| nama | text | |
| foto_url | text nullable | diinput manual oleh guru/wali kelas |
| status_global | enum('aktif','nonaktif') | nonaktif = keluar/lulus dari sekolah |
| created_at | timestamptz | |
| deleted_at | timestamptz nullable | |

**Index:** `(sekolah_id)`

### `siswa_kelas`
Riwayat penempatan siswa per kelas per periode (siswa naik kelas tiap tahun ajaran).

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| siswa_id | uuid FK → siswa | |
| kelas_id | uuid FK → kelas | |
| tahun_ajaran | text | |
| semester | smallint | |
| status | enum('aktif','nonaktif') | status keanggotaan di kelas/periode ini |

**Index:** `(siswa_id)`, `(kelas_id, tahun_ajaran, semester)`

---

## 2. Bank Soal

### `bank_soal`
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| sekolah_id | uuid FK → sekolah, **nullable** | null = soal global (dibuat Super Admin), diisi = soal milik 1 sekolah (dibuat guru) |
| jenjang_pendidikan | enum('tk','sd','smp','sma','kuliah') nullable | wajib diisi jika soal global (`sekolah_id` null); untuk soal sekolah, mengikuti jenjang sekolahnya |
| mapel_id | uuid FK → mapel | |
| dibuat_oleh_pengguna_id | uuid FK → pengguna_sekolah | bisa guru (role='guru') atau super admin (role='super_admin') |
| tipe_soal | enum('pilihan_ganda','essay') | |
| level | smallint | |
| operasi | enum('+','-','x',':') nullable | khusus Matematika |
| pertanyaan | text | |
| opsi_jawaban | jsonb nullable | khusus pilihan ganda |
| jawaban_benar | text | |
| deleted_at | timestamptz nullable | |

**Aturan visibilitas:** guru melihat soal dengan `sekolah_id` = sekolahnya sendiri **ATAU** `sekolah_id IS NULL AND jenjang_pendidikan` sesuai jenjang sekolahnya (soal global Super Admin).
**Index:** `(sekolah_id, mapel_id)`, `(jenjang_pendidikan)`, `(dibuat_oleh_pengguna_id)`

### `paket_soal`
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| sekolah_id | uuid FK → sekolah | |
| dibuat_oleh_guru_id | uuid FK → pengguna_sekolah | |
| nama_paket | text | |
| kelas_id | uuid FK → kelas | |
| jadwal_tanggal | date | |
| jadwal_jam | time | |

### `paket_soal_item`
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| paket_soal_id | uuid FK → paket_soal | |
| bank_soal_id | uuid FK → bank_soal | |
| urutan | smallint | |

---

## 3. Game & Sesi (generik, lintas game)

### `game_tipe`
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| nama | text | misal "Tarik Tambang Matematika" |

### `sesi_game`
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| sekolah_id | uuid FK → sekolah | |
| game_tipe_id | uuid FK → game_tipe | |
| guru_id | uuid FK → pengguna_sekolah | |
| kelas_id | uuid FK → kelas | |
| paket_soal_id | uuid FK → paket_soal, nullable | jika sesi memakai paket yang sudah disiapkan |
| token | varchar(7) unique (per sesi aktif) | 7 karakter, hindari 0/O/1/I/l |
| level | smallint nullable | jika sumber soal = acak dari bank soal |
| operasi_soal | jsonb nullable | array operasi yang dipilih |
| jumlah_soal | smallint | |
| jumlah_kelompok | smallint | default 2 |
| metode_pembagian | enum('acak','manual') | |
| mode_device | varchar nullable | metadata opsional, additive (lihat PRD §5.4) |
| status | enum('menunggu','berlangsung','selesai') | lihat state machine PRD §6A.5 — transisi satu arah, tidak bisa mundur |
| is_paused | boolean default false | flag pause/resume (PRD §6B.2), terpisah dari `status` |
| soal_aktif_urutan | smallint nullable | ronde/soal keberapa yang sedang aktif, dipakai host & siswa untuk sinkron ulang saat reconnect |
| soal_mulai_at | timestamptz nullable | timestamp server saat ronde aktif dimulai — basis validasi waktu jawaban di backend (PRD §6A.6), tidak dipercaya dari klien |
| created_at | timestamptz | |

**Index:** `(sekolah_id, created_at)`, `(token)` unique partial where status != 'selesai', `(kelas_id)`

### `sesi_soal`
Daftar soal **tetap** untuk satu sesi, ditentukan sekali di awal (saat status masih `menunggu`) — lihat PRD §6A.1. Mencegah soal duplikat dan menjaga urutan konsisten meski ada siswa reconnect di tengah sesi.

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| sesi_id | uuid FK → sesi_game | |
| bank_soal_id | uuid FK → bank_soal | |
| urutan | smallint | ronde ke berapa (1, 2, 3, ...) |

**Constraint:** unique `(sesi_id, urutan)`, unique `(sesi_id, bank_soal_id)` — soal yang sama tidak boleh muncul 2x dalam satu sesi.
**Index:** `(sesi_id, urutan)`

### `sesi_team`
Generik untuk 2 tim atau lebih.

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| sesi_id | uuid FK → sesi_game | |
| nama_team | text | misal "Tim Merah" |
| total_skor | integer default 0 | akumulasi `skor_individu` seluruh anggota (PRD §6A.2) — diupdate dalam transaction yang sama saat jawaban ditulis |

Ranking tim = `ORDER BY total_skor DESC` per `sesi_id`. "Menang" = ranking 1 (turunan, tidak disimpan sebagai kolom terpisah). Skor imbang antar tim ditampilkan sebagai seri, tidak dipaksa unik (PRD §6A.3).

### `sesi_peserta`
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| sesi_id | uuid FK → sesi_game | |
| siswa_id | uuid FK → siswa | |
| team_id | uuid FK → sesi_team | |
| skor_individu | integer default 0 | +10 per jawaban benar (PRD §6A.2), tidak ada pengurangan untuk salah |

**Constraint:** unique `(sesi_id, siswa_id)` — 1 siswa hanya bisa join 1x per sesi.
**Index:** `(sesi_id)`, `(siswa_id)`

### `sesi_jawaban`
Granular, basis semua agregat skor/history. Ditulis **hanya oleh backend** setelah validasi server-side (PRD §6A.6) — klien tidak pernah menulis skor langsung.

| Kolom | Tipe | Keterangan |
|---|---|---|
| id | uuid PK | |
| sesi_peserta_id | uuid FK → sesi_peserta | |
| sesi_soal_id | uuid FK → sesi_soal | ronde spesifik dalam sesi ini (bukan langsung ke `bank_soal_id` — join lewat `sesi_soal` untuk tahu soal itu ronde ke berapa) |
| jawaban | text | |
| benar | boolean | |
| waktu_jawab | timestamptz | |

**Constraint:** unique `(sesi_peserta_id, sesi_soal_id)` — 1 siswa hanya bisa submit 1x per ronde, mencegah double-submit menggandakan skor.
**Index:** `(sesi_peserta_id)`, `(sesi_soal_id)`

> Leaderboard/ranking lintas sesi dihitung **on-the-fly** (agregat `GROUP BY siswa_id`) untuk MVP — bukan tabel ringkasan terpisah, sesuai prinsip "jangan over-engineer di awal" (lihat PRD §18). Bisa dioptimasi ke tabel materialized nanti jika data sudah besar.

---

## 4. Audit Log

### `audit_log`
| Kolom | Tipe | Keterangan |
|---|---|---|
| id | bigserial PK | urutan sequential jadi basis aturan hapus |
| sekolah_id | uuid FK → sekolah | |
| pengguna_id | uuid FK → pengguna_sekolah | target aksi |
| dilakukan_oleh_id | uuid FK → pengguna_sekolah | |
| aksi | enum('reset_password','aktivasi','nonaktivasi', ...) | generik, gampang ditambah value baru |
| keterangan | text nullable | |
| timestamp | timestamptz | |
| status_export | enum('belum','sudah') default 'belum' | |
| exported_at | timestamptz nullable | |
| export_batch_id | uuid nullable | grouping per file Excel |

**Aturan hapus (lihat PRD §12):** hapus hanya berurutan berdasarkan `id`, dan hanya dieksekusi jika seluruh baris dalam rentang punya `status_export = 'sudah'`. Query validasi:
```sql
SELECT COUNT(*) FROM audit_log
WHERE sekolah_id = :sekolah_id AND id <= :batas_id AND status_export = 'belum';
-- hasil > 0 → tolak proses hapus
```
Proses hapus dibungkus dalam 1 transaction (`@Transactional`) untuk menghindari race condition.

---

## 5. RLS Policy — Garis Besar

| Role | SELECT | INSERT/UPDATE/DELETE |
|---|---|---|
| `super_admin` | Semua tabel, semua sekolah | Hanya tabel `sekolah` |
| `admin` / `kepala_sekolah` | Semua data `sekolah_id` miliknya | Full, dalam `sekolah_id` miliknya |
| `wakil_kepala_sekolah` | Semua data `sekolah_id` miliknya | Tidak ada (read-only) |
| `guru` (sub_role wali) | Data siswa di kelas yang diampu | CRUD siswa di kelas yang diampu |
| `guru` (sub_role mapel) | Data siswa di kelas yang diajar | Read-only siswa; CRUD sesi & bank soal miliknya |
| `bank_soal` (soal sekolah, dibuat guru) | SELECT semua soal `sekolah_id` sama + soal global yang jenjangnya cocok | UPDATE/DELETE hanya oleh `dibuat_oleh_pengguna_id` (final — lihat PRD §12.1) |
| `bank_soal` (soal global, dibuat super_admin) | SELECT oleh semua sekolah dengan `jenjang_pendidikan` cocok | INSERT/UPDATE/DELETE hanya oleh `super_admin` |

Validasi login mengecek 2 level berurutan (lihat PRD §9): status akun individu → status sekolah.

---

## 6. Prinsip Antisipasi Data Besar

- Index pada semua kolom FK yang sering dipakai filter/join (tercantum per tabel di atas)
- Pagination wajib di semua endpoint list (lihat API_CONTRACT.md)
- Soft delete (`deleted_at`) untuk `sekolah`, `pengguna_sekolah`, `siswa`, `bank_soal` — bukan hard delete
- Partitioning `sesi_jawaban` by time (per bulan/tahun ajaran) bisa diterapkan nanti jika volume sudah besar — struktur tabel sudah kompatibel karena ada kolom `waktu_jawab`
- Caching leaderboard di layer aplikasi/Redis bisa ditambahkan nanti tanpa mengubah skema

---

## 7. Keamanan Data (ringkasan teknis — detail kebijakan di PRD §17)

- `password_hash` di `pengguna_sekolah` selalu di-hash (bcrypt/Argon2), tidak pernah disimpan/di-log plain text
- `siswa` **tidak punya kolom password sama sekali** — akses sepenuhnya lewat `sesi_game.token` + pemilihan `siswa_id` dari daftar kelas, sesuai desain di §3
- `sesi_game.token` unique **hanya dalam lingkup sesi yang masih aktif** (partial unique index `WHERE status != 'selesai'`) — begitu status jadi `selesai`, token boleh direuse oleh sesi lain karena sudah tidak valid untuk join
- Foto (`pengguna_sekolah.foto_url`, `siswa.foto_url`, `sekolah.logo_url`) disimpan di Supabase Storage; bucket **tidak publik**, akses lewat signed URL yang tunduk pada RLS yang sama dengan tabel induknya — bukan URL statis yang bisa diakses siapa saja
- RLS adalah lapis pertahanan **terakhir** (defense-in-depth) — validasi role tetap dilakukan di service layer Spring Boot sebagai lapis pertama sebelum request menyentuh database

---

## 8. Arsitektur Realtime (P0 — lihat PRD §6A.6)

**Prinsip: Spring Boot menulis, Supabase Postgres Changes menyiarkan.** Tidak ada jalur broadcast manual terpisah yang perlu dijaga konsistensinya.

| Aksi | Penulis | Tabel yang berubah | Yang menerima update realtime |
|---|---|---|---|
| Siswa join sesi | Spring Boot | INSERT `sesi_peserta` | Host (update daftar peserta lobby) |
| Siswa submit jawaban | Spring Boot | INSERT `sesi_jawaban`, UPDATE `sesi_peserta.skor_individu`, UPDATE `sesi_team.total_skor` (1 transaction) | Host (posisi tali, papan skor) + semua HP siswa (skor tim terkini) |
| Guru mulai/jeda/lanjut sesi | Spring Boot | UPDATE `sesi_game.status` / `is_paused` / `soal_aktif_urutan` / `soal_mulai_at` | Host + semua HP siswa (state ronde tersinkron) |
| Sesi selesai | Spring Boot | UPDATE `sesi_game.status = 'selesai'` | Host + semua HP siswa (pindah ke layar hasil) |

Klien (React) subscribe ke perubahan baris pada `sesi_game`, `sesi_team`, dan `sesi_peserta` untuk `sesi_id` yang relevan — bukan memanggil endpoint polling berulang. Reconnect (PRD §5.5) cukup subscribe ulang + fetch state terkini, tanpa mekanisme replay event khusus karena database selalu jadi rujukan tunggal.

