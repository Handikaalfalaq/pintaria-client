// Auth context untuk staf sekolah (bukan siswa — siswa tidak login, lihat
// docs/PRD.md §17.3). Access token disimpan di memory lewat lib/api.ts
// (TECH_SPEC §5), state pengguna disimpan di context ini.

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, setAccessToken } from '../lib/api'

type Role = 'super_admin' | 'admin' | 'kepala_sekolah' | 'wakil_kepala_sekolah' | 'guru'

export type PenggunaProfil = {
  penggunaId: string
  sekolahId: string | null
  nama: string
  role: Role
}

type LoginResponse = PenggunaProfil & { accessToken: string }

type AuthContextValue = {
  pengguna: PenggunaProfil | null
  loading: boolean
  bootstrapping: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function applyLoginResponse(result: LoginResponse, setPengguna: (p: PenggunaProfil) => void) {
  setAccessToken(result.accessToken)
  setPengguna({
    penggunaId: result.penggunaId,
    sekolahId: result.sekolahId,
    nama: result.nama,
    role: result.role,
  })
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [pengguna, setPengguna] = useState<PenggunaProfil | null>(null)
  const [loading, setLoading] = useState(false)
  const [bootstrapping, setBootstrapping] = useState(true)

  // Access token cuma hidup di memory (TECH_SPEC §5) — begitu halaman
  // di-reload, coba pulihkan sesi lewat refresh token httpOnly cookie
  // supaya staf sekolah tidak ter-logout tiap refresh.
  useEffect(() => {
    api.post<LoginResponse>('/auth/refresh')
      .then((result) => applyLoginResponse(result, setPengguna))
      .catch(() => {})
      .finally(() => setBootstrapping(false))
  }, [])

  const login = async (email: string, password: string) => {
    setLoading(true)
    try {
      const result = await api.post<LoginResponse>('/auth/login', { email, password })
      applyLoginResponse(result, setPengguna)
    } finally {
      setLoading(false)
    }
  }

  const logout = async () => {
    try {
      await api.post('/auth/logout')
    } finally {
      setAccessToken(null)
      setPengguna(null)
    }
  }

  const value = useMemo(() => ({ pengguna, loading, bootstrapping, login, logout }), [pengguna, loading, bootstrapping])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus dipakai di dalam <AuthProvider>')
  return ctx
}
