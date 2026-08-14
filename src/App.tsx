import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './hooks/useAuth'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { JoinPage } from './pages/JoinPage'
import { DashboardPlaceholder } from './components/platform/DashboardPlaceholder'
import { RequireAuth } from './components/platform/RequireAuth'
import { BuatSesiPage } from './pages/guru/BuatSesiPage'
import { HostSesiPage } from './pages/guru/HostSesiPage'
import { RiwayatSesiPage } from './pages/guru/RiwayatSesiPage'
import { LeaderboardPage } from './pages/guru/LeaderboardPage'
import { PaketSoalListPage } from './pages/admin/PaketSoalListPage'
import { GuruListPage } from './pages/admin/GuruListPage'
import { KelasListPage } from './pages/admin/KelasListPage'
import { SiswaListPage } from './pages/admin/SiswaListPage'
import { MapelListPage } from './pages/admin/MapelListPage'
import { BankSoalListPage } from './pages/admin/BankSoalListPage'
import { AuditLogPage } from './pages/admin/AuditLogPage'
import { SekolahListPage } from './pages/superadmin/SekolahListPage'
import { ColdStartBanner } from './components/platform/ColdStartBanner'

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ColdStartBanner />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/gabung" element={<JoinPage />} />
          <Route path="/dashboard" element={<RequireAuth><DashboardPlaceholder /></RequireAuth>} />

          <Route path="/guru/sesi/baru" element={<RequireAuth><BuatSesiPage /></RequireAuth>} />
          <Route path="/guru/sesi/:id/host" element={<RequireAuth><HostSesiPage /></RequireAuth>} />
          <Route path="/guru/sesi" element={<RequireAuth><RiwayatSesiPage /></RequireAuth>} />
          <Route path="/guru/leaderboard" element={<RequireAuth><LeaderboardPage /></RequireAuth>} />
          <Route path="/sekolah/paket-soal" element={<RequireAuth><PaketSoalListPage /></RequireAuth>} />

          <Route path="/sekolah/guru" element={<RequireAuth><GuruListPage /></RequireAuth>} />
          <Route path="/sekolah/kelas" element={<RequireAuth><KelasListPage /></RequireAuth>} />
          <Route path="/sekolah/siswa" element={<RequireAuth><SiswaListPage /></RequireAuth>} />
          <Route path="/sekolah/mapel" element={<RequireAuth><MapelListPage /></RequireAuth>} />
          <Route path="/sekolah/bank-soal" element={<RequireAuth><BankSoalListPage /></RequireAuth>} />
          <Route path="/sekolah/audit-log" element={<RequireAuth><AuditLogPage /></RequireAuth>} />

          <Route path="/superadmin/sekolah" element={<RequireAuth><SekolahListPage /></RequireAuth>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
