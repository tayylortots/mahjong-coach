import { useEffect, useRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { TileFaceAt } from './Tile'
import { Button } from '@/components/ui/button'
import { MJ } from '@/lib/mj'
import { HUMAN, type GameController } from '@/lib/game'

/*
 * Opening sequence for a new game, as at a real Hong Kong table:
 * 1 抽位 draw seat winds, 2 洗牌 wash the tiles, 3 擲骰 roll three dice, 4 派牌 deal.
 * Styled like the rest of the table: a cream signboard panel, the same tile faces and backs.
 * Everything is placed from the panel's measured size so nothing overlaps on small screens.
 */
const STAGES = [
  { zh: '抽位', en: 'Drawing seats', note: 'Four wind tiles are shuffled face down; each player takes one to find their seat.' },
  { zh: '洗牌', en: 'Washing the tiles', note: 'All tiles are mixed face down, then stacked into four walls.' },
  { zh: '擲骰', en: 'Rolling the dice', note: 'East rolls three dice; the total says where to break the wall.' },
  { zh: '派牌', en: 'Dealing', note: 'Four tiles each, three times round, then East takes two and everyone else one.' },
]
// Chinese dice: the 1 and 4 faces have red pips.
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }

/** Pace of the whole intro: raise to slow everything down. */
const SLOW = 1.2
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms * SLOW))
const rand = (a: number, b: number) => a + Math.random() * (b - a)

/** A tile drawn like the Tile component: cream face or green back, tile-edge outline and lip. */
function tileEl(k: number, face?: string) {
  const el = document.createElement('div')
  const w = 28 * k, h = 38 * k
  Object.assign(el.style, {
    position: 'absolute', left: '0', top: '0', width: `${w}px`, height: `${h}px`, marginLeft: `${-w / 2}px`, marginTop: `${-h / 2}px`,
    borderRadius: `${4 * k}px`, border: '1.5px solid var(--tile-edge)', boxShadow: '0 2px 0 var(--tile-edge)',
    background: face ? 'var(--tile-face)' : 'var(--tile-back)', color: 'var(--tile-ink)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    font: `700 ${Math.round(17 * k)}px/1 var(--font-zh)`, willChange: 'transform',
  })
  if (face) el.textContent = face
  return el
}

function diceFace(el: HTMLElement, n: number, k: number) {
  el.innerHTML = ''
  for (let i = 0; i < 9; i++) {
    const d = document.createElement('span')
    const on = PIPS[n].includes(i)
    const s = 7 * k
    Object.assign(d.style, {
      width: `${s}px`, height: `${s}px`, borderRadius: '9999px', justifySelf: 'center', alignSelf: 'center',
      // The lone pip on the 1 face is bigger; scaling keeps it centred without changing the grid.
      transform: n === 1 ? 'scale(1.6)' : '',
      background: on ? (n === 1 || n === 4 ? 'var(--hk-red)' : 'var(--tile-ink)') : 'transparent',
    })
    el.appendChild(d)
  }
}

export function IntroOverlay({ c }: { c: GameController }) {
  const stageArea = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState(0)
  const [caption, setCaption] = useState('')
  const [leaving, setLeaving] = useState(false)
  const [waiting, setWaiting] = useState(false)
  const [last, setLast] = useState(false)
  const nextRef = useRef<() => void>(() => {})

  useEffect(() => {
    const g = c.game!
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { c.finishIntro(); return }
    let cancelled = false
    const anims: Animation[] = []
    const roots: Root[] = [] // your revealed tile faces
    const L = layer.current!
    const play = (el: HTMLElement, frames: Keyframe[], o: KeyframeAnimationOptions) => {
      const a = el.animate(frames, { fill: 'forwards', easing: 'cubic-bezier(.25,.7,.3,1)', ...o, duration: Number(o.duration ?? 0) * SLOW, delay: Number(o.delay ?? 0) * SLOW })
      anims.push(a)
      return a.finished.catch(() => undefined)
    }
    // Each step waits for Next; Next during motion jumps to the end of the motion.
    let release: (() => void) | null = null
    const waitNext = (final = false) => new Promise<void>((res) => { setLast(final); setWaiting(true); release = res })
    nextRef.current = () => {
      if (release) { const r = release; release = null; setWaiting(false); r(); return }
      anims.forEach((a) => { if (a.playState === 'running' || a.playState === 'paused') a.finish() })
    }
    const at = (x: number, y: number, r = 0, s = 1) => `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`

    async function run() {
      const { width: W, height: H } = stageArea.current!.getBoundingClientRect()
      const k = Math.max(0.6, Math.min(1, Math.min(W, H) / 460))
      const tw = 28 * k, th = 38 * k
      const cx = W / 2, cy = H / 2
      const m = th * 0.9 // panel edge to a seat tile's center (and to the dealt hand's centre line)
      // Walls form a square inside the seats, sized so the four sides never touch.
      const r = Math.min(W / 2 - m - tw * 1.9, H / 2 - m - th * 2.6)
      // A real table: 144 tiles, four walls of 18 stacks, two tiles high.
      const STACKS = 18
      // While seats are drawn, each wind tile sits mid-edge. From the wash on, it shrinks into a
      // compact label centred on that side, just outside the player's hand (side labels run along
      // the edge, like the side hands). The table tile size is the largest for which no hand, wall
      // or label overlaps another or leaves the table.
      const YOU_S = 1.3
      const lh = Math.round(20 * k) // label height
      const labels = [0, 1, 2, 3].map((seat) => {
        const w = g.players[seat].seatWind, you = seat === HUMAN
        const el = document.createElement('div')
        Object.assign(el.style, {
          position: 'absolute', left: '0', top: '0', height: `${lh}px`, display: 'flex', alignItems: 'center', gap: `${4 * k}px`,
          whiteSpace: 'nowrap', padding: you ? `0 ${8 * k}px` : '0', borderRadius: '9999px', opacity: '0',
          background: you ? 'var(--hk-red)' : 'transparent', color: you ? '#fbf6ea' : 'var(--hk-green)',
          font: `700 ${Math.max(10, Math.round(12 * k))}px/1 var(--font-sans)`, letterSpacing: '0.02em',
        })
        const zh = document.createElement('span')
        zh.textContent = MJ.WIND_ZH[w]
        Object.assign(zh.style, { font: `900 ${Math.round(14 * k)}px/1 var(--font-zh)`, color: you ? '#fbf6ea' : w === 0 ? 'var(--hk-red)' : 'var(--tile-ink)' })
        el.append(...(you ? [document.createTextNode('You · '), zh, document.createTextNode(MJ.WIND_EN[w])] : [zh, document.createTextNode(MJ.WIND_EN[w])]))
        L.appendChild(el)
        return el
      })
      const lw = labels.map((el) => el.offsetWidth)
      const layout = (twT: number, hug: boolean) => {
        const thT = twT * (th / tw), gapT = twT * 1.02, lift = 3.5 * k * (twT / tw)
        const half = 6.5 * twT * 1.06 + twT / 2 // a 14-tile hand's half length
        const g = 8 * k // breathing room between things
        const lo = 4 * k // label to hand gap
        const eMin = 4 + lh + lo + thT / 2 // table edge to a hand's centre line, with its label outside it
        const rw = Math.min(H / 2, W / 2) - eMin - thT / 2 - g - thT / 2 - lift
        // Hands sit about a tile's length outside their wall, or as far out as the label allows.
        const reach = rw + thT / 2 + lift + thT * 0.8 + thT / 2
        const eV = hug ? Math.max(eMin, H / 2 - reach) : eMin, eH = hug ? Math.max(eMin, W / 2 - reach) : eMin
        const rects: [number, number, number, number][] = [] // centre x, centre y, w, h
        rects.push([cx, H - eV, half * 2, thT], [W - eH, cy, thT, half * 2], [cx, eV, half * 2, thT], [eH, cy, thT, half * 2])
        rects.push([cx, cy + rw - lift / 2, STACKS * gapT, thT + lift], [cx, cy - rw - lift / 2, STACKS * gapT, thT + lift])
        rects.push([cx + rw, cy, thT, STACKS * gapT], [cx - rw, cy, thT, STACKS * gapT])
        const out = thT / 2 + lo + lh / 2 // hand centre line to label centre
        const marks: [number, number][] = [[cx, H - eV + out], [W - eH + out, cy], [cx, eV - out], [eH - out, cy]]
        marks.forEach(([x, y], seat) => rects.push(seat % 2 ? [x, y, lh, lw[seat]] : [x, y, lw[seat], lh]))
        let ok = rw > 9 * gapT + thT / 2
        for (let i = 0; i < rects.length && ok; i++) {
          const [x, y, w, h] = rects[i]
          if (x - w / 2 < 2 || x + w / 2 > W - 2 || y - h / 2 < 2 || y + h / 2 > H - 2) ok = false
          for (let j = i + 1; j < rects.length && ok; j++) {
            const [x2, y2, w2, h2] = rects[j]
            if (Math.abs(x - x2) < (w + w2) / 2 + 2 && Math.abs(y - y2) < (h + h2) / 2 + 2) ok = false
          }
        }
        return { ok, rw, marks, eV, eH }
      }
      // Largest size for each arrangement; prefer hands hugging the walls unless that costs real size.
      const best = (hug: boolean) => {
        let lo = 5, hi = tw // never bigger than the seat tiles
        for (let it = 0; it < 24; it++) { const mid = (lo + hi) / 2; if (layout(mid, hug).ok) lo = mid; else hi = mid }
        return lo
      }
      const hugT = best(true), edgeT = best(false)
      const useHug = hugT >= edgeT * 0.95
      const twBest = useHug ? hugT : edgeT
      const sT = twBest / tw
      const { rw, marks: seatPos, eV, eH } = layout(twBest, useHug)
      const kT = k * sT, twT = tw * sT, thT = th * sT
      const edgePos = [[cx, H - m], [W - m, cy], [cx, m], [m, cy]] // where wind tiles land when seats are drawn
      const gap = twT * 1.02

      // 1. Draw seats.
      setStage(0)
      const row = (i: number) => cx + (i - 1.5) * (tw + 10 * k)
      const pos = [0, 1, 2, 3]
      const winds = pos.map((s) => { const el = tileEl(k); el.style.transform = at(row(s), cy); L.appendChild(el); return el })
      await Promise.all(winds.map((el, i) => play(el, [{ opacity: 0, transform: at(row(i), cy + 20) }, { opacity: 1, transform: at(row(i), cy) }], { duration: 400, delay: i * 80 })))
      for (let pass = 0; pass < 2; pass++) {
        const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5)
        await Promise.all(winds.map((el, i) => {
          const from = row(pos[i]), to = row(order[i])
          pos[i] = order[i]
          el.style.transform = at(to, cy)
          return play(el, [{ transform: at(from, cy) }, { transform: at((from + to) / 2, cy + (i % 2 ? -1 : 1) * th * 0.9) }, { transform: at(to, cy) }], { duration: 550, easing: 'ease-in-out' })
        }))
        if (cancelled) return
      }
      await Promise.all(winds.map((el, i) => play(el, [{ transform: `${at(row(pos[i]), cy)} scaleX(1)` }, { transform: `${at(row(pos[i]), cy)} scaleX(0)` }], { duration: 220, easing: 'ease-in' })))
      winds.forEach((el, s) => {
        const w = g.players[s].seatWind
        el.style.background = 'var(--tile-face)'
        el.style.color = w === 0 ? 'var(--hk-red)' : 'var(--tile-ink)'
        el.textContent = MJ.WIND_ZH[w]
        // English note under each wind; yours is a red "You" tag (above your tile, since you sit at the bottom).
        const you = s === HUMAN
        const lab = document.createElement('div')
        Object.assign(lab.style, {
          position: 'absolute', left: '50%', transform: 'translateX(-50%)', whiteSpace: 'nowrap',
          [you ? 'bottom' : 'top']: `calc(100% + ${6 * k}px)`,
          font: `700 ${Math.max(10, Math.round(11 * k))}px/1.2 var(--font-sans)`, letterSpacing: '0.02em',
          color: you ? '#fbf6ea' : 'var(--hk-green)', background: you ? 'var(--hk-red)' : 'transparent',
          padding: you ? '2px 8px' : '0', borderRadius: '9999px',
        })
        lab.textContent = you ? `You · ${MJ.WIND_EN[w]}` : MJ.WIND_EN[w]
        el.appendChild(lab)
      })
      await Promise.all(winds.map((el, i) => play(el, [{ transform: `${at(row(pos[i]), cy)} scaleX(0)` }, { transform: `${at(row(pos[i]), cy)} scaleX(1)` }], { duration: 260, easing: 'ease-out' })))
      await sleep(500)
      await Promise.all(winds.map((el, s) => play(el, [{ transform: at(row(pos[s]), cy) }, { transform: at(edgePos[s][0], edgePos[s][1], 0, s === HUMAN ? YOU_S : 1) }], { duration: 850, delay: s * 120 })))
      const w = g.players[HUMAN].seatWind
      setCaption(`You drew ${MJ.WIND_ZH[w]} ${MJ.WIND_EN[w]}.${w === 0 ? ' East deals, so you go first.' : ' East deals and goes first.'}`)
      await waitNext()
      if (cancelled) return

      // 2. Wash: tiles spill into a pile, then four players each scrub their own section in
      // overlapping bursts (different times, directions and speeds), like a real table.
      setStage(1); setCaption('')
      // Each wind tile slides along its own edge to sit beside where that player's hand will go.
      winds.forEach((el, s) => play(el, [
        { transform: at(edgePos[s][0], edgePos[s][1], 0, s === HUMAN ? YOU_S : 1), opacity: 1 },
        { transform: at(seatPos[s][0], seatPos[s][1], 0, 0.45), opacity: 0 },
      ], { duration: 500, easing: 'cubic-bezier(.4,0,.6,1)' }))
      labels.forEach((el, s) => {
        const [x, y] = seatPos[s], rot = s === 1 ? -90 : s === 3 ? 90 : 0
        const pos = `translate(${x - lw[s] / 2}px, ${y - lh / 2}px) rotate(${rot}deg)`
        play(el, [{ transform: `${pos} scale(0.6)`, opacity: 0 }, { transform: pos, opacity: 1 }], { duration: 350, delay: 300 })
      })
      const N = STACKS * 8 // 144
      const tiles = Array.from({ length: N }, () => { const el = tileEl(kT); el.style.opacity = '0'; L.appendChild(el); return el })
      // Tiles are solid: keep centres at least about a tile's length apart (rotation-agnostic).
      const D = thT * 0.98
      const R = Math.max(r * 0.8, Math.sqrt(N) * D * 0.62)
      const separate = (ps: { x: number; y: number; vx?: number; vy?: number }[], passes: number) => {
        for (let it = 0; it < passes; it++) {
          for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
            const a = ps[i], c2 = ps[j]
            let dx = c2.x - a.x, dy = c2.y - a.y, d = Math.hypot(dx, dy)
            if (d >= D) continue
            if (d < 0.01) { dx = Math.random() - 0.5; dy = Math.random() - 0.5; d = Math.hypot(dx, dy) }
            const nx = dx / d, ny = dy / d, push = (D - d) / 2
            a.x -= nx * push; a.y -= ny * push; c2.x += nx * push; c2.y += ny * push
            if (a.vx !== undefined && a.vy !== undefined && c2.vx !== undefined && c2.vy !== undefined) {
              // cancel the approaching part of their velocities so they don't keep grinding into each other
              const rel = (c2.vx - a.vx) * nx + (c2.vy - a.vy) * ny
              if (rel < 0) { a.vx += nx * rel * 0.5; a.vy += ny * rel * 0.5; c2.vx -= nx * rel * 0.5; c2.vy -= ny * rel * 0.5 }
            }
          }
          for (const p of ps) {
            const d = Math.hypot(p.x - cx, p.y - cy)
            if (d > R) { p.x = cx + ((p.x - cx) / d) * R; p.y = cy + ((p.y - cy) / d) * R }
          }
        }
      }
      const cur = tiles.map(() => {
        const a = rand(0, Math.PI * 2), d = Math.sqrt(Math.random()) * r * 0.72
        return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, rot: rand(-180, 180) }
      })
      separate(cur, 40)
      await Promise.all(tiles.map((el, i) => play(el, [
        { transform: at(cx, cy, 0, 0.6), opacity: 0 },
        { transform: at(cur[i].x, cur[i].y, cur[i].rot), opacity: 1 },
      ], { duration: 550, delay: rand(0, 160), easing: 'cubic-bezier(.2,.8,.3,1)' })))
      if (cancelled) return

      // Each player scrubs the part of the pile nearest them: their hand makes loose circles,
      // and tiles near the hand get pushed along with momentum and friction. Bursts are staggered
      // and overlap, so different sections churn at different times. The motion is simulated up
      // front, then played back as smooth per-tile paths.
      const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]]
      const base = dirs.map(([dx, dy]) => ({ x: cx + dx * r * 0.16, y: cy + dy * r * 0.16 }))
      const bursts: { g: number; start: number; dur: number; spin: number; phase: number; period: number }[] = []
      for (let round = 0; round < 3; round++) {
        const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5)
        order.forEach((g, n) => bursts.push({
          g, start: round * 0.95 + n * 0.22 + rand(0, 0.12), dur: rand(0.75, 1.0),
          spin: (g % 2 ? 1 : -1) * (round % 2 ? -1 : 1), phase: rand(0, Math.PI * 2), period: rand(0.4, 0.6),
        }))
      }
      const T = Math.max(...bursts.map((q) => q.start + q.dur)) + 0.25
      const dt = 1 / 40, steps = Math.ceil(T / dt)
      const rho = r * 0.3, sigma = r * 0.32
      const st = cur.map((p) => ({ ...p, vx: 0, vy: 0, vr: 0 }))
      const track = st.map((p) => [{ x: p.x, y: p.y, rot: p.rot }])
      for (let n = 1; n <= steps; n++) {
        const t = n * dt
        for (const q of bursts) {
          const u = (t - q.start) / q.dur
          if (u <= 0 || u >= 1) continue
          const env = Math.sin(Math.PI * u) ** 2
          const w = (q.spin * 2 * Math.PI) / q.period
          const ang = q.phase + w * (t - q.start)
          const hx = base[q.g].x + Math.cos(ang) * rho, hy = base[q.g].y + Math.sin(ang) * rho
          const hvx = -Math.sin(ang) * rho * w, hvy = Math.cos(ang) * rho * w
          for (const p of st) {
            const dx = p.x - hx, dy = p.y - hy
            const f = env * Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma))
            if (f < 0.01) continue
            // drag along with the hand, swirl around it, and a little pull in so tiles stay gathered
            p.vx += (hvx * 1.4 - dy * q.spin * 1.2 - dx * 0.6) * f * dt * 9
            p.vy += (hvy * 1.4 + dx * q.spin * 1.2 - dy * 0.6) * f * dt * 9
            p.vr += q.spin * 900 * f * dt * (0.4 + Math.random() * 1.2)
          }
        }
        // keep the pile centred: hands churn it in place rather than dragging the whole mass away
        const mvx = st.reduce((a, p) => a + p.vx, 0) / st.length, mvy = st.reduce((a, p) => a + p.vy, 0) / st.length
        const mx = st.reduce((a, p) => a + p.x, 0) / st.length, my = st.reduce((a, p) => a + p.y, 0) / st.length
        for (const p of st) { p.vx -= mvx * 0.7 + (mx - cx) * 1.5 * dt; p.vy -= mvy * 0.7 + (my - cy) * 1.5 * dt }
        for (const p of st) {
          // the pile slumps back together so it never opens big gaps
          const off = Math.hypot(p.x - cx, p.y - cy)
          // a steady settle toward the middle (constant strength, so holes near the centre refill too)
          if (off > r * 0.12) {
            const k2 = (off > r * 0.5 ? 1.6 : 1) * r * 0.9
            p.vx += ((cx - p.x) / off) * k2 * dt; p.vy += ((cy - p.y) / off) * k2 * dt
          }
          p.vx *= 0.93; p.vy *= 0.93; p.vr *= 0.9
          p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt
          const d = Math.hypot(p.x - cx, p.y - cy)
          if (d > R) { p.vx *= -0.3; p.vy *= -0.3 }
        }
        separate(st, 3)
        if (n % 2 === 0 || n === steps) st.forEach((p, i) => track[i].push({ x: p.x, y: p.y, rot: p.rot }))
      }
      await Promise.all(tiles.map((el, i) => play(el,
        track[i].map((q) => ({ transform: at(q.x, q.y, q.rot), opacity: 1 })),
        { duration: T * 1000, easing: 'linear' })))
      st.forEach((p, i) => { cur[i] = p })
      if (cancelled) return
      const lift = 3.5 * kT // the top tile of a stack sits slightly raised
      const wallPos = (i: number) => {
        const w = Math.floor(i / 36), j = Math.floor((i % 36) / 2), l = i % 2
        const o = (j - (STACKS - 1) / 2) * gap
        const [x, y, rot] = w === 0 ? [cx + o, cy + rw, 0] : w === 1 ? [cx + rw, cy - o, 90] : w === 2 ? [cx - o, cy - rw, 0] : [cx - rw, cy + o, 90]
        return [x, y - l * lift, rot]
      }
      await Promise.all(tiles.map((el, i) => { const [x, y, rot] = wallPos(i); return play(el, [{}, { transform: at(x, y, rot), opacity: 1 }], { duration: 650, delay: (i % 36) * 12 + Math.floor(i / 36) * 60 }) }))
      setCaption('Four walls, one on each side of the table. Next, East rolls the dice.')
      await waitNext()
      if (cancelled) return

      // 3. Roll three dice inside the walls.
      setStage(2); setCaption('')
      const ds = Math.min(40 * k, (2 * rw - thT) / 4.6)
      const dice = [0, 1, 2].map((i) => {
        const d = document.createElement('div')
        Object.assign(d.style, {
          position: 'absolute', left: `${cx + (i - 1) * ds * 1.25 - ds / 2}px`, top: `${cy - ds / 2}px`, width: `${ds}px`, height: `${ds}px`,
          borderRadius: `${ds * 0.2}px`, background: 'var(--tile-face)', border: '1.5px solid var(--tile-edge)', boxShadow: '0 2px 0 var(--tile-edge)',
          display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gridTemplateRows: 'repeat(3,1fr)', padding: `${ds * 0.14}px`, boxSizing: 'border-box',
        })
        diceFace(d, 1 + ((i * 2) % 6), ds / 40)
        L.appendChild(d)
        return d
      })
      const spin = setInterval(() => dice.forEach((d) => diceFace(d, 1 + Math.floor(Math.random() * 6), ds / 40)), 110)
      await Promise.all(dice.map((d, i) => play(d, [
        { transform: `translate(${rand(-r * 0.5, r * 0.5)}px, ${rand(-r * 0.4, r * 0.4)}px) rotate(0deg)`, opacity: 0 },
        { opacity: 1, offset: 0.1 },
        { transform: `translate(${rand(-r * 0.2, r * 0.2)}px, ${rand(-r * 0.2, r * 0.2)}px) rotate(${rand(300, 640)}deg)`, offset: 0.6 },
        { transform: 'translate(0, 0) rotate(0deg)', opacity: 1 },
      ], { duration: 1600 + i * 150, easing: 'cubic-bezier(.15,.8,.25,1)' })))
      clearInterval(spin)
      dice.forEach((d, i) => diceFace(d, c.dice[i], ds / 40))
      setCaption(`Total ${c.dice[0] + c.dice[1] + c.dice[2]}. Count that many stacks along the wall to break it.`)
      await waitNext()
      if (cancelled) return

      // 4. Deal, as at a real table. Walls are taken clockwise from the break the dice chose:
      // four tiles each (two stacks), three times round; then the dealer takes two tiles, skipping
      // one, and the others take one each. Dealer 14, everyone else 13; the rest stays in the wall.
      setStage(3); setCaption('')
      dice.forEach((d) => play(d, [{ opacity: 1 }, { opacity: 0 }], { duration: 350 }))
      const total = c.dice[0] + c.dice[1] + c.dice[2]
      // Every wall's stacks in clockwise order, starting at its owner's right-hand end.
      const ring: number[] = [] // stack ids: wall * 18 + stack
      for (const w of [0, 3, 2, 1]) for (let j = STACKS - 1; j >= 0; j--) ring.push(w * STACKS + j)
      const breakWall = (g.dealer + total - 1) % 4 // count players round from the dealer
      let ptr = (ring.indexOf(breakWall * STACKS + STACKS - 1) + total) % ring.length
      const stream: number[] = [] // tile indices in the order they come off the wall (top, then bottom)
      for (let n = 0; n < 28; n++) { const st = ring[(ptr + n) % ring.length]; stream.push(st * 2 + 1, st * 2) }
      ptr = 0
      const next = (n: number) => { const out = stream.slice(ptr, ptr + n); ptr += n; return out }
      const handCount = [0, 0, 0, 0]
      const mine: { el: HTMLElement; to: string }[] = [] // your tiles, flipped face up at the end
      const slot = (seat: number) => {
        const n = handCount[seat]++
        const spread = (n - 6.5) * twT * 1.06
        // Hands sit along the table edge; each seat's wind tile is beside its hand.
        return seat === 0 ? at(cx + spread, H - eV, 0) : seat === 1 ? at(W - eH, cy - spread, 90)
          : seat === 2 ? at(cx - spread, eV, 0) : at(eH, cy + spread, 90)
      }
      const order = [0, 1, 2, 3].map((n) => (g.dealer + n) % 4)
      const grab = (seat: number, ids: number[], delay: number) =>
        ids.map((id, q) => {
          const to = slot(seat)
          if (seat === HUMAN) mine.push({ el: tiles[id], to })
          return play(tiles[id], [{}, { transform: to }], { duration: 420, delay: delay + q * 35, easing: 'cubic-bezier(.2,.8,.3,1)' })
        })
      const moves: Promise<unknown>[] = []
      let t = 0
      for (let round = 0; round < 3; round++) {
        setTimeout(() => setCaption(`Four tiles each, round ${round + 1} of 3.`), t)
        for (const seat of order) { moves.push(...grab(seat, next(4), t)); t += 260 }
      }
      // Dealer takes the 1st and 3rd of the next tiles (the "jump"), then one each.
      const last5 = next(5)
      setTimeout(() => setCaption(`East takes two, skipping one. Then everyone else takes one.`), t)
      moves.push(...grab(order[0], [last5[0], last5[2]], t)); t += 300
      moves.push(...grab(order[1], [last5[1]], t)); t += 220
      moves.push(...grab(order[2], [last5[3]], t)); t += 220
      moves.push(...grab(order[3], [last5[4]], t))
      await Promise.all(moves)
      // You can see your own tiles: flip them face up, left to right, showing your real (sorted) hand.
      const faces = [...g.players[HUMAN].hand].sort((a, b) => a - b)
      await Promise.all(mine.map(({ el, to }, n) =>
        play(el, [{ transform: to }, { transform: `${to} scaleX(0)` }], { duration: 160, delay: n * 40, easing: 'ease-in' }).then(() => {
          el.style.background = 'var(--tile-face)'
          if (faces[n] !== undefined && !cancelled) {
            const root = createRoot(el)
            root.render(<TileFaceAt tile={faces[n]} h={thT} />)
            roots.push(root)
          }
          return play(el, [{ transform: `${to} scaleX(0)` }, { transform: to }], { duration: 160, easing: 'ease-out' })
        })))
      setCaption('Dealt: 13 tiles each, and East (the dealer) has 14. The rest stays in the wall. Ready to play!')
      await waitNext(true)
      if (cancelled) return
      setLeaving(true)
      await sleep(400)
    }

    run().then(() => { if (!cancelled) c.finishIntro() })
    return () => {
      cancelled = true
      anims.forEach((a) => a.cancel())
      const rs = roots.splice(0)
      setTimeout(() => rs.forEach((rt) => rt.unmount()), 0)
      L.innerHTML = ''
    }
  }, [c])

  const s = STAGES[stage]
  return (
    <div
      role="dialog"
      aria-label="Setting up the table"
      className={`lattice absolute inset-0 z-20 flex flex-col gap-2 rounded-md p-2 transition-opacity duration-400 max-lg:fixed max-lg:z-50 max-lg:rounded-none sm:gap-3 sm:p-3 ${leaving ? 'opacity-0' : 'opacity-100'}`}
    >
      {/* Stage card: same signboard style as the seat cards */}
      <div className="sign flex shrink-0 items-start gap-3 bg-card p-3 sm:p-4">
        <span className="seal size-11 shrink-0 font-serif text-xl font-black sm:size-12">{s.zh.slice(0, 1)}</span>
        <div className="min-w-0 flex-1">
          <h2 className="flex flex-wrap items-baseline gap-x-2 text-sm uppercase text-hk-green sm:text-base">
            <span className="font-serif text-xl font-black normal-case sm:text-2xl">{s.zh}</span>{s.en}
            <span className="font-sans text-xs font-semibold normal-case text-muted-foreground">Step {stage + 1} of 4</span>
          </h2>
          <p className="mt-1 min-h-15 text-sm sm:min-h-10" aria-live="polite">{caption || s.note}</p>
          <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => c.finishIntro()}>
              Skip <span className="font-zh">跳過</span>
            </Button>
            <Button size="sm" onClick={() => nextRef.current()} className={waiting ? '' : 'opacity-70'}>
              {last && waiting ? <>Start game <span className="font-zh">開始</span></> : <>Next <span aria-hidden>→</span></>}
            </Button>
          </div>
        </div>
      </div>
      {/* Play area: cream panel like the discard pond */}
      <div ref={stageArea} className="sign relative min-h-0 flex-1 overflow-hidden bg-pond">
        <div ref={layer} className="absolute inset-0" aria-hidden />
      </div>
    </div>
  )
}
