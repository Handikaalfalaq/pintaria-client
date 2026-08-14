# Backlog — Pintaria

Breakdown task dari PRD, disusun berurutan supaya tiap sprint bisa didemokan (bukan cuma "setup" tanpa hasil terlihat).

## Sprint 0 — Fondasi
- [ ] Setup repo (struktur folder sesuai TECH_SPEC.md §1)
- [ ] Setup project Supabase + jalankan migration awal (tabel `sekolah`, `pengguna_sekolah`)
- [ ] Setup Spring Boot project + koneksi ke Supabase Postgres
- [ ] Setup React (Vite) project + deploy kosong ke Vercel (pastikan pipeline jalan)
- [ ] Setup Render + cronjob keep-alive (lihat PRD §4)
- [ ] Implementasi JWT auth dasar (login, validasi token)

## Sprint 1 — Auth & Role Dasar
- [ ] Migration: `pengguna_sekolah`, enum role, status aktif/nonaktif
- [ ] Endpoint `POST /auth/login` dengan validasi 2 level (akun → sekolah)
- [ ] Layar Login (FE) + notifikasi akun/sekolah nonaktif
- [ ] Super Admin: endpoint + layar daftarkan sekolah manual
- [ ] Super Admin: endpoint + layar aktif/nonaktif sekolah (cascading deactivation)
- [ ] Audit log dasar: catat aksi reset password & aktivasi/nonaktivasi

## Sprint 2 — Manajemen Sekolah (Admin/Kepsek)
- [ ] Migration: `mapel`, `kelas`, `guru_kelas_mapel`, `siswa`, `siswa_kelas`
- [ ] Endpoint + layar Manajemen Guru (tambah manual, edit, aktif/nonaktif, reset password)
- [ ] Import Excel untuk guru/kepsek/wakepsek
- [ ] Endpoint + layar Manajemen Kelas (assign wali kelas, tahun ajaran/semester)
- [ ] Endpoint + layar Manajemen Mapel (CRUD)
- [ ] Endpoint + layar Manajemen Siswa lintas kelas
- [ ] Upload foto profil (semua role) — Supabase Storage

## Sprint 3 — Bank Soal
- [ ] Migration: `bank_soal`, `paket_soal`, `paket_soal_item`
- [ ] Endpoint + layar tambah soal manual (PG & essay)
- [ ] Import Excel untuk bank soal
- [ ] Endpoint + layar daftar soal (shared antar guru se-sekolah, filter mapel/pembuat)
- [ ] Endpoint + layar Paket Soal (kelompokkan soal + jadwal)

## Sprint 4 — Game Engine Inti (Tarik Tambang)
- [ ] Migration: `game_tipe`, `sesi_game` (dengan `is_paused`, `soal_aktif_urutan`, `soal_mulai_at`), `sesi_soal`, `sesi_team`, `sesi_peserta`, `sesi_jawaban`
- [ ] Endpoint buat sesi (generate token 7 karakter, pilihan sumber soal, jumlah kelompok, metode pembagian)
- [ ] Logic pembagian kelompok: acak otomatis (selisih anggota maks 1 — PRD §6A.4) vs manual (dengan warning selisih)
- [ ] Logic generate `sesi_soal` sekali di awal ronde pertama — urutan tetap, tanpa duplikat (PRD §6A.1)
- [ ] Setup Supabase Postgres Changes untuk `sesi_game`/`sesi_team`/`sesi_peserta` (bukan channel broadcast manual — lihat DATABASE_SCHEMA.md §8)
- [ ] Endpoint join siswa (validasi token, status sesi masih `menunggu`, daftar nama dari kelas terkait, cegah nama dobel)
- [ ] Layar Guru: Buat Sesi (FE, sudah ada mockup)
- [ ] Layar Host: Lobby dengan notifikasi realtime peserta join
- [ ] Layar HP Siswa: input token + pilih nama

## Sprint 5 — Session State Machine & Gameplay
- [ ] Endpoint mulai ronde / ronde berikutnya / jeda / lanjutkan (state machine PRD §6A.5)
- [ ] Endpoint submit jawaban dengan validasi server-side penuh (ronde aktif, batas waktu dari `soal_mulai_at`, cegah double-submit) + update skor dalam 1 transaction (PRD §6A.6)
- [ ] Layar Gameplay: soal sama untuk semua peserta, kartu tim tetap berwarna beda secara visual (PRD §6A.1), animasi tali berdasar skor relatif live (PRD §6A.3)
- [ ] Logic penentuan ranking individu & tim (berbasis skor, generik untuk >2 tim, dukung hasil seri)
- [ ] Layar pembahasan singkat setelah tiap ronde (PRD §11.1)
- [ ] Layar Hasil: podium individu + ranking tim
- [ ] Simpan hasil akhir ke `sesi_peserta`/`sesi_team` saat sesi selesai

## Sprint 5B — Edge Case Gameplay (P1)
- [ ] Mode gantian sharing-device (PRD §5.3.1, §6B.1)
- [ ] Disconnect/reconnect — subscribe ulang + fetch state terkini (PRD §5.5)
- [ ] Host jeda/lanjutkan sesi (PRD §6B.2)
- [ ] Validasi & preview import Excel (siswa, guru, bank soal) — PRD §6B.3

## Sprint 6 — History & Leaderboard
- [ ] Endpoint riwayat sesi per guru/kelas
- [ ] Endpoint leaderboard (agregat on-the-fly, filter individu/tim, filter periode)
- [ ] Layar Riwayat & Peringkat (Guru)
- [ ] Dashboard ringkasan (Super Admin, Admin Sekolah, Guru) dengan stat cards

## Sprint 7 — Audit Log Lanjutan
- [ ] Auto-export ke Excel saat mencapai 100 entri per sekolah
- [ ] Endpoint download file export
- [ ] Endpoint hapus audit log (validasi sequential + sudah-export, dibungkus transaction)
- [ ] Layar Audit Log lengkap dengan progress bar & aksi hapus

## Sprint 8 — Polish & Hardening
- [ ] Loading state "server sedang bangun" untuk cold start Render (lihat PRD §4)
- [ ] Review seluruh RLS policy Supabase (lihat DATABASE_SCHEMA.md §5)
- [ ] Responsif mobile untuk layar admin panel
- [ ] Aksesibilitas dasar (keyboard focus, kontras — lihat DESIGN_SYSTEM.md §7)
- [ ] Uji multi-device nyata (HP berbagai ukuran, proyektor sekolah)
- [ ] Uji beban ringan (simulasi 1 kelas ±30 siswa join bersamaan)

## Belum Dijadwalkan (menunggu keputusan — lihat PRD §14)
- Self-service reset password guru
- Akun login mandiri untuk siswa
- Mekanisme ganti giliran siswa di 1 device (mode sharing SD)
- Penanganan disconnect/reconnect di tengah sesi
- Permission edit/hapus soal lintas guru
- Game kedua (setelah Tarik Tambang stabil dipakai)
