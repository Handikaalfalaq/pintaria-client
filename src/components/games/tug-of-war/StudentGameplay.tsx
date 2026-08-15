// Gameplay on the student's phone side — docs/PRD.md §5.6 (required state
// list), §6A.1 (one question for everyone), §6A.6 (score is authoritative
// from the server), §11.1 (explanation after a round). Isolated from
// platform state (TECH_SPEC §4) — only receives props from JoinPage.

import { useEffect, useRef, useState } from 'react'
import { gameApi, type QuestionActiveResponse, type ResultResponse } from '../../../lib/gameApi'
import { subscribeGameSessionRealtime } from '../../../lib/realtime'
import { useLanguage } from '../../../context/LanguageContext'

type Props = {
  token: string
  gameSessionId: string
  gameSessionParticipantId: string
  studentName: string
  initialTeamId: string | null
  initialNameTeam: string | null
  realtimeToken: string
}

type Phase =
  | { kind: 'waiting' }
  | { kind: 'paused' }
  | { kind: 'question'; question: QuestionActiveResponse; remainingSeconds: number }
  | { kind: 'submitted'; correct: boolean; points: number }
  | { kind: 'time-up' }
  | { kind: 'explanation'; correctAnswer: string }
  | { kind: 'disconnected' }
  | { kind: 'finished'; result: ResultResponse }

const TEAM_COLOR: Record<string, string> = {
  Merah: 'merah', Biru: 'biru', Hijau: 'hijau', Kuning: 'gold', Ungu: 'biru', Oranye: 'amber',
}

export function StudentGameplay({ token, gameSessionId, gameSessionParticipantId, studentName, initialTeamId, initialNameTeam, realtimeToken }: Props) {
  const { t } = useLanguage()
  const [teamId, setTeamId] = useState(initialTeamId)
  const [teamNames, setTeamNames] = useState<Record<string, string>>(
    initialTeamId && initialNameTeam ? { [initialTeamId]: initialNameTeam } : {},
  )
  const [phase, setPhase] = useState<Phase>({ kind: 'waiting' })
  const [currentScore, setCurrentScore] = useState(0)
  const lastSequenceRef = useRef<number | null>(null)
  const alreadyAnsweredRef = useRef<Set<number>>(new Set())

  const nameTeam = teamId ? (teamNames[teamId] ?? null) : null
  const wasDisconnectedRef = useRef(false)

  useEffect(() => {
    const unsubscribe = subscribeGameSessionRealtime(gameSessionId, realtimeToken, {
      trackSelf: { gameSessionParticipantId, name: studentName },
      onChange: (table, payload) => {
        const row = payload.new as Record<string, unknown>
        if (table === 'game_session') {
          handleGameSessionChange(row)
        } else if (table === 'game_session_participant' && row.id === gameSessionParticipantId) {
          if (typeof row.team_id === 'string') setTeamId(row.team_id)
          if (typeof row.score_individual === 'number') setCurrentScore(row.score_individual)
        } else if (table === 'game_session_team' && typeof row.id === 'string' && typeof row.name_team === 'string') {
          setTeamNames((prev) => ({ ...prev, [row.id as string]: row.name_team as string }))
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

  // Backup polling (outside of realtime) — realtime is an accelerator, not
  // the only sync path, so gameplay keeps working even if the realtime
  // connection is slow/fails to connect (docs/PRD.md §5.5).
  const phaseRef = useRef(phase)
  useEffect(() => {
    phaseRef.current = phase
  }, [phase])
  useEffect(() => {
    const interval = setInterval(() => {
      if (phaseRef.current.kind !== 'finished') reconcile()
    }, 5000)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // docs/PRD.md §5.5 — a reconnecting student resumes from the last state,
  // not from the beginning. If the current phase already reflects the active
  // round (question/submitted/time-up/paused), DON'T overwrite it —
  // loadActiveQuestion() would wrongly assume already-answered = correct:false
  // and wipe out the "CORRECT! +10 points" feedback being shown. Only
  // re-fetch when our state is truly stale (waiting/disconnected).
  async function reconcile() {
    try {
      const info = await gameApi.publicInfo(token)
      if (info.status === 'finished') {
        if (phaseRef.current.kind !== 'finished') {
          const result = await gameApi.publicResult(gameSessionId)
          setPhase({ kind: 'finished', result })
        }
      } else if (info.status === 'in_progress') {
        if (phaseRef.current.kind === 'waiting' || phaseRef.current.kind === 'disconnected') {
          loadActiveQuestion()
        }
      } else {
        setPhase({ kind: 'waiting' })
      }
    } catch {
      setPhase({ kind: 'disconnected' })
    }
  }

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
    if (status === 'in_progress' && questionActiveSequence != null) {
      if (questionActiveSequence !== lastSequenceRef.current) {
        lastSequenceRef.current = questionActiveSequence
        loadActiveQuestion()
      }
    }
  }

  async function loadActiveQuestion() {
    try {
      const question = await gameApi.questionActive(token)
      const endsAt = new Date(question.questionStartAt).getTime() + question.durationSeconds * 1000
      const remaining = Math.max(0, Math.round((endsAt - Date.now()) / 1000))
      if (alreadyAnsweredRef.current.has(question.sequence)) {
        setPhase({ kind: 'submitted', correct: false, points: 0 })
      } else if (remaining <= 0) {
        setPhase({ kind: 'time-up' })
      } else {
        setPhase({ kind: 'question', question, remainingSeconds: remaining })
      }
    } catch {
      setPhase({ kind: 'disconnected' })
    }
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
    alreadyAnsweredRef.current.add(phase.question.sequence)
    try {
      const result = await gameApi.answer(token, gameSessionParticipantId, choice)
      setCurrentScore(result.currentScoreIndividual)
      setPhase({ kind: 'submitted', correct: result.correct, points: result.pointsEarned })
    } catch {
      setPhase({ kind: 'time-up' })
    }
  }

  const color = nameTeam ? TEAM_COLOR[nameTeam.replace('Tim ', '')] ?? 'merah' : 'merah'

  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
      {nameTeam && (
        <div className={`pill ${color}`} style={{ margin: '0 auto 10px' }}>
          {nameTeam}
        </div>
      )}

      {phase.kind === 'waiting' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
          <h3 style={{ margin: 0 }}>{t('gameplay.greeting', { name: studentName })}</h3>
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

      {phase.kind === 'question' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span className={`pill ${color}`}>{t('gameplay.questionLabel', { current: phase.question.sequence, total: phase.question.totalQuestion })}</span>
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

      {phase.kind === 'submitted' && phase.correct && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
          <div style={{ fontSize: 56 }}>🎉</div>
          <h1 style={{ margin: 0, color: 'var(--hijau-deep)' }}>{t('gameplay.correctTitle')}</h1>
          <div className="pill hijau" style={{ margin: '0 auto', fontSize: 16, padding: '8px 20px' }}>{t('gameplay.points', { points: phase.points })}</div>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13, marginTop: 8 }}>{t('gameplay.currentScore', { score: currentScore })}</p>
        </div>
      )}

      {phase.kind === 'submitted' && !phase.correct && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 8 }}>
          <div style={{ fontSize: 48 }}>😅</div>
          <h2 style={{ margin: 0, color: 'var(--amber-deep)' }}>{t('gameplay.incorrectTitle')}</h2>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>{t('gameplay.incorrectBody')}</p>
        </div>
      )}

      {phase.kind === 'time-up' && (
        <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
          <div style={{ fontSize: 44 }}>⏰</div>
          <h2 style={{ margin: 0, color: 'var(--biru-deep)' }}>{t('gameplay.timeUpTitle')}</h2>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>{t('gameplay.timeUpBody')}</p>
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
          {(() => {
            const myPosition = phase.result.rankingIndividual.findIndex((r) => r.name === studentName) + 1
            const medal = myPosition === 1 ? '🥇' : myPosition === 2 ? '🥈' : myPosition === 3 ? '🥉' : ''
            return myPosition > 0 ? (
              <div style={{ fontSize: 13, color: 'var(--ink-soft)' }}>
                {t('gameplay.myPosition', { position: myPosition, medal })}
              </div>
            ) : null
          })()}
        </div>
      )}
    </div>
  )
}
