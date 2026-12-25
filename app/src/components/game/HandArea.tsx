import { useRef, useState } from 'react'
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

/**
 * The characters printed on a set's tiles, run together as they appear in the button (dots, bamboo and the
 * white dragon are pictures), so a claim button's spoken name includes its visible text for voice control.
 */
const shown = (tiles: number[]) => {
  const zh = tiles.filter((t) => t < 9 || (t >= 27 && t <= 32)).map((t) => MJ.tileName(t).zh).join('')
  return zh ? ` ${zh}` : ''
}

export function HandArea({ c }: { c: GameController }) {
  const g = c.game!
  const p = g.players[HUMAN]
  const pending = c.pending
  const myTurn = g.phase === 'discard' && g.turn === HUMAN && pending?.kind === 'turn'

  // The hand in the player's own order (sorted until they rearrange), fresh draw set apart on the right.
  const hand = c.arranged(p.hand)
  let drawn: TileKind | null = null
  if (myTurn && g.lastDrawn != null && c.drawnPlacedAt !== g.wall.length && hand.includes(g.lastDrawn)) {
    drawn = g.lastDrawn
    hand.splice(hand.lastIndexOf(drawn), 1)
  }
  const list = drawn !== null ? [...hand, drawn] : hand
  const drawnIdx = drawn !== null ? list.length - 1 : -1
  // Stable keys (tile + which copy), so a dragged tile keeps its element while the others shift.
  const seen = new Map<number, number>()
  const keys = list.map((t, i) => { const n = (seen.get(t) ?? 0) + 1; seen.set(t, n); return i === drawnIdx ? `d${t}` : `${t}-${n}` })
  const latest = useRef({ list, keys, drawnIdx })
  latest.current = { list, keys, drawnIdx }

  // ---- Rearranging: drag with mouse or finger; a press without movement is still a click ----
  const rowRef = useRef<HTMLDivElement>(null)
  const drag = useRef<{ key: string; x0: number; y0: number; gx: number; gy: number; moved: boolean } | null>(null)
  const justDragged = useRef(false)
  const [dragKey, setDragKey] = useState<string | null>(null)
  const [off, setOff] = useState({ x: 0, y: 0 })
  const centre = (el: HTMLElement) => {
    const rr = rowRef.current!.getBoundingClientRect()
    return { x: rr.left + el.offsetLeft + el.offsetWidth / 2, y: rr.top + el.offsetTop + el.offsetHeight / 2 }
  }
  const moveTile = (from: number, to: number) => {
    const { list, drawnIdx } = latest.current
    if (drawnIdx >= 0 && from !== drawnIdx && to === drawnIdx) to = drawnIdx - 1 // the draw's spot stays the draw's
    if (from === to || to < 0) return
    const next = [...list]
    const [t] = next.splice(from, 1)
    next.splice(to, 0, t)
    const placedDraw = from === drawnIdx
    c.setArrangement(drawnIdx >= 0 && !placedDraw ? next.slice(0, -1) : next, placedDraw)
  }
  // Move and release are tracked on the window: the dragged tile's element moves in the page as it
  // changes places, which would drop pointer capture on the element itself.
  const onDown = (e: React.PointerEvent<HTMLElement>, key: string) => {
    if (e.button !== 0) return
    const c0 = centre(e.currentTarget)
    drag.current = { key, x0: e.clientX, y0: e.clientY, gx: e.clientX - c0.x, gy: e.clientY - c0.y, moved: false }
    const move = (ev: PointerEvent) => handlers.current.onMove(ev)
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); handlers.current.onUp() }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  const onMove = (e: PointerEvent) => {
    const d = drag.current, row = rowRef.current
    if (!d || !row) return
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return
      d.moved = true
      setDragKey(d.key)
    }
    // Move the tile to the nearest slot (by layout position, ignoring the dragged tile's own offset).
    const slots = [...row.querySelectorAll<HTMLElement>('[data-slot]')]
    let best = -1, bd = Infinity
    slots.forEach((el, i) => { const p0 = centre(el); const dd = Math.hypot(e.clientX - d.gx - p0.x, e.clientY - d.gy - p0.y); if (dd < bd) { bd = dd; best = i } })
    const from = latest.current.keys.indexOf(d.key)
    if (best >= 0 && from >= 0 && best !== from) moveTile(from, best)
    const el = row.querySelector<HTMLElement>(`[data-key="${d.key}"]`)
    if (el) { const p0 = centre(el); setOff({ x: e.clientX - d.gx - p0.x, y: e.clientY - d.gy - p0.y }) }
  }
  const onUp = () => {
    if (drag.current?.moved) { justDragged.current = true; setTimeout(() => { justDragged.current = false }, 0) }
    drag.current = null
    setDragKey(null)
    setOff({ x: 0, y: 0 })
  }
  const handlers = useRef({ onMove, onUp })
  handlers.current = { onMove, onUp }
  // Keyboard: Alt + left/right arrow moves the focused tile within the hand.
  const onKey = (e: React.KeyboardEvent, i: number, key: string) => {
    if (!e.altKey || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return
    e.preventDefault()
    const last = latest.current.drawnIdx >= 0 ? latest.current.drawnIdx - 1 : latest.current.list.length - 1
    moveTile(i, Math.max(0, Math.min(last, i + (e.key === 'ArrowLeft' ? -1 : 1))))
    requestAnimationFrame(() => rowRef.current?.querySelector<HTMLElement>(`[data-key="${key}"] button`)?.focus())
  }

  const showHint = c.hints && !c.guessFirst && myTurn && c.suggestion != null
  let markedHint = false
  let markedSel = false
  const tiles = list.map((t, i) => {
    const isDraw = i === drawnIdx
    // The coach's pick and the selection mark one copy: the draw first if it's that tile, else the first copy.
    const sug = showHint && t === c.suggestion && !markedHint && (isDraw || drawn !== c.suggestion)
    if (sug) markedHint = true
    const sel = t === c.selected && !markedSel && (isDraw || drawn !== c.selected)
    if (sel) markedSel = true
    const key = keys[i]
    const dragging = dragKey === key
    return (
      <span key={key} data-slot data-key={key}
        className={cn('relative inline-flex touch-none', isDraw && 'ml-2', dragging ? 'z-20 cursor-grabbing drop-shadow-lg' : 'cursor-grab')}
        style={dragging ? { transform: `translate(${off.x}px, ${off.y}px)` } : undefined}
        onPointerDown={(e) => onDown(e, key)}>
        <Tile tile={t} size="md" suggested={sug} selected={sel}
          onClick={myTurn ? () => { if (!justDragged.current) c.select(t) } : undefined}
          onKeyDown={myTurn && !isDraw ? (e) => onKey(e, i, key) : undefined} />
      </span>
    )
  })
  const tip = c.lastTip

  return (
    <div className={cn('sign relative flex flex-col gap-3 bg-card p-3 sm:p-4', myTurn && 'sign-red')}>
      {myTurn && <span className="seal seal-stamp absolute -top-3 -right-3 z-10 size-11 font-zh text-xs font-bold">到你</span>}
      <h2 className="flex flex-wrap items-center gap-2 pr-8 text-sm uppercase">
        <span key={p.seatWind} className="seal seal-green seal-stamp size-7 font-zh text-sm font-bold normal-case">{MJ.WIND_ZH[p.seatWind]}</span> You
        <span className="font-sans text-xs font-normal normal-case text-muted-foreground">Seat wind {MJ.WIND_EN[p.seatWind]}</span>
        {g.dealer === HUMAN && <span className="inline-flex h-5 items-center rounded-full bg-hk-red px-2 font-sans text-[10px] font-bold normal-case text-on-accent">Dealer <span className="font-zh">莊</span></span>}
        {c.arrangement && (
          <button type="button" onClick={() => c.setArrangement(null)}
            className="ml-auto inline-flex h-6 items-center rounded-full border-2 border-hk-green px-2 font-sans text-xs font-bold normal-case text-hk-green hover:bg-hk-green hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red">
            Sort <span className="font-zh">排序</span>
          </button>
        )}
      </h2>

      {/* Phones: newest coach tip pinned above the hand while it's your move */}
      {pending && tip && (
        <div className="border-y-2 border-dashed border-hk-green/40 py-2 text-sm lg:text-[13px] xl:hidden">
          <ToneLabel tone={tip.tone} />
          <RichText text={tip.text} tiles glossary />
        </div>
      )}

      <div ref={rowRef} className="relative flex flex-wrap items-end gap-x-1 gap-y-6 pt-2" aria-label="Your hand. Drag tiles to rearrange them.">
        {tiles}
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
    body = g.phase !== 'end' && <span className="inline-flex items-baseline text-xs text-muted-foreground" role="status">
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
          <Button key={k.tile} variant="outline" size="lg" className="gap-2" aria-label={`Kong 槓${shown([k.tile, k.tile, k.tile, k.tile])}, four ${MJ.tileName(k.tile).en}`}
            onClick={() => c.answerTurn({ type: 'kong', tile: k.tile })}>
            Kong 槓 <SetTiles tiles={[k.tile, k.tile, k.tile, k.tile]} />
          </Button>
        ))}
        {c.selected == null && <span className="text-xs text-muted-foreground">Select a tile</span>}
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
          <Button variant="outline" size="lg" className="gap-2" aria-label={`Kong 槓${shown([t, t, t, t])}, four ${MJ.tileName(t).en}`} onClick={() => c.answerClaim({ type: 'kong' })}>
            Kong 槓 <SetTiles tiles={[t, t, t, t]} taken={t} />
          </Button>
        )}
        {o.pong && (
          <Button variant="outline" size="lg" className="gap-2" aria-label={`Pong 碰${shown([t, t, t])}, three ${MJ.tileName(t).en}`} onClick={() => c.answerClaim({ type: 'pong' })}>
            Pong 碰 <SetTiles tiles={[t, t, t]} taken={t} />
          </Button>
        )}
        {o.chows.map((ch, i) => {
          const run = MJ.sortTiles([...ch, t])
          return (
            <Button key={i} variant="outline" size="lg" className="gap-2" aria-label={`Chow 上${shown(run)}, ${run.map((x) => MJ.tileName(x).en).join(', ')}`}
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
