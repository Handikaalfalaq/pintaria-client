// Post-login dashboard — nav menu adjusts per role (docs/PRD.md §7).

import { Link } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useLanguage } from '../../context/LanguageContext'

export function DashboardPlaceholder() {
  const { schoolUser, logout } = useAuth()
  const { t } = useLanguage()

  const MENU_SCHOOL = [
    { to: '/teacher/game-session', label: t('dashboard.menu.gameSession'), desc: t('dashboard.menu.gameSessionDesc') },
    { to: '/teacher/leaderboard', label: t('dashboard.menu.leaderboard'), desc: t('dashboard.menu.leaderboardDesc') },
    { to: '/school/teacher', label: t('dashboard.menu.teacher'), desc: t('dashboard.menu.teacherDesc') },
    { to: '/school/class-group', label: t('dashboard.menu.classGroup'), desc: t('dashboard.menu.classGroupDesc') },
    { to: '/school/student', label: t('dashboard.menu.student'), desc: t('dashboard.menu.studentDesc') },
    { to: '/school/subject', label: t('dashboard.menu.subject'), desc: t('dashboard.menu.subjectDesc') },
    { to: '/school/question-bank', label: t('dashboard.menu.questionBank'), desc: t('dashboard.menu.questionBankDesc') },
    { to: '/school/question-set', label: t('dashboard.menu.questionSet'), desc: t('dashboard.menu.questionSetDesc') },
    { to: '/school/audit-log', label: t('dashboard.menu.auditLog'), desc: t('dashboard.menu.auditLogDesc') },
  ]

  const MENU_SUPER_ADMIN = [
    { to: '/superadmin/school', label: t('dashboard.menu.school'), desc: t('dashboard.menu.schoolDesc') },
    { to: '/school/question-bank', label: t('dashboard.menu.questionBankGlobal'), desc: t('dashboard.menu.questionBankGlobalDesc') },
  ]

  if (!schoolUser) {
    return <p className="center-text">{t('dashboard.notLoggedIn')}</p>
  }

  const menu = schoolUser.role === 'super_admin' ? MENU_SUPER_ADMIN : MENU_SCHOOL

  return (
    <div style={{ maxWidth: 720, margin: '50px auto', padding: '0 20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 24 }}>
        <div>
          <h2 style={{ margin: 0 }}>{t('dashboard.greeting', { name: schoolUser.name })}</h2>
          <p style={{ color: 'var(--ink-soft)', margin: '4px 0 0' }}>{t('dashboard.roleLabel')} <strong>{schoolUser.role}</strong></p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="btn-outline" style={{ width: 'auto', padding: '10px 16px' }} onClick={logout}>{t('dashboard.logout')}</button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 14 }}>
        {menu.map((m) => (
          <Link key={m.to} to={m.to} style={{ textDecoration: 'none', color: 'inherit' }}>
            <div style={{ background: '#fff', borderRadius: 16, padding: 18, height: '100%', boxShadow: '0 6px 16px rgba(0,0,0,0.06)' }}>
              <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{m.label}</div>
              <div style={{ fontSize: 12.5, color: 'var(--ink-soft)' }}>{m.desc}</div>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
