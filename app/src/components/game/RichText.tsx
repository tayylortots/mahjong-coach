import { Fragment, type ReactNode } from 'react'
import { MJ } from '@/lib/mj'
import { Tile } from './Tile'

// Chinese tile name -> tile kind, e.g. 五萬 -> 4, 西 -> 29.
const ZH_TO_TILE = new Map<string, number>()
for (let k = 0; k < 42; k++) ZH_TO_TILE.set(MJ.tileName(k).zh, k)

// Suited tiles (五萬) always; honors (西) only when followed by their English name, so ordinary words stay text.
const TILE_RE = /([一二三四五六七八九][萬筒索])|([東南西北中發白])(?= (?:East|South|West|North) wind| (?:Red|Green|White) dragon)/g

function withTiles(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = []
  let last = 0, n = 0
  for (const m of text.matchAll(TILE_RE)) {
    const k = ZH_TO_TILE.get(m[0])
    if (k === undefined) continue
    if (m.index! > last) out.push(...zh(text.slice(last, m.index), `${key}t${n}`))
    out.push(<Tile key={`${key}k${n++}`} tile={k} size="inline" className="relative -top-px mx-px -my-1 inline-flex align-middle" />)
    last = m.index! + m[0].length
  }
  if (last < text.length) out.push(...zh(text.slice(last), `${key}e`))
  return out
}

function zh(text: string, key: string): ReactNode[] {
  return text.split(/([㐀-鿿]+)/g).map((p, j) =>
    /[㐀-鿿]/.test(p) ? <span key={`${key}${j}`} className="font-zh">{p}</span> : <Fragment key={`${key}${j}`}>{p}</Fragment>,
  )
}

/** Renders **bold**, Chinese in the Chinese font, and (with tiles) tile names as small tile pictures. */
export function RichText({ text, tiles = false }: { text: string; tiles?: boolean }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => {
        const bold = part.startsWith('**') && part.endsWith('**')
        const body = bold ? part.slice(2, -2) : part
        const pieces = tiles ? withTiles(body, `p${i}`) : zh(body, `p${i}`)
        return bold ? <strong key={i} className="font-semibold">{pieces}</strong> : <Fragment key={i}>{pieces}</Fragment>
      })}
    </>
  )
}
