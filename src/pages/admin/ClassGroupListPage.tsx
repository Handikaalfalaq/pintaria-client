// Class group management — docs/API_CONTRACT.md §4.

import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { useLanguage } from '../../context/LanguageContext'

type ClassGroup = { id: string; nameClassGroup: string; academicYear: string; semester: number; nameHomeroomClassGroup: string | null }

export function ClassGroupListPage() {
  const { t } = useLanguage()
  const [list, setList] = useState<ClassGroup[] | null>(null)
  const [nameClassGroup, setNameClassGroup] = useState('')
  const [academicYear, setAcademicYear] = useState('2025/2026')
  const [semester, setSemester] = useState(1)

  const load = () => api.get<ClassGroup[]>('/school/class-group').then(setList).catch(() => setList([]))
  useEffect(() => { load() }, [])

  const add = async (e: FormEvent) => {
    e.preventDefault()
    await api.post('/school/class-group', { nameClassGroup, academicYear, semester })
    setNameClassGroup('')
    load()
  }

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>{t('admin.classGroup.title')}</h2>
      <form onSubmit={add} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div>
          <label className="field-label">{t('admin.classGroup.nameLabel')}</label>
          <input className="text-input" placeholder="4A" value={nameClassGroup} onChange={(e) => setNameClassGroup(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">{t('admin.classGroup.academicYearLabel')}</label>
          <input className="text-input" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} required />
        </div>
        <div>
          <label className="field-label">{t('admin.classGroup.semesterLabel')}</label>
          <select className="text-input" value={semester} onChange={(e) => setSemester(Number(e.target.value))}>
            <option value={1}>1</option>
            <option value={2}>2</option>
          </select>
        </div>
        <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '12px 18px' }}>{t('common.add')}</button>
      </form>

      {list?.length === 0 && (
        <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
          <div className="empty-icon">🏫</div>
          <p style={{ color: 'var(--ink-soft)' }}>{t('admin.classGroup.empty')}</p>
        </div>
      )}
      {list?.map((k) => (
        <div key={k.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{k.nameClassGroup}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
              {k.academicYear} · Semester {k.semester} · {t('admin.classGroup.homeroomLabel', { name: k.nameHomeroomClassGroup ?? t('admin.classGroup.unassigned') })}
            </div>
          </div>
          <Link to={`/school/student?classGroupId=${k.id}`} className="btn-outline" style={{ width: 'auto', padding: '8px 14px', textDecoration: 'none' }}>{t('admin.classGroup.viewStudents')}</Link>
        </div>
      ))}
    </div>
  )
}
