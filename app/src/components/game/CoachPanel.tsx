import { AiAnswerFooter } from './AiTrust'
import { Button } from '@/components/ui/button'
import { useEffect, useRef , useId } from 'react'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import type { GameController } from '@/lib/game'
import type { Conversation } from '@/lib/conversation'
import { askCoach } from '@/lib/coach'
import { ChatInput } from './ChatInput'
import { RichText } from './RichText'
import { ScoringTable } from './ScoringTable'

const tone = {
  tip: 'border-b border-dashed border-hk-green/40 pb-3',
  good: 'border-b border-dashed border-hk-green/40 pb-3',
  warn: 'border-b border-dashed border-hk-green/40 pb-3',
  event: 'text-xs text-muted-foreground',
  answer: 'border-b border-dashed border-hk-green/40 pb-3',
  user: 'ml-8 self-end rounded-2xl rounded-br-sm bg-hk-green px-3 py-2 text-on-accent',
}

// Tone shows in the label text instead of a colored edge.
export function ToneLabel({ tone: t }: { tone: string }) {
  const label = t === 'warn' ? 'Heads up' : t === 'good' ? 'Nice!' : t === 'answer' ? 'Coach' : 'Tip'
  const color = t === 'warn' ? 'text-coach-warn' : t === 'good' ? 'text-coach-good' : 'text-muted-foreground'
  const zh = t === 'warn' ? '注意' : t === 'good' ? '好嘢' : t === 'answer' ? '教練' : '提示'
  const box = t === 'warn' ? 'bg-hk-red text-on-accent' : t === 'good' || t === 'answer' ? 'bg-hk-green text-on-accent' : 'border-[1.5px] border-hk-green text-hk-green'
  void color
  return <span className={cn('mb-2 flex h-5 w-fit items-center gap-1 rounded-sm px-2 text-[11px] font-bold', box)}><span className="font-zh">{zh}</span>{label}</span>
}

export function CoachLog({ c, className, children }: { c: Conversation; className?: string; children?: React.ReactNode }) {
  const end = useRef<HTMLDivElement>(null)
  const last = c.messages[c.messages.length - 1]
  // Messages already here when the log mounts (e.g. switching back to a game) don't animate; new ones do.
  const seen = useRef<Set<number> | null>(null)
  if (!seen.current) seen.current = new Set(c.messages.map((m) => m.id))
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [c.messages.length, last?.text])
  return (
    <div className={cn('flex flex-col gap-3 overflow-y-auto overflow-x-hidden px-4 py-3', className)} aria-live="polite">
      {c.messages.map((m) => (
        <div key={m.id} className={cn('relative text-sm [overflow-wrap:anywhere]', tone[m.tone], !seen.current!.has(m.id) && (m.tone === 'user' ? 'msg-in' : m.tone === 'event' ? 'msg-in' : 'msg-in msg-glow'))}>
          {m.tone !== 'event' && m.tone !== 'user' && <ToneLabel tone={m.tone} />}
          {m.pending && !m.text
            ? <span className="inline-flex items-baseline text-muted-foreground" role="status">Thinking<span className="wait-dots ml-px" aria-hidden><span>.</span><span>.</span><span>.</span></span></span>
            : <span className={cn('whitespace-pre-wrap', m.error && 'text-muted-foreground')}><RichText text={m.text} tiles glossary />{m.pending && <span className="stream-caret" aria-hidden />}</span>}
          {m.aside && <span className="mt-1 block text-xs text-muted-foreground"><RichText text={m.aside} tiles glossary /></span>}
          {m.actions?.length ? (
            <span className="mt-2 flex flex-wrap gap-2">
              {m.actions.map((a) => (
                <Button key={a.label} size="lg" variant="outline" onClick={() => { c.update(m.id, { actions: undefined }); a.run() }}>{a.label}</Button>
              ))}
            </span>
          ) : null}
          <AiAnswerFooter c={c} m={m} />
        </div>
      ))}
      {children}
      <div ref={end} />
    </div>
  )
}

export function HintSwitch({ c }: { c: GameController }) {
  // The panel appears twice (desktop side panel and phone drawer), so each copy needs its own ids for its labels.
  const id = useId()
  return (
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
      <div className="flex items-center gap-2">
        <Switch id={`${id}-hints`} checked={c.hints} onCheckedChange={(v) => c.setHints(v)} />
        <Label htmlFor={`${id}-hints`} className="text-sm font-normal">Show hints</Label>
      </div>
      {c.hints && (
        <div className="flex items-center gap-2">
          <Switch id={`${id}-guess`} checked={c.guessFirst} onCheckedChange={(v) => c.setHintStyle(v ? 'guess' : 'show')} />
          <Label htmlFor={`${id}-guess`} className="text-sm font-normal">Guess first</Label>
        </div>
      )}
    </div>
  )
}

export function ScoringButton() {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" aria-label="番 Scoring guide" title="Scoring guide 番數"
          className="flex h-10 shrink-0 items-center gap-2 rounded-full border-2 border-hk-green bg-background pr-3 pl-1 text-sm font-semibold text-hk-green transition-colors hover:bg-hk-green/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red">
          <span aria-hidden className="seal seal-green size-7 font-zh text-sm font-black">番</span>Scoring
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" sideOffset={10} className="sign w-[min(26rem,calc(100vw-1.5rem))] bg-card p-3">
        <h3 className="mb-1 flex items-baseline gap-2 text-base text-hk-green"><span className="font-serif text-lg font-black">番數</span>Scoring guide</h3>
        <p className="mb-2 text-xs text-muted-foreground"><RichText text="Faan this app awards for each pattern. House rules vary between real tables." glossary /></p>
        <div className="max-h-[60vh] overflow-y-auto pr-1"><ScoringTable /></div>
      </PopoverContent>
    </Popover>
  )
}

// Desktop: a side panel next to the table, like a chat beside an artifact.
export function CoachPanel({ c }: { c: GameController }) {
  return (
    <aside aria-label="Coach" className="sign flex h-full min-h-0 flex-col bg-card max-xl:hidden">
      <div className="m-1 flex items-center justify-between bg-hk-green px-3 py-3 text-on-accent [&_label]:text-on-accent [&_[role=switch]]:border-[#fbf6ea] [&_[role=switch][data-state=checked]]:bg-hk-red [&_[role=switch][data-state=unchecked]]:bg-hk-green-deep">
        <h2 className="flex shrink-0 items-baseline gap-2 whitespace-nowrap text-lg uppercase"><span className="font-serif text-2xl font-black normal-case">教練</span>Coach</h2>
        <HintSwitch c={c} />
      </div>
      <CoachLog c={c} className="flex-1" />
      <ChatInput conv={c} onAsk={(q) => void askCoach(c, q, c)} placeholder="Ask the coach…" leading={<ScoringButton />} />
    </aside>
  )
}
