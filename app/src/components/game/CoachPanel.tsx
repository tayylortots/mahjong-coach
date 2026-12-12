import { useEffect, useRef } from 'react'
import { ChevronDown } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'
import { MJ } from '@/lib/mj'
import type { GameController } from '@/lib/game'
import { RichText } from './RichText'

const tone = {
  tip: 'border-2 border-ink bg-card',
  good: 'border-2 border-ink bg-card',
  warn: 'border-2 border-ink bg-card',
  event: 'px-1 py-0 font-mono text-[11px] text-muted-foreground',
}

// Tone shows in the label text instead of a colored edge.
export function ToneLabel({ tone: t }: { tone: string }) {
  const label = t === 'warn' ? 'Heads up' : t === 'good' ? 'Nice!' : 'Coach'
  const color = t === 'warn' ? 'bg-coach-warn' : t === 'good' ? 'bg-coach-good' : 'bg-ink'
  return <span className={cn('mb-1.5 block w-fit px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-background', color)}>{label}</span>
}

export function CoachLog({ c, className }: { c: GameController; className?: string }) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [c.messages.length])
  return (
    <div className={cn('flex flex-col gap-2 overflow-y-auto px-4 py-3', className)} aria-live="polite">
      {c.messages.map((m) => (
        <div key={m.id} className={cn('px-3 py-2 text-sm', tone[m.tone])}>
          {m.tone !== 'event' && <ToneLabel tone={m.tone} />}
          <RichText text={m.text} />
          {m.aside && <span className="mt-1 block text-xs text-muted-foreground"><RichText text={m.aside} /></span>}
        </div>
      ))}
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

export function ScoringGuide() {
  const F = MJ.DEFAULT_FAAN, H = MJ.HAND
  const rows: [[string, string], number | string][] = Object.keys(F)
    .map((k) => [H[k], F[k]] as [[string, string], number])
    .sort((a, b) => a[1] - b[1])
  rows.push([H.allHonors, 'Limit'], [H.thirteenOrphans, 'Limit'])
  return (
    <Collapsible className="border-t-2 border-ink px-4 py-2 text-sm">
      <CollapsibleTrigger className="group flex min-h-9 w-full items-center justify-between font-display font-extrabold uppercase">
        <span>Scoring guide <span className="font-zh">番數</span></span>
        <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <table className="mb-2 w-full">
          <tbody>
            {rows.map(([n, f]) => (
              <tr key={n[0]} className="border-b border-ink/20 last:border-0">
                <td className="py-1"><span className="font-zh">{n[0]}</span> {n[1]}</td>
                <td className="py-1 text-right font-mono text-xs">{f}{typeof f === 'number' ? ' faan' : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </CollapsibleContent>
    </Collapsible>
  )
}

// Desktop: a side panel next to the table, like a chat beside an artifact.
export function CoachPanel({ c }: { c: GameController }) {
  return (
    <aside aria-label="Coach" className="sticky top-4 flex h-[calc(100vh-7rem)] min-h-[420px] flex-col border-2 border-ink bg-background shadow-hard max-lg:hidden">
      <div className="flex items-center justify-between border-b-2 border-ink px-4 py-3 text-white" style={{ background: 'var(--hk-teal)' }}>
        <h2 className="text-xl uppercase">Coach</h2>
        <HintSwitch c={c} />
      </div>
      <CoachLog c={c} className="flex-1" />
      <ScoringGuide />
    </aside>
  )
}
