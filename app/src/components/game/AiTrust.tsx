import { useState } from 'react'
import { ShieldCheck, ThumbsDown, ThumbsUp, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { answerNotice, sendFeedback, setAiPref, useAiPrefs } from '@/lib/aiPrefs'
import type { CoachMsg, Conversation } from '@/lib/conversation'
import { cn } from '@/lib/utils'

const on = 'data-[state=on]:bg-hk-green data-[state=on]:text-primary-foreground'

/** Shown once, before the player's first question to the AI: what is sent, and that it can be wrong. */
export function AiNotice({ conv }: { conv: Conversation }) {
  const { pending } = useAiPrefs()
  if (!pending || pending.conv !== conv) return null
  return (
    <div role="dialog" aria-labelledby="ai-notice-title" className="m-2 flex flex-col gap-2 rounded-md border-2 border-hk-green bg-card p-3 text-sm">
      <p id="ai-notice-title" className="flex items-center gap-2 font-bold text-hk-green"><ShieldCheck className="size-4" /> Before you ask</p>
      <p>Your question and the tiles on the table are sent to <b>Claude</b>, an AI made by Anthropic, so it can answer. Please don't include personal info.</p>
      <p className="text-muted-foreground">AI answers can be wrong. Tips during play come from the app's rules engine, not the AI.</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="lg" onClick={() => answerNotice(true)}>Got it, ask</Button>
        <Button size="lg" variant="outline" onClick={() => answerNotice(false)}>Not now</Button>
        <AiPrivacyDialog trigger={<button type="button" className="py-1 text-sm font-semibold text-hk-green underline underline-offset-4">More about AI &amp; privacy</button>} />
      </div>
    </div>
  )
}

/** Under each AI answer: where it came from, and a way to say it was wrong. */
export function AiAnswerFooter({ c, m }: { c: Conversation; m: CoachMsg }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [status, setStatus] = useState<'idle' | 'sent' | 'failed'>('idle')
  if (!m.ai || m.pending || m.error) return null
  const rate = async (rating: 'up' | 'down', text?: string) => {
    c.update(m.id, { rating })
    try { await sendFeedback({ rating, question: m.question ?? '', answer: m.text, note: text }); setStatus('sent') } catch { setStatus('failed') }
  }
  return (
    <div className="mt-2 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-flex h-5 items-center rounded-sm border border-hk-green/40 px-2 font-semibold text-hk-green">AI answer</span>
        <span>{m.checked ? 'Checked with the rules engine' : 'May contain mistakes'}</span>
        <span className="ml-auto flex items-center gap-1">
          {status === 'sent' ? <span>Thanks for the feedback!</span> : status === 'failed' ? <span>Couldn't send feedback here.</span> : (
            <>
              <button type="button" aria-label="Good answer" aria-pressed={m.rating === 'up'} onClick={() => void rate('up')}
                className={cn('grid size-8 place-items-center rounded-md hover:bg-hk-green/10', m.rating === 'up' && 'text-hk-green')}><ThumbsUp className="size-4" /></button>
              <button type="button" aria-label="Something's wrong with this answer" aria-pressed={m.rating === 'down'} onClick={() => setOpen(true)}
                className={cn('grid size-8 place-items-center rounded-md hover:bg-hk-red/10', m.rating === 'down' && 'text-hk-red')}><ThumbsDown className="size-4" /></button>
            </>
          )}
        </span>
      </div>
      {open && status === 'idle' && (
        <form className="flex flex-col gap-2 rounded-md border border-border bg-background p-2" onSubmit={(e) => { e.preventDefault(); setOpen(false); void rate('down', note.trim() || undefined) }}>
          <label htmlFor={`fb-${m.id}`} className="text-xs font-semibold">What was wrong? (optional)</label>
          <textarea id={`fb-${m.id}`} rows={2} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500}
            className="resize-none rounded-md border-2 border-border bg-card px-2 py-1 text-base outline-none focus:border-hk-green focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-hk-red sm:text-sm" />
          <p className="text-xs text-muted-foreground">Sends this question and answer to the app's developer, to fix mistakes.</p>
          <div className="flex gap-2">
            <Button size="lg" type="submit">Send feedback</Button>
            <Button size="lg" type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      )}
    </div>
  )
}

/** The player's controls over the AI chat, and a plain account of what leaves their device. */
export function AiPrivacyDialog({ trigger }: { trigger: React.ReactNode }) {
  const { prefs } = useAiPrefs()
  return (
    <Dialog>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-baseline gap-2"><span className="font-zh text-hk-red">私隱</span> AI &amp; privacy</DialogTitle>
          <DialogDescription className="text-left">How the coach uses AI, and what you can change.</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-4 text-sm">
          <section className="flex flex-col gap-3 rounded-md border-2 border-hk-green p-3">
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="ai-chat" className="flex flex-col items-start gap-1">
                <span className="font-bold">AI chat</span>
                <span className="font-normal text-muted-foreground">Ask the coach questions in your own words. The game, hints, Live table and scoring work without it.</span>
              </Label>
              <Switch id="ai-chat" checked={prefs.chat} onCheckedChange={(v) => setAiPref('chat', v)} />
            </div>
            <div className="flex flex-col gap-2">
              <span className="font-bold">AI answer length</span>
              <ToggleGroup type="single" variant="outline" value={prefs.detail} onValueChange={(v) => v && setAiPref('detail', v as 'short' | 'more')} className="self-start">
                <ToggleGroupItem value="short" className={cn('px-3', on)}>Short</ToggleGroupItem>
                <ToggleGroupItem value="more" className={cn('px-3', on)}>Explain more</ToggleGroupItem>
              </ToggleGroup>
            </div>
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="font-bold text-hk-green">Where advice comes from</h3>
            <p>Tips during play, suggested discards, "tiles from winning" and 番 scores come from the app's own <b>rules engine</b>, not from AI.</p>
            <p>Answers in the chat are written by <b>Claude</b>, an AI made by Anthropic. Claude looks up your hand and scoring with the rules engine, but it can still be wrong. Answers marked "Checked with the rules engine" used those lookups. House rules also vary from table to table.</p>
          </section>
          <section className="flex flex-col gap-2">
            <h3 className="font-bold text-hk-green">What leaves your device</h3>
            <ul className="flex list-disc flex-col gap-1 pl-5">
              <li><b>AI chat:</b> your question, earlier messages in that chat, and the tiles on the table are sent to Anthropic so Claude can answer. This app doesn't store them. <a className="font-semibold text-hk-green underline underline-offset-4" href="https://www.anthropic.com/legal/privacy" target="_blank" rel="noreferrer">Anthropic's privacy policy</a></li>
              <li><b>Feedback:</b> if you rate an answer, that question, answer and any note are sent to the app's developer.</li>
              <li><b>Visits:</b> anonymous page-view counts (Vercel Analytics, no cookies).</li>
              <li><b>Nothing else:</b> there are no accounts. Your hint and AI settings are saved only in this browser.</li>
            </ul>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Under the chat box: a standing reminder and the way into the settings. */
export function AiFootnote() {
  return (
    <p className="flex flex-wrap items-center gap-x-2 px-3 pb-2 text-xs text-muted-foreground">
      AI answers can be wrong. House rules vary.
      <AiPrivacyDialog trigger={<button type="button" className="py-1 font-semibold text-hk-green underline underline-offset-4">AI &amp; privacy</button>} />
    </p>
  )
}

/** Shown in place of the chat box when the player has turned the AI chat off. */
export function AiChatOff() {
  return (
    <div className="flex flex-wrap items-center gap-2 border-t-2 border-hk-green bg-card p-3 text-sm">
      <span className="text-muted-foreground">AI chat is off. Hints and scoring still work.</span>
      <Button size="lg" variant="outline" onClick={() => setAiPref('chat', true)}>Turn on</Button>
    </div>
  )
}

export function ClearChat({ conv, className }: { conv: Conversation; className?: string }) {
  if (!conv.messages.length) return null
  return (
    <Button size="lg" variant="ghost" className={className} onClick={() => { conv.abort?.abort(); conv.clearMessages() }}>
      <X /> Clear chat
    </Button>
  )
}
