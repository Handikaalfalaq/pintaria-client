// Question Bank — docs/API_CONTRACT.md §5, docs/PRD.md §12.

import { useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { ImportExcelPanel } from '../../components/platform/ImportExcelPanel'
import { useLanguage } from '../../context/LanguageContext'

type Subject = { id: string; nameSubject: string }
type Question = {
  id: string; subjectName: string; questionType: 'multiple_choice' | 'essay'; level: number
  operation: string | null; question: string; optionAnswer: string[] | null; correctAnswer: string
  createdByName: string; isTugOfWarCompatible: boolean
}
type ImportRow = { row: number; question: string; valid: boolean; reason: string | null }

export function QuestionBankListPage() {
  const { t } = useLanguage()
  const [list, setList] = useState<Question[] | null>(null)
  const [subjectList, setSubjectList] = useState<Subject[]>([])
  const [subjectId, setSubjectId] = useState('')
  const [questionType, setQuestionType] = useState<'multiple_choice' | 'essay'>('multiple_choice')
  const [level, setLevel] = useState(1)
  const [operation, setOperation] = useState('')
  const [question, setQuestion] = useState('')
  const [optionText, setOptionText] = useState('')
  const [correctAnswer, setCorrectAnswer] = useState('')

  const load = () => api.get<Question[]>('/teacher/question-bank').then(setList).catch(() => setList([]))
  useEffect(() => {
    load()
    api.get<Subject[]>('/school/subject').then(setSubjectList).catch(() => {})
  }, [])

  const add = async (e: FormEvent) => {
    e.preventDefault()
    await api.post('/teacher/question-bank', {
      subjectId, questionType, level, operation: operation || null, question,
      optionAnswer: questionType === 'multiple_choice' ? optionText.split(',').map((o) => o.trim()).filter(Boolean) : null,
      correctAnswer,
    })
    setQuestion(''); setOptionText(''); setCorrectAnswer('')
    load()
  }

  const remove = async (id: string) => {
    await api.delete(`/teacher/question-bank/${id}`)
    load()
  }

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>{t('admin.questionBank.title')}</h2>
      <form onSubmit={add} style={{ background: '#fff', borderRadius: 16, padding: 18, marginBottom: 20 }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
          <div>
            <label className="field-label">{t('admin.questionBank.subjectLabel')}</label>
            <select className="text-input" value={subjectId} onChange={(e) => setSubjectId(e.target.value)} required>
              <option value="">{t('admin.questionBank.pick')}</option>
              {subjectList.map((m) => <option key={m.id} value={m.id}>{m.nameSubject}</option>)}
            </select>
          </div>
          <div>
            <label className="field-label">{t('admin.questionBank.typeLabel')}</label>
            <select className="text-input" value={questionType} onChange={(e) => setQuestionType(e.target.value as 'multiple_choice' | 'essay')}>
              <option value="multiple_choice">{t('admin.questionBank.typeMultipleChoice')}</option>
              <option value="essay">{t('admin.questionBank.typeEssay')}</option>
            </select>
          </div>
          <div>
            <label className="field-label">{t('admin.questionBank.levelLabel')}</label>
            <input type="number" min={1} className="text-input" style={{ width: 80 }} value={level} onChange={(e) => setLevel(Number(e.target.value))} />
          </div>
          <div>
            <label className="field-label">{t('admin.questionBank.operationLabel')}</label>
            <select className="text-input" value={operation} onChange={(e) => setOperation(e.target.value)}>
              <option value="">-</option>
              <option value="+">+</option>
              <option value="-">-</option>
              <option value="x">x</option>
              <option value=":">:</option>
            </select>
          </div>
        </div>
        <label className="field-label">{t('admin.questionBank.questionLabel')}</label>
        <input className="text-input" style={{ marginBottom: 10 }} value={question} onChange={(e) => setQuestion(e.target.value)} required />
        {questionType === 'multiple_choice' && (
          <>
            <label className="field-label">{t('admin.questionBank.optionAnswerLabel')}</label>
            <input className="text-input" style={{ marginBottom: 10 }} placeholder="54, 56, 48, 64" value={optionText} onChange={(e) => setOptionText(e.target.value)} />
          </>
        )}
        <label className="field-label">{t('admin.questionBank.correctAnswerLabel')}</label>
        <input className="text-input" style={{ marginBottom: 14 }} value={correctAnswer} onChange={(e) => setCorrectAnswer(e.target.value)} required />
        <button type="submit" className="btn-fun merah" style={{ width: 'auto', padding: '10px 20px' }}>{t('admin.questionBank.addQuestion')}</button>
      </form>

      <ImportExcelPanel<ImportRow>
        title={t('admin.questionBank.importTitle')}
        previewUrl="/teacher/question-bank/import"
        commitUrl="/teacher/question-bank/import/commit"
        renderRow={(r) => r.question}
        onDone={load}
      />

      {list?.map((s) => (
        <div key={s.id} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{s.question}</div>
              <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>
                {s.subjectName} · Level {s.level} · {s.questionType} · {t('admin.questionBank.createdBy', { name: s.createdByName })}
                {!s.isTugOfWarCompatible && ` · ${t('admin.questionBank.notTugOfWarCompatible')}`}
              </div>
            </div>
            <button className="btn-outline" style={{ width: 'auto', padding: '6px 10px' }} onClick={() => remove(s.id)}>{t('common.delete')}</button>
          </div>
        </div>
      ))}
    </div>
  )
}
