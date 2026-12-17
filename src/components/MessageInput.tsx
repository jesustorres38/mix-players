import { Eraser, UserSearch } from 'lucide-react'
import type { FormEvent } from 'react'
import { useI18n } from '../i18n'
import { Button } from './ui/Button'

interface MessageInputProps {
  value: string
  error: string | null
  onChange: (value: string) => void
  onIdentify: () => void
  onClear: () => void
}

const PLACEHOLDER = `🏀 Wednesday, November 18th- 20h 🏀

1 - Jose
2 - Nestor
3 - Matias
...

Bench:
13- John
14- Jesus`

export function MessageInput({ value, error, onChange, onIdentify, onClear }: MessageInputProps) {
  const { t } = useI18n()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onIdentify()
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <header className="flex flex-col gap-1">
        <h2 id="titulo-mensaje" className="font-display text-[28px] leading-[34px] font-bold tracking-tight text-balance sm:text-4xl sm:leading-[42px]">
          {t.home.title}
        </h2>
        <p id="ayuda-mensaje" className="text-muted">
          {t.home.help}
        </p>
      </header>
      <div>
        <label htmlFor="mensaje" className="sr-only">{t.home.messageLabel}</label>
        <textarea
          id="mensaje"
          rows={9}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={PLACEHOLDER}
          aria-describedby={error ? 'ayuda-mensaje error-mensaje' : 'ayuda-mensaje'}
          aria-invalid={error ? true : undefined}
          className="block w-full resize-y rounded-xl border border-control bg-canvas px-4 py-3 text-base leading-6 placeholder:text-muted/80 focus:bg-surface"
        />
        {error && <p id="error-mensaje" role="alert" className="mt-2 text-sm font-medium text-danger">{error}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" className="grow px-6 sm:grow-0">
          <UserSearch aria-hidden="true" /> {t.home.identify}
        </Button>
        <Button onClick={onClear}>
          <Eraser aria-hidden="true" /> {t.home.clear}
        </Button>
      </div>
    </form>
  )
}
