import { HUMAN } from '@/lib/game'
import type { Player } from '@/lib/mj'
import { Tile } from './Tile'

export function Melds({ p, reveal }: { p: Player; reveal: boolean }) {
  if (!p.melds.length && !p.flowers.length) return null
  return (
    <div className="mt-1.5 flex flex-wrap items-end gap-2">
      {p.melds.map((m, i) => (
        <span key={i} className="flex gap-px rounded-sm border border-dashed border-hk-green/50 p-0.5">
          {m.tiles.map((t, j) => (
            <Tile key={j} tile={t} back={m.concealed && m.type === 'kong' && !reveal && p.seat !== HUMAN} />
          ))}
        </span>
      ))}
      {p.flowers.length > 0 && (
        <span className="flex gap-px">{p.flowers.map((f, j) => <Tile key={j} tile={f} />)}</span>
      )}
    </div>
  )
}

