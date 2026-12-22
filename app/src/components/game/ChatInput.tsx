import { AiChatOff, AiFootnote, AiNotice } from './AiTrust'
import { useAiPrefs } from '@/lib/aiPrefs'
import { useState } from 'react'
import { ArrowUp, Square } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Conversation } from '@/lib/conversation'

export function ChatInput({ conv, onAsk, placeholder = 'Ask the coach anything…', leading, className }: {
  conv: Conversation; onAsk: (q: string) => void; placeholder?: string; leading?: React.ReactNode; className?: string
}) {
  const [text, setText] = useState('')
  const send = () => {
    const q = text.trim()
    if (!q || conv.thinking) return
    setText('')
    onAsk(q)
  }
  const { prefs } = useAiPrefs()
  if (!prefs.chat) return <><AiNotice conv={conv} /><AiChatOff /></>
  return (
    <div className={cn('flex flex-col border-t-2 border-hk-green bg-card', className)}>
    <AiNotice conv={conv} />
    <form
      className="flex items-end gap-2 p-2"
      onSubmit={(e) => { e.preventDefault(); send() }}
    >
      {leading}
      <label className="sr-only" htmlFor={`ask-${conv.version}`}>Ask the coach</label>
      <textarea
        rows={1}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
        placeholder={placeholder}
        className="field-sizing-content max-h-32 min-h-10 flex-1 resize-none rounded-2xl border-2 border-border bg-background px-3 py-2 text-base outline-none placeholder:text-muted-foreground focus:border-hk-green focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-hk-red sm:text-sm"
      />
      {conv.thinking ? (
        <button type="button" onClick={() => conv.abort?.abort()} aria-label="Stop"
          className="seal size-10 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red">
          <Square className="size-3.5 fill-current" />
        </button>
      ) : (
        <button type="submit" aria-label="Send" disabled={!text.trim()}
          className="seal seal-green size-10 shrink-0 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red">
          <ArrowUp className="size-4" />
        </button>
      )}
    </form>
    <AiFootnote />
    </div>
  )
}
