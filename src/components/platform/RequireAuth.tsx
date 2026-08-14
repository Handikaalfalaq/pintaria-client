import { Navigate } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'

export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { pengguna, bootstrapping } = useAuth()
  if (bootstrapping) {
    return <div className="center-text" style={{ marginTop: 80 }}>Memuat...</div>
  }
  if (!pengguna) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}
