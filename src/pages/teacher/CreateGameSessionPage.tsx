// Teacher: create a Tarik Tambang Matematika game session — docs/PRD.md §11, §12.3, docs/API_CONTRACT.md §5.

import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../lib/api'
import { gameApi } from '../../lib/gameApi'
import { useLanguage } from '../../context/LanguageContext'

type ClassGroupOption = { id: string; nameClassGroup: string }
type QuestionSetOption = { id: string; name: string; questionBankIds: string[] }

export function CreateGameSessionPage() {
  const { t } = useLanguage()
  const OPERATION_OPTIONS = [
    { symbol: '+', label: t('createSession.opAdd') },
    { symbol: '-', label: t('createSession.opSubtract') },
    { symbol: 'x', label: t('createSession.opMultiply') },
    { symbol: ':', label: t('createSession.opDivide') },
  ]
  const navigate = useNavigate()
  const [classGroupList, setClassGroupList] = useState<ClassGroupOption[]>([])
  const [classGroupId, setClassGroupId] = useState('')
  const [questionSource, setQuestionSource] = useState<'random' | 'question_set'>('random')
  const [questionSetList, setQuestionSetList] = useState<QuestionSetOption[]>([])
  const [questionSetId, setQuestionSetId] = useState('')
  const [level, setLevel] = useState(1)
  const [operation, setOperation] = useState<string[]>([])
  const [countQuestion, setCountQuestion] = useState(10)
  const [countGroup, setCountGroup] = useState(2)
  const [distributionMethod, setDistributionMethod] = useState<'random' | 'manual'>('random')
  const [modeDevice, setModeDevice] = useState<'personal' | 'sharing'>('personal')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api.get<ClassGroupOption[]>('/school/class-group').then(setClassGroupList).catch(() => {})
  }, [])

  useEffect(() => {
    setQuestionSetId('')
    if (!classGroupId) { setQuestionSetList([]); return }
    api.get<QuestionSetOption[]>(`/teacher/question-set?classGroupId=${classGroupId}`).then(setQuestionSetList).catch(() => setQuestionSetList([]))
  }, [classGroupId])

  const toggleOperation = (symbol: string) => {
    setOperation((prev) => (prev.includes(symbol) ? prev.filter((o) => o !== symbol) : [...prev, symbol]))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!classGroupId) {
      setError(t('createSession.errorNoClassGroup'))
      return
    }
    if (questionSource === 'question_set' && !questionSetId) {
      setError(t('createSession.errorNoQuestionSet'))
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const gameSession = await gameApi.createGameSession({
        classGroupId,
        questionSource,
        questionSetId: questionSource === 'question_set' ? questionSetId : null,
        level: questionSource === 'random' ? level : null,
        operation: questionSource === 'random' && operation.length > 0 ? operation : null,
        countQuestion: questionSource === 'random' ? countQuestion : null,
        countGroup,
        distributionMethod,
        modeDevice,
      })
      navigate(`/teacher/game-session/${gameSession.id}/host`)
    } catch {
      setError(t('createSession.errorCreate'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div style={{ maxWidth: 480, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>{t('createSession.title')}</h2>
      <form onSubmit={submit} style={{ background: '#fff', borderRadius: 20, padding: 24, boxShadow: '0 12px 30px rgba(0,0,0,0.08)' }}>
        <label className="field-label" htmlFor="classGroup">{t('createSession.classGroupLabel')}</label>
        <select id="classGroup" className="text-input" style={{ marginBottom: 14 }} value={classGroupId} onChange={(e) => setClassGroupId(e.target.value)}>
          <option value="">{t('createSession.pickClassGroup')}</option>
          {classGroupList.map((k) => (
            <option key={k.id} value={k.id}>{k.nameClassGroup}</option>
          ))}
        </select>

        <label className="field-label">{t('createSession.questionSourceLabel')}</label>
        <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
          <button type="button" onClick={() => setQuestionSource('random')}
            className={questionSource === 'random' ? 'btn-fun merah' : 'btn-outline'}>{t('createSession.randomSource')}</button>
          <button type="button" onClick={() => setQuestionSource('question_set')}
            className={questionSource === 'question_set' ? 'btn-fun merah' : 'btn-outline'}>{t('createSession.questionSetSource')}</button>
        </div>

        {questionSource === 'question_set' && (
          <>
            <label className="field-label" htmlFor="questionSet">{t('createSession.questionSetLabel')}</label>
            <select id="questionSet" className="text-input" style={{ marginBottom: 14 }} value={questionSetId} onChange={(e) => setQuestionSetId(e.target.value)}>
              <option value="">{t('createSession.pickQuestionSet')}</option>
              {questionSetList.map((p) => (
                <option key={p.id} value={p.id}>{p.name} ({p.questionBankIds.length} soal)</option>
              ))}
            </select>
            {classGroupId && questionSetList.length === 0 && (
              <p style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: -8, marginBottom: 14 }}>
                {t('createSession.noQuestionSet')}
              </p>
            )}
          </>
        )}

        {questionSource === 'random' && (
          <>
            <label className="field-label" htmlFor="level">{t('createSession.levelLabel')}</label>
            <input id="level" type="number" min={1} className="text-input" style={{ marginBottom: 14 }}
              value={level} onChange={(e) => setLevel(Number(e.target.value))} />

            <label className="field-label">{t('createSession.operationLabel')}</label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
              {OPERATION_OPTIONS.map((op) => (
                <button
                  type="button"
                  key={op.symbol}
                  onClick={() => toggleOperation(op.symbol)}
                  className={operation.includes(op.symbol) ? 'pill merah' : 'pill'}
                  style={{ border: '1.5px solid #E5D9C3', background: operation.includes(op.symbol) ? undefined : '#fff', cursor: 'pointer' }}
                >
                  {op.label} ({op.symbol})
                </button>
              ))}
            </div>

            <label className="field-label" htmlFor="countQuestion">{t('createSession.countQuestionLabel')}</label>
            <input id="countQuestion" type="number" min={1} className="text-input" style={{ marginBottom: 14 }}
              value={countQuestion} onChange={(e) => setCountQuestion(Number(e.target.value))} />
          </>
        )}

        <label className="field-label" htmlFor="countGroup">{t('createSession.countGroupLabel')}</label>
        <input id="countGroup" type="number" min={2} className="text-input" style={{ marginBottom: 14 }}
          value={countGroup} onChange={(e) => setCountGroup(Number(e.target.value))} />

        <label className="field-label">{t('createSession.distributionLabel')}</label>
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          <button type="button" onClick={() => setDistributionMethod('random')}
            className={distributionMethod === 'random' ? 'btn-fun merah' : 'btn-outline'}>{t('createSession.distributionRandom')}</button>
          <button type="button" onClick={() => setDistributionMethod('manual')}
            className={distributionMethod === 'manual' ? 'btn-fun merah' : 'btn-outline'}>{t('createSession.distributionManual')}</button>
        </div>

        <label className="field-label">{t('createSession.modeDeviceLabel')}</label>
        <div style={{ display: 'flex', gap: 8, marginBottom: 18 }}>
          <button type="button" onClick={() => setModeDevice('personal')}
            className={modeDevice === 'personal' ? 'btn-fun merah' : 'btn-outline'}>{t('createSession.modePersonal')}</button>
          <button type="button" onClick={() => setModeDevice('sharing')}
            className={modeDevice === 'sharing' ? 'btn-fun merah' : 'btn-outline'}>{t('createSession.modeSharing')}</button>
        </div>
        {modeDevice === 'sharing' && (
          <p style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: -12, marginBottom: 18 }}>
            {t('createSession.modeSharingHint')}
          </p>
        )}

        {error && <p className="error-text" style={{ marginBottom: 14 }}>{error}</p>}

        <button type="submit" className="btn-fun merah" disabled={submitting}>
          {submitting ? t('createSession.submitting') : t('createSession.submit')}
        </button>
      </form>
    </div>
  )
}
