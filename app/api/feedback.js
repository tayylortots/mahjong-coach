// Feedback on the coach's AI answers (👍 / 👎 with an optional note).
// Written to the deployment's function logs, where the developer reads it in the Vercel dashboard.
// Nothing else is stored, and nothing identifying is logged.
export const config = { runtime: 'edge' }

const MAX_BYTES = 8000

export default async function handler(req) {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })
  const origin = req.headers.get('origin'), host = req.headers.get('host')
  if (origin && host && new URL(origin).host !== host) return new Response('Forbidden', { status: 403 })
  const raw = await req.text()
  if (raw.length > MAX_BYTES) return new Response('Too large', { status: 413 })
  let body
  try { body = JSON.parse(raw) } catch { return new Response('Bad request', { status: 400 }) }
  const clip = (v, n) => (typeof v === 'string' ? v.slice(0, n) : undefined)
  const entry = {
    kind: 'coach_feedback',
    rating: body.rating === 'up' ? 'up' : 'down',
    question: clip(body.question, 1000),
    answer: clip(body.answer, 3000),
    note: clip(body.note, 500),
    at: new Date().toISOString(),
  }
  console.log(JSON.stringify(entry))
  return new Response(null, { status: 204 })
}
