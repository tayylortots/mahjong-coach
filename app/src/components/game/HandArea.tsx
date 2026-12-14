import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { MJ, type Tile as TileKind } from '@/lib/mj'
import { HUMAN, type GameController } from '@/lib/game'
import { Tile } from './Tile'
import { FlowerTray, Melds } from './Melds'
import { RichText } from './RichText'
import { ToneLabel } from './CoachPanel'


/** The tiles a claim would make, inside its button. The discard being taken gets the red outline. */
function SetTiles({ tiles, taken }: { tiles: number[]; taken?: number }) {
  const mark = taken == null ? -1 : tiles.indexOf(taken)
  return (
    <span className="flex gap-px" aria-hidden>
      {tiles.map((x, i) => <Tile key={i} tile={x} size="xs" last={i === mark} />)}
    </span>
  )
}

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
    <div className={cn('sign relative flex flex-col gap-3 bg-card p-3 sm:p-4', myTurn && 'sign-red')}>
      {myTurn && <span className="seal seal-stamp absolute -top-3 -right-3 z-10 size-11 font-zh text-xs font-bold">到你</span>}
      <h2 className="flex flex-wrap items-center gap-2 pr-8 text-sm uppercase">
        <span key={p.seatWind} className="seal seal-green seal-stamp size-7 font-zh text-sm font-bold normal-case">{MJ.WIND_ZH[p.seatWind]}</span> You
        <span className="font-sans text-xs font-normal normal-case text-muted-foreground">Seat wind {MJ.WIND_EN[p.seatWind]}</span>
        {g.dealer === HUMAN && <span className="rounded-full bg-hk-red px-2 py-0.5 font-sans text-[10px] font-bold normal-case text-[#fbf6ea]">Dealer <span className="font-zh">莊</span></span>}
      </h2>

      {/* Phones: newest coach tip pinned above the hand while it's your move */}
      {pending && tip && (
        <div className="border-y-2 border-dashed border-hk-green/40 py-2 text-sm lg:text-[13px] xl:hidden">
          <ToneLabel tone={tip.tone} />
          <RichText text={tip.text} tiles glossary />
        </div>
      )}

      <div className="flex flex-wrap items-end gap-x-1 gap-y-6 pt-2">
        {tiles}
        {drawn !== null && (
          <>
            <span className="w-2" aria-hidden />
            <Tile tile={drawn} size="md" suggested={showHint && drawn === c.suggestion} selected={drawn === c.selected} onClick={() => c.select(drawn!)} />
          </>
        )}
      </div>
      {/* One row under the hand: your called sets and flowers on the left, actions on the right */}
      <Actions c={c} flowers={<><Melds p={p} reveal className="" /><FlowerTray p={p} /></>} />
    </div>
  )
}

function Actions({ c, flowers }: { c: GameController; flowers?: React.ReactNode }) {
  const g = c.game!
  const pending = c.pending
  const zh = (t: TileKind) => MJ.tileName(t).zh
  let body: React.ReactNode = null
  if (!pending) {
    body = g.phase !== 'end' && <span className="inline-flex items-baseline text-xs text-muted-foreground/70" role="status">
      Waiting for the other players
      <span className="wait-dots ml-px" aria-hidden><span>.</span><span>.</span><span>.</span></span>
    </span>
  } else if (pending.kind === 'turn') {
    const o = pending.opts
    body = (
      <>
        {o.win?.allowed && (
          <Button className="bg-hk-red hover:bg-hk-red/90 [--primary:var(--hk-red)]" size="lg" onClick={() => c.answerTurn({ type: 'win' })}>
            Win 食糊 · {o.win.faan} faan
          </Button>
        )}
        {o.kongs.map((k) => (
          <Button key={k.tile} variant="outline" size="lg" className="gap-2" aria-label={`Kong 槓: four ${MJ.tileName(k.tile).en}`}
            onClick={() => c.answerTurn({ type: 'kong', tile: k.tile })}>
            Kong 槓 <SetTiles tiles={[k.tile, k.tile, k.tile, k.tile]} />
          </Button>
        ))}
        {c.selected == null && <span className="text-xs text-muted-foreground/70">Select a tile</span>}
        <Button size="lg" disabled={c.selected == null} onClick={() => c.selected != null && c.answerTurn({ type: 'discard', tile: c.selected })}
          className="disabled:opacity-40">
          {c.selected != null ? <>Discard {zh(c.selected)} {MJ.tileName(c.selected).en}</> : 'Discard'}
        </Button>
      </>
    )
  } else {
    const o = pending.opts
    const t = g.lastDiscard!.tile
    body = (
      <>
        {o.win && (
          <Button className="bg-hk-red hover:bg-hk-red/90 [--primary:var(--hk-red)]" size="lg" onClick={() => c.answerClaim({ type: 'win' })}>
            Win 食糊 · {o.win.faan} faan
          </Button>
        )}
        {o.kong && (
          <Button variant="outline" size="lg" className="gap-2" aria-label={`Kong 槓: four ${MJ.tileName(t).en}`} onClick={() => c.answerClaim({ type: 'kong' })}>
            Kong 槓 <SetTiles tiles={[t, t, t, t]} taken={t} />
          </Button>
        )}
        {o.pong && (
          <Button variant="outline" size="lg" className="gap-2" aria-label={`Pong 碰: three ${MJ.tileName(t).en}`} onClick={() => c.answerClaim({ type: 'pong' })}>
            Pong 碰 <SetTiles tiles={[t, t, t]} taken={t} />
          </Button>
        )}
        {o.chows.map((ch, i) => {
          const run = MJ.sortTiles([...ch, t])
          return (
            <Button key={i} variant="outline" size="lg" className="gap-2" aria-label={`Chow 上: ${run.map((x) => MJ.tileName(x).en).join(', ')}`}
              onClick={() => c.answerClaim({ type: 'chow', chow: ch })}>
              Chow 上 <SetTiles tiles={run} taken={t} />
            </Button>
          )
        })}
        <Button variant="secondary" size="lg" onClick={() => c.answerClaim({ type: 'pass' })}>Pass 過</Button>
      </>
    )
  }
  return (
    <div className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-3">
      <div className="flex flex-wrap items-center gap-2 empty:hidden">{flowers}</div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-3 [&_button]:min-h-11">{body}</div>
    </div>
  )
}
