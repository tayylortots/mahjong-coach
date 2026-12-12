import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { MJ, type Tile as TileKind } from '@/lib/mj'
import { HUMAN, type GameController } from '@/lib/game'
import { Tile } from './Tile'
import { Melds } from './Melds'
import { RichText } from './RichText'
import { ToneLabel } from './CoachPanel'


export function HandArea({ c }: { c: GameController }) {
  const g = c.game!
  const p = g.players[HUMAN]
  const pending = c.pending
  const myTurn = g.phase === 'discard' && g.turn === HUMAN && pending?.kind === 'turn'

  // Sorted hand with the freshly drawn tile set apart on the right.
  const hand = MJ.sortTiles(p.hand)
  let drawn: TileKind | null = null
  if (myTurn && g.lastDrawn != null && hand.includes(g.lastDrawn)) {
    drawn = g.lastDrawn
    hand.splice(hand.indexOf(drawn), 1)
  }
  const showHint = c.hints && myTurn && c.suggestion != null
  let markedHint = drawn !== null && drawn === c.suggestion
  let markedSel = drawn !== null && drawn === c.selected
  const tiles = hand.map((t, i) => {
    const sug = showHint && t === c.suggestion && !markedHint
    if (sug) markedHint = true
    const sel = t === c.selected && !markedSel
    if (sel) markedSel = true
    return <Tile key={i} tile={t} size="md" suggested={sug} selected={sel} onClick={myTurn ? () => c.select(t) : undefined} />
  })
  const tip = c.lastTip

  return (
    <div className={cn('border-2 border-ink bg-card p-2 sm:p-3', myTurn ? 'shadow-[5px_5px_0_0_var(--turn)]' : 'shadow-hard-sm')}>
      <h2 className="flex flex-wrap items-baseline gap-x-2 text-sm uppercase">
        <span className="font-zh">{MJ.WIND_ZH[p.seatWind]}</span> You
        <span className="font-mono text-[11px] font-medium normal-case text-muted-foreground">Seat wind {MJ.WIND_EN[p.seatWind]}</span>
      </h2>
      <Melds p={p} reveal />

      {/* Phones: newest coach tip pinned above the hand while it's your move */}
      {pending && tip && (
        <div className="mt-3 border-2 border-ink bg-muted px-3 py-2 text-sm lg:hidden">
          <ToneLabel tone={tip.tone} />
          <RichText text={tip.text} />
        </div>
      )}

      <div className="flex flex-wrap items-end gap-x-[3px] gap-y-5 pt-5">
        {tiles}
        {drawn !== null && (
          <>
            <span className="w-3" />
            <Tile tile={drawn} size="md" suggested={showHint && drawn === c.suggestion} selected={drawn === c.selected} onClick={() => c.select(drawn!)} />
          </>
        )}
      </div>
      <Actions c={c} />
    </div>
  )
}

function Actions({ c }: { c: GameController }) {
  const g = c.game!
  const pending = c.pending
  const zh = (t: TileKind) => MJ.tileName(t).zh
  let body: React.ReactNode = null
  if (!pending) {
    body = g.phase !== 'end' && <span className="font-mono text-xs text-muted-foreground">Waiting for the other players…</span>
  } else if (pending.kind === 'turn') {
    const o = pending.opts
    body = (
      <>
        {o.win?.allowed && (
          <Button className="bg-coach-good text-white hover:bg-coach-good/90" size="lg" onClick={() => c.answerTurn({ type: 'win' })}>
            Win 食糊 · {o.win.faan} faan
          </Button>
        )}
        {o.kongs.map((k) => (
          <Button key={k.tile} variant="outline" size="lg" onClick={() => c.answerTurn({ type: 'kong', tile: k.tile })}>
            Kong 槓 {zh(k.tile)}
          </Button>
        ))}
        {c.selected != null ? (
          <>
            <Button size="lg" onClick={() => c.answerTurn({ type: 'discard', tile: c.selected! })}>
              Discard {zh(c.selected)} {MJ.tileName(c.selected).en}
            </Button>
            <span className="font-mono text-xs text-muted-foreground">or tap it again</span>
          </>
        ) : (
          <span className="font-mono text-xs text-muted-foreground">Tap a tile to pick your discard.</span>
        )}
      </>
    )
  } else {
    const o = pending.opts
    const t = g.lastDiscard!.tile
    body = (
      <>
        {o.win && (
          <Button className="bg-coach-good text-white hover:bg-coach-good/90" size="lg" onClick={() => c.answerClaim({ type: 'win' })}>
            Win 食糊 · {o.win.faan} faan
          </Button>
        )}
        {o.kong && <Button variant="outline" size="lg" onClick={() => c.answerClaim({ type: 'kong' })}>Kong 槓</Button>}
        {o.pong && <Button variant="outline" size="lg" onClick={() => c.answerClaim({ type: 'pong' })}>Pong 碰</Button>}
        {o.chows.map((ch, i) => (
          <Button key={i} variant="outline" size="lg" onClick={() => c.answerClaim({ type: 'chow', chow: ch })}>
            Chow 上 {MJ.sortTiles([...ch, t]).map(zh).join('')}
          </Button>
        ))}
        <Button variant="secondary" size="lg" onClick={() => c.answerClaim({ type: 'pass' })}>Pass 過</Button>
      </>
    )
  }
  return <div className="mt-3 flex min-h-11 flex-wrap items-center gap-2 [&_button]:min-h-11">{body}</div>
}
