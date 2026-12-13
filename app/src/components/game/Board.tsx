import { cn } from '@/lib/utils'
import { MJ, type GameState } from '@/lib/mj'
import { seatName, type GameController } from '@/lib/game'
import { Tile } from './Tile'
import { HandArea } from './HandArea'
import { FlowerTray, Melds } from './Melds'
import { IntroOverlay } from './IntroOverlay'
import { Bursts } from './Bursts'

function SeatCard({ g, seat, className, inner }: { g: GameState; seat: number; className?: string; inner?: string }) {
  const p = g.players[seat]
  const reveal = g.phase === 'end'
  const turn = g.phase !== 'end' && g.turn === seat
  return (
    <div className={cn('sign relative flex min-h-0 flex-col bg-card p-1', turn && 'sign-red', className)}>
      {turn && <span className="seal seal-stamp absolute -top-3 -right-3 z-10 size-10 font-zh text-xs font-bold" aria-label="Playing">出牌</span>}
      <div className={cn('min-h-0 flex-1 overflow-y-auto p-1.5 sm:p-2.5', inner)}>
      <h2 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs uppercase sm:text-sm">
        <span className="seal seal-green size-7 font-zh text-sm font-bold normal-case">{MJ.WIND_ZH[p.seatWind]}</span> {seatName(g, seat)}
        <span className="w-full font-sans text-xs font-normal normal-case text-muted-foreground">{p.hand.length} in hand</span>
      </h2>
      <div className={cn('mt-1.5 flex flex-wrap gap-px', !reveal && 'max-sm:hidden')}>
        {reveal
          ? MJ.sortTiles(p.hand).map((t, i) => <Tile key={i} tile={t} size="xs" />)
          : p.hand.map((_, i) => <Tile key={i} back size="xs" />)}
      </div>
      {p.flowers.length > 0 && <div className="mt-1.5"><FlowerTray p={p} /></div>}
      <Melds p={p} reveal={reveal} size="xs" />
      </div>
    </div>
  )
}

// Discard pond: you at the bottom, South bot right, West bot across, North bot left.
function Pond({ g }: { g: GameState }) {
  const area = ['[grid-area:b] justify-center content-end', '[grid-area:r] content-center', '[grid-area:t] justify-center', '[grid-area:l] justify-end content-center']
  const last = g.lastDiscard
  return (
    <div className="sign bg-pond p-1.5 sm:min-h-72 lg:h-full lg:min-h-0">
    <div
      className="grid h-full gap-2 overflow-y-auto p-1.5 sm:p-2.5"
      style={{ gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)', gridTemplateAreas: '"t t t" "l c r" "b b b"' }}
      aria-label="Discards"
    >
      {g.players.map((p) => (
        <div
          key={p.seat}
          aria-label={`${seatName(g, p.seat)} discards`}
          className={cn('flex flex-wrap gap-0.5 p-1', area[p.seat], (p.seat === 0 || p.seat === 2) && 'mx-auto w-full max-w-[300px]', last?.from === p.seat && 'bg-hk-red/5')}
        >
          {p.discards.map((t, i) => (
            // The newest tile slides in from its player's side (class discard-in, direction from the seat).
            <span key={i} className={i === p.discards.length - 1 ? `discard-in discard-from-${p.seat} inline-flex` : 'contents'}>
              <Tile tile={t} size="sm" className="max-sm:hidden" last={last?.from === p.seat && i === p.discards.length - 1} />
              <Tile tile={t} size="xs" className="sm:hidden" last={last?.from === p.seat && i === p.discards.length - 1} />
            </span>
          ))}
        </div>
      ))}
      <div className="flex min-w-16 flex-col items-center justify-center gap-1 p-1 text-center text-[11px] text-hk-green [grid-area:c] sm:min-w-28 lg:min-w-20">
        <span className="seal size-14 font-serif text-3xl font-black sm:size-20 sm:text-5xl lg:size-[clamp(48px,8vh,80px)] lg:text-[clamp(26px,4.6vh,48px)]" aria-label={`${MJ.WIND_EN[g.roundWind]} round`}>{MJ.WIND_ZH[g.roundWind]}</span>
        <span className="font-bold uppercase">{MJ.WIND_EN[g.roundWind]} round</span>
        <span><b>{g.wall.length}</b> in wall</span>
      </div>
    </div>
    </div>
  )
}

export function Board({ c }: { c: GameController }) {
  const g = c.game
  if (!g) return null
  return (
    <section
      aria-label="Mahjong table"
      className="lattice relative grid gap-3 rounded-md p-3 sm:gap-5 sm:p-5 lg:min-h-0 lg:flex-1 lg:grid-rows-[auto_minmax(150px,1fr)_auto] lg:gap-3 lg:p-3 2xl:gap-4 2xl:p-4 [grid-template-areas:'left_top_right'_'pond_pond_pond'_'me_me_me'] grid-cols-3 lg:[grid-template-areas:'top_top_top'_'left_pond_right'_'me_me_me'] lg:grid-cols-[minmax(124px,170px)_minmax(0,1fr)_minmax(124px,170px)]"
    >
      <SeatCard g={g} seat={2} className="[grid-area:top]" inner="lg:flex lg:flex-wrap lg:items-center lg:gap-x-4 lg:py-1 lg:[&>div]:mt-0" />
      <SeatCard g={g} seat={3} className="[grid-area:left]" />
      <div className="min-h-0 [grid-area:pond]"><Pond g={g} /></div>
      <SeatCard g={g} seat={1} className="[grid-area:right]" />
      <div className="[grid-area:me]"><HandArea c={c} /></div>
      <Bursts bursts={c.bursts} />
      {c.intro && <IntroOverlay c={c} />}
    </section>
  )
}

