import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { MJ, type GameState } from '@/lib/mj'

import { Tile } from './Tile'
import { HUMAN, seatName } from '@/lib/game'

export type DiscardsView = 'player' | 'count'

/**
 * Full view of every discard. Two views:
 * - By player: each seat's discards in the order thrown, newest last.
 * - Tile count: all 34 tiles with how many of the 4 copies are already visible
 *   (discards, called sets, and your own hand), the same count the coach uses.
 */
export function DiscardsDialog({ g, open, onOpenChange, view, onView }: {
  g: GameState; open: boolean; onOpenChange: (o: boolean) => void; view: DiscardsView; onView: (v: DiscardsView) => void
}) {
  const last = g.lastDiscard
  const order = [0, 1, 2, 3].map((i) => (g.dealer + i) % 4)
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sign flex max-h-[90vh] flex-col gap-4 bg-card p-4 sm:max-w-2xl sm:p-6">
        <DialogHeader className="gap-2">
          <DialogTitle className="flex items-center gap-2 text-base uppercase">
            <span className="seal size-8 font-zh text-sm font-bold normal-case">棄</span> Discards <span className="font-zh normal-case">棄牌</span>
          </DialogTitle>
          <DialogDescription className="text-xs">
            Every tile thrown so far. A tile someone called for a set moves into their sets instead.
          </DialogDescription>
        </DialogHeader>

        <ToggleGroup type="single" variant="outline" value={view} onValueChange={(v) => v && onView(v as DiscardsView)} className="self-start">
          <ToggleGroupItem value="player" className="px-3 data-[state=on]:bg-hk-green data-[state=on]:text-primary-foreground">By player <span className="font-zh">按玩家</span></ToggleGroupItem>
          <ToggleGroupItem value="count" className="px-3 data-[state=on]:bg-hk-green data-[state=on]:text-primary-foreground">Tile count <span className="font-zh">牌數</span></ToggleGroupItem>
        </ToggleGroup>

        <div className="min-h-0 flex-1 overflow-y-auto pr-1">
          {view === 'player' ? (
            <ul className="flex flex-col gap-3">
              {order.map((s) => {
                const p = g.players[s]
                return (
                  <li key={s} className="flex flex-col gap-2 border-b-2 border-dashed border-hk-green/25 pb-3 last:border-0">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase">
                      <span className="seal seal-green size-6 font-zh text-xs normal-case">{MJ.WIND_ZH[p.seatWind]}</span>
                      {seatName(g, s)}
                      <span className="font-normal normal-case text-muted-foreground">{p.discards.length} thrown</span>
                    </div>
                    {p.discards.length ? (
                      <div className="flex flex-wrap gap-1">
                        {p.discards.map((t, i) => (
                          <Tile key={i} tile={t} size="sm" last={last?.from === s && i === p.discards.length - 1} />
                        ))}
                      </div>
                    ) : <span className="text-xs text-muted-foreground/70">Nothing yet</span>}
                  </li>
                )
              })}
            </ul>
          ) : <TileCount g={g} />}
        </div>
      </DialogContent>
    </Dialog>
  )
}

const SUITS: { zh: string; en: string; from: number; to: number }[] = [
  { zh: '萬', en: 'Characters', from: 0, to: 9 },
  { zh: '筒', en: 'Dots', from: 9, to: 18 },
  { zh: '索', en: 'Bamboo', from: 18, to: 27 },
  { zh: '字', en: 'Honors', from: 27, to: 34 },
]

function TileCount({ g }: { g: GameState }) {
  const seen = new Array(34).fill(0)
  const add = (t: number) => { if (t < 34) seen[t]++ }
  g.players[HUMAN].hand.forEach(add)
  for (const p of g.players) {
    p.discards.forEach(add)
    for (const m of p.melds) m.tiles.forEach(add)
  }
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">
        Dots show how many of the 4 copies you can see: thrown, in someone's sets, or in your hand. When all 4 are seen, nobody can draw or claim that tile.
      </p>
      {SUITS.map((s) => (
        <section key={s.zh} className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase">
            <span className="font-zh text-sm">{s.zh}</span> {s.en}
          </h3>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: s.to - s.from }, (_, i) => s.from + i).map((k) => {
              const n = Math.min(4, seen[k])
              const name = MJ.tileName(k)
              return (
                <div key={k} className={cn('flex flex-col items-center gap-1', n === 4 && 'opacity-40')}
                  aria-label={`${name.en}: ${n} of 4 seen`}>
                  <Tile tile={k} size="sm" />
                  <span className="flex gap-px" aria-hidden>
                    {[0, 1, 2, 3].map((d) => (
                      <span key={d} className={cn('size-1.5 rounded-full border border-hk-green/60', d < n && 'bg-hk-green')} />
                    ))}
                  </span>
                </div>
              )
            })}
          </div>
        </section>
      ))}
    </div>
  )
}
