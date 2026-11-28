'use strict';
// Wi-Fi co-op (up to 4 players, each on their own computer or tablet).
//
// The host's computer runs the real game. Everyone else sends their buttons to the host
// and draws what the host sends back about 25 times a second (a "snapshot"), plus the
// effects and sounds that happened since the last one, so every screen sees and hears the same fight.
//
// Every player keeps their own coins and guns on their own device: guests send theirs when
// they join, the host keeps the score during the game, and guests save what they earned.
// Between waves everyone shops together: you see your teammates' wallets, buy for yourself and press READY.

const WEAPON_IDS = WEAPONS.map(w => w.id);
const BULLET_KINDS = ['pellet', 'bullet', 'slug', 'flame', 'rocket', 'bolt', 'plasma', 'inferno', 'shrap', 'gl', 'hrocket'];
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
const ownedMask = prof => WEAPON_IDS.reduce((m, id, i) => m | (prof.owned.includes(id) ? 1 << i : 0), 0);
const maskOwned = m => WEAPON_IDS.filter((id, i) => m & (1 << i));
const armorMask = prof => ARMOR_IDS.reduce((m, id, i) => m | ((prof.armors || []).includes(id) ? 1 << i : 0), 0);
const maskArmors = m => ARMOR_IDS.filter((id, i) => m & (1 << i));
function cleanProfile(p) {   // a guest's coins and guns as they sent them (checked, never trusted blindly)
  const out = newProfile();
  if (p && typeof p === 'object') {
    if (Number.isFinite(p.coins)) out.coins = clamp(Math.floor(p.coins), 0, 999999);
    if (Array.isArray(p.owned)) out.owned = [...new Set(['pistol', ...p.owned.filter(id => WMAP[plainName(id)])])];
    if (WMAP[plainName(p.equipped)] && out.owned.includes(p.equipped)) out.equipped = p.equipped;
    if (Array.isArray(p.armors)) out.armors = [...new Set(p.armors.filter(id => ARMOR_MAP[plainName(id)]))];
    if (out.armors.includes(p.armor)) out.armor = p.armor;
    if (Number.isFinite(p.boost)) out.boost = clamp(Math.floor(p.boost), 0, HEALTH_BOOSTS.length);
    if (p.nades && typeof p.nades === 'object') out.nades = cleanNades(p.nades);
    if (NADE_MAP[plainName(p.nade)]) out.nade = p.nade;
  }
  return out;
}
// Names a guest sends must be plain text: an array like ["minigun"] would still find "minigun" in a lookup table.
function plainName(v) { return typeof v === 'string' ? v : ''; }

// Only one window can host. If you press HOST A GAME in a second window, the first one stops.
const TAKEN_OVER = 'Another window on this computer started hosting, so this window stopped. Use the newest window (only one window can host).';

const NetGame = {
  slots: {},            // host: id -> { id, prof, remote, ready }
  seq: 0, lastN: 0, sendT: 0,
  lobbyLevel: 0,
  // guest-side
  snap: null, shopData: null, ready: false, guestAim: 'keys', presses: [],
  inT: 0, mouseT: 0, lastBool: '', lastMouse: '', profKey: '',

  // ---------------------------------------------------------------- hosting
  async host() {
    await Net.host();
    Net.onMessage = (m, from) => this.hostMessage(m, from);
    this.slots = { 0: { id: 0, prof: save.players[0], remote: null, ready: true } };
    Rec.on = true;
    startHostTicker();
    this.toLobby();
  },
  toLobby() {   // host: everyone back to the lobby
    clearWorld();
    G.players = [];
    for (const s of Object.values(this.slots)) s.ready = false;
    G.level = LEVELS[Math.min(this.lobbyLevel, save.unlocked - 1)]; G.platforms = buildPlatforms(G.level);
    setState('lobby');
    renderLobby(); showOverlay('lobby');
  },
  guestSlots() { return Object.values(this.slots).filter(s => s.id !== 0); },
  addSlot(id) {
    if (!this.slots[id]) this.slots[id] = { id, prof: newProfile(), remote: { left: false, right: false, down: false, jump: false, fire: false, md: false, mx: 0, my: 0 }, ready: false, seen: performance.now(), won: [] };
    return this.slots[id];
  },
  removeGuest(id) {
    const p = G.players.find(q => q.id === id);
    delete this.slots[id];
    if (p) { G.players = G.players.filter(q => q !== p); toast(`${p.look.tag} left the game`); }
    renderLobbyOrShop();
  },
  // Host: make the player list for a new level from everyone in the game.
  buildPlayers(x) {
    return Object.values(this.slots).sort((a, b) => a.id - b.id).map((s, k) =>
      makePlayer(s.id, x + k * 50, s.id === 0 ? { ctrl: CONTROLS.solo } : { ctrl: CONTROLS.remote, prof: s.prof, remote: s.remote }));
  },
  // Host: someone joined in the middle of a level, so drop them in next to the team.
  addMidGame(s) {
    if (!['playing', 'cleared', 'dying', 'shop', 'over'].includes(G.state) || G.players.some(p => p.id === s.id)) return;
    const buddy = alivePlayers()[0] || G.players[0];
    const p = makePlayer(s.id, buddy ? buddy.x - 30 : G.level.worldW * 0.35, { ctrl: CONTROLS.remote, prof: s.prof, remote: s.remote });
    p.inv = 2; p.y = GROUND - 300; p.onGround = false;
    G.players.push(p); G.players.sort((a, b) => a.id - b.id);
    G.run.coins[s.id] = 0;
    banner(`${p.look.tag} JOINED!`, '', 1.6, p.look.tagCol);
  },
  hostMessage(m, from) {
    if (!m || typeof m !== 'object') return;
    if (from === 'server') {
      if (m.t === 'joined') { this.addSlot(m.id).seen = performance.now(); renderLobbyOrShop(); }
      else if (m.t === 'left') this.removeGuest(m.id);
      else if (m.t === 'codeLocked') toast('Too many wrong join codes: press HOST A GAME again for a new code');   // share_server.py WRONG_CODE_BUDGET
      else if (m.t === 'replaced') leaveWifi(TAKEN_OVER);
      return;
    }
    if (!Number.isInteger(from) || from < 1 || from > 3) return;
    const s = this.addSlot(from);
    s.seen = performance.now();
    const p = G.players.find(q => q.id === from);
    switch (m.t) {
      case 'hello':
        // A guest's coins and guns are taken once, when they arrive. After that the host keeps the score:
        // a second hello (a reconnect, or someone sending it on purpose) must not refill armor, health or grenades.
        if (!s.helloed) {
          s.helloed = true; s.prof = cleanProfile(m.prof);
          if (p) { p.prof = s.prof; if (!s.prof.owned.includes(p.weapon)) p.weapon = s.prof.equipped; applyGear(p); }
        }
        if (!p) this.addMidGame(s);
        renderLobbyOrShop();
        break;
      case 'in': {
        const r = s.remote;
        Object.assign(r, { left: !!m.l, right: !!m.r, down: !!m.d, jump: !!m.j, fire: !!m.f, md: !!m.md, mx: +m.mx || 0, my: +m.my || 0 });
        if (!p) break;
        p.aimMode = m.mm ? 'mouse' : 'keys';
        for (const k of Array.isArray(m.p) ? m.p.slice(0, 8) : []) {
          if (k === 'jump') p.jumpBuf = 0.13;
          else if (k === 'prev') cycleWeapon(p, -1);
          else if (k === 'next') cycleWeapon(p, 1);
          else if (k === 'nade') throwNade(p);
          else if (k === 'ntype') cycleNade(p);
          else if (/^s\d{1,2}$/.test(k)) selectSlot(p, +k.slice(1));
        }
        break;
      }
      case 'buy': { const wp = WMAP[plainName(m.w)]; if (wp && G.state === 'shop') shopBuy(from, wp); break; }
      case 'equip': if (WMAP[plainName(m.w)] && G.state === 'shop') shopEquip(from, m.w); break;
      case 'medkit': if (G.state === 'shop') shopMedkit(from); break;
      case 'sell': { const wp = WMAP[plainName(m.w)]; if (wp && G.state === 'shop') shopSell(from, wp); break; }
      case 'armorBuy': case 'armorWear': case 'armorSell':
        if (ARMOR_MAP[plainName(m.w)] && G.state === 'shop') shopArmor(from, m.t.slice(5).toLowerCase(), m.w);
        break;
      case 'boost': if (G.state === 'shop') shopBoost(from); break;
      case 'nadeBuy': case 'nadePick': if (NADE_MAP[plainName(m.w)] && G.state === 'shop') shopNade(from, m.t === 'nadeBuy' ? 'buy' : 'pick', m.w); break;
      case 'ready': s.ready = !!m.v; if (G.state === 'shop') renderShop(true); break;   // rebuilds only if something changed
    }
  },
  hostTick(dt) {
    Net.maintain(dt, () => {   // the host's connection came back with the same code: everyone rejoins
      for (const s of this.guestSlots()) delete this.slots[s.id];
      G.players = G.players.filter(p => p.id === 0);
      renderLobbyOrShop();
    }, () => leaveWifi(TAKEN_OVER));
    // Friends send a heartbeat every second. One we haven't heard from in 25 seconds has gone.
    const now = performance.now();
    for (const s of this.guestSlots()) if (now - s.seen > 25000) this.removeGuest(s.id);
    if (!this.guestSlots().length) { Rec.take(); return; }
    this.sendT -= dt;
    if (this.sendT > 0) return;
    // If the network is busy, wait for it instead of skipping, so no effects or sounds get lost.
    if (Net.inflight > 2) return;
    this.sendT = G.state === 'lobby' || G.state === 'shop' || G.state === 'map' || G.state === 'credits' ? 0.2 : 0.04;
    Net.send(this.snapshot());
  },
  snapshot() {
    const b = Rec.take();
    const s = { t: 's', n: ++this.seq, st: G.state === 'paused' ? G.pausedFrom : G.state, lv: G.levelIndex, wv: G.waveIndex, cam: r1(G.camX), left: zombiesLeft(), sh: r1(G.shake), hf: r2(G.hurtFlash), boss: G.boss && !G.boss.dead ? G.boss.uid : 0, fx: b.fx, au: b.au };
    s.pl = G.players.map(p => [p.id, r1(p.x), r1(p.y), Math.round(p.vx), p.facing, r2(p.aim), p.onGround ? 1 : 0, Math.ceil(p.hp), p.dead ? 1 : 0, r2(p.deadT), r2(p.inv),
      WEAPON_IDS.indexOf(p.weapon), r2(p.recoil), r2(p.flashT), r2(p.walkT), p.cd <= 0.08 ? 1 : 0, p.prof.coins, r2(p.coinPulse || 0),
      p.target && !p.target.dead ? p.target.uid : 0, p.aimMode === 'mouse' ? 1 : 0, p.firing ? 1 : 0, ownedMask(p.prof), p.maxHp, r2(p.swingT || 0), r2(p.swingDur || 0),
      ARMOR_IDS.indexOf(p.armorId) + 1, Math.ceil(p.armor || 0), p.maxArmor || 0, armorMask(p.prof), p.prof.boost || 0,
      NADE_IDS.map(id => nadeCount(p.prof, id)), Math.max(0, NADE_IDS.indexOf(p.prof.nade)), r2(p.throwT || 0), p.vface || 1]);
    s.zs = G.zombies.map(z => [z.uid, ZTYPE_NAMES.indexOf(z.type), r1(z.x), r1(z.y), z.facing, z.flash > 0 ? 1 : 0, z.dead ? 1 : 0, r2(z.deadT), r2(z.walkT), r2(z.atkAnim), r2(clamp(z.hp / z.maxHp, 0, 1)), z.ci[0], z.ci[1], z.ci[2], r1(z.phase), z.sz || 1, z.pose || 0, z.onGround ? 1 : 0, z.frozen > 0 ? 1 : 0, z.sticky > 0 ? 1 : 0, z.shocked > 0 ? 1 : 0,
      z.shield > 0 ? Math.max(0.01, r2(z.shield / z.maxShield)) : 0, z.rage > 0 ? 1 : 0]);
    s.bu = G.bullets.filter(q => q.dist >= q.hide * 0.7).map(q => [BULLET_KINDS.indexOf(q.kind), Math.round(q.x), Math.round(q.y), Math.round(q.vx), Math.round(q.vy), r2(q.life / q.max)]);
    s.gr = G.nades.map(g => [NADE_IDS.indexOf(g.type), Math.round(g.x), Math.round(g.y), r1(g.rot), g.stuck ? 1 : 0, r2(g.fuse)]);
    s.po = G.pools.map(q => [Math.round(q.x), Math.round(q.y), q.w, r2(q.t / q.max), Math.max(0, POOL_KINDS.indexOf(q.kind))]);
    s.es = G.shots.map(q => [SHOT_IDS.indexOf(q.kind), Math.round(q.x), Math.round(q.y), r1(q.rot)]);
    s.kc = [G.run.kills, G.killGoal];
    if (G.state === 'rescue') s.rs = [r2(G.rescueT), Math.round(G.rescueX)];   // the ending (js/rescue.js)
    if (G.state === 'map') s.mp = [r2(G.mapT), G.mapFrom];   // the escape map between levels (js/escape.js)
    if (G.state === 'credits') s.cr = [r2(G.credT)];   // the end credits (js/credits.js)
    if (G.finale) s.fn = [r2(G.finale.t), Math.round(G.finale.x), Math.round(G.finale.bx), Math.round(G.finale.gx), r2(G.finale.endT),
      Math.round(G.finale.jx), Math.round(G.finale.hx), r2(G.finale.slow)];   // the twist (js/finale.js): where the jets and heavy bombers aim, slow motion
    s.ba = G.barrels.map(b => [BARREL_IDS.indexOf(b.kind), r1(b.fly ? b.cx : b.x), r1(b.fly ? b.cy : b.y), r2(b.rot), (b.gone ? 1 : 0) | (b.fly ? 2 : 0) | (b.armed ? 4 : 0),
      r2(clamp(b.hp / b.T.hp, 0, 1)), r2(b.drop), r2(b.wob), r2(b.flash)]);
    s.bm = G.beams.map(m => [Math.round(m.x1), Math.round(m.y1), Math.round(m.x2), Math.round(m.y2), r2(m.t)]);
    s.co = G.coins.map(c => [c.kind === 'heart' ? 1 : 0, c.val, Math.round(c.x), Math.round(c.float ? c.baseY : c.y), c.float ? 1 : 0, r1(c.t), c.pull ? 1 : 0, Math.round(c.vx || 0), Math.round(c.vy || 0)]);
    if (G.state === 'shop') s.shop = { next: G.next, ready: this.readyIds() };
    if (G.state === 'over' || G.state === 'win') s.run = G.run;
    if (G.state === 'lobby') s.lobby = Object.values(this.slots).map(sl => [sl.id, sl.prof.coins]);
    s.won = Object.fromEntries(this.guestSlots().filter(sl => sl.won.length).map(sl => [sl.id, sl.won]));
    return s;
  },
  readyIds() { return this.guestSlots().filter(s => s.ready).map(s => s.id); },
  // Host: everyone playing when a level is beaten gets it unlocked on their own device.
  levelWon(i) { for (const p of G.players) { const s = this.slots[p.id]; if (s && s.id !== 0 && !s.won.includes(i)) s.won.push(i); } },

  // ---------------------------------------------------------------- joining
  async join(code) {
    await Net.join(code);
    Net.onMessage = (m, from) => this.guestMessage(m, from);
    Object.assign(this, { lastN: 0, shopData: null, ready: false, presses: [], profKey: '' });
    clearWorld(); G.players = [];
    this.sayHello();
    setState('lobby'); renderLobby(); showOverlay('lobby');
  },
  sayHello() { Net.send({ t: 'hello', prof: save.players[0] }, 'host', true); },
  guestMessage(m, from) {
    if (!m || typeof m !== 'object') return;
    if (from === 'server') {
      if (m.t === 'hostLeft' && !m.rehost) leaveWifi(m.reason || 'The host ended the game.');
      return;
    }
    if (m.t === 's') this.apply(m);
  },
  // Guest: turn the host's snapshot into things we can draw.
  apply(s) {
    // A strange snapshot must never freeze this screen or put HTML into it: every number is made a real, limited
    // number, every name must be a known one, every list has a cap (the helpers are at the end of this file).
    const n = +s.n;
    if (!Number.isInteger(n)) return;
    if (n <= this.lastN && n > 5 && this.lastN - n < 5000) return;   // an old one that arrived late (a big jump back = the host started again)
    this.lastN = n;
    const lv = Number.isInteger(s.lv) && LEVELS[s.lv] ? s.lv : 0;
    if (!G.level || G.levelIndex !== lv || G.level !== LEVELS[lv]) { G.levelIndex = lv; G.level = LEVELS[lv]; G.platforms = buildPlatforms(G.level); }
    const before = G.state, L = G.level, maxX = Math.max(0, L.worldW - W);
    if (NET_STATES.has(s.st)) G.state = s.st;
    G.waveIndex = int(s.wv, 0, L.waves.length - 1); G.camX = num(s.cam, 0, maxX); G.netLeft = int(s.left, 0, 1e5); G.shake = num(s.sh, 0, 40); G.hurtFlash = Math.max(G.hurtFlash, num(s.hf, 0, 1));
    const oldP = new Map(G.players.map(p => [p.id, p])), seen = new Set();
    G.players = list(s.pl, 4).filter(a => Number.isInteger(a[0]) && a[0] >= 0 && a[0] < 4 && !seen.has(a[0]) && seen.add(a[0])).map(a => {
      const p = oldP.get(a[0]) || makePlayer(a[0], 0, { ctrl: CONTROLS.remote, prof: newProfile(), remote: {} });
      p.x = num(a[1], -XY, XY); p.y = num(a[2], -XY, XY); p.vx = num(a[3], -1e4, 1e4); p.facing = a[4] === -1 ? -1 : 1; p.aim = num(a[5], -7, 7);
      p.onGround = !!a[6]; p.hp = num(a[7], 0, 1e4); p.dead = !!a[8]; p.deadT = num(a[9], 0, 1e4); p.inv = num(a[10], -1e4, 1e4);
      p.weapon = pickOf(WEAPON_IDS, a[11], 'pistol'); p.recoil = num(a[12], 0, 2); p.flashT = num(a[13], -1e4, 1); p.walkT = num(a[14], -1e6, 1e6); p.cd = a[15] ? 0 : 1;
      p.prof.coins = int(a[16], 0, 1e7); p.coinPulse = num(a[17], 0, 2); p.targetUid = num(a[18], 0, 1e12); p.aimMode = a[19] ? 'mouse' : 'keys'; p.firing = !!a[20];
      p.prof.owned = maskOwned(int(a[21], 0, 2 ** 31)); p.prof.equipped = p.weapon; p.maxHp = num(a[22], 1, 1e4, 100);
      const swing = num(a[23], 0, 5);
      if (swing > (p.swingT || 0) + 0.02) { p.swingT = swing; p.swingDur = num(a[24], 0.01, 5, 0.3); }   // a new melee swing started (we animate it here)
      p.armorId = pickOf(ARMOR_IDS, int(a[25], 0, 99) - 1, ''); p.armor = num(a[26], 0, 1e4); p.maxArmor = num(a[27], 0, 1e4);   // armor and health boosts
      p.prof.armors = maskArmors(int(a[28], 0, 2 ** 31)); p.prof.armor = p.armorId; p.prof.boost = int(a[29], 0, HEALTH_BOOSTS.length);
      p.prof.nades = Object.fromEntries(NADE_IDS.map((id, i) => [id, Array.isArray(a[30]) ? int(a[30][i], 0, 99) : 0])); p.prof.nade = pickOf(NADE_IDS, a[31], 'frag');
      const thr = num(a[32], 0, 5);
      if (thr > (p.throwT || 0) + 0.02) p.throwT = thr;   // a new grenade throw started (we animate it here)
      p.veh = G.level.vehicle || false; p.vface = a[33] === -1 ? -1 : 1;   // in a truck or helicopter on the vehicle levels (js/vehicles.js)
      return p;
    });
    const oldZ = new Map(G.zombies.map(z => [z.uid, z]));
    G.zombies = list(s.zs, 400).map(a => {
      const uid = num(a[0], 0, 1e12);
      let z = oldZ.get(uid);
      if (!z) { z = makeZombieBody(pickOf(ZTYPE_NAMES, a[1], 'walker'), [int(a[11], 0, 9), int(a[12], 0, 9), int(a[13], 0, 9)], num(a[15], 0.5, 2, 1)); z.uid = uid; }
      z.x = num(a[2], -XY, XY); z.y = num(a[3], -XY, XY); z.facing = a[4] === -1 ? -1 : 1;
      z.flash = a[5] ? 0.05 : 0; z.dead = !!a[6]; z.deadT = num(a[7], 0, 1e4); z.walkT = num(a[8], -1e6, 1e6); z.atkAnim = num(a[9], 0, 2); z.hp = num(a[10], 0, 1); z.maxHp = 1; z.phase = num(a[14], -1e4, 1e4);
      z.pose = int(a[16], 0, 3); z.onGround = a[17] !== 0;   // a charging sheep, a hopping kangaroo...
      z.frozen = a[18] ? 1 : 0;                          // stuck in a block of ice
      z.sticky = a[19] ? 1 : 0; z.shocked = a[20] ? 1 : 0;   // stuck in slime, zapped by lightning (js/barrels.js)
      z.shield = num(a[21], 0, 1); z.maxShield = 1; z.rage = a[22] ? 1 : 0;   // a riot shield (how much is left), gone wild after a scream (js/specials.js)
      return z;
    });
    const bossUid = num(s.boss, 0, 1e12);
    G.boss = bossUid ? G.zombies.find(z => z.uid === bossUid) || null : null;
    for (const p of G.players) p.target = p.targetUid ? G.zombies.find(z => z.uid === p.targetUid) || null : null;
    G.bullets = list(s.bu, 1500).map(a => ({ kind: pickOf(BULLET_KINDS, a[0], 'bullet'), x: num(a[1], -XY, XY), y: num(a[2], -XY, XY), vx: num(a[3], -1e4, 1e4), vy: num(a[4], -1e4, 1e4), life: num(a[5], 0, 1), max: 1, dist: 1, hide: 0 }));
    G.nades = list(s.gr, 100).map(a => ({ type: pickOf(NADE_IDS, a[0], 'frag'), x: num(a[1], -XY, XY), y: num(a[2], -XY, XY), rot: num(a[3], -1e4, 1e4), stuck: !!a[4], fuse: num(a[5], 0, 10) }));
    G.pools = list(s.po, 40).map(a => ({ x: num(a[0], -XY, XY), y: num(a[1], -XY, XY), w: num(a[2], 0, 600), k: num(a[3], 0, 1), kind: pickOf(POOL_KINDS, a[4], 'acid') }));
    G.shots = list(s.es, 100).map(a => ({ kind: pickOf(SHOT_IDS, a[0], 'snow'), x: num(a[1], -XY, XY), y: num(a[2], -XY, XY), rot: num(a[3], -1e4, 1e4) }));
    if (Array.isArray(s.kc)) G.netKills = [int(s.kc[0], 0, 1e7), int(s.kc[1], 0, 1e7)];
    if (Array.isArray(s.rs)) { G.rescueT = num(s.rs[0], 0, 1e3); G.rescueX = num(s.rs[1], 0, L.worldW); }   // the ending (js/rescue.js)
    if (Array.isArray(s.cr)) G.credT = num(s.cr[0], 0, 1e4);   // the end credits (js/credits.js)
    if (Array.isArray(s.mp) && Number.isInteger(s.mp[1]) && s.mp[1] >= 0 && s.mp[1] < LEVELS.length - 1) { G.mapT = num(s.mp[0], 0, 1e4); G.mapFrom = s.mp[1]; }   // the escape map (js/escape.js)
    if (Array.isArray(s.fn) && s.fn.length <= 8 && s.fn.every(Number.isFinite)) {   // the twist on the finale level (js/finale.js)
      const F = G.finale = G.finale || {}, at = i => num(s.fn[i], -XY, XY);
      F.t = num(s.fn[0], 0, 1e4); F.x = at(1); F.bx = at(2); F.gx = at(3); F.endT = num(s.fn[4], 0, 1e4);
      F.jx = s.fn[5] === undefined ? F.x : at(5); F.hx = s.fn[6] === undefined ? F.x : at(6); F.slow = num(s.fn[7], 0.1, 1, 1);
    } else G.finale = null;
    G.barrels = list(s.ba, 80).map(a => {
      const kind = pickOf(BARREL_IDS, a[0], 'boom'), T = BARRELS[kind], f = int(a[4], 0, 7), x = num(a[1], -XY, XY), y = num(a[2], -XY, XY);
      return { kind, T, w: T.w, h: T.h, x, y, cx: x, cy: y, rot: num(a[3], -1e4, 1e4), gone: !!(f & 1), fly: !!(f & 2), armed: !!(f & 4),
        hpK: num(a[5], 0, 1), drop: num(a[6], 0, 1), wob: num(a[7], 0, 1), flash: num(a[8], 0, 1) };
    });
    G.beams = list(s.bm, 50).map(a => ({ x1: num(a[0], -XY, XY), y1: num(a[1], -XY, XY), x2: num(a[2], -XY, XY), y2: num(a[3], -XY, XY), t: num(a[4], 0, 0.16), max: 0.16 }));
    G.coins = list(s.co, 600).map(a => { const y = num(a[3], -XY, XY); return { kind: a[0] ? 'heart' : 'coin', val: int(a[1], 0, 100), x: num(a[2], -XY, XY), y, baseY: y, float: !!a[4], t: num(a[5], 0, 1e4), spin: 0, pull: !!a[6], vx: num(a[7], -1e4, 1e4), vy: num(a[8], -1e4, 1e4) }; });
    for (const item of list(s.fx, 500)) {   // the effects and sounds the host made since the last snapshot
      const args = FX_NAMES.has(item[0]) && Array.isArray(item[1]) ? cleanFx(item[0], item[1]) : null;
      if (args) try { window[item[0]](...args); } catch (e) { /* one odd effect must not stop the rest */ }
    }
    for (const [k, a] of list(s.au, 300)) {
      if (!Array.isArray(a) || typeof a[0] !== 'string') continue;
      try {
        if (k === 'p') Sound.play(str(a[0], 24), a[1] === null ? undefined : num(a[1], -XY, XY), typeof a[2] === 'number' ? a[2] : undefined);
        else if (k === 'z' && own(ZTYPES, a[0])) Sound.zombie({ type: a[0], voice: num(a[1], 0.5, 2, 1), x: num(a[2], -XY, XY) }, str(a[3], 12));
      } catch (e) { /* a sound that can't play is skipped */ }
    }
    if (s.shop && typeof s.shop === 'object') {
      const nx = s.shop.next && typeof s.shop.next === 'object' ? s.shop.next : {};
      this.shopData = { next: { level: int(nx.level, 0, LEVELS.length - 1), wave: int(nx.wave, 0, 99) }, ready: list(s.shop.ready, 4, false).filter(Number.isInteger) };
    }
    if (s.run && typeof s.run === 'object') G.run = { kills: int(s.run.kills, 0, 1e7), coins: [0, 1, 2, 3].map(i => (Array.isArray(s.run.coins) ? int(s.run.coins[i], 0, 1e7) : 0)) };
    if (s.lobby) this.lobbyData = list(s.lobby, 4).map(q => [int(q[0], 0, 3), int(q[1], 0, 1e7)]);
    const won = s.won && typeof s.won === 'object' && own(s.won, String(Net.id)) ? s.won[Net.id] : null;
    for (const i of list(won, LEVELS.length, false)) if (Number.isInteger(i) && i >= 0 && i < LEVELS.length && !save.beaten.includes(i)) markBeaten(i);
    this.saveMine();
    if (G.state !== before) this.guestStateChanged(before);
    else if (G.state === 'shop') renderShop(true);
    else if (G.state === 'lobby') renderLobby(true);
  },
  // Guest: keep the coins and guns we earned in this game on our own device.
  saveMine() {
    const me = G.players.find(p => p.id === Net.id); if (!me) return;
    const key = [me.prof.coins, me.prof.owned.join(','), me.weapon, me.prof.armors.join(','), me.prof.armor, me.prof.boost, NADE_IDS.map(id => nadeCount(me.prof, id)).join(','), me.prof.nade].join('|');
    if (key === this.profKey) return;
    this.profKey = key;
    Object.assign(save.players[0], { coins: me.prof.coins, owned: me.prof.owned.slice(), equipped: me.weapon, armors: me.prof.armors.slice(), armor: me.prof.armor, boost: me.prof.boost,
      nades: cleanNades(me.prof.nades), nade: me.prof.nade });
    writeSave();
  },
  guestStateChanged(before) {
    if (before === 'shop') this.ready = false;
    if (G.state === 'shop') { renderShop(); showOverlay('shop'); }
    else if (G.state === 'over') showGameOver();
    else if (G.state === 'win') showWin();
    else if (G.state === 'lobby') { renderLobby(); showOverlay('lobby'); }
    else if (!document.getElementById('netmenu').classList.contains('show')) hideOverlays();
  },
  guestTick(dt) {
    Net.maintain(dt, () => this.sayHello(), () => leaveWifi('The Wi-Fi game ended or has a new code. Ask the host for the code and join again.'));
    for (const c of G.coins) { c.spin = G.t * 6 + c.x * 0.1; if (c.float) c.y = c.baseY + Math.sin(G.t * 3 + c.x * 0.05) * 3; }
    for (const p of G.players) { p.coinPulse = Math.max(0, (p.coinPulse || 0) - dt * 3); p.flashT -= dt; p.swingT = Math.max(0, (p.swingT || 0) - dt); p.throwT = Math.max(0, (p.throwT || 0) - dt); }
    G.hurtFlash = Math.max(0, G.hurtFlash - dt);
    const slow = (G.finale && G.finale.slow) || 1;   // slow motion in the air strike
    updateFX(dt * slow);
    if (G.finale) { G.finale.t += dt * slow; if (G.finale.t >= FIN.gun && (!G.finale.endT || G.finale.t < G.finale.endT + 3.5)) Sound.hold('gunships', 'rotor', true, G.finale.gx); }
    if (G.state === 'map') G.mapT = (G.mapT || 0) + dt;   // the escape map (js/escape.js)
    if (G.state === 'credits') G.credT = (G.credT || 0) + dt;   // the end credits (js/credits.js)
    if (G.state === 'rescue') { G.rescueT = (G.rescueT || 0) + dt; Sound.hold('rotor', 'rotor', G.rescueT < RESCUE_TIME - 1, heliPos(G.rescueT).x); }
    for (const p of G.players) {
      Sound.hold('flame' + p.id, p.weapon === 'incin' ? 'inferno' : 'flame', p.firing && !p.dead && isFlame(WMAP[p.weapon].kind), p.x);
      Sound.hold('motor' + p.id, 'motor', p.firing && !p.dead && p.weapon === 'minigun', p.x);
      Sound.hold('hum' + p.id, 'hum', !p.dead && p.weapon === 'saber', p.x);
      if (p.veh) Sound.hold('engine' + p.id, p.veh === 'heli' ? 'rotor' : 'engine', PLAYING.includes(G.state) && !p.dead, p.x, Math.abs(p.vx) / TRUCK.max);
    }
    this.sendInput(dt);
    // Heartbeat, and keep saying hello until the host has us on its list.
    this.hbT = (this.hbT || 0) - dt;
    if (this.hbT <= 0) {
      this.hbT = 1;
      const listed = G.state === 'lobby' ? (this.lobbyData || []).some(q => q[0] === Net.id) : G.players.some(p => p.id === Net.id);
      if (!listed) this.sayHello(); else if (performance.now() - (this.lastSent || 0) > 900) Net.send({ t: 'hb' }, 'host');
    }
  },
  // Guest: send our buttons when they change, every key press, and a heartbeat twice a second.
  sendInput(dt) {
    if (!['playing', 'cleared', 'dying'].includes(G.state) || document.querySelector('.overlay.show')) { this.presses = []; return; }
    const c = CONTROLS.solo, k = list => list.some(n => keys[n]);
    const mm = this.guestAim === 'mouse';
    const m = { t: 'in', l: k(c.left) || touch.left, r: k(c.right) || touch.right, d: k(c.down) || touch.down, j: k(c.jump) || touch.jump, f: k(c.fire) || touch.fire,
      md: mm && mouse.down, mm, mx: Math.round(mouse.sx + G.camX), my: Math.round(mouse.sy), p: this.presses };
    const bools = [m.l, m.r, m.d, m.j, m.f, m.md, m.mm].map(Number).join('');
    const mouseKey = mm ? `${Math.round(m.mx / 4)},${Math.round(m.my / 4)}` : '';
    this.inT -= dt; this.mouseT -= dt;
    const urgent = this.presses.length > 0 || bools !== this.lastBool;
    if (urgent || this.inT <= 0 || (mouseKey !== this.lastMouse && this.mouseT <= 0)) {
      if (Net.send(m, 'host', urgent)) {
        this.inT = 0.5; this.mouseT = 0.05; this.lastBool = bools; this.lastMouse = mouseKey; this.presses = []; this.lastSent = performance.now();
      }
    }
  },
  press(name) { if (this.presses.length < 8) this.presses.push(name); },
};

// ---- Lobby screen -------------------------------------------------------------
function renderLobby(quiet = false) {
  const host = Net.isHost;
  const people = host ? Object.values(NetGame.slots).map(s => [s.id, s.prof.coins]) : (NetGame.lobbyData || []);
  const key = JSON.stringify([host, people, save.unlocked, Net.code]);
  if (quiet && key === renderLobby.key) return;
  renderLobby.key = key;
  $('lobbyHost').style.display = host ? '' : 'none';
  $('lobbyGuest').style.display = host ? 'none' : '';
  $('lCode').textContent = Net.code || '----';
  $('lAddr').textContent = (Net.address || location.origin).replace(/^https?:\/\//, '');
  $('lGuestCode').textContent = Net.code || '';
  $('lPlayers').innerHTML = [0, 1, 2, 3].map(id => {
    const p = people.find(q => q[0] === id), look = LOOKS[id];
    if (!p) return `<div class="lp empty"><span class="ptag p${id + 1}">P${id + 1}</span>waiting...</div>`;
    const me = id === (Net.id ?? 0);
    return `<div class="lp"><span class="ptag p${id + 1}">${look.tag}</span>${id === 0 ? 'Host' : 'Player ' + (id + 1)}${me ? ' (you)' : ''}<span class="lpc"><i class="coin"></i>${p[1]}</span></div>`;
  }).join('');
  const box = $('lLevels'); box.innerHTML = '';
  if (!host) return;
  LEVELS.forEach((L, i) => {
    const locked = i >= save.unlocked;
    const b = document.createElement('button');
    b.className = 'lvl' + (locked ? ' locked' : '') + (save.beaten.includes(i) ? ' beaten' : '');
    b.disabled = locked;
    b.innerHTML = `<span class="lnum">${locked ? '🔒' : 'PLAY LEVEL ' + (i + 1)}</span><span class="lname">${L.name}</span><span class="lblurb">${locked ? `Beat ${LEVELS[i - 1].name} to unlock` : L.blurb}</span>`;
    b.addEventListener('click', () => { blurAll(); Sound.init(); NetGame.lobbyLevel = i; startLevel(i); });
    box.appendChild(b);
  });
}
function renderLobbyOrShop() {
  if (G.state === 'lobby') renderLobby();
  else if (G.state === 'shop') renderShop();
}
// Leave a Wi-Fi game (or end it, for the host) and go back to the title screen.
function leaveWifi(message) {
  if (Net.isHost) stopHostTicker();
  Net.leave();
  Rec.on = false; Rec.take();
  NetGame.slots = {};
  clearWorld(); G.players = [];
  toTitle('net');
  if (message) $('netErr').textContent = message;
}

// ---- Checking what the host sends (a guest's screen must never freeze, crash or show HTML from a strange snapshot) ----
const XY = 1e5;   // no place in any level is further away than this
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const NET_STATES = new Set(['lobby', 'playing', 'cleared', 'dying', 'shop', 'over', 'win', 'map', 'rescue', 'credits']);   // the states a host sends
const num = (v, lo, hi, d = 0) => { const x = +v; return Number.isFinite(x) ? clamp(x, lo, hi) : clamp(d, lo, hi); };
const int = (v, lo, hi, d = 0) => Math.floor(num(v, lo, hi, d));
const str = (v, max = 80) => (typeof v === 'string' ? v.slice(0, max) : '');
const pickOf = (arr, i, d) => (Number.isInteger(i) && i >= 0 && i < arr.length ? arr[i] : d);
// The first `max` items of a list (only lists inside it, unless rows = false).
const list = (v, max, rows = true) => (Array.isArray(v) ? v.slice(0, max).filter(a => !rows || Array.isArray(a)) : []);
const colOf = v => (typeof v === 'string' && v.length <= 32 && /^(#[0-9a-f]{3,8}|rgba?\([0-9., ]+\))$/i.test(v) ? v : undefined);
const PART_TYPES = new Set(['dust', 'fire', 'flash', 'goo', 'plus', 'ring', 'shell', 'slash', 'smoke', 'spark', 'tracer', 'zap']);
// How to check each effect's arguments: 'x' = a place, 's' = short text, 'c' = a colour, [lo, hi] = a number in that range.
const FX_ARGS = {
  goo: ['x', 'x', [0, 60], [-1, 1], [0, 3], 's'], sparks: ['x', 'x', [0, 60], [-10, 10], [0, 7], 'c', [0, 3000]],
  smoke: ['x', 'x', [0, 40], [0, 80], 'c'], fireBurst: ['x', 'x', [0, 60], [0, 4]], dust: ['x', 'x', [0, 40], 'c'],
  ring: ['x', 'x', [0, 800], 'c', [0.01, 3]], flashAt: ['x', 'x', [0, 600]], addText: ['x', 'x', 's', 'c', [6, 48]],
  hitNum: [[0, 1e12], 'x', 'x', [0, 1e7]], banner: ['s', 's', [0, 8], 'c'], toast: ['s'],
};
function cleanFx(name, args) {
  if (name === 'addPart') { const p = cleanPart(args[0]); return p ? [p] : null; }
  const spec = own(FX_ARGS, name) ? FX_ARGS[name] : null;
  if (!spec) return null;
  return spec.map((t, i) => {
    const v = args[i];
    if (v === undefined || v === null) return undefined;   // undefined = the effect's own default
    return t === 'x' ? num(v, -XY, XY) : t === 's' ? str(v) : t === 'c' ? colOf(v) : num(v, t[0], t[1]);
  });
}
function cleanPart(p) {
  if (!p || typeof p !== 'object' || !PART_TYPES.has(p.type)) return null;
  const o = { type: p.type, life: num(p.life, 0.01, 5, 0.3), size: num(p.size, 0, 400, 4) };
  for (const k of ['x', 'y', 'x2', 'y2']) if (p[k] !== undefined || k === 'x' || k === 'y') o[k] = num(p[k], -XY, XY);   // every particle has a place
  for (const k of ['vx', 'vy', 'g', 'drag', 'rot', 'vr', 'bounce', 'seed', 'dir']) if (p[k] !== undefined) o[k] = num(p[k], -1e4, 1e4);
  for (const k of ['vx', 'vy', 'g']) if (o[k] === undefined) o[k] = 0;
  if (o.type === 'zap' || o.type === 'tracer') { if (o.x2 === undefined) o.x2 = o.x; if (o.y2 === undefined) o.y2 = o.y; }
  if (o.type === 'zap' && o.seed === undefined) o.seed = 1;
  if (o.type === 'shell') { if (o.rot === undefined) o.rot = 0; if (o.vr === undefined) o.vr = 0; }
  const col = colOf(p.col); if (col) o.col = col;
  if (p.floor) o.floor = true;
  return o;
}
