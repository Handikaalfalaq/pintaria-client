// Subject management — docs/API_CONTRACT.md §4, docs/PRD.md §10.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { useLanguage } from '../../context/LanguageContext'

type Subject = { id: string; nameSubject: string; global: boolean }

export function SubjectListPage() {
  const { t } = useLanguage()
  const [list, setList] = useState<Subject[] | null>(null)
  const [name, setName] = useState('')

  const load = () => api.get<Subject[]>('/school/subject').then(setList).catch(() => setList([]))
  useEffect(() => { load() }, [])

  const add = async (e: FormEvent) => {
    e.preventDefault()
    await api.post('/school/subject', { nameSubject: name })
    setName('')
    load()
  }

  const remove = async (id: string) => {
    await api.delete(`/school/subject/${id}`)
    load()
  }

  return (
    <div style={{ maxWidth: 560, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>{t('admin.subject.title')}</h2>
      <form onSubmit={add} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20, display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <div style={{ flex: 1 }}>
          <label className="field-label">{t('admin.subject.nameLabel')}</label>
          <input className="text-input" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '12px 18px' }}>{t('common.add')}</button>
      </form>

      {list?.map((m) => (
        <div key={m.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>
            {m.nameSubject} {m.global && <span className="pill gold" style={{ marginLeft: 8 }}>{t('admin.subject.global')}</span>}
          </div>
          {!m.global && <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => remove(m.id)}>{t('common.delete')}</button>}
        </div>
      ))}
    </div>
  )
}
