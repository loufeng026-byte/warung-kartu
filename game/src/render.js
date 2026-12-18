// WARUNG KARTU rendering: warm warung palette (cream, terracotta, sambal
// red, banana-leaf green), all art drawn in code — striped awning, hanging
// lamps, menu board, wooden table, hand-drawn dish icons and portraits.
import { CARDS, CATEGORIES, isSpell } from './data.js';
export const W = 1280, H = 720;
export const PAL = {
  cream: '#fff3d6', paper: '#fffaf0', ink: '#3b2314', wood: '#8a5a33', woodDark: '#6b4226',
  terra: '#c1552b', sambal: '#b33a2b', leaf: '#4a7c3a', gold: '#e6a817', teal: '#2a7f6f',
};
export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function text(g, s, x, y, size, color = PAL.ink, align = 'left', bold = true) {
  g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle';
  g.font = `${bold ? '700' : '400'} ${size}px "Segoe UI", system-ui, sans-serif`;
  g.fillText(s, x, y);
}
export function wrap(g, s, x, y, maxW, size, color, lh = size * 1.25, align = 'center') {
  g.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
  const words = s.split(' '); let line = '', yy = y;
  for (const w of words) {
    if (g.measureText(line + ' ' + w).width > maxW && line) { text(g, line, x, yy, size, color, align); yy += lh; line = w; }
    else line = line ? line + ' ' + w : w;
  }
  if (line) text(g, line, x, yy, size, color, align);
  return yy;
}
export function background(g, t = 0) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, '#f7d9a0'); grad.addColorStop(0.55, '#f3c47e'); grad.addColorStop(1, '#d98e4a');
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // striped awning
  for (let i = 0; i < 16; i++) {
    g.fillStyle = i % 2 ? '#b33a2b' : '#fff3d6';
    g.beginPath(); g.moveTo(i * 80, 0); g.lineTo(i * 80 + 80, 0); g.lineTo(i * 80 + 70, 54);
    g.quadraticCurveTo(i * 80 + 40, 72, i * 80 + 10, 54); g.closePath(); g.fill();
  }
  g.fillStyle = 'rgba(59,35,20,.18)'; g.fillRect(0, 62, W, 5);
  // hanging lamps
  for (const lx of [180, 640, 1100]) {
    const sway = Math.sin(t / 900 + lx) * 4;
    g.strokeStyle = '#5b3a1e'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(lx, 60); g.lineTo(lx + sway, 104); g.stroke();
    const glow = g.createRadialGradient(lx + sway, 122, 4, lx + sway, 122, 90);
    glow.addColorStop(0, 'rgba(255,214,120,.75)'); glow.addColorStop(1, 'rgba(255,214,120,0)');
    g.fillStyle = glow; g.beginPath(); g.arc(lx + sway, 122, 90, 0, 7); g.fill();
    g.fillStyle = '#8a5a33'; g.beginPath(); g.moveTo(lx + sway - 26, 118); g.lineTo(lx + sway + 26, 118); g.lineTo(lx + sway + 12, 96); g.lineTo(lx + sway - 12, 96); g.closePath(); g.fill();
    g.fillStyle = '#ffd678'; g.beginPath(); g.arc(lx + sway, 124, 10, 0, 7); g.fill();
  }
  // menu board left, shelf right
  g.fillStyle = '#3f5a36'; rr(g, 18, 96, 150, 190, 8); g.fill();
  g.strokeStyle = PAL.woodDark; g.lineWidth = 6; rr(g, 18, 96, 150, 190, 8); g.stroke();
  text(g, 'MENU', 93, 120, 22, '#ffe9b0', 'center');
  const menu = ['Kopi Tubruk 5rb', 'Mie Tek-Tek 12rb', 'Nasi Campur 15rb', 'Es Teh 4rb', 'Gorengan 1rb', 'Bon: tanya dulu'];
  menu.forEach((s, i) => text(g, s, 30, 150 + i * 22, 13, '#e8f3d8', 'left', false));
  for (let s = 0; s < 3; s++) {
    g.fillStyle = PAL.wood; g.fillRect(1112, 150 + s * 62, 150, 8);
    for (let j = 0; j < 4; j++) {
      g.fillStyle = ['#c1552b', '#e6a817', '#4a7c3a', '#2a7f6f'][(s + j) % 4];
      rr(g, 1124 + j * 36, 118 + s * 62, 24, 32, 4); g.fill();
      g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(1128 + j * 36, 122 + s * 62, 6, 24);
    }
  }
  // wooden table
  g.fillStyle = '#9c6a3d'; g.fillRect(0, 470, W, 250);
  g.strokeStyle = 'rgba(80,48,20,.35)'; g.lineWidth = 2;
  for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(0, 505 + i * 34); g.lineTo(W, 505 + i * 34); g.stroke(); }
  g.fillStyle = 'rgba(255,240,200,.14)'; g.fillRect(0, 470, W, 26);
}
// Dish icon per category, drawn simple and bold so it reads at card size.
export function dishIcon(g, cat, cx, cy, s) {
  g.save(); g.translate(cx, cy); g.scale(s, s); g.lineWidth = 3; g.strokeStyle = PAL.ink;
  if (cat === 'MIN') {
    g.fillStyle = '#fff'; rr(g, -16, -14, 30, 30, 4); g.fill(); g.stroke();
    g.fillStyle = '#5b3a1e'; g.fillRect(-13, -11, 24, 12);
    g.beginPath(); g.arc(19, 1, 8, -1.2, 1.2); g.stroke();
    g.strokeStyle = 'rgba(120,90,60,.8)'; g.lineWidth = 2.5;
    for (const dx of [-7, 4]) { g.beginPath(); g.moveTo(dx, -20); g.quadraticCurveTo(dx + 5, -27, dx, -34); g.stroke(); }
  } else if (cat === 'MAK') {
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(0, 8, 30, 12, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#f7e3ac'; g.beginPath(); g.arc(0, 4, 18, Math.PI, 0); g.fill(); g.stroke();
    g.fillStyle = '#e6a817'; g.beginPath(); g.arc(0, -8, 7, 0, 7); g.fill(); g.stroke();
  } else if (cat === 'LAU') {
    g.fillStyle = '#c1552b'; g.beginPath(); g.ellipse(-4, -4, 20, 15, -0.6, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = '#fff3d6'; g.lineWidth = 6; g.beginPath(); g.moveTo(8, 6); g.lineTo(22, 18); g.stroke();
    g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(24, 20, 6, 0, 7); g.arc(16, 24, 6, 0, 7); g.fill();
  } else if (cat === 'SAY') {
    g.fillStyle = '#4a7c3a'; g.beginPath(); g.ellipse(0, 0, 13, 24, 0.5, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = '#2f5a24'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-11, 20); g.lineTo(11, -20); g.stroke();
    g.fillStyle = '#b33a2b'; g.beginPath(); g.arc(16, 14, 8, 0, 7); g.fill(); g.stroke();
  } else if (cat === 'CAM') {
    g.fillStyle = '#f2c14e'; g.beginPath(); g.arc(0, 0, 24, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#d98e2b';
    for (const [dx, dy] of [[-10, -8], [8, -12], [12, 8], [-12, 10], [0, 0]]) { g.beginPath(); g.arc(dx, dy, 4.5, 0, 7); g.fill(); }
  } else {
    g.fillStyle = '#fffaf0'; rr(g, -15, -24, 30, 44, 3); g.fill(); g.stroke();
    g.strokeStyle = '#b04c8a'; g.lineWidth = 3;
    for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-9, -14 + i * 9); g.lineTo(9 - (i % 2) * 6, -14 + i * 9); g.stroke(); }
    text(g, 'BON', 0, 14, 11, '#6b2d5b', 'center');
  }
  g.restore();
}
// A full readable card. opts: {dim, glow, selected, faceDown}
export function drawCard(g, cardIdx, x, y, w, h, opts = {}) {
  const card = CARDS[cardIdx], cat = CATEGORIES[card.cat];
  g.save();
  if (opts.glow) { g.shadowColor = '#ffd678'; g.shadowBlur = 22; }
  g.fillStyle = PAL.paper; rr(g, x, y, w, h, 10); g.fill();
  g.shadowBlur = 0;
  g.strokeStyle = opts.selected ? '#e6a817' : PAL.ink; g.lineWidth = opts.selected ? 5 : 3;
  rr(g, x, y, w, h, 10); g.stroke();
  if (opts.faceDown) {
    g.fillStyle = '#b33a2b'; rr(g, x + 6, y + 6, w - 12, h - 12, 8); g.fill();
    dishIcon(g, 'MAK', x + w / 2, y + h / 2 - 8, 1.1);
    text(g, 'WARUNG', x + w / 2, y + h - 24, 15, '#ffe9b0', 'center');
    text(g, 'KARTU', x + w / 2, y + h - 8, 15, '#ffe9b0', 'center');
    g.restore(); return;
  }
  // category band + name
  g.fillStyle = cat.band; rr(g, x + 4, y + 4, w - 8, 38, 7); g.fill();
  let nameSize = w > 120 ? 15.5 : 12;
  g.font = `700 ${nameSize}px "Segoe UI", system-ui, sans-serif`;
  while (g.measureText(card.name).width > w - 66 && nameSize > 11) { nameSize -= 0.5; g.font = `700 ${nameSize}px "Segoe UI", system-ui, sans-serif`; }
  if (g.measureText(card.name).width <= w - 66) text(g, card.name, x + 38 + (w - 62) / 2, y + 23, nameSize, '#fff', 'center');
  else wrap(g, card.name, x + 38 + (w - 62) / 2, y + 15, w - 64, w > 120 ? 13 : 10.5, '#fff', w > 120 ? 15 : 12);
  // cost coin
  g.fillStyle = PAL.gold; g.beginPath(); g.arc(x + 20, y + 19, 15, 0, 7); g.fill();
  g.strokeStyle = '#9a6b08'; g.lineWidth = 2.5; g.stroke();
  text(g, String(card.cost), x + 20, y + 20, 19, '#4a3200', 'center');
  // art window
  g.fillStyle = '#fdeed3'; rr(g, x + 8, y + 46, w - 16, h * 0.32, 7); g.fill();
  g.strokeStyle = 'rgba(59,35,20,.25)'; g.lineWidth = 1.5; rr(g, x + 8, y + 46, w - 16, h * 0.32, 7); g.stroke();
  dishIcon(g, card.cat, x + w / 2, y + 46 + h * 0.16, w / 110);
  if (w >= 100) {
    text(g, cat.name.toUpperCase(), x + w / 2, y + 56 + h * 0.32, 12, cat.color, 'center');
    wrap(g, card.text, x + w / 2, y + 78 + h * 0.32, w - 58, 12.5, '#5b4632', 15);
  }
  if (!isSpell(card)) {
    // power / health badges
    g.fillStyle = PAL.sambal; g.beginPath(); g.arc(x + 22, y + h - 20, 17, 0, 7); g.fill();
    g.strokeStyle = '#7c2318'; g.lineWidth = 2.5; g.stroke();
    text(g, String(card.pow), x + 22, y + h - 19, 20, '#fff', 'center');
    g.fillStyle = PAL.leaf; g.beginPath(); g.arc(x + w - 22, y + h - 20, 17, 0, 7); g.fill();
    g.strokeStyle = '#2f5a24'; g.stroke();
    text(g, String(card.hp), x + w - 22, y + h - 19, 20, '#fff', 'center');
  } else {
    text(g, '★ SPESIAL ★', x + w / 2, y + h - 18, 14, '#6b2d5b', 'center');
  }
  if (opts.dim) { g.fillStyle = 'rgba(80,60,40,.45)'; rr(g, x, y, w, h, 10); g.fill(); }
  g.restore();
}
// A dish on the board (smaller, current pow/hp, ready glow).
export function drawDish(g, dish, x, y, w, h, opts = {}) {
  const card = CARDS[dish.card], cat = CATEGORIES[card.cat];
  g.save();
  if (opts.ready) { g.shadowColor = '#7ee787'; g.shadowBlur = 18; }
  if (opts.targetable) { g.shadowColor = '#ff6b5e'; g.shadowBlur = 18; }
  g.fillStyle = PAL.paper; rr(g, x, y, w, h, 10); g.fill(); g.shadowBlur = 0;
  g.strokeStyle = opts.selected ? '#e6a817' : PAL.ink; g.lineWidth = opts.selected ? 5 : 3;
  rr(g, x, y, w, h, 10); g.stroke();
  g.fillStyle = cat.band; rr(g, x + 4, y + 4, w - 8, 26, 6); g.fill();
  let ds = 13; g.font = `700 ${ds}px "Segoe UI", system-ui, sans-serif`;
  while (g.measureText(card.name).width > w - 14 && ds > 10.5) { ds -= 0.5; g.font = `700 ${ds}px "Segoe UI", system-ui, sans-serif`; }
  if (g.measureText(card.name).width <= w - 14) text(g, card.name, x + w / 2, y + 17, ds, '#fff', 'center');
  else wrap(g, card.name, x + w / 2, y + 11, w - 14, 10.5, '#fff', 12);
  dishIcon(g, card.cat, x + w / 2, y + h * 0.52, 0.95);
  if (dish.justPlayed && !dish.ready) text(g, 'baru dimasak…', x + w / 2, y + h - 34, 11, '#8a6d4d', 'center');
  g.fillStyle = PAL.sambal; g.beginPath(); g.arc(x + 18, y + h - 16, 15, 0, 7); g.fill();
  text(g, String(dish.pow), x + 18, y + h - 15, 18, '#fff', 'center');
  g.fillStyle = dish.hp < dish.maxHp ? '#c0392b' : PAL.leaf;
  g.beginPath(); g.arc(x + w - 18, y + h - 16, 15, 0, 7); g.fill();
  text(g, String(dish.hp), x + w - 18, y + h - 15, 18, '#fff', 'center');
  g.restore();
}
// Portrait: round head, shirt, hat/prop per opponent; mood eyes/mouth.
export function portrait(g, opp, cx, cy, r, mood = 'normal') {
  g.save();
  g.fillStyle = opp.shirt; g.beginPath(); g.ellipse(cx, cy + r * 1.25, r * 0.95, r * 0.75, 0, Math.PI, 0); g.fill();
  g.strokeStyle = PAL.ink; g.lineWidth = 3; g.stroke();
  g.fillStyle = opp.skin; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.stroke();
  // ears + nose
  g.beginPath(); g.arc(cx - r, cy + 2, r * 0.18, 0, 7); g.arc(cx + r, cy + 2, r * 0.18, 0, 7); g.fill();
  g.strokeStyle = 'rgba(59,35,20,.6)'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(cx, cy + r * 0.08); g.lineTo(cx - r * 0.1, cy + r * 0.3); g.stroke();
  // eyes
  g.fillStyle = PAL.ink;
  const ey = cy - r * 0.12, ex = r * 0.36;
  if (mood === 'hurt') {
    g.strokeStyle = PAL.ink; g.lineWidth = 3.5;
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(cx + s * ex - 7, ey - 7); g.lineTo(cx + s * ex + 7, ey + 7);
      g.moveTo(cx + s * ex + 7, ey - 7); g.lineTo(cx + s * ex - 7, ey + 7); g.stroke();
    }
  } else {
    g.beginPath(); g.arc(cx - ex, ey, r * 0.09, 0, 7); g.arc(cx + ex, ey, r * 0.09, 0, 7); g.fill();
    g.strokeStyle = PAL.ink; g.lineWidth = 3;
    for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * ex, ey - r * 0.16, r * 0.16, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
  }
  // mouth
  g.strokeStyle = '#7c3a21'; g.lineWidth = 3.5; g.beginPath();
  if (mood === 'happy') g.arc(cx, cy + r * 0.32, r * 0.34, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (mood === 'hurt' || mood === 'sad') g.arc(cx, cy + r * 0.72, r * 0.3, 1.15 * Math.PI, 1.85 * Math.PI);
  else g.arc(cx, cy + r * 0.3, r * 0.26, 0.2 * Math.PI, 0.8 * Math.PI);
  g.stroke();
  // cheeks
  g.fillStyle = 'rgba(230,120,90,.35)';
  g.beginPath(); g.arc(cx - r * 0.62, cy + r * 0.3, r * 0.16, 0, 7); g.arc(cx + r * 0.62, cy + r * 0.3, r * 0.16, 0, 7); g.fill();
  // hat / hair
  g.fillStyle = '#2b1c10';
  if (opp.hat === 'sanggul') {
    g.beginPath(); g.arc(cx, cy - r * 0.55, r * 0.95, Math.PI, 0); g.fill();
    g.beginPath(); g.arc(cx, cy - r * 1.15, r * 0.34, 0, 7); g.fill();
    g.fillStyle = '#e6a817'; g.beginPath(); g.arc(cx + r * 0.3, cy - r * 1.2, 5, 0, 7); g.fill();
  } else if (opp.hat === 'helm') {
    g.fillStyle = '#2a7f6f'; g.beginPath(); g.arc(cx, cy - r * 0.18, r * 1.08, Math.PI, 0); g.fill();
    g.strokeStyle = PAL.ink; g.lineWidth = 3; g.stroke();
    g.fillStyle = '#fff3d6'; g.fillRect(cx - r * 1.08, cy - r * 0.24, r * 2.16, 7);
  } else if (opp.hat === 'pet') {
    g.fillStyle = '#33475b'; g.beginPath(); g.arc(cx, cy - r * 0.35, r * 0.98, Math.PI, 0); g.fill();
    g.beginPath(); g.ellipse(cx, cy - r * 0.35, r * 1.15, r * 0.22, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#e6a817'; g.beginPath(); g.arc(cx, cy - r * 0.78, 7, 0, 7); g.fill();
  } else if (opp.hat === 'peci') {
    g.fillStyle = '#1f1a17'; rr(g, cx - r * 0.72, cy - r * 1.28, r * 1.44, r * 0.62, 8); g.fill();
    g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(cx - r * 0.72, cy - r * 0.78, r * 1.44, 5);
    g.fillStyle = '#e8e0d0'; g.beginPath(); g.ellipse(cx, cy + r * 0.78, r * 0.42, r * 0.3, 0, 0, Math.PI); g.fill();
  } else if (opp.hat === 'bandana') {
    g.fillStyle = '#b33a2b'; g.beginPath(); g.arc(cx, cy - r * 0.3, r * 1.0, Math.PI, 0); g.fill();
    g.fillStyle = '#fff3d6';
    for (const dx of [-0.5, 0, 0.5]) { g.beginPath(); g.arc(cx + dx * r, cy - r * 0.72, 4, 0, 7); g.fill(); }
    g.fillStyle = '#2b1c10'; g.beginPath(); g.ellipse(cx + r * 0.95, cy + r * 0.35, r * 0.22, r * 0.6, 0.2, 0, 7); g.fill();
  } else { // topi
    g.fillStyle = '#e6a817'; g.beginPath(); g.arc(cx, cy - r * 0.35, r * 0.98, Math.PI, 0); g.fill();
    g.beginPath(); g.ellipse(cx + r * 0.55, cy - r * 0.32, r * 0.85, r * 0.2, 0, 0, Math.PI); g.fill();
    g.strokeStyle = PAL.ink; g.lineWidth = 2.5; g.stroke();
  }
  g.restore();
}
export function button(g, x, y, w, h, label, opts = {}) {
  g.save();
  if (opts.hover) { g.shadowColor = '#ffd678'; g.shadowBlur = 16; }
  g.fillStyle = opts.color || PAL.terra; rr(g, x, y, w, h, 12); g.fill(); g.shadowBlur = 0;
  g.strokeStyle = PAL.ink; g.lineWidth = 3; rr(g, x, y, w, h, 12); g.stroke();
  g.fillStyle = 'rgba(255,255,255,.22)'; rr(g, x + 4, y + 4, w - 8, h / 2 - 4, 9); g.fill();
  text(g, label, x + w / 2, y + h / 2 + 1, opts.size || 21, opts.textColor || '#fff8e8', 'center');
  g.restore();
  return { x, y, w, h };
}
export function lifeBadge(g, x, y, life, maxLife, armor, label) {
  g.fillStyle = 'rgba(59,35,20,.85)'; rr(g, x - 86, y - 24, 172, 48, 12); g.fill();
  text(g, '♥', x - 62, y + 1, 30, '#ff7a6b', 'center');
  text(g, `${Math.max(0, life)} / ${maxLife}`, x + 8, y + 1, 25, '#fff3d6', 'center');
  if (armor > 0) {
    g.fillStyle = '#5b8dd9'; g.beginPath(); g.arc(x + 96, y, 19, 0, 7); g.fill();
    g.strokeStyle = PAL.ink; g.lineWidth = 2.5; g.stroke();
    text(g, String(armor), x + 96, y + 1, 19, '#fff', 'center');
  }
  if (label) text(g, label, x, y - 40, 15, PAL.ink, 'center');
}
export function kepingRow(g, x, y, keping, maxKeping) {
  for (let i = 0; i < 8; i++) {
    const cx = x + i * 26;
    g.fillStyle = i < keping ? PAL.gold : 'rgba(120,90,60,.35)';
    g.beginPath(); g.arc(cx, y, 11, 0, 7); g.fill();
    g.strokeStyle = i < maxKeping ? '#9a6b08' : 'rgba(120,90,60,.4)'; g.lineWidth = 2; g.stroke();
    if (i < keping) text(g, 'k', cx, y + 1, 12, '#4a3200', 'center');
  }
}
