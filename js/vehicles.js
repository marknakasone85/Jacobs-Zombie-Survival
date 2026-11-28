'use strict';
// Vehicles: a level with  vehicle: 'truck'  (Highway Escape), 'heli' (Sky Escape) or 'boat' (River Escape) in js/levels.js.
// p.veh = 'truck', 'heli' or 'boat', p.vface = which way it faces, p.facing = which way you aim.
//
// TRUCKS: every player drives their own pickup truck and stands in the back with all their guns:
//   left/right  drive (the truck turns round when you change direction)   jump  the truck hops
//   down  drop off a wreck   fire  shoot at zombies in front OR behind (auto-aim looks both ways)
// Driving into zombies runs them over: the faster you go, the harder they fly. Big ones and bosses
// stop the truck dead, so shoot those. Driving into a barrel sets it off!
//
// HELICOPTERS: every player flies their own helicopter and stands in its open side door:
//   left/right  fly   jump  go up   down  go down   (let go and it hovers)   fire  shoot, in front, behind or straight down
// Fly low and fast to chop zombies (and crows) with the rotor. Big ones knock you back.
//
// BOATS: every player drives their own speedboat on the river and stands behind its windshield:
//   left/right  drive (it glides on when you let go)   jump  hop over a wave   fire  shoot in front OR behind
// Ram the zombies wading in the water! Bites rock a truck or a boat but don't throw it (rocked, VEHICLE_HIT).
// Also here: the highway's backgrounds (THEMES.highway).


const TRUCK = {
  scale: 1.15,        // how much bigger than the first truck it's drawn
  w: 136, h: 115,     // size (the zombies bite the truck, and you)
  bed: 34,            // how high the truck bed is: you stand on it
  max: 640,           // top speed (walking is 270)
  accel: 1000, brake: 1900, roll: 380,  // speeding up, braking, and slowing down when you let go
  jump: 660,          // hop
  ram: 130,           // the slowest speed that still runs zombies over
};
const HELI = {
  w: 110, h: 84,      // size of the cabin (zombies have to touch it to bite)
  max: 430, accel: 900, drag: 500,   // flying sideways
  climb: 900, maxVy: 330,            // going up and down
  top: 96,            // how high you can go
  hover: 160,         // how high you start
  ram: 200,           // the slowest speed that still chops zombies
};
const BOAT = {
  w: 150, h: 92,      // size (the zombies bite the boat, and you)
  bed: 40,            // how high the deck is: you stand on it, above the water (WATER, js/river.js)
  max: 560, accel: 720, brake: 1300, glide: 210,   // a boat glides on when you let go
  jump: 520,          // hop over a wave
  ram: 150,           // the slowest speed that still rams zombies
};
const TRUCK_COLS = ['#c8372b', '#2f6fd8', '#3aa860', '#e8a020'];   // one color for each player
// A bite on a truck or a boat: it's armored, so you only get VEHICLE_HIT of the damage, and it isn't thrown
// into the air (it used to bounce and lose all its speed on every bite). It just gets a small push and a wobble.
const VEHICLE_HIT = 0.6;
function rocked(p, dir, knock) {
  p.vx += dir * 60 * Math.min(knock, 1.5);
  p.rock = 1;   // the wobble (drawTruck, drawBoat)
}
// Where you stand: dx = how far back from the middle (in the truck bed, or the helicopter's door), up = how high your feet are.
const RIDE = { truck: { dx: -25, up: TRUCK.bed }, heli: { dx: -4, up: 16 }, boat: { dx: -16, up: BOAT.bed } };
const riderX = p => p.x + (p.vface || 1) * RIDE[p.veh].dx;
const riderUp = p => RIDE[p.veh].up;

function enterVehicle(p, kind) {
  const V = kind === 'heli' ? HELI : kind === 'boat' ? BOAT : TRUCK;
  p.veh = kind === 'heli' || kind === 'boat' ? kind : 'truck'; p.vface = p.facing || 1; p.w = V.w; p.h = V.h;
  if (p.veh === 'heli') { p.y = p.prevY = GROUND - HELI.hover; p.onGround = false; }
}

function driveTruck(p, dt) {
  p.rock = Math.max(0, (p.rock || 0) - dt * 3);
  const move = (held(p, 'right') ? 1 : 0) - (held(p, 'left') ? 1 : 0);
  if (move) {
    p.vx += move * (p.vx * move < 0 ? TRUCK.brake : TRUCK.accel) * dt * (p.onGround ? 1 : 0.4);
    p.vface = move;
  } else if (p.onGround) p.vx = approach(p.vx, 0, TRUCK.roll * dt);
  p.vx = clamp(p.vx, -TRUCK.max, TRUCK.max);
  p.coyote = p.onGround ? 0.09 : p.coyote - dt;
  p.jumpBuf -= dt;
  if (p.jumpBuf > 0 && p.coyote > 0) {
    p.vy = -TRUCK.jump; p.onGround = false; p.coyote = 0; p.jumpBuf = 0;
    dust(p.x - 40, p.y, 4); dust(p.x + 40, p.y, 4); Sound.play('jump', p.x);
  }
  if (held(p, 'down') && p.onGround && p.onPlat) { p.dropT = 0.25; p.onGround = false; p.onPlat = null; }
  p.dropT -= dt;
  p.vy = Math.min(p.vy + GRAV * dt, 1400);
  const lo = 70, hi = G.level.worldW - 70;
  p.x += p.vx * dt;
  if (p.x < lo || p.x > hi) { p.x = clamp(p.x, lo, hi); p.vx = 0; }
  p.prevY = p.y; p.y += p.vy * dt;
  const wasGround = p.onGround, fall = p.vy;
  land(p);
  if (p.onGround && !wasGround && fall > 500) { dust(p.x - 40, p.y, 5); dust(p.x + 40, p.y, 5); Sound.play('land', p.x); G.shake = Math.max(G.shake, 4); }
  p.walkT += dt * p.vx / 15;   // the wheels turning
  if (p.onGround && Math.abs(p.vx) > 300 && Math.random() < dt * 8) dust(p.x - p.vface * 55, p.y, 1, '#8a8496');
  ramZombies(p);
}
function flyHeli(p, dt) {
  const move = (held(p, 'right') ? 1 : 0) - (held(p, 'left') ? 1 : 0), lift = (held(p, 'jump') ? 1 : 0) - (held(p, 'down') ? 1 : 0);
  if (move) { p.vx += move * HELI.accel * dt; p.vface = move; } else p.vx = approach(p.vx, 0, HELI.drag * dt);
  p.vx = clamp(p.vx, -HELI.max, HELI.max);
  p.vy = approach(p.vy, lift ? -lift * HELI.maxVy : Math.sin(G.t * 2.5 + p.id) * 14, HELI.climb * dt);   // let go and it hovers, bobbing a little
  const lo = 70, hi = G.level.worldW - 70;
  p.x += p.vx * dt;
  if (p.x < lo || p.x > hi) { p.x = clamp(p.x, lo, hi); p.vx = 0; }
  p.prevY = p.y; p.y += p.vy * dt;
  if (p.y < HELI.top) { p.y = HELI.top; p.vy = Math.max(0, p.vy); }
  p.onGround = p.y >= GROUND; p.onPlat = null;
  if (p.onGround) { p.y = GROUND; p.vy = Math.min(0, p.vy); }
  p.walkT += dt * 40;
  if (p.y > GROUND - 80 && Math.random() < dt * 20) dust(p.x + rand(-50, 50), GROUND, 1, '#c8c0d8');   // the rotor blows the dust up
  ramZombies(p);
}
function driveBoat(p, dt) {
  p.rock = Math.max(0, (p.rock || 0) - dt * 3);
  const move = (held(p, 'right') ? 1 : 0) - (held(p, 'left') ? 1 : 0);
  if (move) { p.vx += move * (p.vx * move < 0 ? BOAT.brake : BOAT.accel) * dt; p.vface = move; }
  else p.vx = approach(p.vx, 0, BOAT.glide * dt);
  p.vx = clamp(p.vx, -BOAT.max, BOAT.max);
  p.jumpBuf -= dt;
  if (p.jumpBuf > 0 && p.onGround) { p.vy = -BOAT.jump; p.onGround = false; p.jumpBuf = 0; splash(p.x - p.vface * 40, 8); Sound.play('jump', p.x); }
  p.vy = Math.min(p.vy + GRAV * dt, 1400);
  const lo = 70, hi = G.level.worldW - 70;
  p.x += p.vx * dt;
  if (p.x < lo || p.x > hi) { p.x = clamp(p.x, lo, hi); p.vx = 0; }
  p.prevY = p.y; p.y += p.vy * dt; p.onPlat = null;   // a boat floats past docks and rafts, it never climbs onto them
  if (p.y >= GROUND) {
    if (!p.onGround && p.vy > 350) { splash(p.x, 16); Sound.play('splash', p.x); G.shake = Math.max(G.shake, 4); }
    p.y = GROUND; p.vy = 0; p.onGround = true;
  } else p.onGround = false;
  p.walkT += dt * 30;   // the propeller
  if (Math.abs(p.vx) > 160 && p.onGround && Math.random() < dt * 16) dust(p.x - p.vface * 74, GROUND - WATER, 1, '#dff4ff');   // the wake
  ramZombies(p);
}
// Run them over (or chop them with the rotor, or ram them with the boat)! Only what's in front, the way you're moving, gets hit.
function ramZombies(p) {
  const heli = p.veh === 'heli', V = heli ? HELI : p.veh === 'boat' ? BOAT : TRUCK, sp = Math.abs(p.vx), dir = Math.sign(p.vx);
  if (sp < V.ram) return;
  for (const z of G.zombies) {
    if (z.dead || (z.T.fly && !heli) || z.ramCd > 0) continue;
    const dx = z.x - p.x;
    if (Math.abs(dx) > V.w / 2 + z.w / 2 - 4 || dx * dir < -10 || z.y < p.y - p.h * 0.6 || z.y - z.h > p.y) continue;
    z.ramCd = 0.45;
    // Bosses stop you like a wall. Big ones (brutes, giants, bears) get plowed out of the way but slow you down.
    // Everything else just goes flying. (Kept under 200 damage so it doesn't freeze the game on every hit.)
    const wall = z.T.boss, big = !wall && z.mass >= 2.5;
    const dmg = heli ? 30 + sp * 0.18 : Math.min(190, 60 + sp * 0.32);
    G.noShield = true;   // a truck smashes right through a riot shield
    hurtZombie(z, dmg, dir * (wall ? 120 : big ? 200 + sp * 0.7 : 300 + sp), wall ? 0 : big ? -150 : -(280 + sp * 0.5), true);
    G.noShield = false;
    goo(z.x, z.y - z.h * 0.5, 8, dir);
    G.shake = Math.max(G.shake, wall ? 9 : big ? 7 : 4);
    Sound.play('thud', z.x);
    if (wall) { p.vx = -dir * 160; return; }   // like driving into a wall: the truck bounces back
    p.vx *= heli ? 0.93 : big ? 0.8 : 0.985;   // a truck keeps its momentum
  }
  for (const b of G.barrels) {
    if (b.gone || b.fly || b.drop > 0 || b.armed) continue;
    if (Math.abs(b.x - p.x) < V.w / 2 + b.w / 2 && (b.x - p.x) * dir > -10 && Math.abs(b.y - p.y) < 40) hitBarrel(b, 99, dir);
  }
}

// ---- Drawing ------------------------------------------------------------------------
// The truck in two layers so you stand inside it: front = false is the inside of the bed (behind you),
// front = true is everything else (in front of your legs).
function drawTruck(c, p, front) {
  const col = p.dead ? '#4a4650' : TRUCK_COLS[p.id % TRUCK_COLS.length], dark = shade(col, -0.32), light = shade(col, 0.18);
  c.save(); c.translate(p.x, p.y + (p.onGround && Math.abs(p.vx) > 200 ? Math.sin(G.t * 30) * 0.8 : 0)); c.scale((p.vface || 1) * TRUCK.scale, TRUCK.scale);
  if (p.rock > 0) c.rotate(Math.sin(G.t * 38) * 0.03 * p.rock);   // rocking after a bite (rocked)
  if (!front) { fillRR(c, -58, -54, 56, 28, 3, shade(col, -0.55)); c.restore(); return; }
  if (!p.dead) {   // headlights shining ahead
    c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,240,180,0.09)';
    c.beginPath(); c.moveTo(60, -44); c.lineTo(250, -78); c.lineTo(250, -8); c.closePath(); c.fill();
    c.globalCompositeOperation = 'source-over';
  }
  fillRR(c, -62, -36, 124, 22, 6, dark);                       // the chassis
  fillRR(c, -60, -54, 60, 30, 4, col);                         // the truck bed's side
  c.fillStyle = light; c.fillRect(-58, -54, 56, 3);
  c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(-56, -46, 23, 14); c.fillRect(-30, -46, 25, 14);   // armor plates
  c.fillStyle = '#c8c8d0'; for (const [rx, ry] of [[-54, -44], [-36, -44], [-54, -35], [-36, -35], [-28, -44], [-8, -44], [-28, -35], [-8, -35]]) c.fillRect(rx, ry, 2, 2);
  fillRR(c, -4, -80, 40, 56, 9, col);                          // the cab
  fillRR(c, 28, -54, 32, 30, 7, col);                          // the hood
  c.fillStyle = light; c.fillRect(30, -54, 26, 3);
  fillRR(c, 4, -74, 26, 19, 4, '#16202c');                     // tinted window with bars
  c.fillStyle = 'rgba(160,210,255,0.25)'; c.fillRect(6, -72, 6, 15);
  c.strokeStyle = '#5a5e68'; c.lineWidth = 2; c.beginPath(); for (const bx of [12, 19, 26]) { c.moveTo(bx, -74); c.lineTo(bx, -55); } c.stroke();
  fillRR(c, 57, -50, 7, 28, 2, '#5a5e68');                     // bull bar with spikes for zombies
  for (const sy of [-46, -37, -28]) poly(c, [64, sy - 3, 74, sy, 64, sy + 3], '#d8dce4');
  circle(c, 58, -46, 3.5, p.dead ? '#555' : '#fff6b0');         // headlight
  fillRR(c, -66, -40, 5, 10, 1.5, '#3a3a40');                  // tail pipe
  const wheel = x => {
    circle(c, x, -16, 16, '#18181c'); circle(c, x, -16, 7.5, '#9a9aa4');
    c.strokeStyle = '#5a5a64'; c.lineWidth = 2; c.beginPath();
    for (let i = 0; i < 4; i++) { const a = (p.walkT || 0) + i * Math.PI / 2; c.moveTo(x, -16); c.lineTo(x + Math.cos(a) * 7, -16 + Math.sin(a) * 7); }
    c.stroke(); circle(c, x, -16, 2.5, '#3a3a40');
  };
  wheel(-36); wheel(38);
  if (p.dead) {   // a wrecked truck smokes
    for (let k = 0; k < 4; k++) { const ph = (G.t * 0.7 + k / 4) % 1; c.globalAlpha = (1 - ph) * 0.5; circle(c, 40 + ph * 10, -60 - ph * 50, 6 + ph * 12, '#3a3640'); }
    c.globalAlpha = 1;
  }
  c.restore();
}

// The player's helicopter, in two layers like the truck: front = false is the whole helicopter with its open door,
// front = true is the door sill in front of your feet.
function drawChopper(c, p, front) {
  const col = p.dead ? '#4a4650' : TRUCK_COLS[p.id % TRUCK_COLS.length], dark = shade(col, -0.32), light = shade(col, 0.2);
  c.save(); c.translate(p.x, p.y); c.scale(p.vface || 1, 1);
  if (front) { fillRR(c, -26, -18, 44, 7, 3, dark); c.restore(); return; }
  fillRR(c, -122, -60, 84, 12, 6, dark);                              // tail boom
  poly(c, [-122, -60, -134, -86, -126, -86, -112, -58], col);         // tail fin
  c.fillStyle = 'rgba(40,40,50,0.6)'; c.beginPath(); c.ellipse(-128, -74, 3, p.dead ? 12 : 14 * Math.abs(Math.sin(G.t * 50)) + 2, 0, 0, Math.PI * 2); c.fill();   // tail rotor
  c.fillStyle = col; c.beginPath(); c.ellipse(0, -46, 52, 34, 0, 0, Math.PI * 2); c.fill();   // body
  c.fillStyle = light; c.fillRect(-40, -34, 76, 4);
  c.fillStyle = '#7ac8ff'; c.beginPath(); c.ellipse(32, -50, 19, 18, 0, 0, Math.PI * 2); c.fill();   // cockpit window
  c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(36, -58, 6, 3, -0.4, 0, Math.PI * 2); c.fill();
  fillRR(c, -24, -76, 40, 60, 8, '#141018');                          // the open door (dark inside)
  c.strokeStyle = '#3a3a40'; c.lineWidth = 3; c.beginPath();          // skids
  c.moveTo(-24, -14); c.lineTo(-28, 0); c.moveTo(22, -14); c.lineTo(26, 0); c.moveTo(-50, 0); c.lineTo(42, 0); c.quadraticCurveTo(50, 0, 52, -5); c.stroke();
  c.fillStyle = '#3a3a40'; c.fillRect(-3, -90, 6, 12);                // rotor mast and spinning blades
  if (!p.dead) { c.fillStyle = 'rgba(200,200,210,0.2)'; c.beginPath(); c.ellipse(0, -90, 118, 6, 0, 0, Math.PI * 2); c.fill(); }
  for (const a of p.dead ? [0.4] : [G.t * 40 + p.id, G.t * 40 + p.id + Math.PI / 2]) { const w = 116 * Math.cos(a); fillRR(c, Math.min(0, w), -92, Math.abs(w), 4, 2, 'rgba(50,50,60,0.85)'); }
  if (p.dead) {   // a crashed helicopter smokes
    for (let k = 0; k < 4; k++) { const ph = (G.t * 0.7 + k / 4) % 1; c.globalAlpha = (1 - ph) * 0.5; circle(c, 10 + ph * 10, -70 - ph * 50, 6 + ph * 12, '#3a3640'); }
    c.globalAlpha = 1;
  }
  c.restore();
}

// The player's speedboat, in two layers like the truck: front = false is the deck behind you,
// front = true is the hull, the windshield and the outboard motor. The keel is under the water (WATER, js/river.js).
function drawBoat(c, p, front) {
  const col = p.dead ? '#4a4650' : TRUCK_COLS[p.id % TRUCK_COLS.length], dark = shade(col, -0.32), light = shade(col, 0.2);
  const bob = p.onGround ? Math.sin(G.t * 3.2 + p.id) * 2 : 0;
  const tilt = (p.onGround ? Math.sin(G.t * 2.1 + p.id) * 0.02 - clamp(Math.abs(p.vx) / BOAT.max, 0, 1) * 0.05 : clamp(-(p.vy || 0) / 2600, -0.12, 0.12))   // the bow lifts when it goes fast
    + (p.rock > 0 ? Math.sin(G.t * 38) * 0.03 * p.rock : 0);
  c.save(); c.translate(p.x, p.y + bob); c.scale(p.vface || 1, 1); c.rotate(tilt);
  if (!front) { fillRR(c, -64, -62, 118, 9, 4, shade(col, -0.55)); c.restore(); return; }
  c.fillStyle = col; c.beginPath();                                    // the hull
  c.moveTo(-70, -60); c.lineTo(56, -60); c.quadraticCurveTo(78, -60, 88, -70); c.quadraticCurveTo(76, -22, 44, 0); c.lineTo(-62, 0); c.closePath(); c.fill();
  c.fillStyle = '#f4f2ec'; c.beginPath(); c.moveTo(-70, -52); c.lineTo(66, -52); c.quadraticCurveTo(76, -50, 82, -56); c.lineTo(80, -48); c.quadraticCurveTo(72, -44, 64, -45); c.lineTo(-69, -45); c.closePath(); c.fill();   // white stripe
  c.fillStyle = dark; c.beginPath(); c.moveTo(-64, -18); c.lineTo(58, -18); c.quadraticCurveTo(50, -6, 44, 0); c.lineTo(-62, 0); c.closePath(); c.fill();   // the bottom, under water
  c.fillStyle = light; c.fillRect(-68, -60, 122, 3);
  for (const fx of [-36, 10]) { c.fillStyle = '#1c1c22'; c.beginPath(); c.ellipse(fx, -54, 7, 4, 0, 0, Math.PI * 2); c.fill(); }   // bumpers
  c.fillStyle = 'rgba(170,220,255,0.5)'; poly(c, [6, -60, 20, -82, 32, -82, 30, -60]);   // the windshield
  c.strokeStyle = '#2a2a30'; c.lineWidth = 2; c.beginPath(); c.moveTo(6, -60); c.lineTo(20, -82); c.lineTo(32, -82); c.lineTo(30, -60); c.stroke();
  fillRR(c, -90, -78, 22, 32, 8, '#c8ccd4');                         // the outboard motor: a shiny cowling
  fillRR(c, -90, -60, 22, 12, 3, '#4a4e58');
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(-86, -74, 3, 12);
  c.fillStyle = '#3a3c44'; c.fillRect(-81, -46, 6, 44);
  if (!p.dead) { c.fillStyle = 'rgba(200,230,255,0.45)'; c.beginPath(); c.ellipse(-78, -4, 3, 9 * Math.abs(Math.sin(p.walkT || 0)) + 2, 0, 0, Math.PI * 2); c.fill(); }   // the propeller
  c.fillStyle = '#3a3a40'; c.fillRect(-66, -100, 2, 40);             // a little flag on the back
  poly(c, [-64, -100, -46 + Math.sin(G.t * 8) * 2, -95, -64, -90], col);
  if (p.dead) {   // a sunk boat smokes
    for (let k = 0; k < 4; k++) { const ph = (G.t * 0.7 + k / 4) % 1; c.globalAlpha = (1 - ph) * 0.5; circle(c, -74 + ph * 10, -80 - ph * 50, 6 + ph * 12, '#3a3640'); }
    c.globalAlpha = 1;
  }
  c.restore();
}

// ---- The highway's backgrounds -------------------------------------------------------
// Night, the burning city far behind, light poles, a guard rail, overhead road signs and burnt-out cars.
const HIGHWAY_SIGNS = [['RESCUE ZONE', '8 MI  →'], ['ZOMBIES AHEAD', 'DO NOT STOP'], ['RESCUE ZONE', '4 MI  →'], ['EXIT 13', 'SAFE ZONE  →'], ['HELIPAD', '1 MI  →']];
THEMES.highway = {
  fog: [255, 140, 80, 0.07],
  bg(bg, L, r) {
    bg.far = genCity(r, L.worldW * 0.06 + W + 300, 110, 250);
    bg.fires = []; for (let x = 60; x < L.worldW * 0.06 + W + 300; x += 180 + r() * 260) bg.fires.push({ x, s: 0.6 + r() * 0.8 });
    bg.trees = []; for (let x = -40; x < L.worldW * 0.3 + W + 200; x += 40 + r() * 60) bg.trees.push({ x, h: 30 + r() * 40 });
    bg.wrecks = []; for (let x = 300; x < L.worldW - 200; x += 520 + r() * 520) bg.wrecks.push({ x, col: pickR(r, ['#3a3236', '#2e3440', '#3e3628']), fire: r() < 0.45 });
  },
  backdrop(c, L, camX, bg) {
    const g = c.createLinearGradient(0, 0, 0, GROUND);
    g.addColorStop(0, '#070818'); g.addColorStop(0.55, '#1e1430'); g.addColorStop(0.85, '#5a2430'); g.addColorStop(1, '#a8462a');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    drawStars(c, 0.7);
    const mx = 160 - camX * 0.02; glow(c, mx, 80, 100, '230,230,255', 0.2); circle(c, mx, 80, 26, '#e8e6f4');
    for (const f of bg.fires) {   // the city you're escaping, on fire
      const x = f.x - camX * 0.06; if (x < -200 || x > W + 200) continue;
      glow(c, x, GROUND - 110, 130 * f.s, '255,110,40', 0.3);
      for (let k = 0; k < 3; k++) { const ph = (G.t * 0.08 + k / 3 + f.x) % 1; c.globalAlpha = (1 - ph) * 0.35; circle(c, x + ph * 40, GROUND - 160 - ph * 160, (16 + ph * 40) * f.s, '#1a1218'); }
      c.globalAlpha = 1;
    }
    drawCityLayer(c, bg.far, camX * 0.06, '#120c1c', ['rgba(255,150,90,0.35)', 'rgba(255,210,140,0.5)'], 5, 7);
    ridge(c, camX, 0.18, GROUND - 52, 12, 0.012, '#160f20', 2);
    c.fillStyle = '#100c18';
    for (const t of bg.trees) {   // a dark tree line
      const x = t.x - camX * 0.3; if (x < -40 || x > W + 40) continue;
      poly(c, [x - 12, GROUND - 40, x, GROUND - 40 - t.h, x + 12, GROUND - 40], '#100c18');
    }
  },
  back(c, L, camX, bg, x0, x1, vis) {
    c.fillStyle = '#1a1620'; c.fillRect(x0, GROUND - 40, x1 - x0, 16);   // the far side of the road
    for (const w of bg.wrecks) {   // burnt-out cars on the other side of the barrier
      if (!vis(w.x, 120)) continue;
      fillRR(c, w.x - 40, GROUND - 52, 80, 18, 5, w.col); fillRR(c, w.x - 22, GROUND - 64, 40, 14, 5, w.col);
      c.fillStyle = '#0c0a10'; c.fillRect(w.x - 18, GROUND - 61, 14, 8); c.fillRect(w.x + 1, GROUND - 61, 14, 8);
      circle(c, w.x - 24, GROUND - 34, 8, '#0c0a10'); circle(c, w.x + 24, GROUND - 34, 8, '#0c0a10');
      if (w.fire) { c.globalCompositeOperation = 'lighter'; for (let k = 0; k < 3; k++) flameShape(c, w.x - 10 + k * 10, GROUND - 60, 5, 14 + Math.sin(G.t * 9 + k * 2 + w.x) * 5, 'rgba(255,120,40,0.7)'); c.globalCompositeOperation = 'source-over'; }
    }
    for (let x = Math.floor(x0 / 420) * 420 + 210; x < x1 + 60; x += 420) {   // light poles
      c.fillStyle = '#3a3a46'; c.fillRect(x - 2, GROUND - 210, 4, 186); c.fillRect(x - 2, GROUND - 210, 34, 4);
      fillRR(c, x + 24, GROUND - 212, 16, 6, 2, '#2a2a34');
      c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,220,150,0.06)';
      c.beginPath(); c.moveTo(x + 26, GROUND - 206); c.lineTo(x + 38, GROUND - 206); c.lineTo(x + 90, GROUND - 24); c.lineTo(x - 26, GROUND - 24); c.closePath(); c.fill();
      c.globalCompositeOperation = 'source-over';
      circle(c, x + 32, GROUND - 204, 3, '#ffe6a8');
    }
    for (let i = 0, x = 1100; x < L.worldW - 400; i++, x += 1900) {   // big green signs over the road
      if (!vis(x, 300)) continue;
      c.fillStyle = '#4a4a56'; c.fillRect(x - 4, GROUND - 250, 8, 226); c.fillRect(x + 276, GROUND - 250, 8, 226); c.fillRect(x - 4, GROUND - 250, 288, 8);
      const [a, b] = HIGHWAY_SIGNS[i % HIGHWAY_SIGNS.length];
      fillRR(c, x + 40, GROUND - 244, 200, 56, 6, '#1e6a3a'); c.strokeStyle = '#e8f0e8'; c.lineWidth = 2; rr(c, x + 44, GROUND - 240, 192, 48, 4); c.stroke();
      text(c, a, x + 140, GROUND - 226, { size: 13, color: '#ffffff' }); text(c, b, x + 140, GROUND - 205, { size: 12, color: '#ffffff' });
    }
    c.fillStyle = '#6a6a76';   // the guard rail
    for (let x = Math.floor(x0 / 60) * 60; x < x1; x += 60) c.fillRect(x, GROUND - 40, 4, 18);
    c.fillStyle = '#9a9aa8'; c.fillRect(x0, GROUND - 40, x1 - x0, 5);
    c.fillStyle = '#2a2830'; c.fillRect(x0, GROUND - 24, x1 - x0, H - GROUND + 24);   // the road
    c.fillStyle = '#e8e4d8'; c.fillRect(x0, GROUND - 22, x1 - x0, 2);
    c.fillStyle = '#e8c840'; for (let x = Math.floor(x0 / 90) * 90; x < x1; x += 90) c.fillRect(x, GROUND + 34, 48, 4);   // lane lines
    c.fillStyle = '#1e1c24'; c.fillRect(x0, GROUND + 2, x1 - x0, 3);
  },
};
