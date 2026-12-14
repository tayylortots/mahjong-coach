import { HUMAN } from '@/lib/game'
import type { Player } from '@/lib/mj'
import { Tile } from './Tile'

/** Called sets (pong, chow, kong), each in a dashed green frame. */
export function Melds({ p, reveal, size = 'sm', className = '' }: { p: Player; reveal: boolean; size?: 'sm' | 'xs'; className?: string }) {
  if (!p.melds.length) return null
  return (
    <div className={`flex flex-wrap items-end gap-2 ${className}`}>
      {p.melds.map((m, i) => (
        <span key={i} className="flex gap-px rounded-sm border border-dashed border-hk-green/50 p-0.5">
          {m.tiles.map((t, j) => (
            <Tile key={j} tile={t} size={size} back={m.concealed && m.type === 'kong' && !reveal && p.seat !== HUMAN} />
          ))}
        </span>
      ))}
    </div>
  )
}

/**
 * Flower and season tiles in their own small tray: a maroon 花 seal and the tiles.
 * A flower that matches the player's seat (worth 1 faan) gets a red ring.
 */
export function FlowerTray({ p, className = '' }: { p: Player; className?: string }) {
  if (!p.flowers.length) return null
  return (
    <span
      className={`inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-dashed border-hk-maroon/45 bg-hk-maroon/5 py-0.5 pr-2 pl-0.5 normal-case ${className}`}
      aria-label={`${p.flowers.length} flower${p.flowers.length > 1 ? 's' : ''}`}
    >
      <span className="seal seal-maroon size-5 font-zh text-[10px] font-bold" aria-hidden>花</span>
      {p.flowers.map((f, j) => {
        const own = (f - 34) % 4 === p.seatWind
        return (
          <span key={j} className={own ? 'rounded-[4px] ring-2 ring-hk-red ring-offset-1 ring-offset-card' : ''} title={own ? 'Own-seat flower: 1 faan' : undefined}>
            <Tile tile={f} size="xs" />
          </span>
        )
      })}
    </span>
  )
}
