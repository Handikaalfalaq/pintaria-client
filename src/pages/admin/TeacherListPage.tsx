// Teacher/Principal/VicePrincipal management — docs/API_CONTRACT.md §4, docs/PRD.md §7.3.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { ImportExcelPanel } from '../../components/platform/ImportExcelPanel'
import { useLanguage } from '../../context/LanguageContext'

type ImportRow = { row: number; name: string; email: string; valid: boolean; reason: string | null }

type Role = 'principal' | 'vice_principal' | 'teacher'
type SchoolUser = { id: string; name: string; email: string; role: Role; status: 'active' | 'inactive' }

export function TeacherListPage() {
  const { t } = useLanguage()
  const ROLE_LABEL: Record<Role, string> = {
    principal: t('admin.teacher.rolePrincipal'), vice_principal: t('admin.teacher.roleVicePrincipal'), teacher: t('admin.teacher.roleTeacher'),
  }
  const [list, setList] = useState<SchoolUser[] | null>(null)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('teacher')
  const [newPassword, setNewPassword] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = () => api.get<SchoolUser[]>('/school/teacher').then(setList).catch(() => setList([]))

  useEffect(() => { load() }, [])

  const add = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      const result = await api.post<{ temporaryPassword: string }>('/school/teacher', { name, email, role })
      setNewPassword(result.temporaryPassword)
      setName(''); setEmail('')
      load()
    } catch {
      setError(t('admin.teacher.errorAdd'))
    }
  }

  const toggleStatus = async (p: SchoolUser) => {
    await api.patch(`/school/teacher/${p.id}/status`, { status: p.status === 'active' ? 'inactive' : 'active' })
    load()
  }

  const resetPassword = async (p: SchoolUser) => {
    const result = await api.post<{ temporaryPassword: string }>(`/school/teacher/${p.id}/reset-password`)
    setNewPassword(result.temporaryPassword)
  }

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>{t('admin.teacher.title')}</h2>

      {newPassword && (
        <div style={{ background: '#FFF0CC', borderRadius: 12, padding: 14, marginBottom: 16 }}>
          {t('admin.teacher.temporaryPassword', { password: newPassword })}
          <button className="btn-outline" style={{ width: 'auto', marginLeft: 12, padding: '4px 10px' }} onClick={() => setNewPassword(null)}>{t('common.close')}</button>
        </div>
      )}

      <form onSubmit={add} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <label className="field-label">{t('admin.teacher.nameLabel')}</label>
          <input className="text-input" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">{t('admin.teacher.emailLabel')}</label>
          <input className="text-input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">{t('admin.teacher.roleLabel')}</label>
          <select className="text-input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            <option value="teacher">{t('admin.teacher.roleTeacher')}</option>
            <option value="principal">{t('admin.teacher.rolePrincipal')}</option>
            <option value="vice_principal">{t('admin.teacher.roleVicePrincipal')}</option>
          </select>
        </div>
        <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '12px 18px' }}>{t('common.add')}</button>
      </form>
      {error && <p className="error-text">{error}</p>}

      <ImportExcelPanel<ImportRow>
        title={t('admin.teacher.importTitle')}
        previewUrl="/school/teacher/import"
        commitUrl="/school/teacher/import/commit"
        renderRow={(r) => `${r.name} (${r.email})`}
        onDone={load}
      />

      {list?.length === 0 && (
        <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
          <div className="empty-icon">👨‍🏫</div>
          <p style={{ color: 'var(--ink-soft)' }}>{t('admin.teacher.empty')}</p>
        </div>
      )}
      {list?.map((p) => (
        <div key={p.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{p.name}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{p.email} · {ROLE_LABEL[p.role]}</div>
          </div>
          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <span className={`pill ${p.status === 'active' ? 'hijau' : 'merah'}`}>{p.status}</span>
            <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => toggleStatus(p)}>
              {p.status === 'active' ? t('admin.teacher.deactivate') : t('admin.teacher.activate')}
            </button>
            <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => resetPassword(p)}>{t('admin.teacher.resetPassword')}</button>
          </div>
        </div>
      ))}
    </div>
  )
}
