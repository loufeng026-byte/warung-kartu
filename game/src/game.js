// WARUNG KARTU — game shell: title, campaign map, match table, win/loss
// screens, feats, pause/howto, keyboard+mouse+touch, particles and toasts.
// Title: WARUNG KARTU — 72 Kartu, 12 Ronde, 6 Lawan, 3 Mode, 24 Feats.
import { CARDS, CATEGORIES, OPPONENTS, CAMPAIGN, FEATS, HOWTO, isSpell } from './data.js';
import * as E from './engine.js';
import { W, H, PAL, rr, text, wrap, background, drawCard, drawDish, portrait, button, lifeBadge, kepingRow, dishIcon } from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const SEED = parseInt(params.get('seed') || '1', 10) || 1;
let canvas, g, hits = [], mouse = { x: 0, y: 0 };
const S = {
  screen: 'title', overlay: null, match: null, mode: 'campaign', round: 1,
  playerLife: 30, score: 0, wins: 0, selectedDish: null, hoverHand: -1,
  floaters: [], particles: [], toast: null, banner: null, mood: 'normal', moodUntil: 0,
  feats: new Set(), campaignBest: 0, endlessBest: 0, startedAt: 0,
};
try {
  const saved = JSON.parse(localStorage.getItem('warung-kartu') || '{}');
  S.feats = new Set(saved.feats || []); S.campaignBest = saved.campaignBest || 0;
  S.endlessBest = saved.endlessBest || 0; S.score = saved.score || 0; S.wins = saved.wins || 0;
} catch { /* private mode: play without saving */ }
function save() {
  try {
    localStorage.setItem('warung-kartu', JSON.stringify({
      feats: [...S.feats], campaignBest: S.campaignBest, endlessBest: S.endlessBest,
      score: S.score, wins: S.wins,
    }));
  } catch { /* ignore */ }
}
export function unlockFeat(id) {
  if (S.feats.has(id)) return;
  S.feats.add(id);
  const f = FEATS.find((x) => x[0] === id);
  S.toast = { text: `★ Feat terbuka: ${f ? f[1] : id}`, until: performance.now() + 3400 };
  sfx.feat(); save();
}
function floater(txt, x, y, color = '#b33a2b', size = 30) {
  S.floaters.push({ txt, x, y, color, size, born: performance.now() });
}
function burst(x, y, color = '#e6a817', n = 16) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 1 + Math.random() * 3.4;
    S.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.4, life: 1, color, r: 3 + Math.random() * 4 });
  }
}
export function startMatch(mode, round, playerLife = 30) {
  S.mode = mode; S.round = round; S.playerLife = playerLife;
  S.match = E.newMatch({ mode, round, seed: SEED + (S.wins * 131), playerLife });
  S.screen = 'match'; S.overlay = null; S.selectedDish = null; S.mood = 'normal';
  S.banner = { text: mode === 'campaign' ? `Ronde ${round} dari 12 — ${S.match.opp.name}` :
    mode === 'endless' ? `Tanpa Akhir — Ronde ${round}` : `Pertandingan Cepat — ${S.match.opp.name}`,
    until: performance.now() + 2200 };
  sfx.turn();
  return S.match;
}
function afterAction(res, card) {
  const m = S.match;
  if (res.combo) { unlockFeat('combo'); sfx.combo(); floater('KOMBO WARUNG!', 640, 330, '#b33a2b', 42); burst(640, 330); }
  if (res.pair) { unlockFeat('pair'); floater('Pasangan serasi +1/+1', 640, 300, '#4a7c3a', 24); }
  if (card) {
    if (card.fx.startsWith('bon')) unlockFeat('bon');
    if (card.fx.startsWith('traktir')) unlockFeat('traktir');
    if (card.pow >= 7) unlockFeat('big');
    if (card.fx === 'pedas') unlockFeat('spicy');
    if (isSpell(card)) sfx.spell(); else sfx.play();
  }
  if (m.player.board.length >= 4) unlockFeat('full_board');
  if (m.player.armor >= 6) unlockFeat('armor');
  if (m.stats.healed >= 10) unlockFeat('heal');
  if (m.stats.drawn >= 10) unlockFeat('draw10');
  if (m.playedThisTurn.length >= 5) unlockFeat('combo5');
  checkEnd();
}
export function playHand(i) {
  const m = S.match;
  if (!m || m.phase !== 'player' || m.over || S.overlay) return false;
  const card = CARDS[m.player.hand[i]];
  const res = E.playCard(m, m.player, i);
  if (!res.ok) { sfx.error(); floater(card && card.cost > m.player.keping ? 'Keping kurang!' : 'Meja penuh!', 640, 470, '#b33a2b', 26); return false; }
  burst(640, 420, CATEGORIES[card.cat].band, 12);
  afterAction(res, card);
  return true;
}
export function attackWith(dish, target) {
  const m = S.match;
  if (!m || m.over) return false;
  const foeLife = m.enemy.life;
  const res = E.attack(m, m.player, dish, target);
  if (!res.ok) { sfx.error(); return false; }
  sfx.attack();
  if (!target) { floater(`-${dish.pow}`, 250, 120, '#b33a2b', 36); S.mood = 'hurt'; S.moodUntil = performance.now() + 900; burst(250, 150, '#ff7a6b', 14); }
  else burst(640, 250, '#e07b39', 14);
  if (m.enemy.life < foeLife) m.stats.dmgTurn += 0; // engine already counted
  if (m.stats.dmgTurn >= 10) unlockFeat('dmg10');
  S.selectedDish = null;
  checkEnd();
  return true;
}
export function endTurn() {
  const m = S.match;
  if (!m || m.phase !== 'player' || m.over || S.overlay) return false;
  S.selectedDish = null;
  const before = m.player.life;
  E.endPlayerTurn(m);
  sfx.turn();
  if (m.player.life < before) { floater(`-${before - m.player.life}`, 250, 520, '#b33a2b', 34); sfx.hurt(); }
  S.banner = { text: m.over ? '' : `Giliran ${m.turn} — keping ${m.player.keping}`, until: performance.now() + 1300 };
  checkEnd();
  return true;
}
function checkEnd() {
  const m = S.match;
  if (!m || !m.over || S.screen === 'end') return;
  const won = m.over === 'win';
  S.screen = 'end'; S.mood = won ? 'sad' : 'happy'; S.banner = null;
  const gained = E.scoreFor(m, won);
  S.score += gained; S.lastGain = gained;
  if (S.score >= 1000) unlockFeat('score1000');
  if (won) {
    S.wins++; sfx.win(); burst(640, 300, '#e6a817', 40); burst(400, 360, '#4a7c3a', 26); burst(880, 360, '#b33a2b', 26);
    unlockFeat('first_win');
    if (S.wins >= 3) unlockFeat('win3');
    if (S.wins >= 6) unlockFeat('win6');
    if (m.player.life >= m.player.maxLife) unlockFeat('flawless');
    if (m.player.life <= 5) unlockFeat('comeback');
    if (m.turn <= 6) unlockFeat('fast');
    if (S.mode === 'quick') unlockFeat('quick');
    if (S.mode === 'campaign') {
      S.campaignBest = Math.max(S.campaignBest, S.round);
      if (S.round >= 7) unlockFeat('rematch');
      if (S.round >= 12) unlockFeat('champion');
    }
    if (S.mode === 'endless') {
      S.endlessBest = Math.max(S.endlessBest, S.round);
      if (S.round >= 5) unlockFeat('endless5');
      if (S.round >= 10) unlockFeat('endless10');
    }
  } else sfx.lose();
  save();
}
function nextAfterWin() {
  const m = S.match;
  if (S.mode === 'campaign') {
    if (S.round >= 12) { S.screen = 'title'; return; }
    const healed = Math.min(34, Math.max(24, m.player.life) + 8);
    startMatch('campaign', S.round + 1, healed);
  } else if (S.mode === 'endless') {
    startMatch('endless', S.round + 1, Math.min(34, Math.max(20, m.player.life) + 6));
  } else startMatch('quick', 1, 30);
}
// ---------- drawing ----------
function hit(x, y, w, h, fn) { hits.push({ x, y, w, h, fn }); }
const hovered = (x, y, w, h) => mouse.x >= x && mouse.x <= x + w && mouse.y >= y && mouse.y <= y + h;
function drawTitle(t) {
  background(g, t);
  // fanned hero cards
  const hero = [11, 23, 35, 47, 59, 71];
  hero.forEach((ci, i) => {
    g.save(); g.translate(640 + (i - 2.5) * 128, 268 + Math.abs(i - 2.5) * 12);
    g.rotate((i - 2.5) * 0.09); drawCard(g, ci, -72, -100, 144, 200, {}); g.restore();
  });
  g.fillStyle = 'rgba(59,35,20,.88)'; rr(g, 290, 76, 700, 118, 18); g.fill();
  g.strokeStyle = PAL.gold; g.lineWidth = 4; rr(g, 290, 76, 700, 118, 18); g.stroke();
  text(g, 'WARUNG KARTU', 640, 122, 64, '#ffe9b0', 'center');
  text(g, '72 Kartu  •  12 Ronde  •  6 Lawan Warung  •  3 Mode  •  24 Feats', 640, 168, 21, '#fff3d6', 'center');
  const bx = 470, bw = 340;
  const btns = [
    ['▶  Kampanye 12 Ronde', '#b33a2b', () => startMatch('campaign', 1, 30)],
    ['∞  Mode Tanpa Akhir', '#2a7f6f', () => startMatch('endless', 1, 30)],
    ['⚡  Pertandingan Cepat', '#c1552b', () => startMatch('quick', 1, 30)],
    ['★  Feats & Cara Main', '#7a4a21', () => { S.overlay = 'feats'; }],
  ];
  btns.forEach(([label, color, fn], i) => {
    const y = 448 + i * 58;
    button(g, bx, y, bw, 48, label, { color, hover: hovered(bx, y, bw, 48), size: 22 });
    hit(bx, y, bw, 48, () => { sfx.click(); fn(); });
  });
  // opponent lineup left, stats right
  text(g, 'Enam pelanggan reguler:', 150, 448, 17, PAL.ink, 'center');
  OPPONENTS.forEach((o, i) => {
    const x = 62 + (i % 3) * 92, y = 492 + ((i / 3) | 0) * 96;
    portrait(g, o, x, y, 30); text(g, o.name.replace('Pak ', '').replace('Mbak ', ''), x, y + 46, 13, PAL.ink, 'center');
  });
  g.fillStyle = 'rgba(255,250,240,.92)'; rr(g, 856, 448, 340, 216, 14); g.fill();
  g.strokeStyle = PAL.ink; g.lineWidth = 3; rr(g, 856, 448, 340, 216, 14); g.stroke();
  text(g, 'Catatan warung', 1026, 476, 21, PAL.ink, 'center');
  const lines = [
    `Skor total: ${S.score}`, `Kemenangan: ${S.wins}`,
    `Kampanye terbaik: ronde ${S.campaignBest}/12`,
    `Tanpa Akhir terbaik: ronde ${S.endlessBest}`,
    `Feats terbuka: ${S.feats.size}/24`,
    'Klik / sentuh / tombol 1-7 + Spasi',
  ];
  lines.forEach((s, i) => text(g, s, 884, 510 + i * 26, 17, '#5b4632', 'left', false));
}
function boardRow(who, y, isPlayer) {
  const m = S.match, w = 112, h = 108, gap = 16;
  const total = 4 * w + 3 * gap, x0 = 640 - total / 2;
  g.fillStyle = 'rgba(74,124,58,.35)'; rr(g, x0 - 14, y - 8, total + 28, h + 16, 16); g.fill();
  g.strokeStyle = 'rgba(47,90,36,.6)'; g.lineWidth = 2; rr(g, x0 - 14, y - 8, total + 28, h + 16, 16); g.stroke();
  for (let i = 0; i < 4; i++) {
    const x = x0 + i * (w + gap), dish = who.board[i];
    if (!dish) {
      g.strokeStyle = 'rgba(59,35,20,.35)'; g.setLineDash([6, 6]); g.lineWidth = 2;
      rr(g, x, y, w, h, 10); g.stroke(); g.setLineDash([]);
      dishIcon(g, 'MAK', x + w / 2, y + h / 2, 0.8);
      continue;
    }
    const ready = isPlayer && dish.ready && m.phase === 'player' && !m.over;
    drawDish(g, dish, x, y, w, h, {
      ready, selected: S.selectedDish === dish,
      targetable: !isPlayer && !!S.selectedDish,
    });
    if (isPlayer) hit(x, y, w, h, () => {
      if (dish.ready && !m.over) { S.selectedDish = S.selectedDish === dish ? null : dish; sfx.click(); }
      else { sfx.error(); floater('Belum siap menyerang', x + w / 2, y - 14, '#8a6d4d', 18); }
    });
    else hit(x, y, w, h, () => { if (S.selectedDish) attackWith(S.selectedDish, dish); });
  }
}
function drawMatch(t) {
  const m = S.match;
  background(g, t);
  // header strip: mode/round/score
  g.fillStyle = 'rgba(59,35,20,.88)'; rr(g, 356, 66, 568, 34, 10); g.fill();
  const head = S.mode === 'campaign' ? `KAMPANYE — Ronde ${S.round}/12` :
    S.mode === 'endless' ? `TANPA AKHIR — Ronde ${S.round}` : 'PERTANDINGAN CEPAT';
  text(g, `${head}   •   Giliran ${m.turn}   •   Skor ${S.score}`, 640, 84, 18, '#ffe9b0', 'center');
  // campaign progress dots
  if (S.mode === 'campaign') for (let i = 0; i < 12; i++) {
    g.fillStyle = i < S.round - 1 ? '#7ee787' : i === S.round - 1 ? PAL.gold : 'rgba(255,243,214,.4)';
    g.beginPath(); g.arc(476 + i * 30, 112, 9, 0, 7); g.fill();
    text(g, String(i + 1), 476 + i * 30, 113, 11, PAL.ink, 'center');
  }
  // opponent portrait + dialogue + life (clickable face target)
  const mood = performance.now() < S.moodUntil ? S.mood : 'normal';
  portrait(g, m.opp, 272, 158, 54, mood);
  if (S.selectedDish) { g.strokeStyle = '#ff6b5e'; g.lineWidth = 5; g.beginPath(); g.arc(272, 158, 66, 0, 7); g.stroke(); }
  hit(206, 92, 132, 132, () => { if (S.selectedDish) attackWith(S.selectedDish, null); });
  text(g, `${m.opp.name} — ${m.opp.role}`, 272, 238, 18, PAL.ink, 'center');
  lifeBadge(g, 272, 272, m.enemy.life, m.enemy.maxLife, m.enemy.armor);
  g.fillStyle = 'rgba(255,250,240,.95)'; rr(g, 36, 300, 330, 62, 12); g.fill();
  g.strokeStyle = PAL.ink; g.lineWidth = 2.5; rr(g, 36, 300, 330, 62, 12); g.stroke();
  const quote = S.round > 6 && S.mode === 'campaign' ? m.opp.rematch : m.opp.quote;
  wrap(g, `“${quote}”`, 201, 322, 306, 15, '#5b4632', 19);
  // opponent hand (face-up mini cards: the table shows both hands)
  text(g, `Tangan ${m.opp.name} (${m.enemy.hand.length}) • Dek ${m.enemy.deck.length}`, 640, 128, 15, PAL.ink, 'center');
  const ew = 92, eh = 112;
  m.enemy.hand.forEach((ci, i) => {
    const x = 640 - (m.enemy.hand.length * (ew + 8) - 8) / 2 + i * (ew + 8);
    drawCard(g, ci, x, 140, ew, eh, {});
  });
  boardRow(m.enemy, 258, false);
  // middle log strip
  g.fillStyle = 'rgba(59,35,20,.82)'; rr(g, 386, 374, 508, 32, 9); g.fill();
  const last = m.log[m.log.length - 1] || '';
  text(g, last.length > 62 ? last.slice(0, 62) + '…' : last, 640, 391, 15.5, '#ffe9b0', 'center', false);
  boardRow(m.player, 414, true);
  // player portrait/life/keping left
  portrait(g, { skin: '#c68642', shirt: '#2a7f6f', hat: 'bandana' }, 78, 466, 34);
  text(g, 'Kamu — Penjaga Warung', 232, 424, 17, PAL.ink, 'center');
  lifeBadge(g, 232, 462, m.player.life, m.player.maxLife, m.player.armor);
  text(g, 'Keping:', 60, 520, 16, PAL.ink, 'left');
  kepingRow(g, 140, 520, m.player.keping, m.player.maxKeping);
  text(g, `${m.player.keping}/${m.player.maxKeping}  •  Dek ${m.player.deck.length}`, 190, 550, 15, PAL.ink, 'center');
  const played = m.playedThisTurn.length;
  text(g, played ? `Kartu giliran ini: ${played}${played >= 2 ? ' — 1 lagi KOMBO!' : ''}` : 'Mainkan 3 kartu = Kombo Warung!',
    190, 578, 14.5, played >= 2 ? '#b33a2b' : '#5b4632', 'center');
  // end turn + utility buttons right
  const canEnd = m.phase === 'player' && !m.over;
  button(g, 1052, 414, 196, 56, 'Akhiri Giliran ⏎', { color: canEnd ? '#b33a2b' : '#8a7a66', hover: hovered(1052, 414, 196, 56), size: 21 });
  hit(1052, 414, 196, 56, endTurn);
  button(g, 1052, 480, 92, 42, '❚❚ Jeda', { color: '#7a4a21', size: 17, hover: hovered(1052, 480, 92, 42) });
  hit(1052, 480, 92, 42, () => { S.overlay = 'pause'; });
  button(g, 1156, 480, 92, 42, isMuted() ? '🔇 Bisu' : '🔊 Suara', { color: '#7a4a21', size: 17, hover: hovered(1156, 480, 92, 42) });
  hit(1156, 480, 92, 42, () => setMuted(!isMuted()));
  button(g, 1052, 532, 196, 42, '? Cara Main (H)', { color: '#2a7f6f', size: 17, hover: hovered(1052, 532, 196, 42) });
  hit(1052, 532, 196, 42, () => { S.overlay = 'howto'; });
  if (S.selectedDish) text(g, 'Pilih target: hidangan musuh atau wajah lawan!', 640, 530, 19, '#b33a2b', 'center');
  // player hand
  const hw = 126, hh = 176, n = m.player.hand.length;
  const spacing = Math.min(hw + 10, n > 1 ? 760 / n : hw + 10);
  const x0 = 640 - ((n - 1) * spacing + hw) / 2;
  m.player.hand.forEach((ci, i) => {
    const card = CARDS[ci];
    const afford = E.canPlay(m, m.player, i);
    const lift = S.hoverHand === i ? -26 : 0;
    const x = x0 + i * spacing, y = 712 - hh + lift;
    drawCard(g, ci, x, y, hw, hh, { dim: !afford, glow: afford && S.hoverHand === i });
    g.fillStyle = 'rgba(59,35,20,.9)'; g.beginPath(); g.arc(x + hw - 14, y + 14, 13, 0, 7); g.fill();
    text(g, String(i + 1), x + hw - 14, y + 15, 15, '#ffe9b0', 'center');
    hit(x, y, hw, hh, () => playHand(i));
    if (hovered(x, y, hw, hh)) S.hoverHand = i;
    void card;
  });
  if (n === 0) text(g, 'Tangan kosong — akhiri giliran untuk ambil kartu.', 640, 620, 19, PAL.ink, 'center');
}
function drawEnd(t) {
  drawMatch(t);
  const m = S.match, won = m.over === 'win';
  const champion = won && S.mode === 'campaign' && S.round >= 12;
  g.fillStyle = 'rgba(43,24,10,.62)'; g.fillRect(0, 0, W, H);
  g.fillStyle = PAL.paper; rr(g, 340, 120, 600, 470, 22); g.fill();
  g.strokeStyle = won ? PAL.gold : PAL.sambal; g.lineWidth = 6; rr(g, 340, 120, 600, 470, 22); g.stroke();
  portrait(g, m.opp, 640, 232, 58, won ? 'sad' : 'happy');
  text(g, champion ? '🏆 JUARA PASAR!' : won ? '🎉 MENANG!' : '💔 KALAH', 640, 330, 52, won ? '#4a7c3a' : '#b33a2b', 'center');
  wrap(g, `“${won ? m.opp.lose : m.opp.win}” — ${m.opp.name}`, 640, 372, 520, 18, '#5b4632', 23);
  const sub = champion ? 'Kamu mengalahkan keenam pelanggan reguler dua kali. Warung ini legenda pasar!'
    : won ? (S.mode === 'campaign' ? `Ronde ${S.round}/12 selesai. Nyawamu ${Math.max(0, m.player.life)}, pulih sebagian untuk ronde berikut.`
      : S.mode === 'endless' ? `Ronde ${S.round} Tanpa Akhir selesai. Lawan berikutnya lebih kuat!` : 'Pertandingan cepat dimenangkan!')
    : `Nyawamu habis di giliran ${m.turn}. ${m.opp.name} masih punya ${Math.max(0, m.enemy.life)} nyawa. Coba lagi, warung belum tutup!`;
  wrap(g, sub, 640, 416, 520, 17, PAL.ink, 22);
  text(g, `Skor +${S.lastGain || 0}   •   Total ${S.score}   •   Feats ${S.feats.size}/24`, 640, 462, 19, '#7a4a21', 'center');
  if (won && !champion) {
    button(g, 470, 492, 340, 54, S.mode === 'campaign' ? `Lanjut Ronde ${S.round + 1} ▶` : 'Lawan Berikutnya ▶',
      { color: '#b33a2b', hover: hovered(470, 492, 340, 54), size: 22 });
    hit(470, 492, 340, 54, () => { sfx.click(); nextAfterWin(); });
  } else if (!won) {
    button(g, 470, 492, 340, 54, '↻ Coba Lagi Ronde Ini', { color: '#b33a2b', hover: hovered(470, 492, 340, 54), size: 22 });
    hit(470, 492, 340, 54, () => { sfx.click(); startMatch(S.mode, S.round, 30); });
  }
  button(g, 510, 556, 260, 44, 'Kembali ke Judul', { color: '#7a4a21', hover: hovered(510, 556, 260, 44), size: 19 });
  hit(510, 556, 260, 44, () => { sfx.click(); S.screen = 'title'; S.match = null; });
}
function drawOverlay() {
  g.fillStyle = 'rgba(43,24,10,.66)'; g.fillRect(0, 0, W, H);
  g.fillStyle = PAL.paper; rr(g, 240, 70, 800, 580, 20); g.fill();
  g.strokeStyle = PAL.ink; g.lineWidth = 4; rr(g, 240, 70, 800, 580, 20); g.stroke();
  if (S.overlay === 'pause') {
    text(g, '❚❚ JEDA', 640, 150, 46, PAL.ink, 'center');
    text(g, 'Warung istirahat sebentar. Kopi dulu?', 640, 196, 19, '#5b4632', 'center');
    const btns = [['▶ Lanjut Main', () => { S.overlay = null; }], ['? Cara Main', () => { S.overlay = 'howto'; }],
      ['★ Feats', () => { S.overlay = 'feats'; }], ['🏠 Kembali ke Judul', () => { S.overlay = null; S.screen = 'title'; S.match = null; }]];
    btns.forEach(([label, fn], i) => {
      const y = 240 + i * 70;
      button(g, 470, y, 340, 54, label, { color: i === 0 ? '#b33a2b' : '#7a4a21', hover: hovered(470, y, 340, 54), size: 22 });
      hit(470, y, 340, 54, () => { sfx.click(); fn(); });
    });
  } else if (S.overlay === 'howto') {
    text(g, 'CARA MAIN', 640, 116, 40, PAL.ink, 'center');
    HOWTO.forEach((s, i) => wrap(g, `${i + 1}. ${s}`, 640, 168 + i * 58, 720, 17.5, '#43301e', 22));
    button(g, 510, 580, 260, 48, 'Tutup (Esc)', { color: '#b33a2b', hover: hovered(510, 580, 260, 48), size: 20 });
    hit(510, 580, 260, 48, () => { S.overlay = S.screen === 'match' ? 'pause' : null; });
  } else if (S.overlay === 'feats') {
    text(g, `★ FEATS  ${S.feats.size}/24`, 640, 112, 38, PAL.ink, 'center');
    FEATS.forEach((f, i) => {
      const col = i % 2, row = (i / 2) | 0, x = 280 + col * 390, y = 152 + row * 36;
      const got = S.feats.has(f[0]);
      text(g, got ? '★' : '☆', x, y, 20, got ? PAL.gold : '#b8a888', 'left');
      text(g, f[1], x + 28, y - 8, 16.5, got ? PAL.ink : '#9a8a72', 'left');
      text(g, f[2], x + 28, y + 11, 12.5, '#8a755a', 'left', false);
    });
    button(g, 510, 592, 260, 44, 'Tutup (Esc)', { color: '#b33a2b', hover: hovered(510, 592, 260, 44), size: 20 });
    hit(510, 592, 260, 44, () => { S.overlay = S.screen === 'match' ? 'pause' : null; });
  }
}
function frame(t) {
  hits = []; S.hoverHand = -1;
  if (S.screen === 'title') drawTitle(t);
  else if (S.screen === 'match') drawMatch(t);
  else if (S.screen === 'end') drawEnd(t);
  if (S.overlay) drawOverlay();
  // banner / toast / floaters / particles
  const now = performance.now();
  if (S.banner && now < S.banner.until && S.banner.text) {
    g.fillStyle = 'rgba(179,58,43,.94)'; rr(g, 340, 316, 600, 52, 14); g.fill();
    g.strokeStyle = '#ffe9b0'; g.lineWidth = 3; rr(g, 340, 316, 600, 52, 14); g.stroke();
    text(g, S.banner.text, 640, 343, 26, '#fff3d6', 'center');
  }
  if (S.toast && now < S.toast.until) {
    g.fillStyle = 'rgba(59,35,20,.94)'; rr(g, 390, 640, 500, 44, 12); g.fill();
    g.strokeStyle = PAL.gold; g.lineWidth = 3; rr(g, 390, 640, 500, 44, 12); g.stroke();
    text(g, S.toast.text, 640, 663, 20, '#ffe9b0', 'center');
  }
  S.floaters = S.floaters.filter((f) => now - f.born < 1300);
  for (const f of S.floaters) {
    const k = (now - f.born) / 1300;
    g.globalAlpha = 1 - k; text(g, f.txt, f.x, f.y - k * 56, f.size, f.color, 'center'); g.globalAlpha = 1;
  }
  S.particles = S.particles.filter((p) => p.life > 0);
  for (const p of S.particles) {
    p.x += p.vx; p.y += p.vy; p.vy += 0.09; p.life -= 0.022;
    g.globalAlpha = Math.max(0, p.life); g.fillStyle = p.color;
    g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill(); g.globalAlpha = 1;
  }
  requestAnimationFrame(frame);
}
// Deterministic screenshot setups (real game states, seeded).
export function setupShot(name) {
  if (name === 'title') { S.screen = 'title'; return; }
  if (name === 'cover') {
    startMatch('campaign', 8, 26);
    const m = S.match;
    // play a rich mid-match table through the real engine
    m.player.keping = 8; m.player.maxKeping = 8; m.turn = 5;
    m.player.hand = [15, 29, 41, 53, 5, 62];
    m.enemy.hand = [17, 41, 53, 29];
    m.player.board = [
      { uid: 901, card: 21, pow: 5, hp: 4, maxHp: 5, ready: true, justPlayed: false },
      { uid: 902, card: 33, pow: 4, hp: 6, maxHp: 6, ready: true, justPlayed: false },
      { uid: 903, card: 4, pow: 2, hp: 3, maxHp: 3, ready: false, justPlayed: true },
    ];
    m.enemy.board = [
      { uid: 904, card: 27, pow: 5, hp: 3, maxHp: 6, ready: false, justPlayed: false },
      { uid: 905, card: 14, pow: 3, hp: 5, maxHp: 5, ready: false, justPlayed: false },
    ];
    m.player.life = 24; m.enemy.life = 17; m.player.armor = 3;
    m.playedThisTurn = [CARDS[21], CARDS[33]];
    m.log.push('Pasangan serasi MAK: +1/+1! Satu kartu lagi untuk Kombo Warung.');
    S.banner = null;
    return;
  }
  if (name === 'win') {
    startMatch('campaign', 12, 30);
    const m = S.match;
    m.enemy.life = 0; m.player.life = 18; m.turn = 9; m.comboDone = true;
    m.player.board = [{ uid: 911, card: 23, pow: 8, hp: 8, maxHp: 8, ready: false, justPlayed: false }];
    m.enemy.board = [];
    E.checkOver(m); S.screen = 'match'; checkEnd();
    return;
  }
  if (name === 'loss') {
    startMatch('campaign', 6, 30);
    const m = S.match;
    m.player.life = 0; m.enemy.life = 14; m.turn = 8;
    m.enemy.board = [{ uid: 921, card: 34, pow: 7, hp: 6, maxHp: 6, ready: false, justPlayed: false }];
    m.player.board = [{ uid: 922, card: 0, pow: 2, hp: 1, maxHp: 1, ready: false, justPlayed: false }];
    E.checkOver(m); S.screen = 'match'; checkEnd();
  }
}
export function boot() {
  canvas = document.getElementById('game');
  g = canvas.getContext('2d');
  const toLocal = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  };
  canvas.addEventListener('pointermove', (e) => { mouse = toLocal(e); });
  canvas.addEventListener('pointerdown', (e) => {
    mouse = toLocal(e);
    for (let i = hits.length - 1; i >= 0; i--) {
      const h = hits[i];
      if (mouse.x >= h.x && mouse.x <= h.x + h.w && mouse.y >= h.y && mouse.y <= h.y + h.h) { h.fn(); break; }
    }
  });
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'escape') { S.overlay = S.overlay ? null : (S.screen === 'match' ? 'pause' : null); return; }
    if (k === 'm') { setMuted(!isMuted()); return; }
    if (k === 'h') { S.overlay = S.overlay === 'howto' ? null : 'howto'; return; }
    if (S.overlay) return;
    if (S.screen === 'title' && (k === 'enter' || k === ' ')) { startMatch('campaign', 1, 30); return; }
    if (S.screen === 'end' && k === 'enter') {
      if (S.match.over === 'win' && !(S.mode === 'campaign' && S.round >= 12)) nextAfterWin();
      else if (S.match.over === 'loss') startMatch(S.mode, S.round, 30);
      else { S.screen = 'title'; S.match = null; }
      return;
    }
    if (S.screen !== 'match') return;
    if (k >= '1' && k <= '8') playHand(parseInt(k, 10) - 1);
    else if (k === ' ' || k === 'enter') { e.preventDefault(); endTurn(); }
    else if (k === 'q' || k === 'w' || k === 'e' || k === 'r') {
      const dish = S.match.player.board['qwer'.indexOf(k)];
      if (dish && dish.ready) S.selectedDish = dish;
    } else if (k === 'a' && S.selectedDish) attackWith(S.selectedDish, null);
    else if (k === 'tab') {
      e.preventDefault();
      const ready = S.match.player.board.filter((d) => d.ready);
      if (ready.length) S.selectedDish = ready[(ready.indexOf(S.selectedDish) + 1) % ready.length];
    }
  });
  const shot = params.get('shot');
  if (shot) setupShot(shot);
  window.__wk = { S, startMatch, playHand, endTurn, attackWith, setupShot, CARDS, OPPONENTS, CAMPAIGN, FEATS, engine: E };
  requestAnimationFrame(frame);
}
