import { useEffect, useRef } from 'react'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { MJ } from '@/lib/mj'
import type { GameController } from '@/lib/game'
import type { Conversation } from '@/lib/conversation'
import { askCoach } from '@/lib/coach'
import { ChatInput } from './ChatInput'
import { RichText } from './RichText'

const tone = {
  tip: 'border-b border-dashed border-hk-green/40 pb-3',
  good: 'border-b border-dashed border-hk-green/40 pb-3',
  warn: 'border-b border-dashed border-hk-green/40 pb-3',
  event: 'text-xs text-muted-foreground',
  answer: 'border-b border-dashed border-hk-green/40 pb-3',
  user: 'ml-8 self-end rounded-2xl rounded-br-sm bg-hk-green px-3 py-2 text-[#fbf6ea]',
}

// Tone shows in the label text instead of a colored edge.
export function ToneLabel({ tone: t }: { tone: string }) {
  const label = t === 'warn' ? 'Heads up' : t === 'good' ? 'Nice!' : t === 'answer' ? 'Coach' : 'Tip'
  const color = t === 'warn' ? 'text-coach-warn' : t === 'good' ? 'text-coach-good' : 'text-muted-foreground'
  const zh = t === 'warn' ? '注意' : t === 'good' ? '好嘢' : t === 'answer' ? '教練' : '提示'
  const box = t === 'warn' ? 'bg-hk-red text-[#fbf6ea]' : t === 'good' || t === 'answer' ? 'bg-hk-green text-[#fbf6ea]' : 'border-[1.5px] border-hk-green text-hk-green'
  void color
  return <span className={cn('mb-1.5 flex w-fit items-center gap-1 rounded-sm px-1.5 py-0.5 text-[11px] font-bold', box)}><span className="font-zh">{zh}</span>{label}</span>
}

export function CoachLog({ c, className, children }: { c: Conversation; className?: string; children?: React.ReactNode }) {
  const end = useRef<HTMLDivElement>(null)
  const last = c.messages[c.messages.length - 1]
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [c.messages.length, last?.text])
  return (
    <div className={cn('flex flex-col gap-3 overflow-y-auto px-4 py-3', className)} aria-live="polite">
      {c.messages.map((m) => (
        <div key={m.id} className={cn('text-sm [overflow-wrap:anywhere]', tone[m.tone])}>
          {m.tone !== 'event' && m.tone !== 'user' && <ToneLabel tone={m.tone} />}
          {m.pending && !m.text ? <span className="animate-pulse text-muted-foreground">Thinking…</span> : <span className={cn('whitespace-pre-wrap', m.error && 'text-muted-foreground')}><RichText text={m.text} /></span>}
          {m.aside && <span className="mt-1 block text-xs text-muted-foreground"><RichText text={m.aside} /></span>}
        </div>
      ))}
      {children}
      <div ref={end} />
    </div>
  )
}

export function HintSwitch({ c }: { c: GameController }) {
  return (
    <div className="flex items-center gap-2">
      <Switch id="hints" checked={c.hints} onCheckedChange={(v) => c.setHints(v)} />
      <Label htmlFor="hints" className="text-sm font-normal">Show hints</Label>
    </div>
  )
}

/** The faan table, opened from the 番 button beside the chat box. */
export function ScoringTable() {
  const F = MJ.DEFAULT_FAAN, H = MJ.HAND
  const rows: [[string, string], number | string][] = Object.keys(F)
    .map((k) => [H[k], F[k]] as [[string, string], number])
    .sort((a, b) => a[1] - b[1])
  rows.push([H.allHonors, 'Limit'], [H.thirteenOrphans, 'Limit'])
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map(([n, f]) => (
          <tr key={n[0]} className="border-b border-border/60 last:border-0">
            <td className="py-1.5"><span className="font-zh font-bold">{n[0]}</span> {n[1]}</td>
            <td className="py-1.5 text-right tabular-nums">{f}{typeof f === 'number' ? ' faan' : ''}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export function ScoringButton() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="Scoring guide" title="Scoring guide 番數"
          className="seal seal-green size-10 shrink-0 font-zh text-base font-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red">番</button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" sideOffset={10} className="sign w-80 bg-card p-3">
        <h3 className="mb-1 flex items-baseline gap-2 text-base text-hk-green"><span className="font-serif text-lg font-black">番數</span>Scoring guide</h3>
        <p className="mb-2 text-xs text-muted-foreground">Faan this app awards. House rules vary between real tables.</p>
        <div className="max-h-[50vh] overflow-y-auto pr-1"><ScoringTable /></div>
      </PopoverContent>
    </Popover>
  )
}

// Desktop: a side panel next to the table, like a chat beside an artifact.
export function CoachPanel({ c }: { c: GameController }) {
  return (
    <aside aria-label="Coach" className="sign flex h-full min-h-0 flex-col bg-card max-xl:hidden">
      <div className="m-1 flex items-center justify-between bg-hk-green px-3 py-2.5 text-[#fbf6ea] [&_label]:text-[#fbf6ea] [&_[role=switch]]:border-[#fbf6ea] [&_[role=switch][data-state=checked]]:bg-hk-red [&_[role=switch][data-state=unchecked]]:bg-hk-green-deep">
        <h2 className="flex items-baseline gap-2 text-lg uppercase"><span className="font-serif text-2xl font-black normal-case">教練</span>Coach</h2>
        <HintSwitch c={c} />
      </div>
      <CoachLog c={c} className="flex-1" />
      <ChatInput conv={c} onAsk={(q) => void askCoach(c, q, c)} placeholder="Ask about your hand, a rule, a move…" leading={<ScoringButton />} />
    </aside>
  )
}
