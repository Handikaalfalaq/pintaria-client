// App entry point — two explicit paths since students don't log in
// (they join via token). See docs/PRD.md §8.

import { Link } from 'react-router-dom'
import { useLanguage } from '../context/LanguageContext'

export function LandingPage() {
  const { t } = useLanguage()
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, position: 'relative' }}>
      <div
        className="center-text"
        style={{ background: '#fff', borderRadius: 24, padding: '40px 32px', maxWidth: 380, width: '100%', boxShadow: '0 20px 50px rgba(0,0,0,0.12)' }}
      >
        <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '.05em', color: 'var(--merah-deep)' }}>🪢 PINTARIA</div>
        <p style={{ color: 'var(--ink-soft)', fontSize: 13.5, margin: '4px 0 28px' }}>
          {t('landing.tagline')}
        </p>

        <div style={{ marginBottom: 22 }}>
          <div style={{ fontWeight: 700, marginBottom: 10 }}>{t('landing.playQuestion')}</div>
          <Link to="/join" className="btn-fun merah" style={{ display: 'block', textDecoration: 'none' }}>
            {t('landing.joinGame')}
          </Link>
        </div>

        <hr style={{ border: 'none', borderTop: '2px dashed #E5D9C3', margin: '22px 0' }} />

        <div>
          <div style={{ fontWeight: 700, marginBottom: 10 }}>{t('landing.teacherSchool')}</div>
          <Link to="/login" className="btn-outline" style={{ display: 'block', textDecoration: 'none' }}>
            {t('landing.login')}
          </Link>
        </div>
      </div>
    </div>
  )
}
