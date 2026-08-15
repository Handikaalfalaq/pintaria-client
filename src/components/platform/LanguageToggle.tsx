// Persistent EN/ID switch, visible on every page — PRD has no dedicated i18n
// spec, this mirrors the pattern used in the webcvjava frontend.

import { useLanguage } from '../../context/LanguageContext'

export function LanguageToggle() {
  const { language, toggleLanguage, t } = useLanguage()
  return (
    <button
      onClick={toggleLanguage}
      className="btn-outline"
      title={t('common.toggleLanguage')}
      style={{
        position: 'fixed', top: 16, right: 16, zIndex: 60,
        width: 'auto', padding: '6px 12px', fontSize: 12, background: '#fff',
      }}
    >
      {language === 'id' ? '🇬🇧 EN' : '🇮🇩 ID'}
    </button>
  )
}
