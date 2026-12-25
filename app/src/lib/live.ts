import { MJ, type GameState, type Meld, type Rules, type Score, type Tile } from './mj'
import { Conversation } from './conversation'
import { hintsOn, hintStyle, setSharedHints, setSharedHintStyle, tileLabel } from './game'

/** Where a tapped tile goes while entering a real game. */
export type Target = 'hand' | 'seen'
export type MeldType = Meld['type']

interface Snapshot { hand: Tile[]; melds: Meld[]; meldTaken: Tile[][]; flowers: Tile[]; mine: Tile[]; seen: Tile[] }

/**
 * Live table: a real game at a real table, entered by hand. The player taps in their own tiles,
 * what they draw and discard, and what they see others discard or call; the engine's own analysis
 * (tiles from winning, ranked discards, winning tiles, faan) runs on a game state built from that.
 */
export class LiveTable extends Conversation {
  title = 'Live table'
  rulesId = 'beginner'
  seatWind = 0
  roundWind = 0
  get hints() { return hintsOn() }
  selfDrawn = true

  hand: Tile[] = []
  melds: Meld[] = []
  flowers: Tile[] = []
  /** The player's own discards. */
  mine: Tile[] = []
  /** Other players' discards and called sets, as loose tiles. */
  seen: Tile[] = []
  /** In guess-first mode, the discard the player picked before seeing the coach's. */
  guess: Tile | null = null
  /** For each called set, the tiles that came out of the hand (so removing a set can put them back). */
  meldTaken: Tile[][] = []

  private past: Snapshot[] = []

  get rules(): Rules { return MJ.makeRules(this.rulesId) }

  // ---------- Counting ----------
  /** How many copies of a tile the player has accounted for anywhere. */
  used(k: Tile) {
    const n = (a: Tile[]) => a.reduce((s, t) => s + (t === k ? 1 : 0), 0)
    return n(this.hand) + n(this.mine) + n(this.seen) + n(this.flowers) + this.melds.reduce((s, m) => s + n(m.tiles), 0)
  }
  /** Copies still unaccounted for (flowers and seasons are one of each). */
  left(k: Tile) { return Math.max(0, (k >= 34 ? 1 : 4) - this.used(k)) }

  /** Concealed tiles the player should hold between turns: 13, less 3 for each called set. */
  get expected() { return 13 - 3 * this.melds.length }
  get phase(): 'setup' | 'waiting' | 'move' | 'over' {
    const n = this.hand.length
    if (n < this.expected) return 'setup'
    if (n === this.expected) return 'waiting'
    if (n === this.expected + 1) return 'move'
    return 'over'
  }

  // ---------- Engine view ----------
  /** A game state the engine's analysis functions understand. The player is seat 0. */
  state(): GameState {
    const blank = (seat: number) => ({ seat, seatWind: (this.seatWind + seat) % 4, hand: [] as Tile[], melds: [] as Meld[], flowers: [] as Tile[], discards: [] as Tile[] })
    const players = [
      { ...blank(0), hand: this.hand.slice(), melds: this.melds, flowers: this.flowers, discards: this.mine },
      { ...blank(1), discards: this.seen },
      blank(2),
      blank(3),
    ]
    return {
      rules: this.rules, roundWind: this.roundWind, dealer: 0, wall: [], players, turn: 0, phase: 'discard',
      lastDiscard: null, lastDrawn: null, result: null, log: [],
    }
  }

  /** Tiles from winning: 1 means ready (one tile wins), 0 means the hand is already complete. */
  get away() { return MJ.shanten(MJ.toCounts(this.hand), this.melds.length) }
  get complete() { return this.phase === 'move' && this.away === -1 }

  /** With a tile to discard: the engine's advice and its ranking. */
  advice() {
    if (this.phase !== 'move' || this.complete) return null
    return MJ.suggestDiscard(this.state(), 0)
  }
  /** Between turns: which tiles help and, if ready, which win. */
  status() {
    if (this.phase !== 'waiting') return null
    const st = this.state()
    const counts = MJ.toCounts(this.hand)
    const useful = MJ.usefulTiles(counts, this.melds.length, MJ.unseenFor(st, 0))
    const waits = this.away === 0 ? MJ.waits(st, 0) : []
    return { useful, waits }
  }
  /** Faan for the hand as it stands, if it is complete. */
  score(): Score | null {
    if (!this.complete) return null
    return MJ.scoreHand(this.hand, this.melds, { selfDrawn: this.selfDrawn, seatWind: this.seatWind, roundWind: this.roundWind, flowers: this.flowers, seat: 0, rules: this.rules })
  }

  // ---------- Changes ----------
  private save() {
    this.past.push(JSON.parse(JSON.stringify({ hand: this.hand, melds: this.melds, meldTaken: this.meldTaken, flowers: this.flowers, mine: this.mine, seen: this.seen })))
    if (this.past.length > 100) this.past.shift()
  }
  get canUndo() { return this.past.length > 0 }
  undo() {
    const s = this.past.pop()
    if (!s) return
    Object.assign(this, s)
    this.guess = null
    this.emit()
  }

  /** Hints are on and the player picks first (the same setting as in bot games). */
  get guessFirst() { return this.hints && hintStyle() === 'guess' }
  setHintStyle(style: 'show' | 'guess') { setSharedHintStyle(style); this.guess = null; this.emit() }
  setHints(on: boolean) { setSharedHints(on); this.guess = null; this.emit() }

  set<K extends 'rulesId' | 'seatWind' | 'roundWind' | 'selfDrawn'>(key: K, v: this[K]) {
    this[key] = v
    this.emit()
  }

  /** Tap a tile in the picker. Flowers always go to the player's flowers. */
  add(k: Tile, target: Target) {
    if (!this.left(k)) return
    this.save()
    if (k >= 34) this.flowers = [...this.flowers, k]
    else if (target === 'hand') this.hand = [...this.hand, k]
    else this.seen = [...this.seen, k]
    this.guess = null
    this.emit()
  }

  removeFromHand(k: Tile) {
    const i = this.hand.indexOf(k)
    if (i < 0) return
    this.save()
    this.hand = this.hand.filter((_, j) => j !== i)
    this.guess = null
    this.emit()
  }
  removeSeen(i: number) {
    this.save()
    this.seen = this.seen.filter((_, j) => j !== i)
    this.emit()
  }
  removeFlower(k: Tile) {
    this.save()
    this.flowers = this.flowers.filter((t) => t !== k)
    this.emit()
  }
  removeMeld(i: number) {
    this.save()
    const back = this.meldTaken[i] ?? []
    this.melds = this.melds.filter((_, j) => j !== i)
    this.meldTaken = this.meldTaken.filter((_, j) => j !== i)
    // Tiles that came from the hand go back into it.
    this.hand = [...this.hand, ...back]
    this.emit()
  }

  /** The player discards a tile from their hand. */
  discard(k: Tile) {
    const i = this.hand.indexOf(k)
    if (i < 0) return
    this.save()
    this.hand = this.hand.filter((_, j) => j !== i)
    this.mine = [...this.mine, k]
    this.guess = null
    this.emit()
  }

  /** Tiles a called set of this type starting at k would use, or null if it can't exist. */
  meldTiles(type: MeldType, k: Tile): Tile[] | null {
    if (k >= 34) return null
    if (type === 'chow') {
      if (!MJ.isSuited(k) || k % 9 > 6) return null
      return [k, k + 1, k + 2]
    }
    return new Array(type === 'kong' ? 4 : 3).fill(k)
  }
  /**
   * How a called set would be entered. Tiles the player already holds move out of the hand: all but
   * the claimed tile (2 for a pong or chow, 3 for a kong), or all four for a kong held in hand
   * (concealed). A set entered with none of its tiles in hand is just recorded.
   */
  meldPlan(type: MeldType, k: Tile) {
    const tiles = this.meldTiles(type, k)
    if (!tiles) return null
    const pool = this.hand.slice()
    const take: Tile[] = []
    const concealed = type === 'kong' && pool.filter((t) => t === k).length === 4
    const max = concealed ? 4 : tiles.length - 1
    for (const t of tiles) {
      if (take.length >= max) break
      const i = pool.indexOf(t)
      if (i >= 0) { pool.splice(i, 1); take.push(t) }
    }
    // Mid-game (hand already entered), a call has to use tiles the player actually holds.
    if (this.hand.length >= this.expected && take.length < tiles.length - 1) return null
    // Every tile in the set must still fit within the 4 copies.
    for (const t of new Set(tiles)) {
      const inSet = tiles.filter((x) => x === t).length, fromHand = take.filter((x) => x === t).length
      if (this.used(t) - fromHand + inSet > 4) return null
    }
    return { tiles, take, concealed }
  }
  canMeld(type: MeldType, k: Tile) { return !!this.meldPlan(type, k) }
  addMeld(type: MeldType, k: Tile) {
    const plan = this.meldPlan(type, k)
    if (!plan) return
    this.save()
    const hand = this.hand.slice()
    for (const t of plan.take) hand.splice(hand.indexOf(t), 1)
    this.hand = hand
    this.melds = [...this.melds, { type, tiles: plan.tiles, concealed: plan.concealed }]
    this.meldTaken = [...this.meldTaken, plan.take]
    this.guess = null
    this.emit()
  }

  setGuess(k: Tile | null) { this.guess = k; this.emit() }

  /** Start the next hand at the same table (settings kept). */
  newHand() {
    this.save()
    this.hand = []; this.melds = []; this.meldTaken = []; this.flowers = []; this.mine = []; this.seen = []; this.guess = null
    this.emit()
  }

  // ---------- For the coach ----------
  snapshot(): string {
    const names = (t: Tile[]) => (t.length ? MJ.sortTiles(t).map(tileLabel).join(', ') : 'none')
    const r = this.rules
    const lines = [
      'This is a real game at a physical table. The player is entering tiles by hand, so the app only knows what they entered.',
      `Table rules chosen: ${r.name}. Minimum ${r.minFaan} faan to win, cap ${r.maxFaan}. House rules at real tables vary.`,
      `Round wind: ${MJ.WIND_EN[this.roundWind]}. Player's seat wind: ${MJ.WIND_EN[this.seatWind]}.`,
      `Player's concealed hand (${this.hand.length} tiles): ${names(this.hand)}.`,
      `Player's called sets: ${this.melds.map((m) => `${m.type}${m.concealed ? ' (concealed)' : ''}: ${m.tiles.map((t) => MJ.tileName(t).zh).join('')}`).join('; ') || 'none'}. Flowers: ${names(this.flowers)}.`,
      `Player's discards: ${names(this.mine)}. Other tiles seen on the table: ${names(this.seen)}.`,
      this.phase === 'move' ? 'It is the player\'s move: they hold one tile more than usual and must discard (or have won).'
        : this.phase === 'waiting' ? 'The player is waiting to draw or claim a tile.'
        : this.phase === 'setup' ? `The player is still entering their hand (${this.hand.length} of ${this.expected} tiles).` : 'The hand has more tiles than it should; the player may have mis-entered something.',
    ]
    return lines.join('\n')
  }
}
