import { MJ } from '@/lib/mj'
import type { Burst, BurstKind } from '@/lib/game'

/*
 * Celebration bursts, drawn from the HK signboard moodboard:
 * - PONG / KONG: a maroon banner with curled-in ends (九龍大排檔 sign)
 * - CHOW / FLOWER: a green oval with a cream double ring (文記冰室 sign)
 * - WIN: a spiky red "pow" starburst with an offset print shadow (品質保証 burst)
 */
const LABEL: Record<BurstKind, { zh: string; en: string }> = {
  pong: { zh: '碰', en: 'Pong!' },
  kong: { zh: '槓', en: 'Kong!' },
  chow: { zh: '上', en: 'Chow!' },
  flower: { zh: '花', en: 'Flower!' },
  win: { zh: '食糊', en: 'Win!' },
}

// Where each seat's burst appears on the table: you (0) bottom, 1 right, 2 top, 3 left.
const SPOT = [
  'left-1/2 bottom-[22%] -translate-x-1/2',
  'right-[6%] top-[46%] -translate-y-1/2',
  'left-1/2 top-[14%] -translate-x-1/2',
  'left-[6%] top-[46%] -translate-y-1/2',
]

// A hand-drawn-looking starburst: alternating long and short spikes with a little fixed jitter.
function starPoints(cx: number, cy: number, rx: number, ry: number, spikes = 18) {
  const jitter = [1, 0.9, 1.05, 0.94, 1, 0.88, 1.04, 0.96, 1, 0.92, 1.06, 0.9, 1, 0.95, 1.03, 0.9, 1, 0.94]
  const pts: string[] = []
  for (let i = 0; i < spikes * 2; i++) {
    const a = (Math.PI * i) / spikes - Math.PI / 2
    const out = i % 2 === 0
    const k = out ? jitter[(i / 2) % jitter.length] : 0.72
    pts.push(`${(cx + Math.cos(a) * rx * k).toFixed(1)},${(cy + Math.sin(a) * ry * k).toFixed(1)}`)
  }
  return pts.join(' ')
}

function Shape({ kind }: { kind: BurstKind }) {
  const ink = 'var(--hk-red)', cream = '#fbf6ea', green = 'var(--hk-green)', maroon = 'var(--hk-maroon)'
  if (kind === 'win') {
    const p = starPoints(110, 80, 104, 74)
    return (
      <svg viewBox="0 0 220 160" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <polygon points={p} fill={ink} transform="translate(6 6)" />
        <polygon points={p} fill={cream} stroke={ink} strokeWidth="4" strokeLinejoin="round" />
      </svg>
    )
  }
  if (kind === 'pong' || kind === 'kong') {
    // Banner with concave, curled ends.
    const d = 'M24 14 H196 Q182 34 196 54 Q182 74 196 94 H24 Q38 74 24 54 Q38 34 24 14 Z'
    const inner = 'M36 22 H184 Q173 38 184 54 Q173 70 184 86 H36 Q47 70 36 54 Q47 38 36 22 Z'
    return (
      <svg viewBox="0 0 220 108" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <path d={d} fill={ink} transform="translate(5 5)" opacity=".35" />
        <path d={d} fill={maroon} stroke={maroon} strokeWidth="2" strokeLinejoin="round" />
        <path d={inner} fill="none" stroke={cream} strokeWidth="2" strokeLinejoin="round" />
      </svg>
    )
  }
  // Oval signboard with a double ring.
  return (
    <svg viewBox="0 0 200 110" className="absolute inset-0 size-full overflow-visible" aria-hidden>
      <ellipse cx="105" cy="60" rx="92" ry="48" fill={ink} opacity=".3" />
      <ellipse cx="100" cy="55" rx="92" ry="48" fill={green} />
      <ellipse cx="100" cy="55" rx="83" ry="40" fill="none" stroke={cream} strokeWidth="2" />
    </svg>
  )
}

export function Bursts({ bursts }: { bursts: Burst[] }) {
  return (
    <>
      {bursts.map((b) => {
        const l = LABEL[b.kind]
        const win = b.kind === 'win'
        const banner = b.kind === 'pong' || b.kind === 'kong'
        const size = win ? 'h-40 w-56' : banner ? 'h-24 w-48' : 'h-24 w-44'
        const text = win ? 'text-hk-red' : 'text-[#fbf6ea]'
        return (
          <div key={b.id} className={`pointer-events-none absolute z-30 ${SPOT[b.seat]}`} role="status" aria-label={`${l.en.replace('!', '')}`}>
            <div className={`pow relative grid place-items-center ${size}`}>
              <Shape kind={b.kind} />
              <div className={`relative flex flex-col items-center leading-none ${text}`}>
                <span className={`font-serif font-black ${win ? 'text-5xl' : 'text-3xl'}`}>{l.zh}</span>
                <span className="mt-1 font-display text-sm font-extrabold uppercase tracking-wide">
                  {l.en}{b.kind === 'flower' ? ` ${MJ.tileName(b.tile).zh}` : ''}
                </span>
              </div>
            </div>
          </div>
        )
      })}
    </>
  )
}
