/*
 * Hong Kong mahjong engine: tiles, rules, game flow, scoring, analysis, bots.
 * Pure JS, no dependencies. Works in the browser (window.MJ) and in Node (require).
 *
 * Tile kinds: 0-8 Characters (萬), 9-17 Dots (筒), 18-26 Bamboo (索),
 * 27-30 winds (東南西北), 31-33 dragons (中發白), 34-41 flowers/seasons (梅蘭菊竹春夏秋冬).
 */
(function (root) {
  'use strict';

  // ---------- Tiles ----------
  const isSuited = (k) => k < 27;
  const isHonor = (k) => k >= 27 && k < 34;
  const isFlower = (k) => k >= 34;
  const isWind = (k) => k >= 27 && k <= 30;
  const isDragon = (k) => k >= 31 && k <= 33;
  const isTerminal = (k) => k < 27 && (k % 9 === 0 || k % 9 === 8);
  const suitOf = (k) => (k < 27 ? Math.floor(k / 9) : 3);
  const rankOf = (k) => (k % 9) + 1;
  const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];

  const ZH_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const SUIT_ZH = ['萬', '筒', '索'];
  const SUIT_EN = ['Characters', 'Dots', 'Bamboo'];
  const HONOR_ZH = ['東', '南', '西', '北', '中', '發', '白'];
  const HONOR_EN = ['East wind', 'South wind', 'West wind', 'North wind', 'Red dragon', 'Green dragon', 'White dragon'];
  const HONOR_SHORT = ['East', 'South', 'West', 'North', 'Red', 'Green', 'White'];
  const FLOWER_ZH = ['梅', '蘭', '菊', '竹', '春', '夏', '秋', '冬'];
  const FLOWER_EN = ['Plum', 'Orchid', 'Chrysanthemum', 'Bamboo', 'Spring', 'Summer', 'Autumn', 'Winter'];
  const WIND_ZH = ['東', '南', '西', '北'];
  const WIND_EN = ['East', 'South', 'West', 'North'];

  function tileName(k) {
    if (isSuited(k)) {
      const s = suitOf(k), r = rankOf(k);
      return { zh: ZH_NUM[r - 1] + SUIT_ZH[s], en: `${r} ${SUIT_EN[s]}`, short: `${r} ${SUIT_EN[s].slice(0, 3)}`, rank: r, suit: s };
    }
    if (isHonor(k)) {
      const i = k - 27;
      return { zh: HONOR_ZH[i], en: HONOR_EN[i], short: HONOR_SHORT[i] };
    }
    const i = k - 34;
    return { zh: FLOWER_ZH[i], en: FLOWER_EN[i], short: FLOWER_EN[i] };
  }
  const label = (k) => `${tileName(k).zh} ${tileName(k).en}`;

  // ---------- Rules ----------
  const DEFAULT_FAAN = {
    selfDrawn: 1, concealed: 1, dragonPong: 1, seatWind: 1, roundWind: 1,
    noFlowers: 1, ownFlower: 1, allChows: 1, allPongs: 3, mixedSuit: 3,
    smallDragons: 5, pureSuit: 7, bigDragons: 8,
  };
  const RULE_PRESETS = {
    beginner: { id: 'beginner', name: 'Beginner', minFaan: 0, maxFaan: 13, flowers: true, botSkill: 'easy',
      blurb: 'Any complete hand wins. Best for learning.' },
    classic: { id: 'classic', name: 'Classic', minFaan: 3, maxFaan: 13, flowers: true, botSkill: 'normal',
      blurb: 'Hands need at least 3 faan to win.' },
    short: { id: 'short', name: 'Short', minFaan: 3, maxFaan: 10, flowers: true, botSkill: 'normal',
      blurb: '3 faan minimum, scores cap at 10.' },
  };
  function makeRules(preset = 'beginner', overrides = {}) {
    const base = RULE_PRESETS[preset] || RULE_PRESETS.beginner;
    return { ...base, ...overrides, faan: { ...DEFAULT_FAAN, ...(overrides.faan || {}) } };
  }

  // ---------- Random ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- Counting ----------
  function toCounts(tiles) {
    const c = new Array(34).fill(0);
    for (const t of tiles) if (t < 34) c[t]++;
    return c;
  }
  const sortTiles = (tiles) => tiles.slice().sort((a, b) => a - b);
  function removeTiles(hand, tiles) {
    for (const t of tiles) {
      const i = hand.indexOf(t);
      if (i < 0) throw new Error(`Tile ${t} not in hand`);
      hand.splice(i, 1);
    }
  }

  // ---------- Shanten (tiles away from ready) ----------
  // -1 = complete hand, 0 = ready (one tile from winning), n = n tiles from ready.
  const shantenMemo = new Map();
  function shantenRegular(c, meldCount) {
    let best = 8;
    const need = 4 - meldCount;
    function dfs(i, m, t, p) {
      while (i < 34 && c[i] === 0) i++;
      if (i >= 34) {
        const tt = Math.min(t, need - m);
        const s = 2 * (need - m) - tt - p;
        if (s < best) best = s;
        return;
      }
      const suited = i < 27, pos = i % 9;
      if (c[i] >= 3) { c[i] -= 3; dfs(i, m + 1, t, p); c[i] += 3; }
      if (suited && pos <= 6 && c[i + 1] && c[i + 2]) {
        c[i]--; c[i + 1]--; c[i + 2]--; dfs(i, m + 1, t, p); c[i]++; c[i + 1]++; c[i + 2]++;
      }
      if (p === 0 && c[i] >= 2) { c[i] -= 2; dfs(i, m, t, 1); c[i] += 2; }
      if (m + t < need) {
        if (c[i] >= 2) { c[i] -= 2; dfs(i, m, t + 1, p); c[i] += 2; }
        if (suited && pos <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; dfs(i, m, t + 1, p); c[i]++; c[i + 1]++; }
        if (suited && pos <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; dfs(i, m, t + 1, p); c[i]++; c[i + 2]++; }
      }
      c[i]--; dfs(i, m, t, p); c[i]++;
    }
    dfs(0, 0, 0, 0);
    return best;
  }
  function shantenOrphans(c) {
    let kinds = 0, pair = 0;
    for (const k of ORPHANS) { if (c[k] > 0) kinds++; if (c[k] >= 2) pair = 1; }
    return 13 - kinds - pair;
  }
  function shanten(c, meldCount = 0) {
    const key = c.join('') + meldCount;
    const hit = shantenMemo.get(key);
    if (hit !== undefined) return hit;
    const copy = c.slice();
    let s = shantenRegular(copy, meldCount);
    if (meldCount === 0) s = Math.min(s, shantenOrphans(c));
    if (shantenMemo.size > 200000) shantenMemo.clear();
    shantenMemo.set(key, s);
    return s;
  }

  // ---------- Complete hands ----------
  function decompositions(counts) {
    const out = [];
    const c = counts.slice();
    function sets(acc) {
      let i = 0;
      while (i < 34 && c[i] === 0) i++;
      if (i >= 34) { out.push(acc.slice()); return; }
      if (c[i] >= 3) { c[i] -= 3; acc.push({ type: 'pong', tile: i }); sets(acc); acc.pop(); c[i] += 3; }
      if (i < 27 && i % 9 <= 6 && c[i + 1] && c[i + 2]) {
        c[i]--; c[i + 1]--; c[i + 2]--; acc.push({ type: 'chow', tile: i }); sets(acc); acc.pop();
        c[i]++; c[i + 1]++; c[i + 2]++;
      }
    }
    for (let p = 0; p < 34; p++) {
      if (c[p] < 2) continue;
      c[p] -= 2;
      const before = out.length;
      sets([]);
      for (let j = before; j < out.length; j++) out[j] = { pair: p, sets: out[j] };
      c[p] += 2;
    }
    return out;
  }
  function isThirteenOrphans(c) {
    let pair = false, total = 0;
    for (let k = 0; k < 34; k++) {
      if (c[k] && !ORPHANS.includes(k)) return false;
      total += c[k];
    }
    for (const k of ORPHANS) { if (!c[k]) return false; if (c[k] === 2) pair = true; }
    return pair && total === 14;
  }

  // ---------- Scoring ----------
  const HAND = {
    selfDrawn: ['自摸', 'Self-drawn win'],
    concealed: ['門前清', 'Concealed hand'],
    dragonPong: ['番子', 'Dragon pong'],
    seatWind: ['門風', 'Seat wind pong'],
    roundWind: ['圈風', 'Round wind pong'],
    noFlowers: ['無花', 'No flowers'],
    ownFlower: ['正花', 'Own-seat flower'],
    allChows: ['平糊', 'All chows'],
    allPongs: ['對對糊', 'All pongs'],
    mixedSuit: ['混一色', 'Mixed one suit'],
    smallDragons: ['小三元', 'Small three dragons'],
    pureSuit: ['清一色', 'Pure one suit'],
    bigDragons: ['大三元', 'Big three dragons'],
    allHonors: ['字一色', 'All honors'],
    thirteenOrphans: ['十三么', 'Thirteen orphans'],
    chicken: ['雞糊', 'Chicken hand'],
  };
  function item(key, faan, detail) {
    return { key, zh: HAND[key][0], en: HAND[key][1] + (detail ? ` (${detail})` : ''), faan };
  }

  /**
   * Score a complete hand.
   * concealed: tiles in hand including the winning tile; melds: called/kong melds;
   * ctx: { selfDrawn, seatWind, roundWind, flowers, seat, rules }
   * Returns null if not a complete hand.
   */
  function scoreHand(concealed, melds, ctx) {
    const rules = ctx.rules, F = rules.faan;
    const c = toCounts(concealed);
    const common = [];
    if (ctx.selfDrawn) common.push(item('selfDrawn', F.selfDrawn));
    if (melds.every((m) => m.concealed)) common.push(item('concealed', F.concealed));
    if (rules.flowers) {
      if (!ctx.flowers.length) common.push(item('noFlowers', F.noFlowers));
      for (const f of ctx.flowers) {
        if ((f - 34) % 4 === ctx.seatWind) common.push(item('ownFlower', F.ownFlower, tileName(f).zh));
      }
    }
    const finish = (items, limit) => {
      let faan = items.reduce((a, b) => a + b.faan, 0);
      if (limit || faan >= rules.maxFaan) { faan = rules.maxFaan; limit = true; }
      if (!items.length) items = [item('chicken', 0)];
      return { faan, items, limit: !!limit };
    };

    if (!melds.length && isThirteenOrphans(c)) {
      return finish([item('thirteenOrphans', rules.maxFaan)], true);
    }
    let best = null;
    for (const d of decompositions(c)) {
      const sets = d.sets.concat(melds.map((m) => ({ type: m.type === 'chow' ? 'chow' : 'pong', tile: m.tiles[0] })));
      if (sets.length !== 4) continue;
      const items = common.slice();
      let limit = false;
      const pongs = sets.filter((s) => s.type === 'pong');
      const dragonPongs = pongs.filter((s) => isDragon(s.tile));
      if (dragonPongs.length === 3) items.push(item('bigDragons', F.bigDragons));
      else if (dragonPongs.length === 2 && isDragon(d.pair)) items.push(item('smallDragons', F.smallDragons));
      else for (const s of dragonPongs) items.push(item('dragonPong', F.dragonPong, tileName(s.tile).zh));
      for (const s of pongs) {
        if (!isWind(s.tile)) continue;
        if (s.tile - 27 === ctx.seatWind) items.push(item('seatWind', F.seatWind, tileName(s.tile).zh));
        if (s.tile - 27 === ctx.roundWind) items.push(item('roundWind', F.roundWind, tileName(s.tile).zh));
      }
      if (sets.every((s) => s.type === 'chow')) items.push(item('allChows', F.allChows));
      if (pongs.length === 4) items.push(item('allPongs', F.allPongs));
      const suits = new Set();
      let honors = isHonor(d.pair);
      if (!honors) suits.add(suitOf(d.pair));
      for (const s of sets) { if (isHonor(s.tile)) honors = true; else suits.add(suitOf(s.tile)); }
      if (suits.size === 0) { items.push(item('allHonors', rules.maxFaan)); limit = true; }
      else if (suits.size === 1 && !honors) items.push(item('pureSuit', F.pureSuit));
      else if (suits.size === 1) items.push(item('mixedSuit', F.mixedSuit));
      const r = finish(items, limit);
      if (!best || r.faan > best.faan) best = r;
    }
    return best;
  }

  // ---------- Game ----------
  function newGame({ rules = makeRules(), seed = Date.now(), dealer = 0, roundWind = 0 } = {}) {
    const rand = rng(seed);
    const wall = [];
    for (let k = 0; k < 34; k++) for (let n = 0; n < 4; n++) wall.push(k);
    if (rules.flowers) for (let k = 34; k < 42; k++) wall.push(k);
    for (let i = wall.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [wall[i], wall[j]] = [wall[j], wall[i]];
    }
    const players = [0, 1, 2, 3].map((seat) => ({
      seat, seatWind: (seat - dealer + 4) % 4, hand: [], melds: [], flowers: [], discards: [],
    }));
    const state = {
      rules, seed, dealer, roundWind, wall, players, rand: rng(seed ^ 0x9e3779b9), turn: dealer, phase: 'deal',
      lastDiscard: null, lastDrawn: null, result: null, log: [], turnCount: 0,
    };
    for (let r = 0; r < 13; r++) for (const p of players) p.hand.push(wall.pop());
    for (const p of players) {
      const fl = p.hand.filter(isFlower);
      for (const f of fl) {
        removeTiles(p.hand, [f]);
        p.flowers.push(f);
        log(state, { type: 'flower', seat: p.seat, tile: f });
        drawReplacementInto(state, p);
      }
    }
    state.phase = 'discard';
    drawTile(state, dealer);
    return state;
  }

  function log(state, e) { state.log.push(e); }

  // Draw a replacement tile (after a flower or kong), handling chains of flowers.
  function drawReplacementInto(state, p) {
    while (true) {
      if (!state.wall.length) return null;
      const t = state.wall.shift();
      if (isFlower(t)) { p.flowers.push(t); log(state, { type: 'flower', seat: p.seat, tile: t }); continue; }
      p.hand.push(t);
      return t;
    }
  }

  function endDraw(state) {
    state.phase = 'end';
    state.result = { type: 'draw' };
    log(state, { type: 'exhausted' });
  }

  function drawTile(state, seat, replacement = false) {
    const p = state.players[seat];
    if (!state.wall.length) { endDraw(state); return null; }
    let t = replacement ? state.wall.shift() : state.wall.pop();
    while (isFlower(t)) {
      p.flowers.push(t);
      log(state, { type: 'flower', seat, tile: t });
      if (!state.wall.length) { endDraw(state); return null; }
      t = state.wall.shift();
    }
    p.hand.push(t);
    state.lastDrawn = t;
    state.turn = seat;
    state.phase = 'discard';
    log(state, { type: 'draw', seat, tile: t });
    return t;
  }

  function scoreFor(state, seat, concealed, selfDrawn) {
    const p = state.players[seat];
    return scoreHand(concealed, p.melds, {
      selfDrawn, seatWind: p.seatWind, roundWind: state.roundWind, flowers: p.flowers, seat, rules: state.rules,
    });
  }

  function selfOptions(state, seat) {
    const p = state.players[seat];
    const opts = { win: null, kongs: [] };
    if (state.phase !== 'discard' || state.turn !== seat) return opts;
    const c = toCounts(p.hand);
    if (shanten(c, p.melds.length) === -1) {
      const s = scoreFor(state, seat, p.hand, true);
      if (s) opts.win = { ...s, allowed: s.faan >= state.rules.minFaan };
    }
    if (state.wall.length) {
      for (let k = 0; k < 34; k++) if (c[k] === 4) opts.kongs.push({ tile: k, kind: 'concealed' });
      for (const m of p.melds) if (m.type === 'pong' && c[m.tiles[0]]) opts.kongs.push({ tile: m.tiles[0], kind: 'add' });
    }
    return opts;
  }

  function discard(state, seat, tile) {
    if (state.phase !== 'discard' || state.turn !== seat) throw new Error('Not your turn to discard');
    const p = state.players[seat];
    removeTiles(p.hand, [tile]);
    p.discards.push(tile);
    state.lastDiscard = { tile, from: seat };
    state.lastDrawn = null;
    state.phase = 'claim';
    state.turnCount++;
    log(state, { type: 'discard', seat, tile });
  }

  function claimOptions(state, seat) {
    const opts = { win: null, pong: false, kong: false, chows: [] };
    if (state.phase !== 'claim' || !state.lastDiscard) return opts;
    const { tile: t, from } = state.lastDiscard;
    if (seat === from) return opts;
    const p = state.players[seat];
    const c = toCounts(p.hand);
    c[t]++;
    if (shanten(c, p.melds.length) === -1) {
      const s = scoreFor(state, seat, p.hand.concat([t]), false);
      if (s && s.faan >= state.rules.minFaan) opts.win = s;
    }
    c[t]--;
    if (c[t] >= 2) opts.pong = true;
    if (c[t] >= 3 && state.wall.length) opts.kong = true;
    if (seat === (from + 1) % 4 && t < 27) {
      const pos = t % 9;
      const tryChow = (a, b) => { if (c[a] && c[b]) opts.chows.push([a, b]); };
      if (pos >= 2) tryChow(t - 2, t - 1);
      if (pos >= 1 && pos <= 7) tryChow(t - 1, t + 1);
      if (pos <= 6) tryChow(t + 1, t + 2);
    }
    return opts;
  }

  function hasAnyClaim(o) { return !!(o.win || o.pong || o.kong || o.chows.length); }

  /**
   * Resolve everyone's responses to a discard.
   * claims[seat] = { type: 'win'|'kong'|'pong'|'chow'|'pass', chow?: [a,b] }
   * Priority: win (closest in turn order) > pong/kong > chow > next player draws.
   */
  function resolveClaims(state, claims) {
    const { tile, from } = state.lastDiscard;
    const order = [1, 2, 3].map((i) => (from + i) % 4);
    const pick = (types) => order.find((s) => claims[s] && types.includes(claims[s].type));
    let seat = pick(['win']);
    if (seat !== undefined) return winGame(state, seat, false);
    seat = pick(['kong', 'pong']);
    if (seat === undefined) seat = pick(['chow']);
    if (seat === undefined) {
      const next = (from + 1) % 4;
      drawTile(state, next);
      return { type: 'draw', seat: next };
    }
    const p = state.players[seat];
    const claim = claims[seat];
    state.players[from].discards.pop();
    if (claim.type === 'pong') {
      removeTiles(p.hand, [tile, tile]);
      p.melds.push({ type: 'pong', tiles: [tile, tile, tile], concealed: false, from });
    } else if (claim.type === 'kong') {
      removeTiles(p.hand, [tile, tile, tile]);
      p.melds.push({ type: 'kong', tiles: [tile, tile, tile, tile], concealed: false, from });
    } else {
      removeTiles(p.hand, claim.chow);
      p.melds.push({ type: 'chow', tiles: sortTiles(claim.chow.concat([tile])), concealed: false, from });
    }
    log(state, { type: claim.type, seat, tile, from });
    state.turn = seat;
    state.phase = 'discard';
    state.lastDiscard = null;
    state.lastDrawn = null;
    if (claim.type === 'kong') drawTile(state, seat, true);
    return { type: claim.type, seat };
  }

  function declareKong(state, seat, tile) {
    const p = state.players[seat];
    const c = toCounts(p.hand);
    if (c[tile] === 4) {
      removeTiles(p.hand, [tile, tile, tile, tile]);
      p.melds.push({ type: 'kong', tiles: [tile, tile, tile, tile], concealed: true });
    } else {
      const m = p.melds.find((x) => x.type === 'pong' && x.tiles[0] === tile);
      if (!m || !c[tile]) throw new Error('Cannot kong');
      removeTiles(p.hand, [tile]);
      m.type = 'kong';
      m.tiles.push(tile);
    }
    log(state, { type: 'kong', seat, tile });
    drawTile(state, seat, true);
  }

  function winGame(state, seat, selfDrawn) {
    const p = state.players[seat];
    let concealed = p.hand;
    let tile = state.lastDrawn;
    let from = null;
    if (!selfDrawn) {
      tile = state.lastDiscard.tile;
      from = state.lastDiscard.from;
      state.players[from].discards.pop();
      p.hand.push(tile);
      concealed = p.hand;
    }
    const score = scoreFor(state, seat, concealed, selfDrawn);
    state.phase = 'end';
    state.result = { type: 'win', seat, selfDrawn, tile, from, score };
    log(state, { type: 'win', seat, tile, from, selfDrawn, faan: score.faan });
    return { type: 'win', seat };
  }
  const declareSelfWin = (state, seat) => winGame(state, seat, true);

  // ---------- Analysis ----------
  function unseenFor(state, seat) {
    const seen = new Array(34).fill(0);
    const add = (t) => { if (t < 34) seen[t]++; };
    state.players[seat].hand.forEach(add);
    for (const p of state.players) {
      p.discards.forEach(add);
      for (const m of p.melds) m.tiles.forEach(add);
    }
    return seen.map((n) => Math.max(0, 4 - n));
  }

  function usefulTiles(c, meldCount, unseen) {
    const base = shanten(c, meldCount);
    const tiles = [];
    let total = 0;
    for (let k = 0; k < 34; k++) {
      if (!unseen[k] || c[k] >= 4) continue;
      c[k]++;
      const s = shanten(c, meldCount);
      c[k]--;
      if (s < base) { tiles.push(k); total += unseen[k]; }
    }
    return { tiles, total };
  }

  // Winning tiles for a ready 13-tile hand, with the score each would give.
  function waits(state, seat) {
    const p = state.players[seat];
    const c = toCounts(p.hand);
    const out = [];
    for (let k = 0; k < 34; k++) {
      if (c[k] >= 4) continue;
      c[k]++;
      if (shanten(c, p.melds.length) === -1) {
        const s = scoreFor(state, seat, p.hand.concat([k]), false);
        out.push({ tile: k, faan: s ? s.faan : 0 });
      }
      c[k]--;
    }
    return out;
  }

  function isolated(c, k) {
    if (c[k] > 1) return false;
    if (isHonor(k)) return true;
    const s = suitOf(k);
    for (let d = -2; d <= 2; d++) {
      if (!d) continue;
      const j = k + d;
      if (j >= 0 && j < 27 && suitOf(j) === s && c[j]) return false;
    }
    return true;
  }

  // Rank every possible discard. Lower shanten first, then more useful tiles, then safety.
  function rankDiscards(state, seat) {
    const p = state.players[seat];
    const c = toCounts(p.hand);
    const unseen = unseenFor(state, seat);
    const ranked = [];
    for (let k = 0; k < 34; k++) {
      if (!c[k]) continue;
      c[k]--;
      const s = shanten(c, p.melds.length);
      const u = usefulTiles(c, p.melds.length, unseen);
      c[k]++;
      let tie = 0;
      if (isolated(c, k)) tie += isHonor(k) ? 3 : isTerminal(k) ? 2 : 1;
      if (isHonor(k) && !isDragon(k) && k - 27 !== p.seatWind && k - 27 !== state.roundWind) tie += 1;
      tie += (4 - unseen[k]) * 0.1; // already-seen tiles are a little safer
      ranked.push({ tile: k, shanten: s, useful: u.total, usefulTiles: u.tiles, tie });
    }
    ranked.sort((a, b) => a.shanten - b.shanten || b.useful - a.useful || b.tie - a.tie);
    return ranked;
  }

  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  // Beginners think in tiles to win: a hand n tiles from ready needs n + 1 useful tiles to win.
  const awayText = (s) => (s < 0 ? 'a complete hand' : s === 0 ? 'ready, one tile from winning' : `${s + 1} tiles from winning`);

  function discardReason(c, k, state, seat) {
    const p = state.players[seat];
    if (isolated(c, k)) {
      if (isDragon(k) || (isWind(k) && (k - 27 === p.seatWind || k - 27 === state.roundWind))) {
        return 'is a lone honor tile. It could score if you got two more, but that is a long shot';
      }
      if (isHonor(k)) return "doesn't connect to anything, and honor tiles can only become pairs or pongs";
      return "doesn't connect to any of your other tiles";
    }
    return 'is the tile your hand needs least';
  }

  function suggestDiscard(state, seat) {
    const ranked = rankDiscards(state, seat);
    const best = ranked[0];
    const p = state.players[seat];
    const c = toCounts(p.hand);
    const name = label(best.tile);
    let text, tone = 'tip';
    if (best.shanten === 0) {
      const hand = p.hand.slice();
      removeTiles(hand, [best.tile]);
      const fake = { ...state, players: state.players.map((x) => (x.seat === seat ? { ...x, hand } : x)) };
      const w = waits(fake, seat);
      const names = w.map((x) => (isHonor(x.tile) ? label(x.tile) : tileName(x.tile).zh)).join(', ');
      text = `Discard ${name}. Your hand will be ready (聽牌): any of ${names} wins it.`;
      const min = state.rules.minFaan;
      const good = w.filter((x) => x.faan >= min);
      if (min > 0 && !good.length) {
        const top = Math.max(0, ...w.map((x) => x.faan));
        text += ` Heads up: those wins would only score ${`${top} faan`}, and this table needs ${min}.`;
        tone = 'warn';
      }
    } else {
      text = `Discard ${name}. It ${discardReason(c, best.tile, state, seat)}. ` +
        `You'll be ${awayText(best.shanten)}, with ${plural(best.useful, 'useful tile')} still out there.`;
    }
    return { tile: best.tile, text, tone, ranked };
  }

  // Best shanten reachable after taking a call and then discarding.
  function shantenAfterCall(hand, meldCount, removed) {
    const h = hand.slice();
    removeTiles(h, removed);
    const c = toCounts(h);
    let best = 9;
    for (let k = 0; k < 34; k++) {
      if (!c[k]) continue;
      c[k]--;
      best = Math.min(best, shanten(c, meldCount + 1));
      c[k]++;
    }
    return best;
  }

  function adviseClaim(state, seat, opts) {
    const p = state.players[seat];
    const t = state.lastDiscard.tile;
    const name = label(t);
    if (opts.win) {
      return { action: 'win', text: `Win! ${name} completes your hand for ${`${opts.win.faan} faan`}. Take it.`, tone: 'good' };
    }
    const base = shanten(toCounts(p.hand), p.melds.length);
    const value = isDragon(t) || (isWind(t) && (t - 27 === p.seatWind || t - 27 === state.roundWind));
    if (opts.pong) {
      const after = shantenAfterCall(p.hand, p.melds.length, [t, t]);
      if (value) {
        return { action: 'pong', text: `Pong ${name}. A pong of this tile is worth 1 faan on its own, and it moves you to ${awayText(after)}.`, tone: 'tip' };
      }
      if (after < base) {
        return { action: 'pong', text: `Pong ${name}. It moves you from ${awayText(base)} to ${awayText(after)}.`, tone: 'tip' };
      }
    }
    if (opts.chows.length) {
      let bestChow = null, bestS = 9;
      for (const ch of opts.chows) {
        const s = shantenAfterCall(p.hand, p.melds.length, ch);
        if (s < bestS) { bestS = s; bestChow = ch; }
      }
      if (bestS < base) {
        const set = sortTiles(bestChow.concat([t])).map((k) => tileName(k).zh).join('');
        return { action: 'chow', chow: bestChow, text: `Chow ${name} to make ${set}. It moves you from ${awayText(base)} to ${awayText(bestS)}.`, tone: 'tip' };
      }
    }
    const concealed = p.melds.every((m) => m.concealed);
    return {
      action: 'pass',
      text: `Pass on ${name}. Calling wouldn't bring you closer to winning` +
        (concealed ? ', and keeping your hand closed is worth 1 faan.' : '.'),
      tone: 'tip',
    };
  }

  // ---------- Bots ----------
  function botTurn(state, seat) {
    const o = selfOptions(state, seat);
    if (o.win && o.win.allowed) return { type: 'win' };
    const conc = o.kongs.find((k) => k.kind === 'concealed');
    if (conc) {
      const p = state.players[seat];
      const c = toCounts(p.hand);
      const before = shanten(c, p.melds.length);
      c[conc.tile] -= 4;
      // keep kong only if it doesn't hurt the hand (after replacement draw, shanten counts one less tile)
      if (shanten(c, p.melds.length + 1) <= before) return { type: 'kong', tile: conc.tile };
    }
    const ranked = rankDiscards(state, seat);
    // Easy bots sometimes make a so-so discard so beginners get time to build a hand.
    if (state.rules.botSkill === 'easy' && state.rand() < 0.5) {
      const pool = ranked.slice(0, Math.min(5, ranked.length));
      return { type: 'discard', tile: pool[Math.floor(state.rand() * pool.length)].tile };
    }
    return { type: 'discard', tile: ranked[0].tile };
  }
  function botClaim(state, seat) {
    const opts = claimOptions(state, seat);
    if (!hasAnyClaim(opts)) return { type: 'pass' };
    const a = adviseClaim(state, seat, opts);
    if (a.action === 'win') return { type: 'win' };
    if (state.rules.botSkill === 'easy' && state.rand() < 0.6) return { type: 'pass' };
    if (a.action === 'pong') return { type: 'pong' };
    if (a.action === 'chow') return { type: 'chow', chow: a.chow };
    return { type: 'pass' };
  }

  // Play one full hand with four bots. Used by tests and simulations.
  function playBotGame(opts = {}) {
    const state = newGame(opts);
    let guard = 0;
    while (state.phase !== 'end' && guard++ < 1000) {
      if (state.phase === 'discard') {
        const seat = state.turn;
        const a = botTurn(state, seat);
        if (a.type === 'win') declareSelfWin(state, seat);
        else if (a.type === 'kong') declareKong(state, seat, a.tile);
        else discard(state, seat, a.tile);
      } else if (state.phase === 'claim') {
        const claims = [0, 1, 2, 3].map((s) => botClaim(state, s));
        resolveClaims(state, claims);
      }
    }
    return state;
  }

  const MJ = {
    // tiles
    isSuited, isHonor, isFlower, isWind, isDragon, isTerminal, suitOf, rankOf, tileName, label, sortTiles,
    WIND_ZH, WIND_EN,
    // rules
    RULE_PRESETS, DEFAULT_FAAN, HAND, makeRules,
    // core
    toCounts, shanten, decompositions, scoreHand,
    newGame, drawTile, discard, selfOptions, claimOptions, hasAnyClaim, resolveClaims, declareKong, declareSelfWin,
    // analysis
    unseenFor, usefulTiles, waits, rankDiscards, suggestDiscard, adviseClaim, awayText,
    // bots
    botTurn, botClaim, playBotGame,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = MJ;
  else root.MJ = MJ;
})(typeof window !== 'undefined' ? window : globalThis);
