/** A message list that React can subscribe to. Shared by games (coach log) and Q&A chats. */
export type Tone = 'tip' | 'good' | 'warn' | 'event' | 'user' | 'answer'
export interface MsgAction { label: string; run: () => void }
export interface CoachMsg { id: number; tone: Tone; text: string; aside?: string; pending?: boolean; error?: boolean; followups?: string[]; actions?: MsgAction[]
  /** An answer written by Claude (not the rules engine); checked = it used the engine's tools. */
  ai?: boolean; checked?: boolean; question?: string; rating?: 'up' | 'down' }

export class Conversation {
  messages: CoachMsg[] = []
  thinking = false
  version = 0
  abort: AbortController | null = null
  private msgId = 0
  private listeners = new Set<() => void>()

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn) } }
  getVersion = () => this.version
  protected emit() { this.version++; this.listeners.forEach((f) => f()) }

  say(text: string, tone: Tone = 'tip', aside?: string, actions?: MsgAction[]): number {
    const id = ++this.msgId
    this.messages = [...this.messages, { id, tone, text, aside, actions }]
    this.emit()
    return id
  }

  update(id: number, patch: Partial<CoachMsg>) {
    this.messages = this.messages.map((m) => (m.id === id ? { ...m, ...patch } : m))
    this.emit()
  }

  setThinking(on: boolean) { this.thinking = on; this.emit() }

  clearMessages() { this.messages = []; this.emit() }

  get lastTip() {
    for (let i = this.messages.length - 1; i >= 0; i--) {
      const t = this.messages[i].tone
      if (t !== 'event' && t !== 'user') return this.messages[i]
    }
    return null
  }
}
