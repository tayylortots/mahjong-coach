import { FLOWER_ART } from './flowerArt'

/*
 * Flat vector tile faces, drawn in a 30 x 40 box. Layouts follow the traditional
 * Hong Kong tiles (dot circles, bamboo sticks, the bird on 1 Bamboo, the framed
 * White dragon, flowers and seasons), redrawn with flat fills in the HK palette.
 */
const G = 'var(--hk-green)'
const R = 'var(--hk-red)'
const B = 'var(--suit-dots)'
const F = 'var(--tile-face)'

type P = [number, number, string]

// ---------- Dots 筒 ----------
function Dot({ x, y, r, c }: { x: number; y: number; r: number; c: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={c} />
      <circle cx={x} cy={y} r={r * 0.56} fill={F} />
      <circle cx={x} cy={y} r={r * 0.3} fill={c} />
    </g>
  )
}

const DOTS: { r: number; p: P[] }[] = [
  { r: 11, p: [] }, // 1 drawn specially
  { r: 6.2, p: [[15, 11, G], [15, 29, B]] },
  { r: 5.2, p: [[8, 8, G], [15, 20, R], [22, 32, B]] },
  { r: 5.2, p: [[9, 12, B], [21, 12, G], [9, 28, G], [21, 28, B]] },
  { r: 4.6, p: [[8, 9, B], [22, 9, G], [15, 20, R], [8, 31, G], [22, 31, B]] },
  { r: 4.3, p: [[9, 8, G], [21, 8, G], [9, 22, R], [21, 22, R], [9, 32, R], [21, 32, R]] },
  { r: 3.7, p: [[7, 5, G], [15, 9, G], [23, 13, G], [9, 23, R], [21, 23, R], [9, 33, R], [21, 33, R]] },
  { r: 3.9, p: [[9, 6, B], [21, 6, B], [9, 15.3, B], [21, 15.3, B], [9, 24.7, B], [21, 24.7, B], [9, 34, B], [21, 34, B]] },
  { r: 3.7, p: [[7, 9, G], [15, 9, G], [23, 9, G], [7, 20, R], [15, 20, R], [23, 20, R], [7, 31, B], [15, 31, B], [23, 31, B]] },
]

function Dots({ n }: { n: number }) {
  if (n === 1) {
    // One big medallion: green ring, red scalloped centre, navy core.
    const petals = Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2
      return <circle key={i} cx={15 + Math.cos(a) * 6.2} cy={20 + Math.sin(a) * 6.2} r={1.7} fill={R} />
    })
    return (
      <>
        <circle cx={15} cy={20} r={12} fill={G} />
        <circle cx={15} cy={20} r={10.2} fill={F} />
        <circle cx={15} cy={20} r={8.6} fill={B} />
        <circle cx={15} cy={20} r={7.4} fill={F} />
        {petals}
        <circle cx={15} cy={20} r={5.2} fill={F} />
        <circle cx={15} cy={20} r={3.4} fill={R} />
      </>
    )
  }
  const d = DOTS[n - 1]
  return <>{d.p.map(([x, y, c], i) => <Dot key={i} x={x} y={y} r={d.r} c={c} />)}</>
}

// ---------- Bamboo 索 ----------
function Stick({ x, y, h, c = G, rot = 0, w = 5 }: { x: number; y: number; h: number; c?: string; rot?: number; w?: number }) {
  return (
    // A flat-cut bar with one joint line across the middle.
    <g transform={`rotate(${rot} ${x} ${y + h / 2})`}>
      <rect x={x - w / 2} y={y} width={w} height={h} rx={0.6} fill={c} />
      <rect x={x - w / 2} y={y + h / 2 - 0.5} width={w} height={1} fill={F} />
    </g>
  )
}

function Bamboo({ n }: { n: number }) {
  const top = 3, bot = 23, h = 14
  switch (n) {
    case 1: return <Bird />
    case 2: return <><Stick x={15} y={top} h={h} /><Stick x={15} y={bot} h={h} c={B} /></>
    case 3: return <><Stick x={15} y={top} h={h} /><Stick x={9} y={bot} h={h} /><Stick x={21} y={bot} h={h} /></>
    case 4: return <>{[9, 21].flatMap((x) => [<Stick key={`t${x}`} x={x} y={top} h={h} c={x === 9 ? G : B} />, <Stick key={`b${x}`} x={x} y={bot} h={h} c={x === 9 ? B : G} />])}</>
    case 5: return <>
      {[7, 23].flatMap((x) => [<Stick key={`t${x}`} x={x} y={top} h={h} />, <Stick key={`b${x}`} x={x} y={bot} h={h} />])}
      <Stick x={15} y={13} h={h} c={R} />
    </>
    case 6: return <>{[7, 15, 23].flatMap((x) => [<Stick key={`t${x}`} x={x} y={top} h={h} />, <Stick key={`b${x}`} x={x} y={bot} h={h} />])}</>
    case 7: return <>
      <Stick x={15} y={1.5} h={11} c={R} />
      {[7, 15, 23].flatMap((x) => [<Stick key={`t${x}`} x={x} y={14} h={11} />, <Stick key={`b${x}`} x={x} y={27} h={11} />])}
    </>
    case 8: return <>
      {/* W over M, the traditional 8 Bamboo */}
      {[4.5, 11.5, 18.5, 25.5].map((x, i) => <Stick key={`t${x}`} x={x} y={3} h={14} w={4.4} rot={i % 2 ? 14 : -14} />)}
      {[4.5, 11.5, 18.5, 25.5].map((x, i) => <Stick key={`b${x}`} x={x} y={23} h={14} w={4.4} rot={i % 2 ? -14 : 14} />)}
    </>
    default: return <>{[7, 15, 23].flatMap((x) => [2, 14.5, 27].map((y) => <Stick key={`${x}${y}`} x={x} y={y} h={11} c={x === 15 ? R : G} />))}</>
  }
}

// 1 Bamboo: an abstract stroke bird: a ring body with a red dot head, a wing flick,
// two tail lines and a perch. Drawn, then centred on the face by its full extent.
function Bird() {
  const line = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  return (
    <g transform="translate(-1.2 -3.6)">
      <path d="M10 25.5 L4.5 35 M13 27.5 L9 37" stroke={B} strokeWidth={2.2} {...line} />
      <circle cx={16.5} cy={21} r={7} stroke={G} strokeWidth={2.6} fill="none" />
      <path d="M13.5 20 Q17 22 16 26" stroke={B} strokeWidth={2} {...line} />
      <path d="M13 31.5 H26" stroke={B} strokeWidth={2.2} {...line} />
      <circle cx={21} cy={13} r={3.6} fill={R} />
      <path d="M24.4 12.6 L28 13.6" stroke={B} strokeWidth={1.8} {...line} />
    </g>
  )
}

// ---------- White dragon 白 ----------
function WhiteDragon() {
  return (
    <>
      <rect x={4.5} y={5} width={21} height={30} rx={1.5} fill="none" stroke={B} strokeWidth={3} />
      <rect x={7.5} y={8} width={15} height={24} rx={0.8} fill="none" stroke={B} strokeWidth={1.5} />
    </>
  )
}

// ---------- Flowers 梅蘭菊竹 and seasons 春夏秋冬 ----------
const NUM_ZH = ['一', '二', '三', '四']

function Corner({ i, season }: { i: number; season: boolean }) {
  return season
    ? <text x={3} y={9} fontSize={8.5} fontWeight={800} fill={B} fontFamily="var(--font-display)">{i + 1}</text>
    : <text x={27} y={8.5} fontSize={7.5} fontWeight={700} fill={B} textAnchor="end" fontFamily="var(--font-zh)">{NUM_ZH[i]}</text>
}

function FlowerFace({ i }: { i: number }) {
  // Static markup from flowerArt.ts (fixed shapes, no user input).
  return <><g dangerouslySetInnerHTML={{ __html: FLOWER_ART[i] }} /><Corner i={i % 4} season={i >= 4} /></>
}

/** Returns an SVG face for tiles drawn as pictures, or null for text-glyph tiles (characters, winds, 中, 發). */
export function TileArt({ tile, className }: { tile: number; className?: string }) {
  let body: React.ReactNode = null
  if (tile >= 9 && tile < 18) body = <Dots n={tile - 8} />
  else if (tile >= 18 && tile < 27) body = <Bamboo n={tile - 17} />
  else if (tile === 33) body = <WhiteDragon />
  else if (tile >= 34) body = <FlowerFace i={tile - 34} />
  if (!body) return null
  return (
    <svg viewBox="0 0 30 40" className={className} aria-hidden preserveAspectRatio="xMidYMid meet">
      {body}
    </svg>
  )
}
