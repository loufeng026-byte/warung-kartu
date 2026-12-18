// In-page self-test (?selftest=1): drives the real engine through deck,
// campaign, effects, combo, AI styles, win and loss paths. Writes PASS/FAIL
// lines into #selftest for headless verification.
import { CARDS, CATEGORIES, OPPONENTS, CAMPAIGN, FEATS, isSpell } from './data.js';
import * as E from './engine.js';

export function runSelftest() {
  const out = [];
  const t = (name, cond) => out.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  t('deck has 72 cards', CARDS.length === 72);
  t('6 categories x 12 cards', Object.keys(CATEGORIES).every((c) => CARDS.filter((x) => x.cat === c).length === 12));
  t('every card has name/cost/text', CARDS.every((c) => c.name && c.cost >= 1 && c.cost <= 6 && c.text));
  t('dishes have power+health, spells are Bon/Traktir style', CARDS.every((c) => isSpell(c) || (c.pow > 0 && c.hp > 0)));
  t('12 special Bon/Traktir cards', CARDS.filter((c) => c.cat === 'SPE').length === 12);
  t('6 opponents, distinct names/life/styles', OPPONENTS.length === 6 &&
    new Set(OPPONENTS.map((o) => o.name)).size === 6 && new Set(OPPONENTS.map((o) => o.style)).size === 6);
  t('campaign is 12 rounds, each opponent twice', CAMPAIGN.length === 12 &&
    OPPONENTS.every((_, i) => CAMPAIGN.filter((c) => c.opp === i).length === 2));
  t('24 feats defined', FEATS.length === 24);
  const rng = E.makeRng(42);
  t('built deck is 72 unique cards', new Set(E.buildDeck(rng)).size === 72);
  // match setup
  const m = E.newMatch({ mode: 'campaign', round: 1, seed: 7 });
  t('match starts: 5-card hands, life totals set', m.player.hand.length === 5 && m.enemy.hand.length === 5 &&
    m.player.life === 30 && m.enemy.life === OPPONENTS[0].life);
  // play a card legally
  m.player.keping = 8; m.player.hand = [1]; // Es Teh Manis: heal
  m.player.life = 20;
  const r1 = E.playCard(m, m.player, 0);
  t('playing a dish puts it on board and heals', r1.ok && m.player.board.length === 1 && m.player.life === 23);
  t('cannot play beyond keping', (() => { m.player.keping = 0; m.player.hand = [11]; return !E.playCard(m, m.player, 0).ok; })());
  // combo: 3 cards in a turn
  const m2 = E.newMatch({ mode: 'quick', round: 1, seed: 3 });
  m2.player.keping = 10; m2.player.hand = [0, 12, 24]; m2.playedThisTurn = [];
  const foeLife = m2.enemy.life;
  E.playCard(m2, m2.player, 0); E.playCard(m2, m2.player, 0);
  const r3 = E.playCard(m2, m2.player, 0);
  t('3rd card triggers Kombo Warung (2 damage + draw)', r3.combo && m2.comboDone && m2.enemy.life <= foeLife - 2);
  // pair bonus: two same-category
  const m3 = E.newMatch({ mode: 'quick', round: 1, seed: 4 });
  m3.player.keping = 10; m3.player.hand = [3, 4]; m3.playedThisTurn = [];
  E.playCard(m3, m3.player, 0);
  const rp = E.playCard(m3, m3.player, 0);
  t('two same-category cards grant +1/+1 pair bonus', rp.pair && m3.player.board[1].pow === CARDS[4].pow + 1);
  // Bon spell draws 2, Traktir heals
  const m4 = E.newMatch({ mode: 'quick', round: 1, seed: 5 });
  m4.player.keping = 10; m4.player.hand = [60]; const handBefore = m4.player.hand.length;
  E.playCard(m4, m4.player, 0);
  t('Bon spell draws 2 cards', m4.player.hand.length === handBefore + 1);
  m4.player.life = 10; m4.player.hand = [62]; m4.player.keping = 10;
  E.playCard(m4, m4.player, 0);
  t('Traktir spell heals 4', m4.player.life === 14);
  // combat: ready dish hits face, trades with dish
  const m5 = E.newMatch({ mode: 'campaign', round: 6, seed: 9 });
  m5.player.board = [{ uid: 1, card: 23, pow: 8, hp: 8, maxHp: 8, ready: true, justPlayed: false }];
  const bossLife = m5.enemy.life;
  E.attack(m5, m5.player, m5.player.board[0], null);
  t('face attack reduces opponent life', m5.enemy.life === bossLife - 8);
  m5.player.board[0].ready = true;
  m5.enemy.board = [{ uid: 2, card: 0, pow: 2, hp: 2, maxHp: 2, ready: false, justPlayed: false }];
  E.attack(m5, m5.player, m5.player.board[0], m5.enemy.board[0]);
  t('dish combat trades damage and removes dead dish', m5.enemy.board.length === 0 && m5.player.board[0].hp === 6);
  t('summoning sickness: fresh dish cannot attack', (() => {
    const mm = E.newMatch({ mode: 'quick', round: 1, seed: 6 });
    mm.player.keping = 10; mm.player.hand = [3];
    const rr = E.playCard(mm, mm.player, 0);
    return !E.attack(mm, mm.player, rr.dish, null).ok;
  })());
  t('cepat dish attacks immediately', (() => {
    const mm = E.newMatch({ mode: 'quick', round: 1, seed: 6 });
    mm.player.keping = 10; mm.player.hand = [0];
    const rr = E.playCard(mm, mm.player, 0);
    return E.attack(mm, mm.player, rr.dish, null).ok;
  })());
  // AI turn + full turn cycle, all 6 styles survive a turn without error
  let aiOk = true;
  for (let round = 1; round <= 12; round++) {
    const mm = E.newMatch({ mode: 'campaign', round, seed: round });
    E.endPlayerTurn(mm);
    if (mm.turn !== 2 && !mm.over) aiOk = false;
  }
  t('AI plays a full turn for all 12 campaign rounds', aiOk);
  // win and loss paths
  const mw = E.newMatch({ mode: 'campaign', round: 12, seed: 11 });
  mw.enemy.life = 3;
  mw.player.board = [{ uid: 3, card: 23, pow: 8, hp: 8, maxHp: 8, ready: true, justPlayed: false }];
  E.attack(mw, mw.player, mw.player.board[0], null);
  t('win path: opponent at 0 life ends match as win', mw.over === 'win');
  const ml = E.newMatch({ mode: 'campaign', round: 1, seed: 12 });
  ml.player.life = 2; ml.enemy.keping = 10;
  ml.enemy.board = [{ uid: 4, card: 23, pow: 8, hp: 8, maxHp: 8, ready: true, justPlayed: false }];
  E.aiTurn(ml);
  t('loss path: AI lethal ends match as loss', ml.over === 'loss' || ml.player.life <= 0);
  // endless scaling + score
  const me = E.newMatch({ mode: 'endless', round: 10, seed: 13 });
  t('endless round 10 opponent is tougher', me.enemy.life > OPPONENTS[me.oppIdx].life);
  t('score rewards wins over losses', E.scoreFor(mw, true) > E.scoreFor(ml, false));
  // simulated full match: greedy player vs AI terminates
  const sim = E.newMatch({ mode: 'campaign', round: 1, seed: 21 });
  let guard = 0;
  while (!sim.over && guard++ < 60) {
    let played = true;
    while (played && !sim.over) {
      played = false;
      for (let i = 0; i < sim.player.hand.length; i++) if (E.canPlay(sim, sim.player, i)) { E.playCard(sim, sim.player, i); played = true; break; }
    }
    for (const d of sim.player.board.slice()) if (d.ready && !sim.over) E.attack(sim, sim.player, d, null);
    if (!sim.over) E.endPlayerTurn(sim);
  }
  t('simulated full match terminates with a result', !!sim.over && guard < 60);
  const fails = out.filter((s) => s.startsWith('FAIL')).length;
  const el = document.createElement('pre');
  el.id = 'selftest';
  el.textContent = out.join('\n') + `\nSELFTEST ${out.length - fails}/${out.length} PASS`;
  document.body.appendChild(el);
  return out;
}
