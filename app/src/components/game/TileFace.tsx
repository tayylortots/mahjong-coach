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
    <g transform={`rotate(${rot} ${x} ${y + h / 2})`}>
      <rect x={x - w / 2} y={y} width={w} height={h} rx={w / 2} fill={c} />
      <rect x={x - w / 2} y={y + h / 2 - 0.45} width={w} height={1.1} fill={F} />
      <rect x={x - 0.45} y={y + 1.2} width={0.9} height={h / 2 - 2} rx={0.45} fill={F} opacity={0.55} />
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

// 1 Bamboo: a small flat bird perched on a stick.
function Bird() {
  return (
    <>
      {/* tail feathers */}
      <path d="M13 27 L8 38 L11 38 L15 29 Z" fill={G} />
      <path d="M15 28 L15 39 L18 39 L17 28 Z" fill={B} />
      <path d="M17 27 L22 37 L24 35 L19 26 Z" fill={G} />
      {/* body */}
      <ellipse cx={15.5} cy={20} rx={6.5} ry={8.5} fill={G} />
      <ellipse cx={17} cy={21.5} rx={3.4} ry={5.6} fill={F} />
      {/* wing */}
      <path d="M10 17 Q7 25 13 28 Q12 22 15 18 Z" fill={B} />
      {/* head, crest, beak, eye */}
      <path d="M12 6 Q13 2 16 4 Q15 5 15 6 Z" fill={R} />
      <circle cx={15.5} cy={10} r={4.6} fill={R} />
      <path d="M19.6 9.2 L24 10.5 L19.6 11.8 Z" fill={B} />
      <circle cx={16.8} cy={9.2} r={1.3} fill={F} />
      <circle cx={17} cy={9.2} r={0.6} fill={B} />
      {/* perch */}
      <rect x={5} y={29} width={20} height={2.4} rx={1.2} fill={B} />
    </>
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
    ? <text x={3} y={9} fontSize={9} fontWeight={800} fill={B} fontFamily="var(--font-display)">{i + 1}</text>
    : <text x={27} y={9} fontSize={8} fontWeight={700} fill={B} textAnchor="end" fontFamily="var(--font-zh)">{NUM_ZH[i]}</text>
}

function Blossom({ x, y, r, c = R, petals = 5 }: { x: number; y: number; r: number; c?: string; petals?: number }) {
  return (
    <g>
      {Array.from({ length: petals }, (_, i) => {
        const a = (i / petals) * Math.PI * 2 - Math.PI / 2
        return <circle key={i} cx={x + Math.cos(a) * r * 0.62} cy={y + Math.sin(a) * r * 0.62} r={r * 0.52} fill={c} />
      })}
      <circle cx={x} cy={y} r={r * 0.32} fill={F} />
    </g>
  )
}

function Leaf({ d, c = G }: { d: string; c?: string }) { return <path d={d} fill={c} /> }

const PLANTS: (() => React.ReactNode)[] = [
  // 梅 Plum: dark branch, red blossoms
  () => <>
    <path d="M6 37 Q10 28 14 25 Q19 21 22 13" stroke={B} strokeWidth={2.6} fill="none" strokeLinecap="round" />
    <path d="M14 25 Q9 21 8 15" stroke={B} strokeWidth={2} fill="none" strokeLinecap="round" />
    <Blossom x={22} y={13} r={5} /><Blossom x={8.5} y={15} r={3.6} /><Blossom x={16} y={30} r={3.4} />
  </>,
  // 蘭 Orchid: long blades, small red flower
  () => <>
    <Leaf d="M15 38 Q6 26 4 14 Q10 26 16 36 Z" /><Leaf d="M15 38 Q16 24 13 12 Q19 24 17 37 Z" />
    <Leaf d="M16 38 Q22 28 27 22 Q23 31 18 38 Z" c={B} />
    <Blossom x={21} y={15} r={4.2} petals={3} /><Blossom x={9} y={22} r={2.8} petals={3} />
  </>,
  // 菊 Chrysanthemum: many-petalled head on a stem
  () => <>
    <path d="M15 38 L15 22" stroke={G} strokeWidth={2.4} />
    <Leaf d="M15 32 Q8 31 6 25 Q12 26 15 30 Z" /><Leaf d="M15 29 Q22 28 24 22 Q18 23 15 27 Z" />
    <Blossom x={15} y={16} r={8} petals={12} /><circle cx={15} cy={16} r={2.6} fill={B} />
  </>,
  // 竹 Bamboo: two stalks with nodes and leaves
  () => <>
    {[11, 19].map((x, j) => <g key={x}>
      <rect x={x - 1.4} y={j ? 10 : 6} width={3.6} height={j ? 28 : 32} rx={1.2} fill={G} />
      {[14, 22, 30].map((y) => <rect key={y} x={x - 1.9} y={y + j * 2} width={3.8} height={0.9} fill={F} />)}
    </g>)}
    <Leaf d="M19 12 Q25 8 28 9 Q24 13 19 13 Z" /><Leaf d="M11 9 Q5 5 3 7 Q7 11 11 10 Z" c={B} />
    <Leaf d="M19 20 Q26 19 28 22 Q23 23 19 21 Z" c={B} />
  </>,
  // 春 Spring: a sprout with a bud opening
  () => <>
    <path d="M15 38 Q14 28 15 20" stroke={G} strokeWidth={2.4} fill="none" />
    <Leaf d="M15 31 Q7 30 5 23 Q12 24 15 29 Z" /><Leaf d="M15 26 Q23 24 25 18 Q18 19 15 24 Z" />
    <Blossom x={15} y={15} r={6} /><circle cx={15} cy={15} r={1.6} fill={B} />
  </>,
  // 夏 Summer: lotus over a pad
  () => <>
    <ellipse cx={15} cy={33} rx={11} ry={3.6} fill={G} /><path d="M15 33 L15 24" stroke={G} strokeWidth={2.2} />
    <path d="M15 24 Q8 21 8 13 Q12 17 15 24 Z" fill={R} /><path d="M15 24 Q22 21 22 13 Q18 17 15 24 Z" fill={R} />
    <path d="M15 24 Q11 16 15 9 Q19 16 15 24 Z" fill={R} /><path d="M15 24 Q13 19 15 15 Q17 19 15 24 Z" fill={F} />
  </>,
  // 秋 Autumn: a branch of red and navy leaves
  () => <>
    <path d="M7 38 Q13 26 22 12" stroke={B} strokeWidth={2.4} fill="none" strokeLinecap="round" />
    <Leaf d="M22 12 Q28 6 26 3 Q19 6 22 12 Z" c={R} /><Leaf d="M18 19 Q11 15 9 9 Q17 11 18 19 Z" c={R} />
    <Leaf d="M15 25 Q22 24 26 19 Q18 18 15 25 Z" c={G} /><Leaf d="M11 31 Q4 30 3 24 Q10 25 11 31 Z" c={R} />
  </>,
  // 冬 Winter: a navy snowflake
  () => <g stroke={B} strokeWidth={2.4} strokeLinecap="round">
    {[0, 60, 120].map((a) => <line key={a} x1={15} y1={11} x2={15} y2={33} transform={`rotate(${a} 15 22)`} />)}
    {[0, 60, 120, 180, 240, 300].map((a) => <g key={a} transform={`rotate(${a} 15 22)`}>
      <line x1={15} y1={15} x2={12} y2={12.5} /><line x1={15} y1={15} x2={18} y2={12.5} />
    </g>)}
    <circle cx={15} cy={22} r={1.8} fill={R} stroke="none" />
  </g>,
]

function FlowerFace({ i }: { i: number }) {
  return <>{PLANTS[i]()}<Corner i={i % 4} season={i >= 4} /></>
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
