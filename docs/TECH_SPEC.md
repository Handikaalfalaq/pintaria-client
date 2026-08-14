# Tech Spec — Pintaria

## 1. Struktur Repository

```
pintaria/
├── docs/
│   ├── PRD.md
│   ├── DATABASE_SCHEMA.md
│   ├── API_CONTRACT.md
│   ├── UI_FLOW.md
│   ├── DESIGN_SYSTEM.md
│   ├── TECH_SPEC.md
│   └── BACKLOG.md
├── frontend/                  (React + Vite)
│   ├── src/
│   │   ├── components/
│   │   │   ├── platform/      ← komponen dashboard/manajemen (login, admin, guru)
│   │   │   └── games/
│   │   │       └── tarik-tambang/   ← komponen spesifik game ini, terisolasi
│   │   ├── pages/
│   │   ├── hooks/
│   │   ├── lib/
│   │   │   ├── api.ts          ← klien REST ke Spring Boot
│   │   │   └── realtime.ts     ← klien Supabase Realtime
│   │   └── styles/
│   └── package.json
├── backend/                   (Java Spring Boot)
│   ├── src/main/java/com/pintaria/
│   │   ├── auth/
│   │   ├── sekolah/
│   │   ├── pengguna/
│   │   ├── siswa/
│   │   ├── kelas/
│   │   ├── mapel/
│   │   ├── banksoal/
│   │   ├── game/               ← modul generik (sesi, peserta, skor)
│   │   │   └── engine/
│   │   │       └── tariktambang/  ← implementasi spesifik game ini
│   │   └── auditlog/
│   └── pom.xml
├── supabase/
│   └── migrations/             ← file SQL migration berurutan
└── README.md
```

Prinsip: modul **platform** (auth, manajemen, dashboard) terpisah dari modul **game engine**, supaya menambah game baru tidak menyentuh kode platform (lihat PRD §6, prinsip "generik, bukan spesifik per game").

## 2. Environment Variables

### Frontend (`.env`, tidak di-commit)
```
VITE_API_BASE_URL=
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

### Backend (`application.yml` / env)
```
SUPABASE_DB_URL=
SUPABASE_DB_USER=
SUPABASE_DB_PASSWORD=
JWT_SECRET=
CORS_ALLOWED_ORIGIN=
```

`.env` dan `application-local.yml` masuk `.gitignore`. Kredensial production disimpan di dashboard Vercel/Render, bukan di repo.

## 3. Deployment

| Layer | Platform | Catatan |
|---|---|---|
| Frontend | Vercel/Netlify | auto-deploy dari branch `main` |
| Backend | Render (free tier) | cronjob keep-alive 07:00–17:00 WIB Senin–Jumat (lihat PRD §4) |
| Database | Supabase | migration dijalankan manual/CI sebelum deploy backend |

Cronjob keep-alive dijalankan via **cron-job.org** atau **GitHub Actions**, hit endpoint `/health` setiap 10 menit di jam aktif (lihat PRD §4 untuk cron expression).

## 4. Konvensi Kode

- **Backend:** REST resource per modul (lihat API_CONTRACT.md), DTO terpisah dari entity, validasi role dilakukan di service layer sebagai lapisan pertama sebelum RLS Supabase sebagai lapisan kedua
- **Frontend:** komponen game (`components/games/tarik-tambang/`) tidak mengimpor state global platform secara langsung — komunikasi lewat props/context khusus game, supaya game baru bisa ditambah tanpa menyentuh state platform
- **Database:** semua migration ditulis sebagai file SQL bernomor urut di `supabase/migrations/`, tidak pernah diedit langsung lewat dashboard Supabase di production (untuk menjaga riwayat migrasi tetap dapat direplikasi)
- **Commit:** conventional commits (`feat:`, `fix:`, `docs:`, dst) — memudahkan tracking histori solo development

## 5. Autentikasi & Otorisasi

- JWT issued oleh Spring Boot saat login, berisi `pengguna_id`, `sekolah_id`, `role`
- Frontend menyimpan token di memory (bukan localStorage, untuk mitigasi XSS) + refresh token di httpOnly cookie
- Setiap request ke Spring Boot membawa `Authorization: Bearer <token>`
- Supabase Realtime channel untuk gameplay menggunakan token sesi (bukan JWT pengguna) — channel dibuat per `token` sesi (lihat DATABASE_SCHEMA.md §3)

## 6. Real-time Sync (Gameplay) — lihat DATABASE_SCHEMA.md §8 & PRD §6A.6

- **Bukan channel broadcast manual** — klien subscribe langsung ke perubahan baris (Postgres Changes) pada tabel `sesi_game`, `sesi_team`, `sesi_peserta` untuk `sesi_id` yang relevan
- Spring Boot adalah satu-satunya penulis skor/state sesi (server otoritatif) — begitu Spring Boot menulis lewat endpoint REST (§API_CONTRACT.md §6), Supabase otomatis mendorong perubahan baris itu ke semua klien yang subscribe, tanpa Spring Boot perlu memanggil API broadcast terpisah
- Device host subscribe ke seluruh baris terkait `sesi_id`-nya; device siswa subscribe ke baris yang sama (skor tim, status ronde) plus baris `sesi_peserta` miliknya sendiri
- Reconnect (PRD §5.5) = subscribe ulang + fetch state terkini dari database — tidak ada mekanisme "replay event" khusus yang perlu dibangun, karena tidak ada event yang hilang (semuanya tersimpan sebagai baris database, bukan pesan sekali-lewat)

## 7. Testing (rekomendasi, belum wajib di MVP)

- Backend: unit test untuk service layer (khususnya validasi RLS-equivalent di service), integration test untuk endpoint kritikal (login, buat sesi, join sesi)
- Frontend: test komponen gameplay (state transisi soal, skor) karena ini bagian paling kompleks secara logic

## 8. Hal Teknis yang Masih Perlu Diputuskan

- Strategi caching leaderboard jika data sudah besar (lihat DATABASE_SCHEMA.md §6)
- Struktur penyimpanan file (foto profil, file export audit log) — Supabase Storage dengan bucket per sekolah atau bucket tunggal dengan path prefix `sekolah_id`
