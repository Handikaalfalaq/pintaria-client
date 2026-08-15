// Game session history — docs/API_CONTRACT.md §5 (`GET /teacher/game-session`).

import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { gameApi, type GameSessionResponse } from '../../lib/gameApi'
import { useLanguage } from '../../context/LanguageContext'

export function GameSessionHistoryPage() {
  const { t } = useLanguage()
  const [gameSessionList, setGameSessionList] = useState<GameSessionResponse[] | null>(null)

  useEffect(() => {
    gameApi.history().then(setGameSessionList).catch(() => setGameSessionList([]))
  }, [])

  return (
    <div style={{ maxWidth: 720, margin: '40px auto', padding: '0 20px 40px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ margin: 0 }}>{t('sessionHistory.title')}</h2>
        <Link to="/teacher/game-session/new" className="btn-fun merah" style={{ width: 'auto', padding: '10px 18px', textDecoration: 'none' }}>
          {t('sessionHistory.newSession')}
        </Link>
      </div>

      {gameSessionList === null && <p>{t('common.loading')}</p>}
      {gameSessionList?.length === 0 && (
        <div className="center-text" style={{ background: '#fff', borderRadius: 16, padding: 40 }}>
          <div className="empty-icon">🪢</div>
          <p style={{ color: 'var(--ink-soft)' }}>{t('sessionHistory.empty')}</p>
        </div>
      )}
      {gameSessionList?.map((s) => (
        <div key={s.id} style={{ background: '#fff', borderRadius: 14, padding: 16, marginBottom: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontFamily: 'Baloo 2, sans-serif', fontWeight: 700 }}>{s.nameClassGroup} — {new Date(s.createdAt).toLocaleString('id-ID')}</div>
            <div style={{ fontSize: 12, color: 'var(--ink-soft)' }}>{t('sessionHistory.tokenLabel', { token: s.token, countQuestion: s.countQuestion, countGroup: s.countGroup })}</div>
          </div>
          <span className={`pill ${s.status === 'finished' ? 'hijau' : s.status === 'in_progress' ? 'gold' : 'biru'}`}>{s.status}</span>
          {s.status !== 'finished' && (
            <Link to={`/teacher/game-session/${s.id}/host`} className="btn-outline" style={{ width: 'auto', padding: '8px 14px', textDecoration: 'none', marginLeft: 12 }}>
              {t('sessionHistory.openHost')}
            </Link>
          )}
        </div>
      ))}
    </div>
  )
}
