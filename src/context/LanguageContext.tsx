import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { translations } from '../i18n/translations'

export type Language = 'id' | 'en'

const LanguageContext = createContext<LanguageContextValue | null>(null)
const STORAGE_KEY = 'pintaria-language'

type LanguageContextValue = {
  language: Language
  setLanguage: (lang: Language) => void
  toggleLanguage: () => void
  t: (key: string, vars?: Record<string, string | number>) => string
}

function resolve(dict: unknown, key: string): string | undefined {
  return key.split('.').reduce<unknown>((acc, part) => {
    if (acc && typeof acc === 'object') return (acc as Record<string, unknown>)[part]
    return undefined
  }, dict) as string | undefined
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    if (typeof window === 'undefined') return 'id'
    return localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'id'
  })

  useEffect(() => {
    document.documentElement.setAttribute('lang', language)
    localStorage.setItem(STORAGE_KEY, language)
  }, [language])

  const toggleLanguage = () => setLanguage((l) => (l === 'id' ? 'en' : 'id'))

  const t = useMemo(() => {
    return (key: string, vars?: Record<string, string | number>) => {
      const value = resolve(translations[language], key)
      // Falls back to Indonesian (the app's original copy) instead of showing a raw key.
      let text = value !== undefined ? value : resolve(translations.id, key)
      if (text === undefined) return key
      if (vars) {
        Object.entries(vars).forEach(([k, v]) => {
          text = (text as string).replaceAll(`{${k}}`, String(v))
        })
      }
      return text
    }
  }, [language])

  const value = useMemo(() => ({ language, setLanguage, toggleLanguage, t }), [language, t])

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const ctx = useContext(LanguageContext)
  if (!ctx) throw new Error('useLanguage must be used within LanguageProvider')
  return ctx
}
