import { Languages } from 'lucide-react'
import { useId } from 'react'
import { LANGS, useI18n, type Lang } from '../i18n'

interface LanguageSelectProps {
  className?: string
  /** Shows only the language code (ES, EN…); the list still has the full names. */
  compact?: boolean
}

/** Language picker; the choice is remembered in this browser. */
export function LanguageSelect({ className = '', compact = false }: LanguageSelectProps) {
  const { lang, setLang, t } = useI18n()
  const id = useId()
  if (compact) {
    // The native select sits invisible on top of the label, so it keeps keyboard and screen reader support.
    return (
      <span className={`relative inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-control bg-surface px-3 text-sm font-semibold focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent hover:bg-subtle ${className}`}>
        <Languages aria-hidden="true" className="size-4 text-muted" />
        <span aria-hidden="true">{lang.toUpperCase()}</span>
        <label htmlFor={id} className="sr-only">{t.header.language}</label>
        <select
          id={id}
          value={lang}
          onChange={(event) => setLang(event.target.value as Lang)}
          className="absolute inset-0 cursor-pointer appearance-none opacity-0"
        >
          {LANGS.map((item) => <option key={item.id} value={item.id} lang={item.id}>{item.name}</option>)}
        </select>
      </span>
    )
  }
  return (
    <span className={`relative inline-flex items-center ${className}`}>
      <label htmlFor={id} className="sr-only">{t.header.language}</label>
      <Languages aria-hidden="true" className="pointer-events-none absolute left-2.5 size-4 text-muted" />
      <select
        id={id}
        value={lang}
        onChange={(event) => setLang(event.target.value as Lang)}
        className="min-h-11 w-full appearance-none rounded-lg border border-control bg-surface py-2 pr-3 pl-8 text-sm font-semibold"
      >
        {LANGS.map((item) => <option key={item.id} value={item.id} lang={item.id}>{item.name}</option>)}
      </select>
    </span>
  )
}
