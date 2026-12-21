import { GameController } from './game'
import { ChatSession } from './coach'
import type { Rules } from './mj'
import { LiveTable } from './live'

export type Session =
  | { id: number; kind: 'game'; n: number; c: GameController }
  | { id: number; kind: 'chat'; c: ChatSession }
  | { id: number; kind: 'live'; c: LiveTable }

/** Everything in the left nav: games in progress and Q&A chats. */
export class Sessions {
  list: Session[] = []
  activeId = 0
  version = 0
  private nextId = 1
  private games = 0
  private listeners = new Set<() => void>()

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn) } }
  getVersion = () => this.version
  private emit = () => { this.version++; this.listeners.forEach((f) => f()) }

  get active() { return this.list.find((s) => s.id === this.activeId) ?? null }

  newGame(rules: Rules, intro = true) {
    const c = new GameController()
    c.subscribe(this.emit)
    const s: Session = { id: this.nextId++, kind: 'game', n: ++this.games, c }
    this.list = [s, ...this.list]
    this.activeId = s.id
    c.start(rules, { dealer: Math.floor(Math.random() * 4), intro })
    this.emit()
    return s
  }

  newChat() {
    const c = new ChatSession()
    c.subscribe(this.emit)
    const s: Session = { id: this.nextId++, kind: 'chat', c }
    this.list = [s, ...this.list]
    this.activeId = s.id
    this.emit()
    return s
  }

  newLive() {
    const c = new LiveTable()
    c.subscribe(this.emit)
    const s: Session = { id: this.nextId++, kind: 'live', c }
    this.list = [s, ...this.list]
    this.activeId = s.id
    this.emit()
    return s
  }

  select(id: number) { this.activeId = id; this.emit() }

  remove(id: number) {
    const s = this.list.find((x) => x.id === id)
    if (!s) return
    s.c.abort?.abort()
    this.list = this.list.filter((x) => x.id !== id)
    if (this.activeId === id) this.activeId = this.list[0]?.id ?? 0
    this.emit()
  }
}
