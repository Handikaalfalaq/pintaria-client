// Gameplay on the student's phone side — Sharing/Take-turns mode (1 device,
// several students taking turns) — docs/PRD.md §5.3.1, §6B.1. Turn rotation
// is purely frontend/session logic (not a backend data-structure change,
// docs/PRD.md §5.4) — each roster member still has their own
// `gameSessionParticipantId`, so scores are still recorded accurately per student.

import { useEffect, useRef, useState } from 'react'
import { gameApi, type QuestionActiveResponse, type ResultResponse } from '../../../lib/gameApi'
import { subscribeGameSessionRealtime } from '../../../lib/realtime'
import { useLanguage } from '../../../context/LanguageContext'

export type RosterMember = { gameSessionParticipantId: string; name: string; teamId: string | null; nameTeam: string | null }

type Props = {
  token: string
  gameSessionId: string
  roster: RosterMember[]
  realtimeToken: string
}

type Phase =
  | { kind: 'waiting' }
  | { kind: 'paused' }
  | { kind: 'turn-start'; question: QuestionActiveResponse }
  | { kind: 'question'; question: QuestionActiveResponse; remainingSeconds: number }
  | { kind: 'submitted'; correct: boolean; points: number }
  | { kind: 'time-up' }
  | { kind: 'disconnected' }
  | { kind: 'finished'; result: ResultResponse }

export function StudentGameplaySharing({ token, gameSessionId, roster, realtimeToken }: Props) {
  const { t } = useLanguage()
  const [turnIndex, setTurnIndex] = useState(0)
  const [phase, setPhase] = useState<Phase>({ kind: 'waiting' })
  const lastSequenceRef = useRef<number | null>(null)
  const wasDisconnectedRef = useRef(false)

  const currentPlayer = roster[turnIndex % roster.length]

  useEffect(() => {
    const unsubscribe = subscribeGameSessionRealtime(gameSessionId, realtimeToken, {
      onChange: (table, payload) => {
        if (table === 'game_session') {
          handleGameSessionChange(payload.new as Record<string, unknown>)
        }
      },
      onStatus: (status) => {
        if (status === 'SUBSCRIBED' && wasDisconnectedRef.current) {
          wasDisconnectedRef.current = false
          reconcile()
        } else if (status !== 'SUBSCRIBED') {
          wasDisconnectedRef.current = true
          setPhase((prev) => (prev.kind === 'finished' ? prev : { kind: 'disconnected' }))
        }
      },
    })
    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameSessionId])

  function handleGameSessionChange(row: Record<string, unknown>) {
    const status = row.status as string
    const isPaused = row.is_paused as boolean
    const questionActiveSequence = row.question_active_sequence as number | null

    if (status === 'finished') {
      gameApi.publicResult(gameSessionId).then((result) => setPhase({ kind: 'finished', result })).catch(() => {})
      return
    }
    if (isPaused) {
      setPhase({ kind: 'paused' })
      return
    }
    if (status === 'in_progress' && questionActiveSequence != null && questionActiveSequence !== lastSequenceRef.current) {
      // A new round = the next student's turn in this device's roster.
      if (lastSequenceRef.current !== null) {
        setTurnIndex((i) => i + 1)
      }
      lastSequenceRef.current = questionActiveSequence
      loadQuestionForTurn()
    }
  }

  async function loadQuestionForTurn() {
    try {
      const question = await gameApi.questionActive(token)
      setPhase({ kind: 'turn-start', question })
    } catch {
      setPhase({ kind: 'disconnected' })
    }
  }

  async function reconcile() {
    try {
      const info = await gameApi.publicInfo(token)
      if (info.status === 'finished') {
        const result = await gameApi.publicResult(gameSessionId)
        setPhase({ kind: 'finished', result })
      } else if (info.status === 'in_progress') {
        loadQuestionForTurn()
      } else {
        setPhase({ kind: 'waiting' })
      }
    } catch {
      setPhase({ kind: 'disconnected' })
    }
  }

  function startAnswering() {
    if (phase.kind !== 'turn-start') return
    const endsAt = new Date(phase.question.questionStartAt).getTime() + phase.question.durationSeconds * 1000
    const remaining = Math.max(0, Math.round((endsAt - Date.now()) / 1000))
    if (remaining <= 0) {
      setPhase({ kind: 'time-up' })
      return
    }
    setPhase({ kind: 'question', question: phase.question, remainingSeconds: remaining })
  }

  useEffect(() => {
    if (phase.kind !== 'question') return
    if (phase.remainingSeconds <= 0) {
      setPhase({ kind: 'time-up' })
      return
    }
    const timer = setTimeout(() => setPhase({ kind: 'question', question: phase.question, remainingSeconds: phase.remainingSeconds - 1 }), 1000)
    return () => clearTimeout(timer)
  }, [phase])

  async function answer(choice: string) {
    if (phase.kind !== 'question') return
    try {
      const result = await gameApi.answer(token, currentPlayer.gameSessionParticipantId, choice)
      setPhase({ kind: 'submitted', correct: result.correct, points: result.pointsEarned })
    } catch {
      setPhase({ kind: 'time-up' })
    }
  }

  const next = roster[(turnIndex + 1) % roster.length]

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      {phase.kind === 'waiting' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
          <h3 style={{ margin: 0 }}>{t('gameplay.readyTitle')}</h3>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>{roster.map((r) => r.name).join(', ')}</p>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>{t('gameplay.waitingBody')}</p>
          <div style={{ fontSize: 28 }}>⏳</div>
        </div>
      )}

      {phase.kind === 'paused' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
          <div style={{ fontSize: 44 }}>⏸</div>
          <h3 style={{ margin: 0 }}>{t('gameplay.pausedTitle')}</h3>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>{t('gameplay.pausedBody')}</p>
        </div>
      )}

      {phase.kind === 'turn-start' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
          <div style={{ fontSize: 12, fontFamily: 'Space Mono, monospace', color: 'var(--ink-soft)', textTransform: 'uppercase' }}>{t('gameplay.turnLabel')}</div>
          <h2 style={{ margin: 0 }}>{currentPlayer.name.toUpperCase()}</h2>
          {currentPlayer.nameTeam && <span className="pill merah" style={{ margin: '0 auto' }}>{currentPlayer.nameTeam}</span>}
          <button className="btn-fun gold" style={{ marginTop: 8 }} onClick={startAnswering}>{t('gameplay.startAnswering')}</button>
        </div>
      )}

      {phase.kind === 'question' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span className="pill merah">{t('gameplay.turnQuestionLabel', { name: currentPlayer.name, current: phase.question.sequence, total: phase.question.totalQuestion })}</span>
            <span className="mono" style={{ background: 'var(--ink)', color: '#fff', padding: '4px 12px', borderRadius: 999, fontSize: 12 }}>
              ⏱ {String(phase.remainingSeconds).padStart(2, '0')}
            </span>
          </div>
          <div style={{ background: 'linear-gradient(160deg,var(--merah),var(--merah-deep))', color: '#fff', borderRadius: 20, padding: 20, textAlign: 'center', margin: '10px 0' }}>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontSize: 30, fontWeight: 800 }}>{phase.question.question}</div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, flex: 1 }}>
            {(phase.question.optionAnswer ?? []).map((option) => (
              <button
                key={option}
                onClick={() => answer(option)}
                style={{ background: '#fff', border: 'none', borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 20, boxShadow: '0 4px 0 #E5D9C3', cursor: 'pointer', minHeight: 64 }}
              >
                {option}
              </button>
            ))}
          </div>
        </>
      )}

      {(phase.kind === 'submitted' || phase.kind === 'time-up') && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
          <div style={{ fontSize: 44 }}>{phase.kind === 'submitted' && phase.correct ? '🎉' : phase.kind === 'time-up' ? '⏰' : '😅'}</div>
          <h2 style={{ margin: 0 }}>{t('gameplay.doneTitle')}</h2>
          {phase.kind === 'submitted' && (
            <div className={`pill ${phase.correct ? 'hijau' : 'merah'}`} style={{ margin: '6px auto', fontSize: 14 }}>
              {t('gameplay.answerLabel', {
                result: phase.correct ? t('gameplay.answerCorrect') : t('gameplay.answerIncorrect'),
                points: phase.correct ? t('gameplay.points', { points: phase.points }) : '',
              })}
            </div>
          )}
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5, marginTop: 10 }}>{t('gameplay.passDevice')}</p>
          {roster.length > 1 && (
            <div style={{ background: '#fff', borderRadius: 14, padding: 12, marginTop: 6 }}>
              <div style={{ fontSize: 11, color: 'var(--ink-soft)', fontFamily: 'Space Mono, monospace', textTransform: 'uppercase' }}>{t('gameplay.nextLabel')}</div>
              <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 18 }}>{next.name}</div>
            </div>
          )}
          <p style={{ color: 'var(--ink-soft)', fontSize: 12.5, marginTop: 8 }}>{t('gameplay.waitingNextRound')}</p>
        </div>
      )}

      {phase.kind === 'disconnected' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
          <div style={{ fontSize: 44 }}>📡</div>
          <h3 style={{ margin: 0 }}>{t('gameplay.disconnectedTitle')}</h3>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>{t('gameplay.disconnectedBody')}</p>
          <button className="btn-fun biru" onClick={reconcile}>{t('gameplay.retry')}</button>
        </div>
      )}

      {phase.kind === 'finished' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 6 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--ink-soft)' }}>{t('gameplay.finishedTitle')}</div>
          <div style={{ fontSize: 54 }}>🏆</div>
          {phase.result.rankingTeam[0] && (
            <h2 style={{ margin: 0 }}>
              {phase.result.tiedTeam ? t('gameplay.tied') : t('gameplay.teamWon', { team: phase.result.rankingTeam.find((rt) => rt.ranking === 1)?.nameTeam ?? '' })}
            </h2>
          )}
        </div>
      )}
    </div>
  )
}
