import { MJ } from '@/lib/mj'
import { Tile } from './Tile'
import { RichText } from './RichText'

// "123m 55p" -> tile kinds; z = honors 1-7 (East South West North Red Green White); f = flowers 1-8.
function T(code: string): number[][] {
  return code.split(' ').map((g) => {
    const m = g.match(/^(\d+)([mpszf])$/)!
    const base = { m: 0, p: 9, s: 18, z: 27, f: 34 }[m[2] as 'm' | 'p' | 's' | 'z' | 'f']
    return [...m[1]].map((d) => base + Number(d) - 1)
  })
}

type Row = { key: string; faan?: string; what: string; example?: string }
// Each pattern with a one-line explanation and an example hand (groups separated by spaces).
const ROWS: Row[] = [
  { key: 'selfDrawn', what: 'Win with a tile you drew yourself, not someone’s discard.' },
  { key: 'concealed', what: 'Win without calling pong, kong or chow from anyone.' },
  { key: 'noFlowers', what: 'You were dealt no flower or season tiles.', example: '' },
  { key: 'ownFlower', what: 'A flower or season matching your seat: East = 1, South = 2…', example: '15f 26f 37f 48f' },
  { key: 'dragonPong', what: 'Three of one dragon.', example: '555z' },
  { key: 'seatWind', what: 'Three of your own seat’s wind (East seat shown).', example: '111z' },
  { key: 'roundWind', what: 'Three of the round’s wind (East round shown).', example: '111z' },
  { key: 'allChows', what: 'Every set is a run.', example: '123m 456p 789s 234s 55m' },
  { key: 'allPongs', what: 'Every set is three of a kind.', example: '111m 555p 999s 222z 66z' },
  { key: 'mixedSuit', what: 'One suit plus honor tiles.', example: '123m 456m 789m 111z 77z' },
  { key: 'smallDragons', what: 'Two dragon pongs and a pair of the third.', example: '555z 666z 77z' },
  { key: 'pureSuit', what: 'Every tile from a single suit.', example: '123p 345p 567p 789p 99p' },
  { key: 'bigDragons', what: 'Pongs of all three dragons.', example: '555z 666z 777z' },
  { key: 'allHonors', faan: 'Limit', what: 'Only winds and dragons.', example: '111z 222z 555z 666z 44z' },
  { key: 'thirteenOrphans', faan: 'Limit', what: 'One of each 1, 9, wind and dragon, plus one pair.', example: '19m 19p 19s 1234567z 1z' },
]

/** The scoring guide: each pattern with its faan, a short explanation and an example in tiles. */
export function ScoringTable() {
  const F = MJ.DEFAULT_FAAN, H = MJ.HAND
  return (
    <ul className="flex flex-col">
      {ROWS.map((r) => {
        const [zh, en] = H[r.key]
        const faan = r.faan ?? `${F[r.key]} faan`
        return (
          <li key={r.key} className="border-b border-dashed border-hk-green/30 py-3 last:border-0">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-sm"><span className="font-zh font-bold">{zh}</span> {en}</span>
              <span className={`inline-flex h-5 shrink-0 items-center rounded-full px-2 text-xs font-bold ${r.faan ? 'bg-hk-red text-[#fbf6ea]' : 'bg-hk-green text-[#fbf6ea]'}`}>{faan}</span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground"><RichText text={r.what} glossary /></p>
            {r.example && (
              <div className="mt-2 flex flex-wrap items-end gap-x-2 gap-y-1" aria-hidden>
                {T(r.example).map((g, i) => (
                  <span key={i} className="flex gap-px">{g.map((t, j) => <Tile key={j} tile={t} size="xs" />)}</span>
                ))}
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
