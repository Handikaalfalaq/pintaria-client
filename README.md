# Pintaria — Client

Frontend (React + Vite + TypeScript) untuk **Pintaria**, platform game
edukasi interaktif untuk siswa sekolah — dimulai dari game **Tarik Tambang
Matematika**. Backend ada di repo terpisah:
[pintaria-server](https://github.com/Handikaalfalaq/pintaria-server).

Dokumen produk & teknis lengkap ada di [`docs/`](docs/):

- [`docs/PRD.md`](docs/PRD.md) — requirement produk & aturan gameplay (baca ini dulu)
- [`docs/TECH_SPEC.md`](docs/TECH_SPEC.md) — struktur repo, konvensi kode, deployment
- [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md) — kontrak REST API
- [`docs/pintaria-game-experience.html`](docs/pintaria-game-experience.html) — prototype UI gameplay (buka langsung di browser)

## Struktur

```
pintaria-client/
├── docs/            dokumen produk & teknis (referensi, sama dengan pintaria-server)
└── src/
    ├── components/
    │   ├── platform/        komponen dashboard/manajemen (login, admin, guru)
    │   └── games/
    │       └── tarik-tambang/   komponen spesifik game ini, terisolasi
    ├── pages/
    ├── hooks/
    ├── lib/
    │   ├── api.ts           klien REST ke Spring Boot
    │   ├── gameApi.ts       klien REST khusus endpoint game
    │   └── realtime.ts      klien Supabase Realtime
    └── styles/
```

## Menjalankan

Prasyarat: Node.js 20+.

```bash
cp .env.example .env # isi VITE_API_BASE_URL, VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY
npm install
npm run dev
```

Buka `http://localhost:5173`.

## Alur Branch

`init` → `dev` → `prod`. Perubahan baru masuk lewat `init`, di-merge ke
`dev` untuk staging, lalu `dev` di-merge ke `prod` untuk rilis.

## Status Implementasi

Sudah **diuji end-to-end sungguhan** (bukan cuma `npm run build`) — login,
seluruh halaman CRUD admin, alur buat sesi → join → gameplay → hasil sudah
diverifikasi jalan lewat klik langsung di browser melawan backend asli.

**Selesai:**
- Landing, login (+ auto-refresh sesi saat reload), alur join token siswa lengkap
- Gameplay HP siswa mode personal & Sharing/Bergiliran, layar host TV dengan rope visual (2 tim) & progress bar (>2 tim), notifikasi live join/disconnect/reconnect, penugasan tim manual dengan peringatan keadilan jumlah anggota
- Realtime lewat Supabase Postgres Changes dengan token JWT berskop `sesi_id`
- Dashboard dengan menu sesuai role, CRUD guru/kelas/siswa/mapel/bank soal/paket soal, import Excel dengan preview-sebelum-commit, leaderboard individu/tim, audit log, manajemen sekolah (Super Admin), buat sesi (acak atau dari paket soal) & riwayat sesi
- Loading state cold-start Render

**Belum:**
- UI upload foto profil/siswa belum terhubung ke halaman manajemen
- Onboarding checklist (`docs/PRD.md` §15)
- Belum pernah dites melawan Supabase Realtime sungguhan (perlu kredensial project asli) — testing lokal pakai URL Supabase placeholder, jadi realtime sync belum terverifikasi (fallback polling & reconnect UI sudah, tapi live sync antar device belum)
