import { cn } from '@/lib/utils'
import { MJ, type Tile as TileKind } from '@/lib/mj'
import { TileArt } from './TileFace'

/*
 * Tile component. Dots, bamboo, White dragon and flowers are flat vector art (TileFace.tsx);
 * characters, winds, 中 and 發 are bold Noto Sans TC glyphs, like the intro's wind tiles. Names show on hover (title) and to screen readers.
 * States: suggested (coach pick), selected (lifted), last (latest discard), back (face down).
 * Sizes: md (hand), sm (melds, pond, opponents), xs (pond on phones).
 */
type Size = 'md' | 'sm' | 'xs' | 'inline'
interface TileProps {
  tile?: TileKind
  size?: Size
  back?: boolean
  suggested?: boolean
  selected?: boolean
  last?: boolean
  onClick?: () => void
  onKeyDown?: (e: React.KeyboardEvent) => void
  className?: string
}

const sizes: Record<Size, string> = {
  md: 'w-[var(--tile-w)] h-[var(--tile-h)] rounded-md shadow-[0_3px_0_var(--tile-edge)]',
  sm: 'w-[var(--tile-w-sm)] h-[var(--tile-h-sm)] rounded-[4px] shadow-[0_2px_0_var(--tile-edge)]',
  xs: 'w-[22px] h-[30px] rounded-[3px] shadow-[0_2px_0_var(--tile-edge)]',
  inline: 'w-[17px] h-[23px] rounded-[3px] shadow-[0_1px_0_var(--tile-edge)]',
}
// Glyph sizes follow the intro's wind tiles: bold Noto Sans TC at ~45% of tile height.
const glyph: Record<Size, string> = { md: 'text-[calc(var(--tile-h)*0.45)]', sm: 'text-[calc(var(--tile-h-sm)*0.45)]', xs: 'text-[13px]', inline: 'text-[10px]' }
const num: Record<Size, string> = { md: 'text-[calc(var(--tile-h)*0.36)]', sm: 'text-[calc(var(--tile-h-sm)*0.36)]', xs: 'text-[11px]', inline: 'text-[8px]' }
const sub: Record<Size, string> = { md: 'text-[calc(var(--tile-h)*0.28)]', sm: 'text-[calc(var(--tile-h-sm)*0.28)]', xs: 'text-[8px]', inline: 'text-[6px]' }

// Glyph colours follow the traditional tiles: navy numbers and winds, red 中, green 發.
function glyphColor(k: TileKind) {
  if (k === 31) return 'text-hk-red'
  if (k === 32) return 'text-hk-green'
  return 'text-suit-dots'
}
const art: Record<Size, string> = { md: 'size-full p-1', sm: 'size-full p-[2px]', xs: 'size-full p-[2px]', inline: 'size-full p-px' }

/** A tile's spoken name: what's printed on it, then its English name (flowers and seasons add their corner number). */
export function spokenTile(tile: TileKind) {
  const n = MJ.tileName(tile)
  const corner = tile >= 38 ? ` ${tile - 37}` : tile >= 34 ? ` ${['一', '二', '三', '四'][tile - 34]}` : ''
  return `${n.zh} ${n.en}${corner}`
}

export function Tile({ tile, size = 'sm', back, suggested, selected, last, onClick, onKeyDown, className }: TileProps) {
  const base = cn(
    'relative flex flex-none flex-col items-center justify-center border border-tile-edge font-zh leading-none select-none',
    'transition-transform duration-150',
    sizes[size],
    back ? 'bg-tile-back border-tile-back' : 'bg-tile-face text-tile-ink',
    selected && '-translate-y-3',
    suggested && 'outline-3 outline-offset-1 outline-hk-red',
    last && 'outline-2 outline-dashed outline-offset-1 outline-last-discard',
    onClick && 'cursor-pointer focus-visible:outline-3 focus-visible:outline-ring',
    onClick && !selected && 'hover:-translate-y-1',
    className,
  )
  if (back || tile === undefined) return <span className={base} aria-hidden />

  const n = MJ.tileName(tile)
  const pic = <TileArt tile={tile} className={art[size]} />
  const isArt = (tile >= 9 && tile < 27) || tile === 33 || tile >= 34
  const face = isArt ? pic : tile < 9 ? (
    <>
      <span className={cn('font-zh font-bold text-suit-dots', num[size])}>{n.zh[0]}</span>
      <span className={cn('mt-[0.08em] font-zh font-bold text-hk-red', sub[size])}>{n.zh[1]}</span>
    </>
  ) : (
    <span className={cn('font-zh font-bold', glyph[size], glyphColor(tile))}>{n.zh}</span>
  )
  // The spoken name starts with what's printed on the tile (flowers and seasons also show their seat number in a corner),
  // so voice control matches what's on screen. The 教練 tag is drawn with CSS, and named in words.
  const label = `${spokenTile(tile)}${suggested ? ', coach’s pick' : ''}`
  const content = (
    <>
      {face}
      {suggested && (
        <span aria-hidden data-tag="教練" className="absolute -top-[20px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-hk-red px-2 font-zh text-[10px] font-bold leading-4 text-on-accent after:content-[attr(data-tag)]" />
      )}
    </>
  )
  if (onClick) {
    return (
      <button type="button" className={base} onClick={onClick} onKeyDown={onKeyDown} aria-label={label} title={label} aria-pressed={selected} translate="no">
        {content}
      </button>
    )
  }
  return <span className={base} role="img" aria-label={label} title={label} translate="no">{content}</span>
}

/** Just a tile's face, sized to a box of height h px (for tiles drawn outside React, as in the intro). */
export function TileFaceAt({ tile, h }: { tile: TileKind; h: number }) {
  const n = MJ.tileName(tile)
  if ((tile >= 9 && tile < 27) || tile === 33 || tile >= 34) return <TileArt tile={tile} className="size-full p-[2px]" />
  if (tile < 9) return (
    <span className="flex flex-col items-center font-zh font-bold leading-none">
      <span className="text-suit-dots" style={{ fontSize: h * 0.36 }}>{n.zh[0]}</span>
      <span className="mt-[0.08em] text-hk-red" style={{ fontSize: h * 0.28 }}>{n.zh[1]}</span>
    </span>
  )
  return <span className={cn('font-zh font-bold leading-none', glyphColor(tile))} style={{ fontSize: h * 0.45 }}>{n.zh}</span>
}
