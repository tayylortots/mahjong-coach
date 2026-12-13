import { cn } from '@/lib/utils'
import { MJ, type Tile as TileKind } from '@/lib/mj'

/*
 * Tile component. Placeholder faces: Chinese character + English label.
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

function suitColor(k: TileKind) {
  if (MJ.isSuited(k)) return ['text-suit-characters', 'text-suit-dots', 'text-suit-bamboo'][Math.floor(k / 9)]
  if (k === 31) return 'text-suit-characters'
  if (k === 32) return 'text-suit-bamboo'
  if (k === 33) return 'text-suit-dots'
  if (MJ.isFlower(k)) return 'text-suit-flower'
  return 'text-tile-ink'
}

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
  const color = suitColor(tile)
  const face = MJ.isSuited(tile) ? (
    <>
      <span className={cn('font-bold', glyph[size], MJ.isSuited(tile) && Math.floor(tile / 9) === 0 ? 'text-tile-ink' : color)}>{n.zh[0]}</span>
      <span className={cn('mt-px font-medium', sub[size], color)}>{n.zh[1]}</span>
    </>
  ) : (
    <span className={cn('font-bold', glyph[size], color)}>{n.zh}</span>
  )
  const label = `${n.zh} ${n.en}`
  const content = (
    <>
      {face}
      {size === 'md' && <span className="mt-1 font-sans text-[9px] text-neutral-500">{n.short}</span>}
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
