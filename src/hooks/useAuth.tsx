// Auth context for school staff (not students — students don't log in, see
// docs/PRD.md §17.3). The access token is kept in memory via lib/api.ts
// (TECH_SPEC §5), the school user's state is kept in this context.

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setAccessToken } from '../lib/api'

type Role = 'super_admin' | 'admin' | 'principal' | 'vice_principal' | 'teacher'

export type SchoolUserProfile = {
  schoolUserId: string
  schoolId: string | null
  name: string
  role: Role
}

type LoginResponse = SchoolUserProfile & { accessToken: string }

type AuthContextValue = {
  schoolUser: SchoolUserProfile | null
  loading: boolean
  bootstrapping: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function applyLoginResponse(result: LoginResponse, setSchoolUser: (p: SchoolUserProfile) => void) {
  setAccessToken(result.accessToken)
  setSchoolUser({
    schoolUserId: result.schoolUserId,
    schoolId: result.schoolId,
    name: result.name,
    role: result.role,
  })
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [schoolUser, setSchoolUser] = useState<SchoolUserProfile | null>(null)
  const [loading, setLoading] = useState(false)
  const [bootstrapping, setBootstrapping] = useState(true)

  // The access token only lives in memory (TECH_SPEC §5) — as soon as the page
  // is reloaded, try to restore the session via the httpOnly refresh-token
  // cookie so school staff aren't logged out on every refresh.
  useEffect(() => {
    api.post<LoginResponse>('/auth/refresh')
      .then((result) => applyLoginResponse(result, setSchoolUser))
      .catch(() => {})
      .finally(() => setBootstrapping(false))
  }, [])

  const login = async (email: string, password: string) => {
    setLoading(true)
    try {
      const result = await api.post<LoginResponse>('/auth/login', { email, password })
      applyLoginResponse(result, setSchoolUser)
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout')
    } finally {
      setAccessToken(null)
      setSchoolUser(null)
    }
  }

  const value = useMemo(() => ({ schoolUser, loading, bootstrapping, login, logout }), [schoolUser, loading, bootstrapping])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
