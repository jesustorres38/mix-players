import { Menu, X } from 'lucide-react'
import { useRef } from 'react'
import type { AdminState } from '../lib/useAdmin'
import { useI18n } from '../i18n'
import { AuthButton } from './AuthButton'
import { LanguageSelect } from './LanguageSelect'
import { NavLink } from './ui/NavLink'

export type Page = 'home' | 'players' | 'matches' | 'stats' | 'ratings' | 'rate'

interface AppHeaderProps {
  page: Page
  /** The matches and stats pages need Supabase; without it the tabs are hidden. */
  showMatches: boolean
  admin: AdminState
}

export function AppHeader({ page, showMatches, admin }: AppHeaderProps) {
  const { t } = useI18n()
  const menuRef = useRef<HTMLDialogElement>(null)
  const closeMenu = () => menuRef.current?.close()

  const links = (onNavigate?: () => void, className?: string) => (
    <>
      <NavLink to="/" current={page === 'home'} onNavigate={onNavigate} className={className}>{t.header.teams}</NavLink>
      <NavLink to="/jugadores" current={page === 'players'} onNavigate={onNavigate} className={className}>{t.header.players}</NavLink>
      {showMatches && <NavLink to="/partidos" current={page === 'matches'} onNavigate={onNavigate} className={className}>{t.header.matches}</NavLink>}
      {showMatches && <NavLink to="/estadisticas" current={page === 'stats'} onNavigate={onNavigate} className={className}>{t.header.stats}</NavLink>}
      {admin.isAdmin && <NavLink to="/valoraciones" current={page === 'ratings'} onNavigate={onNavigate} className={className}>{t.header.ratings}</NavLink>}
    </>
  )

  // Someone voting from a private link only sees the form, not the rest of the app.
  const showNav = page !== 'rate'

  return (
    <header className="border-b border-line bg-surface">
      {/* Desktop: brand left, tabs centred, language and account right. */}
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-5 lg:grid lg:grid-cols-[1fr_auto_1fr]">
        <div className="flex min-w-0 items-center gap-2.5">
          {/* Decorative: the title next to it already names the site. */}
          <img src="/logo-128.png" alt="" width={40} height={40} className="size-10 shrink-0 rounded-lg" />
          <h1 className="min-w-0 font-display leading-tight">
            <span className="block text-xl font-bold">ACB</span>
            <span className="block truncate text-xs font-semibold text-muted">Basket Miércoles 20h</span>
          </h1>
        </div>

        {/* A voter from a private link still gets to pick the language. */}
        {!showNav && <LanguageSelect compact className="shrink-0 lg:col-start-3 lg:justify-self-end" />}

        {/* Desktop: tabs, language and login on the right, on the same line as the title. */}
        {showNav && <>
        <nav aria-label={t.header.nav} className="hidden gap-1 lg:flex">{links()}</nav>
        <div className="hidden items-center justify-self-end gap-2 lg:flex">
          <LanguageSelect compact />
          <AuthButton {...admin} variant="menu" />
        </div>

        {/* Mobile: a button opens a side menu from the right. */}
        <button
          type="button"
          onClick={() => menuRef.current?.showModal()}
          aria-label={t.header.openMenu}
          aria-haspopup="dialog"
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-ink hover:bg-subtle lg:hidden"
        >
          <Menu className="size-6" aria-hidden="true" />
        </button>
        </>}
      </div>

      <dialog
        ref={menuRef}
        aria-label={t.header.menu}
        onClick={(event) => { if (event.target === menuRef.current) closeMenu() }}
        className="my-0 mr-0 ml-auto h-dvh max-h-none w-72 max-w-[85vw] border-l border-line bg-surface p-0 text-ink backdrop:bg-black/40 lg:hidden"
      >
        <div className="flex h-full flex-col gap-4 p-4">
          <div className="flex justify-end">
            <button type="button" onClick={closeMenu} aria-label={t.header.closeMenu} className="inline-flex size-11 items-center justify-center rounded-full text-muted hover:bg-subtle">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label={t.header.nav} className="flex flex-col gap-1">{links(closeMenu, 'w-full text-base')}</nav>
          <div className="mt-auto flex flex-col gap-3 border-t border-line pt-4">
            <LanguageSelect className="w-full" />
            <AuthButton {...admin} />
          </div>
        </div>
      </dialog>
    </header>
  )
}
