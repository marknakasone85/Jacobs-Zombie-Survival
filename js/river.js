'use strict';
// River Escape: the speedboat level, on a river at dusk (it hooks into THEMES like js/themes.js).
// A level with  water: true  has the zombies wading: the front layer draws the water over the bottom WATER pixels
// of everything standing in it (so nothing's hit area changes), the boats float on it (js/vehicles.js), and
// zombies wade a little slower (js/zombies.js). The river ends at a dam. Old Whiskers, a giant zombie catfish, is the boss.
// Platforms: dock (a wooden pier on posts), raft (a log raft) and wreck (an upside-down fishing boat).

const WATER = 34;   // how deep the water is: it's drawn over the bottom WATER pixels of everything in it
const RIVER_SIGNS = [['NO WAKE ZONE', '#ffd23f'], ['BAIT & TACKLE', '#e8e0c8'], ['DAM  2 MI  >>>', '#7CFC4A'], ['NO SWIMMING!', '#ff6a5a'], ['DAM  1 MI  >>>', '#7CFC4A'], ['GATOR CROSSING', '#ffd23f']];

// A splash of water (when a boat lands, or Old Whiskers jumps back in).
function splash(x, n = 12) {
  sparks(x, GROUND - WATER, n, -Math.PI / 2, 1.1, '#cfeeff', 420);
  ring(x, GROUND - WATER + 2, 34 + n * 2, '#cfeeff', 0.35);
}

THEMES.river = {
  fog: [255, 170, 140, 0.07],
  bg(bg, L, r) {
    bg.trees = []; for (let x = -80; x < L.worldW * 0.4 + W + 200; x += 22 + r() * 26) bg.trees.push({ x, h: 34 + r() * 46, w: 16 + r() * 16, pine: r() < 0.5 });
    bg.houses = []; for (let x = 260; x < L.worldW * 0.4 + W; x += 300 + r() * 320) bg.houses.push({ x, w: 34 + r() * 26, h: 22 + r() * 14, lit: r() < 0.6 });
    bg.reeds = []; for (let x = 60; x < L.worldW; x += 90 + r() * 260) bg.reeds.push({ x, n: 4 + Math.floor(r() * 5) });
    bg.signs = []; for (let x = 700, i = 0; x < L.worldW - 700; x += 1250 + r() * 400, i++) bg.signs.push({ x, i });
    bg.junk = []; for (let x = 420; x < L.worldW - 300; x += 330 + r() * 380) bg.junk.push({ x, k: Math.floor(r() * 4) });
  },
  backdrop(c, L, camX, bg) {
    const g = c.createLinearGradient(0, 0, 0, 330);
    g.addColorStop(0, '#231c4a'); g.addColorStop(0.45, '#6a3f78'); g.addColorStop(0.8, '#d8705e'); g.addColorStop(1, '#f6a25c');
    c.fillStyle = g; c.fillRect(0, 0, W, 332);
    drawStars(c, 0.25);
    const sx = 640 - camX * 0.02, sy = 300;   // the sun going down behind the far bank
    glow(c, sx, sy, 220, '255,190,110', 0.55);
    circle(c, sx, sy, 50, '#ffd27a');
    c.fillStyle = 'rgba(90,50,90,0.55)';   // hills far away
    c.beginPath(); c.moveTo(0, 312);
    for (let x = 0; x <= W; x += 24) c.lineTo(x, 300 - Math.abs(Math.sin((x + camX * 0.1) * 0.006)) * 46 - Math.sin((x + camX * 0.1) * 0.017) * 8);
    c.lineTo(W, 330); c.lineTo(0, 330); c.fill();
    const off = camX * 0.4;   // the far bank: woods and little houses, some with a light on
    c.fillStyle = '#1f2a2a'; c.fillRect(0, 318, W, 16);
    for (const h of bg.houses) {
      const x = h.x - off; if (x < -80 || x > W + 80) continue;
      c.fillStyle = '#2a2430'; c.fillRect(x, 320 - h.h, h.w, h.h); poly(c, [x - 4, 320 - h.h, x + h.w / 2, 306 - h.h, x + h.w + 4, 320 - h.h]);
      if (h.lit) { c.fillStyle = '#ffcf6a'; c.fillRect(x + 6, 326 - h.h, 6, 6); c.fillRect(x + h.w - 13, 326 - h.h, 6, 6); }
    }
    for (const t of bg.trees) {
      const x = t.x - off; if (x < -40 || x > W + 40) continue;
      c.fillStyle = t.pine ? '#1c2a28' : '#22302a';
      if (t.pine) poly(c, [x - t.w / 2, 324, x, 324 - t.h, x + t.w / 2, 324]);
      else { circle(c, x, 324 - t.h * 0.6, t.w * 0.7); c.fillRect(x - 2, 324 - t.h * 0.4, 4, t.h * 0.4); }
    }
    // The river itself, all the way to the far bank: the sky and the sun reflected in it, and ripples drifting by.
    const rg = c.createLinearGradient(0, 332, 0, GROUND);
    rg.addColorStop(0, '#c87a6a'); rg.addColorStop(0.35, '#5a5a7a'); rg.addColorStop(1, '#1f4a56');
    c.fillStyle = rg; c.fillRect(0, 332, W, GROUND - 332);
    c.fillStyle = 'rgba(255,210,130,0.45)';
    for (let i = 0; i < 14; i++) { const y = 336 + i * 9, w = 70 - i * 3.5 + Math.sin(G.t * 2 + i) * 8; c.fillRect(sx - w / 2 + Math.sin(G.t * 1.3 + i * 2) * 4, y, w, 2); }
    c.fillStyle = 'rgba(220,235,255,0.16)';
    for (let i = 0; i < 26; i++) { const y = 340 + (i % 13) * 10 + (i > 12 ? 5 : 0), x = ((hash(i) * 2000 - camX * (0.3 + y / GROUND * 0.4) - G.t * 14) % (W + 100) + W + 100) % (W + 100) - 50; c.fillRect(x, y, 20 + hash(i + 9) * 30, 1.5); }
  },
  back(c, L, camX, bg, x0, x1, vis) {
    for (const s of bg.signs) if (vis(s.x, 90)) {   // signs on posts sticking out of the water
      const [str, col] = RIVER_SIGNS[s.i % RIVER_SIGNS.length];
      c.fillStyle = '#4a3a2a'; c.fillRect(s.x - 3, GROUND - 170, 6, 170);
      fillRR(c, s.x - 66, GROUND - 200, 132, 30, 3, '#2c2a24'); c.strokeStyle = col; c.lineWidth = 2; rr(c, s.x - 63, GROUND - 197, 126, 24, 2); c.stroke();
      text(c, str, s.x, GROUND - 184, { size: 11, color: col });
    }
    for (const r of bg.reeds) if (vis(r.x, 40)) {   // reeds and cattails
      c.strokeStyle = '#3a5a32'; c.lineWidth = 2;
      for (let k = 0; k < r.n; k++) {
        const x = r.x + k * 7 - r.n * 3.5, h = 50 + hash(r.x + k) * 50, sw = Math.sin(G.t * 1.5 + x * 0.05) * 4;
        c.beginPath(); c.moveTo(x, GROUND - 10); c.quadraticCurveTo(x + sw * 0.5, GROUND - h / 2, x + sw, GROUND - h); c.stroke();
        if (k % 2) fillRR(c, x + sw - 2.5, GROUND - h - 2, 5, 14, 2.5, '#6a4a2a');
      }
    }
    for (const j of bg.junk) if (vis(j.x, 40)) {   // things floating down the river
      const y = GROUND - WATER + Math.sin(G.t * 2 + j.x) * 2, x = j.x + Math.sin(G.t * 0.4 + j.x) * 10;
      c.save(); c.translate(x, y); c.rotate(Math.sin(G.t + j.x) * 0.1);
      if (j.k === 0) { c.fillStyle = '#18181c'; c.beginPath(); c.ellipse(0, 0, 18, 7, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#34343c'; c.beginPath(); c.ellipse(0, -1, 8, 3, 0, 0, Math.PI * 2); c.fill(); }   // a tyre
      else if (j.k === 1) { fillRR(c, -14, -12, 28, 14, 2, '#8a6a3a'); c.strokeStyle = '#5a4022'; c.lineWidth = 1.5; c.strokeRect(-14, -12, 28, 14); }   // a crate
      else if (j.k === 2) { fillRR(c, -11, -5, 18, 8, 4, 'rgba(140,210,170,0.85)'); c.fillRect(7, -3, 6, 4); }   // a bottle
      else { c.fillStyle = '#ffd23f'; c.beginPath(); c.ellipse(0, -2, 9, 6, 0, 0, Math.PI * 2); c.fill(); circle(c, 6, -8, 4.5); poly(c, [10, -9, 15, -7, 10, -6], '#ff8a1a'); circle(c, 7, -9, 1, '#1a1a1a'); }   // the rubber duck from the sewer!
      c.restore();
    }
    const dx = L.worldW - 40;   // the dam at the end of the river
    if (x1 > dx - 40) {
      c.fillStyle = '#8a8478'; c.fillRect(dx, 120, 400, GROUND - 120);
      c.fillStyle = '#9a948a'; c.fillRect(dx, 120, 400, 10);
      c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 2; c.beginPath(); for (let y = 160; y < GROUND; y += 40) { c.moveTo(dx, y); c.lineTo(dx + 400, y); } c.stroke();
      text(c, 'DAM', dx + 120, 200, { size: 40, color: 'rgba(40,36,30,0.6)', align: 'left' });
      c.fillStyle = '#4a4438'; c.fillRect(dx - 30, 100, 40, 24);   // the stairs up to the road (and the truck)
      for (let k = 0; k < 6; k++) c.fillRect(dx - 30 + k * 4, 124 + k * 16, 40 - k * 4, 4);
    }
  },
  front(c, L, camX) {
    // The water, over the legs of everything standing in it, with a wavy shiny edge, foam and sparkles.
    const x0 = camX - 30, x1 = camX + W + 30, top = GROUND - WATER;
    const wave = x => top + Math.sin(x * 0.045 + G.t * 2.2) * 2 + Math.sin(x * 0.013 - G.t * 1.3) * 1.5;
    const wg = c.createLinearGradient(0, top, 0, H);
    wg.addColorStop(0, 'rgba(46,120,138,0.74)'); wg.addColorStop(0.3, 'rgba(26,82,100,0.88)'); wg.addColorStop(1, 'rgba(12,40,56,0.97)');
    c.fillStyle = wg; c.beginPath(); c.moveTo(x0, H);
    for (let x = x0; x <= x1; x += 12) c.lineTo(x, wave(x));
    c.lineTo(x1, H); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(210,240,255,0.55)'; c.lineWidth = 2; c.beginPath();
    for (let x = x0; x <= x1; x += 12) { if (x === x0) c.moveTo(x, wave(x)); else c.lineTo(x, wave(x)); }
    c.stroke();
    c.fillStyle = 'rgba(220,245,255,0.35)';
    for (let x = Math.floor(x0 / 60) * 60; x < x1; x += 60) { const k = hash(x); c.fillRect(x + ((G.t * 26 + k * 60) % 60), top + 10 + k * 40, 10 + k * 18, 1.6); }
    c.fillStyle = 'rgba(255,240,200,0.6)';   // sparkles of the sunset on the water
    for (let i = 0; i < 12; i++) { const x = camX + hash(i * 5 + Math.floor(G.t * 1.5 + i)) * W, y = top + 4 + hash(i * 3) * 30; if (Math.sin(G.t * 6 + i * 2) > 0.6) c.fillRect(x, y, 3, 1.4); }
  },
};

// ---- Platforms -----------------------------------------------------------------------
Object.assign(PLATFORM_TOP, { dock: 74, raft: 44, wreck: 60 });
Object.assign(PLATFORM_ART, {
  dock(c, p) {   // a wooden pier on posts, with a lantern and a fishing rod left behind
    const x = p.x, w = p.w, t = p.top;
    c.fillStyle = '#3a2a1c'; for (let px = x + 8; px < x + w; px += 46) c.fillRect(px, t + 6, 9, GROUND - t - 6);
    c.strokeStyle = '#3a2a1c'; c.lineWidth = 3; c.beginPath(); for (let px = x + 8; px < x + w - 46; px += 46) { c.moveTo(px + 9, t + 12); c.lineTo(px + 46, GROUND - 20); } c.stroke();
    fillRR(c, x, t, w, 11, 2, '#8a6a42');
    c.fillStyle = '#6a5032'; for (let px = x + 14; px < x + w; px += 16) c.fillRect(px, t, 1.5, 11);
    c.fillStyle = 'rgba(255,230,180,0.2)'; c.fillRect(x, t, w, 2);
    c.fillStyle = '#3a2a1c'; c.fillRect(x + w - 16, t - 40, 4, 40);   // a lantern on a post
    fillRR(c, x + w - 21, t - 54, 14, 16, 3, '#2a2a2a');
    circle(c, x + w - 14, t - 46, 4, Math.sin(G.t * 9 + x) > -0.85 ? '#ffd27a' : '#a87a3a');
    c.strokeStyle = '#2a2a2a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + 24, t); c.lineTo(x - 22, t - 60); c.stroke();   // a fishing rod
    c.strokeStyle = 'rgba(230,230,230,0.6)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x - 22, t - 60); c.quadraticCurveTo(x - 30, t, x - 34, GROUND - WATER); c.stroke();
  },
  raft(c, p) {   // logs tied together with rope, and a barrel on it
    const x = p.x, w = p.w, t = p.top;
    for (let k = 0; k < 3; k++) { const y = t + 4 + k * 8; fillRR(c, x - 4 + k * 3, y, w + 8 - k * 6, 10, 5, k % 2 ? '#7a5634' : '#8a6440'); c.fillStyle = '#c8a070'; circle(c, x - 1 + k * 3, y + 5, 4); circle(c, x + w + 1 - k * 3, y + 5, 4); }
    c.fillStyle = '#d8c8a0'; for (const rx of [x + 16, x + w - 22]) c.fillRect(rx, t + 2, 5, 26);
    c.fillStyle = '#5a7a8a'; c.fillRect(x + w * 0.45, t + 6, 3, GROUND - t);   // the pole it's tied to
  },
  wreck(c, p) {   // a fishing boat lying upside down, covered in barnacles and weed
    const x = p.x, w = p.w, t = p.top;
    c.fillStyle = '#c8c0b0'; c.beginPath(); c.moveTo(x - 6, GROUND); c.quadraticCurveTo(x, t - 4, x + w * 0.5, t); c.quadraticCurveTo(x + w, t - 4, x + w + 10, GROUND); c.closePath(); c.fill();
    c.fillStyle = '#2f6a8a'; c.beginPath(); c.moveTo(x - 2, GROUND - 22); c.quadraticCurveTo(x + w * 0.5, GROUND - 36, x + w + 6, GROUND - 22); c.lineTo(x + w + 8, GROUND - 14); c.quadraticCurveTo(x + w * 0.5, GROUND - 28, x - 4, GROUND - 14); c.fill();
    c.fillStyle = '#8a8070'; c.fillRect(x + 10, t + 1, w - 20, 5);   // the keel on top
    c.fillStyle = 'rgba(70,110,60,0.8)'; for (let k = 0; k < 7; k++) circle(c, x + 14 + hash(x + k) * (w - 28), t + 14 + hash(k * 7 + x) * 18, 3 + hash(k + x) * 3);
    c.fillStyle = '#e8e0d0'; for (let k = 0; k < 9; k++) circle(c, x + 10 + hash(x * 3 + k) * (w - 20), t + 10 + hash(k * 5 + x) * 24, 1.6);
  },
});

// ---- Old Whiskers, the giant zombie catfish (body 'catfish', drawn by drawAnimal) ----------
// About 60 units tall at scale 1, nose to the right. Pose 1 = mouth wide open, about to spit out junk.
function drawCatfish(c, z, col, atk) {
  const open = z.pose === 1 ? 1 : atk, wag = Math.sin(G.t * 7 + z.phase) * 0.18, air = !z.onGround;
  if (air) c.rotate(clamp((z.vy || 0) / 1600, -0.45, 0.45));   // nose up as it leaps, nose down as it dives back in
  c.save(); c.translate(-58, -28); c.rotate(wag);   // the tail
  poly(c, [0, 0, -30, -26, -22, 0, -30, 26], col.dark); c.restore();
  poly(c, [-20, -50, 4, -66, 18, -50], col.dark);   // the fin on its back, with a rip in it
  poly(c, [0, -58, 6, -52, 0, -52], 'rgba(0,0,0,0.35)');
  c.fillStyle = col.fur; c.beginPath(); c.ellipse(-6, -28, 58, 28, 0, 0, Math.PI * 2); c.fill();   // the body
  c.fillStyle = col.two; c.beginPath(); c.ellipse(-4, -14, 46, 13, 0, 0, Math.PI); c.fill();        // pale belly
  c.fillStyle = col.dark; for (const [sx, sy, r] of [[-30, -38, 7], [-12, -44, 5], [-40, -24, 5], [10, -38, 4]]) circle(c, sx, sy, r);   // rotten spots
  c.strokeStyle = col.fl ? '#ffffff' : '#e8e0c8'; c.lineWidth = 1.8;   // bones showing through near the tail
  c.beginPath(); for (let k = 0; k < 3; k++) { c.moveTo(-44 + k * 7, -38); c.lineTo(-48 + k * 7, -18); } c.stroke();
  // The big head and the mouth (open when it's about to spit, or bite)
  c.fillStyle = col.fur; c.beginPath(); c.ellipse(36, -28, 26, 24, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#2a0f12'; c.beginPath(); c.ellipse(56, -22 + open * 4, 10, 4 + open * 11, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#e8e0c8'; for (let k = 0; k < 4; k++) poly(c, [50 + k * 3, -26 - open * 6, 51.5 + k * 3, -21 - open * 6, 53 + k * 3, -26 - open * 6]);
  c.strokeStyle = '#3a3a3a'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(58, -18); c.quadraticCurveTo(64, -10, 60, -4); c.stroke();   // a fishing hook stuck in its lip...
  c.strokeStyle = 'rgba(230,230,230,0.55)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(60, -4); c.quadraticCurveTo(70, 10, 64, 30); c.stroke();   // ...with the line still on it
  c.strokeStyle = col.dark; c.lineWidth = 2.4; c.lineCap = 'round';   // the whiskers, swaying
  for (const [y, len, s] of [[-30, 40, 1], [-26, 46, -1], [-20, 30, 1]]) {
    const sw = Math.sin(G.t * 3 + y + z.phase) * 6;
    c.beginPath(); c.moveTo(52, y); c.quadraticCurveTo(52 + len * 0.5, y + 10 * s + sw, 52 + len, y + 18 * s + sw * 1.5); c.stroke();
  }
  c.lineCap = 'butt';
  if (!z.dead) { circle(c, 40, -38, 6.5, '#f4f0dc'); circle(c, 41, -38, 3.2, z.eye); circle(c, 41, -38, 1.4, '#1a1a1a'); }
  else { c.strokeStyle = '#1a1a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(36, -42); c.lineTo(44, -34); c.moveTo(44, -42); c.lineTo(36, -34); c.stroke(); }
  poly(c, [4, -12, 18, -2, 22, -14], col.dark);   // a side fin
}
