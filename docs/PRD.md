# PRD — Pintaria (Platform Game Edukasi Interaktif)

## 1. Latar Belakang

**Pintaria** adalah web platform game edukasi interaktif untuk siswa sekolah, terinspirasi dari konsep "Tarik Tambang Matematika" — game kompetitif berbasis soal yang ditampilkan di layar besar (proyektor/TV) sementara siswa menjawab dari device masing-masing (HP/laptop), mirip pola Kahoot/Quizizz.

Tujuan Pintaria bukan sekadar menjadi alat evaluasi mata pelajaran, tapi juga menjadi selingan/jeda yang menyenangkan di antara sesi belajar — membuat siswa lebih interaktif dan tidak bosan, sekaligus memudahkan guru dalam menilai dan mencatat riwayat (history) hasil belajar siswa.

Platform dirancang **multi-tenant** (bisa dipakai banyak sekolah) dan **multi-game** (dimulai dari 1 game, dirancang agar mudah menambah game baru ke depannya).

## 2. Scope MVP

- 1 game untuk tahap awal: **Tarik Tambang Matematika**
- 2 tim yang bisa dirotasi menentukan Tim A/B
- Soal matematika dengan operasi (+, -, x, :) dan level yang bisa dipilih dinamis (satu jenis, beberapa, atau semua)
- Jumlah soal per sesi bisa diatur oleh guru

## 3. Mode Device

| Mode | Deskripsi | Kebutuhan |
|---|---|---|
| Single-device | Multi-touch di 1 layar besar | Smartboard/touchscreen support multi-titik |
| Multi-device (dipilih) | 1 device host (nampilkan hasil/animasi) + device siswa (soal & input jawaban) | Device host (proyektor/TV/laptop) + device siswa (HP/laptop/tablet) via sync real-time |

Multi-device dipilih karena device requirement lebih fleksibel dan sesuai kondisi sekolah pada umumnya.

## 4. Tech Stack

| Layer | Teknologi | Deploy |
|---|---|---|
| Frontend | React (Vite/Next.js) | Vercel/Netlify (gratis) |
| Backend | Java Spring Boot (REST API) | Render (free tier) |
| Database & Real-time sync | Supabase (Postgres + Realtime) | Supabase |

**Pembagian kerja backend:** Spring Boot menangani REST API biasa (manajemen sekolah, guru, siswa, room, skor). Sinkronisasi real-time (jawaban siswa, update skor live antar device) di-offload ke Supabase Realtime — Spring Boot tidak perlu handle WebSocket sendiri.

### Strategi Cold Start Render Free Tier
- Cronjob keep-alive setiap 10 menit ke endpoint health-check
- Aktif hanya jam **07:00–17:00 WIB, Senin–Jumat** (sesuai jam sekolah) untuk hemat kuota jam gratis
- FE menampilkan loading state khusus ("server sedang bangun dari mode tidur") jika request pertama lambat (>3 detik), untuk UX yang lebih baik saat cold start di luar jam aktif

## 5. Alur Koneksi Multi-Device (Token & Join)

### 5.1 Pembuatan Token
- Device host (layar utama) generate **token unik 7 karakter** (kombinasi huruf + angka, contoh: `KVE5BDE`) untuk setiap sesi baru
- Token dibuat khusus untuk hindari karakter ambigu (0/O, 1/I/l) agar mudah diketik manual oleh siswa
- Token bersifat **short-lived**: hanya berlaku untuk sesi guru tersebut, berubah setiap sesi baru dibuat — sehingga lingkup akses kecil dan orang luar kelas tidak akan bisa ikut

### 5.2 Alur Join Siswa
1. Siswa membuka aplikasi di device (HP/laptop/tablet), masukkan **token** sesi
2. Sistem validasi token valid & sesi masih berstatus "menunggu"
3. Sistem tampilkan **daftar nama siswa dari kelas yang terikat ke sesi tersebut saja** (bukan input nama bebas/ketik manual) — siswa memilih namanya sendiri dari daftar
4. Sistem mencatat `siswa_id` (bukan "username" bebas) ke `sesi_peserta`, memastikan skor/history tercatat akurat ke identitas siswa yang benar
5. Sistem validasi: siswa yang sama tidak bisa dipilih ganda oleh device lain di sesi yang sama
6. Device host menerima notifikasi real-time saat siswa/device berhasil terhubung, ditampilkan di layar utama
7. (Untuk game masa depan yang berbasis jawaban individu) akan ada daftar siapa saja yang sudah terhubung ke sesi

### 5.3 Konteks Device: SD vs SMP/SMA
- Target awal (SD) kemungkinan siswa belum semua bawa HP sendiri-sendiri — device bisa dipakai bergantian/sharing antar siswa
- Ke depannya (SMP/SMA), pola "1 siswa 1 device sendiri" lebih memungkinkan
- **Prinsip desain wajib:** skema database harus tetap mendukung kedua pola ini tanpa memerlukan migrasi/rombak besar pada data yang sudah berjalan (existing), karena perubahan skema pada data production berisiko tinggi

### 5.3.1 Alur Mode Sharing Device (Turn-Based)
Untuk MVP, mode sharing device menggunakan alur bergiliran per soal (bukan per sesi penuh), supaya 1 device bisa dipakai beberapa siswa dalam 1 sesi yang sama:
1. Setelah join, siswa yang pegang device melihat layar **"Sekarang giliran: [Nama Siswa]"** dengan tombol **"Mulai Menjawab"**
2. Siswa menjawab soal yang sedang berjalan
3. Setelah menjawab (atau waktu habis), layar menampilkan **"Selesai — serahkan device ke teman berikutnya"**
4. Siswa berikutnya (dari kelompok/tim yang sama) memilih namanya sendiri dari daftar → device menampilkan giliran siswa itu
5. Guru mengaktifkan mode ini saat membuat sesi (chip "Mode Device: Personal" vs "Sharing/Bergiliran")

### 5.4 Prinsip Desain "Device-Agnostic"
Agar transisi pola device (sharing → personal) tidak memerlukan migrasi database besar:
- **Database hanya mencatat identitas siswa & sesi**, tidak pernah menyimpan identitas/data device secara permanen di tabel inti (misal tidak ada kolom `device_id` di `sesi_peserta`)
- Device hanya berperan sebagai jembatan koneksi sementara (browser session/Supabase Realtime channel), bukan entitas yang disimpan permanen
- Jika dibutuhkan info mode pemakaian device, cukup ditambahkan sebagai kolom metadata opsional di level sesi (`sesi_game.mode_device`), bersifat *additive* (aman ditambahkan ke database yang sudah berjalan, tanpa migrasi berat)
- Alur "ganti giliran siswa di 1 device" (untuk mode sharing) murni logic di sisi frontend/session, bukan perubahan struktur data backend

### 5.5 Disconnect & Reconnect
- Jika koneksi siswa terputus di tengah sesi: skor dan progres jawaban **tetap aman** (sudah tersimpan di database saat submit), device menampilkan status "Koneksi terputus — menghubungkan kembali..." dan otomatis retry koneksi ke channel realtime yang sama
- Host menerima notifikasi "⚠️ [Nama] terputus" saat siswa disconnect, dan "🟢 [Nama] kembali" saat reconnect — tanpa mengganggu siswa lain yang masih bermain
- Siswa yang reconnect **melanjutkan dari state terakhir** (soal yang sama jika sesi belum lanjut ke soal berikutnya), bukan mengulang dari awal
- Jika siswa tidak reconnect sampai sesi selesai, skor yang sudah terkumpul sebelum disconnect tetap dihitung di hasil akhir

### 5.6 Daftar State yang Wajib Didesain (Sisi Siswa)
Alur join & gameplay harus mencakup seluruh state berikut, bukan hanya jalur "happy path":

| State | Kapan muncul |
|---|---|
| Masukkan kode | Layar awal join |
| Loading validasi | Setelah submit token |
| Kode salah | Token tidak ditemukan |
| Sesi belum dimulai | Token valid tapi guru belum buka lobby |
| Sesi sudah berakhir/expired | Token dari sesi yang sudah selesai |
| Pilih nama | Setelah token valid |
| Nama sudah digunakan | Siswa lain sudah pilih nama itu di sesi ini |
| Berhasil masuk / menunggu guru | Sudah join, lobby belum dimulai |
| Tim sudah ditentukan | Setelah pembagian kelompok (acak/manual) selesai |
| Game dimulai / menjawab | Soal aktif tampil |
| Jawaban benar / salah | Feedback instan per soal |
| Waktu habis | Soal tidak terjawab dalam batas waktu |
| Disconnect / reconnect | Lihat §5.5 |
| Game selesai / hasil | Layar akhir |

## 6. Prinsip Desain Sistem

- **Scalable dari awal**: FE, BE, dan DB didesain agar mudah dikembangkan (multi-game, data besar) tanpa perlu redesain ulang.
- **DB tetap satu** untuk semua game — data master (sekolah, user, siswa) selalu satu sumber kebenaran; tiap game baru cukup menambah tabel/relasi baru, bukan database terpisah.
- **Generik, bukan spesifik per game**: struktur sesi, peserta, dan skor dirancang generik agar bisa dipakai game apapun.
- **Antisipasi data besar sejak awal**:
  - Indexing pada kolom yang sering di-filter/join (`siswa_id`, `sesi_id`, `kelas_id`, `created_at`)
  - Pagination wajib di semua list endpoint sejak awal
  - Soft delete (bukan hard delete) untuk data penting
  - Partitioning by time bisa diterapkan nanti jika volume data sudah besar
  - Caching untuk data yang jarang berubah (misal leaderboard)

## 6A. Aturan Gameplay & Arsitektur Realtime (Dikunci Sebelum Coding)

> Bagian ini mengunci 6 keputusan yang wajib final sebelum mulai coding, karena perubahan di sini berdampak ke database, scoring, event realtime, dan history sekaligus — bukan cuma UI. Ini melengkapi §5 (Alur Koneksi) dan §11 (Fitur Game).

### 6A.1 Distribusi Soal ke Siswa (P0)
- **Satu ronde = satu soal yang sama untuk seluruh peserta**, kedua tim maupun semua siswa di dalamnya (bukan soal berbeda per tim/per siswa). Ini mengoreksi kesan mockup gameplay sebelumnya yang menampilkan dua kartu soal berbeda ("7²=?" vs "10²=?") — **secara visual kartu tim tetap ditampilkan berwarna beda (merah/biru) untuk nuansa "duel"**, tapi isi pertanyaannya identik untuk semua peserta di ronde itu.
- Alasan: satu soal untuk semua menghilangkan masalah keadilan (tim tidak bisa dapat soal lebih mudah/sulit) dan menyederhanakan arsitektur realtime (satu event broadcast, bukan N event per tim/siswa).
- **Urutan soal ditentukan sekali di awal sesi** (saat status masih `menunggu`, sebelum "Mulai Permainan" ditekan): sistem mengambil `jumlah_soal` soal (acak dari bank soal sesuai filter, atau urutan dari paket soal) dan menyimpannya sebagai daftar tetap khusus sesi itu — **tidak digenerate ulang secara dinamis saat game berjalan**. Ini menjamin tidak ada soal duplikat dalam satu sesi, dan urutan konsisten meski ada siswa yang disconnect/reconnect di tengah jalan (lihat §5.5).

### 6A.2 Aturan Scoring (P0)
- Setiap jawaban **benar** = **+10 poin** ke `skor_individu` siswa yang menjawab (flat, tidak ada bonus kecepatan di MVP — bonus kecepatan/streak masuk fase 2, selaras dengan §11.2 Achievement)
- Jawaban **salah** atau **waktu habis** = 0 poin, tidak ada pengurangan (tidak ada skor minus — supaya anak tidak merasa "dihukum", selaras semangat §11.1)
- **Skor tim = akumulasi skor seluruh anggota tim** sepanjang sesi (`sesi_team.total_skor` = SUM `skor_individu` dari `sesi_peserta` yang `team_id` sama) — bukan "siapa cepat menjawab duluan yang menang ronde itu". Semua siswa di kedua tim boleh menjawab soal yang sama di ronde yang sama; setiap jawaban benar dari siapapun tetap menambah skor individunya dan otomatis menambah total skor timnya.
- Konsekuensi yang disengaja: tim dengan anggota lebih banyak punya peluang skor mentah lebih tinggi (lebih banyak yang bisa jawab benar) — ini sebabnya **keadilan jumlah anggota tim** (§6A.4) penting dan bukan cuma "nice to have".

### 6A.3 Definisi Pemenang & Posisi Tali (P0)
- **Posisi tali (rope) di layar host adalah visualisasi live**, dihitung ulang setiap ada skor baru masuk: `posisi_merah(%) = skor_tim_merah / (skor_tim_merah + skor_tim_biru) × 100` (default 50% saat skor 0-0). Untuk >2 tim, posisi tali digantikan progress bar per tim yang sama-sama merujuk skor relatif terhadap tim tertinggi.
- Posisi tali **murni visualisasi antar-ronde**, bukan penentu menang secara independen — pemenang akhir ditentukan di akhir sesi.
- **Pemenang final** = tim dengan `total_skor` tertinggi saat sesi berakhir (`status = 'selesai'`), sesuai prinsip "menang = ranking 1" yang sudah ditetapkan di §11 dan DATABASE_SCHEMA.md. **Skor imbang (seri) dimungkinkan** dan ditampilkan apa adanya ("🤝 SERI") — MVP tidak memaksakan tie-breaker buatan.
- Untuk ranking individu: `ORDER BY skor_individu DESC` di akhir sesi, juara 1/2/3 dst — skor imbang antar individu juga ditampilkan berbagi peringkat yang sama, bukan dipaksa unik.

### 6A.4 Keadilan Jumlah Anggota Tim (P0)
- **Mode Acak Otomatis**: sistem membagi peserta yang sudah join **serata mungkin** — selisih jumlah anggota antar tim maksimal **1 orang** (misal 15 siswa ke 2 tim → 8 dan 7, bukan 10 dan 5). Algoritma: acak urutan peserta, lalu bagikan round-robin ke tiap tim.
- **Mode Atur Manual**: guru bebas menempatkan siapa ke tim mana, **tapi UI menampilkan peringatan (bukan blokir keras)** jika selisih jumlah anggota antar tim lebih dari 1 saat guru menekan "Mulai Permainan" — guru tetap bisa lanjut jika memang sengaja (misal load pertimbangan lain), tapi tidak dibiarkan tidak sadar.
- **Roster dikunci saat sesi dimulai**: begitu status berubah dari `menunggu` ke `berlangsung`, pembagian tim final dan tidak berubah lagi sampai sesi selesai — siswa yang baru join setelah game dimulai tidak bisa masuk sesi itu (state "sesi belum dimulai" sudah ada di §5.6, statusnya berubah makna jadi "sesi sudah dimulai, tidak menerima peserta baru" — pesan di UI perlu disesuaikan: **"Sesi sudah dimulai — tanya guru untuk sesi berikutnya"**).

### 6A.5 Session State Machine (P0)
```
[dibuat] → status: menunggu ──(guru tekan "Mulai Permainan")──▶ status: berlangsung ──▶ status: selesai
              │                                                       │
              │ siswa boleh join,                                    │ sub-siklus per ronde (tidak
              │ tim belum final                                      │ disimpan sebagai status baru,
              │                                                       │ murni event realtime):
              │                                                       │
              └── token invalid/kadaluarsa setelah `selesai`          │  soal_dimulai (timer server-side jalan)
                                                                       │       ↓
                                                                       │  soal_ditutup (waktu habis ATAU
                                                                       │       semua peserta sudah jawab)
                                                                       │       ↓
                                                                       │  jeda_pembahasan (~5 detik, lihat §11.1)
                                                                       │       ↓
                                                                       │  ronde berikutnya, atau jika soal
                                                                       │  terakhir → finalisasi → selesai
```
- Tambahan flag `is_paused` (boolean, terpisah dari `status`) untuk kebutuhan pause/resume (§6B.2) — pause tidak mengubah `status` utama, hanya membekukan timer ronde yang sedang berjalan.
- Status `menunggu → berlangsung` **hanya bisa terjadi sekali** per sesi (tidak bisa mundur ke `menunggu` lagi) — kalau guru salah pencet "Mulai", solusinya adalah akhiri sesi dan buat sesi baru (token baru), bukan rollback status.

### 6A.6 Authoritative Score & Arsitektur Realtime (P0)
Ini keputusan paling krusial secara teknis — mengoreksi penyederhanaan di TECH_SPEC.md sebelumnya ("Spring Boot tidak terlibat jalur realtime"):

- **Spring Boot adalah satu-satunya penulis (single source of truth) untuk skor.** Klien (HP siswa maupun layar host) **tidak pernah menghitung skor sendiri** — mereka hanya menampilkan apa yang terakhir diterima dari server.
- Alur submit jawaban: siswa `POST /sesi/{token}/jawab` → Spring Boot **memvalidasi di server** (soal ini memang sedang aktif, waktu belum habis — dicek dari `soal_mulai_at` yang tersimpan di server, bukan dipercaya dari klien; siswa ini belum pernah jawab soal/ronde yang sama) → tulis ke `sesi_jawaban` + update `sesi_peserta.skor_individu` + `sesi_team.total_skor` dalam **satu transaction database** (mencegah race condition kalau banyak siswa submit bersamaan)
- **Realtime sync memakai Supabase Postgres Changes** (bukan Spring Boot mendorong pesan secara manual ke channel Realtime): klien (host & semua HP siswa) subscribe langsung ke perubahan baris tabel `sesi_team`, `sesi_peserta`, dan `sesi_game` lewat Supabase Realtime. Begitu Spring Boot menulis ke database, Supabase otomatis broadcast perubahan itu ke semua klien yang subscribe — **tidak ada jalur broadcast terpisah yang perlu dijaga konsistensinya secara manual**, karena yang dibroadcast persis apa yang tersimpan di database.
- Konsekuensi: disconnect/reconnect (§5.5) jadi sederhana — klien yang reconnect cukup subscribe ulang + fetch state terkini dari database, tidak perlu mekanisme "replay event" khusus.
- Ini juga mencegah kecurangan sisi klien (skor palsu dari HP yang di-hack) karena skor yang tampil di semua layar selalu berasal dari hasil tulis Spring Boot, bukan hitungan lokal di browser.

## 6B. Aturan Pendukung (P1 — Dikunci Menyusul P0)

### 6B.1 Rotasi Giliran Sharing-Device
Sudah didefinisikan di §5.3.1 — dikonfirmasi tetap berlaku, tidak berubah oleh keputusan §6A (karena satu soal untuk semua peserta tetap kompatibel dengan mode gantian: siswa yang sedang pegang device menjawab soal ronde yang sama dengan siswa lain).

### 6B.2 Host Pause / Resume / Recovery
- Guru bisa **jeda** sesi kapan saja saat `status = berlangsung` (misal ada gangguan kelas) — timer ronde yang sedang berjalan **dibekukan** (sisa waktu disimpan), semua HP siswa menampilkan "⏸ Dijeda oleh guru, mohon tunggu"
- Saat **resume**, timer lanjut dari sisa waktu yang dibekukan (bukan reset dari awal)
- **Recovery jika device host terputus/reload**: karena status sesi & skor tersimpan di database (bukan di memori browser host), host yang reconnect cukup fetch ulang state sesi saat ini — tidak ada data yang hilang
- **Jika guru tidak pernah kembali** (host benar-benar hilang): sesi tetap berstatus `berlangsung` tanpa batas waktu di MVP (tidak ada auto-timeout otomatis) — guru/admin sekolah bisa mengakhiri sesi itu manual lewat halaman riwayat sesi. Auto-timeout sesi yang "menggantung" dicatat sebagai potensi perbaikan lanjutan, bukan blocker MVP.

### 6B.3 Import Excel — Validasi
- Import (siswa, guru, bank soal) selalu menampilkan **preview sebelum commit**: setiap baris ditandai status ✅ valid atau ❌ dengan alasan (kolom wajib kosong, duplikat nama+kelas, format salah, dst)
- Hanya baris **valid** yang di-commit ke database saat pengguna menekan konfirmasi; baris gagal dilaporkan di ringkasan akhir ("24 berhasil, 2 gagal — lihat detail") tanpa menggagalkan keseluruhan proses import

### 6B.4 Empty / Loading / Error States (Admin Panel)
Pola konsisten di seluruh halaman manajemen (guru, siswa, kelas, bank soal, dst), selaras dengan daftar state sisi siswa di §5.6:
- **Empty**: pesan mengundang + tombol aksi ("Belum ada siswa di kelas ini — Tambah Siswa Pertama")
- **Loading**: skeleton/placeholder, bukan halaman kosong tanpa indikator
- **Error**: pesan singkat + tombol coba lagi, tanpa menampilkan detail teknis mentah ke pengguna

## 7. Hierarki & Role Pengguna

```
Super Admin (developer)
  └── Sekolah (tenant)
        ├── Admin Sekolah
        ├── Kepala Sekolah
        ├── Wakil Kepala Sekolah (bisa lebih dari satu)
        └── Guru
              ├── Wali Kelas (per kelas, per tahun ajaran & semester)
              └── Guru Mapel (per kelas + mapel, bisa lebih dari satu kelas/mapel)
Siswa (per kelas, per tahun ajaran & semester)
```

### 7.1 Super Admin (Developer)
- Akses **read-only** ke seluruh data semua sekolah
- Akses **penuh (CRUD)** khusus untuk: membuat & mengelola akun sekolah, mengaktifkan/menonaktifkan akun sekolah
- Mendaftarkan akun sekolah secara **manual** (bukan self-service) — sekolah tidak bisa daftar sendiri, developer yang memverifikasi dan mendaftarkan

### 7.2 Sekolah (Tenant)
- Setelah didaftarkan developer, sekolah tinggal login
- Akun sekolah (admin) yang mendaftarkan akun guru-guru
- Data siswa dapat diakses semua guru dalam sekolah yang sama, terisolasi penuh antar sekolah (data tidak bisa bocor lintas sekolah)

### 7.3 Admin Sekolah & Kepala Sekolah
- Role terpisah (akun berbeda, dipegang orang berbeda), namun **level akses sama** (full akses dalam lingkup sekolahnya)
- Yang membuat akun Kepala Sekolah, Wakil Kepala Sekolah, dan Guru — bisa manual atau **import Excel**
- Bisa mengaktifkan/menonaktifkan akun: Kepala Sekolah lain, Wakil Kepsek, Guru, dan **Siswa**
- Bisa reset password Kepsek/Wakepsek/Guru (tercatat di audit log)

### 7.4 Wakil Kepala Sekolah
- Bisa lebih dari satu orang
- Akses **read-only** untuk saat ini (tidak ada pembagian akses per bidang, tidak ada fitur impersonate)

### 7.5 Guru
- Satu guru bisa merangkap **Wali Kelas sekaligus Guru Mapel**, baik di kelasnya sendiri maupun kelas lain
- Guru Mapel bisa mengajar **lebih dari satu kelas dan lebih dari satu mapel**
- **Wali Kelas**: CRUD penuh data siswa di kelas yang diampu
- **Guru Mapel**: hanya bisa melihat/menggunakan data siswa di kelas yang diajar, tidak bisa ubah/hapus
- Relasi guru-kelas-mapel dicatat per **tahun ajaran DAN semester** (karena sering berubah setiap periode)

### 7.6 Siswa
- Tercatat per kelas, per tahun ajaran (misal "2025/2026"), punya status aktif/nonaktif
- Bergabung ke sesi game menggunakan kode sesi (tanpa akun login penuh)
- Data siswa bisa diinput manual atau **import Excel**

### 7.7 Foto Profil
Seluruh role memiliki foto profil: Super Admin, Admin Sekolah, Kepala Sekolah, Wakil Kepala Sekolah, Guru, dan Siswa. Untuk siswa (yang tidak memiliki akun login penuh), foto kemungkinan diinput/diunggah secara manual oleh guru.

## 8. Titik Masuk Aplikasi (Landing & Entry Point)

Karena siswa **tidak** menggunakan sistem login email/password (join lewat kode sesi — lihat §5.2), halaman awal Pintaria harus memisahkan dua jalur secara eksplisit agar tidak membingungkan:

```
        PINTARIA

   🎮 Mau bermain?
   [ GABUNG GAME ]  → alur masukkan token (§5.2, §5.6)

   ────────────────

   👨‍🏫 Guru / Sekolah
   [ LOGIN ]         → form email & password (Super Admin, Admin Sekolah,
                        Kepala Sekolah, Wakil Kepsek, Guru)
```

Form login email/password **hanya** untuk role dewasa (staff sekolah). Tombol "Gabung Game" langsung mengarah ke alur input token tanpa login.

## 9. Aturan Aktivasi Akun (Cascading Deactivation)

- Akun **nonaktif tidak bisa login** — sistem menampilkan notifikasi info bahwa akun nonaktif
- Jika akun **Admin Sekolah dinonaktifkan** (oleh super admin) → **seluruh akun di sekolah tersebut ikut nonaktif** — saat mencoba login, pengguna diberi info bahwa akun sekolah sedang nonaktif
- Validasi login mengecek 2 level: status akun individu → status sekolah (jika salah satu nonaktif, login ditolak dengan pesan yang sesuai)

## 10. Manajemen Mata Pelajaran

- CRUD Mapel sebagai entitas tersendiri (bukan teks bebas), untuk konsistensi penamaan dan relasi ke bank soal/guru

## 11. Fitur Game: Tarik Tambang Matematika

> Aturan detail scoring, definisi pemenang, distribusi soal, dan keadilan tim ada di **§6A** (dikunci sebagai keputusan P0) — bagian ini rangkuman fitur dari sudut pandang guru/siswa.

- Guru membuat sesi: pilih kelas, level soal, jenis operasi (bisa pilih 1, beberapa, atau semua), dan jumlah soal
- Siswa bergabung ke sesi via kode, dibagi ke dalam kelompok (Tim A/B; jumlah kelompok bisa lebih dari 2 untuk game masa depan)
- **Metode pembagian anggota kelompok**: guru memilih antara
  - **Acak otomatis** — sistem membagi rata siswa yang bergabung ke tiap kelompok secara random
  - **Atur manual** — guru menempatkan siswa ke kelompok tertentu satu per satu
- Animasi interaktif bertema pendidikan (visual tarik tambang, karakter bergerak sesuai jawaban benar)
- Skor:
  - **Poin individu** per siswa per sesi
  - **Poin tim** per sesi (dihitung dari total poin individu anggota tim)
- Ranking:
  - **Individu**: selalu berbasis ranking skor (juara 1, 2, 3, dst)
  - **Tim**: jika 2 tim → menang/kalah; jika lebih dari 2 tim → ranking 1, 2, 3, dst (prinsip desain: "menang" = hasil turunan dari ranking skor, bukan status tetap, agar sistem otomatis mendukung berapapun jumlah tim tanpa ubah logic)
- History tersimpan mencakup: skor individu, skor tim, jumlah menang individu, jumlah menang tim — bisa dihitung/ditotal/diurutkan, dengan filter individu/tim

### 11.1 Feedback Belajar (bukan hanya benar/salah)
Karena tujuan Pintaria juga membantu belajar (lihat §1), setiap jawaban salah menampilkan pembahasan singkat + jawaban yang benar. Untuk menjaga ritme permainan tetap cepat, pembahasan ini **tidak muncul di tengah ronde yang sedang berjalan** — ditampilkan setelah ronde/soal itu selesai (baik di layar host maupun HP siswa yang menjawab salah), sebelum lanjut ke soal berikutnya.

### 11.2 Achievement/Reward (Fase 2 — bukan wajib MVP)
Dicatat sebagai arah pengembangan lanjutan, bukan bagian dari MVP: badge/pencapaian seperti "Math Master" (10 soal benar berturut-turut), "Speedster" (jawab <5 detik), "Hot Streak" (5 jawaban benar berturut-turut). Ditunda ke fase berikutnya setelah gameplay inti stabil.

## 12. Bank Soal & Paket Soal

### 12.1 Bank Soal — Guru (per sekolah)
- Guru dapat menambahkan soal secara **manual satu-satu** atau **import Excel**
- Tipe soal: **pilihan ganda** atau **essay**
- Soal dikelompokkan berdasarkan **mapel** (Matematika, IPA, dll — mapel sebagai entitas CRUD tersendiri)
- Soal punya atribut **level** dan (khusus Matematika) **jenis operasi**
- **Shared antar guru se-sekolah**: soal yang dibuat guru A dapat **dilihat dan dipakai** guru B, selama masih dalam satu sekolah yang sama
- **Keputusan final permission**: soal hanya dapat **diedit/dihapus oleh guru yang membuatnya** (`dibuat_oleh_pengguna_id`). Guru lain hanya bisa **melihat dan memakai** (include ke paket soal miliknya sendiri, atau dipakai langsung saat buat sesi) — tidak bisa mengubah soal aslinya. Ini menutup pertanyaan terbuka yang sebelumnya ada di §17.

### 12.2 Bank Soal — Super Admin (global, lintas sekolah)
- Super Admin juga dapat menambahkan soal ke bank soal, manual maupun **import Excel**
- Soal yang dibuat Super Admin dikelompokkan berdasarkan **jenjang pendidikan** (TK, SD, SMP, SMA, Kuliah, dst) — bukan terikat ke satu sekolah tertentu
- Soal global ini menjadi bank soal bersama yang dapat digunakan oleh sekolah-sekolah dengan jenjang pendidikan yang sesuai, melengkapi bank soal yang dibuat guru masing-masing sekolah
- Sama seperti soal sekolah: hanya Super Admin yang bisa mengedit/menghapus soal global; guru hanya bisa memakai

### 12.3 Paket Soal
- Guru dapat mengelompokkan soal-soal terpilih (misal soal nomor 1, 4, 7 — baik dari bank soal sekolah maupun bank soal global Super Admin) menjadi satu **paket soal**
- Paket soal dikaitkan ke **kelas tertentu** dan **jadwal tertentu** (tanggal & jam)
- Saat membuat sesi game, guru dapat memilih sumber soal: **acak dari bank soal** (sesuai filter level/operasi) atau **memakai paket soal** yang sudah disiapkan sebelumnya

### 12.4 Kompatibilitas Tipe Soal per Game (Keputusan Final)
Bank soal bersifat generik (mendukung PG dan essay) karena akan dipakai lintas game ke depannya. Namun **untuk game Tarik Tambang Matematika**, mekanismenya berbasis keypad angka/cepat-jawab — sehingga saat guru membuat sesi:
- UI **hanya menampilkan soal bertipe Pilihan Ganda/Numerik** yang kompatibel dengan gameplay ini
- Soal **essay tetap tersimpan di bank soal** (untuk dipakai game/mode lain di masa depan) tapi **tidak dapat dipilih** saat sumber soal untuk sesi Tarik Tambang — ditandai "🔒 Tidak tersedia untuk game ini" di UI, bukan disembunyikan begitu saja, supaya guru paham kenapa soal itu tidak muncul di pilihan

## 13. Audit Log

- Mencatat aktivitas administratif: reset password, aktivasi/nonaktivasi akun, dll (desain generik agar mudah menambah jenis aksi baru)
- **Auto-export ke Excel**: setiap audit log mencapai 100 entri per sekolah, otomatis di-export menjadi file Excel yang bisa didownload
- **Aturan hapus data audit log**:
  - Hanya data yang **sudah di-export** yang boleh dihapus
  - Hapus harus **berurutan (sequential)** — jika ingin menghapus sampai data ke-N, maka seluruh data dari awal sampai ke-N harus terhapus sekaligus
  - Jika ada satu saja data dalam rentang tersebut yang **belum** di-export, proses hapus **tidak bisa dijalankan sama sekali**

## 14. Import Excel

Digunakan di beberapa tempat:
- Import data siswa
- Import data Kepala Sekolah, Wakil Kepsek, dan Guru (oleh Admin Sekolah)

## 15. Onboarding

### 15.1 Sekolah Baru (Admin Sekolah, setelah login pertama)
```
Selamat datang di Pintaria! 🎉

1️⃣ Buat kelas
2️⃣ Tambahkan guru
3️⃣ Tambahkan siswa
4️⃣ Pilih mata pelajaran
5️⃣ Siapkan game pertama

[ MULAI SETUP ]
```
Checklist ini tetap terlihat (bisa di-dismiss) sampai kelima langkah selesai, membantu admin sekolah yang baru pertama kali pakai Pintaria tidak kebingungan harus mulai dari mana.

### 15.2 Guru Baru
```
👋 Selamat datang, Pak/Bu [Nama]!

Sebelum bermain, lengkapi dulu:
✓ Profil
✓ (menunggu) Kelas ditugaskan admin
✓ (menunggu) Siswa di kelas
✓ (menunggu) Bank soal

[ SIAPKAN GAME ]
```

## 16. Keamanan & Privasi Data Anak

Karena Pintaria menyimpan data pribadi anak (nama, foto, kelas, riwayat hasil belajar) dalam sistem multi-tenant, aturan berikut berlaku sebagai baseline privasi (di luar isolasi antar sekolah yang sudah dibahas di §7.2):

- **Foto siswa**: hanya terlihat oleh guru/staff di sekolah yang sama (lingkup RLS yang sama dengan data siswa lain — lihat DATABASE_SCHEMA.md §5). Foto siswa **tidak** ditampilkan di layar besar (proyektor/TV) selama sesi game — yang tampil di layar besar hanya nama.
- **Nama siswa di layar besar**: nama lengkap boleh tampil di layar host (lobby, leaderboard sesi) karena konteksnya di dalam kelas sendiri (bukan publik).
- **Ranking/leaderboard**: hanya terlihat oleh siswa dalam sesi/kelas yang sama, guru, dan staff sekolah tempat siswa terdaftar — tidak ada leaderboard lintas sekolah yang menampilkan identitas siswa.
- **Export data siswa**: hanya bisa dilakukan oleh Admin Sekolah/Kepala Sekolah (lewat fitur Import/Export Excel yang sudah ada), tercatat di audit log.
- **Retensi data**: mengikuti masa aktif akun sekolah; siswa yang dinonaktifkan (§8) datanya tetap tersimpan untuk keperluan riwayat, tidak dihapus otomatis.
- **Siswa pindah sekolah**: dinonaktifkan (status nonaktif) di sekolah lama, bukan dihapus — riwayat tetap ada untuk sekolah lama; jika terdaftar di sekolah baru, dibuatkan entri siswa baru di sekolah tersebut (tidak ada migrasi data siswa lintas sekolah, karena data terisolasi per tenant).

## 17. Keamanan Akun, Login & Data

### 17.1 Autentikasi & Password
- Password staf sekolah (Super Admin, Admin, Kepsek, Wakepsek, Guru) disimpan sebagai **hash** (bcrypt/Argon2), tidak pernah disimpan atau di-log dalam bentuk plain text
- Password awal yang di-generate sistem (saat Super Admin daftarkan sekolah, atau Admin Sekolah tambah guru) dikirim lewat jalur terpisah dari aplikasi (email), bukan ditampilkan permanen di UI
- **Siswa tidak memiliki password sama sekali** — akses hanya lewat token sesi + pilih nama dari daftar kelas (lihat §5.2), sehingga tidak ada kredensial anak yang perlu diamankan/bisa bocor
- Reset password staf **hanya bisa dilakukan oleh atasan langsung** sesuai hierarki (§13 Audit Log): Super Admin → Admin Sekolah; Admin Sekolah/Kepsek → Kepsek lain/Wakepsek/Guru — setiap reset tercatat di audit log dengan pelaku & waktu

### 17.2 Sesi Login (Staf Sekolah)
- Token sesi login (JWT) punya masa berlaku terbatas (short-lived access token + refresh token), bukan token permanen
- Rate limiting pada endpoint login untuk mencegah brute-force (misal maksimal percobaan gagal dalam rentang waktu tertentu sebelum akun/IP di-throttle sementara)
- Validasi login tetap mengikuti alur 2 level yang sudah didefinisikan di §9 (status akun individu → status sekolah)

### 17.3 Keamanan Token Sesi Game (Siswa)
- Token 7 karakter (§5.1) sengaja dibuat **short-lived per sesi** — begitu sesi selesai/kadaluarsa, token tidak bisa dipakai lagi, sehingga risiko token "bocor" ke luar kelas berdampak minimal
- Karena siswa tidak login dengan password, batas keamanannya bertumpu pada: (1) token hanya diketahui siapa yang hadir di kelas saat itu, (2) siswa memilih nama dari daftar kelas yang sudah ditentukan guru — bukan input bebas, dan (3) 1 nama siswa hanya bisa dipakai 1 device dalam 1 sesi yang sama (lihat §5.2, dan state "nama sudah dipakai" di §5.6)
- Ini adalah trade-off yang disengaja untuk kemudahan penggunaan anak SD — bukan tingkat keamanan setara akun berpassword. Diterima karena cakupan aksesnya kecil (1 kelas, 1 sesi, berumur pendek), bukan data sensitif finansial

### 17.4 Isolasi Data Multi-Tenant
- Seluruh isolasi antar sekolah ditegakkan di **2 lapis**: validasi role di service layer Spring Boot (lapis pertama) dan Row Level Security di Supabase/Postgres (lapis kedua, tidak bisa dilewati meski ada bug di lapis pertama) — lihat DATABASE_SCHEMA.md §5
- Prinsip defense-in-depth: kedua lapis harus lolos, bukan salah satu saja

### 17.5 Transport & Infrastruktur
- Seluruh trafik wajib HTTPS (Vercel/Render/Supabase sudah menyediakan TLS secara default)
- CORS dibatasi hanya ke origin frontend resmi (lihat TECH_SPEC.md)
- Foto profil (termasuk foto siswa) disimpan di Supabase Storage dengan akses dibatasi lewat policy yang sama dengan RLS data siswa — tidak ada foto yang bisa diakses lewat URL publik tanpa otorisasi

### 17.6 Kepatuhan Regulasi
- Karena menyimpan data pribadi anak di Indonesia, praktik di atas (minimalisasi data siswa yang disimpan, isolasi akses, audit trail, kontrol siapa yang boleh melihat/export) disusun selaras dengan prinsip **UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi (UU PDP)** — khususnya prinsip pembatasan tujuan penggunaan data dan hak subjek data (di sini: wali murid/sekolah) atas datanya
- Ini bukan kajian hukum formal — direkomendasikan konsultasi lebih lanjut jika Pintaria akan discale ke banyak sekolah/komersial

## 18. Hal yang Masih Perlu Didiskusikan/Diputuskan

> Poin disconnect/reconnect (§5.5) dan sharing device (§5.3.1) sudah diisi dengan proposal default MVP di atas — masih terbuka untuk direvisi, tapi sudah ada arah konkret untuk mulai desain/coding, bukan lagi kosong. Poin permission bank soal (§12.1) dan kompatibilitas tipe soal (§12.4) sudah dikunci sebagai keputusan final.

- Mekanisme self-service reset password untuk guru (lupa password mandiri via email verification) — apakah diperlukan
- Apakah siswa perlu akun login mandiri di masa depan (saat ini cukup join via kode sesi)
- Trigger hapus audit log: manual oleh admin, atau ada scheduler otomatis juga
- Detail sistem achievement/reward (§11.2) — ditunda ke fase 2, belum perlu dirancang detail sekarang
