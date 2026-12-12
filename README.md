# Mahjong coach

mahjong gpt *^_^*

A Hong Kong mahjong trainer for total beginners: play a hand against three bots while a coach explains every decision. Traditional Chinese and English labels throughout.

**Roles:** Tay designs (design system, tiles, screens); Claude is PM and engineer.

## Run it

```bash
cd app && npm install && cd ..
npm run dev      # local dev server (prints a localhost URL)
npm test         # engine tests
npm run build    # production build in app/dist
```

## How it's put together

| Folder | What lives there |
| --- | --- |
| `engine/` | Rules, scoring (faan), analysis and bots. Plain JS, no dependencies, fully tested. |
| `app/` | React + Tailwind + shadcn/ui front end. Copies the engine in at build time. |
| `app/src/index.css` | **Design tokens.** shadcn base tokens plus game tokens (table, pond, tiles, suits, coach tones). |
| `app/src/components/ui/` | shadcn/ui components (copied from the official repo; edit freely). |
| `app/src/components/game/` | Mahjong pieces: `Tile`, `Board`, `HandArea`, `CoachPanel`, `ResultDialog`. |
| `app/src/lib/game.ts` | Game loop: runs the bots and asks the player for decisions. |

The coach never calculates with a language model: all hand math comes from the engine, and the coach only explains it.

## Design iterations

The live app uses the **HK signage** look (cha chaan teng signboards: cream paper, signboard green, vermilion, double-rule frames, round seals, circle lattice). Earlier looks are pinned by commit in `scripts/iterations.txt` and rebuilt as frozen pages under `app/dist/iterations/`, reachable from the **Design iterations ▾** menu in the header:

| Commit | Look |
| --- | --- |
| `8a8d34e` | Original: warm neutrals, clay accent |
| `96d7e45` | HK palette: teal, raspberry and salmon tokens |

Retired explorations (brutalist `494e406`, minimal brutalist `9b3e36b`) stay in git history and can be re-added to `scripts/iterations.txt`.

To save a new iteration: commit it, add a line to `scripts/iterations.txt`, add it to `ITERATIONS` in `app/src/components/game/IterationsMenu.tsx`, then `npm run build`.

## Coach chat

The right-hand coach answers questions with Claude through the artifact's `sample` capability (no API key; only works when the page is open in claude.ai). Claude never does tile math: it calls page tools in `app/src/lib/coach.ts` (`hand_status`, `discard_options`, `claim_options`, `scoring_table`) that run the engine, and it only sees what the player can see. The left nav holds games in progress and standalone Q&A chats.

## Rules

Players pick a preset before each game: **Beginner** (0 faan minimum, easier bots), **Classic** (3 minimum, 13 cap), **Short** (3 minimum, 10 cap) or **Custom**. Values live in `engine/engine.js` (`RULE_PRESETS`, `DEFAULT_FAAN`).

## Status

- [x] v0: full game vs 3 bots, scoring, coach hints, discard pond, desktop + mobile
- [x] Coach chat (ask questions mid-game) and standalone Q&A chats
- [ ] v1: danger warnings, first-game tutorial
- [ ] v2: after-game review and drills
