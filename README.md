# Mix Players

[![CI](https://github.com/jesustorres38/mix-players/actions/workflows/ci.yml/badge.svg)](https://github.com/jesustorres38/mix-players/actions/workflows/ci.yml)

Team generator, match history and stats for a weekly basketball group in Barcelona. Paste the WhatsApp sign-up list, get two balanced teams and copy them back to the chat.

**Live site: [mix-players.netlify.app](https://mix-players.netlify.app/)**

![Balanced teams generated from a WhatsApp list](docs/screenshots/teams.png)

| Match history | Stats | Mobile |
|---|---|---|
| ![Match history](docs/screenshots/matches.png) | ![Player stats](docs/screenshots/stats.png) | <img src="docs/screenshots/mobile.png" alt="Teams on a phone" width="220"> |

## Features

- **WhatsApp parser**: reads the pasted list, including empty slots, the bench, emojis, single-line messages and reposted lists.
- **Name matching**: ignores case and accents, suggests similar names instead of merging them, and accepts guests.
- **Team modes**: balanced, random, by height or by region. Players can also be moved by hand.
- **History and stats**: results, MVPs, win rates and most frequent teammates.
- **Anonymous season ratings**: each player gets a private link and rates the others once.
- **Questions about the stats**: admins can ask in plain language and Claude answers from the match data.
- **Four languages**: Spanish, English, German and Catalan.

## How teams are balanced

Height, weight and game ratings are standardized across the players of the day, with height and weight counting double. The generator compares the average of each team, also spreads positions, and picks among the splits closest to the best one. It prefers those that repeat fewer teammates from the previous match, so teams vary from week to week.

The code is in [`src/domain/generateTeams.ts`](src/domain/generateTeams.ts).

## Tech stack

- React 19, TypeScript, Vite and Tailwind CSS 4
- Supabase: Postgres, Auth and Row Level Security
- Netlify: hosting and one serverless function
- Claude API, called only from the server
- Vitest, ESLint and GitHub Actions

```
src/domain/          Pure logic: parsing, matching, teams, stats (with tests)
src/components/      Pages and UI
src/lib/             Supabase access, auth and routing
src/i18n/            Typed translations
netlify/functions/   Questions to Claude (admins only)
supabase/migrations/ Database schema and policies
```

## Security

- Row Level Security decides who can write: players and matches are public to read, and only admins can change them.
- Votes are stored without any reference to the voter.
- The Supabase URL and publishable key are public by design. The Anthropic key exists only in the Netlify environment.
- The function checks the caller's session and admin role before calling Claude.

## Getting started

You need Node 24 (see `.nvmrc`).

```bash
npm install
npm run dev
```

Without any configuration the app uses `src/data/players.json`, with no match history or login.

| Script | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm test` | Tests |
| `npm run lint` | ESLint |
| `npm run build` | Type check and production build |

### With a database

1. Create a Supabase project and run every file in `supabase/migrations/`, in order. If `20261124020000_private_is_admin.sql` fails because `rls_auto_enable()` does not exist in your project, remove its last statement.
2. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
3. Create your user in Authentication → Users and make it an admin:

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com';
   ```

4. Open the site with `?admin` in the URL to sign in with an email link.

To deploy on Netlify, set the same variables plus `ANTHROPIC_API_KEY`, and replace the Supabase host in the `Content-Security-Policy` of `netlify.toml` with your own.

## License

[MIT](LICENSE) for the code. The logo and the player data are not included: player data is published with the players' permission and is not for reuse.
