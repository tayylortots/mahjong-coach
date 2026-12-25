import { Conversation } from './conversation'
import { MJ, type Claim, type ClaimOptions, type GameState, type Rules, type SelfOptions, type Tile } from './mj'

export const HUMAN = 0

export type { Tone, CoachMsg } from './conversation'

export type Pending =
  | { kind: 'turn'; opts: SelfOptions; resolve: (a: TurnAction) => void }
  | { kind: 'claim'; opts: ClaimOptions; resolve: (a: Claim) => void }

export type BurstKind = 'pong' | 'chow' | 'kong' | 'flower' | 'win'
export interface Burst { id: number; seat: number; kind: BurstKind; tile: Tile }

/** Pacing, in ms. Raise to slow the table down. */
export const PACE = { botThink: 1000, afterDiscard: 700, burst: 1300 }

export type TurnAction = { type: 'discard'; tile: Tile } | { type: 'win' } | { type: 'kong'; tile: Tile }

export const tileLabel = (k: Tile) => `${MJ.tileName(k).zh} ${MJ.tileName(k).en}`
/** Players are named by where they sit (winds move between hands, places don't). */
/** Bots keep one pun name each for the whole game, whatever their seat wind: Chowder bot on your right, Pongo bot across, Kong Artist bot on your left. */
export const BOT_NAMES = ['', 'Chowder bot', 'Pongo bot', 'Kong Artist bot']
export const BOT_SIDE = ['', 'on your right', 'across from you', 'on your left']
export const seatName = (_g: GameState | null, seat: number) => (seat === HUMAN ? 'You' : BOT_NAMES[seat])

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Runs one hand: bots play automatically, the human answers through `pending`.
 * The engine mutates `game` in place; `version` bumps on every change so React re-renders.
 */
/**
 * How hints work, shared by every game in this visit (and remembered): at first the coach shows its pick.
 * After a couple of hands it offers "guess first": the player picks, then hears whether the coach agrees.
 */
const hintPrefs = (() => {
  const p = { on: true, style: 'show' as 'show' | 'guess', handsShown: 0, nudged: false }
  try { Object.assign(p, JSON.parse(localStorage.getItem('mj-hints') || '{}')) } catch { /* storage unavailable */ }
  return p
})()
const saveHintPrefs = () => { try { localStorage.setItem('mj-hints', JSON.stringify(hintPrefs)) } catch { /* storage unavailable */ } }
/** Hint settings are shared by bot games and the Live table, and changed from Settings & privacy. */
const hintSubs = new Set<() => void>()
let hintVersion = 0
const notifyHints = () => { hintVersion++; hintSubs.forEach((f) => f()) }
export const subscribeHints = (f: () => void) => { hintSubs.add(f); return () => { hintSubs.delete(f) } }
export const getHintVersion = () => hintVersion
export const hintsOn = () => hintPrefs.on
export const hintStyle = () => hintPrefs.style
export function setSharedHints(on: boolean) { hintPrefs.on = on; saveHintPrefs(); notifyHints() }
export function setSharedHintStyle(style: 'show' | 'guess') { hintPrefs.style = style; hintPrefs.nudged = true; saveHintPrefs(); notifyHints() }

/** Whatever is open (a bot game or the Live table), so a change in Settings takes effect there straight away. */
export interface HintTarget { setHints(on: boolean): void; setHintStyle(style: 'show' | 'guess'): void }
let hintTarget: HintTarget | null = null
export const setHintTarget = (t: HintTarget | null) => { hintTarget = t }
export function changeHints(on: boolean) { if (hintTarget) hintTarget.setHints(on); else setSharedHints(on) }
export function changeHintStyle(style: 'show' | 'guess') { if (hintTarget) hintTarget.setHintStyle(style); else setSharedHintStyle(style) }

export class GameController extends Conversation {
  game: GameState | null = null
  pending: Pending | null = null
  selected: Tile | null = null
  suggestion: Tile | null = null
  get hints() { return hintPrefs.on }
  showResult = false
  /** True while the opening animation plays; the game waits for finishIntro(). */
  intro = false
  dice: [number, number, number] = [1, 1, 1]
  /** Celebration bursts currently on screen (pong, chow, kong, flower, win). */
  bursts: Burst[] = []
  private gameId = 0
  private logSeen = 0
  private burstId = 0
  private introDone: (() => void) | null = null
  /** Log position at the end of your last turn, to spot flowers you drew since. */
  private turnMark = 0
  /** Set when you just called a tile: opens your next tip. */
  private claimLead: string | null = null

  setHints(on: boolean) { setSharedHints(on); this.emit() }
  /** Hints are on, and the player picks first before seeing the coach's pick. */
  get guessFirst() { return this.hints && hintPrefs.style === 'guess' }
  /** The coach's advice for the turn in progress (kept back while the player guesses). */
  private turnAdvice: ReturnType<typeof MJ.suggestDiscard> | null = null
  /** Set at the start of a hand; the guess-first offer waits until the player has made their first discard. */
  private nudgeAfterMove = false
  /** The guess-first offer is showing as a pop-up. */
  nudgeOpen = false
  private nudgeMsg: number | null = null
  /** Resumes the game once the offer is answered. */
  private nudgeDone: (() => void) | null = null
  setHintStyle(style: 'show' | 'guess') {
    setSharedHintStyle(style)
    if (style === 'show') {
      this.say('Okay, I\'ll show my pick right away again.', 'good')
      // Mid-turn: show the pick that was held back.
      if (this.pending?.kind === 'turn' && this.turnAdvice) this.say(this.turnAdvice.text, this.turnAdvice.tone)
    } else {
      this.say('Okay! From now on, pick your move first and I\'ll tell you whether I agree. You can switch back anytime.', 'good', undefined, [this.showPickAction()])
    }
    this.emit()
  }
  private showPickAction() {
    // Only the newest message offers the switch back.
    const label = 'Show your pick first instead'
    for (const m of this.messages) if (m.actions?.some((x) => x.label === label)) this.update(m.id, { actions: undefined })
    return { label, run: () => this.setHintStyle('show') }
  }
  setShowResult(on: boolean) { this.showResult = on; this.emit() }

  select(tile: Tile) {
    if (!this.pending || this.pending.kind !== 'turn') return
    if (this.selected === tile) return this.answerTurn({ type: 'discard', tile })
    this.selected = tile
    this.emit()
  }

  answerTurn(a: TurnAction) {
    const p = this.pending
    if (!p || p.kind !== 'turn') return
    this.pending = null; this.selected = null
    p.resolve(a)
  }
  answerClaim(a: Claim) {
    const p = this.pending
    if (!p || p.kind !== 'claim') return
    this.pending = null
    p.resolve(a)
  }

  /**
   * The player's own tile order, once they've dragged tiles around (null = sorted). Tiles they
   * no longer hold drop out; new tiles join at the right-hand end.
   */
  arrangement: Tile[] | null = null
  /** Wall size when the player dragged their fresh draw into the hand, so it isn't set apart again. */
  drawnPlacedAt = -1
  arranged(hand: Tile[]): Tile[] {
    if (!this.arrangement) return MJ.sortTiles(hand)
    const left = [...hand]
    const out: Tile[] = []
    for (const t of this.arrangement) { const i = left.indexOf(t); if (i >= 0) { out.push(t); left.splice(i, 1) } }
    return [...out, ...left]
  }
  setArrangement(a: Tile[] | null, drawnPlaced = false) {
    this.arrangement = a
    if (drawnPlaced && this.game) this.drawnPlacedAt = this.game.wall.length
    this.emit()
  }

  /** The match across hands: hand number, round wind, and who dealt first this round. */
  match = { hand: 1, roundWind: 0, roundStartDealer: 0 }
  private rules: Rules | null = null

  /**
   * What the next hand will be. HK rules: the dealer keeps the deal after winning or a draw;
   * otherwise it passes to the next player (who becomes East). Once the deal has gone all the
   * way round, the round wind moves on (East round, South round, ...).
   */
  nextPlan() {
    const g = this.game!
    const r = g.result
    const keeps = !r || r.type === 'draw' || r.seat === g.dealer
    const dealer = keeps ? g.dealer : (g.dealer + 1) % 4
    const roundChanged = !keeps && dealer === this.match.roundStartDealer
    const roundWind = roundChanged ? (this.match.roundWind + 1) % 4 : this.match.roundWind
    const myWind = (HUMAN - dealer + 4) % 4
    return { keeps, dealer, roundChanged, roundWind, myWind, prevDealer: g.dealer, hand: this.match.hand + 1 }
  }

  nextHand() {
    if (!this.game || !this.rules) return
    const p = this.nextPlan()
    this.match.hand = p.hand
    if (p.roundChanged) { this.match.roundWind = p.roundWind; this.match.roundStartDealer = p.dealer }
    this.start(this.rules, { dealer: p.dealer, roundWind: p.roundWind, next: p })
  }

  start(rules: Rules, opts: { dealer?: number; intro?: boolean; roundWind?: number; next?: ReturnType<GameController['nextPlan']> } = {}) {
    const id = ++this.gameId
    this.pending = null; this.selected = null; this.suggestion = null; this.showResult = false
    this.rules = rules
    this.arrangement = null; this.drawnPlacedAt = -1
    const dealer = opts.dealer ?? 0
    const next = opts.next
    if (!next) { this.clearMessages(); this.match = { hand: 1, roundWind: opts.roundWind ?? 0, roundStartDealer: dealer } }
    const g = MJ.newGame({ rules, seed: (Math.random() * 2 ** 31) | 0, dealer, roundWind: this.match.roundWind })
    this.game = g
    this.logSeen = g.log.length
    this.bursts = []
    const roll = () => 1 + Math.floor(Math.random() * 6)
    this.dice = [roll(), roll(), roll()]
    this.intro = !!opts.intro
    const myWind = g.players[HUMAN].seatWind
    if (next) {
      // Same match, next hand: say what changed instead of the welcome.
      const W = (w: number) => `${MJ.WIND_ZH[w]} ${MJ.WIND_EN[w]}`
      this.say(`**Hand ${next.hand} · ${W(this.match.roundWind)} round**`, 'event')
      const who = (s: number) => (s === HUMAN ? 'you' : seatName(g, s))
      const lines = [next.keeps
        ? `${next.prevDealer === HUMAN ? 'You' : seatName(g, next.prevDealer)} kept the deal (the dealer won, or nobody did), so seats stay the same. You are still ${W(myWind)}.`
        : `The dealer didn't win, so the deal passes to ${who(dealer)}, who becomes ${W(0)}. Everyone's seat wind moves on one: you are now **${W(myWind)}**.`]
      if (next.roundChanged) lines.push(`The deal has gone all the way round, so this is now the **${W(this.match.roundWind)} round**. A pong of ${MJ.WIND_ZH[this.match.roundWind]} is now worth a faan.`)
      if (dealer === HUMAN) lines.push('You are the dealer, so you start with 14 tiles and discard first.')
      this.say(lines.join(' '), 'warn')
      const fl = g.players[HUMAN].flowers
      if (fl.length) this.say(`You were dealt ${fl.length} flower tile${fl.length > 1 ? 's' : ''} (${fl.map((f) => MJ.tileName(f).zh).join(' ')}). They are set aside and replaced.`, 'event')
      this.turnMark = g.log.length
      this.claimLead = null
      this.nudgeAfterMove = true
      void this.loop(id)
      return
    }
    const seatLine = myWind === 0
      ? 'You drew the 東 East seat, so you deal and go first.'
      : `You drew the ${MJ.WIND_ZH[myWind]} ${MJ.WIND_EN[myWind]} seat. 東 East (${seatName(g, dealer)}) deals and goes first; play moves to the right, so your turn comes after ${seatName(g, (HUMAN + 3) % 4)} (${BOT_SIDE[(HUMAN + 3) % 4]}).`
    this.say(`Welcome! ${seatLine} Your goal: build **4 sets + 1 pair**. A set is a pong (three of a kind, like 五萬五萬五萬) or a chow (a run in one suit, like 三索四索五索).`)
    this.say('Each turn you draw one tile and discard one. I count how many more useful tiles you need to **win**. When you need just one, you are **ready** (聽牌). My pick gets a highlight in your hand.')
    if (rules.minFaan > 0) this.say(`This table needs at least ${rules.minFaan} faan to win. Open the scoring guide to see what earns faan.`, 'warn')
    const fl = g.players[HUMAN].flowers
    if (fl.length) {
      this.say(`You were dealt ${fl.length} flower tile${fl.length > 1 ? 's' : ''} (${fl.map((f) => MJ.tileName(f).zh).join(' ')}). Flowers are set aside and replaced. A flower that matches your seat is worth bonus faan.`, 'event')
    }
    this.turnMark = g.log.length
    this.claimLead = null
    this.nudgeAfterMove = true
    void this.loop(id)
  }

  private ask<T>(kind: 'turn' | 'claim', opts: SelfOptions | ClaimOptions): Promise<T> {
    return new Promise((resolve) => {
      this.pending = { kind, opts, resolve } as Pending
      this.emit()
    })
  }

  private eventLine(type: string, seat: number, tile: Tile) {
    const g = this.game!
    const word = { pong: 'pong 碰', kong: 'kong 槓', chow: 'chow 上' }[type]
    if (word) this.say(`${seatName(g, seat)} called ${word} on ${tileLabel(tile)}.`, 'event')
  }

  /** A short celebratory line for what just happened to you: a call you made, or flowers you drew. */
  private leadIn(): string {
    const g = this.game!
    const p = g.players[HUMAN]
    const parts: string[] = []
    if (this.claimLead) parts.push(this.claimLead)
    const flowers = g.log.slice(this.turnMark).filter((e) => e.type === 'flower' && e.seat === HUMAN).map((e) => e.tile)
    if (flowers.length) {
      const names = flowers.map((f) => tileLabel(f)).join(' and ')
      const own = flowers.some((f) => (f - 34) % 4 === p.seatWind)
      parts.push(`**You drew a flower!** ${names} is set aside and you draw a replacement tile.${own ? ' It matches your seat, so it is worth 1 bonus faan.' : ''}`)
    }
    this.claimLead = null
    this.turnMark = g.log.length
    return parts.join(' ')
  }

  private async humanTurn(id: number) {
    const g = this.game!
    const opts = MJ.selfOptions(g, HUMAN)
    this.suggestion = null
    const lead = this.leadIn()
    const withLead = (t: string) => (lead ? `${lead}\n\n${t}` : t)
    if (opts.win && opts.win.allowed) {
      this.say(withLead(`You drew ${tileLabel(g.lastDrawn!)} and your hand is complete! Tap **Win 食糊** for ${opts.win.faan} faan.`), 'good')
    } else {
      if (lead && !this.hints) this.say(lead, 'good')
      if (opts.win && !opts.win.allowed) {
        this.say(`Your hand is complete, but it only scores ${opts.win.faan} faan and this table needs ${g.rules.minFaan}. Keep going and aim for a higher-scoring hand.`, 'warn')
      }
      const s = MJ.suggestDiscard(g, HUMAN)
      this.suggestion = s.tile
      this.turnAdvice = s
      if (this.guessFirst) {
        this.say(withLead('Your move. Which tile would you discard? Pick one and I\'ll tell you if I agree.'), 'tip', undefined, [this.showPickAction()])
      } else if (this.hints) {
        const alt = s.ranked.slice(1, 3).filter((r) => r.shanten === s.ranked[0].shanten)
        this.say(withLead(s.text), s.tone, alt.length ? `Also fine: ${alt.map((r) => tileLabel(r.tile)).join(', ')}.` : undefined)
      }
    }
    const guessing = this.guessFirst ? this.turnAdvice : null
    const a = await this.ask<TurnAction>('turn', opts)
    if (id !== this.gameId) return
    this.suggestion = null
    this.turnAdvice = null
    if (a.type === 'win') MJ.declareSelfWin(g, HUMAN)
    else if (a.type === 'kong') {
      MJ.declareKong(g, HUMAN, a.tile)
      this.say(`You declared kong 槓 on ${tileLabel(a.tile)} and drew a replacement tile.`, 'event')
    } else {
      MJ.discard(g, HUMAN, a.tile)
      this.say(`You discarded ${tileLabel(a.tile)}.`, 'event')
      if (guessing && this.guessFirst) this.guessFeedback(guessing, a.tile)
      if (this.nudgeAfterMove) { this.nudgeAfterMove = false; this.maybeNudge() }
    }
  }

  /** Once the player has had a couple of hands with the coach's pick shown, offer guess-first (once), after their first discard of a hand. */
  private maybeNudge() {
    if (!this.hints || hintPrefs.style !== 'show' || hintPrefs.nudged || hintPrefs.handsShown < 2) return
    hintPrefs.nudged = true
    saveHintPrefs()
    // Offered twice: as a pop-up so it isn't missed, and in the chat so it stays on record.
    this.nudgeMsg = this.say("You're getting the hang of it! Want to try guessing first? You pick your move, then I'll tell you if I agree. You can change this anytime in Settings & privacy.", 'tip', undefined, [
      { label: 'Try guessing first', run: () => this.answerNudge(true) },
      { label: 'Keep showing your pick', run: () => this.answerNudge(false) },
    ])
    this.nudgeOpen = true
    this.emit()
  }
  /** The player's answer to the guess-first offer, from the pop-up or the chat. */
  answerNudge(guess: boolean) {
    this.nudgeOpen = false
    this.nudgeDone?.()
    this.nudgeDone = null
    if (this.nudgeMsg != null) { this.update(this.nudgeMsg, { actions: undefined }); this.nudgeMsg = null }
    if (guess) { this.setHintStyle('guess'); return }
    // Ask again after a few more hands.
    hintPrefs.nudged = false
    hintPrefs.handsShown = -3
    saveHintPrefs()
    this.say("Sure, I'll keep showing my pick. You can turn on Guess first anytime in Settings & privacy.", 'good')
    this.emit()
  }

  /** After a guess-first discard: did the coach agree? */
  private guessFeedback(s: ReturnType<typeof MJ.suggestDiscard>, tile: Tile) {
    const top = s.ranked[0], mine = s.ranked.find((r) => r.tile === tile)
    if (tile === s.tile) this.say('Same pick as me. Nice!', 'good')
    else if (mine && mine.shanten === top.shanten && mine.useful === top.useful) this.say(`Just as good as my pick (${tileLabel(s.tile)}). Nice!`, 'good')
    else this.say(`I'd have discarded ${tileLabel(s.tile)} instead. ${s.text.replace(/^Discard [^.]*\.\s*/, '')}`, 'tip')
  }

  private async claimRound(id: number) {
    const g = this.game!
    const claims: Claim[] = [0, 1, 2, 3].map((s) => (s === HUMAN ? { type: 'pass' } : MJ.botClaim(g, s)))
    const mine = MJ.claimOptions(g, HUMAN)
    const botWins = claims.some((c, s) => s !== HUMAN && c.type === 'win')
    if (MJ.hasAnyClaim(mine) && (mine.win || !botWins)) {
      const adv = MJ.adviseClaim(g, HUMAN, mine)
      const guessing = this.guessFirst && !mine.win
      if (guessing) this.say(`Your call on ${tileLabel(g.lastDiscard!.tile)}: claim it or pass? Decide, then I'll tell you what I'd do.`, 'tip')
      else if (this.hints || mine.win) this.say(adv.text, adv.tone)
      const a = await this.ask<Claim>('claim', mine)
      if (id !== this.gameId) return
      claims[HUMAN] = a
      if (guessing && this.guessFirst) {
        if (a.type === adv.action) this.say('Same call I\'d make. Nice!', 'good')
        else this.say(`I'd have ${adv.action === 'pass' ? 'passed' : `called ${adv.action}`}. ${adv.text}`, 'tip')
      }
    }
    const r = MJ.resolveClaims(g, claims)
    if (r.type !== 'draw' && r.type !== 'win') {
      const e = [...g.log].reverse().find((x) => ['pong', 'kong', 'chow'].includes(x.type))
      if (e && e.seat === HUMAN) {
        const word = { pong: 'pong 碰', kong: 'kong 槓', chow: 'chow 上' }[e.type as 'pong' | 'kong' | 'chow']
        this.claimLead = e.type === 'kong'
          ? `**You got a ${word}!** You took ${tileLabel(e.tile)} and draw a replacement tile. It's your turn again.`
          : `**You got a ${word}!** You took ${tileLabel(e.tile)}. It's your turn again, so pick a tile to discard.`
      } else if (e) this.eventLine(e.type, e.seat, e.tile)
    }
  }

  finishIntro() {
    if (!this.intro) return
    this.intro = false
    this.introDone?.()
    this.introDone = null
    this.emit()
  }

  /** Turn new pong/chow/kong/flower/win events in the game log into bursts. Returns true if any. */
  private scanLog(): boolean {
    const g = this.game!
    let any = false
    for (; this.logSeen < g.log.length; this.logSeen++) {
      const e = g.log[this.logSeen]
      if (e.type === 'pong' || e.type === 'chow' || e.type === 'kong' || e.type === 'flower' || e.type === 'win') {
        const id = ++this.burstId
        this.bursts = [...this.bursts, { id, seat: e.seat, kind: e.type, tile: e.tile }]
        setTimeout(() => { this.bursts = this.bursts.filter((b) => b.id !== id); this.emit() }, PACE.burst + 500)
        any = true
      }
    }
    if (any) this.emit()
    return any
  }

  private async loop(id: number) {
    const g = this.game!
    if (this.intro) await new Promise<void>((r) => { this.introDone = r })
    if (id !== this.gameId) return
    while (g.phase !== 'end' && id === this.gameId) {
      // The guess-first offer is a choice: nothing moves until the player answers it.
      if (this.nudgeOpen) await new Promise<void>((r) => { this.nudgeDone = r })
      if (id !== this.gameId) return
      if (g.phase === 'discard') {
        if (g.turn === HUMAN) await this.humanTurn(id)
        else {
          this.emit()
          await wait(PACE.botThink)
          if (id !== this.gameId) return
          const seat = g.turn
          const a = MJ.botTurn(g, seat)
          if (a.type === 'win') MJ.declareSelfWin(g, seat)
          else if (a.type === 'kong') { MJ.declareKong(g, seat, a.tile); this.eventLine('kong', seat, a.tile) }
          else MJ.discard(g, seat, a.tile)
        }
      } else if (g.phase === 'claim') {
        this.emit()
        // Let everyone see the discard land before anyone reacts to it.
        if (!MJ.hasAnyClaim(MJ.claimOptions(g, HUMAN))) await wait(PACE.afterDiscard)
        if (id !== this.gameId) return
        await this.claimRound(id)
      }
      if (this.scanLog()) await wait(PACE.burst)
      if (id !== this.gameId) return
    }
    if (id !== this.gameId) return
    const r = g.result!
    if (this.hints && hintPrefs.style === 'show') { hintPrefs.handsShown++; saveHintPrefs() }
    if (r.type === 'draw') this.say('The wall ran out, so this hand is a draw (流局). Tap **Next hand** to keep playing.')
    else if (r.seat === HUMAN) this.say(`You won with ${r.score.faan} faan! The score card shows where each faan came from.`, 'good')
    else this.say(`${seatName(g, r.seat)} won with ${r.score.faan} faan. Study their hand on the score card: seeing how others build hands is a great way to learn.`)
    this.showResult = true
    this.emit()
  }
}
