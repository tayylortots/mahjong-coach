import { useSyncExternalStore } from 'react'
import type { Conversation } from './conversation'

/**
 * The player's choices about the AI chat, kept in their browser:
 * - consent: they've seen what's sent to Claude before their first question
 * - chat: the AI chat is on (the game, hints and scoring work without it)
 * - detail: short answers, or fuller explanations
 */
export interface AiPrefs { consent: boolean; chat: boolean; detail: 'short' | 'more' }

const KEY = 'mj-ai'
let prefs: AiPrefs = { consent: false, chat: true, detail: 'short' }
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch { /* storage unavailable */ }

/** A question held back until the player has seen the notice. */
let pending: { conv: Conversation; question: string; run: () => void } | null = null

let version = 0
const subs = new Set<() => void>()
const emit = () => { version++; subs.forEach((f) => f()) }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export const aiPrefs = () => prefs
export function setAiPref<K extends keyof AiPrefs>(key: K, v: AiPrefs[K]) {
  prefs = { ...prefs, [key]: v }
  try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* storage unavailable */ }
  if (key === 'chat' && !v) pending = null
  emit()
}

export const pendingAsk = () => pending
export function holdAsk(conv: Conversation, question: string, run: () => void) { pending = { conv, question, run }; emit() }
export function answerNotice(ok: boolean) {
  const p = pending
  pending = null
  if (ok) setAiPref('consent', true)
  else emit()
  if (ok && p) p.run()
}

export function useAiPrefs() {
  useSyncExternalStore(subscribe, () => version)
  return { prefs, pending }
}

/** Send a rating or note about an AI answer to the developer (stored in the app's server logs). */
export async function sendFeedback(body: { rating: 'up' | 'down'; question: string; answer: string; note?: string }) {
  const res = await fetch('/api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  if (!res.ok) throw new Error(String(res.status))
}
