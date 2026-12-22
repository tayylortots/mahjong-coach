import { ClearChat } from './AiTrust'
import { askCoach, STARTERS, type ChatSession } from '@/lib/coach'
import { cn } from '@/lib/utils'
import { CoachLog, ScoringButton } from './CoachPanel'
import { ChatInput } from './ChatInput'

/** A standalone Q&A chat with the coach, shown in the center column. */
export function ChatView({ c }: { c: ChatSession }) {
  const ask = (q: string) => {
    if (c.title === 'New question') c.setTitle(q.length > 40 ? q.slice(0, 40) + '…' : q)
    void askCoach(c, q, undefined, { suggest: true })
  }
  const empty = !c.messages.length
  const last = c.messages[c.messages.length - 1]
  const next = !c.thinking && last?.tone === 'answer' && !last.pending && !last.error ? last.followups ?? [] : []
  const chip = 'rounded-full border-2 border-hk-green px-3 py-2 text-sm font-semibold text-hk-green hover:bg-hk-green hover:text-on-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red'
  return (
    <section aria-label="Ask the coach" className="sign mx-auto flex h-[calc(100dvh-8rem)] min-h-[460px] w-full max-w-3xl flex-col bg-card lg:h-full lg:min-h-0">
      <div className="m-1 flex items-baseline gap-2 bg-hk-green px-4 py-3 text-on-accent">
        <h2 className="flex items-baseline gap-2 text-lg uppercase"><span className="font-serif text-2xl font-black normal-case">問答</span>Ask the coach</h2>
        <ClearChat conv={c} className="ml-auto self-center text-on-accent hover:bg-[#fbf6ea]/15 hover:text-on-accent" />
      </div>
      <CoachLog c={c} className="flex-1 px-5">
        {empty && (
          <div className="m-auto flex max-w-md flex-col items-center gap-4 py-8 text-center">
            <span className="seal size-20 font-serif text-4xl font-black">問</span>
            <p className="text-muted-foreground">Ask anything about Hong Kong mahjong: rules, scoring, strategy, etiquette.</p>
            <div className="flex flex-wrap justify-center gap-2">
              {STARTERS.map((q) => (
                <button key={q} type="button" onClick={() => ask(q)} className={chip}>{q}</button>
              ))}
            </div>
          </div>
        )}
        {next.length > 0 && (
          <div className="msg-in flex flex-col gap-2" aria-label="Suggested questions">
            <span className="text-xs font-semibold text-muted-foreground">You could also ask <span className="font-zh">你可以再問</span></span>
            <div className="flex flex-wrap gap-2">
              {next.map((q) => <button key={q} type="button" onClick={() => ask(q)} className={cn(chip, 'text-left')}>{q}</button>)}
            </div>
          </div>
        )}
      </CoachLog>
      <ChatInput conv={c} onAsk={ask} placeholder="Ask a question about mahjong…" leading={<ScoringButton />} />
    </section>
  )
}
