// =====================================================================
// 방장 판정 (킬, 부활, 무기 떨어뜨리기/줍기, 수류탄, 점수, 봇)
// 방장 컴퓨터에서만 돌아가고, 결과를 모두에게 보내요.
// =====================================================================
import { World } from './maps.js';
import { newBody, stepBody } from './physics.js';
import { WEAPONS, W_CODE, W_FROM, PRIMARIES, damageFor, rayPlayer, spreadDir } from './weapons.js';
import { nadeStart, nadeRun } from './nade.js';
import { botThink, newBrain, BOT_NAMES } from './bot.js';
import { RESPAWN_SECONDS } from './config.js';

export function mulberry32(a) {
  return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

const PROTECT = 2.5;
const PICK_LIFE = 45;
const MED_EVERY = 30;   // 치료제가 생기는 간격(초)
const MED_HEAL = 10;    // 회복량
const MED_MAX = 5;      // 맵에 동시에 있을 수 있는 수

export class Sim {
  // cfg: { map, size, target, minutes, botLevel, fillBots }
  // out(to, msg, reliable): to = 플레이어 id 또는 '*'
  constructor(cfg, out) {
    this.cfg = cfg;
    this.out = out;
    this.world = new World(cfg.map);
    this.rng = mulberry32((Math.random() * 1e9) | 0);
    this.players = new Map();
    this.pickups = new Map();
    this.nades = [];
    this.fx = [];
    this.score = [0, 0];
    this.time = 0;
    this.limit = (cfg.minutes || 10) * 60;
    this.ended = false;
    this.seq = 1;
    this.worldT = 0;
    this.hitT = new Map();
    this.meds = new Map();
    this.medT = MED_EVERY;
  }

  // ---------------------------------------------------------- 참가자
  addPlayer(info) {
    const p = {
      id: info.id, uid: info.uid || null, name: info.name, team: info.team, bot: !!info.bot, level: info.level || 'normal',
      pref: info.pref || 'rifle', primary: null, ammo: { mag: 0, res: 0 },
      alive: false, hp: 100, kills: 0, deaths: 0, hs: 0, dmg: 0, humanKills: 0, streak: 0, multi: 0, lastKillT: -9,
      respawnAt: this.time + (info.bot ? 0.3 : 0.5), protectUntil: 0, body: newBody(0, 0, 0), flags: 0, w: 1, fxSent: 0,
      mag: 0, reloadT: 0,
    };
    if (p.bot) p.brain = newBrain(mulberry32((Math.random() * 1e9) | 0));
    this.players.set(p.id, p);
    this.broadcastRoster();
    return p;
  }

  addBots(level) {
    const size = this.cfg.size;
    this.botN = this.botN || 0;
    for (let team = 0; team < 2; team++) {
      const have = [...this.players.values()].filter(p => p.team === team).length;
      for (let k = have; k < size; k++) {
        const n = this.botN++;
        const name = '봇 ' + BOT_NAMES[n % BOT_NAMES.length];
        const pool = level === 'easy' ? ['rifle', 'rifle', 'shotgun', 'crossbow'] : ['rifle', 'rifle', 'shotgun', 'crossbow', 'marksman', level === 'hard' ? 'sniper' : 'rifle'];
        const pref = pool[Math.floor(this.rng() * pool.length)];
        this.addPlayer({ id: 'b' + n, name, team, bot: true, level: level || 'normal', pref });
      }
    }
  }

  removePlayer(id) {
    const p = this.players.get(id);
    if (!p) return;
    if (p.alive && p.primary) this.dropWeapon(p, p.primary, p.ammo);
    this.players.delete(id);
    this.out('*', { t: 'left', id, name: p.name }, true);
    this.broadcastRoster();
  }

  rosterList() {
    return [...this.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, bot: p.bot, kills: p.kills, deaths: p.deaths, hs: p.hs, alive: p.alive, hp: p.hp }));
  }
  broadcastRoster() { this.out('*', { t: 'roster', r: this.rosterList() }, true); }

  welcome(id) {
    return {
      t: 'welcome', you: id, cfg: this.cfg, r: this.rosterList(), score: this.score, left: this.limit - this.time,
      pk: [...this.pickups.values()], md: [...this.meds.values()],
    };
  }

  // ---------------------------------------------------------- 받은 메시지
  onMsg(from, m) {
    const p = this.players.get(from);
    if (!p || this.ended) return;
    switch (m.t) {
      case 'st': {
        if (!p.alive) return;
        const b = p.body;
        if (m.p) { b.x = +m.p[0] || 0; b.y = +m.p[1] || 0; b.z = +m.p[2] || 0; }
        b.yaw = +m.yw || 0; b.pitch = +m.pt || 0; b.crouch = !!(m.f & 1); p.flags = m.f | 0; p.w = m.w | 0;
        if (m.pr !== undefined) { p.primary = m.pr || null; if (m.am) p.ammo = { mag: m.am[0] | 0, res: m.am[1] | 0 }; }
        if (m.fx && m.fx.length) {
          if (this.time < p.protectUntil) p.protectUntil = 0;
          for (const f of m.fx.slice(0, 4)) this.fx.push([p.id, f[0], f[1], f[2], f[3] | 0]);
        }
        break;
      }
      case 'hit': this.onHit(p, m); break;
      case 'pick': this.onPick(p, m); break;
      case 'xb': this.onBlastBolt(p, m); break;
      case 'drop': {
        if (!p.alive || !p.primary) return;
        const w = p.primary;
        p.primary = null;
        this.dropWeapon(p, w, { mag: m.mag | 0, res: m.res | 0 }, m.d);
        break;
      }
      case 'nade': {
        if (!p.alive || p.nadeUsed) return;
        p.nadeUsed = true;
        this.throwNade(p, m.o, m.d);
        break;
      }
      case 'pref': if (PRIMARIES.includes(m.w)) p.pref = m.w; break;
    }
  }

  onHit(p, m) {
    const v = this.players.get(m.v);
    if (!p.alive || !v || !v.alive || v.team === p.team) return;
    const wkey = m.w;
    const W = WEAPONS[wkey];
    if (!W || W.throwable) return;
    // 너무 빠른 연사 막기 (같은 한 발(샷건 산탄)로 여러 명 맞히는 건 허용)
    const last = this.hitT.get(p.id) || { t: -9, s: -1 };
    const now = this.time;
    const same = m.s !== undefined && m.s === last.s;
    if (!same && now - last.t < W.interval * 0.55) return;
    if (!same) this.hitT.set(p.id, { t: now, s: m.s });
    const dist = Math.hypot(v.body.x - p.body.x, v.body.y - p.body.y, v.body.z - p.body.z);
    if (W.melee && dist > 3.2) return;
    if (W.melee) { this.applyDamage(v, p, m.heavy ? W.heavy : W.dmg.body, wkey, false); return; }
    if (W.pellets && m.pel) {
      // 산탄: 부위별로 맞은 개수만큼 (최대 산탄 수까지)
      let left = W.pellets, dmg = 0, head = false;
      for (const part of ['head', 'body', 'leg']) {
        const k = Math.max(0, Math.min(left, m.pel[part] | 0));
        left -= k;
        dmg += k * damageFor(wkey, part, dist);
        if (part === 'head' && k > 0) head = true;
      }
      if (W.maxVolley) dmg = Math.min(W.maxVolley, dmg);
      if (dmg > 0) this.applyDamage(v, p, dmg, wkey, head);
      return;
    }
    const part = ['head', 'body', 'leg'].includes(m.part) ? m.part : 'body';
    this.applyDamage(v, p, damageFor(wkey, part, dist), wkey, part === 'head');
  }

  applyDamage(v, a, dmg, wkey, head) {
    if (!v.alive || this.ended) return;
    if (this.time < v.protectUntil) return;
    dmg = Math.min(dmg, v.hp);
    v.hp -= dmg;
    if (a && a !== v) a.dmg += dmg;
    if (v.bot && a) { v.brain.hurtBy = a.id; v.brain.hurtT = this.time; }
    this.out('*', { t: 'dmg', v: v.id, hp: v.hp, a: a ? a.id : null, ax: a ? a.body.x : 0, az: a ? a.body.z : 0, d: dmg, h: head ? 1 : 0 }, true);
    if (v.hp <= 0) this.kill(v, a, wkey, head);
  }

  kill(v, a, wkey, head) {
    v.alive = false; v.hp = 0; v.deaths++; v.streak = 0;
    v.respawnAt = this.time + RESPAWN_SECONDS;
    let multi = 0, streak = 0;
    if (a && a !== v) {
      a.kills++; if (head) a.hs++;
      if (!v.bot) a.humanKills++;
      this.score[a.team]++;
      a.multi = this.time - a.lastKillT < 4 ? a.multi + 1 : 1;
      a.lastKillT = this.time; a.streak++;
      multi = a.multi; streak = a.streak;
    }
    // 무기 떨어뜨리기 (주무기)
    if (v.primary) { this.dropWeapon(v, v.primary, v.bot ? { mag: WEAPONS[v.primary].mag, res: WEAPONS[v.primary].reserve } : v.ammo); v.primary = null; }
    const b = v.body;
    this.out('*', { t: 'kill', k: a ? a.id : null, v: v.id, w: wkey, h: head ? 1 : 0, p: [b.x, b.y, b.z], m: multi, s: streak, score: this.score, re: RESPAWN_SECONDS }, true);
    this.checkEnd();
  }

  dropWeapon(p, w, ammo, dir) {
    if (!WEAPONS[w] || WEAPONS[w].slot !== 1) return;
    if (this.pickups.size >= 30) {
      const oldest = [...this.pickups.values()].sort((a, b) => a.born - b.born)[0];
      this.pickups.delete(oldest.id); this.out('*', { t: 'pk-', id: oldest.id }, true);
    }
    const b = p.body;
    let x = b.x, z = b.z;
    if (dir) { x += Math.max(-1.2, Math.min(1.2, +dir[0] || 0)); z += Math.max(-1.2, Math.min(1.2, +dir[1] || 0)); if (this.world.blocked(x, b.y + 0.3, z, 0.4, 0.15)) { x = b.x; z = b.z; } }
    const y = this.world.groundAt(x, b.y + 0.5, z);
    const pk = { id: 'k' + (this.seq++), w, mag: Math.max(0, ammo.mag | 0), res: Math.max(0, ammo.res | 0), p: [x, y, z], born: this.time };
    this.pickups.set(pk.id, pk);
    this.out('*', { t: 'pk+', pk }, true);
    return pk;
  }

  onPick(p, m) {
    const pk = this.pickups.get(m.id);
    if (!p.alive || !pk) return;
    const b = p.body;
    if (Math.hypot(pk.p[0] - b.x, pk.p[2] - b.z) > 2.6 || Math.abs(pk.p[1] - b.y) > 2.2) return;
    this.pickups.delete(pk.id);
    this.out('*', { t: 'pk-', id: pk.id }, true);
    if (p.primary) this.dropWeapon(p, p.primary, { mag: m.mag | 0, res: m.res | 0 });
    p.primary = pk.w; p.ammo = { mag: pk.mag, res: pk.res };
    this.out(p.id, { t: 'got', w: pk.w, mag: pk.mag, res: pk.res }, true);
  }

  throwNade(p, o, d) {
    const id = 'n' + (this.seq++);
    const s = nadeStart(o.map(Number), d.map(Number));
    const path = nadeRun(s, this.world, WEAPONS.nade.fuse);
    this.nades.push({ id, by: p.id, team: p.team, at: this.time + WEAPONS.nade.fuse, pos: path[path.length - 1] });
    this.out('*', { t: 'nade', id, by: p.id, s }, true);
  }

  // 폭발 화살: 맞은 곳에서 작게 터져요
  onBlastBolt(p, m) {
    if (!p.alive || !Array.isArray(m.p)) return;
    const W = WEAPONS.crossbow;
    const last = this.hitT.get(p.id) || { t: -9, s: -1 };
    if (this.time - last.t < W.interval * 0.55) return;
    this.hitT.set(p.id, { t: this.time, s: m.s });
    const pos = m.p.slice(0, 3).map(Number);
    const b = p.body;
    if (Math.hypot(pos[0] - b.x, pos[1] - b.y, pos[2] - b.z) > W.range) return;
    if (this.time < p.protectUntil) p.protectUntil = 0;
    this.explode({ id: null, by: p.id, team: p.team, pos, small: true }, W.blast, 'crossbow');
  }

  explode(n, W = WEAPONS.nade, wkey = 'nade') {
    const [x, y, z] = n.pos;
    this.out('*', { t: 'boom', id: n.id, p: n.pos, small: n.small ? 1 : 0 }, true);
    const a = this.players.get(n.by);
    for (const v of this.players.values()) {
      if (!v.alive) continue;
      if (v.team === n.team && v.id !== n.by) continue;  // 아군 피해 없음 (자기 자신은 맞아요)
      const b = v.body;
      const c = [b.x, b.y + 1.0, b.z];
      // 몸 기둥(발~머리)까지 가장 가까운 거리
      const cy = Math.max(b.y + 0.2, Math.min(b.y + 1.6, y));
      const d = Math.max(0, Math.hypot(b.x - x, cy - y, b.z - z) - 0.3);
      if (d > W.radius) continue;
      if (!this.world.visible([x, y + 0.3, z], c) && !this.world.visible([x, y + 0.3, z], [b.x, b.y + 1.6, b.z])) continue;
      const dmg = Math.round(W.dmg * (1 - d / W.radius) * (v.id === n.by ? 0.6 : 1));
      if (dmg > 0) this.applyDamage(v, a || null, dmg, wkey, false);
    }
  }

  spawnMed() {
    if (this.meds.size >= MED_MAX) return;
    const w = this.world;
    for (let k = 0; k < 30; k++) {
      const [x, z] = w.randomWalkable(this.rng, -w.hx + 4, w.hx - 4);
      let ok = true;
      for (const md of this.meds.values()) if (Math.hypot(md.p[0] - x, md.p[2] - z) < 6) ok = false;
      if (!ok) continue;
      const md = { id: 'm' + (this.seq++), p: [x, 0, z] };
      this.meds.set(md.id, md);
      this.out('*', { t: 'md+', md }, true);
      return;
    }
  }

  // ---------------------------------------------------------- 봇 사격
  botShoot(p, eye, d0, wkey, yaw, pitch, spread) {
    const W = WEAPONS[wkey];
    const n = W.pellets || 1;
    const per = new Map();
    for (let i = 0; i < n; i++) {
      const d = n > 1 ? spreadDir(yaw, pitch, spread + W.cone, this.rng) : d0;
      const wall = this.world.raycast(eye, d, W.range).t;
      let best = null;
      for (const q of this.players.values()) {
        if (!q.alive || q === p) continue;
        const h = rayPlayer(eye, d, { x: q.body.x, y: q.body.y, z: q.body.z, crouch: q.body.crouch }, wall);
        if (h && (!best || h.t < best.h.t)) best = { q, h };
      }
      const t = best ? best.h.t : wall;
      if (i === 0 || i % 3 === 0) this.fx.push([p.id, eye[0] + d[0] * t, eye[1] + d[1] * t, eye[2] + d[2] * t, W_CODE[wkey]]);
      if (best && best.q.team !== p.team) {
        const e = per.get(best.q) || { dmg: 0, head: false };
        e.dmg += damageFor(wkey, best.h.part, best.h.t); if (best.h.part === 'head') e.head = true;
        per.set(best.q, e);
      }
    }
    if (this.time < p.protectUntil) p.protectUntil = 0;
    for (const [q, e] of per) this.applyDamage(q, p, e.dmg, wkey, e.head);
  }

  // ---------------------------------------------------------- 부활
  spawn(p) {
    const pts = this.world.spawns[p.team];
    const enemies = [...this.players.values()].filter(q => q.alive && q.team !== p.team);
    let best = pts[0], bs = -1;
    for (const s of pts) {
      let md = 999;
      for (const e of enemies) md = Math.min(md, Math.hypot(e.body.x - s[0], e.body.z - s[1]));
      for (const q of this.players.values()) if (q.alive && Math.hypot(q.body.x - s[0], q.body.z - s[1]) < 0.8) md -= 50;
      md += this.rng() * 6;
      if (md > bs) { bs = md; best = s; }
    }
    const yaw = p.team === 0 ? -Math.PI / 2 : Math.PI / 2;
    p.body = newBody(best[0], 0, best[1], yaw);
    p.alive = true; p.hp = 100; p.nadeUsed = false;
    p.primary = p.pref; p.ammo = { mag: WEAPONS[p.pref].mag, res: WEAPONS[p.pref].reserve };
    p.mag = WEAPONS[p.pref].mag; p.reloadT = 0;
    p.protectUntil = this.time + PROTECT;
    if (p.bot) { p.brain.path = null; p.brain.target = null; p.brain.goal = null; }
    this.out('*', { t: 'spawn', id: p.id, p: [best[0], 0, best[1]], yaw, w: p.primary, prot: PROTECT }, true);
  }

  checkEnd() {
    if (this.ended) return;
    const tgt = this.cfg.target;
    let winner = null;
    if (this.score[0] >= tgt) winner = 0;
    else if (this.score[1] >= tgt) winner = 1;
    else if (this.time >= this.limit) winner = this.score[0] === this.score[1] ? -1 : (this.score[0] > this.score[1] ? 0 : 1);
    if (winner === null) return;
    this.ended = true;
    const results = [...this.players.values()].map(p => ({
      id: p.id, uid: p.uid, name: p.name, team: p.team, bot: p.bot, kills: p.kills, deaths: p.deaths, hs: p.hs, dmg: p.dmg,
      humanKills: p.humanKills, win: winner === p.team,
    }));
    this.out('*', { t: 'end', winner, score: this.score, results }, true);
    if (this.onEnd) this.onEnd(winner, results);
  }

  // ---------------------------------------------------------- 시간 흐름 (방장이 1/30초마다 부름)
  tick(dt) {
    if (this.ended) return;
    this.time += dt;
    for (const p of this.players.values()) {
      if (!p.alive) { if (this.time >= p.respawnAt) this.spawn(p); continue; }
      if (p.bot) {
        const inp = botThink(this, p, dt);
        const mul = WEAPONS[p.primary || 'pistol'].speed;
        stepBody(p.body, inp, dt, this.world, mul);
        p.flags = (p.body.crouch ? 1 : 0) | (p.body.onGround ? 8 : 0) | (Math.hypot(p.body.vx, p.body.vz) > 0.5 ? 32 : 0) | (p.reloadT > 0 ? 4 : 0);
        p.w = W_CODE[p.primary || 'pistol'];
      }
    }
    // 떨어진 무기 사라지기
    for (const pk of this.pickups.values()) if (this.time - pk.born > PICK_LIFE) { this.pickups.delete(pk.id); this.out('*', { t: 'pk-', id: pk.id }, true); }
    // 치료제: 30초마다 랜덤한 곳에, 지나가면 체력 +10
    this.medT -= dt;
    if (this.medT <= 0) { this.medT = MED_EVERY; this.spawnMed(); }
    for (const md of this.meds.values()) {
      for (const p of this.players.values()) {
        if (!p.alive || p.hp >= 100) continue;
        const b = p.body;
        if (Math.hypot(b.x - md.p[0], b.z - md.p[2]) < 0.9 && Math.abs(b.y - md.p[1]) < 1.2) {
          p.hp = Math.min(100, p.hp + MED_HEAL);
          this.meds.delete(md.id);
          this.out('*', { t: 'md-', id: md.id, by: p.id, hp: p.hp }, true);
          break;
        }
      }
    }
    // 수류탄
    for (let i = this.nades.length - 1; i >= 0; i--) if (this.time >= this.nades[i].at) { const n = this.nades.splice(i, 1)[0]; this.explode(n); }
    if (this.time >= this.limit) this.checkEnd();
  }

  // 위치 묶음 (모두에게 1초에 20번)
  worldPacket() {
    const ps = [];
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      const b = p.body;
      const prot = this.time < p.protectUntil ? 64 : 0;
      ps.push([p.id, +b.x.toFixed(2), +b.y.toFixed(2), +b.z.toFixed(2), +b.yaw.toFixed(3), +b.pitch.toFixed(3), p.flags | prot, p.w]);
    }
    const fx = this.fx.map(f => [f[0], +(+f[1]).toFixed(2), +(+f[2]).toFixed(2), +(+f[3]).toFixed(2), f[4]]);
    this.fx = [];
    return { t: 'w', ps, fx, tl: Math.max(0, Math.round(this.limit - this.time)) };
  }
}

export { W_FROM };
