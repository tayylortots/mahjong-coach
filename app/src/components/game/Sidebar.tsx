import { MessageCircleQuestion, Plus, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import type { Session, Sessions } from '@/lib/sessions'
import { HUMAN, seatName } from '@/lib/game'

function gameStatus(s: Extract<Session, { kind: 'game' }>) {
  const g = s.c.game
  if (!g) return ''
  if (g.phase !== 'end') return s.c.pending ? 'Your move' : 'Playing'
  const r = g.result!
  if (r.type === 'draw') return 'Draw'
  return r.seat === HUMAN ? 'You won' : `${seatName(g, r.seat)} won`
}

/** Left nav, like the chat list in Claude: games to play and questions to ask. */
export function Sidebar({ s, onNewGame, rules, onPick, className }: {
  s: Sessions; onNewGame: () => void; rules?: React.ReactNode; onPick?: () => void; className?: string
}) {
  const games = s.list.filter((x) => x.kind === 'game') as Extract<Session, { kind: 'game' }>[]
  const chats = s.list.filter((x) => x.kind === 'chat') as Extract<Session, { kind: 'chat' }>[]
  const item = (id: number, title: React.ReactNode, sub: React.ReactNode, hot = false) => (
    <li key={id} className="group relative">
      <button
        type="button"
        onClick={() => { s.select(id); onPick?.() }}
        aria-current={s.activeId === id ? 'page' : undefined}
        className={cn(
          'flex w-full flex-col items-start rounded-md px-2.5 py-2 pr-8 text-left text-sm hover:bg-hk-green/10 focus-visible:outline-2 focus-visible:outline-hk-red',
          s.activeId === id && 'bg-hk-green text-[#fbf6ea] hover:bg-hk-green',
        )}
      >
        <span className="w-full truncate font-semibold">{title}</span>
        <span className={cn('text-xs', s.activeId === id ? 'text-[#fbf6ea]/80' : hot ? 'font-semibold text-hk-red' : 'text-muted-foreground')}>{sub}</span>
      </button>
      <button
        type="button"
        onClick={() => s.remove(id)}
        aria-label="Close"
        className={cn('absolute top-2 right-1.5 rounded p-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100', s.activeId === id ? 'text-[#fbf6ea]' : 'text-muted-foreground')}
      >
        <X className="size-3.5" />
      </button>
    </li>
  )
  return (
    <nav aria-label="Games and questions" className={cn('flex flex-col gap-4', className)}>
      <div className="flex flex-col gap-2.5">
        <Button size="lg" className="w-full bg-hk-red hover:bg-hk-red/90 [--primary:var(--hk-red)]" onClick={() => { onNewGame(); onPick?.() }}>
          <Plus /> New game <span className="font-zh">開局</span>
        </Button>
        {rules}
        <Button size="lg" variant="outline" className="w-full" onClick={() => { s.newChat(); onPick?.() }}>
          <MessageCircleQuestion /> Ask a question <span className="font-zh">問</span>
        </Button>
      </div>
      <section>
        <h2 className="mb-1 flex items-baseline gap-2 border-b-2 border-hk-green pb-1 text-sm text-hk-green"><span className="font-zh">牌局</span>Games</h2>
        {games.length ? <ul className="flex flex-col gap-0.5">{games.map((g) => {
          const st = gameStatus(g)
          return item(g.id, `Game ${g.n} · ${g.c.game?.rules.name ?? ''}`, st, st === 'Your move')
        })}</ul> : <p className="px-2 text-xs text-muted-foreground">No games yet.</p>}
      </section>
      <section>
        <h2 className="mb-1 flex items-baseline gap-2 border-b-2 border-hk-green pb-1 text-sm text-hk-green"><span className="font-zh">問答</span>Questions</h2>
        {chats.length ? <ul className="flex flex-col gap-0.5">{chats.map((c) => item(c.id, c.c.title, `${c.c.messages.filter((m) => m.tone === 'user').length} asked`))}</ul>
          : <p className="px-2 text-xs text-muted-foreground">Ask the coach about rules, scoring or strategy without playing.</p>}
      </section>
    </nav>
  )
}
