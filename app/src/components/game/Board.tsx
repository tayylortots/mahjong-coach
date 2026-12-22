import { cn } from '@/lib/utils'
import { MJ, type GameState } from '@/lib/mj'
import { seatName, type GameController } from '@/lib/game'
import { Tile } from './Tile'
import { HandArea } from './HandArea'
import { FlowerTray, Melds } from './Melds'
import { IntroOverlay } from './IntroOverlay'
import { Bursts } from './Bursts'
import { useLayoutEffect, useRef, useState } from 'react'
import { DiscardsDialog, type DiscardsView } from './DiscardsDialog'

function SeatCard({ g, seat, className, inner }: { g: GameState; seat: number; className?: string; inner?: string }) {
  const p = g.players[seat]
  const reveal = g.phase === 'end'
  const turn = g.phase !== 'end' && g.turn === seat
  return (
    <div className={cn('sign relative flex min-h-0 flex-col bg-card p-1', turn && 'sign-red', className)}>
      {turn && <span className="seal seal-stamp absolute -top-3 -right-3 z-10 size-10 font-zh text-xs font-bold" aria-label="Playing">出牌</span>}
      <div className={cn('flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden p-2 sm:p-3', inner)}>
      <h2 className="flex flex-wrap items-center gap-2 text-xs uppercase sm:text-sm">
        {/* keyed by wind: the seal stamps in again when winds rotate between hands */}
        <span key={p.seatWind} className="seal seal-green seal-stamp size-7 font-zh text-sm font-bold normal-case">{MJ.WIND_ZH[p.seatWind]}</span> {seatName(g, seat)}
        {g.dealer === seat && <span className="inline-flex h-5 items-center rounded-full bg-hk-red px-2 font-sans text-[10px] font-bold normal-case text-on-accent">Dealer <span className="font-zh">莊</span></span>}
        <span className="w-full font-sans text-xs font-normal normal-case text-muted-foreground">{MJ.WIND_EN[p.seatWind]} seat · {p.hand.length} in hand</span>
      </h2>
      <div className={cn('flex flex-wrap gap-px', !reveal && 'max-sm:hidden')}>
        {reveal
          ? MJ.sortTiles(p.hand).map((t, i) => <Tile key={i} tile={t} size="xs" />)
          : p.hand.map((_, i) => <Tile key={i} back size="xs" />)}
      </div>
      {p.flowers.length > 0 && <div><FlowerTray p={p} /></div>}
      <Melds p={p} reveal={reveal} size="xs" />
      </div>
    </div>
  )
}

// Discard pond: you at the bottom, Chowder right, Pongo across, Kong Artist left.
// On desktop each zone shows as many recent discards as fit; older ones fold into a "+N" chip
// that opens the full discards view. Below lg the pond grows with its content instead.
function Pond({ g, hand }: { g: GameState; hand: number }) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<DiscardsView>('player')
  const show = (v: DiscardsView) => { setView(v); setOpen(true) }
  const area = ['[grid-area:b]', '[grid-area:r]', '[grid-area:t]', '[grid-area:l]']
  const align = ['justify-center content-end', 'content-center', 'justify-center content-start', 'justify-end content-center']
  return (
    <div className="sign bg-pond p-1 sm:min-h-72 lg:h-full lg:min-h-0">
    <div
      className="grid h-full gap-2 overflow-x-hidden overflow-y-auto p-2 sm:p-3 lg:gap-1 lg:p-2 lg:grid-rows-[minmax(calc(var(--tile-h-sm)+10px),1fr)_auto_minmax(calc(var(--tile-h-sm)+10px),1fr)] lg:overflow-hidden"
      style={{ gridTemplateColumns: 'minmax(0,1fr) auto minmax(0,1fr)', gridTemplateAreas: '"t t t" "l c r" "b b b"' }}
      aria-label="Discards"
    >
      {g.players.map((p) => (
        <Zone key={p.seat} g={g} seat={p.seat} className={area[p.seat]} align={align[p.seat]} onMore={() => show('player')} />
      ))}
      <div className="flex min-w-16 flex-col items-center justify-center gap-1 p-1 text-center text-[11px] text-hk-green [grid-area:c] sm:min-w-28 lg:min-w-20">
        <span className="seal size-14 font-serif text-3xl font-black sm:size-20 sm:text-5xl lg:size-[clamp(32px,6vh,80px)] lg:text-[clamp(18px,3.4vh,48px)]" aria-label={`${MJ.WIND_EN[g.roundWind]} round`}>{MJ.WIND_ZH[g.roundWind]}</span>
        <span className="font-bold uppercase leading-tight">{MJ.WIND_EN[g.roundWind]} round</span>
        <span className="whitespace-nowrap leading-tight">Hand {hand}<span aria-hidden> · </span><span className="sr-only">, </span><b>{g.wall.length}</b> in wall</span>
        <button type="button" onClick={() => show('count')}
          className="inline-flex h-7 items-center rounded-full border-2 border-hk-green px-2 font-bold uppercase leading-none hover:bg-hk-green hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red">
          <span className="font-zh">棄牌</span> All discards
        </button>
      </div>
    </div>
    <DiscardsDialog g={g} open={open} onOpenChange={setOpen} view={view} onView={setView} />
    </div>
  )
}

const GAP = 4 // gap-1 between pond tiles
const PAD = 4 // p-1 inside a zone

function Zone({ g, seat, className, align, onMore }: { g: GameState; seat: number; className: string; align: string; onMore: () => void }) {
  const p = g.players[seat]
  const last = g.lastDiscard
  const ref = useRef<HTMLDivElement>(null)
  const [cap, setCap] = useState(Infinity)

  // Measure how many pond tiles fit in this zone (desktop only, where the zone has a fixed size).
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      if (!window.matchMedia('(min-width: 1024px)').matches) return setCap(Infinity)
      const probe = el.querySelector<HTMLElement>('[data-pond-tile]')
      if (!probe) return setCap(Infinity)
      const tw = probe.offsetWidth, th = probe.offsetHeight + 2 // + tile edge shadow
      const cols = Math.max(1, Math.floor((el.clientWidth - PAD * 2 + GAP) / (tw + GAP)))
      const rows = Math.max(1, Math.floor((el.clientHeight - PAD * 2 + GAP) / (th + GAP)))
      setCap(cols * rows)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [p.discards.length > 0])

  const n = p.discards.length
  const hidden = n > cap ? n - (cap - 1) : 0 // keep one slot for the chip
  return (
    <div className={cn('relative min-h-0 min-w-0', className)}>
      <div
        ref={ref}
        aria-label={`${seatName(g, seat)} discards`}
        role="group" className={cn('flex flex-wrap gap-1 p-1 lg:absolute lg:inset-0 lg:overflow-hidden', align, (seat === 0 || seat === 2) && 'mx-auto w-full max-w-[300px]', last?.from === seat && 'bg-hk-red/5')}
      >
        {hidden > 0 && (
          <button type="button" onClick={onMore}
            aria-label={`${hidden} older discards from ${seatName(g, seat)}. Show all discards`}
            className="inline-flex h-[var(--tile-h-sm)] w-[var(--tile-w-sm)] items-center justify-center rounded-[4px] border-2 border-dashed border-hk-green/60 font-display text-xs font-bold text-hk-green hover:bg-hk-green/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red">
            +{hidden}
          </button>
        )}
        {p.discards.map((t, i) => i < hidden ? null : (
          // The newest tile slides in from its player's side (class discard-in, direction from the seat).
          <span key={i} data-pond-tile className={cn('inline-flex', i === n - 1 && `discard-in discard-from-${seat}`)}>
            <Tile tile={t} size="sm" className="max-sm:hidden" last={last?.from === seat && i === n - 1} />
            <Tile tile={t} size="xs" className="sm:hidden" last={last?.from === seat && i === n - 1} />
          </span>
        ))}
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
      className="lattice relative grid gap-3 rounded-md p-3 sm:gap-4 sm:p-4 lg:min-h-0 lg:flex-1 lg:grid-rows-[auto_minmax(150px,1fr)_auto] lg:gap-3 lg:p-3 2xl:gap-4 2xl:p-4 [grid-template-areas:'left_top_right'_'pond_pond_pond'_'me_me_me'] grid-cols-3 lg:[grid-template-areas:'top_top_top'_'left_pond_right'_'me_me_me'] lg:grid-cols-[minmax(124px,170px)_minmax(0,1fr)_minmax(124px,170px)]"
    >
      <SeatCard g={g} seat={2} className="[grid-area:top]" inner="lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-4 lg:py-1" />
      <SeatCard g={g} seat={3} className="[grid-area:left]" />
      <div className="min-h-0 [grid-area:pond]"><Pond g={g} hand={c.match.hand} /></div>
      <SeatCard g={g} seat={1} className="[grid-area:right]" />
      <div className="[grid-area:me]"><HandArea c={c} /></div>
      <Bursts bursts={c.bursts} />
      {c.intro && <IntroOverlay c={c} />}
    </section>
  )
}

