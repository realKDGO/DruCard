# DEALT: The Question Card Game

A pass-the-phone question card game for one shared device. Pick a random player, let them shuffle the deck (up to three times), flip the top card and answer. Three levels of questions, five interaction conditions, a real ordered deck, full turn history, offline play and an admin dashboard for managing content.

## How a turn works

1. **Random player selector.** A rectangular name display cycles and slows down, then lands on the winner. The winner is drawn first with an unbiased `crypto.getRandomValues` draw (rejection sampling, no modulo bias) and saved immediately. The animation is cosmetic only.
2. **Deck preparation.** The selected player gets exactly **3 shuffles**. Each one runs a Fisher-Yates shuffle on the remaining cards, so the order really changes. Continuing without shuffling is fine.
3. **Reveal.** The top card is always the first card of the deck. It flips in 3D (mouse, touch or keyboard). The question is not in the page until the flip.
4. **Answered or Skipped.** Recorded in the history, then back to the selector. A revealed card never returns during the same deck cycle.
5. When the deck is empty, **Deck complete** offers a new, reshuffled cycle.

### Levels and conditions

| Level | Feel |
|---|---|
| 1 Unfiltered | Unexpected, funny, unusual |
| 2 Exposed | Personal and socially honest |
| 3 No Filter | Hard choices with no clean answer |

Conditions: **Solo**, **Group**, **Comparison** (the selected player and the next player in the seating order), **Majority** (built-in vote tally) and **Wildcard** (a twist that changes the format). The built-in deck has 52 original questions per level. Everything is optional; skipping never needs an explanation.

## Run it

Requires Node 20.19+.

```bash
npm install
npm run dev        # game at http://localhost:5173
npm run build      # type-check + production build into dist/
npm test           # engine tests: randomness, deck, state machine, persistence
```

Use `vercel dev` to exercise `/api` locally. Plain `npm run dev` runs the whole game without the backend.

## Project layout

```
src/
  App.tsx                 screen routing + browser back-button support
  config.ts               app name (rename here), limits, level/condition labels
  types.ts                Question, Session, Turn, HistoryEntry ...
  data/questions.ts       built-in deck (stable ids u-01, e-01, n-01 ...)
  lib/random.ts           unbiased randomInt, Fisher-Yates shuffle
  lib/deck.ts             deck building, permutation guard, seating neighbours
  lib/gameReducer.ts      turn state machine (invalid transitions are ignored)
  lib/storage.ts          localStorage persistence + sanitising of old/corrupt data
  lib/questions.ts        validation, layered resolution, quality checks
  state/GameContext.tsx   provider: persistence, limits, reduced motion
  state/remote.ts         content/config published from the admin
  hooks/                  usePlayers, usePlayerRandomizer, useQuestionDeck, useGameSession, useTurnHistory
  components/             Home, PlayerSetup, PlayerRandomizer, DeckPreparation, CardDeck,
                          QuestionCard, QuestionActions, CardReveal, TurnHistory, DeckCompleted,
                          QuestionManager, GameSettings
  admin/                  dashboard (question manager, quality checks, config, announcements ...)
api/                      Vercel functions (public content + authenticated admin API)
```

Turn flow: `pick → picked → prep → reveal → resolve → pick ...`. Reducer guards stop picking twice, revealing before prep, a fourth shuffle, resolving before the flip and resolving twice.

## Persistence

Everything needed to resume is stored in `localStorage` under `dealt:state:v1`: players, settings, custom/edited questions, the current deck order, shuffles left, the revealed card and the history. A refresh at any point resumes the same turn. Invalid or outdated data is sanitised on load. Only first names typed by the players are stored, nothing else personal.

## Question sources (later layers win by id)

built-in → admin dashboard → this device's edits → this device's custom questions. A running deck holds copies of its cards, so editing content never changes a game in progress.

## Admin dashboard (`/admin`)

1. Create a Supabase project and run `admin-setup/schema.sql` (RLS on; only the server key can read it).
2. Set the variables from `.env.example` in Vercel. Never prefix them with `VITE_`.
3. Deploy, open `/admin`, sign in with `ADMIN_BOOTSTRAP_EMAIL/PASSWORD` (creates the first Super Admin), change the password and remove the bootstrap variables.
4. Optional: link a Vercel Edge Config store and set `EDGE_CONFIG_ID` + `VERCEL_API_TOKEN` to mirror maintenance settings.

Sections: Dashboard, Questions (add, edit, deactivate, reset, search, filter by level/condition/status, JSON import/export), Quality checks, Game config (levels, conditions, player limits), Announcements, Maintenance, Branding, Admin & security (users, sessions, login monitor, activity log).

Roles: Super Admin (everything), Content Manager (questions, announcements), Moderator (announcements), Analyst (read-only + logs). Question and config writes are validated on the server as well as in the UI.

## PWA and offline

The service worker precaches the shell and hashed assets, so the game and its built-in questions work offline after the first load. Google Fonts (Cormorant Garamond, Inter) are cached on first use. Updates are offered in an in-app prompt that can be dismissed; the saved game survives the reload. See `MEDIAN_SETUP.md` for the Android wrapper.

## Before you publish

- Add a canonical URL, `og:url`, an absolute `og:image` and a sitemap once the production domain is known. They were removed because they pointed at the old project's domain.
- To work fully offline from the very first visit, self-host the two fonts (for example with `@fontsource`) instead of loading them from Google Fonts.
