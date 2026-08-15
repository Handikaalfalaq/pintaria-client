// History & Leaderboard — docs/API_CONTRACT.md §5, docs/PRD.md §11
// ("Stored history: individual score, team score, individual/team win count").

import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { gameApi, type LeaderboardIndividualEntry, type LeaderboardTeamEntry } from '../../lib/gameApi'
import { useLanguage } from '../../context/LanguageContext'

type ClassGroup = { id: string; nameClassGroup: string }

export function LeaderboardPage() {
  const { t } = useLanguage()
  const [searchParams, setSearchParams] = useSearchParams()
  const [classGroupList, setClassGroupList] = useState<ClassGroup[]>([])
  const classGroupId = searchParams.get('classGroupId') ?? ''
  const filter = (searchParams.get('filter') as 'individual' | 'team') ?? 'individual'
  const [individual, setIndividual] = useState<LeaderboardIndividualEntry[] | null>(null)
  const [team, setTeam] = useState<LeaderboardTeamEntry[] | null>(null)

  useEffect(() => {
    api.get<ClassGroup[]>('/school/class-group').then(setClassGroupList).catch(() => {})
  }, [])

  useEffect(() => {
    if (!classGroupId) return
    setIndividual(null)
    setTeam(null)
    if (filter === 'team') {
      gameApi.leaderboardTeam(classGroupId).then(setTeam).catch(() => setTeam([]))
    } else {
      gameApi.leaderboardIndividual(classGroupId).then(setIndividual).catch(() => setIndividual([]))
    }
  }, [classGroupId, filter])

  const setFilter = (f: 'individual' | 'team') => {
    const next = new URLSearchParams(searchParams)
    next.set('filter', f)
    setSearchParams(next)
  }

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', padding: '0 20px 40px' }}>
      <h2>{t('leaderboardPage.title')}</h2>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <select className="text-input" style={{ maxWidth: 220 }} value={classGroupId}
          onChange={(e) => {
            const next = new URLSearchParams(searchParams)
            next.set('classGroupId', e.target.value)
            setSearchParams(next)
          }}>
          <option value="">{t('leaderboardPage.pickClassGroup')}</option>
          {classGroupList.map((k) => <option key={k.id} value={k.id}>{k.nameClassGroup}</option>)}
        </select>
        <button className={filter === 'individual' ? 'btn-fun merah' : 'btn-outline'} style={{ width: 'auto', padding: '10px 16px' }} onClick={() => setFilter('individual')}>{t('leaderboardPage.individual')}</button>
        <button className={filter === 'team' ? 'btn-fun merah' : 'btn-outline'} style={{ width: 'auto', padding: '10px 16px' }} onClick={() => setFilter('team')}>{t('leaderboardPage.team')}</button>
      </div>

      {!classGroupId && <p style={{ color: 'var(--ink-soft)' }}>{t('leaderboardPage.pickClassGroupFirst')}</p>}

      {classGroupId && filter === 'individual' && (
        <>
          {individual === null && <p>{t('common.loading')}</p>}
          {individual?.length === 0 && (
            <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
              <div className="empty-icon">🏆</div>
              <p style={{ color: 'var(--ink-soft)' }}>{t('leaderboardPage.empty')}</p>
            </div>
          )}
          {individual?.map((r, i) => (
            <div key={r.studentId} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 800, fontSize: 16, width: 28 }}>
                  {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i + 1}`}
                </span>
                <div>
                  <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{r.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{t('leaderboardPage.sessionsJoined', { count: r.countGameSessionsJoined, won: r.countWon })}</div>
                </div>
              </div>
              <div className="pill gold">{t('leaderboardPage.points', { points: r.totalScore })}</div>
            </div>
          ))}
        </>
      )}

      {classGroupId && filter === 'team' && (
        <>
          {team === null && <p>{t('common.loading')}</p>}
          {team?.length === 0 && (
            <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
              <div className="empty-icon">🪢</div>
              <p style={{ color: 'var(--ink-soft)' }}>{t('leaderboardPage.empty')}</p>
            </div>
          )}
          {team?.map((r) => (
            <div key={`${r.gameSessionId}-${r.nameTeam}`} style={{ background: '#fff', borderRadius: 14, padding: 14, marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{r.nameTeam} {r.won && '👑'}</div>
                <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{new Date(r.date).toLocaleDateString('id-ID')}</div>
              </div>
              <div className="pill biru">{t('leaderboardPage.points', { points: r.totalScore })}</div>
            </div>
          ))}
        </>
      )}

      <p style={{ marginTop: 20 }}>
        <Link to="/teacher/game-session" style={{ color: 'var(--ink-soft)', fontSize: 13 }}>{t('leaderboardPage.backToHistory')}</Link>
      </p>
    </div>
  )
}
