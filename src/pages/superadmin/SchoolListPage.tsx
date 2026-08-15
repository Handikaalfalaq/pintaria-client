// Super Admin — School Management — docs/API_CONTRACT.md §2, docs/PRD.md §7.1.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { useLanguage } from '../../context/LanguageContext'

type EducationLevel = 'kindergarten' | 'elementary_school' | 'junior_high_school' | 'senior_high_school' | 'university'
type School = { id: string; name: string; city: string | null; educationLevel: EducationLevel; status: 'active' | 'inactive' }

export function SchoolListPage() {
  const { t } = useLanguage()
  const [list, setList] = useState<School[] | null>(null)
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [educationLevel, setEducationLevel] = useState<EducationLevel>('elementary_school')
  const [nameAdmin, setNameAdmin] = useState('')
  const [emailAdmin, setEmailAdmin] = useState('')
  const [newPassword, setNewPassword] = useState<string | null>(null)

  const load = () => api.get<School[]>('/superadmin/school').then(setList).catch(() => setList([]))
  useEffect(() => { load() }, [])

  const add = async (e: FormEvent) => {
    e.preventDefault()
    const result = await api.post<{ temporaryPassword: string }>('/superadmin/school', {
      name, city, educationLevel, nameAdmin, emailAdmin,
    })
    setNewPassword(result.temporaryPassword)
    setName(''); setCity(''); setNameAdmin(''); setEmailAdmin('')
    load()
  }

  const toggleStatus = async (s: School) => {
    await api.patch(`/superadmin/school/${s.id}/status`, { status: s.status === 'active' ? 'inactive' : 'active' })
    load()
  }

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>{t('superadmin.school.title')}</h2>

      {newPassword && (
        <div style={{ background: '#FFF0CC', borderRadius: 12, padding: 14, marginBottom: 16 }}>
          {t('superadmin.school.temporaryAdminPassword', { password: newPassword })} <code>{newPassword}</code>
          <button className="btn-outline" style={{ width: 'auto', marginLeft: 12, padding: '4px 10px' }} onClick={() => setNewPassword(null)}>{t('common.close')}</button>
        </div>
      )}

      <form onSubmit={add} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <div><label className="field-label">{t('superadmin.school.nameLabel')}</label><input className="text-input" value={name} onChange={(e) => setName(e.target.value)} required /></div>
          <div><label className="field-label">{t('superadmin.school.cityLabel')}</label><input className="text-input" value={city} onChange={(e) => setCity(e.target.value)} /></div>
          <div>
            <label className="field-label">{t('superadmin.school.levelLabel')}</label>
            <select className="text-input" value={educationLevel} onChange={(e) => setEducationLevel(e.target.value as EducationLevel)}>
              <option value="kindergarten">{t('superadmin.school.levelKindergarten')}</option>
              <option value="elementary_school">{t('superadmin.school.levelElementary')}</option>
              <option value="junior_high_school">{t('superadmin.school.levelJuniorHigh')}</option>
              <option value="senior_high_school">{t('superadmin.school.levelSeniorHigh')}</option>
              <option value="university">{t('superadmin.school.levelUniversity')}</option>
            </select>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
          <div><label className="field-label">{t('superadmin.school.adminNameLabel')}</label><input className="text-input" value={nameAdmin} onChange={(e) => setNameAdmin(e.target.value)} required /></div>
          <div><label className="field-label">{t('superadmin.school.adminEmailLabel')}</label><input className="text-input" type="email" value={emailAdmin} onChange={(e) => setEmailAdmin(e.target.value)} required /></div>
        </div>
        <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '10px 20px' }}>{t('superadmin.school.register')}</button>
      </form>

      {list?.map((s) => (
        <div key={s.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{s.name}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{s.city} · {s.educationLevel.toUpperCase()}</div>
          </div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className={`pill ${s.status === 'active' ? 'hijau' : 'merah'}`}>{s.status}</span>
            <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => toggleStatus(s)}>
              {s.status === 'active' ? t('superadmin.school.deactivate') : t('superadmin.school.activate')}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
