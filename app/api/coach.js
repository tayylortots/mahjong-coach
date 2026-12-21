/*
 * /api/coach (app/api/coach.js): the coach chat's connection to Claude on the deployed site (e.g. Vercel).
 *
 * The browser sends the conversation; this function adds a fixed system prompt, only allows
 * the four coach tools, caps the request and answer size, limits each visitor's requests per
 * hour, and streams Claude's answer straight back. Tools run in the browser (they need the
 * live game), so a turn that uses a tool is a few requests in a row.
 *
 * Settings (Vercel > Project > Settings > Environment Variables):
 *   ANTHROPIC_API_KEY   required. Never sent to the browser.
 *   COACH_MODEL         optional, default claude-haiku-5-5
 *   COACH_HOURLY_LIMIT  optional, default 60 requests per visitor per hour (a question that
 *                       looks at your hand is usually 2 or 3 requests)
 *
 * The hard stop on cost is the monthly spend limit in the Claude Console: when it is reached,
 * Claude refuses requests and the coach tells players it's resting.
 */
export const config = { runtime: 'edge' }

const MODEL = process.env.COACH_MODEL || 'claude-haiku-5-5'
const MAX_TOKENS = 700
const HOURLY_LIMIT = Number(process.env.COACH_HOURLY_LIMIT || 60)
const MAX_BODY_CHARS = 40_000
const MAX_MESSAGES = 16
const TOOL_NAMES = new Set(['hand_status', 'discard_options', 'claim_options', 'scoring_table', 'score_win'])
const SYSTEM =
  'You are the coach inside a Hong Kong mahjong practice app for beginners. Always answer in English, ' +
  'unless the player writes to you in another language; then answer in that language. Chinese characters ' +
  'are only for tile and term names, each followed by its English, e.g. 五萬 5 Characters. Only help with ' +
  'mahjong and with using this app. If asked about anything else, say in one sentence that you can only ' +
  'help with mahjong. Follow the formatting and tool instructions given in the conversation.'

// Best-effort per-visitor limit. It lives in this function instance's memory, so it resets when
// Vercel starts a fresh instance; the spend limit in the Claude Console is the real backstop.
const hits = new Map()

const fail = (status, code, message, detail) => Response.json({ code, message, ...(detail ? { detail } : {}) }, { status })

function rateLimited(ip) {
  const now = Date.now()
  const recent = (hits.get(ip) || []).filter((t) => now - t < 3_600_000)
  if (recent.length >= HOURLY_LIMIT) { hits.set(ip, recent); return true }
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear() // keep memory bounded
  return false
}

const isBlock = (b) => b && typeof b === 'object' && typeof b.type === 'string'
function validMessages(messages) {
  if (!Array.isArray(messages) || !messages.length || messages.length > MAX_MESSAGES) return false
  if (messages[0].role !== 'user' || messages[messages.length - 1].role !== 'user') return false
  return messages.every((m) => (m.role === 'user' || m.role === 'assistant') &&
    (typeof m.content === 'string' ? m.content.length > 0 : Array.isArray(m.content) && m.content.length > 0 && m.content.every(isBlock)))
}

export default async function handler(request) {
  const key = process.env.ANTHROPIC_API_KEY
  // Visiting /api/coach in a browser shows whether the coach is set up. Never shows the key.
  if (request.method === 'GET') {
    return Response.json({ deployed: true, keyConfigured: Boolean(key), model: MODEL, hourlyLimit: HOURLY_LIMIT })
  }
  if (request.method !== 'POST') return fail(405, 'method_not_allowed', 'Use POST.')
  if (!key) return fail(503, 'not_configured', 'The coach chat is not set up on this site yet.', 'ANTHROPIC_API_KEY is not set for this deployment')

  // Only this site's own pages may call the coach.
  const origin = request.headers.get('origin')
  const host = request.headers.get('host')
  if (origin && host) {
    try { if (new URL(origin).host !== host) return fail(403, 'forbidden', 'Not allowed from another site.') } catch { return fail(403, 'forbidden', 'Bad origin.') }
  }

  const ip = (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown'
  if (rateLimited(ip)) return fail(429, 'rate_limited', 'Lots of questions in the last hour. Give it a little while.')

  const raw = await request.text()
  if (raw.length > MAX_BODY_CHARS) return fail(413, 'too_large', 'That conversation is too long. Start a new question.')
  let body
  try { body = JSON.parse(raw) } catch { return fail(400, 'bad_request', 'Bad request.') }
  if (!validMessages(body.messages)) return fail(400, 'bad_request', 'Bad conversation format.')

  const tools = (Array.isArray(body.tools) ? body.tools : [])
    .filter((t) => t && TOOL_NAMES.has(t.name))
    .map((t) => ({
      name: t.name,
      description: String(t.description || '').slice(0, 800),
      input_schema: t.input_schema && typeof t.input_schema === 'object' ? t.input_schema : { type: 'object', properties: {} },
    }))

  let upstream
  try {
    upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: MAX_TOKENS, system: SYSTEM, messages: body.messages, ...(tools.length ? { tools } : {}), stream: true }),
      signal: request.signal,
    })
  } catch (e) {
    return fail(502, 'unavailable', 'Could not reach Claude just now.', `fetch failed: ${String(e?.message || e).slice(0, 200)}`)
  }

  if (!upstream.ok) {
    const text = await upstream.text().catch(() => '')
    // Claude's own error type and message, for troubleshooting. They never contain the key.
    let detail = `Claude API ${upstream.status}`
    try { const e = JSON.parse(text).error; if (e) detail += `: ${e.type}: ${String(e.message).slice(0, 200)}` } catch { /* not JSON */ }
    if (upstream.status === 400 && /usage limit/i.test(text)) return fail(503, 'resting', 'The coach has used up this month\'s budget.', detail)
    if (/credit balance/i.test(text)) return fail(503, 'resting', 'The coach is out of API credit.', detail)
    if (upstream.status === 401 || upstream.status === 403) return fail(503, 'not_configured', 'The coach\'s API key is missing or invalid.', detail)
    if (upstream.status === 429 || upstream.status === 529) return fail(429, 'rate_limited', 'The coach is busy. Try again in a moment.', detail)
    return fail(502, 'unavailable', 'Claude could not answer just now.', detail)
  }

  // Stream Claude's server-sent events straight through to the page.
  return new Response(upstream.body, {
    headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache, no-transform' },
  })
}
