import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@supabase/supabase-js'
import { hasResult, pairStats, playerStats, statsSummary } from '../../src/domain/stats'
import { queryMatches } from '../../src/lib/matchQuery'

// Admin-only: answers questions about the match history with Claude.
// ANTHROPIC_API_KEY lives only in the Netlify environment, never in the browser.
// Locally the SDK also picks up an `ant auth login` profile.

const LANGUAGES: Record<string, string> = { es: 'Spanish', en: 'English', de: 'German', ca: 'Catalan' }
const MAX_QUESTION = 500

const SYSTEM = `You are the statistician of a weekly amateur basketball group that plays every Wednesday at 20:00, split into a black team and a white team.
Answer questions using only the data below. If the data cannot answer a question, say so plainly instead of guessing.
For counts and records (matches played, wins, losses, win rate, MVPs, teammates), rely on the precomputed figures in "players", "pairs" and "summary" rather than recounting from the match list; use "matches" for questions about specific dates, scores or lineups.
Only matches with a score count as won, lost or drawn; matches without a score (null, or 0-0, which means only the MVP was recorded) were played but have no result.
Be brief: a direct answer first, then at most a few supporting figures. Plain text, no Markdown tables or headings.`

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

export default async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' })

  const url = process.env.VITE_SUPABASE_URL
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (!url || !key) return json(500, { error: 'not_configured' })

  let question: unknown
  let lang: unknown
  try {
    ({ question, lang } = await req.json())
  } catch {
    return json(400, { error: 'invalid_request' })
  }
  if (typeof question !== 'string' || !question.trim() || question.length > MAX_QUESTION) return json(400, { error: 'invalid_request' })
  const language = LANGUAGES[typeof lang === 'string' ? lang : 'es'] ?? 'Spanish'

  // The caller's own session: RLS only shows their row in admins if they are one.
  const authorization = req.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return json(401, { error: 'unauthorized' })
  const supabase = createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: userData, error: userError } = await supabase.auth.getUser(authorization.slice('Bearer '.length))
  if (userError || !userData.user) return json(401, { error: 'unauthorized' })
  const { data: adminRow } = await supabase.from('admins').select('user_id').eq('user_id', userData.user.id).maybeSingle()
  if (!adminRow) return json(403, { error: 'forbidden' })

  let data: string
  try {
    const [matches, players] = await Promise.all([
      queryMatches(supabase),
      supabase.from('players').select('name, position, nationality, height').order('name'),
    ])
    if (players.error) throw new Error(players.error.message)
    data = JSON.stringify({
      summary: statsSummary(matches),
      players: playerStats(matches).map(({ playerId: _id, winRate, ...stat }) => ({ ...stat, winRate: winRate === null ? null : Math.round(winRate * 100) / 100 })),
      pairs: pairStats(matches).slice(0, 80),
      roster: players.data,
      matches: matches.map((match) => ({
        date: match.playedOn,
        mode: match.mode,
        black: match.lineup.filter((entry) => entry.team === 'black').map((entry) => entry.name),
        white: match.lineup.filter((entry) => entry.team === 'white').map((entry) => entry.name),
        score: hasResult(match) ? `${match.blackScore}-${match.whiteScore}` : null,
        mvp: match.lineup.find((entry) => entry.id === match.mvpId)?.name ?? null,
      })),
    })
  } catch (err) {
    console.error('ask: loading data failed', err)
    return json(502, { error: 'data_failed' })
  }

  const client = new Anthropic()
  try {
    const response = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 4000,
      // Simple lookups: low effort keeps the answer well inside Netlify's function timeout.
      output_config: { effort: 'low' },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      system: [
        { type: 'text', text: SYSTEM },
        // Same data for every question until a match changes: cache it.
        { type: 'text', text: `DATA (JSON):\n${data}`, cache_control: { type: 'ephemeral' } },
      ],
      messages: [{ role: 'user', content: `${question.trim()}\n\n(Answer in ${language}.)` }],
    })
    if (response.stop_reason === 'refusal') return json(422, { error: 'refused' })
    const answer = response.content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('\n').trim()
    return answer ? json(200, { answer }) : json(502, { error: 'empty' })
  } catch (err) {
    if (err instanceof Anthropic.RateLimitError) return json(429, { error: 'rate_limited' })
    if (err instanceof Anthropic.AuthenticationError) {
      console.error('ask: invalid ANTHROPIC_API_KEY')
      return json(500, { error: 'not_configured' })
    }
    if (err instanceof Anthropic.APIError) {
      console.error(`ask: Claude API error ${err.status}`, err.message)
      return json(502, { error: 'ai_failed' })
    }
    if (err instanceof Anthropic.AnthropicError) {
      // Usually no credentials: ANTHROPIC_API_KEY missing in Netlify (or no `ant auth login` locally).
      console.error('ask: Claude client error', err.message)
      return json(500, { error: 'not_configured' })
    }
    throw err
  }
}
