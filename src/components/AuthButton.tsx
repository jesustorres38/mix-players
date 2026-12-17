import { LogIn, LogOut, X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useI18n } from '../i18n'
import { supabase } from '../lib/supabase'
import type { AdminState } from '../lib/useAdmin'
import { Button } from './ui/Button'

const inputClass = 'min-h-11 w-full rounded-lg border border-control bg-surface px-3 py-2 text-base'

export function AuthButton({ session, isAdmin }: AdminState) {
  const { t } = useI18n()
  const ref = useRef<HTMLDialogElement>(null)
  const [email, setEmail] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle')
  const [error, setError] = useState('')

  // The login entry point stays hidden unless the URL carries ?admin.
  // Security comes from RLS; this only keeps the public page clean.
  const showLogin = new URLSearchParams(window.location.search).has('admin')

  if (!supabase || (!session && !showLogin)) return null
  const auth = supabase.auth

  if (session) {
    return (
      <div className="flex items-center gap-2">
        <span className="hidden text-sm text-muted sm:inline">{isAdmin ? t.auth.admin : t.auth.noAdmin}</span>
        <Button onClick={() => auth.signOut()}>
          <LogOut aria-hidden="true" /> {t.auth.signOut}
        </Button>
      </div>
    )
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setStatus('sending')
    const { error: signInError } = await auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin, shouldCreateUser: false },
    })
    if (signInError) {
      setError(signInError.message)
      setStatus('error')
    } else {
      setStatus('sent')
    }
  }

  return (
    <>
      <Button onClick={() => { setStatus('idle'); ref.current?.showModal() }}>
        <LogIn aria-hidden="true" /> {t.auth.signIn}
      </Button>
      <dialog
        ref={ref}
        aria-labelledby="titulo-login"
        onClick={(event) => { if (event.target === ref.current) ref.current?.close() }}
        className="m-auto w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-line bg-surface p-0 text-ink"
      >
        <form onSubmit={submit} className="flex flex-col gap-4 p-5 sm:p-6">
          <header className="flex items-start justify-between gap-3">
            <h2 id="titulo-login" className="font-display text-xl font-bold">{t.auth.title}</h2>
            <button type="button" onClick={() => ref.current?.close()} aria-label={t.common.close} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted hover:bg-subtle">
              <X className="size-5" aria-hidden="true" />
            </button>
          </header>
          {status === 'sent' ? (
            <p role="status" className="text-on-ok">{t.auth.sent(email)}</p>
          ) : (
            <>
              <div>
                <label htmlFor="login-email" className="mb-1 block text-sm font-semibold">{t.auth.email}</label>
                <input id="login-email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
              </div>
              {status === 'error' && <p role="alert" className="text-sm text-danger">{error}</p>}
              <Button type="submit" variant="primary" disabled={status === 'sending'}>
                {status === 'sending' ? t.common.sending : t.auth.sendLink}
              </Button>
            </>
          )}
        </form>
      </dialog>
    </>
  )
}
