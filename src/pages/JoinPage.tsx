// Student join flow via token — docs/PRD.md §5.2, §5.6. Generic across
// games (game_session is generic — DATABASE_SCHEMA.md §3): this page only
// handles token+name selection, then hands off to the game-specific
// component (components/games/tug-of-war/StudentGameplay*) — TECH_SPEC §4.
//
// Sharing/Take-turns mode (docs/PRD.md §5.3.1): if the game session was
// created with mode_device='sharing', after the first join this device offers
// "add a friend" (another student picks their name on the same device)
// before starting to play together via StudentGameplaySharing.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ApiError } from '../lib/api'
import { gameApi, type GameSessionPublicInfo, type StudentOption, type JoinResult } from '../lib/gameApi'
import { StudentGameplay } from '../components/games/tug-of-war/StudentGameplay'
import { StudentGameplaySharing, type RosterMember } from '../components/games/tug-of-war/StudentGameplaySharing'
import { useLanguage } from '../context/LanguageContext'

type Step =
  | { kind: 'code' }
  | { kind: 'loading-validation' }
  | { kind: 'wrong-code' }
  | { kind: 'already-ended' }
  | { kind: 'already-started' } // status in_progress — not accepting new participants (PRD §6A.4)
  | { kind: 'pick-name'; gameSession: GameSessionPublicInfo; studentList: StudentOption[]; roster: RosterMember[] }
  | { kind: 'name-taken'; gameSession: GameSessionPublicInfo; studentList: StudentOption[]; roster: RosterMember[] }
  | { kind: 'gather-friends'; gameSession: GameSessionPublicInfo; roster: RosterMember[]; realtimeToken: string }
  | { kind: 'gameplay'; gameSession: GameSessionPublicInfo; studentName: string; join: JoinResult }
  | { kind: 'gameplay-sharing'; gameSession: GameSessionPublicInfo; roster: RosterMember[]; realtimeToken: string }

export function JoinPage() {
  const { t } = useLanguage()
  const [token, setToken] = useState('')
  const [step, setStep] = useState<Step>({ kind: 'code' })

  const submitToken = async () => {
    const trimmed = token.trim().toUpperCase()
    if (!trimmed) return
    setStep({ kind: 'loading-validation' })
    try {
      const gameSession = await gameApi.publicInfo(trimmed)
      if (gameSession.status === 'finished') {
        setStep({ kind: 'already-ended' })
        return
      }
      if (gameSession.status === 'in_progress') {
        setStep({ kind: 'already-started' })
        return
      }
      const studentList = await gameApi.studentList(trimmed)
      setStep({ kind: 'pick-name', gameSession, studentList, roster: [] })
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        setStep({ kind: 'wrong-code' })
      } else {
        setStep({ kind: 'wrong-code' })
      }
    }
  }

  const pickName = async (gameSession: GameSessionPublicInfo, studentList: StudentOption[], roster: RosterMember[], student: StudentOption) => {
    if (student.alreadyJoined) return
    try {
      const join = await gameApi.join(token.trim().toUpperCase(), student.studentId)
      if (gameSession.modeDevice === 'sharing') {
        const newRoster = [...roster, { gameSessionParticipantId: join.gameSessionParticipantId, name: student.name, teamId: join.teamId, nameTeam: join.nameTeam }]
        setStep({ kind: 'gather-friends', gameSession, roster: newRoster, realtimeToken: join.realtimeToken })
      } else {
        setStep({ kind: 'gameplay', gameSession, studentName: student.name, join })
      }
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ALREADY_JOINED') {
        setStep({ kind: 'name-taken', gameSession, studentList, roster })
      }
    }
  }

  const addFriend = async (gameSession: GameSessionPublicInfo, roster: RosterMember[]) => {
    const studentList = await gameApi.studentList(token.trim().toUpperCase())
    setStep({ kind: 'pick-name', gameSession, studentList, roster })
  }

  const startPlayingTogether = (gameSession: GameSessionPublicInfo, roster: RosterMember[], realtimeToken: string) => {
    setStep({ kind: 'gameplay-sharing', gameSession, roster, realtimeToken })
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
      <div className="phone-shell" style={{ background: '#fff', borderRadius: 24, padding: '32px 26px', maxWidth: 340, width: '100%', minHeight: 420, display: 'flex', flexDirection: 'column', boxShadow: '0 20px 50px rgba(0,0,0,0.12)' }}>
        {step.kind === 'code' && (
          <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 14 }}>
            <div style={{ fontSize: 40 }}>🎮</div>
            <h2 style={{ margin: 0 }}>{t('join.title')}</h2>
            <p style={{ color: 'var(--ink-soft)', margin: '0 0 8px', fontSize: 13.5 }}>{t('join.subtitle')}</p>
            <input
              className="token-input"
              placeholder={t('join.codePlaceholder')}
              maxLength={7}
              value={token}
              onChange={(e) => setToken(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submitToken()}
            />
            <button className="btn-fun merah" onClick={submitToken} disabled={!token.trim()}>
              {t('join.joinButton')}
            </button>
          </div>
        )}

        {step.kind === 'loading-validation' && (
          <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
            <div style={{ fontSize: 44 }}>🪢</div>
            <h3 style={{ margin: 0 }}>{t('join.checkingTitle')}</h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: 13 }}>{t('join.checkingBody')}</p>
          </div>
        )}

        {step.kind === 'wrong-code' && (
          <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
            <div style={{ fontSize: 44 }}>🤔</div>
            <h3 style={{ margin: 0 }}>{t('join.wrongCodeTitle')}</h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>{t('join.wrongCodeBody')}</p>
            <button className="btn-fun merah" onClick={() => setStep({ kind: 'code' })}>{t('join.retry')}</button>
          </div>
        )}

        {step.kind === 'already-ended' && (
          <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
            <div style={{ fontSize: 44 }}>🌙</div>
            <h3 style={{ margin: 0 }}>{t('join.endedTitle')}</h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>{t('join.endedBody')}</p>
          </div>
        )}

        {step.kind === 'already-started' && (
          <div className="center-text" style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
            <div style={{ fontSize: 44 }}>🚦</div>
            <h3 style={{ margin: 0 }}>{t('join.startedTitle')}</h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: 13.5 }}>{t('join.startedBody')}</p>
          </div>
        )}

        {(step.kind === 'pick-name' || step.kind === 'name-taken') && (
          <>
            <div style={{ fontSize: 11, fontFamily: 'Space Mono, monospace', color: 'var(--ink-soft)', textTransform: 'uppercase', marginBottom: 8 }}>
              {t('join.step2of2')}
            </div>
            <h3 style={{ margin: '0 0 4px' }}>{t('join.pickNameTitle')}</h3>
            <p style={{ color: 'var(--ink-soft)', fontSize: 13, margin: '0 0 14px' }}>
              {t('join.pickNameSubtitle', { className: step.gameSession.nameClassGroup })}
            </p>
            {step.kind === 'name-taken' && (
              <p className="error-text" style={{ marginTop: -6, marginBottom: 10 }}>
                {t('join.nameTakenBody')}
              </p>
            )}
            <div style={{ flex: 1, overflow: 'auto' }}>
              {step.studentList.map((s) => (
                <div
                  key={s.studentId}
                  className="siswa-card"
                  role="button"
                  tabIndex={0}
                  onClick={() => pickName(step.gameSession, step.studentList, step.roster, s)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12, background: '#fff', borderRadius: 16,
                    padding: '12px 14px', marginBottom: 8, fontFamily: 'Baloo 2, sans-serif', fontWeight: 700,
                    fontSize: 15, border: '2px solid #F0E6D2', cursor: s.alreadyJoined ? 'not-allowed' : 'pointer',
                    opacity: s.alreadyJoined ? 0.4 : 1,
                  }}
                >
                  {s.name}
                  {s.alreadyJoined && <span className="pill merah" style={{ marginLeft: 'auto' }}>{t('join.alreadyTaken')}</span>}
                </div>
              ))}
            </div>
          </>
        )}

        {step.kind === 'gather-friends' && (
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 12 }}>
            <div className="center-text">
              <div style={{ fontSize: 36 }}>✅</div>
              <h3 style={{ margin: '4px 0' }}>{t('join.sharedDeviceTitle')}</h3>
            </div>
            <div style={{ background: '#fff', borderRadius: 14, padding: 12 }}>
              {step.roster.map((r) => (
                <div key={r.gameSessionParticipantId} style={{ padding: '4px 0', fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 14 }}>
                  {r.name} {r.nameTeam && <span style={{ color: 'var(--ink-soft)', fontWeight: 400, fontSize: 12 }}>({r.nameTeam})</span>}
                </div>
              ))}
            </div>
            <button className="btn-outline" onClick={() => addFriend(step.gameSession, step.roster)}>{t('join.addFriend')}</button>
            <button className="btn-fun merah" onClick={() => startPlayingTogether(step.gameSession, step.roster, step.realtimeToken)}>{t('join.startPlayingTogether')}</button>
          </div>
        )}

        {step.kind === 'gameplay' && (
          <StudentGameplay
            token={token.trim().toUpperCase()}
            gameSessionId={step.gameSession.gameSessionId}
            gameSessionParticipantId={step.join.gameSessionParticipantId}
            studentName={step.studentName}
            initialTeamId={step.join.teamId}
            initialNameTeam={step.join.nameTeam}
            realtimeToken={step.join.realtimeToken}
          />
        )}

        {step.kind === 'gameplay-sharing' && (
          <StudentGameplaySharing
            token={token.trim().toUpperCase()}
            gameSessionId={step.gameSession.gameSessionId}
            roster={step.roster}
            realtimeToken={step.realtimeToken}
          />
        )}

        <p className="center-text" style={{ marginTop: 14, fontSize: 12 }}>
          <Link to="/" style={{ color: 'var(--ink-soft)' }}>{t('common.back')}</Link>
        </p>
      </div>
    </div>
  )
}
