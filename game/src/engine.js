// WARUNG KARTU engine: decks, turns, keping, combat, combos, Bon/Traktir
// spells, six AI play styles and win/loss detection. Pure logic, no DOM —
// the self-test drives this directly.
import { CARDS, OPPONENTS, CAMPAIGN, isSpell } from './data.js';

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
export const shuffle = (arr, rng) => {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = (rng() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
// A full 72-card deck; an opponent's deck is weighted toward their favourite
// category by duplicating its cheap cards in place of random others.
export function buildDeck(rng, favCat = null) {
  let deck = CARDS.map((c, i) => i);
  if (favCat) {
    const fav = CARDS.map((c, i) => (c.cat === favCat ? i : -1)).filter((i) => i >= 0);
    const others = deck.filter((i) => CARDS[i].cat !== favCat);
    deck = fav.concat(fav.slice(0, 6), shuffle(others, rng).slice(0, 72 - fav.length - 6));
  }
  return shuffle(deck, rng);
}
let uid = 1;
export function newMatch({ mode = 'campaign', round = 1, seed = 1, playerLife = 30 } = {}) {
  const rng = makeRng(seed * 7919 + round * 104729);
  let oppIdx, tier = 1, oppLife;
  if (mode === 'campaign') { const c = CAMPAIGN[Math.min(11, round - 1)]; oppIdx = c.opp; tier = c.tier; }
  else if (mode === 'endless') { oppIdx = (round - 1) % 6; tier = 1 + ((round - 1) / 6 | 0); }
  else { oppIdx = (rng() * 6) | 0; }
  const opp = OPPONENTS[oppIdx];
  oppLife = opp.life + (tier - 1) * 8 + (mode === 'endless' ? Math.max(0, round - 6) * 2 : 0);
  const side = (life, fav) => ({
    life, maxLife: life, armor: 0, keping: 3, maxKeping: 3,
    deck: buildDeck(rng, fav), hand: [], board: [], fatigue: 0,
  });
  const m = {
    mode, round, tier, oppIdx, opp, rng, turn: 1, phase: 'player', over: null,
    player: side(playerLife, null), enemy: side(oppLife, opp.fav),
    log: [], playedThisTurn: [], stats: { drawn: 0, healed: 0, dmgTurn: 0, maxDmgTurn: 0, played: 0 },
    comboDone: false, pairDone: false, events: [],
  };
  m.player.maxLife = Math.max(30, playerLife);
  for (let i = 0; i < 5; i++) { drawCard(m, m.player); drawCard(m, m.enemy); }
  m.log.push(`${opp.name} (${opp.role}) duduk di bangku warung. Nyawa ${oppLife}.`);
  return m;
}
export function drawCard(m, who, n = 1) {
  for (let i = 0; i < n; i++) {
    if (who.deck.length === 0) { who.fatigue++; hurt(m, who, who.fatigue); m.log.push(`Dek habis! Lelah ${who.fatigue}.`); continue; }
    if (who.hand.length >= 8) { who.deck.pop(); continue; }
    who.hand.push(who.deck.pop());
    if (who === m.player) m.stats.drawn++;
  }
}
export function hurt(m, who, amount) {
  const blocked = Math.min(who.armor, amount);
  who.armor -= blocked; who.life -= amount - blocked;
  if (who === m.enemy) m.stats.dmgTurn += amount;
  checkOver(m);
}
export function heal(m, who, amount) {
  const before = who.life;
  who.life = Math.min(who.maxLife, who.life + amount);
  if (who === m.player) m.stats.healed += who.life - before;
}
export function checkOver(m) {
  if (m.over) return m.over;
  if (m.enemy.life <= 0) m.over = 'win';
  else if (m.player.life <= 0) m.over = 'loss';
  if (m.over) m.phase = 'over';
  return m.over;
}
const other = (m, who) => (who === m.player ? m.enemy : m.player);

export function canPlay(m, who, handIdx) {
  const card = CARDS[who.hand[handIdx]];
  if (!card || m.over) return false;
  if (card.cost > who.keping) return false;
  if (!isSpell(card) && who.board.length >= 4) return false;
  return true;
}
// Play a card from hand. Returns {ok, card, combo, pair} for UI/sound/feats.
export function playCard(m, who, handIdx) {
  if (!canPlay(m, who, handIdx)) return { ok: false };
  const cardIdx = who.hand.splice(handIdx, 1)[0];
  const card = CARDS[cardIdx];
  who.keping -= card.cost;
  const foe = other(m, who);
  let dish = null;
  if (!isSpell(card)) {
    dish = { uid: uid++, card: cardIdx, pow: card.pow, hp: card.hp, maxHp: card.hp, ready: card.fx === 'cepat', justPlayed: true };
    who.board.push(dish);
  }
  applyFx(m, who, foe, card, dish);
  const res = { ok: true, card, dish, combo: false, pair: false };
  if (who === m.player) {
    m.stats.played++;
    m.playedThisTurn.push(card);
    const sameCat = m.playedThisTurn.filter((c) => c.cat === card.cat).length;
    if (sameCat === 2 && dish) { dish.pow += 1; dish.hp += 1; dish.maxHp += 1; res.pair = true; m.pairDone = true; m.log.push(`Pasangan serasi ${card.cat}: +1/+1!`); }
    if (m.playedThisTurn.length === 3) {
      res.combo = true; m.comboDone = true;
      hurt(m, foe, 2); drawCard(m, who, 1);
      m.log.push('KOMBO WARUNG! 2 luka ke lawan, ambil 1 kartu.');
    }
  }
  m.log.push(`${who === m.player ? 'Kamu' : m.opp.name} memainkan ${card.name}.`);
  checkOver(m);
  return res;
}
function applyFx(m, who, foe, card, dish) {
  switch (card.fx) {
    case 'draw': drawCard(m, who, 1); if (card.cat === 'SPE') who.keping = Math.min(10, who.keping + 1); break;
    case 'heal': heal(m, who, 3); break;
    case 'dmg': hurt(m, foe, 2); break;
    case 'armor': who.armor += 3; break;
    case 'buff': for (const d of who.board) if (d !== dish) { d.pow += 1; d.hp += 1; d.maxHp += 1; } break;
    case 'pedas': for (const d of foe.board.slice()) damageDish(m, foe, d, 1); break;
    case 'bon': drawCard(m, who, 2); if (card.name.includes('Emas')) for (const d of who.board) { d.pow += 1; d.hp += 1; d.maxHp += 1; } break;
    case 'bon2': drawCard(m, who, 2); who.keping = Math.min(10, who.keping + 2); break;
    case 'traktir': heal(m, who, 4); drawCard(m, who, 1); drawCard(m, foe, 1); break;
    case 'traktir2': heal(m, who, 6); heal(m, foe, 2); break;
  }
}
export function damageDish(m, owner, dish, amount) {
  dish.hp -= amount;
  if (dish.hp <= 0) owner.board = owner.board.filter((d) => d !== dish);
}
// Attack with a ready dish: target is an enemy dish or null for the face.
export function attack(m, who, dish, target) {
  if (m.over || !dish.ready || dish.pow <= 0) return { ok: false };
  const foe = other(m, who);
  dish.ready = false;
  if (target) {
    const back = target.pow;
    damageDish(m, foe, target, dish.pow);
    damageDish(m, who, dish, back);
    m.log.push(`${CARDS[dish.card].name} menyerang ${CARDS[target.card].name}.`);
  } else {
    hurt(m, foe, dish.pow);
    m.log.push(`${CARDS[dish.card].name} menghantam ${who === m.player ? m.opp.name : 'kamu'} sebesar ${dish.pow}!`);
  }
  checkOver(m);
  return { ok: true };
}
export function startTurn(m, who) {
  who.maxKeping = Math.min(8, who.maxKeping + 1);
  who.keping = who.maxKeping;
  for (const d of who.board) { d.ready = true; d.justPlayed = false; }
  drawCard(m, who, 1);
}
export function endPlayerTurn(m) {
  if (m.over) return;
  m.stats.maxDmgTurn = Math.max(m.stats.maxDmgTurn, m.stats.dmgTurn);
  m.stats.dmgTurn = 0; m.playedThisTurn = [];
  m.phase = 'enemy';
  startTurn(m, m.enemy);
  aiTurn(m);
  if (m.over) return;
  m.turn++;
  m.phase = 'player';
  startTurn(m, m.player);
  m.log.push(`— Giliran ${m.turn}: keping ${m.player.keping}.`);
}

// ---- AI: six styles. Each returns a list of action descriptors the UI can
// animate, but applies them immediately so logic stays testable. ----
export function aiTurn(m) {
  const ai = m.enemy, style = m.opp.style, tier = m.tier;
  const actions = [];
  // Play cards: hemat holds big cards until it can afford two at once;
  // agresif plays cheapest first for tempo; others play highest value first.
  let guard = 0;
  while (!m.over && guard++ < 10) {
    const playable = ai.hand.map((ci, i) => ({ ci, i, c: CARDS[ci] })).filter((x) => canPlay(m, ai, x.i));
    if (!playable.length) break;
    if (style === 'hemat' && m.turn < 3 && playable.every((x) => x.c.cost >= 4)) break;
    playable.sort((a, b) => {
      const score = (x) => {
        let s = x.c.pow + x.c.hp + x.c.cost;
        if (style === 'agresif') s = x.c.pow * 2 - x.c.cost + (x.c.fx === 'cepat' ? 4 : 0);
        if (style === 'bertahan') s = x.c.hp * 2 + (x.c.fx === 'heal' || x.c.fx === 'armor' ? 6 : 0);
        if (style === 'licik') s += (x.c.fx === 'pedas' || x.c.fx === 'dmg' ? 6 : 0);
        if (style === 'bos') s += x.c.cost;
        if (isSpell(x.c)) s = ai.hand.length <= 3 || x.c.fx.startsWith('traktir') && ai.life < ai.maxLife - 5 ? 9 : 2;
        return s;
      };
      return score(b) - score(a);
    });
    const pick = playable[0];
    const r = playCard(m, ai, pick.i);
    if (!r.ok) break;
    actions.push({ type: 'play', card: r.card });
  }
  // Attack with every ready dish.
  for (const dish of ai.board.slice()) {
    if (m.over) break;
    if (!dish.ready || !ai.board.includes(dish)) continue;
    const targets = m.player.board;
    let target = null;
    const lethal = targets.filter((d) => d.hp <= dish.pow).sort((a, b) => b.pow - a.pow)[0];
    if (style === 'agresif') target = m.player.life <= dish.pow + 4 ? null : (lethal && lethal.pow >= 5 ? lethal : null);
    else if (style === 'bertahan') target = lethal || targets.slice().sort((a, b) => b.pow - a.pow)[0] || null;
    else if (style === 'licik') target = lethal || null;
    else if (style === 'bos' || tier >= 2) target = (lethal && lethal.pow >= 4) || m.player.life > 12 ? (lethal || null) : null;
    else target = lethal && m.rng() < 0.7 ? lethal : null;
    if (target && !targets.includes(target)) target = null;
    attack(m, ai, dish, target);
    actions.push({ type: 'attack', face: !target });
  }
  return actions;
}
export function scoreFor(m, won) {
  if (!won) return m.round * 10 + m.turn * 2;
  return 100 + m.round * 40 + Math.max(0, m.player.life) * 5 + Math.max(0, 20 - m.turn) * 10 + (m.comboDone ? 50 : 0);
}
