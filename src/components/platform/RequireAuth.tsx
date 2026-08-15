import { Navigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useLanguage } from '../../context/LanguageContext'

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { schoolUser, bootstrapping } = useAuth()
  const { t } = useLanguage()
  if (bootstrapping) {
    return <div className="center-text" style={{ marginTop: 80 }}>{t('common.loading')}</div>
  }
  if (!schoolUser) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}
