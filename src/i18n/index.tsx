import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { COUNTRIES, getCountry } from '../domain/regions'
import type { Position } from '../domain/types'
import { ca } from './ca'
import { de } from './de'
import { en } from './en'
import { es, type Messages } from './es'

export type Lang = 'es' | 'en' | 'de' | 'ca'

export const LANGS: Array<{ id: Lang; name: string; locale: string }> = [
  { id: 'es', name: 'Español', locale: 'es-ES' },
  { id: 'en', name: 'English', locale: 'en-GB' },
  { id: 'de', name: 'Deutsch', locale: 'de-DE' },
  { id: 'ca', name: 'Català', locale: 'ca-ES' },
]

export const MESSAGES: Record<Lang, Messages> = { es, en, de, ca }

const STORAGE_KEY = 'lang'
const isLang = (value: unknown): value is Lang => LANGS.some((lang) => lang.id === value)

/** Spanish unless the visitor picked another language in this browser. */
function initialLang(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return isLang(stored) ? stored : 'es'
  } catch {
    return 'es'
  }
}

export interface I18n {
  lang: Lang
  locale: string
  t: Messages
  setLang: (lang: Lang) => void
  /** Country name in the current language, from the browser's own translations. */
  countryName: (nationality: string | null) => string | null
  /** Countries sorted by their name in the current language. */
  countries: Array<{ value: string; label: string }>
  positionLabel: (position: Position | null) => string
  /** Translates the known error messages sent by the database. */
  errorMessage: (error: unknown) => string
}

const I18nContext = createContext<I18n | null>(null)

// The database functions raise these Spanish messages; anything else is shown as is.
const SERVER_ERRORS: Record<string, keyof Messages['errors']> = {
  'Enlace no válido': 'invalidLink',
  'Este enlace ya se usó para votar': 'alreadyVoted',
  'La votación ya está cerrada': 'roundClosed',
  'Supabase no está configurado.': 'noSupabase',
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang)

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const value = useMemo<I18n>(() => {
    const t = MESSAGES[lang]
    const locale = LANGS.find((item) => item.id === lang)!.locale
    let names: Intl.DisplayNames | null = null
    try {
      names = new Intl.DisplayNames([locale], { type: 'region' })
    } catch {
      names = null
    }
    const nameOf = (code: string, fallback: string) => names?.of(code.toUpperCase()) ?? fallback
    return {
      lang,
      locale,
      t,
      setLang: (next) => {
        setLangState(next)
        try {
          localStorage.setItem(STORAGE_KEY, next)
        } catch {
          // Private mode: the choice lasts until the page is closed.
        }
      },
      countryName: (nationality) => {
        const country = getCountry(nationality)
        return country ? nameOf(country.code, country.value) : null
      },
      countries: COUNTRIES
        .map((country) => ({ value: country.value, label: nameOf(country.code, country.value) }))
        .sort((a, b) => a.label.localeCompare(b.label, locale)),
      positionLabel: (position) => (position ? t.positions[position] : t.common.noData),
      errorMessage: (error) => {
        const message = error instanceof Error ? error.message : String(error)
        const key = SERVER_ERRORS[message]
        return key ? t.errors[key] : message
      },
    }
  }, [lang])

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>
}

export function useI18n(): I18n {
  const context = useContext(I18nContext)
  if (!context) throw new Error('useI18n must be used inside I18nProvider')
  return context
}
