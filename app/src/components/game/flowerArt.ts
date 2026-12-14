/*
 * Flowers 梅蘭菊竹 and seasons 春夏秋冬 as geometric line art, in a 30 x 40 face.
 * Same rules as the 1 Bamboo bird: few marks, one stroke weight, nothing overlaps,
 * centred, and clear of the corner number. Built as SVG markup strings from fixed
 * shapes (no user input), drawn by TileFace.
 */
const G = 'var(--hk-green)', R = 'var(--hk-red)', B = 'var(--suit-dots)', F = 'var(--tile-face)', W = 2.2
const S = (d: string, c: string, w = W) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const dot = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const ring = (x: number, y: number, r: number, c: string) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${W}"/>`
/** n dots evenly round (x, y): petals or berries */
const petals = (x: number, y: number, r: number, n: number, pr: number, c = R, rot = -Math.PI / 2) =>
  Array.from({ length: n }, (_, i) => { const a = rot + (i / n) * Math.PI * 2; return dot(x + Math.cos(a) * r, y + Math.sin(a) * r, pr, c) }).join('')
const rays = (x: number, y: number, r1: number, r2: number, n: number, c: string) =>
  Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return S(`M${x + Math.cos(a) * r1} ${y + Math.sin(a) * r1} L${x + Math.cos(a) * r2} ${y + Math.sin(a) * r2}`, c, 1.8) }).join('')
void F

/** Index 0-3: flowers 一 to 四 (plum, orchid, chrysanthemum, bamboo); 4-7: seasons 1 to 4. */
export const FLOWER_ART: string[] = [
 // 一 Plum: a navy branch, one green leaf, a five-petal blossom and a bud, all apart
 S('M9 36 Q11 27 16 23',B)+S('M12.5 29 L7 26.5',G)+petals(19.5,17.5,3.3,5,1.9)+dot(19.5,17.5,1.1,B)+dot(7.5,21,1.5,R),
 // 二 Orchid: three blades from one base, three-petal bloom above the middle one
 S('M15 37 Q10 31 8 23',G)+S('M15 37 L15 25',B)+S('M15 37 Q20 31 22 23',G)+petals(15,18.5,2.8,3,1.8)+dot(15,18.5,0.9,B),
 // 三 Chrysanthemum: stem, two even leaves, a round bloom of eight petals
 S('M15 37 L15 28',G)+S('M15 33 Q11 33 9 29.5',G)+S('M15 33 Q19 33 21 29.5',G)+petals(15,19.5,4.6,8,1.9)+dot(15,19.5,2,B),
 // 四 Bamboo: a navy stalk in three pieces, two green leaves, a red bloom
 S('M15 37 L15 31.5 M15 29 L15 22.5 M15 20 L15 14',B)+S('M16.5 30 Q20 28 23 28.5',G)+S('M13.5 21 Q10 19 7 19.5',G)+ring(22,18,2.4,R),
 // 1 Spring: a vine with three short shoots, each ending in a small red flower
 S('M13 37 Q11 29 15 24 Q19 19 16.5 14.5',G)+S('M13.8 30 L9.5 28.6 M17.2 21.2 L21 20.6',G)+ring(5.6,27.4,1.9,R)+ring(25,20,1.9,R)+ring(15.6,10,1.9,R),
 // 2 Summer: a lotus: a pad, a stem and a red bud
 S('M8 34 Q15 37 22 34',G)+S('M15 35.5 L15 25',G)+`<path d="M15 23 Q11 19 15 13.5 Q19 19 15 23Z" fill="${R}"/>`,
 // 3 Autumn: a daisy: stem, two even leaves, radiating red petals round a navy centre
 S('M15 37 L15 28',G)+S('M15 33 Q11 33 9 29.5',G)+S('M15 33 Q19 33 21 29.5',G)+rays(15,19.5,3.4,6.6,12,R)+dot(15,19.5,2,B),
 // 4 Winter: two green stalks in pieces, two navy leaves, three red berries
 S('M11.5 37 L11.5 29 M11.5 26.5 L11.5 15 M18.5 37 L18.5 32 M18.5 29.5 L18.5 21',G)+S('M10 20.5 Q7 18.5 5 19',B)+S('M20 26 Q23 24 25.5 24.5',B)+petals(23.5,32,1.9,3,1.4,R,0),
]
