// Question Set — docs/API_CONTRACT.md §5, docs/PRD.md §12.3.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { useLanguage } from '../../context/LanguageContext'

type ClassGroup = { id: string; nameClassGroup: string }
type Question = { id: string; question: string; isTugOfWarCompatible: boolean }
type QuestionSet = { id: string; name: string; classGroupId: string; nameClassGroup: string; scheduledDate: string; scheduledTime: string; questionBankIds: string[] }

export function QuestionSetListPage() {
  const { t } = useLanguage()
  const [classGroupList, setClassGroupList] = useState<ClassGroup[]>([])
  const [questionList, setQuestionList] = useState<Question[]>([])
  const [classGroupId, setClassGroupId] = useState('')
  const [questionSetList, setQuestionSetList] = useState<QuestionSet[] | null>(null)

  const [name, setName] = useState('')
  const [scheduledDate, setScheduledDate] = useState('')
  const [scheduledTime, setScheduledTime] = useState('07:00')
  const [selected, setSelected] = useState<string[]>([])

  useEffect(() => {
    api.get<ClassGroup[]>('/school/class-group').then(setClassGroupList).catch(() => {})
    api.get<Question[]>('/teacher/question-bank').then((questions) => setQuestionList(questions.filter((s) => s.isTugOfWarCompatible))).catch(() => {})
  }, [])

  useEffect(() => {
    if (!classGroupId) { setQuestionSetList(null); return }
    api.get<QuestionSet[]>(`/teacher/question-set?classGroupId=${classGroupId}`).then(setQuestionSetList).catch(() => setQuestionSetList([]))
  }, [classGroupId])

  const toggleQuestion = (id: string) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]))
  }

  const create = async (e: FormEvent) => {
    e.preventDefault()
    if (!classGroupId || selected.length === 0) return
    await api.post('/teacher/question-set', {
      name, classGroupId, scheduledDate, scheduledTime: `${scheduledTime}:00`, questionBankIds: selected,
    })
    setName(''); setSelected([])
    api.get<QuestionSet[]>(`/teacher/question-set?classGroupId=${classGroupId}`).then(setQuestionSetList)
  }

  const remove = async (id: string) => {
    await api.delete(`/teacher/question-set/${id}`)
    api.get<QuestionSet[]>(`/teacher/question-set?classGroupId=${classGroupId}`).then(setQuestionSetList)
  }

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>{t('admin.questionSet.title')}</h2>
      <p style={{ color: 'var(--ink-soft)', fontSize: 13.5, marginTop: -8 }}>
        {t('admin.questionSet.subtitle')}
      </p>

      <label className="field-label">{t('admin.questionSet.classGroupLabel')}</label>
      <select className="text-input" style={{ marginBottom: 20, maxWidth: 260 }} value={classGroupId} onChange={(e) => setClassGroupId(e.target.value)}>
        <option value="">{t('admin.questionSet.pickClassGroup')}</option>
        {classGroupList.map((k) => <option key={k.id} value={k.id}>{k.nameClassGroup}</option>)}
      </select>

      {classGroupId && (
        <>
          <form onSubmit={create} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20 }}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              <div>
                <label className="field-label">{t('admin.questionSet.nameLabel')}</label>
                <input className="text-input" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="field-label">{t('admin.questionSet.dateLabel')}</label>
                <input type="date" className="text-input" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} required />
              </div>
              <div>
                <label className="field-label">{t('admin.questionSet.timeLabel')}</label>
                <input type="time" className="text-input" value={scheduledTime} onChange={(e) => setScheduledTime(e.target.value)} required />
              </div>
            </div>

            <label className="field-label">{t('admin.questionSet.pickQuestionsLabel')}</label>
            <div style={{ maxHeight: 220, overflow: 'auto', border: '1px solid #F0E6D2', borderRadius: 12, padding: 8, marginBottom: 14 }}>
              {questionList.length === 0 && <p style={{ fontSize: 13, color: 'var(--ink-soft)' }}>{t('admin.questionSet.noMultipleChoice')}</p>}
              {questionList.map((s) => (
                <label key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 4px', fontSize: 13.5, cursor: 'pointer' }}>
                  <input type="checkbox" checked={selected.includes(s.id)} onChange={() => toggleQuestion(s.id)} />
                  {s.question}
                </label>
              ))}
            </div>

            <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '10px 20px' }} disabled={selected.length === 0}>
              {t('admin.questionSet.createButton', { count: selected.length })}
            </button>
          </form>

          {questionSetList?.length === 0 && (
            <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 30 }}>
              <p style={{ color: 'var(--ink-soft)' }}>{t('admin.questionSet.empty')}</p>
            </div>
          )}
          {questionSetList?.map((p) => (
            <div key={p.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{p.name}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{t('admin.questionSet.summaryLabel', { date: p.scheduledDate, time: p.scheduledTime?.slice(0, 5), count: p.questionBankIds.length })}</div>
              </div>
              <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => remove(p.id)}>{t('common.delete')}</button>
            </div>
          ))}
        </>
      )}
    </div>
  )
}
