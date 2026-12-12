const test = require('node:test');
const assert = require('node:assert/strict');
const MJ = require('../engine.js');

// "123m456p789s11z" -> tile kinds. z = honors 1-7 (E S W N Red Green White).
function T(str) {
  const out = [];
  const re = /(\d+)([mpsz])/g;
  let m;
  while ((m = re.exec(str))) {
    const base = { m: 0, p: 9, s: 18, z: 27 }[m[2]];
    for (const d of m[1]) out.push(base + Number(d) - 1);
  }
  return out;
}
const C = (s) => MJ.toCounts(T(s));
const ctx = (over = {}) => ({ selfDrawn: false, seatWind: 0, roundWind: 0, flowers: [34 + 1], seat: 0, rules: MJ.makeRules('classic'), ...over });

test('shanten: complete, ready, and far hands', () => {
  assert.equal(MJ.shanten(C('123m456p789s123s11z')), -1);
  assert.equal(MJ.shanten(C('123m456p789s123s1z')), 0); // waiting on pair
  assert.equal(MJ.shanten(C('123m456p789s12s11z')), 0); // waiting on 3s
  assert.equal(MJ.shanten(C('19m19p19s1234567z')), 0); // thirteen orphans ready
  assert.equal(MJ.shanten(C('19m19p19s12345677z')), -1);
  assert.ok(MJ.shanten(C('147m258p369s1357z')) >= 5);
});

test('shanten with exposed melds', () => {
  assert.equal(MJ.shanten(C('123m11z'), 3), -1);
  assert.equal(MJ.shanten(C('12m11z'), 3), 0);
});

test('scoring: chicken hand scores 0 apart from flower bonus', () => {
  const s = MJ.scoreHand(T('123m456p789s234s55m'), [], ctx({ flowers: [35] }));
  // concealed 1, all chows 1 (flower 35 = orchid -> seat 1, not ours)
  assert.equal(s.faan, 2);
});

test('scoring: pure one suit + all pongs', () => {
  const s = MJ.scoreHand(T('111m333m555m777m99m'), [], ctx({ flowers: [] }));
  const keys = s.items.map((i) => i.key).sort();
  assert.deepEqual(keys, ['allPongs', 'concealed', 'noFlowers', 'pureSuit']);
  assert.equal(s.faan, 1 + 1 + 3 + 7);
});

test('scoring: mixed one suit with dragon pong', () => {
  const s = MJ.scoreHand(T('123m456m789m555z11z'), [], ctx({ flowers: [36] }));
  const keys = s.items.map((i) => i.key).sort();
  assert.deepEqual(keys, ['concealed', 'dragonPong', 'mixedSuit']);
  assert.equal(s.faan, 5);
});

test('scoring: big three dragons replaces dragon pongs and hits cap', () => {
  const s = MJ.scoreHand(T('555z666z777z123m99p'), [], ctx({ selfDrawn: true, flowers: [] }));
  const keys = s.items.map((i) => i.key).sort();
  assert.ok(keys.includes('bigDragons'));
  assert.ok(!keys.includes('dragonPong'));
  assert.equal(s.faan, 8 + 1 + 1 + 1);
});

test('scoring: cap applies', () => {
  const rules = MJ.makeRules('short');
  const s = MJ.scoreHand(T('111z222z333z444z55z'), [], ctx({ rules, flowers: [] }));
  assert.equal(s.faan, 10);
  assert.equal(s.limit, true);
});

test('scoring: thirteen orphans is a limit hand', () => {
  const s = MJ.scoreHand(T('19m19p19s12345677z'), [], ctx());
  assert.equal(s.limit, true);
  assert.equal(s.faan, 13);
});

test('scoring: seat and round wind', () => {
  const s = MJ.scoreHand(T('111z123m456p789s99s'), [], ctx({ flowers: [] }));
  const keys = s.items.map((i) => i.key);
  assert.ok(keys.includes('seatWind') && keys.includes('roundWind'));
});

test('scoring: open hand loses concealed bonus', () => {
  const melds = [{ type: 'pong', tiles: T('555z'), concealed: false }];
  const s = MJ.scoreHand(T('123m456p789s99s'), melds, ctx({ flowers: [] }));
  const keys = s.items.map((i) => i.key);
  assert.ok(!keys.includes('concealed'));
  assert.ok(keys.includes('dragonPong'));
});

test('new game deals correctly and conserves tiles', () => {
  const g = MJ.newGame({ rules: MJ.makeRules('beginner'), seed: 42 });
  const p = g.players;
  const handTotal = (pl) => pl.hand.length + pl.melds.length * 3;
  assert.equal(handTotal(p[0]), 14);
  for (const s of [1, 2, 3]) assert.equal(handTotal(p[s]), 13);
  const all = g.wall.length + p.reduce((a, x) => a + x.hand.length + x.flowers.length, 0);
  assert.equal(all, 144);
  for (const pl of p) assert.ok(pl.hand.every((t) => t < 34));
});

test('claim options: chow only for next player', () => {
  const g = MJ.newGame({ seed: 7 });
  g.players[1].hand = T('34m11p22p33p44p555s');
  g.players[2].hand = T('34m11p22p33p44p555s');
  g.phase = 'claim';
  g.lastDiscard = { tile: T('5m')[0], from: 0 };
  assert.equal(MJ.claimOptions(g, 1).chows.length, 1);
  assert.equal(MJ.claimOptions(g, 2).chows.length, 0);
});

test('minimum faan blocks low-scoring wins', () => {
  const g = MJ.newGame({ rules: MJ.makeRules('classic'), seed: 3 });
  g.players[1].hand = T('123m456p789s234s5m');
  g.players[1].melds = [];
  g.players[1].flowers = [35];
  g.phase = 'claim';
  g.lastDiscard = { tile: T('5m')[0], from: 0 };
  // all chows + concealed = 2 faan (flower 35 is seat 1's own flower -> +1 = 3)
  const seatWind = g.players[1].seatWind;
  const opts = MJ.claimOptions(g, 1);
  if (seatWind === 1) assert.ok(opts.win);
  g.players[1].flowers = [36];
  assert.equal(MJ.claimOptions(g, 1).win, null);
});

test('suggestDiscard picks an isolated honor over connected tiles', () => {
  const g = MJ.newGame({ seed: 11 });
  g.players[0].hand = T('123m456p78s99s1z' + '45m');
  g.players[0].melds = [];
  g.turn = 0; g.phase = 'discard';
  const s = MJ.suggestDiscard(g, 0);
  assert.equal(s.tile, T('1z')[0]);
  assert.match(s.text, /Discard/);
});

test('bot games finish without errors and conserve tiles', () => {
  let wins = 0;
  for (let seed = 1; seed <= 60; seed++) {
    for (const preset of ['beginner', 'classic']) {
      const g = MJ.playBotGame({ rules: MJ.makeRules(preset), seed });
      assert.equal(g.phase, 'end', `seed ${seed} ${preset} did not end`);
      if (g.result.type === 'win') {
        wins++;
        assert.ok(g.result.score.faan >= g.rules.minFaan);
      }
      let total = g.wall.length;
      for (const p of g.players) {
        total += p.hand.length + p.flowers.length + p.discards.length;
        for (const m of p.melds) total += m.tiles.length;
      }
      assert.equal(total, 144, `seed ${seed} ${preset} tile count`);
    }
  }
  assert.ok(wins > 20, `only ${wins} wins in 120 games`);
});
