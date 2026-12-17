import { Languages } from 'lucide-react'
import { useId } from 'react'
import { LANGS, useI18n, type Lang } from '../i18n'

/** Language picker; the choice is remembered in this browser. */
export function LanguageSelect({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useI18n()
  const id = useId()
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
