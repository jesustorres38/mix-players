import { Clock3 } from 'lucide-react'
import { useCallback, useEffect, useReducer, useState } from 'react'
import { generateTeams } from './domain/generateTeams'
import { activePlayers, buildRoster } from './domain/matchPlayers'
import { parseMessage } from './domain/parseMessage'
import type { Player } from './domain/types'
import { MessageInput } from './components/MessageInput'
import { ModeSelector } from './components/ModeSelector'
import { PlayerProfileDialog } from './components/PlayerProfileDialog'
import { PlayerReviewList } from './components/PlayerReviewList'
import { TeamsSection } from './components/TeamsSection'
import { AppHeader, type Page } from './components/AppHeader'
import { RatingFormPage } from './components/RatingFormPage'
import { RatingRoundsPage } from './components/RatingRoundsPage'
import { MatchHistory } from './components/MatchHistory'
import { PlayersPage } from './components/PlayersPage'
import { fetchMatches, fetchPlayers, localPlayers, saveMatch, savePlayer, type MatchRecord } from './lib/api'
import { usePath } from './lib/router'
import { supabase } from './lib/supabase'
import { useAdmin } from './lib/useAdmin'
import { initialState, matchReducer } from './state/matchReducer'

export default function App() {
  const [state, dispatch] = useReducer(matchReducer, initialState)
  const [profileKey, setProfileKey] = useState<string | null>(null)
  const [parseError, setParseError] = useState<string | null>(null)
  const [generateError, setGenerateError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [focusToken, setFocusToken] = useState(0)
  const [players, setPlayers] = useState<Player[]>([])
  const [playersLoaded, setPlayersLoaded] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [playersWarning, setPlayersWarning] = useState<string | null>(null)
  const [matches, setMatches] = useState<MatchRecord[]>([])
  // The history comes newest first; balanced mode tries not to repeat its teammates.
  // Today's match is skipped so that saving the teams does not compare them with themselves.
  const today = new Date().toLocaleDateString('sv-SE')
  const previousMatch = matches.find((match) => match.playedOn < today)
  const lastMatch = previousMatch ? { playedOn: previousMatch.playedOn, teams: lineupTeams(previousMatch) } : null
  const admin = useAdmin()
  const path = usePath()
  // The match history lives in Supabase: without it there is no /partidos page.
  const rateToken = path.startsWith('/puntuar/') ? decodeURIComponent(path.slice('/puntuar/'.length)) : null
  const page: Page = rateToken
    ? 'rate'
    : path === '/jugadores' ? 'players'
    : path === '/partidos' && supabase ? 'matches'
    : path === '/valoraciones' && supabase ? 'ratings'
    : 'home'

  useEffect(() => {
    fetchPlayers().then(setPlayers, (err: Error) => {
      setPlayers(localPlayers)
      setPlayersWarning(
        `No se pudieron cargar los jugadores de la base de datos (${err.message}). Se usa la lista local, que puede estar desactualizada.`,
      )
    }).finally(() => setPlayersLoaded(true))
  }, [])

  const loadMatches = useCallback(() => {
    fetchMatches().then(setMatches, (err: Error) => setLoadError(`No se pudo cargar el historial: ${err.message}`))
  }, [])
  useEffect(loadMatches, [loadMatches])

  const handleSavePlayer = async (key: string, player: Player) => {
    const isNew = player.id.startsWith('guest-')
    const saved = await savePlayer(player, isNew)
    setPlayers((current) => (isNew ? [...current, saved] : current.map((item) => (item.id === saved.id ? saved : item))))
    dispatch({ type: 'savePlayer', key, player: saved })
  }

  /** Adds a new registered player from the players page. */
  const handleCreatePlayer = async (player: Player) => {
    const saved = await savePlayer(player, true)
    setPlayers((current) => [...current, saved])
  }

  /** Edits a registered player from the players page. */
  const handleUpdatePlayer = async (player: Player) => {
    const saved = await savePlayer(player, false)
    setPlayers((current) => current.map((item) => (item.id === saved.id ? saved : item)))
    dispatch({ type: 'refreshPlayer', player: saved })
  }

  const handleSaveMatch = async () => {
    if (!state.teams || !state.generatedMode) return
    const byId = new Map(state.roster.flatMap((entry) => (entry.player ? [[entry.player.id, entry.player] as const] : [])))
    await saveMatch(state.generatedMode, state.teams, byId)
    loadMatches()
  }

  const profile = state.roster.find((entry) => entry.key === profileKey && entry.player)
  const pending = state.roster.filter((entry) => !entry.player).length

  const identify = () => {
    setGenerateError(null)
    setNotice(null)
    if (!state.message.trim()) {
      setParseError('Pega primero el mensaje de WhatsApp.')
      return
    }
    const parsed = parseMessage(state.message)
    if (parsed.entries.length === 0) {
      setParseError('No se encontró ninguna lista numerada. Comprueba que el mensaje tenga el formato «1 - Nombre».')
      dispatch({ type: 'identify', roster: [], openSlots: parsed.openSlots })
      return
    }
    setParseError(null)
    dispatch({ type: 'identify', roster: buildRoster(parsed.entries, players), openSlots: parsed.openSlots })
  }

  const generate = (regenerate: boolean) => {
    const pool = activePlayers(state.roster)
    setNotice(null)
    if (pool.length < 2) {
      setGenerateError(
        state.roster.length === 0
          ? 'Primero identifica a los jugadores del mensaje.'
          : 'Se necesitan al menos 2 jugadores para generar equipos.',
      )
      return
    }
    setGenerateError(
      pending > 0
        ? `${pending === 1 ? 'Falta 1 nombre' : `Faltan ${pending} nombres`} por identificar y no ${pending === 1 ? 'entra' : 'entran'} en los equipos.`
        : null,
    )
    const mode = regenerate && state.generatedMode ? state.generatedMode : state.mode
    const result = generateTeams(pool, mode, regenerate ? state.teams : null, Math.random, lastMatch?.teams ?? null)
    dispatch({ type: 'setTeams', teams: result.teams, mode, reinforcements: result.reinforcements })
    if (regenerate && result.unchanged) setNotice('Este modo no tiene otro reparto posible con estos jugadores.')
    if (!regenerate) setFocusToken((token) => token + 1)
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#contenido" className="sr-only rounded-lg bg-charcoal px-4 py-2 text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10">
        Saltar al contenido
      </a>
      <AppHeader page={page} showMatches={!!supabase} admin={admin} />

      <main id="contenido" tabIndex={-1} className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-4 py-6 outline-none sm:px-5 sm:py-8">
        {page !== 'rate' && playersWarning && <p role="status" className="rounded-lg bg-warn px-3 py-2 text-sm text-on-warn">{playersWarning}</p>}
        {page !== 'rate' && loadError && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-on-danger">{loadError}</p>}
        {page === 'rate' && rateToken ? (
          <RatingFormPage token={rateToken} />
        ) : page === 'ratings' ? (
          admin.isAdmin
            ? <RatingRoundsPage players={players} onApply={handleUpdatePlayer} />
            : <p className="text-muted">Esta sección es solo para administradores.</p>
        ) : page === 'players' ? (
          <PlayersPage players={players} loaded={playersLoaded} isAdmin={admin.isAdmin} onSavePlayer={handleUpdatePlayer} onCreatePlayer={handleCreatePlayer} />
        ) : page === 'matches' ? (
          <section aria-labelledby="titulo-historial">
            <MatchHistory matches={matches} isAdmin={admin.isAdmin} onChanged={loadMatches} />
          </section>
        ) : (
        <>
        <section aria-labelledby="titulo-mensaje" className="flex flex-col gap-5 rounded-2xl border border-line bg-surface p-4 sm:p-6">
          <MessageInput
            value={state.message}
            error={parseError}
            onChange={(message) => { setParseError(null); dispatch({ type: 'setMessage', message }) }}
            onIdentify={identify}
            onClear={() => { setParseError(null); setGenerateError(null); setNotice(null); dispatch({ type: 'clear' }); document.getElementById('mensaje')?.focus() }}
          />
          <p role="status" className="sr-only">
            {state.identified && state.roster.length > 0 ? `${state.roster.length} jugadores detectados.` : ''}
          </p>
          {state.roster.length > 0 && (
            <PlayerReviewList
              roster={state.roster}
              onOpen={setProfileKey}
              onConfirm={(key, player) => dispatch({ type: 'confirmSuggestion', key, player })}
              onGuest={(key) => dispatch({ type: 'addGuest', key })}
            />
          )}
        </section>

        <section aria-labelledby="titulo-generar">
          <ModeSelector
            mode={state.mode}
            error={generateError}
            outdated={state.teamsOutdated}
            onChange={(mode) => dispatch({ type: 'setMode', mode })}
            onGenerate={() => generate(false)}
          />
        </section>

        {state.teams && state.generatedMode && (
          <section aria-labelledby="titulo-equipos">
            <TeamsSection
              teams={state.teams}
              roster={state.roster}
              mode={state.generatedMode}
              reinforcements={state.reinforcements}
              notice={notice}
              lastMatch={state.generatedMode === 'balanced' ? lastMatch : null}
              focusToken={focusToken}
              onRegenerate={() => generate(true)}
              onOpen={(player) => setProfileKey(state.roster.find((entry) => entry.player?.id === player.id)?.key ?? null)}
              onMove={(id) => { setNotice(null); dispatch({ type: 'move', id }) }}
              onSave={admin.isAdmin ? handleSaveMatch : undefined}
            />
          </section>
        )}
        </>
        )}
      </main>

      {page === 'home' && profile?.player && (
        <PlayerProfileDialog
          key={profile.key}
          player={profile.player}
          guest={profile.status === 'guest'}
          onClose={() => setProfileKey(null)}
          isAdmin={admin.isAdmin}
          onSaveGuest={(player) => dispatch({ type: 'updateGuest', key: profile.key, player })}
          onSavePlayer={(player) => handleSavePlayer(profile.key, player)}
        />
      )}
    </div>
  )
}

function lineupTeams(match: MatchRecord) {
  const ids = (team: 'black' | 'white') =>
    match.lineup.flatMap((entry) => (entry.team === team && entry.playerId ? [entry.playerId] : []))
  return { black: ids('black'), white: ids('white') }
}
