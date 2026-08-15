// Host screen (classroom projector/TV) — docs/PRD.md §6A.1, §6A.3, §11,
// docs/pintaria-game-experience.html (reference visual prototype).

import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { gameApi, type GameSessionDetailResponse, type QuestionActiveResponse, type ResultResponse } from '../../lib/gameApi'
import { subscribeGameSessionRealtime, type PresenceInfo } from '../../lib/realtime'
import { useLanguage } from '../../context/LanguageContext'

const COLOR_HEX: Record<string, string> = {
  Merah: 'var(--merah-deep)', Biru: 'var(--biru-deep)', Hijau: 'var(--hijau-deep)',
  Kuning: 'var(--gold-deep)', Ungu: 'var(--ungu-deep)', Oranye: 'var(--amber-deep)',
}

function teamColor(name: string) {
  return COLOR_HEX[name.replace('Tim ', '')] ?? 'var(--merah-deep)'
}

type Phase = 'lobby' | 'countdown' | 'gameplay' | 'explanation' | 'finished'

export function HostGameSessionPage() {
  const { t } = useLanguage()
  const { id } = useParams<{ id: string }>()
  const gameSessionId = id!
  const [detail, setDetail] = useState<GameSessionDetailResponse | null>(null)
  const [phase, setPhase] = useState<Phase>('lobby')
  const [question, setQuestion] = useState<QuestionActiveResponse | null>(null)
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const [explanationText, setExplanationText] = useState<{ question: string; correctAnswer: string } | null>(null)
  const [result, setResult] = useState<ResultResponse | null>(null)
  const lastSequenceRef = useRef<number | null>(null)
  const advancingRef = useRef(false)
  const finishedRef = useRef(false)
  const [toasts, setToasts] = useState<{ id: string; text: string; warning: boolean }[]>([])

  function pushToast(text: string, warning = false) {
    const id = crypto.randomUUID()
    setToasts((prev) => [...prev, { id, text, warning }])
    setTimeout(() => setToasts((prev) => prev.filter((t2) => t2.id !== id)), 4000)
  }

  const loadDetail = async () => {
    const d = await gameApi.detail(gameSessionId)
    setDetail(d)
    return d
  }

  // Realtime (Supabase Postgres Changes) is a *complement* for auto-sync —
  // every teacher action still proactively refreshes+handles status itself
  // here, so the UI doesn't stall if realtime is slow/disconnects (docs/PRD.md §5.5).
  const refresh = async () => {
    const d = await loadDetail()
    handleStatus(d)
    return d
  }

  // docs/PRD.md §6B.2 — recovery if the host reloads mid-session: fetch the
  // current state then immediately determine the right phase (not restart from lobby).
  useEffect(() => {
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameSessionId])

  useEffect(() => {
    if (!detail?.gameSession.realtimeToken) return
    // docs/PRD.md §5.5 — distinguish "joining" (first time) vs "returning" (reconnect).
    const everSeen = new Set<string>()
    const unsubscribe = subscribeGameSessionRealtime(gameSessionId, detail.gameSession.realtimeToken, {
      onChange: (table) => {
        if (table === 'game_session_participant' || table === 'game_session_team' || table === 'game_session') {
          loadDetail().then((d) => handleStatus(d))
        }
      },
      onPresenceJoin: (p: PresenceInfo) => {
        if (everSeen.has(p.gameSessionParticipantId)) {
          pushToast(t('host.participantReturned', { name: p.name }))
        } else {
          everSeen.add(p.gameSessionParticipantId)
          pushToast(t('host.participantJoined', { name: p.name }))
        }
      },
      onPresenceLeave: (p: PresenceInfo) => pushToast(t('host.participantDisconnected', { name: p.name }), true),
    })
    return unsubscribe
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail?.gameSession.realtimeToken])

  function handleStatus(d: GameSessionDetailResponse) {
    if (d.gameSession.status === 'finished') {
      if (!finishedRef.current) {
        finishedRef.current = true
        gameApi.publicResult(gameSessionId).then((r) => {
          setResult(r)
          setPhase('finished')
        })
      }
      return
    }
    if (d.gameSession.status === 'in_progress' && d.gameSession.questionActiveSequence != null) {
      if (d.gameSession.questionActiveSequence !== lastSequenceRef.current) {
        lastSequenceRef.current = d.gameSession.questionActiveSequence
        advancingRef.current = false
        setPhase('gameplay')
        loadQuestion(d.gameSession.token)
      }
    }
  }

  async function loadQuestion(token: string) {
    const questionData = await gameApi.questionActive(token)
    applyQuestion(questionData)
  }

  function applyQuestion(q: QuestionActiveResponse) {
    setQuestion(q)
    const endsAt = new Date(q.questionStartAt).getTime() + q.durationSeconds * 1000
    setRemainingSeconds(Math.max(0, Math.round((endsAt - Date.now()) / 1000)))
  }

  useEffect(() => {
    if (phase !== 'gameplay' || !question) return
    if (remainingSeconds <= 0) {
      closeRound()
      return
    }
    const timer = setTimeout(() => setRemainingSeconds((s) => s - 1), 1000)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, question, remainingSeconds])

  async function closeRound() {
    if (advancingRef.current || !question || !detail) return
    advancingRef.current = true
    const e = await gameApi.explanation(detail.gameSession.token, question.sequence).catch(() => null)
    setExplanationText(e)
    setPhase('explanation')
    setTimeout(async () => {
      await gameApi.roundNext(gameSessionId)
      await refresh()
    }, 5000)
  }

  const [startError, setStartError] = useState<string | null>(null)

  const start = async () => {
    // docs/PRD.md §6A.4 — manual mode: non-blocking warning if the difference is > 1, but
    // every participant must still be assigned to a team (backend rejects it if not).
    if (detail && detail.gameSession.distributionMethod === 'manual') {
      const memberCounts = detail.teams.map((t2) => t2.members.length)
      const diff = Math.max(...memberCounts) - Math.min(...memberCounts)
      if (diff > 1) {
        const proceed = window.confirm(t('host.confirmStartDiff', { counts: memberCounts.join(' vs ') }))
        if (!proceed) return
      }
    }
    setStartError(null)
    try {
      await gameApi.startRound(gameSessionId)
      setPhase('countdown')
      setTimeout(() => refresh(), 1500)
    } catch {
      setStartError(t('host.startError'))
    }
  }

  const assignTeam = async (participantId: string, teamId: string) => {
    await gameApi.assignTeam(gameSessionId, participantId, teamId)
    loadDetail()
  }

  if (!detail) {
    return <div className="center-text" style={{ marginTop: 80 }}>{t('host.loadingSession')}</div>
  }

  return (
    <div style={{ minHeight: '100vh', padding: 24 }}>
      <div style={{ position: 'fixed', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 50, display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
        {toasts.map((toast) => (
          <div key={toast.id} style={{ background: toast.warning ? 'var(--merah-deep)' : 'var(--ink)', color: '#fff', padding: '10px 18px', borderRadius: 999, fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 13, whiteSpace: 'nowrap' }}>
            {toast.text}
          </div>
        ))}
      </div>
      <div style={{ maxWidth: 900, margin: '0 auto', background: 'linear-gradient(160deg,#FFF3DC,#FFE3EE)', borderRadius: 20, padding: 32, minHeight: 500 }}>
        {phase === 'lobby' && <Lobby detail={detail} onStart={start} onAssignTeam={assignTeam} error={startError} />}
        {phase === 'countdown' && (
          <div className="center-text" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: 400 }}>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 120, color: 'var(--merah)' }}>3</div>
          </div>
        )}
        {phase === 'gameplay' && question && <Gameplay detail={detail} question={question} remainingSeconds={remainingSeconds} gameSessionId={gameSessionId} onRefresh={refresh} />}
        {phase === 'explanation' && explanationText && (
          <div className="center-text">
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 20, marginBottom: 14 }}>{t('host.explanationTitle')}</div>
            <div style={{ background: '#fff', borderRadius: 18, padding: 20, maxWidth: 460, margin: '0 auto', textAlign: 'left' }}>
              <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 20, marginBottom: 8 }}>{explanationText.question}</div>
              <div style={{ fontSize: 14, color: 'var(--hijau-deep)', fontWeight: 700 }}>{t('host.answerLabel', { answer: explanationText.correctAnswer })}</div>
            </div>
            <div style={{ marginTop: 16, fontSize: 13, color: 'var(--ink-soft)' }}>{t('host.nextQuestionSoon')}</div>
          </div>
        )}
        {phase === 'finished' && result && <Result result={result} />}
      </div>
    </div>
  )
}

function Lobby({ detail, onStart, onAssignTeam, error }: {
  detail: GameSessionDetailResponse
  onStart: () => void
  onAssignTeam: (participantId: string, teamId: string) => void
  error: string | null
}) {
  const { t } = useLanguage()
  const totalParticipants = detail.teams.reduce((n, t2) => n + t2.members.length, 0) + detail.participantsWithoutTeam.length
  const manual = detail.gameSession.distributionMethod === 'manual'
  const incomplete = manual && detail.participantsWithoutTeam.length > 0

  return (
    <div>
      <div className="center-text">
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 15, color: 'var(--merah-deep)' }}>{t('host.appName')}</div>
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 22, margin: '4px 0 18px' }}>{t('host.gameName')}</div>
        <div style={{ fontSize: 12, fontFamily: 'Space Mono, monospace', color: 'var(--ink-soft)', textTransform: 'uppercase' }}>{t('host.joinCode')}</div>
        <div style={{ fontFamily: 'Space Mono, monospace', fontWeight: 700, fontSize: 52, letterSpacing: '.15em', margin: '4px 0 20px' }}>{detail.gameSession.token}</div>
      </div>

      {manual && detail.participantsWithoutTeam.length > 0 && (
        <div style={{ background: '#fff', borderRadius: 18, padding: 14, marginBottom: 16 }}>
          <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 13, marginBottom: 8 }}>
            {t('host.unassignedTitle', { count: detail.participantsWithoutTeam.length })}
          </div>
          {detail.participantsWithoutTeam.map((p) => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 4px', fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 14 }}>
              {p.name}
              <div style={{ display: 'flex', gap: 6 }}>
                {detail.teams.map((t2) => (
                  <button key={t2.id} className="btn-outline" style={{ width: 'auto', padding: '4px 10px', fontSize: 12, color: teamColor(t2.nameTeam) }}
                    onClick={() => onAssignTeam(p.id, t2.id)}>
                    {t2.nameTeam}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(detail.teams.length, 3)}, 1fr)`, gap: 16 }}>
        {detail.teams.map((t2) => (
          <div key={t2.id} style={{ background: '#fff', borderRadius: 18, padding: 14 }}>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 13, color: teamColor(t2.nameTeam), marginBottom: 8 }}>
              {t2.nameTeam} <span style={{ fontWeight: 400, color: 'var(--ink-soft)' }}>({t2.members.length})</span>
            </div>
            {t2.members.map((a) => (
              <div key={a.id} style={{ padding: '6px 4px', fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 14 }}>
                {a.name} <span style={{ color: 'var(--hijau-deep)' }}>●</span>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="center-text" style={{ marginTop: 20 }}>
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, color: 'var(--hijau-deep)', marginBottom: 12 }}>
          {t('host.connectedCount', { count: totalParticipants })}
        </div>
        {error && <p className="error-text" style={{ marginBottom: 10 }}>{error}</p>}
        <button className="btn-fun merah" style={{ maxWidth: 260, margin: '0 auto' }} onClick={onStart} disabled={totalParticipants === 0 || incomplete}>
          {t('host.start')}
        </button>
        {incomplete && (
          <p style={{ fontSize: 12, color: 'var(--ink-soft)', marginTop: 8 }}>{t('host.incompleteWarning')}</p>
        )}
      </div>
    </div>
  )
}

function Gameplay({ detail, question, remainingSeconds, gameSessionId, onRefresh }: {
  detail: GameSessionDetailResponse
  question: QuestionActiveResponse
  remainingSeconds: number
  gameSessionId: string
  onRefresh: () => void
}) {
  const { t } = useLanguage()
  const teams = detail.teams
  const totalScore = teams.reduce((n, t2) => n + t2.totalScore, 0)
  const position = totalScore === 0 ? 50 : (teams[0]?.totalScore ?? 0) * 100 / totalScore

  const pause = async () => { await gameApi.pause(gameSessionId); onRefresh() }
  const resume = async () => { await gameApi.resume(gameSessionId); onRefresh() }

  return (
    <div>
      <div className="center-text" style={{ marginBottom: 6 }}>
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 13, letterSpacing: '.05em', color: 'var(--ink-soft)' }}>{t('host.gameName')}</div>
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 28, marginBottom: 4, flexWrap: 'wrap' }}>
        {teams.map((t2) => (
          <div key={t2.id} style={{ textAlign: 'center' }}>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 16, color: teamColor(t2.nameTeam) }}>{t2.nameTeam}</div>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 48, lineHeight: 1, color: teamColor(t2.nameTeam) }}>{t2.totalScore}</div>
          </div>
        ))}
      </div>
      {teams.length === 2 ? (
        <div style={{ height: 26, borderRadius: 999, position: 'relative', background: 'repeating-linear-gradient(135deg,#F0D8A8 0 8px,#E0BE80 8px 16px)', margin: '20px 0' }}>
          <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, borderRadius: 999, width: `${position}%`, background: 'repeating-linear-gradient(135deg,var(--merah) 0 8px,var(--merah-deep) 8px 16px)' }} />
          <div style={{ position: 'absolute', top: '50%', left: `${position}%`, width: 34, height: 34, borderRadius: '50%', background: '#fff', border: '3px solid var(--ink)', transform: 'translate(-50%,-50%)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>🪢</div>
        </div>
      ) : (
        // docs/PRD.md §6A.3 — >2 teams: progress bar per team relative to the highest score.
        <div style={{ margin: '20px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {teams.map((t2) => {
            const maxScore = Math.max(...teams.map((x) => x.totalScore), 1)
            const pct = (t2.totalScore / maxScore) * 100
            return (
              <div key={t2.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 90, fontSize: 12, fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, color: teamColor(t2.nameTeam) }}>{t2.nameTeam}</span>
                <div style={{ flex: 1, height: 16, borderRadius: 999, background: '#F0E6D2', position: 'relative' }}>
                  <div style={{ position: 'absolute', top: 0, left: 0, bottom: 0, borderRadius: 999, width: `${pct}%`, background: teamColor(t2.nameTeam) }} />
                </div>
              </div>
            )
          })}
        </div>
      )}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '14px 0 10px' }}>
        <span className="pill merah">{t('gameplay.questionLabel', { current: question.sequence, total: question.totalQuestion })}</span>
        <span className="mono" style={{ background: 'var(--ink)', color: '#fff', padding: '5px 14px', borderRadius: 999, fontSize: 13 }}>⏱ {String(remainingSeconds).padStart(2, '0')}</span>
      </div>
      <div style={{ background: 'linear-gradient(160deg,var(--ink),#0E1420)', borderRadius: 18, padding: 20, color: '#fff', textAlign: 'center', marginBottom: 8 }}>
        <div style={{ fontSize: 11, opacity: 0.7, fontFamily: 'Space Mono, monospace', textTransform: 'uppercase' }}>Soal untuk semua — siapa cepat &amp; tepat, bantu timnya!</div>
        <div style={{ fontFamily: 'Baloo 2, sans-serif', fontSize: 32, fontWeight: 800, marginTop: 4 }}>{question.question}</div>
      </div>
      <div className="center-text" style={{ marginTop: 12 }}>
        {detail.gameSession.isPaused ? (
          <button className="btn-outline" style={{ maxWidth: 200, margin: '0 auto' }} onClick={resume}>{t('host.resume')}</button>
        ) : (
          <button className="btn-outline" style={{ maxWidth: 200, margin: '0 auto' }} onClick={pause}>{t('host.pause')}</button>
        )}
      </div>
    </div>
  )
}

function Result({ result }: { result: ResultResponse }) {
  const { t } = useLanguage()
  const winner = result.rankingTeam.find((t2) => t2.ranking === 1)
  return (
    <div className="center-text">
      <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 16, color: 'var(--ink-soft)' }}>{t('host.finishedTitle')}</div>
      <div style={{ fontSize: 64, margin: '6px 0' }}>🏆</div>
      <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 28, color: 'var(--merah-deep)' }}>
        {result.tiedTeam ? t('host.tied') : t('host.teamWon', { team: winner?.nameTeam ?? '' })}
      </div>
      {!result.tiedTeam && <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 18, margin: '6px 0 18px' }}>{t('host.pointsLabel', { points: winner?.totalScore ?? 0 })}</div>}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 18, marginBottom: 10 }}>
        {result.rankingIndividual.slice(0, 3).map((r, i) => (
          <div key={r.studentId}>
            {i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 13 }}>{r.name}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
