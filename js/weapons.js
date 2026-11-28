'use strict';
// All the weapons: how they shoot (or swing), what they cost in the shop, and how they look.
// Ammo is unlimited. Weapons only differ in power, speed and range.
//   cd = seconds between shots   pellets = bullets per shot   spread = how wide they fly (radians)
//   dmg = damage per bullet      life = how long a bullet flies (sets the range)   pierce = zombies a bullet goes through
//   len = barrel length (where bullets come out)   grip = where the other hand holds it (0 = one hand)
//   radius = explosion size   blast = explosion damage (if it's not dmg)   lob = gravity on a lobbed grenade (auto-aim arcs it)
// Melee weapons (kind 'melee') hit everything in front of you:
//   reach = how far   swing = how long the swing takes   lift = how high zombies get knocked   quake = ground shockwave size

const WEAPONS = [
  { id: 'pistol', name: '9mm Pistol', price: 0, desc: 'Your starter pistol. Not great, but it never runs out. Grab coins and buy something better!',
    cd: 0.3, pellets: 1, spread: 0.04, speed: 1250, dmg: 7, life: 0.5, knock: 40, pierce: 1, kind: 'bullet', shake: 1.2, sfx: 'pistol', len: 18, grip: 0, bounds: [-5, 18, -7, 11] },
  // Melee, cheap to deadly (2026-11-28, the owner: "a crappy one like a bat, an intermediate one like the hammer or an axe,
  // and the lightsaber much more damage to crowds"): Bat 25, Sword 80, Fire Axe 150, War Hammer 250, Laser Sword 500.
  // Every swing hits every zombie in reach in front of you. slash/spark = the swing's colours, cuts = goes round riot shields.
  { id: 'bat', name: 'Baseball Bat', price: 25, desc: 'A trusty wooden bat. Not much damage, but every whack sends zombies FLYING. Home run!',
    cd: 0.4, pellets: 1, speed: 0, life: 0, dmg: 24, reach: 66, knock: 480, lift: 300, swing: 0.24, kind: 'melee', shake: 4, sfx: 'bat', hitSfx: 'bonk', homeRun: true, slash: '#f0d8b0', len: 44, grip: 0, bounds: [-9, 46, -5, 5] },
  { id: 'shotgun', name: 'Pump Shotgun', price: 35, desc: 'A trusty pump-action boomstick. A wide blast that knocks zombies back.',
    cd: 0.72, pellets: 7, spread: 0.26, speed: 980, dmg: 8, life: 0.36, knock: 210, pierce: 1, kind: 'pellet', shake: 6, sfx: 'shotgun', len: 34, grip: 18, kick: 70, bounds: [-18, 35, -6, 9] },
  { id: 'smg', name: 'Rapid SMG', price: 50, desc: 'Small and speedy. Sprays bullets super fast.',
    cd: 0.085, pellets: 1, spread: 0.08, speed: 1150, dmg: 7, life: 0.5, knock: 30, pierce: 1, kind: 'bullet', shake: 1.4, sfx: 'smg', len: 24, grip: 0, bounds: [-6, 25, -7, 13] },
  { id: 'sword', name: 'Sword', price: 80, desc: 'A sharp steel sword. Quick slices through every zombie right in front of you.',
    cd: 0.36, pellets: 1, speed: 0, life: 0, dmg: 40, reach: 80, knock: 260, lift: 120, swing: 0.22, kind: 'melee', shake: 3, sfx: 'sword', hitSfx: 'clang', len: 44, grip: 0, bounds: [-7, 47, -7, 7] },
  { id: 'magnum', name: 'Magnum Revolver', price: 90, desc: 'A huge hand cannon. One BANG goes through 2 zombies.',
    cd: 0.42, pellets: 1, spread: 0.01, speed: 2200, dmg: 48, life: 0.45, knock: 240, pierce: 2, kind: 'slug', shake: 6, sfx: 'magnum', len: 26, grip: 0, kick: 50, bounds: [-6, 28, -8, 11] },
  // 2026-11-28 (the owner: "as weak as a handgun" for a 5.56): 30 damage through 2 zombies (it was 15 through 1).
  { id: 'rifle', name: 'Assault Rifle', price: 120, desc: 'Strong, accurate and fast. Its rifle rounds go through 2 zombies. A great all-rounder.',
    cd: 0.12, pellets: 1, spread: 0.03, speed: 1700, dmg: 30, life: 0.6, knock: 70, pierce: 2, kind: 'bullet', shake: 2.2, sfx: 'rifle', len: 37, grip: 18, bounds: [-19, 38, -9, 14] },
  { id: 'axe', name: 'Fire Axe', price: 150, desc: 'A red fire axe with a heavy steel head. Big CHOPS through the zombies in front of you.',
    cd: 0.55, pellets: 1, speed: 0, life: 0, dmg: 80, reach: 84, knock: 340, lift: 180, swing: 0.28, kind: 'melee', shake: 6, sfx: 'axe', hitSfx: 'chop', slash: '#ffd8c8', len: 44, grip: 10, bounds: [-9, 48, -13, 11] },
  { id: 'deagle', name: 'Hand Cannon', price: 180, desc: 'A giant .50 pistol. Every BANG hits super hard and goes through 2 zombies.',
    cd: 0.6, pellets: 1, spread: 0.01, speed: 2400, dmg: 140, life: 0.45, knock: 330, pierce: 2, kind: 'slug', shake: 7, sfx: 'hcannon', len: 26, grip: 0, kick: 90, bounds: [-6, 27, -9, 13] },
  { id: 'bolt', name: 'Bolt-Action Rifle', price: 200, desc: 'A wooden hunting rifle with a scope. Work the bolt, then one big shot that goes through 4 zombies.',
    cd: 1.05, pellets: 1, spread: 0, speed: 3000, dmg: 150, life: 0.62, knock: 280, pierce: 4, kind: 'slug', shake: 5, sfx: 'bolt', len: 50, grip: 22, kick: 30, bounds: [-23, 51, -13, 9] },
  { id: 'hammer', name: 'War Hammer', price: 250, desc: 'Slow but HUGE. Smashes zombies flying, and the shockwave hurts the whole crowd around.',
    cd: 0.8, pellets: 1, speed: 0, life: 0, dmg: 130, reach: 90, knock: 520, lift: 320, swing: 0.32, quake: 160, quakeDmg: 0.5, slash: '#e8d8b0', kind: 'melee', shake: 10, sfx: 'hammer', hitSfx: 'thud', len: 44, grip: 12, bounds: [-9, 48, -13, 13] },
  { id: 'flame', name: 'Flamethrower', price: 300, desc: 'Short range fire that burns through whole crowds.',
    cd: 0.03, pellets: 2, spread: 0.2, speed: 540, dmg: 3, life: 0.42, knock: 10, pierce: 99, kind: 'flame', shake: 0.5, sfx: 'flame', len: 34, grip: 16, bounds: [-16, 38, -7, 13] },
  { id: 'crossbow', name: 'Boom Crossbow', price: 350, desc: 'Fires exploding bolts that arc through the air. KABOOM!',
    cd: 0.75, pellets: 1, spread: 0.01, speed: 1050, dmg: 85, life: 1.3, knock: 320, pierce: 1, kind: 'bolt', radius: 95, shake: 3, sfx: 'crossbow', len: 30, grip: 14, bounds: [-15, 36, -16, 16] },
  // id 'sniper': it was the 200-coin Sniper until the Bolt-Action Rifle came in (saves keep the id).
  { id: 'sniper', name: 'Anti-Materiel Rifle', price: 400, desc: 'The biggest sniper rifle there is. One MASSIVE shot that zips through 8 zombies and takes out a brute in one hit.',
    cd: 0.9, pellets: 1, spread: 0, speed: 3200, dmg: 250, life: 0.7, knock: 360, pierce: 8, kind: 'slug', shake: 7, sfx: 'sniper', len: 54, grip: 24, kick: 40, bounds: [-22, 55, -13, 11] },
  { id: 'rocket', name: 'Rocket Launcher', price: 450, desc: 'KA-BOOM! A huge blast that wrecks every zombie nearby.',
    cd: 1.0, pellets: 1, spread: 0.01, speed: 620, dmg: 320, life: 1.6, knock: 520, pierce: 1, kind: 'rocket', radius: 160, shake: 4, sfx: 'rocket', len: 31, grip: 12, kick: 120, bounds: [-24, 39, -12, 12] },
  { id: 'saber', name: 'Laser Sword', price: 500, desc: 'A humming blade of pure light. Fast slashes with a HUGE reach that cut through whole crowds, riot shields and all.',
    cd: 0.24, pellets: 1, speed: 0, life: 0, dmg: 110, reach: 150, cuts: true, slash: '#7fffa0', spark: '#9fffc0', knock: 200, lift: 100, swing: 0.17, kind: 'melee', shake: 2, sfx: 'saber', hitSfx: 'zap', len: 52, grip: 0, bounds: [-5, 53, -6, 6] },
  { id: 'aa12', name: 'AA-12 Auto Shotgun', price: 550, desc: 'A fully automatic shotgun. Hold fire for a storm of buckshot!',
    cd: 0.2, pellets: 6, spread: 0.2, speed: 1000, dmg: 8, life: 0.34, knock: 130, pierce: 1, kind: 'pellet', shake: 4, sfx: 'aa12', len: 37, grip: 22, kick: 25, bounds: [-18, 38, -10, 16] },
  { id: 'plasma', name: 'Plasma Rifle', price: 600, desc: 'Shoots glowing plasma balls that burn through 3 zombies.',
    cd: 0.15, pellets: 1, spread: 0.04, speed: 1000, dmg: 24, life: 0.75, knock: 90, pierce: 3, kind: 'plasma', shake: 2, sfx: 'plasma', len: 39, grip: 18, bounds: [-17, 41, -10, 12] },
  // 2026-11-28 (the owner: "very weak, is it a 7.62x51?"): real rifle rounds now, through 3 zombies (it was 11 damage through 1).
  // 40 damage a bullet was "a little too unfair", so 30.
  { id: 'minigun', name: 'Minigun', price: 700, desc: 'Six spinning barrels firing 7.62 rifle rounds: every bullet hits hard and goes through 3 zombies. Nothing gets close.',
    cd: 0.05, pellets: 1, spread: 0.09, speed: 1700, dmg: 30, life: 0.5, knock: 70, pierce: 3, kind: 'bullet', shake: 2.2, sfx: 'mini', len: 43, grip: 6, bounds: [-10, 44, -13, 15] },
  { id: 'glauncher', name: 'Grenade Launcher', price: 750, desc: 'Lobs grenades in an arc. They bounce once, then BOOM! It aims the arc for you at the zombie you shoot at.',
    cd: 0.55, pellets: 1, spread: 0.01, speed: 820, dmg: 230, life: 1.6, knock: 420, pierce: 1, kind: 'gl', radius: 135, lob: 1100, shake: 3, sfx: 'glaunch', len: 30, grip: 15, kick: 30, bounds: [-21, 31, -12, 14] },
  { id: 'incin', name: 'Heavy Incinerator', price: 850, desc: 'A monster flamethrower. Twice as far and way hotter. Melts whole hordes!',
    cd: 0.03, pellets: 3, spread: 0.15, speed: 780, dmg: 4, life: 0.62, knock: 18, pierce: 99, kind: 'inferno', shake: 0.8, sfx: 'flame', len: 47, grip: 18, bounds: [-21, 51, -9, 15] },
  // 2026-11-28 (the owner: "expensive and weak... a giant red laser"): 150 a zap (it was 55), right across the screen, a thick beam (beam = half its width).
  { id: 'laser', name: 'Laser Cannon', price: 1000, desc: 'A GIANT red laser beam that burns through EVERY zombie in a line, right across the screen.',
    cd: 0.3, pellets: 1, spread: 0, speed: 0, dmg: 150, life: 0, range: 1500, beam: 12, knock: 160, pierce: 999, kind: 'laser', shake: 5, sfx: 'laser', len: 35, grip: 14, bounds: [-12, 38, -11, 10] },
  { id: 'quad', name: 'Quad Rocket System', price: 1200, desc: 'The ultimate weapon! Four high explosive rockets at once. They fly far, smash through 5 zombies each and end in HUGE explosions.',
    cd: 1.5, pellets: 4, spread: 0.05, speed: 700, dmg: 120, blast: 450, life: 1.0, knock: 330, pierce: 5, kind: 'hrocket', radius: 200, shake: 9, sfx: 'quad', len: 36, grip: 14, kick: 170, bounds: [-16, 38, -21, 16] },
];
const WMAP = Object.assign(Object.create(null), Object.fromEntries(WEAPONS.map(w => [w.id, w])));   // only real guns: names like "constructor" from a friend's device find nothing
const isFlame = kind => kind === 'flame' || kind === 'inferno';   // the flamethrower and the Heavy Incinerator
const wRange = w => (w.kind === 'laser' ? w.range : w.kind === 'melee' ? w.reach : w.speed * w.life);

// Draws a gun pointing right, with the shooting hand at (0, 0).
function drawGun(c, id, t = 0, loaded = true) {
  switch (id) {
    case 'pistol': {   // a plain black 9mm pistol
      poly(c, [-3, 1, 4, 1, 6.5, 10, -0.5, 10], '#1c1c22');               // grip
      fillRR(c, -4, -5, 21, 6, 1.5, '#30323a');                            // slide
      c.fillStyle = '#22232a'; c.fillRect(-2, 0.5, 18, 2.5);              // frame
      c.fillStyle = '#1a1a1e'; for (const x of [-2.5, -1, 0.5]) c.fillRect(x, -4.5, 0.7, 5);   // slide grooves
      c.fillStyle = '#5a5e68'; c.fillRect(5, -5, 11, 1);
      c.fillStyle = '#111'; c.fillRect(15, -6.2, 1.5, 1.4); c.fillRect(-3, -6.2, 2, 1.4);   // sights
      c.strokeStyle = '#26272e'; c.lineWidth = 1.2; c.beginPath(); c.arc(2.5, 3.5, 2.6, 0, Math.PI); c.stroke();   // trigger guard
      break;
    }
    case 'deagle': {   // a huge chrome hand cannon
      poly(c, [-4, 2, 4, 2, 7, 12, -1, 12], '#1c1c22');                  // grip
      c.fillStyle = '#34343c'; for (const y of [5, 7.5, 10]) c.fillRect(-1 + y * 0.32, y, 5, 0.8);
      c.fillStyle = '#9aa2ac'; c.fillRect(-3, 1, 25, 2.2);                // frame
      fillRR(c, -5, -7, 31, 8.5, 1.5, '#c3cad3');                          // the big slide
      c.fillStyle = '#8a929c'; c.fillRect(-5, -1.2, 31, 2);
      c.fillStyle = '#eef2f6'; c.fillRect(-3, -6.2, 27, 1.4);             // shine
      c.fillStyle = '#5a6068'; for (const x of [-3.5, -2, -0.5]) c.fillRect(x, -6, 0.8, 5);
      poly(c, [12, -4.5, 20, -4.5, 16, -1.8], '#8a929c');                 // the triangle on the barrel
      c.fillStyle = '#2a2a2a'; c.fillRect(24, -8.6, 2, 1.8); c.fillRect(-4, -8.6, 2.5, 1.8);   // sights
      c.strokeStyle = '#5a6068'; c.lineWidth = 1.4; c.beginPath(); c.arc(2, 4.5, 3.2, 0, Math.PI); c.stroke();   // trigger guard
      break;
    }
    case 'shotgun': {
      poly(c, [-18, -2, -2, -3, -2, 3, -18, 5], '#7a4a24');              // wooden stock
      c.fillStyle = '#5e3818'; c.fillRect(-18, -2, 2.5, 7);
      fillRR(c, -3, -4, 13, 7, 2, '#2b2b33');                             // body
      c.fillStyle = '#4a4a58'; c.fillRect(9, -4, 26, 3);                 // barrel
      c.fillStyle = '#2b2b33'; c.fillRect(9, -1, 23, 2);                 // tube
      fillRR(c, 13, -2, 11, 5, 1.5, '#9a6634');                           // pump
      c.fillStyle = '#6e4520'; for (const x of [15.5, 18.5, 21.5]) c.fillRect(x, -2, 1, 5);
      c.fillStyle = '#1c1c22'; c.fillRect(-1, 2, 3, 6);                  // grip
      break;
    }
    case 'smg': {
      fillRR(c, -6, -5, 20, 8, 2, '#22232a');
      c.fillStyle = '#3a3b44'; c.fillRect(14, -3.5, 11, 3);
      c.fillStyle = '#17181d'; c.fillRect(4, 3, 4.5, 10); c.fillRect(-3, 2, 4, 6);
      c.fillStyle = '#4aa8ff'; c.fillRect(1, -4, 8, 1.5);
      c.fillStyle = '#111'; c.fillRect(-1, -7, 5, 2);
      break;
    }
    case 'rifle': {
      poly(c, [-19, -3, -3, -4, -3, 3, -19, 6], '#1f2026');
      fillRR(c, -4, -5, 22, 8, 2, '#2c2e36');
      c.fillStyle = '#3b3e48'; c.fillRect(18, -3.5, 20, 3);
      c.fillStyle = '#22242a'; c.fillRect(32, -6, 2, 3);
      fillRR(c, 14, -4.5, 9, 7, 1.5, '#4f6340');
      poly(c, [6, 3, 11, 3, 13.5, 14, 8.5, 14], '#17181d');
      c.fillStyle = '#111'; c.fillRect(1, -9, 10, 4);
      c.fillStyle = '#17181d'; c.fillRect(-2, 2, 4, 6);
      break;
    }
    case 'bolt': {   // a wooden hunting rifle with a scope and a bolt handle
      poly(c, [-23, -2, -6, -3.5, 2, -2.5, 2, 2.5, -8, 2.5, -14, 6, -23, 6.5], '#8a5528');   // wooden stock
      c.fillStyle = '#6a3e1a'; c.fillRect(-23, -2, 2.5, 8.5);                              // butt pad
      c.fillStyle = 'rgba(255,220,170,0.25)'; c.fillRect(-20, -1.5, 16, 1.2);              // shine on the wood
      poly(c, [2, -2.5, 30, -2, 30, 1.5, 2, 2.5], '#8a5528');                               // wooden fore-end
      fillRR(c, -3, -4.5, 17, 5.5, 1.5, '#2c2e34');                                         // the receiver
      c.fillStyle = '#3a3d45'; c.fillRect(12, -3.6, 39, 2.2);                              // long thin barrel
      c.fillStyle = '#1c1d22'; c.fillRect(49, -4, 2.5, 3);
      fillRR(c, 0, -11.5, 17, 4.6, 2.2, '#16171b');                                         // scope
      fillRR(c, -1.5, -12.3, 4, 6.2, 1.5, '#16171b'); fillRR(c, 15, -12.3, 4, 6.2, 1.5, '#16171b');
      circle(c, 18.8, -9.2, 1.7, '#7ad0ff');
      c.fillStyle = '#16171b'; c.fillRect(3, -7.5, 2, 3.2); c.fillRect(12, -7.5, 2, 3.2);
      c.strokeStyle = '#b8bcc4'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(7, -2); c.lineTo(9.5, 3.5); c.stroke();   // bolt handle
      circle(c, 9.8, 4, 1.7, '#d0d4da');
      c.strokeStyle = '#2c2e34'; c.lineWidth = 1.1; c.beginPath(); c.arc(3, 3.4, 2.4, 0, Math.PI); c.stroke();      // trigger guard
      break;
    }
    case 'sniper': {   // the Anti-Materiel Rifle: muzzle brake, bipod and a big scope
      poly(c, [-22, -3, -2, -4, -2, 3, -12, 3, -22, 7], '#4b5a32');
      fillRR(c, -3, -4.5, 20, 7, 2, '#26282e');
      c.fillStyle = '#33363e'; c.fillRect(16, -3, 35, 2.5);
      c.fillStyle = '#1c1d22'; c.fillRect(50, -4.2, 5, 5);               // muzzle brake
      fillRR(c, 1, -12.5, 18, 5.5, 2.5, '#121317');                       // scope
      circle(c, 19, -9.7, 2.2, '#4ad0ff');
      c.fillStyle = '#121317'; c.fillRect(5, -7.5, 2, 3.5); c.fillRect(13, -7.5, 2, 3.5);
      c.strokeStyle = '#222'; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(37, -1); c.lineTo(33, 10); c.moveTo(37, -1); c.lineTo(41, 10); c.stroke();
      c.fillStyle = '#17181d'; c.fillRect(-1, 2, 4, 6);
      break;
    }
    case 'flame': {
      fillRR(c, -16, 2, 16, 10, 4.5, '#c0392b');                          // fuel tank
      c.fillStyle = '#e25b4b'; c.fillRect(-14, 3.5, 12, 2);
      c.strokeStyle = '#333'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(-1, 7); c.quadraticCurveTo(6, 10, 8, 3); c.stroke();
      fillRR(c, -4, -5, 22, 8, 2, '#5a5d66');
      c.fillStyle = '#8b8f99'; c.fillRect(18, -4, 13, 5);
      c.fillStyle = '#2e3036'; c.fillRect(31, -5, 3.5, 7);
      circle(c, 36, -1.5, 1.6 + Math.sin(t * 40) * 0.5, Math.sin(t * 25) > 0 ? '#5cd4ff' : '#ffb347'); // pilot light
      c.fillStyle = '#17181d'; c.fillRect(-1, 2, 4, 6);
      break;
    }
    case 'rocket': {
      fillRR(c, -24, -6, 55, 11, 3.5, '#5b6b34');
      c.fillStyle = '#44512a'; c.fillRect(-12, -6, 3, 11); c.fillRect(20, -6, 3, 11);
      c.fillStyle = '#2b2f22'; c.fillRect(-24, -6.5, 3, 12); c.fillRect(28, -6.5, 3, 12);
      c.fillStyle = '#1c1d22'; c.fillRect(-2, 4, 4, 7); c.fillRect(10, 4, 4, 6);
      fillRR(c, 3, -11.5, 8, 5.5, 1.5, '#1c1d22');
      if (loaded) poly(c, [31, -4.5, 39, -0.5, 31, 3.5], '#d6452f');
      break;
    }
    case 'glauncher': {   // a revolver grenade launcher with a big drum
      poly(c, [-21, -3, -6, -4, -6, 4, -21, 7], '#3a3d34');                  // stock
      c.fillStyle = '#2a2c26'; c.fillRect(-21, -3, 2.5, 10);
      fillRR(c, -7, -6, 10, 10, 2, '#2c2e36');                               // frame
      fillRR(c, 1, -10, 15, 19, 5, '#4a4e3e');                               // the drum full of grenades
      c.fillStyle = '#383b2f'; for (const y of [-6, -0.5, 5]) c.fillRect(1.5, y - 1, 14, 2);
      fillRR(c, 15, -6, 16, 9, 3, '#3a3d34');                                // fat barrel
      c.fillStyle = '#23251f'; c.fillRect(29, -5, 2, 7);
      c.fillStyle = '#c9a227'; c.fillRect(17, -6, 2, 9);                     // brass band
      fillRR(c, 18, 3, 6, 9, 2, '#23251f');                                  // front grip
      c.fillStyle = '#1c1c22'; c.fillRect(-4, 3, 4, 9);                      // pistol grip
      c.fillStyle = '#111'; c.fillRect(8, -12, 4, 2.5);                      // sight
      break;
    }
    case 'quad': {   // four rocket tubes in one big box
      fillRR(c, -16, -20, 50, 26, 3, '#4e5a36');                             // the pod
      c.fillStyle = '#3e4a2a'; c.fillRect(-16, -8, 50, 2);
      c.fillStyle = '#ffd23f'; c.fillRect(20, -20, 3, 26); c.fillRect(-10, -20, 3, 26);   // warning bands
      fillRR(c, 32, -20, 6, 26, 2, '#3a4428');                               // the front, with the tube ends
      for (const ty of [-14, -1]) { circle(c, 35, ty, 4, '#1a1a1a'); if (loaded) circle(c, 35, ty, 2.2, '#d6452f'); }
      c.fillStyle = '#1c1c22'; c.fillRect(2, 6, 4, 10); c.fillRect(14, 6, 4, 7);   // grips
      fillRR(c, 4, -25, 10, 5, 1.5, '#2a2c26');                              // sight
      break;
    }
    case 'aa12': {   // boxy auto shotgun with a big drum magazine
      poly(c, [-18, -3, -3, -4, -3, 3, -10, 3, -18, 7], '#1f2026');   // stock
      fillRR(c, -4, -5.5, 25, 9, 2, '#2b2d34');                          // receiver
      c.fillStyle = '#3a3d46'; c.fillRect(-2, -7.5, 19, 2);               // top rail
      c.fillStyle = '#17181d'; c.fillRect(1, -9.5, 4, 2); c.fillRect(13, -9.5, 3, 2);   // sights
      c.fillStyle = '#d6452f'; c.fillRect(-3, -1.5, 5, 1.4);              // red stripe
      fillRR(c, 20, -5, 15, 7, 2, '#33363e');                             // barrel shroud
      c.fillStyle = '#17181d'; for (const x of [22, 26, 30]) c.fillRect(x, -3.5, 2.2, 4);   // vents
      c.fillStyle = '#4a4d56'; c.fillRect(34, -3.8, 4, 4.6);              // muzzle
      circle(c, 10, 8.5, 7.5, '#25272d'); circle(c, 10, 8.5, 5.2, '#383b44'); circle(c, 10, 8.5, 1.8, '#17181d');   // drum
      c.fillStyle = '#17181d'; c.fillRect(-1, 2, 4, 6);                  // grip
      break;
    }
    case 'incin': {   // the Heavy Incinerator: big hazard tank, long finned nozzle, blue-hot pilot light
      fillRR(c, -21, 1, 23, 13, 6, '#e0a020');                            // fuel tank
      c.fillStyle = '#2a2a2a'; for (const x of [-16, -10, -4]) poly(c, [x, 1, x + 3, 1, x + 0.5, 14, x - 2.5, 14]);   // hazard stripes
      c.strokeStyle = '#333'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(1, 8); c.quadraticCurveTo(10, 12, 12, 3); c.stroke();   // hose
      fillRR(c, -5, -6, 27, 10, 3, '#3d4048');                             // body
      c.fillStyle = '#6a6e78'; c.fillRect(-3, -8, 21, 2);                  // top rail
      c.fillStyle = '#8b8f99'; c.fillRect(22, -4.5, 21, 6);                // long nozzle
      c.fillStyle = '#5a5d66'; for (const x of [25, 29, 33, 37]) c.fillRect(x, -6.5, 1.6, 9);   // heat fins
      c.fillStyle = '#2e3036'; c.fillRect(42, -6, 5, 9);                   // tip
      circle(c, 49, -1.5, 2 + Math.sin(t * 40) * 0.6, Math.sin(t * 25) > 0 ? '#9ff0ff' : '#5c8cff');
      c.fillStyle = '#17181d'; c.fillRect(-1, 3, 4, 6);
      break;
    }
    case 'minigun': {
      fillRR(c, -10, -7, 23, 13, 3, '#34363e');
      const off = Math.floor(t * 30) % 2 ? 0.7 : 0;
      c.fillStyle = '#5a5d66';
      for (let i = 0; i < 3; i++) c.fillRect(13, -4.5 + i * 3 + off, 31, 2);
      c.fillStyle = '#222'; c.fillRect(24, -6, 3, 10); c.fillRect(41, -6, 3, 10);
      fillRR(c, -3, 6, 11, 8, 2, '#4f6340');
      c.strokeStyle = '#222'; c.lineWidth = 2.2;
      c.beginPath(); c.moveTo(-2, -7); c.quadraticCurveTo(4, -13, 9, -7); c.stroke();
      break;
    }
    case 'laser': {   // a big white cannon glowing red inside
      fillRR(c, -12, -6, 34, 11, 5, '#e6ebf2');
      fillRR(c, -2, -3, 20, 4, 2, `rgba(255,60,50,${0.75 + Math.sin(t * 8) * 0.25})`);
      c.fillStyle = '#9aa3b5'; c.fillRect(21, -5, 12, 8);
      poly(c, [2, -6, 10, -6, 6, -11], '#b8c0cf'); poly(c, [2, 5, 10, 5, 6, 10], '#b8c0cf');
      circle(c, 35, -1, 2.8, '#ff4a3a');
      c.fillStyle = '#17181d'; c.fillRect(-1, 4, 4, 5);
      break;
    }
    case 'magnum': {
      poly(c, [-4, 1, 3, 1, 6, 10, -1, 10], '#6b4423');                   // wooden grip
      fillRR(c, -2, -5, 12, 8, 2, '#a9b1bb');                              // frame
      fillRR(c, 2, -5.8, 8, 7.5, 2.5, '#8a929c');                          // cylinder
      c.fillStyle = '#6a727c'; c.fillRect(4, -5.8, 1, 7.5); c.fillRect(7, -5.8, 1, 7.5);
      c.fillStyle = '#c3cad3'; c.fillRect(10, -4.5, 16, 3.5);             // long barrel
      c.fillStyle = '#8a929c'; c.fillRect(10, -5.6, 16, 1.2);
      c.fillStyle = '#2a2a2a'; c.fillRect(23, -7, 2, 2); c.fillRect(-3, -7, 3, 2.5);   // sight, hammer
      c.strokeStyle = '#5a6068'; c.lineWidth = 1.2; c.beginPath(); c.arc(1, 3.5, 3, 0, Math.PI); c.stroke();  // trigger guard
      break;
    }
    case 'crossbow': {
      fillRR(c, -15, -2.5, 36, 5, 2, '#6b4423');                           // stock
      c.strokeStyle = '#3a3f48'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(22, -15); c.quadraticCurveTo(29, 0, 22, 15); c.stroke();   // bow limbs
      c.strokeStyle = '#e8e2d0'; c.lineWidth = 0.9;
      c.beginPath(); c.moveTo(22, -15); c.lineTo(loaded ? 8 : 18, 0); c.lineTo(22, 15); c.stroke();   // string
      if (loaded) { c.fillStyle = '#d8d0b8'; c.fillRect(8, -1, 23, 2); poly(c, [30, -3.2, 36, 0, 30, 3.2], '#e8413a'); }   // exploding bolt
      c.fillStyle = '#1c1d22'; c.fillRect(-2, 2, 4, 6);
      break;
    }
    case 'plasma': {
      poly(c, [-17, -3, -3, -4, -3, 3, -17, 5], '#3a2a5a');               // stock
      fillRR(c, -4, -6, 27, 10, 4, '#5a3f8a');                             // body
      fillRR(c, 4, -4, 15, 4, 2, `rgba(120,255,200,${0.7 + Math.sin(t * 10) * 0.3})`);   // glowing core
      c.fillStyle = '#2a1f40'; for (const x of [7, 11, 15]) c.fillRect(x, -4, 1, 4);
      fillRR(c, 22, -4.5, 15, 6, 2, '#7a5aaa');                            // barrel
      circle(c, 39, -1.5, 2.6, '#8fffd0');
      c.fillStyle = '#1c1d22'; c.fillRect(-1, 3, 4, 7); fillRR(c, 9, 4, 6, 7, 2, '#2a1f40');
      break;
    }
    case 'bat': {   // a wooden baseball bat with a taped grip
      circle(c, -7, 0, 2.8, '#8a5a2e');                                     // knob
      fillRR(c, -6, -1.7, 15, 3.4, 1.7, '#2a2a30');                         // taped grip
      c.strokeStyle = '#44444c'; c.lineWidth = 0.6; c.beginPath(); for (const x of [-3, 1, 5]) { c.moveTo(x, -1.7); c.lineTo(x + 1.5, 1.7); } c.stroke();
      poly(c, [8, -1.8, 38, -4.4, 43, -4, 45.5, 0, 43, 4, 38, 4.4, 8, 1.8], '#c8955a');   // thicker toward the end
      c.fillStyle = 'rgba(255,235,200,0.4)'; c.fillRect(12, -2.4, 27, 1);
      break;
    }
    case 'axe': {   // a red fire axe
      fillRR(c, -9, -2, 52, 4, 2, '#7a4e2a');                               // long handle
      c.fillStyle = '#4a2e18'; c.fillRect(-7, -2, 7, 4);
      poly(c, [34, -3.5, 39, -12, 46, -12.5, 47, 3, 41, 11, 34, 3.5], '#c8372b');   // the head
      poly(c, [44, -12.5, 48, -12, 48, 4, 42, 11, 45.5, 3], '#dfe6ee');    // the sharp steel edge
      poly(c, [34, -3, 27, -6.5, 34, 2], '#a82a20');                         // the spike on the back
      break;
    }
    case 'sword': {
      fillRR(c, -5, -2, 9, 4, 2, '#5a3a22');                               // handle
      c.fillStyle = '#c9a227'; c.fillRect(-7, -2.4, 2.6, 4.8);           // pommel
      fillRR(c, 3, -6.5, 3, 13, 1, '#c9a227');                             // crossguard
      poly(c, [6, -2.6, 40, -2.2, 47, 0, 40, 2.2, 6, 2.6], '#dfe6ee');     // blade
      c.fillStyle = '#9fb0c2'; c.fillRect(7, -0.4, 32, 0.8);
      break;
    }
    case 'hammer': {
      fillRR(c, -9, -2, 46, 4, 2, '#6b4423');                              // long handle
      c.fillStyle = '#4a2e18'; for (const x of [-7, -3, 1]) c.fillRect(x, -2, 1.5, 4);
      fillRR(c, 32, -13, 14, 26, 3, '#6d737c');                            // big iron head
      c.fillStyle = '#8a929c'; c.fillRect(34, -13, 10, 3);
      fillRR(c, 46, -8, 2.5, 16, 1, '#545a62');
      c.fillStyle = '#c9a227'; c.fillRect(29, -3, 3, 6);
      break;
    }
    case 'saber': {
      fillRR(c, -5, -2.3, 13, 4.6, 1.5, '#b8c0ca');                        // hilt
      c.fillStyle = '#3a3f48'; c.fillRect(-2, -2.3, 1.5, 4.6); c.fillRect(2, -2.3, 1.5, 4.6);
      c.fillStyle = '#e8413a'; c.fillRect(5, -0.8, 1.5, 1.6);
      c.save(); c.globalCompositeOperation = 'lighter';                    // the glowing blade
      fillRR(c, 8, -4, 45, 8, 4, `rgba(60,255,120,${0.3 + Math.sin(t * 30) * 0.05})`);
      fillRR(c, 8, -1.7, 44, 3.4, 1.7, '#eaffef');
      c.restore();
      break;
    }
  }
}

// Pictures of each gun for the shop and the HUD.
const ICON = {}, ICON_URL = {};
let MEDKIT_URL = '';
function makeIcons() {
  for (const w of WEAPONS) {
    const cv = document.createElement('canvas'); cv.width = 240; cv.height = 96;
    const c = cv.getContext('2d'), [x0, x1, y0, y1] = w.bounds;
    const s = Math.min(216 / (x1 - x0), 80 / (y1 - y0), 5.2);
    c.translate(120 - ((x0 + x1) / 2) * s, 48 - ((y0 + y1) / 2) * s); c.scale(s, s);
    drawGun(c, w.id, 0.3, true);
    ICON[w.id] = cv; ICON_URL[w.id] = cv.toDataURL();
  }
  const cv = document.createElement('canvas'); cv.width = 240; cv.height = 96;
  const c = cv.getContext('2d');
  fillRR(c, 86, 18, 68, 60, 10, '#f2f2f2'); fillRR(c, 86, 18, 68, 12, 6, '#d8d8d8');
  fillRR(c, 106, 10, 28, 12, 4, '#9a9aa6');
  c.fillStyle = '#e8413a'; c.fillRect(113, 36, 14, 34); c.fillRect(103, 46, 34, 14);
  MEDKIT_URL = cv.toDataURL();
}
