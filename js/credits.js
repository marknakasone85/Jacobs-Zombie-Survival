'use strict';
// The end credits: after the rescue helicopter flies off (js/rescue.js), the credits roll up a starry night sky
// while a line of zombies shuffles along the bottom, and stop on "TO BE CONTINUED...". Then the "You Survived!" screen.
//   state 'credits', G.credT = seconds since they started. Any key, click, tap or controller button skips them
//   (after CREDITS_SKIP). Wi-Fi: the host sends cr = [G.credT] and every screen draws the same credits.

const CREDITS_SKIP = 1.5, CREDITS_SPEED = 52, CREDITS_HOLD = 4;   // pixels a second; seconds the last line stays up
const CREDITS_PADS = ['pad0:fire', 'pad0:jump', 'pad1:fire', 'pad1:jump'];
const CREDIT_STYLE = {   // size, font, colour, height of the line
  title: [34, SPOOKY, '#7CFC4A', 52], sub: [13, FONT, '#b3a9d6', 30], head: [12, FONT, '#FFD23F', 26],
  name: [20, FONT, '#ffffff', 34], small: [13, "'Rubik', Arial, sans-serif", '#e4dcff', 21], gap: [0, FONT, '', 26],
  big: [30, FONT, '#ffffff', 56], end: [40, SPOOKY, '#ff5a5a', 60],
};
// The lines, worked out once: [style, text]. Long ones are wrapped when they're drawn.
function creditLines() {
  if (creditLines.cache) return creditLines.cache;
  const L = [['title', "JACOB'S ZOMBIE SURVIVAL"], ['sub', `VERSION ${VERSION}  ·  FIRST EDITION`], ['gap'],
    ['head', 'GAME BY'], ['name', 'Jacob (age 9)'], ['gap'],
    ['head', 'BUILT WITH'], ['name', 'Claude Code'], ['gap'],
    ['head', 'TESTED BY'], ['name', 'Family and friends, on home Wi-Fi'], ['gap'],
    ['head', 'THE ESCAPE']];
  LEVELS.forEach((lv, i) => L.push(['small', `${i + 1}.  ${lv.name}  ·  ${lv.boss || 'a giant zombie'}`]));
  L.push(['gap'], ['head', 'THE ZOMBIES'],
    ['small', 'Walkers, runners, leapers, brutes, giants and bloaters. Zombie dogs, sheep, kangaroos, crows, bears, penguins, rattlesnakes, spiders, crabs, seagulls, rats, bats and baby gators. Mannequins, slime blobs, Bomb Carriers, Junk Throwers, Riot Zombies and Screamers.'],
    ['gap'], ['head', 'FONTS'], ['small', 'Bungee by The Bungee Project Authors'], ['small', 'Creepster by Font Diner'],
    ['small', 'Rubik by The Rubik Project Authors'], ['small', '(SIL Open Font License)'], ['gap'],
    ['small', 'Every picture and every sound in this game is made in code.'], ['gap'], ['gap'],
    ['big', 'THANKS FOR PLAYING!'], ['gap'], ['end', 'TO BE CONTINUED...'], ['sub', 'PART 2 IS COMING']);
  return (creditLines.cache = L);
}
// Where every line goes (wrapped to fit) and how tall the whole roll is. Needs a canvas to measure the words.
function creditLayout(c) {
  if (creditLayout.cache) return creditLayout.cache;
  const rows = []; let y = 0;
  for (const [style, str] of creditLines()) {
    const [size, font, col, h] = CREDIT_STYLE[style];
    if (style === 'gap') { y += h; continue; }
    c.font = `${size}px ${font}`;
    const parts = style === 'small' ? mapWrap(c, str, 640) : [str];   // mapWrap is in js/escape.js
    for (const p of parts) { rows.push({ y, text: p, size, font, col, style }); y += style === 'small' ? h : h; }
  }
  const last = rows[rows.length - 2];   // "TO BE CONTINUED..." stops in the middle of the screen
  return (creditLayout.cache = { rows, stopAt: last.y - H / 2 + 20, height: y });
}
const creditsEnd = c => (creditLayout(c).stopAt + H) / CREDITS_SPEED + CREDITS_HOLD;

function startCredits() {
  G.credT = 0; G.credPrev = true;   // a controller button still held has to be let go first
  hideOverlays(); setState('credits');
  Sound.play('levelup');
}
function updateCredits(dt) {
  G.credT += dt;
  const pad = CREDITS_PADS.some(k => keys[k]);
  if (pad && !G.credPrev) skipCredits();
  G.credPrev = pad;
  if (G.state === 'credits' && G.credT >= creditsEnd(ctx)) showWin();
}
function skipCredits() { if (G.state === 'credits' && !Net.isGuest && G.credT >= CREDITS_SKIP) showWin(); }

// A few zombies to walk along the bottom (made once, like the icon in tools/icon_art.js).
function creditWalkers() {
  if (creditWalkers.list) return creditWalkers.list;
  const kinds = ['walker', 'runner', 'brute', 'walker', 'tiny', 'leaper', 'walker', 'bloater'];
  return (creditWalkers.list = kinds.map((type, i) => Object.assign(makeZombieBody(type, [i % 3, i % 4, i % 5], 1), {
    x: 0, y: 0, facing: 1, walkT: i, phase: i * 1.7, flash: 0, dead: false, atkAnim: 0, pose: 0, rage: 0, gap: i * 120,
  })));
}

function drawCredits(c) {
  const t = G.credT || 0, lay = creditLayout(c);
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a0718'); g.addColorStop(0.7, '#1c1238'); g.addColorStop(1, '#2a1a3a');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  drawStars(c, 0.6);
  circle(c, 820, 90, 34, '#f4e7b2'); circle(c, 808, 82, 6, '#e2d39a'); circle(c, 830, 100, 4, '#e2d39a');
  // the rescue helicopter, far away now, flying off across the moon
  const hx = ((t * 40) % (W + 200)) - 100, hy = 120 + Math.sin(t) * 6;
  c.fillStyle = 'rgba(10,8,20,0.9)'; c.beginPath(); c.ellipse(hx, hy, 16, 7, 0, 0, Math.PI * 2); c.fill();
  c.fillRect(hx - 30, hy - 2, 16, 3); c.fillRect(hx - 22, hy - 12, 44, 1.5);
  // the text, rolling up (and stopping on TO BE CONTINUED...)
  const scroll = Math.min(t * CREDITS_SPEED, lay.stopAt + H);
  for (const r of lay.rows) {
    const y = H - scroll + r.y;
    if (y < -60 || y > H - 100) continue;   // (they fade in above the zombies' heads)
    const fade = clamp((y + 40) / 120, 0, 1) * clamp((H - 100 - y) / 70, 0, 1);
    c.globalAlpha = fade;
    text(c, r.text, W / 2, y, { size: r.size, font: r.font, color: r.col, stroke: r.style === 'title' || r.style === 'end' ? 'rgba(0,0,0,0.6)' : null, lw: 5 });
  }
  c.globalAlpha = 1;
  // the zombies shuffling along the bottom, on a little hill of grass
  c.fillStyle = '#120d1e'; c.fillRect(0, H - 52, W, 52);
  c.fillStyle = '#1e1630'; for (let x = 0; x < W; x += 6) c.fillRect(x, H - 54 - hash(x) * 5, 2, 6);
  for (const z of creditWalkers()) {
    z.x = ((t * 34 + z.gap) % (W + 160)) - 80; z.y = H - 50; z.walkT = t * 4 + z.phase;
    c.save(); c.translate(0, 0); drawZombie(c, z); c.restore();
  }
  if (t > CREDITS_SKIP) text(c, Net.isGuest ? '' : IS_TOUCH ? 'Tap to skip' : 'Any key to skip', W - 14, H - 14, { size: 9, color: 'rgba(200,190,230,0.55)', align: 'right' });
}
