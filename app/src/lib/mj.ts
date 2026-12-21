import engine from './engine.js'

export type Tile = number
export interface Meld { type: 'pong' | 'kong' | 'chow'; tiles: Tile[]; concealed: boolean; from?: number }
export interface Player { seat: number; seatWind: number; hand: Tile[]; melds: Meld[]; flowers: Tile[]; discards: Tile[] }
export interface ScoreItem { key: string; zh: string; en: string; faan: number }
export interface Score { faan: number; items: ScoreItem[]; limit: boolean }
export interface Rules { id: string; name: string; minFaan: number; maxFaan: number; flowers: boolean; botSkill: 'easy' | 'normal'; blurb?: string; faan: Record<string, number> }
export interface Result { type: 'win' | 'draw'; seat: number; selfDrawn: boolean; tile: Tile; from: number | null; score: Score }
export interface LogEvent { type: string; seat: number; tile: Tile; from?: number }
export interface GameState {
  rules: Rules; roundWind: number; dealer: number; wall: Tile[]; players: Player[]; turn: number
  phase: 'deal' | 'discard' | 'claim' | 'end'
  lastDiscard: { tile: Tile; from: number } | null; lastDrawn: Tile | null; result: Result | null; log: LogEvent[]
}
export interface SelfOptions { win: (Score & { allowed: boolean }) | null; kongs: { tile: Tile; kind: 'concealed' | 'add' }[] }
export interface ClaimOptions { win: Score | null; pong: boolean; kong: boolean; chows: [Tile, Tile][] }
export type Claim = { type: 'win' | 'kong' | 'pong' | 'pass' } | { type: 'chow'; chow: [Tile, Tile] }
export interface Ranked { tile: Tile; shanten: number; useful: number }
export interface Advice { text: string; tone: 'tip' | 'good' | 'warn' }
export interface TileName { zh: string; en: string; short: string; rank?: number; suit?: number }

export interface MJApi {
  WIND_ZH: string[]; WIND_EN: string[]
  RULE_PRESETS: Record<string, Rules>; DEFAULT_FAAN: Record<string, number>; HAND: Record<string, [string, string]>
  makeRules(preset: string, overrides?: Partial<Rules>): Rules
  isSuited(k: Tile): boolean; isHonor(k: Tile): boolean; isFlower(k: Tile): boolean
  tileName(k: Tile): TileName; sortTiles(t: Tile[]): Tile[]
  newGame(o: { rules: Rules; seed: number; dealer?: number; roundWind?: number }): GameState
  selfOptions(g: GameState, seat: number): SelfOptions
  claimOptions(g: GameState, seat: number): ClaimOptions
  hasAnyClaim(o: ClaimOptions): boolean
  discard(g: GameState, seat: number, tile: Tile): void
  declareKong(g: GameState, seat: number, tile: Tile): void
  declareSelfWin(g: GameState, seat: number): void
  resolveClaims(g: GameState, claims: Claim[]): { type: string; seat: number }
  suggestDiscard(g: GameState, seat: number): Advice & { tile: Tile; ranked: Ranked[] }
  adviseClaim(g: GameState, seat: number, o: ClaimOptions): Advice & { action: string }
  botTurn(g: GameState, seat: number): { type: 'win' | 'kong' | 'discard'; tile: Tile }
  botClaim(g: GameState, seat: number): Claim
  toCounts(tiles: Tile[]): number[]
  shanten(counts: number[], meldCount?: number): number
  unseenFor(g: GameState, seat: number): number[]
  usefulTiles(counts: number[], meldCount: number, unseen: number[]): { tiles: Tile[]; total: number }
  waits(g: GameState, seat: number): { tile: Tile; faan: number }[]
  rankDiscards(g: GameState, seat: number): (Ranked & { usefulTiles: Tile[] })[]
  scoreHand(concealed: Tile[], melds: Meld[], ctx: { selfDrawn: boolean; seatWind: number; roundWind: number; flowers: Tile[]; seat: number; rules: Rules }): Score | null
  awayText(s: number): string
}

// Bundlers may load the engine as CommonJS (default export) or as a script that sets globalThis.MJ.
export const MJ = ((engine as MJApi | undefined) ?? (globalThis as unknown as { MJ: MJApi }).MJ) as MJApi
