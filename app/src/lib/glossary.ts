/** Plain-English explanations for mahjong terms, shown when a player hovers or taps them. */
export interface Term { zh?: string; title: string; text: string }

export const GLOSSARY: Record<string, Term> = {
  faan: { zh: '番', title: 'Faan', text: 'Points for a winning hand. Each scoring pattern is worth some faan; more faan means a bigger win. Tables set a minimum faan you need before you can win.' },
  pong: { zh: '碰', title: 'Pong', text: 'Three identical tiles, like 五萬五萬五萬. You can claim anyone’s discard to finish a pong.' },
  chow: { zh: '上', title: 'Chow', text: 'Three tiles in a row from one suit, like 三索四索五索. You can only claim a chow from the player just before you.' },
  kong: { zh: '槓', title: 'Kong', text: 'Four identical tiles. It counts as one set, and you draw a replacement tile from the wall.' },
  ready: { zh: '聽牌', title: 'Ready', text: 'Your hand is one tile away from winning. “4 tiles from winning” means you need four more useful tiles; at one, you are ready.' },
  set: { title: 'Set', text: 'A pong, kong or chow. A winning hand is 4 sets plus 1 pair.' },
  pair: { title: 'Pair', text: 'Two identical tiles. Every normal winning hand needs exactly one pair.' },
  'self-drawn': { zh: '自摸', title: 'Self-drawn', text: 'Winning with a tile you drew from the wall yourself, rather than someone’s discard. Worth 1 faan.' },
  concealed: { zh: '門前清', title: 'Concealed hand', text: 'A hand where you haven’t claimed any discards for pong, kong or chow. Winning concealed is worth 1 faan.' },
  honor: { title: 'Honor tiles', text: 'The winds (東南西北) and dragons (中發白). They can only make pairs and pongs, never chows.' },
  suit: { title: 'Suits', text: 'The three numbered suits: Characters 萬, Dots 筒 and Bamboo 索, each numbered 1 to 9.' },
  flower: { zh: '花', title: 'Flowers', text: 'Eight bonus tiles (梅蘭菊竹 春夏秋冬). They’re set aside and replaced when drawn. One that matches your seat is worth 1 faan.' },
  limit: { title: 'Limit hand', text: 'A hand that scores the table’s maximum faan (the cap), no matter what else it has.' },
  'chicken hand': { zh: '雞糊', title: 'Chicken hand', text: 'A winning hand with no scoring patterns, so 0 faan. Only allowed at tables with a 0 faan minimum.' },
  discard: { title: 'Discard', text: 'The tile you throw out each turn, face up in the middle. Other players may claim it.' },
  wall: { title: 'Wall', text: 'The face-down stacks you draw from. When the wall runs out with no winner, the hand is a draw.' },
  'useful tile': { title: 'Useful tiles', text: 'Tiles that would bring your hand closer to ready. The count only includes copies you haven’t seen on the table yet.' },
}

// Words in text -> glossary key. Longest phrases first so "chicken hand" wins over "hand".
const FORMS: [RegExp, string][] = [
  ['chicken hands?', 'chicken hand'], ['limit hands?', 'limit'], ['useful tiles?', 'useful tile'], ['self-drawn', 'self-drawn'],
  ['honor tiles?|honors?', 'honor'], ['concealed', 'concealed'], ['faan', 'faan'], ['pongs?', 'pong'], ['chows?', 'chow'],
  ['kongs?', 'kong'], ['ready', 'ready'], ['flowers?', 'flower'], ['suits?', 'suit'], ['pairs?', 'pair'],
  ['wall', 'wall'], ['聽牌', 'ready'], ['自摸', 'self-drawn'], ['門前清', 'concealed'], ['雞糊', 'chicken hand'],
].map(([re, key]) => [new RegExp(`^(?:${re})$`, 'i'), key])

// Whole words only, so the bots' names (Chowder, Pongo, Kong Artist) aren't read as terms.
export const TERM_RE = /(?<![A-Za-z])(chicken hands?|limit hands?|useful tiles?|self-drawn|honor tiles?|honors?|concealed|faan|pongs?|chows?|kongs?|ready|flowers?|suits?|pairs?|wall|聽牌|自摸|門前清|雞糊)(?![A-Za-z]| Artist)/i

export function termKey(word: string): string | null {
  for (const [re, key] of FORMS) if (re.test(word)) return key
  return null
}
