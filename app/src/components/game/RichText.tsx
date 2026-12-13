import { Fragment, type ReactNode } from 'react'
import { MJ } from '@/lib/mj'
import { Tile } from './Tile'
import { TERM_RE, termKey } from '@/lib/glossary'
import { GlossaryTerm } from './GlossaryTerm'

// Chinese tile name -> tile kind, e.g. 五萬 -> 4, 西 -> 29.
const ZH_TO_TILE = new Map<string, number>()
for (let k = 0; k < 42; k++) ZH_TO_TILE.set(MJ.tileName(k).zh, k)

// Suited tiles (五萬) always; honors (西) only when followed by their English name, so ordinary words stay text.
const TILE_RE = /([一二三四五六七八九][萬筒索])|([東南西北中發白])(?= (?:East|South|West|North) wind| (?:Red|Green|White) dragon)/g

function withTiles(text: string, key: string, ctx: Ctx): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0, n = 0
  for (const m of text.matchAll(TILE_RE)) {
    const k = ZH_TO_TILE.get(m[0])
    if (k === undefined) continue
    if (m.index! > last) out.push(...terms(text.slice(last, m.index), `${key}t${n}`, ctx))
    out.push(<Tile key={`${key}k${n++}`} tile={k} size="inline" className="relative -top-px mx-px -my-1 inline-flex align-middle" />)
    last = m.index! + m[0].length
  }
  if (last < text.length) out.push(...terms(text.slice(last), `${key}e`, ctx))
  return out
}

type Ctx = { seen?: Set<string> }

/** Wraps the first mention of each glossary term in a hover explanation. */
function terms(text: string, key: string, ctx: Ctx): ReactNode[] {
  if (!ctx.seen) return zh(text, key)
  const out: ReactNode[] = []
  text.split(TERM_RE).forEach((p, j) => {
    const k = j % 2 ? termKey(p) : null
    if (k && !ctx.seen!.has(k)) {
      ctx.seen!.add(k)
      out.push(<GlossaryTerm key={`${key}g${j}`} k={k}>{zh(p, `${key}gz${j}`)}</GlossaryTerm>)
    } else out.push(...zh(p, `${key}s${j}`))
  })
  return out
}

function zh(text: string, key: string): ReactNode[] {
  return text.split(/([㐀-鿿]+)/g).map((p, j) =>
    /[㐀-鿿]/.test(p) ? <span key={`${key}${j}`} className="font-zh">{p}</span> : <Fragment key={`${key}${j}`}>{p}</Fragment>,
  )
}

/** Renders **bold**, Chinese in the Chinese font, tile names as small tiles (tiles), and hover explanations for terms (glossary). */
export function RichText({ text, tiles = false, glossary = false }: { text: string; tiles?: boolean; glossary?: boolean }) {
  const ctx: Ctx = glossary ? { seen: new Set() } : {}
  // A blank line starts a new paragraph; the first stays inline so a tone label can sit before it.
  return (
    <>
      {text.split('\n\n').map((para, pi) => {
        const inner = para.split(/(\*\*[^*]+\*\*)/g).map((part, i) => {
          const bold = part.startsWith('**') && part.endsWith('**')
          const body = bold ? part.slice(2, -2) : part
          const pieces = tiles ? withTiles(body, `p${pi}-${i}`, ctx) : terms(body, `p${pi}-${i}`, ctx)
          return bold ? <strong key={i} className="font-semibold">{pieces}</strong> : <Fragment key={i}>{pieces}</Fragment>
        })
        return pi ? <span key={pi} className="mt-2 block">{inner}</span> : <Fragment key={pi}>{inner}</Fragment>
      })}
    </>
  )
}
