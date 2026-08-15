// Loading state khusus cold-start Render free tier — docs/PRD.md §4:
// "FE menampilkan loading state khusus jika request pertama lambat (>3
// detik)". Dipasang sekali secara global di App.tsx.

import { useEffect, useRef, useState } from 'react'
import { SLOW_REQUEST_EVENT, REQUEST_SETTLED_EVENT } from '../../lib/api'
import { useLanguage } from '../../context/LanguageContext'

export function ColdStartBanner() {
  const { t } = useLanguage()
  const [visible, setVisible] = useState(false)
  const countRef = useRef(0)

  useEffect(() => {
    const onSlow = () => {
      countRef.current += 1
      setVisible(true)
    }
    const onSettled = () => {
      countRef.current = Math.max(0, countRef.current - 1)
      if (countRef.current === 0) setVisible(false)
    }
    window.addEventListener(SLOW_REQUEST_EVENT, onSlow)
    window.addEventListener(REQUEST_SETTLED_EVENT, onSettled)
    return () => {
      window.removeEventListener(SLOW_REQUEST_EVENT, onSlow)
      window.removeEventListener(REQUEST_SETTLED_EVENT, onSettled)
    }
  }, [])

  if (!visible) return null

  return (
    <div style={{
      position: 'fixed', bottom: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 100,
      background: 'var(--ink)', color: '#fff', padding: '12px 20px', borderRadius: 999,
      fontFamily: 'Baloo 2, sans-serif', fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 10,
      boxShadow: '0 10px 30px rgba(0,0,0,0.25)',
    }}>
      <span style={{ fontSize: 18, animation: 'pintaria-spin 1.2s linear infinite' }}>🪢</span>
      {t('coldStart.message')}
      <style>{`@keyframes pintaria-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}
