import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { AuthProvider } from './hooks/useAuth'
import { LandingPage } from './pages/LandingPage'
import { LoginPage } from './pages/LoginPage'
import { JoinPage } from './pages/JoinPage'
import { DashboardPlaceholder } from './components/platform/DashboardPlaceholder'
import { RequireAuth } from './components/platform/RequireAuth'
import { CreateGameSessionPage } from './pages/teacher/CreateGameSessionPage'
import { HostGameSessionPage } from './pages/teacher/HostGameSessionPage'
import { GameSessionHistoryPage } from './pages/teacher/GameSessionHistoryPage'
import { LeaderboardPage } from './pages/teacher/LeaderboardPage'
import { QuestionSetListPage } from './pages/admin/QuestionSetListPage'
import { TeacherListPage } from './pages/admin/TeacherListPage'
import { ClassGroupListPage } from './pages/admin/ClassGroupListPage'
import { StudentListPage } from './pages/admin/StudentListPage'
import { SubjectListPage } from './pages/admin/SubjectListPage'
import { QuestionBankListPage } from './pages/admin/QuestionBankListPage'
import { AuditLogPage } from './pages/admin/AuditLogPage'
import { SchoolListPage } from './pages/superadmin/SchoolListPage'
import { ColdStartBanner } from './components/platform/ColdStartBanner'
import { LanguageToggle } from './components/platform/LanguageToggle'

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <ColdStartBanner />
        <LanguageToggle />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/join" element={<JoinPage />} />
          <Route path="/dashboard" element={<RequireAuth><DashboardPlaceholder /></RequireAuth>} />

          <Route path="/teacher/game-session/new" element={<RequireAuth><CreateGameSessionPage /></RequireAuth>} />
          <Route path="/teacher/game-session/:id/host" element={<RequireAuth><HostGameSessionPage /></RequireAuth>} />
          <Route path="/teacher/game-session" element={<RequireAuth><GameSessionHistoryPage /></RequireAuth>} />
          <Route path="/teacher/leaderboard" element={<RequireAuth><LeaderboardPage /></RequireAuth>} />
          <Route path="/school/question-set" element={<RequireAuth><QuestionSetListPage /></RequireAuth>} />

          <Route path="/school/teacher" element={<RequireAuth><TeacherListPage /></RequireAuth>} />
          <Route path="/school/class-group" element={<RequireAuth><ClassGroupListPage /></RequireAuth>} />
          <Route path="/school/student" element={<RequireAuth><StudentListPage /></RequireAuth>} />
          <Route path="/school/subject" element={<RequireAuth><SubjectListPage /></RequireAuth>} />
          <Route path="/school/question-bank" element={<RequireAuth><QuestionBankListPage /></RequireAuth>} />
          <Route path="/school/audit-log" element={<RequireAuth><AuditLogPage /></RequireAuth>} />

          <Route path="/superadmin/school" element={<RequireAuth><SchoolListPage /></RequireAuth>} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}
