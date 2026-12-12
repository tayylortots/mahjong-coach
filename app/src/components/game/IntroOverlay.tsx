import { useEffect, useRef, useState } from 'react'
import { MJ } from '@/lib/mj'
import { HUMAN, type GameController } from '@/lib/game'

/*
 * Opening sequence for a new game, as at a real Hong Kong table:
 * 1 抽位 draw seat winds, 2 洗牌 wash the tiles, 3 擲骰 roll three dice, 4 派牌 deal.
 * Drawn with the Web Animations API on plain elements; the game waits until it ends.
 */
const STAGES = [
  { zh: '抽位', en: 'Drawing seats' },
  { zh: '洗牌', en: 'Washing the tiles' },
  { zh: '擲骰', en: 'Rolling the dice' },
  { zh: '派牌', en: 'Dealing' },
]
// Chinese dice: the 1 and 4 faces have red pips.
const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const rand = (a: number, b: number) => a + Math.random() * (b - a)

function tileEl(face?: string) {
  const el = document.createElement('div')
  Object.assign(el.style, {
    position: 'absolute', left: '0', top: '0', width: '28px', height: '38px', marginLeft: '-14px', marginTop: '-19px',
    borderRadius: '5px', border: '1.5px solid #fbf6ea', boxShadow: '0 2px 0 rgb(0 0 0 / .3)',
    background: face ? 'var(--tile-face)' : '#5fb487', color: 'var(--hk-red)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    font: '700 18px/1 var(--font-zh)', willChange: 'transform',
  })
  if (face) el.textContent = face
  return el
}

function diceFace(el: HTMLElement, n: number) {
  el.innerHTML = ''
  for (let i = 0; i < 9; i++) {
    const d = document.createElement('span')
    const on = PIPS[n].includes(i)
    Object.assign(d.style, {
      width: n === 1 ? '13px' : '8px', height: n === 1 ? '13px' : '8px', borderRadius: '9999px', justifySelf: 'center', alignSelf: 'center',
      background: on ? (n === 1 || n === 4 ? 'var(--hk-red)' : '#1c2420') : 'transparent',
    })
    el.appendChild(d)
  }
}

export function IntroOverlay({ c }: { c: GameController }) {
  const root = useRef<HTMLDivElement>(null)
  const layer = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState(0)
  const [caption, setCaption] = useState('')
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const g = c.game!
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { c.finishIntro(); return }
    let cancelled = false
    const anims: Animation[] = []
    const L = layer.current!
    const play = (el: HTMLElement, frames: Keyframe[], o: KeyframeAnimationOptions) => {
      const a = el.animate(frames, { fill: 'forwards', easing: 'cubic-bezier(.2,.7,.3,1)', ...o })
      anims.push(a)
      return a.finished.catch(() => undefined)
    }
    const at = (x: number, y: number, r = 0, s = 1) => `translate(${x}px, ${y}px) rotate(${r}deg) scale(${s})`

    async function run() {
      const { width: W, height: H } = root.current!.getBoundingClientRect()
      const cx = W / 2, cy = H / 2
      const seatPos = [[cx, H - 46], [W - 46, cy], [cx, 46], [46, cy]]

      // 1. Draw seats: four wind tiles shuffle face down, flip, and go to their seats.
      setStage(0)
      const winds = [0, 1, 2, 3].map((s) => {
        const el = tileEl()
        el.style.transform = at(cx + (s - 1.5) * 40, cy)
        L.appendChild(el)
        return el
      })
      for (let k = 0; k < 1; k++) {
        const order = [0, 1, 2, 3].sort(() => Math.random() - 0.5)
        await Promise.all(winds.map((el, i) => play(el, [{ transform: el.style.transform }, { transform: at(cx + (order[i] - 1.5) * 40, cy - 20 * Math.sin(i + k)) }, { transform: at(cx + (order[i] - 1.5) * 40, cy) }], { duration: 420 })))
          .then(() => winds.forEach((el, i) => { el.style.transform = at(cx + (order[i] - 1.5) * 40, cy) }))
        if (cancelled) return
      }
      await Promise.all(winds.map((el) => play(el, [{ transform: `${el.style.transform} scaleX(1)` }, { transform: `${el.style.transform} scaleX(0)` }], { duration: 140 })))
      winds.forEach((el, s) => { el.style.background = 'var(--tile-face)'; el.style.borderColor = 'rgb(0 0 0 / .25)'; el.textContent = MJ.WIND_ZH[g.players[s].seatWind]; if (g.players[s].seatWind !== 0) el.style.color = '#1c2420' })
      await Promise.all(winds.map((el) => play(el, [{ transform: `${el.style.transform} scaleX(0)` }, { transform: `${el.style.transform} scaleX(1)` }], { duration: 160 })))
      await sleep(250)
      await Promise.all(winds.map((el, s) => play(el, [{ transform: el.style.transform }, { transform: at(seatPos[s][0], seatPos[s][1], 0, s === HUMAN ? 1.5 : 1.15) }], { duration: 520 })))
      const w = g.players[HUMAN].seatWind
      setCaption(`You drew ${MJ.WIND_ZH[w]} ${MJ.WIND_EN[w]}${w === 0 ? ': you deal first' : ''}`)
      await sleep(650)
      if (cancelled) return

      // 2. Wash: tiles scatter and swirl across the table.
      setStage(1); setCaption('')
      const N = 36
      const tiles = Array.from({ length: N }, () => {
        const el = tileEl()
        L.appendChild(el)
        return el
      })
      await Promise.all(tiles.map((el, i) => {
        const pts = [0, 1, 2, 3].map(() => [cx + rand(-W * 0.3, W * 0.3), cy + rand(-H * 0.26, H * 0.26), rand(-180, 180)])
        return play(el, [
          { transform: at(cx, cy, 0, 0.4), opacity: 0 },
          { transform: at(pts[0][0], pts[0][1], pts[0][2]), opacity: 1, offset: 0.2 },
          { transform: at(pts[1][0], pts[1][1], pts[1][2]), offset: 0.5 },
          { transform: at(pts[2][0], pts[2][1], pts[2][2]), offset: 0.8 },
          { transform: at(pts[3][0], pts[3][1], pts[3][2]), opacity: 1 },
        ], { duration: 1050, delay: i * 6, easing: 'ease-in-out' })
      }))
      if (cancelled) return

      // Build the four walls around the middle.
      const side = N / 4, gap = 26
      const wallPos = (i: number) => {
        const s = Math.floor(i / side), k = i % side - (side - 1) / 2
        const r = Math.min(W, H) * 0.24
        return s === 0 ? [cx + k * gap, cy + r, 0] : s === 1 ? [cx + r, cy - k * gap, 90] : s === 2 ? [cx - k * gap, cy - r, 0] : [cx - r, cy + k * gap, 90]
      }
      await Promise.all(tiles.map((el, i) => {
        const [x, y, r] = wallPos(i)
        return play(el, [{}, { transform: at(x, y, r, 0.85) }], { duration: 420, delay: i * 4 })
      }))
      if (cancelled) return

      // 3. Roll three dice.
      setStage(2)
      const dice = [0, 1, 2].map((i) => {
        const d = document.createElement('div')
        Object.assign(d.style, {
          position: 'absolute', left: `${cx + (i - 1) * 52 - 21}px`, top: `${cy - 21}px`, width: '42px', height: '42px', borderRadius: '9px',
          background: '#fbf6ea', boxShadow: '0 3px 0 rgb(0 0 0 / .3)', display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', padding: '6px',
        })
        diceFace(d, 1 + ((i * 2) % 6))
        L.appendChild(d)
        return d
      })
      const spin = setInterval(() => dice.forEach((d) => diceFace(d, 1 + Math.floor(Math.random() * 6))), 70)
      await Promise.all(dice.map((d, i) => play(d, [
        { transform: `translate(${rand(-80, 80)}px, ${rand(-60, 60)}px) rotate(0deg)` },
        { transform: `translate(${rand(-30, 30)}px, ${rand(-30, 30)}px) rotate(${rand(300, 720)}deg)`, offset: 0.6 },
        { transform: 'translate(0, 0) rotate(0deg)' },
      ], { duration: 950 + i * 100, easing: 'cubic-bezier(.15,.8,.25,1)' })))
      clearInterval(spin)
      dice.forEach((d, i) => diceFace(d, c.dice[i]))
      setCaption(`Total ${c.dice[0] + c.dice[1] + c.dice[2]}: the wall breaks there`)
      await sleep(650)
      if (cancelled) return

      // 4. Deal: tiles fly to the four hands, starting with East.
      setStage(3); setCaption('')
      dice.forEach((d) => play(d, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 }))
      const order = [0, 1, 2, 3].map((k) => (g.dealer + k) % 4)
      await Promise.all(tiles.map((el, i) => {
        const s = order[i % 4]
        const [x, y] = seatPos[s]
        const spread = (Math.floor(i / 4) - 4) * 10
        const tx = s === 0 || s === 2 ? x + spread : x
        const ty = s === 1 || s === 3 ? y + spread : y
        return play(el, [{}, { transform: at(tx, ty, s === 1 || s === 3 ? 90 : 0, 0.7), opacity: 1 }, { transform: at(tx, ty, s === 1 || s === 3 ? 90 : 0, 0.7), opacity: 0 }], { duration: 600, delay: Math.floor(i / 4) * 60 + (i % 4) * 18 })
      }))
      if (cancelled) return
      setLeaving(true)
      await sleep(320)
    }

    run().then(() => { if (!cancelled) c.finishIntro() })
    return () => {
      cancelled = true
      anims.forEach((a) => a.cancel())
      L.innerHTML = ''
    }
  }, [c])

  const s = STAGES[stage]
  return (
    <div
      ref={root}
      role="dialog"
      aria-label="Setting up the table"
      className={`lattice absolute inset-0 z-20 overflow-hidden rounded-md transition-opacity duration-300 ${leaving ? 'opacity-0' : 'opacity-100'}`}
    >
      <div ref={layer} className="absolute inset-0" aria-hidden />
      <div className="pointer-events-none absolute inset-x-0 top-[10%] flex flex-col items-center gap-2 text-[#fbf6ea]">
        <div className="flex items-center gap-3">
          <span className="seal size-12 font-serif text-lg font-black">{s.zh.slice(0, 1)}</span>
          <span className="font-serif text-3xl font-black">{s.zh}</span>
          <span className="font-display text-lg font-extrabold uppercase">{s.en}</span>
        </div>
        <div className="flex gap-1.5" aria-hidden>
          {STAGES.map((_, i) => <span key={i} className={`h-1.5 w-6 rounded-full ${i <= stage ? 'bg-[#fbf6ea]' : 'bg-[#fbf6ea]/30'}`} />)}
        </div>
      </div>
      {caption && (
        <p className="pointer-events-none absolute inset-x-0 bottom-[11%] text-center text-lg font-bold text-[#fbf6ea]" aria-live="polite">
          {caption}
        </p>
      )}
      <button
        type="button"
        onClick={() => c.finishIntro()}
        className="absolute right-3 bottom-3 rounded-full border-2 border-[#fbf6ea] px-4 py-1.5 text-sm font-bold text-[#fbf6ea] hover:bg-[#fbf6ea] hover:text-hk-green focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hk-red"
      >
        Skip <span className="font-zh">跳過</span>
      </button>
    </div>
  )
}
