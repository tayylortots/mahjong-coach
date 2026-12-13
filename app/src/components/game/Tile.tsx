import { cn } from '@/lib/utils'
import { MJ, type Tile as TileKind } from '@/lib/mj'
import { TileArt } from './TileFace'

/*
 * Tile component. Dots, bamboo, White dragon and flowers are flat vector art (TileFace.tsx);
 * characters, winds, 中 and 發 are serif glyphs. md tiles add a small English label.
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
  className?: string
}

const sizes: Record<Size, string> = {
  md: 'w-[var(--tile-w)] h-[var(--tile-h)] rounded-md shadow-[0_3px_0_var(--tile-edge)]',
  sm: 'w-[var(--tile-w-sm)] h-[var(--tile-h-sm)] rounded-[4px] shadow-[0_2px_0_var(--tile-edge)]',
  xs: 'w-[22px] h-[30px] rounded-[3px] shadow-[0_2px_0_var(--tile-edge)]',
  inline: 'w-[17px] h-[23px] rounded-[3px] shadow-[0_1px_0_var(--tile-edge)]',
}
const glyph: Record<Size, string> = { md: 'text-[22px]', sm: 'text-sm', xs: 'text-[11px]', inline: 'text-[10px]' }
const sub: Record<Size, string> = { md: 'text-[13px]', sm: 'text-[9px]', xs: 'text-[8px]', inline: 'text-[7px] -mt-px' }

// Glyph colours follow the traditional tiles: navy numbers and winds, red 中, green 發.
function glyphColor(k: TileKind) {
  if (k === 31) return 'text-hk-red'
  if (k === 32) return 'text-hk-green'
  return 'text-suit-dots'
}
const art: Record<Size, string> = { md: 'size-full px-1 pt-1', sm: 'size-full p-[2px]', xs: 'size-full p-[2px]', inline: 'size-full p-px' }

export function Tile({ tile, size = 'sm', back, suggested, selected, last, onClick, className }: TileProps) {
  const base = cn(
    'relative flex flex-none flex-col items-center justify-center border border-tile-edge font-zh leading-none select-none',
    'transition-transform duration-150',
    sizes[size],
    back ? 'bg-tile-back border-tile-back' : 'bg-tile-face text-tile-ink',
    selected && '-translate-y-3',
    suggested && 'outline-3 outline-offset-1 outline-hk-red',
    last && 'outline-2 outline-dashed outline-offset-1 outline-last-discard',
    onClick && 'cursor-pointer hover:-translate-y-1 focus-visible:outline-3 focus-visible:outline-ring',
    className,
  )
  if (back || tile === undefined) return <span className={base} aria-hidden />

  const n = MJ.tileName(tile)
  const pic = <TileArt tile={tile} className={art[size]} />
  const isArt = (tile >= 9 && tile < 27) || tile === 33 || tile >= 34
  const face = isArt ? pic : tile < 9 ? (
    <>
      <span className={cn('font-serif font-black text-suit-dots', glyph[size])}>{n.zh[0]}</span>
      <span className={cn('mt-px font-serif font-bold text-hk-red', sub[size])}>{n.zh[1]}</span>
    </>
  ) : (
    <span className={cn('font-serif font-black', glyph[size], glyphColor(tile))}>{n.zh}</span>
  )
  const label = `${n.zh} ${n.en}`
  const content = (
    <>
      {size === 'md' ? (
        <>
          <span className="flex min-h-0 w-full flex-1 flex-col items-center justify-center">{face}</span>
          <span className="mb-1 w-full truncate px-px text-center font-sans text-[9px] leading-none text-neutral-500">{n.short === 'Chrysanthemum' ? 'Mum' : n.short}</span>
        </>
      ) : face}
      {suggested && (
        <span className="absolute -top-[20px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-hk-red px-1.5 font-zh text-[10px] font-bold leading-4 text-[#fbf6ea]">教練</span>
      )}
    </>
  )
  if (onClick) {
    return (
      <button type="button" className={base} onClick={onClick} aria-label={label} title={label} aria-pressed={selected}>
        {content}
      </button>
    )
  }
  return <span className={base} role="img" aria-label={label} title={label}>{content}</span>
}
