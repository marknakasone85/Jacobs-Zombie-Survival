'use strict';
// The escape map: after you beat a level (all but the last one, which ends with the rescue), a hand-drawn map
// shows how far you've escaped, draws the route on to the next level, and tells a line of the story.
// Then the shop opens as before. The levels themselves don't change.
//   state 'map', G.mapT = seconds since it opened, G.mapFrom = the level you just beat.
//   Any key, click, tap or controller button goes on (after MAP_SKIP); it goes on by itself after MAP_TIME.
//   Wi-Fi: the host sends [G.mapT, G.mapFrom] (snapshot mp) and every screen draws the same map.

const MAP_TIME = 11, MAP_SKIP = 0.8;
const MAP_DRAW = [1.0, 3.6];   // when the marker starts and finishes drawing the new part of the route
const MAP_PADS = ['pad0:fire', 'pad0:jump', 'pad1:fire', 'pad1:jump'];
// Where each level is on the map (by its name, so a new level only needs a line here), its little picture,
// how you travel on to the next level, and the story when you leave it. No prototype, like WMAP.
const ESCAPE_STOPS = Object.assign(Object.create(null), {
  'Maple Street': { x: 92, y: 352, icon: 'house', go: 'walk', story: 'Your street is overrun! The radio says the army is gathering survivors downtown.' },
  'Downtown': { x: 196, y: 300, icon: 'town', go: 'walk', story: 'Downtown is a zombie party. The shortcut out of town goes through the old graveyard... at night.' },
  'Graveyard': { x: 98, y: 226, icon: 'grave', go: 'walk', story: "Out of the graveyard and up into the mountains. It's getting COLD." },
  'Frozen Forest': { x: 136, y: 118, icon: 'pine', go: 'walk', story: 'Down from the snow and into the desert. Maybe the old gas station still has fuel?' },
  'Desert Gas Stop': { x: 262, y: 170, icon: 'cactus', go: 'walk', story: 'No fuel... but a sign says ARMY BASE, 10 MILES. The soldiers will help. Right?' },
  'Army Base': { x: 384, y: 104, icon: 'tank', go: 'truck', story: 'The soldiers were zombies too! You grab a jeep and race off... straight into a carnival.' },
  'Creepy Carnival': { x: 398, y: 232, icon: 'ferris', go: 'walk', story: 'The jeep is out of gas. There is a farm down the road. The animals look HUNGRY.' },
  'Zombie Farm': { x: 300, y: 342, icon: 'barn', go: 'plane', story: 'A crop-duster plane! You fly all night over the sea and crash land in the outback.' },
  'The Outback': { x: 600, y: 126, icon: 'rock', go: 'walk', story: 'Kangaroos everywhere! Follow the road to the city zoo. What could go wrong?' },
  'Zombie Zoo': { x: 712, y: 88, icon: 'zoo', go: 'boat', story: "The zookeeper's boat takes you down the coast to a sunny beach." },
  'Zombie Beach': { x: 866, y: 134, icon: 'palm', go: 'walk', story: 'Too many crabs! The shopping mall up the road must have supplies.' },
  'Shopping Mall': { x: 778, y: 212, icon: 'mall', go: 'bus', story: 'A city bus outside the mall still runs. Next stop: the BIG city.' },
  'New York City': { x: 878, y: 280, icon: 'city', go: 'heli', story: 'The city is lost. There is a helicopter on a rooftop! Fly out over the big bridge.' },
  'Sky Escape': { x: 806, y: 350, icon: 'bridge', go: 'walk', story: 'The helicopter is out of fuel. The only way on is DOWN... into the sewers.' },
  'Sewer Escape': { x: 700, y: 312, icon: 'sewer', go: 'walk', story: 'The sewer pipe comes out at the river, and a speedboat is tied up there! Full speed ahead.' },
  'River Escape': { x: 612, y: 368, icon: 'boat', go: 'boat', story: 'The river ends at a dam. A pickup truck with the keys in it! The rescue zone is up the highway.' },
  'Highway Escape': { x: 752, y: 402, icon: 'truck', go: 'truck', story: '' },
});
const MAP_HELIPAD = { x: 892, y: 398 };
const mapStop = i => (LEVELS[i] ? ESCAPE_STOPS[LEVELS[i].name] : undefined);

function startEscapeMap(from) {
  if (!mapStop(from) || !mapStop(from + 1)) { openShop({ level: from + 1, wave: 0 }); return; }   // a level that isn't on the map yet
  G.mapFrom = from; G.mapT = 0; G.mapPrev = true;   // a controller button still held from the fight has to be let go first
  hideOverlays(); setState('map');
  Sound.play('paper');
}
function updateEscapeMap(dt) {
  const t0 = G.mapT; G.mapT += dt;
  if (t0 < MAP_DRAW[0] && G.mapT >= MAP_DRAW[0]) Sound.play('scribble');
  if (t0 < MAP_DRAW[1] && G.mapT >= MAP_DRAW[1]) Sound.play('pin');
  const pad = MAP_PADS.some(k => keys[k]);
  if (pad && !G.mapPrev) skipEscapeMap();
  G.mapPrev = pad;
  if (G.state === 'map' && G.mapT >= MAP_TIME) endEscapeMap();
}
function skipEscapeMap() { if (G.state === 'map' && !Net.isGuest && G.mapT >= MAP_SKIP) endEscapeMap(); }
function endEscapeMap() { Sound.play('click'); openShop({ level: G.mapFrom + 1, wave: 0 }); }

// ---- Drawing ----------------------------------------------------------------------------
// The paper, the land, the sea and the scenery never change, so they're drawn once into a picture (mapBase).
let mapBaseCanvas = null;
function mapBase() {
  if (mapBaseCanvas) return mapBaseCanvas;
  const cv = document.createElement('canvas'); cv.width = W * RES; cv.height = H * RES;
  const c = cv.getContext('2d'); c.scale(RES, RES);
  const r = seeded(1717);
  fillRR(c, 14, 10, W - 28, H - 20, 8, '#d9c495');                 // the paper
  fillRR(c, 26, 22, W - 52, H - 44, 4, '#b7c6b8');                 // the sea, washed in
  c.fillStyle = 'rgba(70,110,100,0.12)'; for (let i = 0; i < 260; i++) c.fillRect(30 + r() * (W - 60), 26 + r() * (H - 52), 2 + r() * 10, 1);
  const land = pts => {   // a coastline, a bit wobbly like it was drawn by hand
    const P = [];
    pts.forEach(([x, y], i) => {
      const [nx, ny] = pts[(i + 1) % pts.length];
      for (let k = 0; k < 5; k++) { const u = k / 5; P.push([x + (nx - x) * u + (r() - 0.5) * 9, y + (ny - y) * u + (r() - 0.5) * 9]); }
    });
    c.beginPath();
    P.forEach(([x, y], i) => { const [nx, ny] = P[(i + 1) % P.length], mx = (x + nx) / 2, my = (y + ny) / 2; if (!i) c.moveTo(mx, my); else c.quadraticCurveTo(x, y, mx, my); });
    c.closePath();
    c.fillStyle = '#ead9ab'; c.fill();
    c.strokeStyle = '#7a5a36'; c.lineWidth = 2; c.stroke();
    c.strokeStyle = 'rgba(122,90,54,0.25)'; c.lineWidth = 6; c.stroke();
  };
  land([[44, 62], [150, 40], [300, 50], [432, 60], [454, 150], [440, 262], [450, 332], [404, 398], [262, 410], [124, 406], [46, 378], [36, 240]]);
  land([[568, 66], [682, 44], [822, 52], [906, 76], [914, 200], [906, 300], [912, 412], [760, 414], [622, 412], [560, 380], [550, 262], [574, 160]]);
  c.strokeStyle = 'rgba(70,100,96,0.55)'; c.lineWidth = 1.4;   // little waves in the sea
  for (let i = 0; i < 34; i++) {
    const x = 470 + r() * 70, y = 40 + r() * 380; c.beginPath(); c.arc(x, y, 4, Math.PI * 1.1, Math.PI * 1.9); c.arc(x + 8, y, 4, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
  }
  // Scenery: snowy mountains, forests, the desert, the red outback, city blocks, the river and the highway.
  for (const [x, y, s] of [[70, 112, 1], [104, 92, 1.3], [176, 96, 1.1], [206, 128, 0.9], [62, 158, 0.8]]) {
    poly(c, [x - 22 * s, y + 16 * s, x, y - 20 * s, x + 22 * s, y + 16 * s], '#a89474');
    poly(c, [x - 8 * s, y - 7 * s, x, y - 20 * s, x + 8 * s, y - 7 * s, x + 3 * s, y - 9 * s, x - 2 * s, y - 6 * s], '#f6f2e6');
    c.strokeStyle = '#6a5034'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(x - 22 * s, y + 16 * s); c.lineTo(x, y - 20 * s); c.lineTo(x + 22 * s, y + 16 * s); c.stroke();
  }
  const trees = (x0, y0, n, col) => { for (let i = 0; i < n; i++) { const x = x0 + (r() - 0.5) * 70, y = y0 + (r() - 0.5) * 40; circle(c, x, y, 5 + r() * 3, col); c.strokeStyle = 'rgba(60,70,40,0.6)'; c.lineWidth = 1; c.beginPath(); c.arc(x, y, 6, 0, Math.PI * 2); c.stroke(); } };
  trees(240, 252, 7, '#8aa46a'); trees(160, 396, 5, '#8aa46a'); trees(350, 300, 5, '#93ad70'); trees(330, 160, 4, '#8aa46a');
  trees(668, 196, 6, '#93ad70'); trees(770, 150, 4, '#8aa46a'); trees(640, 270, 5, '#8aa46a');
  c.fillStyle = 'rgba(214,170,90,0.35)'; c.beginPath(); c.ellipse(262, 172, 60, 34, 0, 0, Math.PI * 2); c.fill();   // desert sand
  c.strokeStyle = 'rgba(150,110,50,0.6)'; c.lineWidth = 1.2; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(226 + (i % 3) * 30, 158 + Math.floor(i / 3) * 24, 9, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
  c.fillStyle = 'rgba(200,90,50,0.3)'; c.beginPath(); c.ellipse(606, 132, 50, 32, 0, 0, Math.PI * 2); c.fill();     // red outback dirt
  c.fillStyle = 'rgba(90,80,70,0.28)';
  for (const [x0, y0] of [[196, 300], [878, 280]]) for (let i = 0; i < 9; i++) c.fillRect(x0 - 34 + (i % 3) * 24 + r() * 6, y0 - 26 + Math.floor(i / 3) * 18 + r() * 4, 12, 9);   // city blocks
  c.lineCap = 'round';
  const river = [[916, 318], [860, 330], [806, 350], [748, 336], [700, 330], [652, 352], [612, 380], [566, 396], [538, 404]];
  for (const [w, col] of [[9, '#7a9aa4'], [5, '#a9c4c8']]) {
    c.strokeStyle = col; c.lineWidth = w; c.beginPath();
    river.forEach(([x, y], i) => { if (!i) c.moveTo(x, y); else { const [px, py] = river[i - 1]; c.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2); } });
    c.stroke();
  }
  c.strokeStyle = '#8a7a66'; c.lineWidth = 6; c.beginPath(); c.moveTo(640, 404); c.lineTo(906, 400); c.stroke();   // the highway
  c.strokeStyle = '#efe3c0'; c.lineWidth = 1.2; c.setLineDash([6, 6]); c.beginPath(); c.moveTo(640, 404); c.lineTo(906, 400); c.stroke(); c.setLineDash([]);
  c.lineCap = 'butt';
  // A compass, the folds in the paper and a coffee stain.
  c.save(); c.translate(500, 360);
  c.strokeStyle = '#6a5034'; c.lineWidth = 1.3; c.beginPath(); c.arc(0, 0, 20, 0, Math.PI * 2); c.stroke();
  poly(c, [0, -26, 5, 0, 0, 4, -5, 0], '#a0392b'); poly(c, [0, 26, 5, 0, 0, -4, -5, 0], '#6a5034');
  text(c, 'N', 0, -34, { size: 10, color: '#6a5034' });
  c.restore();
  c.fillStyle = 'rgba(90,60,30,0.10)'; c.fillRect(W / 2 - 1, 12, 2, H - 24); c.fillRect(14, H / 2 - 1, W - 28, 2);
  c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(W / 2 + 1, 12, 1, H - 24); c.fillRect(14, H / 2 + 1, W - 28, 1);
  c.strokeStyle = 'rgba(120,80,40,0.18)'; c.lineWidth = 5; c.beginPath(); c.arc(902, 52, 30, 0.3, Math.PI * 1.85); c.stroke();
  const edge = c.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 560);   // darker, older edges
  edge.addColorStop(0, 'rgba(90,60,20,0)'); edge.addColorStop(1, 'rgba(90,60,20,0.35)');
  c.fillStyle = edge; c.fillRect(14, 10, W - 28, H - 20);
  return (mapBaseCanvas = cv);
}

// The little ink pictures on the map, about 22 pixels across, centred on (0, 0).
const INK = '#4a3420';
function mapIcon(c, kind) {
  const line = (w = 1.4) => { c.strokeStyle = INK; c.lineWidth = w; };
  switch (kind) {
    case 'house': fillRR(c, -8, -4, 16, 12, 1, '#e8d8b8'); poly(c, [-11, -3, 0, -12, 11, -3], '#b0503a'); c.fillStyle = INK; c.fillRect(-2, 2, 4, 6); line(); c.strokeRect(-8, -4, 16, 12); break;
    case 'town': for (const [x, h] of [[-9, 14], [-2, 20], [5, 11]]) { c.fillStyle = '#9a8a7a'; c.fillRect(x, 8 - h, 7, h); c.fillStyle = '#ffe9a0'; c.fillRect(x + 2, 11 - h, 1.5, 1.5); c.fillRect(x + 2, 15 - h, 1.5, 1.5); line(1); c.strokeRect(x, 8 - h, 7, h); } break;
    case 'grave': fillRR(c, -7, -8, 12, 16, 5, '#a8a8a0'); line(); rr(c, -7, -8, 12, 16, 5); c.stroke(); c.fillStyle = INK; c.fillRect(-2, -4, 2, 8); c.fillRect(-4, -2, 6, 2); c.fillStyle = '#7a6a50'; c.fillRect(-10, 8, 20, 2); break;
    case 'pine': for (const x of [-5, 5]) { poly(c, [x - 7, 8, x, -10, x + 7, 8], '#4a7a4a'); poly(c, [x - 3, -3, x, -10, x + 3, -3], '#f6f2e6'); } break;
    case 'cactus': c.fillStyle = '#5a8a4a'; fillRR(c, -2.5, -10, 5, 19, 2.5, '#5a8a4a'); fillRR(c, -8, -4, 4, 8, 2, '#5a8a4a'); fillRR(c, 4, -7, 4, 7, 2, '#5a8a4a'); c.fillRect(-6, 2, 6, 2); c.fillRect(1, -2, 5, 2); break;
    case 'tank': fillRR(c, -11, 0, 22, 7, 3, '#6a7a4a'); fillRR(c, -6, -5, 11, 6, 2, '#7a8a5a'); c.fillStyle = '#5a6a3a'; c.fillRect(4, -4, 10, 2); line(1); rr(c, -11, 0, 22, 7, 3); c.stroke(); poly(c, [-1, -14, 6, -12, -1, -10], '#c0392b'); c.fillStyle = INK; c.fillRect(-2, -14, 1, 9); break;
    case 'ferris': line(1.2); c.beginPath(); c.arc(0, -3, 9, 0, Math.PI * 2); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.moveTo(0, -3); c.lineTo(Math.cos(a) * 9, -3 + Math.sin(a) * 9); } c.moveTo(-6, 10); c.lineTo(0, -3); c.lineTo(6, 10); c.stroke(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; circle(c, Math.cos(a) * 9, -3 + Math.sin(a) * 9, 1.8, i % 2 ? '#c0392b' : '#e8b030'); } break;
    case 'barn': poly(c, [-10, 9, -10, -2, 0, -10, 10, -2, 10, 9], '#b0402e'); line(); c.beginPath(); c.moveTo(-10, 9); c.lineTo(-10, -2); c.lineTo(0, -10); c.lineTo(10, -2); c.lineTo(10, 9); c.closePath(); c.stroke(); c.strokeStyle = '#f2e6cc'; c.lineWidth = 1.4; c.strokeRect(-4, 1, 8, 8); c.beginPath(); c.moveTo(-4, 1); c.lineTo(4, 9); c.moveTo(4, 1); c.lineTo(-4, 9); c.stroke(); break;
    case 'rock': c.fillStyle = '#b8603a'; c.beginPath(); c.moveTo(-12, 8); c.quadraticCurveTo(-11, -6, 0, -7); c.quadraticCurveTo(11, -6, 12, 8); c.closePath(); c.fill(); line(); c.stroke(); circle(c, 7, -12, 3.5, '#e8a030'); break;
    case 'zoo': c.fillStyle = '#e8d8b8'; c.fillRect(-10, -8, 20, 16); line(1.2); c.strokeRect(-10, -8, 20, 16); c.beginPath(); for (let x = -6; x <= 6; x += 4) { c.moveTo(x, -8); c.lineTo(x, 8); } c.stroke(); circle(c, 0, 2, 3, '#8a5a2a'); for (const [x, y] of [[-3, -3], [0, -4.5], [3, -3]]) circle(c, x, y, 1.3, '#8a5a2a'); break;
    case 'palm': line(2); c.strokeStyle = '#8a6a3a'; c.beginPath(); c.moveTo(-2, 10); c.quadraticCurveTo(-4, 0, 0, -8); c.stroke(); for (const a of [-2.6, -1.9, -1.2, -0.5]) { c.save(); c.translate(0, -8); c.rotate(a); fillRR(c, 0, -1.5, 10, 3, 1.5, '#4a8a4a'); c.restore(); } poly(c, [4, 2, 12, -4, 12, 2], '#e85a4a'); c.fillStyle = INK; c.fillRect(11.5, -4, 1, 14); break;
    case 'mall': fillRR(c, -7, -5, 14, 14, 2, '#d85a9a'); line(1.2); c.beginPath(); c.arc(0, -5, 4, Math.PI, 0); c.stroke(); c.fillStyle = '#fff'; c.fillRect(-3, 0, 6, 1.6); break;
    case 'city': for (const [x, h] of [[-11, 14], [-5, 24], [2, 18], [8, 12]]) { c.fillStyle = '#8a8a96'; c.fillRect(x, 9 - h, 6, h); c.fillStyle = '#ffe9a0'; for (let y = 12 - h; y < 6; y += 4) c.fillRect(x + 2, y, 1.6, 1.6); line(1); c.strokeRect(x, 9 - h, 6, h); } c.fillStyle = INK; c.fillRect(-2.5, -19, 1, 5); break;
    case 'bridge': line(1.6); c.beginPath(); c.moveTo(-13, 6); c.lineTo(13, 6); c.moveTo(-7, 8); c.lineTo(-7, -10); c.moveTo(7, 8); c.lineTo(7, -10); c.moveTo(-13, 2); c.quadraticCurveTo(-7, -14, 0, 0); c.quadraticCurveTo(7, -14, 13, 2); c.stroke(); break;
    case 'sewer': circle(c, 0, 0, 9, '#7a7a7a'); line(1.2); c.beginPath(); c.arc(0, 0, 9, 0, Math.PI * 2); for (let k = -4; k <= 4; k += 4) { c.moveTo(-8, k); c.lineTo(8, k); } c.stroke(); circle(c, 10, 6, 2.5, '#6aca4a'); break;
    case 'boat': poly(c, [-12, -1, 12, -1, 8, 6, -9, 6], '#e8e0d0'); c.fillStyle = '#2f6fd8'; c.fillRect(-11, 1, 21, 2); poly(c, [-2, -1, 2, -8, 6, -1], '#a9d4f0'); line(1.2); c.beginPath(); c.moveTo(-12, -1); c.lineTo(12, -1); c.lineTo(8, 6); c.lineTo(-9, 6); c.closePath(); c.stroke(); break;
    case 'truck': fillRR(c, -12, -3, 24, 7, 2, '#c8372b'); fillRR(c, 1, -10, 9, 8, 2, '#c8372b'); c.fillStyle = '#16202c'; c.fillRect(3, -8, 5, 4); circle(c, -7, 5, 3, '#222'); circle(c, 7, 5, 3, '#222'); break;
    case 'heli': c.fillStyle = '#3a6a3a'; c.beginPath(); c.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2); c.fill(); c.fillRect(-17, -1.5, 10, 3); c.fillStyle = '#a9d4f0'; c.beginPath(); c.ellipse(5, -1, 3.5, 3, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = INK; c.fillRect(-12, -7, 24, 1.4); c.fillRect(-1, -7, 2, 3); break;
    case 'plane': poly(c, [-12, 0, 10, -2, 14, 0, 10, 2], '#d8d8d0'); poly(c, [-2, -1, -6, -11, 0, -11, 4, -1], '#c0c0b8'); poly(c, [-2, 1, -6, 11, 0, 11, 4, 1], '#c0c0b8'); poly(c, [-12, 0, -14, -5, -10, -1], '#c0c0b8'); line(1); c.beginPath(); c.moveTo(-12, 0); c.lineTo(10, -2); c.lineTo(14, 0); c.lineTo(10, 2); c.closePath(); c.stroke(); break;
    case 'bus': fillRR(c, -12, -6, 24, 11, 2, '#e8b020'); c.fillStyle = '#16202c'; for (let x = -9; x < 9; x += 5) c.fillRect(x, -4, 3.5, 3.5); circle(c, -7, 5, 2.6, '#222'); circle(c, 7, 5, 2.6, '#222'); break;
    case 'walk': circle(c, 0, -9, 3, '#c0392b'); c.strokeStyle = '#c0392b'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -6); c.lineTo(0, 2); c.moveTo(0, 2); c.lineTo(-4, 9); c.moveTo(0, 2); c.lineTo(4, 9); c.moveTo(-5, -3); c.lineTo(5, -2); c.stroke(); c.lineCap = 'butt'; break;
    case 'helipad': circle(c, 0, 0, 11, '#e8e0d0'); line(1.4); c.beginPath(); c.arc(0, 0, 11, 0, Math.PI * 2); c.stroke(); text(c, 'H', 0, 1, { size: 12, color: '#c0392b' }); break;
  }
}
// One part of the route: a gentle curve (the plane flies a big arc over the sea).
function mapCurve(a, b, k, go) {
  const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, bend = (go === 'plane' ? -0.38 : (k % 2 ? 0.16 : -0.16)) * len;
  const cx = (a.x + b.x) / 2 - dy / len * bend, cy = (a.y + b.y) / 2 + dx / len * bend;
  return u => ({ x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * cx + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * cy + u * u * b.y });
}
function mapPath(c, f, u0, u1) { c.beginPath(); for (let i = 0; i <= 40; i++) { const p = f(u0 + (u1 - u0) * i / 40); if (!i) c.moveTo(p.x, p.y); else c.lineTo(p.x, p.y); } c.stroke(); }
function mapWrap(c, str, maxW) {
  const lines = []; let line = '';
  for (const w of str.split(' ')) { const tr = line ? line + ' ' + w : w; if (c.measureText(tr).width > maxW && line) { lines.push(line); line = w; } else line = tr; }
  if (line) lines.push(line);
  return lines;
}

function drawEscapeMap(c) {
  const t = G.mapT || 0, from = G.mapFrom | 0, open = ease(clamp(t / 0.5, 0, 1));
  c.fillStyle = '#21170e'; c.fillRect(0, 0, W, H);   // the table under the map
  if (!mapStop(from) || !(from + 1 < LEVELS.length ? mapStop(from + 1) : MAP_HELIPAD)) return;   // (a friend's screen with older game files)
  c.save();
  c.translate(W / 2, H / 2); c.scale(0.94 + 0.06 * open, 0.7 + 0.3 * open); c.rotate((1 - open) * -0.04); c.translate(-W / 2, -H / 2);
  c.globalAlpha = open;
  c.drawImage(mapBase(), 0, 0, W, H);
  text(c, 'THE ESCAPE ROUTE', 500, 40, { size: 26, font: SPOOKY, color: '#a0392b', stroke: 'rgba(234,217,171,0.85)', lw: 4 });
  const stops = LEVELS.map((L, i) => ({ i, s: ESCAPE_STOPS[L.name] })).filter(o => o.s);
  const at = i => (i < LEVELS.length ? mapStop(i) : MAP_HELIPAD);
  // The route: done (solid red), the new part being drawn now, and the rest still to come (faint).
  c.lineCap = 'round';
  for (let i = 0; i < LEVELS.length; i++) {
    const a = mapStop(i), b = i + 1 < LEVELS.length ? mapStop(i + 1) : MAP_HELIPAD; if (!a || !b) continue;
    const f = mapCurve(a, b, i, a.go);
    if (i < from) { c.strokeStyle = '#b03a2e'; c.lineWidth = 3; c.setLineDash([9, 6]); mapPath(c, f, 0, 1); }
    else if (i > from) { c.strokeStyle = 'rgba(90,70,50,0.35)'; c.lineWidth = 2; c.setLineDash([3, 7]); mapPath(c, f, 0, 1); }
  }
  const A = at(from), B = at(from + 1), cur = mapCurve(A, B, from, A.go);
  const u = ease(clamp((t - MAP_DRAW[0]) / (MAP_DRAW[1] - MAP_DRAW[0]), 0, 1));
  if (u > 0) { c.strokeStyle = '#d0302a'; c.lineWidth = 3.6; c.setLineDash([9, 6]); mapPath(c, cur, 0, u); }
  c.setLineDash([]); c.lineCap = 'butt';
  // The places: done ones get a red cross, the next one is circled, the ones after are question marks.
  for (const { i, s } of stops) {
    const done = i <= from, next = i === from + 1;
    c.save(); c.translate(s.x, s.y);
    c.globalAlpha = open * (done || next ? 1 : 0.4);
    mapIcon(c, s.icon);
    if (done) { c.strokeStyle = 'rgba(190,40,30,0.85)'; c.lineWidth = 2.6; c.beginPath(); c.moveTo(-9, -9); c.lineTo(9, 9); c.moveTo(9, -9); c.lineTo(-9, 9); c.stroke(); }
    if (next && t >= MAP_DRAW[1]) {
      const k = (t - MAP_DRAW[1]) * 3;
      c.strokeStyle = '#d0302a'; c.lineWidth = 2.6; c.beginPath(); c.ellipse(0, 0, 17 + Math.sin(k) * 1.5, 15 + Math.sin(k) * 1.5, 0, 0, Math.PI * 2); c.stroke();
    }
    c.restore();
    c.globalAlpha = open;
    if (done || next) text(c, `${i + 1}. ${LEVELS[i].name}`, s.x, s.y + 20, { size: 9, color: next ? '#a0302a' : '#4a3420', stroke: 'rgba(234,217,171,0.9)', lw: 3 });
    else text(c, '?', s.x + 13, s.y - 10, { size: 11, color: 'rgba(74,52,32,0.55)' });
  }
  c.save(); c.translate(MAP_HELIPAD.x, MAP_HELIPAD.y); c.globalAlpha = open * 0.55; mapIcon(c, 'helipad'); c.restore();
  c.globalAlpha = open;
  text(c, 'RESCUE', MAP_HELIPAD.x, MAP_HELIPAD.y + 20, { size: 8, color: 'rgba(74,52,32,0.7)', stroke: 'rgba(234,217,171,0.9)', lw: 3 });
  // You, travelling along the new part of the route (walking, or in whatever you found).
  if (t >= MAP_DRAW[0] - 0.3) {
    const p = cur(u), q = cur(Math.min(1, u + 0.02)), face = q.x >= p.x || u >= 1 ? 1 : -1;
    // it ends up parked just above the next place, so it doesn't hide that place's picture
    c.save(); c.translate(p.x - 20 * u, p.y - 4 - 16 * u + Math.sin(t * 9) * (u < 1 ? 1.2 : 0)); c.scale(face * 1.25, 1.25);
    mapIcon(c, A.go);
    c.restore();
  }
  c.restore();
  // The story, along the bottom.
  const a = clamp((t - 0.5) / 0.5, 0, 1);
  c.globalAlpha = a;
  fillRR(c, 28, 424, W - 56, 98, 12, 'rgba(18,10,26,0.86)');
  c.strokeStyle = 'rgba(255,210,63,0.35)'; c.lineWidth = 1.5; rr(c, 28, 424, W - 56, 98, 12); c.stroke();
  text(c, `DAY ${from + 2}`, 48, 446, { size: 22, font: SPOOKY, color: '#ff6a5a', align: 'left' });
  text(c, `LEVEL ${from + 1} BEATEN!   NEXT: LEVEL ${from + 2}, ${LEVELS[from + 1].name.toUpperCase()}`, 140, 446, { size: 13, color: '#FFD23F', align: 'left' });
  c.font = "15px 'Rubik', Arial, sans-serif";
  mapWrap(c, A.story, W - 110).slice(0, 2).forEach((ln, k) => text(c, ln, 48, 474 + k * 21, { size: 15, font: "'Rubik', Arial, sans-serif", color: '#f2ecff', align: 'left' }));
  const left = clamp(1 - t / MAP_TIME, 0, 1);
  fillRR(c, W - 178, 506, 136, 5, 2.5, 'rgba(255,255,255,0.12)'); fillRR(c, W - 178, 506, 136 * left, 5, 2.5, 'rgba(255,210,63,0.7)');
  text(c, Net.isGuest ? 'The host goes on...' : IS_TOUCH ? 'Tap to go on' : 'Any key to go on', W - 186, 508, { size: 9, color: '#a99fcc', align: 'right' });
  c.globalAlpha = 1;
}
