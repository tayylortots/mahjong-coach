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

The live app is the **original** look (warm neutrals, clay accent). Earlier explorations are pinned by commit in `scripts/iterations.txt` and rebuilt as frozen pages under `app/dist/iterations/`, reachable from the **Design iterations ▾** menu in the header:

| Commit | Look |
| --- | --- |
| `8a8d34e` | Original: warm neutrals, clay accent (current base) |
| `96d7e45` | HK palette: teal, raspberry and salmon tokens |
| `38318fa` | HK signage: cream paper, signboard green, vermilion, seals, lattice (branch `iter-hk-signage`) |

Removed iterations (brutalist `494e406`, minimal brutalist `9b3e36b`) stay in git history and can be re-added to `scripts/iterations.txt`.

To save a new iteration: commit it, add a line to `scripts/iterations.txt`, add it to `ITERATIONS` in `app/src/components/game/IterationsMenu.tsx`, then `npm run build`.

## Rules

Players pick a preset before each game: **Beginner** (0 faan minimum, easier bots), **Classic** (3 minimum, 13 cap), **Short** (3 minimum, 10 cap) or **Custom**. Values live in `engine/engine.js` (`RULE_PRESETS`, `DEFAULT_FAAN`).

## Status

- [x] v0: full game vs 3 bots, scoring, coach hints, discard pond, desktop + mobile
- [ ] v1: Claude-written explanations, danger warnings, first-game tutorial
- [ ] v2: after-game review and drills
