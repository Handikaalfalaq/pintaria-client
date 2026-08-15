// Student management — docs/API_CONTRACT.md §4 (cross-classGroup), §5 (per classGroup, homeroom).

import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api } from '../../lib/api'
import { ImportExcelPanel } from '../../components/platform/ImportExcelPanel'
import { useLanguage } from '../../context/LanguageContext'

type Student = { id: string; name: string; status: 'active' | 'inactive' }
type ImportRow = { row: number; name: string; valid: boolean; reason: string | null }

export function StudentListPage() {
  const { t } = useLanguage()
  const [params] = useSearchParams()
  const classGroupId = params.get('classGroupId')
  const [list, setList] = useState<Student[] | null>(null)
  const [name, setName] = useState('')

  const load = () => {
    const path = classGroupId ? `/teacher/class-group/${classGroupId}/student` : '/school/student'
    api.get<Student[]>(path).then(setList).catch(() => setList([]))
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [classGroupId])

  const add = async (e: FormEvent) => {
    e.preventDefault()
    if (!classGroupId) return
    await api.post(`/teacher/class-group/${classGroupId}/student`, { name, academicYear: '2025/2026', semester: 1 })
    setName('')
    load()
  }

  const toggleStatus = async (s: Student) => {
    await api.patch(`/school/student/${s.id}/status`, { status: s.status === 'active' ? 'inactive' : 'active' })
    load()
  }

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>{t('admin.student.title')} {!classGroupId && <span style={{ fontSize: 13, color: 'var(--ink-soft)' }}>{t('admin.student.allClassGroups')}</span>}</h2>

      {classGroupId && (
        <form onSubmit={add} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <div style={{ flex: 1 }}>
            <label className="field-label">{t('admin.student.nameLabel')}</label>
            <input className="text-input" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '12px 18px' }}>{t('common.add')}</button>
        </form>
      )}

      {classGroupId && (
        <ImportExcelPanel<ImportRow>
          title={t('admin.student.importTitle')}
          previewUrl={`/teacher/class-group/${classGroupId}/student/import`}
          commitUrl={`/teacher/class-group/${classGroupId}/student/import/commit?academicYear=2025%2F2026&semester=1`}
          renderRow={(r) => r.name}
          onDone={load}
        />
      )}

      {list?.length === 0 && (
        <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
          <div className="empty-icon">🧒</div>
          <p style={{ color: 'var(--ink-soft)' }}>{t('admin.student.empty')}</p>
        </div>
      )}
      {list?.map((s) => (
        <div key={s.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{s.name}</div>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className={`pill ${s.status === 'active' ? 'hijau' : 'merah'}`}>{s.status}</span>
            <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => toggleStatus(s)}>
              {s.status === 'active' ? t('admin.student.deactivate') : t('admin.student.activate')}
            </button>
          </div>
        </div>
      ))}
    </div>
  )
}
