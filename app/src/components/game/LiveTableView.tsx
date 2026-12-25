import { useState, useSyncExternalStore } from 'react'
import { Plus, RotateCcw, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { MJ, type Tile as T } from '@/lib/mj'
import { tileLabel } from '@/lib/game'
import type { LiveTable, MeldType, Target } from '@/lib/live'
import { askCoach } from '@/lib/coach'
import { cn } from '@/lib/utils'
import { spokenTile, Tile } from './Tile'
import { CoachLog } from './CoachPanel'
import { ChatInput } from './ChatInput'
import { ClearChat } from './AiTrust'

const on = 'data-[state=on]:bg-hk-green data-[state=on]:text-primary-foreground'
const SUITS: { name: string; zh: string; tiles: T[] }[] = [
  { name: 'Characters', zh: '萬', tiles: [0, 1, 2, 3, 4, 5, 6, 7, 8] },
  { name: 'Dots', zh: '筒', tiles: [9, 10, 11, 12, 13, 14, 15, 16, 17] },
  { name: 'Bamboo', zh: '索', tiles: [18, 19, 20, 21, 22, 23, 24, 25, 26] },
  { name: 'Honors', zh: '字', tiles: [27, 28, 29, 30, 31, 32, 33] },
  { name: 'Flowers', zh: '花', tiles: [34, 35, 36, 37, 38, 39, 40, 41] },
]
const MELD: Record<MeldType, string> = { pong: 'Pong 碰', chow: 'Chow 上', kong: 'Kong 槓' }

function Inline({ tiles }: { tiles: T[] }) {
  return <span className="inline-flex flex-wrap items-center gap-1 align-middle">{tiles.map((k, i) => <Tile key={i} tile={k} size="inline" />)}</span>
}

function WindPicker({ label, zh, value, onChange }: { label: string; zh: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold text-hk-green">{label} <span className="font-zh">{zh}</span></span>
      <ToggleGroup type="single" variant="outline" value={String(value)} onValueChange={(v) => v && onChange(Number(v))}>
        {MJ.WIND_ZH.map((w, i) => (
          <ToggleGroupItem key={i} value={String(i)} aria-label={MJ.WIND_EN[i]} title={MJ.WIND_EN[i]} className={cn('min-w-10 px-2 font-zh text-base font-bold', on)}>{w}</ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

/** The coach's read of the hand right now: the main output of the Live table. */
function Advice({ t, sel }: { t: LiveTable; sel: T | null }) {
  const phase = t.phase
  if (phase === 'setup') {
    return (
      <div className="flex flex-col gap-2">
        <p className="font-semibold">Tap in your tiles below: {t.hand.length} of {t.expected}.</p>
        <p className="text-sm text-muted-foreground">Dealer? Add your 14th tile too and I'll suggest a discard. Flowers go to the side automatically.</p>
      </div>
    )
  }
  if (phase === 'over') {
    return <p className="font-semibold text-hk-red">That's {t.hand.length} tiles, more than a hand holds ({t.expected + 1} at most). Tap a tile in your hand and remove it, or add a called set.</p>
  }
  if (phase === 'waiting') {
    const st = t.status()!
    return (
      <div className="flex flex-col gap-2">
        <p className="text-lg font-bold">You're {MJ.awayText(t.away)}.</p>
        {st.waits.length > 0 ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">Wins with: {st.waits.map((w, i) => (
            <span key={i} className="inline-flex items-center gap-1 whitespace-nowrap"><Tile tile={w.tile} size="inline" /> {w.faan} 番{w.faan < t.rules.minFaan ? <span className="text-hk-red"> (below the {t.rules.minFaan} minimum)</span> : null}</span>
          ))}</p>
        ) : st.useful.tiles.length > 0 && (
          <p className="text-sm">Tiles that help: <Inline tiles={st.useful.tiles} /> <span className="text-muted-foreground">({st.useful.total} still unseen)</span></p>
        )}
        <p className="text-sm text-muted-foreground">When you draw, tap the tile. If you pong or chow, tap <b>+ set</b> below.</p>
      </div>
    )
  }
  // Your move
  if (t.complete) return <WinScore t={t} />
  if (!t.hints) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-lg font-bold">Your move. You're {MJ.awayText(t.away)}.</p>
        <p className="text-sm text-muted-foreground">Hints are off. Pick a tile in your hand to discard, or turn on <b>Show hints</b> for my pick.</p>
      </div>
    )
  }
  const a = t.advice()!
  const best = a.tile
  const others = a.ranked.slice(1, 3)
  if (t.guessFirst && t.guess === null) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-lg font-bold">Your move. Which tile would you discard?</p>
        <p className="text-sm text-muted-foreground">Tap it in your hand, then I'll show what I'd pick.</p>
      </div>
    )
  }
  const g = t.guess
  const agree = g !== null && (g === best || a.ranked.find((r) => r.tile === g)?.shanten === a.ranked[0].shanten && a.ranked.find((r) => r.tile === g)!.useful === a.ranked[0].useful)
  return (
    <div className="flex flex-col gap-2">
      {g !== null && (
        <p className={cn('font-bold', agree ? 'text-hk-green' : 'text-hk-red')}>
          {agree ? `Nice, ${g === best ? 'same pick as me' : 'that’s just as good as my pick'}!` : <>I'd keep <Inline tiles={[g]} /> and discard something else:</>}
        </p>
      )}
      <p className="flex flex-wrap items-center gap-2 text-lg font-bold">Discard <Tile tile={best} size="sm" /> <span className="text-base font-semibold">{tileLabel(best)}</span></p>
      <p className="text-sm">{a.text.replace(/^Discard [^.]*\.\s*/, '')}</p>
      {others.length > 0 && (
        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Also fine:</span>
          {others.map((r) => (
            <span key={r.tile} className="flex items-center gap-2"><Tile tile={r.tile} size="inline" /> leaves you {MJ.awayText(r.shanten)}, {r.useful} useful tiles out there</span>
          ))}
        </div>
      )}
      {sel !== null && sel !== best && g === null && <p className="text-sm text-muted-foreground">You've picked <Inline tiles={[sel]} />. Discard it if you like; it's your call.</p>}
    </div>
  )
}

function WinScore({ t }: { t: LiveTable }) {
  const s = t.score()
  return (
    <div className="flex flex-col gap-3">
      <p className="font-serif text-2xl font-black text-hk-red"><span lang="zh-Hant">食糊</span> <span className="font-sans text-lg">That's a winning hand!</span></p>
      <div className="flex flex-col gap-1">
        <span className="text-xs font-semibold text-hk-green">How did you win?</span>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="How did you win?">
          {([[true, 'Drew it myself', '自摸'], [false, "Someone's discard", '食出銃']] as const).map(([v, en, zh]) => (
            <Button key={en} size="lg" role="radio" aria-checked={t.selfDrawn === v} variant={t.selfDrawn === v ? 'default' : 'outline'} onClick={() => t.set('selfDrawn', v)}>
              {en} <span className="font-zh">{zh}</span>
            </Button>
          ))}
        </div>
      </div>
      {s && (
        <>
          <ul className="flex flex-col gap-1 text-sm">
            {s.items.map((i, n) => (
              <li key={n} className="flex items-baseline justify-between gap-3 border-b border-dashed border-hk-green/30 pb-1">
                <span><span className="font-zh font-bold">{i.zh}</span> {i.en}</span><span className="font-semibold">{i.faan} 番</span>
              </li>
            ))}
          </ul>
          <p className="flex items-baseline justify-between text-lg font-bold">
            <span>Total{s.limit ? ' (limit)' : ''}</span><span className="text-hk-red">{s.faan} 番</span>
          </p>
          <p className={cn('text-sm', s.faan >= t.rules.minFaan ? 'text-muted-foreground' : 'font-semibold text-hk-red')}>
            {s.faan >= t.rules.minFaan ? `${t.rules.minFaan ? `Meets the ${t.rules.minFaan} 番 minimum.` : 'Any complete hand wins at this table.'} House rules vary, so check how your table counts.`
              : `Below this table's ${t.rules.minFaan} 番 minimum, so it can't be declared here.`}
          </p>
        </>
      )}
    </div>
  )
}

export function LiveTableView({ t }: { t: LiveTable }) {
  useSyncExternalStore(t.subscribe, t.getVersion)
  const [target, setTarget] = useState<Target | 'meld'>('hand')
  const [meldType, setMeldType] = useState<MeldType>('pong')
  const [sel, setSel] = useState<T | null>(null)
  const hand = MJ.sortTiles(t.hand)
  const move = t.phase === 'move' && !t.complete
  const best = move && t.hints && (!t.guessFirst || t.guess !== null) ? t.advice()?.tile ?? null : null
  const selected = sel !== null && t.hand.includes(sel) ? sel : null

  const pick = (k: T) => {
    if (target === 'meld') { t.addMeld(meldType, k); setTarget('hand') }
    else t.add(k, target)
  }
  const tapHand = (k: T) => {
    setSel(selected === k ? null : k)
    if (move && t.guessFirst && t.guess === null) t.setGuess(k)
  }

  return (
    <div className="mx-auto grid w-full max-w-[1200px] gap-3 sm:gap-4 lg:gap-3 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:gap-4">
      <div className="flex min-w-0 flex-col gap-3 sm:gap-4 lg:gap-3 2xl:gap-4">
        {/* Table settings */}
        <section className="sign flex flex-col gap-3 p-3 sm:p-4" aria-label="Table settings">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="flex items-baseline gap-2 text-xl font-black text-hk-green"><span className="font-serif text-2xl text-hk-red" lang="zh-Hant">實戰</span>Live table</h2>
            <p className="text-sm text-muted-foreground">Playing a real game? Tap in your tiles and I'll suggest your move. Let the others at your table know you're using a coach.</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <WindPicker label="Your seat" zh="門風" value={t.seatWind} onChange={(v) => t.set('seatWind', v)} />
            <WindPicker label="Round" zh="圈風" value={t.roundWind} onChange={(v) => t.set('roundWind', v)} />
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold text-hk-green">Table rules</span>
              <ToggleGroup type="single" variant="outline" value={t.rulesId} onValueChange={(v) => v && t.set('rulesId', v)}>
                {Object.values(MJ.RULE_PRESETS).map((r) => (
                  <ToggleGroupItem key={r.id} value={r.id} title={r.blurb} className={cn('px-3', on)}>{r.name}</ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
            <div className="flex h-9 items-center gap-2">
              <Switch id="live-hints" checked={t.hints} onCheckedChange={(v) => t.set('hints', v)} />
              <Label htmlFor="live-hints" className="text-sm font-normal">Show hints</Label>
            </div>
            {t.hints && (
              <div className="flex h-9 items-center gap-2">
                <Switch id="live-guess" checked={t.guessFirst} onCheckedChange={(v) => t.setHintStyle(v ? 'guess' : 'show')} />
                <Label htmlFor="live-guess" className="text-sm font-normal">Guess first</Label>
              </div>
            )}
          </div>
        </section>

        {/* The coach's read */}
        <section className={cn('sign p-3 sm:p-4', t.phase === 'move' && 'sign-red')} aria-live="polite" aria-label="Coach's advice">
          <Advice t={t} sel={selected} />
        </section>

        {/* Your hand */}
        <section className="sign flex flex-col gap-3 p-3 sm:p-4" aria-label="Your hand">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-baseline gap-2 text-sm font-bold text-hk-green"><span className="font-zh">手牌</span>Your hand · {t.hand.length}</h3>
            <div className="flex gap-2">
              <Button size="lg" variant="ghost" onClick={() => t.undo()} disabled={!t.canUndo}><RotateCcw /> Undo</Button>
              <Button size="lg" variant="outline" onClick={() => { t.newHand(); setSel(null) }}>New hand <span className="font-zh">新一局</span></Button>
            </div>
          </div>
          <div className="flex min-h-[calc(var(--tile-h)+8px)] flex-wrap items-end gap-1 pt-2" translate="no">
            {hand.length ? hand.map((k, i) => (
              <Tile key={`${k}-${i}`} tile={k} size="md" selected={selected === k && hand.indexOf(k) === i} suggested={best === k && hand.indexOf(k) === i} onClick={() => tapHand(k)} />
            )) : <p className="self-center text-sm text-muted-foreground">No tiles yet.</p>}
          </div>
          {selected !== null && (
            <div className="flex flex-wrap items-center gap-2">
              {t.phase === 'move' && !t.complete && (
                <Button size="lg" onClick={() => { t.discard(selected); setSel(null) }}>Discard 打出 <Tile tile={selected} size="inline" /></Button>
              )}
              <Button size="lg" variant="outline" onClick={() => { t.removeFromHand(selected); setSel(null) }}>Remove (mis-tap)</Button>
            </div>
          )}
          {(t.melds.length > 0 || t.flowers.length > 0) && (
            <div className="flex flex-wrap items-center gap-3" translate="no">
              {t.melds.map((m, i) => (
                <span key={i} className="inline-flex items-center gap-1 rounded-md bg-hk-green/10 p-1">
                  {m.tiles.map((k, j) => <Tile key={j} tile={k} size="sm" />)}
                  <button type="button" aria-label={`Remove called ${m.type}`} onClick={() => t.removeMeld(i)} className="rounded p-1 text-muted-foreground hover:text-hk-red"><X className="size-4" /></button>
                </span>
              ))}
              {t.flowers.map((k) => (
                <button key={k} type="button" aria-label={`Remove ${tileLabel(k)}`} onClick={() => t.removeFlower(k)}><Tile tile={k} size="sm" /></button>
              ))}
            </div>
          )}
          {t.mine.length > 0 && (
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">Your discards: <Inline tiles={t.mine} /></p>
          )}
        </section>

        {/* Tile picker */}
        <section className="sign flex flex-col gap-3 p-3 sm:p-4" aria-label="Add tiles">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-hk-green">Tap to add to</span>
            <ToggleGroup type="single" variant="outline" value={target} onValueChange={(v) => v && setTarget(v as Target | 'meld')}>
              <ToggleGroupItem value="hand" className={cn('px-3', on)}>My hand <span className="font-zh">手牌</span></ToggleGroupItem>
              <ToggleGroupItem value="seen" className={cn('px-3', on)}><span>Seen<span className="max-sm:hidden"> on table</span></span> <span className="font-zh">已見</span></ToggleGroupItem>
              <ToggleGroupItem value="meld" className={cn('px-3', on)}><Plus /><span><span className="max-sm:hidden">Called </span>set</span></ToggleGroupItem>
            </ToggleGroup>
          </div>
          {target === 'meld' ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <ToggleGroup type="single" variant="outline" value={meldType} onValueChange={(v) => v && setMeldType(v as MeldType)}>
                {(Object.keys(MELD) as MeldType[]).map((m) => <ToggleGroupItem key={m} value={m} className={cn('px-3', on)}>{MELD[m]}</ToggleGroupItem>)}
              </ToggleGroup>
              <span className="text-muted-foreground">{meldType === 'chow' ? 'Tap the lowest tile of the run.' : 'Tap the tile.'} Tiles you hold move out of your hand.</span>
            </div>
          ) : target === 'seen' ? (
            <p className="text-sm text-muted-foreground">Tap tiles other players discard or show. It helps me know what's still out there.</p>
          ) : null}
          <div className="flex flex-col gap-2" translate="no">
            {SUITS.filter((s) => s.zh !== '花' || t.rules.flowers).map((s) => (
              <div key={s.zh} className="flex flex-wrap gap-1" role="group" aria-label={s.name}>
                {s.tiles.map((k) => {
                  const left = t.left(k)
                  const ok = target === 'meld' ? t.canMeld(meldType, k) : left > 0
                  return (
                    <button key={k} type="button" disabled={!ok} onClick={() => pick(k)}
                      aria-label={`${spokenTile(k)}${k < 34 ? `, ${left} left` : ''}`}
                      className="relative rounded-[4px] transition-transform hover:-translate-y-0.5 focus-visible:outline-3 focus-visible:outline-offset-1 focus-visible:outline-ring disabled:opacity-30 disabled:hover:translate-y-0">
                      <Tile tile={k} size="sm" />
                      {k < 34 && <span aria-hidden data-left={left} className="absolute -right-1 -bottom-1 rounded-full bg-hk-green px-1 text-[9px] font-bold leading-4 text-on-accent after:content-[attr(data-left)]" />}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
          {t.seen.length > 0 && (
            <div className="flex flex-col gap-1">
              <span className="text-xs text-muted-foreground">Seen on table ({t.seen.length}). Tap one to remove it.</span>
              <div className="flex flex-wrap gap-1" translate="no">
                {t.seen.map((k, i) => (
                  <button key={i} type="button" aria-label={`Remove seen ${tileLabel(k)}`} onClick={() => t.removeSeen(i)}><Tile tile={k} size="xs" /></button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Ask the coach about this real hand */}
      <section className="sign flex h-[420px] min-h-0 flex-col gap-0 overflow-hidden p-0 xl:sticky xl:top-0 xl:h-[calc(100dvh-140px)]" aria-label="Ask the coach">
        <div className="flex items-center gap-2 bg-hk-green px-4 py-1 text-on-accent">
          <h3 className="flex items-baseline gap-2 py-1"><span className="font-serif text-xl font-black">教練</span><span className="text-sm font-bold uppercase">Ask about this hand</span></h3>
          <ClearChat conv={t} className="ml-auto text-on-accent hover:bg-[#fbf6ea]/15 hover:text-on-accent" />
        </div>
        <CoachLog c={t} className="min-h-0 flex-1">
          {!t.messages.length && <p className="p-4 text-sm text-muted-foreground">Ask things like "Should I pong this?" or "Is going for one suit worth it?" I can see the tiles you've entered.</p>}
        </CoachLog>
        <ChatInput conv={t} onAsk={(q) => void askCoach(t, q, undefined, { live: t })} placeholder="Ask the coach…" />
      </section>
    </div>
  )
}
