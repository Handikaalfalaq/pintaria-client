// Login staf sekolah (Super Admin, Admin, Kepsek, Wakepsek, Guru) —
// docs/PRD.md §8, §9. Siswa tidak memakai halaman ini.

import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { ApiError } from '../lib/api'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      await login(email, password)
      navigate('/dashboard')
    } catch (err) {
      // Validasi 2 level: status akun individu → status sekolah (PRD §9)
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Gagal login. Coba lagi.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <form
        onSubmit={handleSubmit}
        style={{ background: '#fff', borderRadius: 24, padding: '36px 32px', maxWidth: 380, width: '100%', boxShadow: '0 20px 50px rgba(0,0,0,0.12)' }}
      >
        <div className="center-text" style={{ marginBottom: 22 }}>
          <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: '.05em', color: 'var(--merah-deep)' }}>🪢 PINTARIA</div>
          <h2 style={{ margin: '6px 0 0' }}>Login Guru / Sekolah</h2>
        </div>

        <label className="field-label" htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          className="text-input"
          style={{ marginBottom: 14 }}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <label className="field-label" htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          required
          autoComplete="current-password"
          className="text-input"
          style={{ marginBottom: 18 }}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {error && (
          <p className="error-text" style={{ marginTop: -8, marginBottom: 14 }}>
            {error}
          </p>
        )}

        <button type="submit" className="btn-fun merah" disabled={submitting}>
          {submitting ? 'Memproses...' : 'Login'}
        </button>

        <p className="center-text" style={{ marginTop: 18, fontSize: 13 }}>
          <Link to="/" style={{ color: 'var(--ink-soft)' }}>&larr; Kembali</Link>
        </p>
      </form>
    </div>
  )
}
