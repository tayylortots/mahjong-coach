/*
 * The chat coach: answers the player's questions with Claude. Inside claude.ai it uses the
 * artifact's `sample` capability; on a deployed site (e.g. Vercel) it uses /api/coach, which
 * holds the API key (see api/coach.js). Claude never does tile math itself: it calls these
 * page tools, which run the engine, and explains the results.
 */
import { MJ, type GameState, type Tile } from './mj'
import { BOT_SIDE, HUMAN, seatName, tileLabel, type GameController } from './game'
import type { LiveTable } from './live'
import { aiPrefs, holdAsk } from './aiPrefs'
import { Conversation, type CoachMsg } from './conversation'

type ChatTurn = { role: 'user' | 'assistant'; content: string }
interface SampleTool { name: string; description: string; inputSchema?: object; execute: (input: Record<string, unknown>) => unknown }
type Sample = (input: string | ChatTurn[], opts?: {
  onText?: (p: { text: string; delta: string }) => void
  signal?: AbortSignal
  tools?: SampleTool[]
  modelTier?: 'quick' | 'default' | 'complex'
  cache?: boolean
}) => Promise<{ text: string; truncated?: boolean }>

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
let samplePromise: Promise<Sample | null> | null = null

/**
 * Resolves the way to ask Claude: claude.ai's sample capability when the page runs there,
 * otherwise this site's /api/coach. Artifacts run in a frame; a deployed site runs top-level,
 * so a top-level page goes straight to the API without waiting for claude.ai.
 */
export function getSample(): Promise<Sample | null> {
  if (!samplePromise) {
    samplePromise = (async () => {
      if (window.top === window) return apiSample
      for (let i = 0; i < 40; i++) {
        const c = (window as unknown as { claude?: { use?: (n: string) => Promise<unknown> } }).claude
        if (c?.use) {
          try { return ((await c.use('sample')) as Sample | null) ?? apiSample } catch { return apiSample }
        }
        await sleep(250)
      }
      return apiSample
    })()
  }
  return samplePromise
}

type ApiBlock = { type: 'text'; text: string } | { type: 'tool_use'; id: string; name: string; input: unknown } | { type: 'tool_result'; tool_use_id: string; content: string }
type ApiMessage = { role: 'user' | 'assistant'; content: string | ApiBlock[] }

/**
 * Ask Claude through /api/coach. Same shape as claude.ai's sample: streams text to onText and
 * runs tool calls here in the page (they need the live game), up to a few rounds.
 */
const apiSample: Sample = async (input, opts = {}) => {
  const messages: ApiMessage[] = typeof input === 'string' ? [{ role: 'user', content: input }] : input.map((m) => ({ ...m }))
  const tools = opts.tools ?? []
  const defs = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema ?? { type: 'object', properties: {} } }))
  let shown = ''
  for (let round = 0; round < 5; round++) {
    let res: Response
    try {
      res = await fetch('/api/coach', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ messages, tools: defs }), signal: opts.signal })
    } catch (e) {
      if (opts.signal?.aborted) throw { code: 'aborted', text: shown || undefined }
      throw { code: 'unavailable', text: shown || undefined, cause: e }
    }
    if (!res.ok) {
      let j: { code?: string; detail?: string } = {}
      try { j = await res.json() } catch { /* not JSON, e.g. no API on this host */ }
      throw { code: j.code ?? (res.status === 404 ? 'not_available' : 'unavailable'), text: shown || undefined, detail: j.detail ?? (res.status === 404 ? 'No /api/coach on this site (404)' : `HTTP ${res.status}`) }
    }
    // Parse Claude's server-sent events.
    const blocks: ({ type: 'text'; text: string } | { type: 'tool_use'; id: string; name: string; json: string })[] = []
    let stop = ''
    const reader = res.body!.getReader()
    const dec = new TextDecoder()
    let buf = ''
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      buf += dec.decode(value, { stream: true })
      let cut: number
      while ((cut = buf.indexOf('\n\n')) >= 0) {
        const chunk = buf.slice(0, cut)
        buf = buf.slice(cut + 2)
        const line = chunk.split('\n').find((l) => l.startsWith('data:'))
        if (!line) continue
        let ev: { type: string; index?: number; content_block?: { type: string; id?: string; name?: string }; delta?: { type?: string; text?: string; partial_json?: string; stop_reason?: string }; error?: { type?: string } }
        try { ev = JSON.parse(line.slice(5)) } catch { continue }
        if (ev.type === 'content_block_start' && ev.content_block) {
          blocks[ev.index!] = ev.content_block.type === 'tool_use'
            ? { type: 'tool_use', id: ev.content_block.id!, name: ev.content_block.name!, json: '' }
            : { type: 'text', text: '' }
        } else if (ev.type === 'content_block_delta' && ev.delta) {
          const b = blocks[ev.index!]
          if (ev.delta.type === 'text_delta' && b?.type === 'text') {
            b.text += ev.delta.text ?? ''
            shown += ev.delta.text ?? ''
            opts.onText?.({ text: shown, delta: ev.delta.text ?? '' })
          } else if (ev.delta.type === 'input_json_delta' && b?.type === 'tool_use') b.json += ev.delta.partial_json ?? ''
        } else if (ev.type === 'message_delta') stop = ev.delta?.stop_reason ?? stop
        else if (ev.type === 'error') throw { code: ev.error?.type === 'overloaded_error' ? 'rate_limited' : 'unavailable', text: shown || undefined }
      }
    }
    if (stop !== 'tool_use') return { text: shown, truncated: stop === 'max_tokens' }

    // Run the tools here, then send their results back for the next round.
    const content: ApiBlock[] = blocks.filter(Boolean).flatMap((b): ApiBlock[] =>
      b.type === 'text' ? (b.text.trim() ? [{ type: 'text', text: b.text }] : []) : [{ type: 'tool_use', id: b.id, name: b.name, input: b.json ? JSON.parse(b.json) : {} }])
    messages.push({ role: 'assistant', content })
    const results: ApiBlock[] = []
    for (const b of content) {
      if (b.type !== 'tool_use') continue
      const tool = tools.find((t) => t.name === b.name)
      let out: unknown
      try { out = tool ? await tool.execute((b.input ?? {}) as Record<string, unknown>) : { error: 'Unknown tool' } } catch (e) { out = { error: String((e as Error)?.message ?? e) } }
      results.push({ type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(out).slice(0, 6000) })
    }
    messages.push({ role: 'user', content: results })
    if (shown.trim()) shown += '\n\n'
  }
  return { text: shown }
}

export class ChatSession extends Conversation {
  title = 'New question'
  setTitle(t: string) { this.title = t; this.emit() }
}

// ---------- What the player can see ----------
const names = (tiles: Tile[]) => (tiles.length ? tiles.map(tileLabel).join(', ') : 'none')
const meldText = (g: GameState, seat: number) =>
  g.players[seat].melds.map((m) => `${m.type}${m.concealed ? ' (concealed)' : ''}: ${m.tiles.map((t) => MJ.tileName(t).zh).join('')}`).join('; ') || 'none'

export function tableSnapshot(c: GameController): string {
  const g = c.game!
  const me = g.players[HUMAN]
  const lines: string[] = []
  lines.push(`Table rules: ${g.rules.name}. Minimum ${g.rules.minFaan} faan to win, cap ${g.rules.maxFaan} faan, flowers ${g.rules.flowers ? 'on' : 'off'}.`)
  lines.push(`Round wind: ${MJ.WIND_EN[g.roundWind]}. Player's seat wind: ${MJ.WIND_EN[me.seatWind]}. Tiles left in wall: ${g.wall.length}.`)
  let phase = 'Waiting for the bots to play.'
  if (g.phase === 'end') phase = 'The hand is over.'
  else if (c.pending?.kind === 'turn') phase = 'It is the player\'s turn to discard one tile.'
  else if (c.pending?.kind === 'claim') phase = `The player is deciding whether to claim ${tileLabel(g.lastDiscard!.tile)} discarded by ${seatName(g, g.lastDiscard!.from)}.`
  lines.push(`Right now: ${phase}`)
  lines.push(`Player's concealed hand (${me.hand.length} tiles): ${names(MJ.sortTiles(me.hand))}.`)
  if (c.pending?.kind === 'turn' && g.lastDrawn != null) lines.push(`Tile just drawn: ${tileLabel(g.lastDrawn)}.`)
  lines.push(`Player's called sets: ${meldText(g, HUMAN)}. Flowers: ${names(me.flowers)}.`)
  lines.push(`Player's discards: ${names(me.discards)}.`)
  for (const s of [1, 2, 3]) {
    const p = g.players[s]
    lines.push(`${seatName(g, s)}${s === HUMAN ? '' : `, the bot ${BOT_SIDE[s]},`} (seat wind ${MJ.WIND_EN[p.seatWind]}): ${p.hand.length} hidden tiles; called sets: ${meldText(g, s)}; flowers: ${names(p.flowers)}; discards in order: ${names(p.discards)}.`)
  }
  if (g.lastDiscard) lines.push(`Latest discard: ${tileLabel(g.lastDiscard.tile)} by ${seatName(g, g.lastDiscard.from)}.`)
  if (g.result) {
    const r = g.result
    lines.push(r.type === 'draw' ? 'Result: draw game (wall ran out).'
      : `Result: ${seatName(g, r.seat)} won with ${r.score.faan} faan (${r.score.items.map((i) => `${i.zh} ${i.en} ${i.faan}`).join(', ')}). Winner's hand: ${names(MJ.sortTiles(g.players[r.seat].hand))}.`)
  }
  return lines.join('\n')
}

// ---------- Tools Claude can call ----------
function scoringTool(): SampleTool {
  return {
    name: 'scoring_table',
    description: 'Faan values for scoring patterns in this app (Hong Kong rules), with Chinese and English names.',
    execute: () => {
      const F = MJ.DEFAULT_FAAN, H = MJ.HAND
      return Object.keys(F).map((k) => ({ pattern: `${H[k][0]} ${H[k][1]}`, faan: F[k] }))
        .concat([{ pattern: `${H.allHonors[0]} ${H.allHonors[1]}`, faan: 'limit (cap)' as unknown as number }, { pattern: `${H.thirteenOrphans[0]} ${H.thirteenOrphans[1]}`, faan: 'limit (cap)' as unknown as number }])
    },
  }
}

function gameTools(c: GameController): SampleTool[] {
  const g = () => c.game!
  return [
    {
      name: 'hand_status',
      description: "The player's hand right now: tiles_from_winning (how many more useful tiles it needs to win; 1 = ready), tiles_away_from_ready (0 = ready, -1 = complete), the tiles that would bring it closer, and if ready, each winning tile with the faan it would score. When the player asks how many tiles they need, answer with tiles_from_winning.",
      execute: () => {
        const p = g().players[HUMAN]
        const counts = MJ.toCounts(p.hand)
        const away = MJ.shanten(counts, p.melds.length)
        const out: Record<string, unknown> = { tiles_in_hand: p.hand.length, tiles_from_winning: Math.max(0, away + 1), tiles_away_from_ready: away }
        if (p.hand.length % 3 === 1) {
          const u = MJ.usefulTiles(counts, p.melds.length, MJ.unseenFor(g(), HUMAN))
          out.useful_tiles = u.tiles.map(tileLabel)
          out.useful_tiles_left_unseen = u.total
          if (away === 0) out.winning_tiles = MJ.waits(g(), HUMAN).map((w) => ({ tile: tileLabel(w.tile), faan: w.faan, meets_table_minimum: w.faan >= g().rules.minFaan }))
        } else {
          out.note = 'Player holds 14 tiles and must discard; call discard_options for the best discards.'
        }
        return out
      },
    },
    {
      name: 'discard_options',
      description: "Only when the player has just drawn (it's their turn to discard): every possible discard ranked best first, with tiles from winning afterwards and how many useful tiles remain unseen.",
      execute: () => {
        if (c.pending?.kind !== 'turn') return { error: "It isn't the player's turn to discard right now." }
        return MJ.rankDiscards(g(), HUMAN).slice(0, 6).map((r) => ({
          discard: tileLabel(r.tile), tiles_from_winning_after: Math.max(0, r.shanten + 1), useful_tiles_left: r.useful,
        }))
      },
    },
    {
      name: 'claim_options',
      description: 'When the player is deciding whether to claim the latest discard: which calls are allowed (win, pong, kong, chow) and the engine\'s recommendation.',
      execute: () => {
        if (c.pending?.kind !== 'claim') return { error: 'There is no discard to claim right now.' }
        const o = c.pending.opts
        const t = g().lastDiscard!.tile
        return {
          tile: tileLabel(t),
          can_win: !!o.win, win_faan: o.win?.faan ?? null, can_pong: o.pong, can_kong: o.kong,
          chows: o.chows.map((ch) => MJ.sortTiles([...ch, t]).map((x) => MJ.tileName(x).zh).join('')),
          recommendation: MJ.adviseClaim(g(), HUMAN, o).text,
        }
      },
    },
    scoringTool(),
  ]
}

const INSTRUCTIONS = `You are 教練 (Coach), a friendly Hong Kong mahjong coach inside a practice app for total beginners.
How to answer:
- Keep it short: 2 to 5 sentences unless the player asks for more. Plain words; explain any jargon the first time.
- Answer in English (the player doesn't read Chinese), unless they write to you in another language. Use Chinese only for tile and term names, each followed by English, e.g. 五萬 5 Characters.
- Talk about progress as tiles from winning (hand_status gives tiles_from_winning). "Ready" means one tile from winning; don't say "tiles away from ready".
- Never work out tile math yourself. For anything about the player's own hand (what to discard, how close to ready, which tiles win, faan for a win, whether to call), call the tools and base the answer on their results.
- You only know what the player can see. Never guess or claim to know the bots' hidden tiles.
- Rules here are Hong Kong style with this app's table settings; house rules vary between real tables, so mention that when it matters.
- Plain text only: no headings, tables or lists of more than three items. **Bold** for a key term is fine.`

const FOLLOWUP_RULE = `
- After your answer, add one final line that starts with FOLLOW-UPS: and then three short questions a beginner would naturally ask next about this topic, separated by |. Each under 9 words, phrased as the player would ask them, and answerable by you. Nothing after that line.`

const MARK = 'FOLLOW-UPS:'
/** Split a (possibly still streaming) answer into the text to show and its follow-up questions. */
function splitFollowups(raw: string): { text: string; followups: string[] } {
  const i = raw.search(/\n?[ \t]*\**FOLLOW-?UPS\**:/i)
  if (i >= 0) {
    const tail = raw.slice(i).replace(/^\s*\**FOLLOW-?UPS\**:/i, '')
    const followups = tail.split('|').map((q) => q.replace(/[*_]/g, '').trim()).filter((q) => q.length > 3).slice(0, 3)
    return { text: raw.slice(0, i).trimEnd(), followups }
  }
  // Hide a marker that is only partly streamed in so far (e.g. a trailing "FOLL").
  const nl = raw.lastIndexOf('\n')
  const last = raw.slice(nl + 1).trim().replace(/^\*+/, '').toUpperCase()
  if (last.length >= 2 && MARK.startsWith(last)) return { text: raw.slice(0, nl + 1).trimEnd(), followups: [] }
  return { text: raw, followups: [] }
}

/** Beginner questions to suggest when the coach doesn't offer its own follow-ups. */
const BACKUP = [
  'What is a pong and a chow?',
  'How does faan scoring work?',
  'What does being ready mean?',
  'When should I call pong?',
  'What are flowers and seasons for?',
  'Which tiles are safest to discard?',
  'What is the minimum faan to win?',
  'How do I win by self-draw?',
  'What are honor tiles?',
  'How do the seat winds work?',
]

/** Ask the coach a question. Streams the answer into the conversation. With suggest, the answer ends with follow-up questions to tap. */
/** Coach tools for a real game entered on the Live table: the same names the server allows, backed by the player's entries. */
export function liveTools(t: LiveTable): SampleTool[] {
  return [
    {
      name: 'hand_status',
      description: "The player's real hand as entered: tiles_from_winning (1 = ready, 0 = complete), the tiles that would bring it closer, and if ready, each winning tile with the faan it would score.",
      execute: () => {
        const away = t.away
        const out: Record<string, unknown> = { tiles_in_hand: t.hand.length, expected_between_turns: t.expected, tiles_from_winning: Math.max(0, away + 1) }
        const st = t.status()
        if (st) {
          out.useful_tiles = st.useful.tiles.map(tileLabel)
          out.useful_tiles_left_unseen = st.useful.total
          if (st.waits.length) out.winning_tiles = st.waits.map((w) => ({ tile: tileLabel(w.tile), faan: w.faan, meets_table_minimum: w.faan >= t.rules.minFaan }))
        } else if (t.phase === 'move') out.note = 'The player holds one extra tile and must discard; call discard_options.'
        else out.note = `The player hasn't finished entering their hand (${t.hand.length} of ${t.expected}).`
        return out
      },
    },
    {
      name: 'discard_options',
      description: "When the player must discard: every possible discard ranked best first, with tiles from winning afterwards and how many useful tiles remain unseen.",
      execute: () => {
        if (t.phase !== 'move') return { error: "The player doesn't have a tile to discard right now." }
        if (t.complete) return { note: 'This hand is already complete: the player can declare a win. Call score_win for its faan.' }
        return MJ.rankDiscards(t.state(), 0).slice(0, 6).map((r) => ({ discard: tileLabel(r.tile), tiles_from_winning_after: Math.max(0, r.shanten + 1), useful_tiles_left: r.useful }))
      },
    },
    {
      name: 'score_win',
      description: 'If the hand as entered is complete, its faan with each scoring pattern, for a self-drawn win or a win on a discard as the player set it.',
      execute: () => {
        const s = t.score()
        if (!s) return { error: 'The hand as entered is not a complete winning hand.' }
        return { self_drawn: t.selfDrawn, faan: s.faan, limit: s.limit, patterns: s.items.map((i) => `${i.zh} ${i.en}: ${i.faan}`), table_minimum: t.rules.minFaan }
      },
    },
    scoringTool(),
  ]
}

export async function askCoach(conv: Conversation, question: string, game?: GameController, opts: { suggest?: boolean; live?: LiveTable } = {}) {
  // The player chooses whether to use the AI chat, and sees what's sent before their first question.
  if (!aiPrefs().chat) return
  if (!aiPrefs().consent) { holdAsk(conv, question, () => void askCoach(conv, question, game, opts)); return }
  const sample = await getSample()
  const prior = conv.messages.filter((m) => (m.tone === 'user' || m.tone === 'answer') && !m.error && !m.pending)
  conv.say(question, 'user')
  if (!sample) {
    conv.say('Chat with the coach needs Claude, which is only available when this page is open in claude.ai.', 'answer')
    conv.update(conv.messages[conv.messages.length - 1].id, { error: true })
    return
  }
  const history: ChatTurn[] = []
  for (const m of prior) {
    const role = m.tone === 'user' ? 'user' : 'assistant'
    if (history.length && history[history.length - 1].role === role) history[history.length - 1].content += '\n' + m.text
    else if (history.length || role === 'user') history.push({ role, content: m.text })
  }
  if (history.length && history[history.length - 1].role === 'user') history.pop()
  const context = opts.live ? `\n\nThe player's real game (Live table):\n${opts.live.snapshot()}`
    : game?.game ? `\n\nWhat the player can see right now:\n${tableSnapshot(game)}` : '\n\nThe player is not in a game right now; this is a general question.'
  const detail = aiPrefs().detail === 'more'
    ? '\nThe player asked for fuller explanations: up to about 6 sentences, with a concrete example from their tiles when it helps.'
    : '\nThe player asked for short answers: 2 or 3 short sentences unless they ask for more.'
  history.push({ role: 'user', content: `${INSTRUCTIONS}${detail}${opts.suggest ? FOLLOWUP_RULE : ''}${context}\n\nPlayer's question: ${question}` })

  const id = conv.say('', 'answer')
  conv.update(id, { pending: true, ai: true, question })
  // Note whether the answer drew on the rules engine, so the label can say so.
  let checked = false
  const mark = (tools: SampleTool[]) => tools.map((t) => ({ ...t, execute: (input: Record<string, unknown>) => { checked = true; return t.execute(input) } }))
  conv.abort?.abort()
  const ctrl = new AbortController()
  conv.abort = ctrl
  conv.setThinking(true)
  try {
    const res = await sample(history, {
      tools: mark(opts.live ? liveTools(opts.live) : game?.game ? gameTools(game) : [scoringTool()]),
      onText: ({ text }) => conv.update(id, { text: opts.suggest ? splitFollowups(text).text : text }),
      signal: ctrl.signal,
      modelTier: 'default',
      cache: false,
    })
    if (opts.suggest) {
      const { text, followups } = splitFollowups(res.text || '')
      const asked = new Set(conv.messages.filter((m) => m.tone === 'user').map((m) => m.text.toLowerCase()))
      const fresh = followups.filter((q) => !asked.has(q.toLowerCase()))
      const backup = BACKUP.filter((q) => !asked.has(q.toLowerCase()) && !fresh.includes(q))
      conv.update(id, { text: text || '(No answer)', pending: false, checked, followups: fresh.length ? fresh : backup.slice(0, 3) })
    } else conv.update(id, { text: res.text || '(No answer)', pending: false, checked })
  } catch (e) {
    const err = e as { code?: string; text?: string; detail?: string }
    const msg = err.code === 'rate_limited' ? 'Lots of questions at once. Give me a moment and ask again.'
      : err.code === 'not_granted' ? 'Chat with the coach was not allowed on this page.'
      : err.code === 'resting' ? 'The coach is resting for now. The game, tips and scoring guide still work.'
      : err.code === 'not_configured' || err.code === 'not_available' ? 'Chat with the coach isn\'t available on this link. The game, tips and scoring guide still work.'
      : err.code === 'too_large' ? 'This conversation has got long. Start a new question to keep going.'
      : ctrl.signal.aborted ? (err.text || 'Stopped.')
      : 'Sorry, I could not answer that just now. Try again?'
    conv.update(id, { text: err.text ? `${err.text}\n\n${msg}` : msg, aside: err.detail ? `Details: ${err.detail}` : undefined, pending: false, error: true })
  } finally {
    if (conv.abort === ctrl) conv.abort = null
    conv.setThinking(false)
  }
}

export const STARTERS = [
  'What is a pong and a chow?',
  'How does faan scoring work?',
  'What should I discard first in a new hand?',
  'How is Hong Kong mahjong different from other styles?',
]
export type { CoachMsg }
