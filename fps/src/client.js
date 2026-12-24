// =====================================================================
// 내 화면의 게임 (조작, 사격, 화면 표시). 방장도 참가자도 똑같이 써요.
// =====================================================================
import { World } from './maps.js';
import { newBody, stepBody } from './physics.js';
import { WEAPONS, W_CODE, W_FROM, PRIMARIES, rayPlayer, spreadDir, dirOf } from './weapons.js';
import { nadeRun } from './nade.js';
import { Renderer } from './render.js';
import { play, initAudio } from './audio.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TEAM_NAME = ['블루팀', '레드팀'];
const FOV = 78;
const MULTI = { 2: '더블 킬!', 3: '트리플 킬!', 4: '쿼드라 킬!', 5: '펜타 킬!' };
const angWrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

export class GameClient {
  // o: { canvas, welcome, myId, send(msg, reliable), settings:{sens, vol, low}, pref, relay(bool), onEnd(msg), onQuit() }
  constructor(o) {
    this.o = o;
    const w = o.welcome;
    this.cfg = w.cfg;
    this.myId = o.myId;
    this.world = new World(w.cfg.map);
    this.roster = new Map();
    for (const r of w.r) this.roster.set(r.id, { ...r });
    const meR = this.roster.get(this.myId);
    this.myTeam = meR ? meR.team : 0;
    this.score = w.score.slice();
    this.timeLeft = w.left;
    this.settings = o.settings;
    this.render = new Renderer(o.canvas, this.world, this.myTeam, { low: o.settings.low });
    this.remotes = new Map();
    this.pickups = new Map();
    for (const pk of w.pk || []) this.addPickup(pk);
    this.meds = new Map();
    for (const md of w.md || []) { this.meds.set(md.id, md); this.render.addMed(md); }
    this.interpDelay = o.relay ? 260 : 110;
    this.me = { alive: false, hp: 100, body: newBody(0, 0, 0), slots: {}, cur: 1, prev: 2, deadAt: 0, respawnIn: 0 };
    this.keys = {}; this.mouse = [false, false, false]; this.mouseEdge = [false, false, false];
    this.fireCD = 0; this.bloom = 0; this.recoilAcc = 0; this.lastShotT = 0;
    this.reloadT = 0; this.drawT = 1; this.swingT = 0; this.scope = 0; this.kick = 0; this.flashT = 0; this.bob = 0;
    this.stepT = 0; this.sendT = 0; this.fxOut = [];
    this.feed = []; this.centerT = 0; this.hitT = 0; this.dmgFlash = 0; this.protUntil = 0;
    this.pref = o.pref || 'rifle';
    this.ended = false;
    this.buildMinimap();
    this.bindInput();
    this.resize();
    this.onResize = () => this.resize();
    window.addEventListener('resize', this.onResize);
    this.last = performance.now();
    this.running = true;
    this.frame = this.frame.bind(this);
    requestAnimationFrame(this.frame);
    this.updateScore();
    this.showDeath(false);
    $('death-title').textContent = '곧 시작해요';
    this.setPrefButtons();
  }

  // ---------------------------------------------------------- 입력
  bindInput() {
    const c = this.o.canvas;
    this.h = {
      kd: (e) => {
        if (!this.running) return;
        if (['Tab', 'Space', 'KeyQ', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'KeyC'].includes(e.code)) e.preventDefault();
        if (e.code === 'Escape' && document.pointerLockElement) { document.exitPointerLock(); return; }
        if (e.repeat) return;
        this.keys[e.code] = true;
        this.onKey(e.code);
      },
      ku: (e) => { this.keys[e.code] = false; },
      md: (e) => {
        if (!this.running) return;
        initAudio();
        if (document.pointerLockElement !== c) { if (!this.ended) this.lock(); return; }
        this.mouse[e.button] = true; this.mouseEdge[e.button] = true;
        if (e.button === 2) this.toggleScope();
      },
      mu: (e) => { this.mouse[e.button] = false; },
      mm: (e) => {
        if (document.pointerLockElement !== c || !this.me.alive) return;
        const fov = this.curFov();
        const s = this.settings.sens * 0.0022 * (fov / FOV);
        const b = this.me.body;
        b.yaw -= e.movementX * s;
        b.pitch = Math.max(-1.52, Math.min(1.52, b.pitch - e.movementY * s));
      },
      wheel: (e) => {
        if (document.pointerLockElement !== c || !this.me.alive) return;
        const order = [1, 2, 3, 4].filter(k => this.has(k));
        const i = order.indexOf(this.me.cur);
        this.switchTo(order[(i + (e.deltaY > 0 ? 1 : -1) + order.length) % order.length]);
      },
      cm: (e) => e.preventDefault(),
      fs: () => { if (!document.fullscreenElement) this.kbLocked = false; },
      plc: () => {
        const locked = document.pointerLockElement === c;
        $('pause').classList.toggle('hidden', locked || this.ended);
        if (!locked) { this.keys = {}; this.mouse = [false, false, false]; }
      },
    };
    window.addEventListener('keydown', this.h.kd);
    window.addEventListener('keyup', this.h.ku);
    c.addEventListener('mousedown', this.h.md);
    window.addEventListener('mouseup', this.h.mu);
    window.addEventListener('mousemove', this.h.mm);
    c.addEventListener('wheel', this.h.wheel, { passive: true });
    c.addEventListener('contextmenu', this.h.cm);
    document.addEventListener('pointerlockchange', this.h.plc);
    document.addEventListener('fullscreenchange', this.h.fs);
    $('pause').classList.remove('hidden');
    $('pause-resume').onclick = () => this.lock();
    $('pause-quit').onclick = () => { if (confirm('게임에서 나갈까요?')) this.o.onQuit(); };
    $('opt-sens').value = this.settings.sens; $('opt-vol').value = this.settings.vol;
    $('opt-sens').oninput = (e) => { this.settings.sens = +e.target.value; $('opt-sens-v').textContent = (+e.target.value).toFixed(1); this.o.saveSettings && this.o.saveSettings(); };
    $('opt-sens-v').textContent = (+this.settings.sens).toFixed(1);
    for (const b of document.querySelectorAll('#death-pref button')) b.onclick = () => this.setPref(b.dataset.w);
  }

  lock() {
    const c = this.o.canvas;
    // 전체 화면이면 Ctrl 키(앉기)도 쓸 수 있어요 (Ctrl+W로 창이 닫히지 않게 키보드를 잠가요)
    if (this.settings.full !== false && !document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().then(() => {
        if (navigator.keyboard && navigator.keyboard.lock) navigator.keyboard.lock().then(() => { this.kbLocked = true; }).catch(() => {});
      }).catch(() => {});
    }
    try { const r = c.requestPointerLock({ unadjustedMovement: true }); if (r && r.catch) r.catch(() => c.requestPointerLock()); } catch (e) { c.requestPointerLock(); }
  }

  onKey(code) {
    if (code === 'Tab') return;
    if (!this.me.alive) {
      const k = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4 }[code];
      if (k !== undefined) this.setPref(PRIMARIES[k]);
      return;
    }
    if (code === 'Digit1') this.switchTo(1);
    else if (code === 'Digit2') this.switchTo(2);
    else if (code === 'Digit3') this.switchTo(3);
    else if (code === 'Digit4') this.switchTo(4);
    else if (code === 'KeyQ') this.switchTo(this.me.prev);
    else if (code === 'KeyR') this.startReload();
    else if (code === 'KeyE') this.tryPick();
    else if (code === 'KeyG') this.dropPrimary();
    else if (code === 'Space' && this.me.body.onGround) { this.jumpReq = true; }
  }

  setPref(w) {
    this.pref = w;
    this.o.send({ t: 'pref', w }, true);
    this.setPrefButtons();
    this.o.onPref && this.o.onPref(w);
  }
  setPrefButtons() { for (const b of document.querySelectorAll('#death-pref button')) b.classList.toggle('on', b.dataset.w === this.pref); }

  // ---------------------------------------------------------- 무기
  has(slot) { const s = this.me.slots[slot]; return slot === 3 || (s && (slot !== 4 || s.mag > 0)); }
  curKey() { const s = this.me.slots[this.me.cur]; return this.me.cur === 3 ? 'knife' : s ? s.key : 'knife'; }
  curW() { return WEAPONS[this.curKey()]; }

  switchTo(slot) {
    if (!this.has(slot) || slot === this.me.cur) return;
    this.me.prev = this.me.cur; this.me.cur = slot;
    this.reloadT = 0; this.scope = 0; this.drawT = 0; this.fireCD = Math.max(this.fireCD, 0.35);
    play('switch');
  }

  toggleScope() {
    if (!this.me.alive) return;
    const w = this.curW();
    if (w.key === 'knife') { this.swingAttack(true); return; }
    if (w.key === 'crossbow') {
      this.blastMode = !this.blastMode;
      play('switch');
      this.center(this.blastMode ? '유탄 (범위 폭발)' : '기본 화살', this.blastMode ? '#ff9b4a' : '#9cff8a', 0.9);
      return;
    }
    if (!w.zoom || this.reloadT > 0 || this.drawT < 1) return;
    this.scope = (this.scope + 1) % (w.zoom.length + 1);
  }
  curFov() { const w = this.curW(); return this.scope && w.zoom ? w.zoom[this.scope - 1] : FOV; }

  startReload() {
    const w = this.curW(), s = this.me.slots[this.me.cur];
    if (!s || !w.mag || w.melee || w.throwable || this.reloadT > 0) return;
    if (s.mag >= w.mag || s.res <= 0) return;
    this.reloadT = w.reload; this.scope = 0;
    play('reload');
  }

  spread() {
    const w = this.curW(), b = this.me.body;
    let s = this.scope ? w.scopedSpread : w.spread;
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 0.6) s += w.moveSpread * Math.min(1, sp / 5);
    s += this.bloom;
    if (!b.onGround) s += w.airSpread;
    if (b.crouch) s *= w.crouchMul; else if (this.keys.ShiftLeft || this.keys.ShiftRight) s *= w.walkMul;
    return s;
  }

  eye() { const b = this.me.body; return [b.x, b.y + b.eye, b.z]; }

  // 광선이 맞는 적 찾기 (내 화면에 보이는 위치 기준)
  traceEnemies(o, d, maxT) {
    let best = null;
    for (const [id, r] of this.remotes) {
      if (!r.alive || !r.cur || r.team === this.myTeam) continue;
      const h = rayPlayer(o, d, r.cur, maxT);
      if (h && (!best || h.t < best.t)) best = { id, t: h.t, part: h.part };
    }
    return best;
  }

  shoot() {
    const w = this.curW(), s = this.me.slots[this.me.cur], b = this.me.body;
    if (w.melee) return this.swingAttack(false);
    if (w.throwable) return this.throwNade();
    if (s.mag <= 0) { if (s.res > 0) this.startReload(); else { play('empty'); this.fireCD = 0.25; } return; }
    s.mag--;
    this.fireCD = w.interval;
    this.shotSeq = (this.shotSeq || 0) + 1;
    const o = this.eye();
    const n = w.pellets || 1;
    const per = {};   // 맞은 사람별 부위 개수 (샷건은 여러 발)
    let anyHead = false, fxn = 0;
    const blast = w.key === 'crossbow' && this.blastMode;
    const muzzle = this.render.muzzleWorld();
    const tcol = w.key === 'sniper' || w.key === 'marksman' ? [0.8, 0.95, 1] : w.key === 'crossbow' ? [0.6, 1, 0.5] : [1, 0.85, 0.4];
    for (let i = 0; i < n; i++) {
      const sp = this.spread() + (w.cone ? w.cone : 0);
      const d = spreadDir(b.yaw, b.pitch, sp);
      const wall = this.world.raycast(o, d, w.range);
      const hit = this.traceEnemies(o, d, wall.t);
      const t = hit ? hit.t : wall.t;
      const end = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
      if (blast) {
        // 폭발 화살: 맞은 곳(사람이면 그 사람 앞)에서 터짐 → 방장이 범위 피해 계산
        const bp = hit ? [o[0] + d[0] * (t - 0.05), o[1] + d[1] * (t - 0.05), o[2] + d[2] * (t - 0.05)] : wall.n ? [end[0] + wall.n[0] * 0.15, end[1] + wall.n[1] * 0.15, end[2] + wall.n[2] * 0.15] : end;
        this.o.send({ t: 'xb', p: bp.map(v => +v.toFixed(2)), s: this.shotSeq }, true);
        this.render.tracer(muzzle, end, [1, 0.55, 0.2]);
        if (this.fxOut.length < 4) this.fxOut.push([+end[0].toFixed(2), +end[1].toFixed(2), +end[2].toFixed(2), W_CODE[w.key]]);
        continue;
      }
      if (hit) {
        const e = per[hit.id] || (per[hit.id] = { head: 0, body: 0, leg: 0 });
        e[hit.part]++;
        if (hit.part === 'head') anyHead = true;
        this.render.hitSpark(end, hit.part === 'head');
      } else if (wall.n && t < w.range) this.render.impact(end, wall.n, w.key === 'crossbow');
      if (i < 4) this.render.tracer(muzzle, end, tcol);
      if (fxn < 3 && this.fxOut.length < 4 && (i === 0 || n > 1 && i % 3 === 0)) { fxn++; this.fxOut.push([+end[0].toFixed(2), +end[1].toFixed(2), +end[2].toFixed(2), W_CODE[w.key]]); }
    }
    const ids = Object.keys(per);
    for (const id of ids) {
      const e = per[id];
      if (n > 1) this.o.send({ t: 'hit', v: id, w: w.key, pel: e, s: this.shotSeq }, true);
      else this.o.send({ t: 'hit', v: id, w: w.key, part: e.head ? 'head' : e.body ? 'body' : 'leg', s: this.shotSeq }, true);
    }
    if (ids.length) this.hitMark(anyHead);
    play(w.sound);
    // 반동
    const k = w.kick * (0.8 + Math.random() * 0.4) * (b.crouch ? 0.75 : 1);
    b.pitch = Math.min(1.52, b.pitch + k);
    b.yaw += (Math.random() - 0.5) * 2 * w.kickSide;
    this.recoilAcc += k;
    this.bloom = Math.min(w.bloomMax, this.bloom + w.bloom);
    this.kick = 1; this.flashT = 0.05; this.lastShotT = performance.now();
    if (w.key === 'sniper') { this.scope = 0; setTimeout(() => play('bolt'), 250); }
    if (w.key === 'shotgun') setTimeout(() => play('pump'), 200);
    if (s.mag === 0 && s.res > 0) setTimeout(() => { if (this.me.alive && this.curKey() === w.key) this.startReload(); }, w.key === 'sniper' ? 600 : 250);
  }

  swingAttack(heavy) {
    if (this.fireCD > 0 || this.drawT < 1) return;
    const w = WEAPONS.knife;
    this.fireCD = heavy ? w.heavyInterval : w.interval;
    this.swingT = 0.001; this.heavySwing = heavy;
    play('knife');
    const b = this.me.body, o = this.eye(), d = dirOf(b.yaw, b.pitch);
    const wall = this.world.raycast(o, d, w.range).t;
    // 칼은 조금 넓게 (세 방향 검사)
    let hit = null;
    for (const dy of [0, -0.12, 0.12]) { hit = this.traceEnemies(o, dirOf(b.yaw + dy, b.pitch), Math.min(w.range, wall)); if (hit) break; }
    if (hit) { this.o.send({ t: 'hit', v: hit.id, w: 'knife', part: 'body', heavy: heavy ? 1 : 0 }, true); this.hitMark(false); play('stab'); }
  }

  throwNade() {
    const s = this.me.slots[4];
    if (!s || s.mag <= 0) return;
    s.mag = 0;
    const b = this.me.body, o = this.eye();
    const d = dirOf(b.yaw, b.pitch + 0.08);
    this.o.send({ t: 'nade', o: o.map(v => +v.toFixed(3)), d: d.map(v => +v.toFixed(4)) }, true);
    this.fireCD = 0.6; this.swingT = 0.001;
    setTimeout(() => { if (this.me.alive && this.me.cur === 4) this.switchTo(this.has(1) ? 1 : 2); }, 400);
  }

  tryPick() {
    const pk = this.nearPickup();
    if (!pk) return;
    const s = this.me.slots[1];
    this.o.send({ t: 'pick', id: pk.id, mag: s ? s.mag : 0, res: s ? s.res : 0 }, true);
  }
  dropPrimary() {
    const s = this.me.slots[1];
    if (!s) return;
    const b = this.me.body;
    this.o.send({ t: 'drop', mag: s.mag, res: s.res, d: [+(-Math.sin(b.yaw) * 1.2).toFixed(2), +(-Math.cos(b.yaw) * 1.2).toFixed(2)] }, true);
    this.me.slots[1] = null;
    if (this.me.cur === 1) { this.me.cur = 0; this.switchTo(2); }
  }
  nearPickup() {
    const b = this.me.body;
    let best = null, bd = 2.3;
    for (const pk of this.pickups.values()) {
      const d = Math.hypot(pk.p[0] - b.x, pk.p[2] - b.z);
      if (d < bd && Math.abs(pk.p[1] - b.y) < 2) { bd = d; best = pk; }
    }
    return best;
  }
  addPickup(pk) { this.pickups.set(pk.id, pk); this.render.addPickup(pk); }

  // ---------------------------------------------------------- 받은 메시지
  onMsg(m) {
    switch (m.t) {
      case 'w': this.onWorld(m); break;
      case 'roster': {
        const seen = new Set();
        for (const r of m.r) {
          seen.add(r.id);
          const old = this.roster.get(r.id);
          this.roster.set(r.id, { ...(old || {}), ...r });
          if (old && old.team !== r.team) { this.render.removeAvatar(r.id); const rr = this.remotes.get(r.id); if (rr) rr.team = r.team; }
        }
        for (const id of [...this.roster.keys()]) if (!seen.has(id)) this.roster.delete(id);
        break;
      }
      case 'spawn': {
        if (m.id === this.myId) this.spawnMe(m);
        else {
          const r = this.remote(m.id);
          r.alive = true; r.buf = [{ t: performance.now() - 500, x: m.p[0], y: m.p[1], z: m.p[2], yaw: m.yaw, pitch: 0, f: 8 | 64, w: W_CODE[m.w] || 1 }];
        }
        const ro = this.roster.get(m.id); if (ro) ro.alive = true;
        break;
      }
      case 'dmg': {
        const ro = this.roster.get(m.v); if (ro) ro.hp = m.hp;
        if (m.v === this.myId) {
          this.me.hp = m.hp;
          if (m.d > 0) {
            this.dmgFlash = Math.min(1, 0.35 + m.d / 80);
            play('hurt');
            if (m.a && m.a !== this.myId) this.dmgIndicator(m.ax, m.az);
          }
        }
        break;
      }
      case 'kill': this.onKill(m); break;
      case 'pk+': this.addPickup(m.pk); break;
      case 'pk-': this.pickups.delete(m.id); this.render.removePickup(m.id); break;
      case 'md+': this.meds.set(m.md.id, m.md); this.render.addMed(m.md); break;
      case 'md-': {
        this.meds.delete(m.id); this.render.removeMed(m.id);
        const ro = this.roster.get(m.by); if (ro) ro.hp = m.hp;
        if (m.by === this.myId) { this.me.hp = m.hp; play('heal'); this.healT = 1.2; }
        break;
      }
      case 'got': {
        this.me.slots[1] = { key: m.w, mag: m.mag, res: m.res };
        this.me.cur = 0; this.switchTo(1);
        play('pick');
        this.center(WEAPONS[m.w].name + ' 획득!', '#ffe27a', 1.2);
        break;
      }
      case 'nade': {
        this.render.addNade(m.id, nadeRun(m.s, this.world, WEAPONS.nade.fuse));
        const [dd, pan] = this.where(m.s.x, m.s.z); play('nade', dd, pan);
        break;
      }
      case 'boom': {
        if (m.id) this.render.removeNade(m.id);
        this.render.explosion(m.p, !!m.small);
        const [dd, pan] = this.where(m.p[0], m.p[2]); play(m.small ? 'pop' : 'boom', dd * 0.6, pan);
        const r = m.small ? 7 : 14;
        if (dd < r) this.render.shake = Math.max(this.render.shake, (r - dd) / (m.small ? 14 : 7));
        break;
      }
      case 'left': {
        this.feedAdd(`<span class="muted">${esc(m.name)} 님이 나갔어요</span>`);
        this.render.removeAvatar(m.id); this.remotes.delete(m.id); this.roster.delete(m.id);
        break;
      }
      case 'end': this.onEnd(m); break;
    }
  }

  remote(id) {
    let r = this.remotes.get(id);
    if (!r) { r = { buf: [], alive: false, cur: null, stepT: 0, reveal: 0, team: (this.roster.get(id) || {}).team ?? 1 }; this.remotes.set(id, r); }
    return r;
  }

  onWorld(m) {
    const now = performance.now();
    this.timeLeft = m.tl;
    for (const p of m.ps) {
      const id = p[0];
      if (id === this.myId) { this.protFlag = !!(p[6] & 64); continue; }
      const r = this.remote(id);
      r.alive = true;
      r.buf.push({ t: now, x: p[1], y: p[2], z: p[3], yaw: p[4], pitch: p[5], f: p[6], w: p[7] });
      if (r.buf.length > 30) r.buf.splice(0, r.buf.length - 30);
    }
    for (const f of m.fx) {
      if (f[0] === this.myId) continue;
      const r = this.remotes.get(f[0]);
      if (!r || !r.cur) continue;
      const wkey = W_FROM[f[4]] || 'rifle';
      const fd = dirOf(r.cur.yaw, r.cur.pitch);
      const from = [r.cur.x + fd[0] * 0.6, r.cur.y + (r.cur.crouch ? 1.0 : 1.45), r.cur.z + fd[2] * 0.6];
      const end = [f[1], f[2], f[3]];
      this.render.tracer(from, end, wkey === 'sniper' || wkey === 'marksman' ? [0.8, 0.95, 1] : wkey === 'crossbow' ? [0.6, 1, 0.5] : [1, 0.8, 0.35]);
      this.render.impact(end, null);
      const [dd, pan] = this.where(r.cur.x, r.cur.z);
      const snd = (WEAPONS[wkey] || WEAPONS.rifle).sound;
      if (wkey !== 'knife' && !(r.lastSnd && now - r.lastSnd < 60)) { r.lastSnd = now; play(snd, dd, pan); }
      r.reveal = now;
    }
  }

  where(x, z) {
    const b = this.me.body;
    const dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz);
    const rx = Math.cos(b.yaw), rz = -Math.sin(b.yaw);
    return [d, d > 0.1 ? (dx * rx + dz * rz) / d : 0];
  }

  spawnMe(m) {
    const me = this.me;
    me.alive = true; me.hp = 100;
    me.body = newBody(m.p[0], m.p[1], m.p[2], m.yaw);
    const W = WEAPONS[m.w];
    me.slots = { 1: { key: m.w, mag: W.mag, res: W.reserve }, 2: { key: 'pistol', mag: 12, res: WEAPONS.pistol.reserve }, 3: { key: 'knife' }, 4: { key: 'nade', mag: 1 } };
    me.cur = 1; me.prev = 2;
    this.reloadT = 0; this.drawT = 0; this.scope = 0; this.bloom = 0; this.recoilAcc = 0; this.fireCD = 0.3;
    this.protUntil = performance.now() + m.prot * 1000;
    this.showDeath(false);
    play('spawn');
  }

  onKill(m) {
    const k = this.roster.get(m.k), v = this.roster.get(m.v);
    if (k && m.k && m.k !== m.v) { k.kills = (k.kills || 0) + 1; if (m.h) k.hs = (k.hs || 0) + 1; }
    if (v) { v.deaths = (v.deaths || 0) + 1; v.alive = false; }
    this.score = m.score; this.updateScore();
    const wname = m.w === 'nade' ? '수류탄' : (WEAPONS[m.w] || {}).name || '';
    const kn = k ? `<span class="t${k.team}">${esc(k.name)}</span>` : '';
    const vn = v ? `<span class="t${v.team}">${esc(v.name)}</span>` : '';
    this.feedAdd(m.k && m.k !== m.v ? `${kn} <span class="wpn">[${wname}${m.h ? ' · 헤드샷' : ''}]</span> ${vn}` : `${vn} <span class="wpn">[자폭]</span>`, m.k === this.myId || m.v === this.myId);
    if (m.v !== this.myId) { this.render.killAvatar(m.v); const r = this.remotes.get(m.v); if (r) { r.alive = false; r.buf = []; r.cur = null; } }
    if (m.k === this.myId && m.v !== this.myId) {
      let msg = m.h ? '헤드샷!' : '처치!';
      if (MULTI[Math.min(5, m.m)]) msg = MULTI[Math.min(5, m.m)];
      if (m.s >= 5 && m.s % 5 === 0) msg = m.s + '연속 킬!';
      this.center(msg, m.h ? '#ffd24a' : '#ffffff', 1.6, v ? v.name + ' 처치' : '');
      play(m.h ? 'head' : 'kill');
    }
    if (m.v === this.myId) {
      this.me.alive = false; this.me.hp = 0; this.scope = 0; this.reloadT = 0;
      this.me.deadAt = performance.now(); this.me.respawnIn = m.re;
      this.killerPos = k && m.k !== m.v ? (this.remotes.get(m.k) || {}).cur : null;
      $('death-title').innerHTML = m.k && m.k !== m.v ? `${kn} 에게 당했어요 <span class="wpn">[${wname}${m.h ? ' · 헤드샷' : ''}]</span>` : '쓰러졌어요';
      this.showDeath(true);
    }
  }

  onEnd(m) {
    this.ended = true;
    if (document.pointerLockElement) document.exitPointerLock();
    $('pause').classList.add('hidden');
    const mine = this.roster.get(this.myId);
    play(m.winner === -1 ? 'lose' : (mine && m.winner === mine.team ? 'win' : 'lose'));
    this.o.onEnd && this.o.onEnd(m);
  }

  // ---------------------------------------------------------- 화면 표시
  feedAdd(html, mine) {
    const el = document.createElement('div');
    el.className = 'feed-item' + (mine ? ' mine' : '');
    el.innerHTML = html;
    const f = $('hud-feed');
    f.prepend(el);
    while (f.children.length > 6) f.lastChild.remove();
    setTimeout(() => { el.classList.add('fade'); setTimeout(() => el.remove(), 600); }, 6000);
  }
  center(text, color, sec, sub = '') {
    const c = $('center-msg');
    c.innerHTML = `<div style="color:${color}">${esc(text)}</div>${sub ? `<small>${esc(sub)}</small>` : ''}`;
    c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop');
    this.centerT = sec;
  }
  hitMark(head) {
    const h = $('hitmark'); h.classList.toggle('head', head);
    this.hitT = 0.18; play(head ? 'head' : 'hit');
  }
  dmgIndicator(ax, az) {
    const b = this.me.body;
    const ang = Math.atan2(-(ax - b.x), -(az - b.z));
    const rel = angWrap(ang - b.yaw);
    const el = document.createElement('div'); el.className = 'dmg-arc';
    el.style.transform = `translate(-50%,-50%) rotate(${-rel}rad)`;
    $('dmg-ind').appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }
  showDeath(on) { $('death').classList.toggle('hidden', !on); }
  updateScore() {
    $('sc-b').textContent = this.score[0]; $('sc-r').textContent = this.score[1];
    $('sc-target').textContent = '목표 ' + this.cfg.target + '킬';
  }

  buildMinimap() {
    const w = this.world, S = 180;
    const c = document.createElement('canvas'); c.width = S; c.height = S;
    const g = c.getContext('2d');
    this.mmScale = S / (Math.max(w.hx, w.hz) * 2 + 2);
    g.fillStyle = 'rgba(20,26,32,.75)'; g.fillRect(0, 0, S, S);
    const tx = (x) => S / 2 + x * this.mmScale, tz = (z) => S / 2 + z * this.mmScale;
    for (const b of w.boxes) {
      if (b.kind === 'roof') continue;
      const h = b.max[1];
      g.fillStyle = b.kind === 'outer' ? '#8a8f96' : h > 3 ? '#a9b0b8' : h > 1.5 ? '#7c858f' : '#5c6670';
      g.fillRect(tx(b.min[0]), tz(b.min[2]), (b.max[0] - b.min[0]) * this.mmScale, (b.max[2] - b.min[2]) * this.mmScale);
    }
    this.mmBg = c;
    this.mm = $('minimap').getContext('2d');
  }

  drawMinimap(now) {
    const g = this.mm, S = 180, k = this.mmScale;
    g.clearRect(0, 0, S, S);
    g.drawImage(this.mmBg, 0, 0);
    const tx = (x) => S / 2 + x * k, tz = (z) => S / 2 + z * k;
    for (const [id, r] of this.remotes) {
      if (!r.alive || !r.cur) continue;
      const mate = r.team === this.myTeam;
      if (!mate && now - r.reveal > 1500) continue;
      g.fillStyle = mate ? '#6fd0ff' : '#ff5a4a';
      g.beginPath(); g.arc(tx(r.cur.x), tz(r.cur.z), mate ? 3.5 : 4, 0, 7); g.fill();
    }
    g.fillStyle = '#5fe07a';
    for (const md of this.meds.values()) { const x = tx(md.p[0]), z = tz(md.p[2]); g.fillRect(x - 4, z - 1.5, 8, 3); g.fillRect(x - 1.5, z - 4, 3, 8); }
    const b = this.me.body;
    g.save(); g.translate(tx(b.x), tz(b.z)); g.rotate(-b.yaw);
    g.fillStyle = '#ffe14a'; g.beginPath(); g.moveTo(0, -7); g.lineTo(5, 5); g.lineTo(-5, 5); g.closePath(); g.fill();
    g.restore();
  }

  drawScoreboard() {
    const on = !!this.keys.Tab;
    const el = $('scoreboard');
    el.classList.toggle('hidden', !on);
    if (!on) return;
    let html = '';
    for (let t = 0; t < 2; t++) {
      const list = [...this.roster.values()].filter(r => r.team === t).sort((a, b) => (b.kills - a.kills) || (a.deaths - b.deaths));
      html += `<div class="sb-team t${t}"><h3>${TEAM_NAME[t]} <b>${this.score[t]}</b></h3><table><tr><th>이름</th><th>킬</th><th>데스</th><th>헤드샷</th></tr>` +
        list.map(r => `<tr class="${r.id === this.myId ? 'me' : ''}${r.alive === false ? ' dead' : ''}"><td>${esc(r.name)}${r.bot ? ' <small>봇</small>' : ''}</td><td>${r.kills || 0}</td><td>${r.deaths || 0}</td><td>${r.hs || 0}</td></tr>`).join('') + '</table></div>';
    }
    if (el.dataset.h !== html) { el.innerHTML = html; el.dataset.h = html; }
  }

  // ---------------------------------------------------------- 매 프레임
  frame(now) {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const me = this.me, b = me.body;
    const locked = document.pointerLockElement === this.o.canvas;
    const w = this.curW();

    if (me.alive && !this.ended) {
      const k = this.keys;
      const inp = locked ? {
        f: (k.KeyW ? 1 : 0) - (k.KeyS ? 1 : 0), s: (k.KeyD ? 1 : 0) - (k.KeyA ? 1 : 0),
        jump: !!this.jumpReq || (!!k.Space && b.onGround), crouch: !!k.KeyC || (this.kbLocked && !!k.ControlLeft), walk: !!(k.ShiftLeft || k.ShiftRight),
      } : { f: 0, s: 0, jump: false, crouch: false, walk: false };
      if (inp.jump && b.onGround) play('jump');
      this.jumpReq = false;
      const mul = w.speed * (this.scope && w.scopeSpeed ? w.scopeSpeed : 1);
      stepBody(b, inp, dt, this.world, mul);
      if (b.y < -5) b.y = 0;
      // 발소리 (걷기·앉기는 조용)
      const sp = Math.hypot(b.vx, b.vz);
      if (b.onGround && sp > 3 && !inp.walk && !b.crouch) { this.stepT -= dt; if (this.stepT <= 0) { this.stepT = 0.37; play('step', 9); } }
      this.bob += dt * sp * 1.6;
      // 무기
      this.fireCD -= dt;
      this.bloom = Math.max(0, this.bloom - dt * (w.key === 'rifle' ? 0.09 : 0.15));
      if (now - this.lastShotT > 130 && this.recoilAcc > 0) { const r = Math.min(this.recoilAcc, dt * 0.22); this.recoilAcc -= r; b.pitch -= r * 0.75; }
      if (this.drawT < 1) this.drawT = Math.min(1, this.drawT + dt / 0.45);
      if (this.reloadT > 0) {
        this.reloadT -= dt;
        if (this.reloadT <= 0) {
          const s = me.slots[me.cur];
          if (s) { const need = w.mag - s.mag, take = Math.min(need, s.res); s.mag += take; s.res -= take; }
        }
      }
      if (this.swingT > 0) { this.swingT += dt / (this.heavySwing ? 0.5 : 0.3); if (this.swingT >= 1) this.swingT = 0; }
      const trig = locked && this.mouse[0];
      if (trig && this.fireCD <= 0 && this.reloadT <= 0 && this.drawT >= 1) {
        if (w.auto || this.mouseEdge[0]) this.shoot();
      }
    } else if (!me.alive && !this.ended) {
      // 죽었을 때: 천천히 바닥으로, 범인 쪽 보기
      b.eye = Math.max(0.35, b.eye - dt * 1.5);
      if (this.killerPos) { const kp = this.killerPos; const want = Math.atan2(-(kp.x - b.x), -(kp.z - b.z)); b.yaw += angWrap(want - b.yaw) * Math.min(1, dt * 3); b.pitch *= 0.95; }
      const left = Math.max(0, me.respawnIn - (now - me.deadAt) / 1000);
      $('death-time').textContent = me.deadAt ? `${left.toFixed(1)}초 뒤 부활` : '';
    }
    this.mouseEdge = [false, false, false];
    this.kick = Math.max(0, this.kick - dt * 9);
    this.flashT -= dt;

    // 다른 사람 위치 (조금 늦게 = 부드럽게)
    const rt = now - this.interpDelay;
    for (const [id, r] of this.remotes) {
      if (!r.alive || !r.buf.length) continue;
      let a = r.buf[0], c = r.buf[r.buf.length - 1];
      for (let i = r.buf.length - 1; i >= 0; i--) if (r.buf[i].t <= rt) { a = r.buf[i]; c = r.buf[Math.min(i + 1, r.buf.length - 1)]; break; }
      const span = c.t - a.t, k = span > 0 ? Math.max(0, Math.min(1, (rt - a.t) / span)) : 1;
      const s = r.cur || (r.cur = {});
      s.x = a.x + (c.x - a.x) * k; s.y = a.y + (c.y - a.y) * k; s.z = a.z + (c.z - a.z) * k;
      s.yaw = a.yaw + angWrap(c.yaw - a.yaw) * k; s.pitch = a.pitch + (c.pitch - a.pitch) * k;
      s.flags = c.f; s.crouch = !!(c.f & 1); s.w = c.w;
      const ro = this.roster.get(id);
      if (ro) r.team = ro.team;
      const av = this.render.avatar(id, r.team, ro ? ro.name : '?');
      av.setWeapon(W_FROM[s.w] || 'rifle');
      av.update(s, dt);
      // 다른 사람 발소리
      if ((s.flags & 32) && (s.flags & 8) && !(s.flags & 17)) {
        r.stepT -= dt;
        if (r.stepT <= 0) { r.stepT = 0.37; const [dd, pan] = this.where(s.x, s.z); if (dd < 30) play('step', dd * 0.8, pan); }
      }
    }
    // 오래 소식 없는 사람은 숨기기
    for (const [id, r] of this.remotes) if (r.alive && r.buf.length && now - r.buf[r.buf.length - 1].t > 3000) { r.alive = false; this.render.removeAvatar(id); }

    // 카메라
    const fov = this.curFov();
    this.render.setCamera(b.x, b.y + b.eye, b.z, b.yaw, b.pitch, fov);
    const scoped = this.scope > 0 && me.alive;
    this.render.updateViewmodel({
      key: this.curKey(), bob: this.bob, kick: this.kick, reload: this.reloadT > 0 ? 1 - this.reloadT / w.reload : 0,
      draw: this.drawT, swing: this.swingT, flash: this.flashT > 0 ? 1 : 0, hidden: scoped || !me.alive,
      sway: [0, b.onGround ? 0 : 0.02],
    });
    this.render.render(dt);

    // 내 상태 보내기 (1초에 20번)
    this.sendT -= dt;
    if (this.sendT <= 0 && me.alive && !this.ended) {
      this.sendT = this.o.relay ? 0.12 : 0.05;
      const s1 = me.slots[1];
      const sp = Math.hypot(b.vx, b.vz);
      const flags = (b.crouch ? 1 : 0) | (scoped ? 2 : 0) | (this.reloadT > 0 ? 4 : 0) | (b.onGround ? 8 : 0) | (this.keys.ShiftLeft || this.keys.ShiftRight ? 16 : 0) | (sp > 0.5 ? 32 : 0);
      this.o.send({
        t: 'st', p: [+b.x.toFixed(2), +b.y.toFixed(2), +b.z.toFixed(2)], yw: +b.yaw.toFixed(3), pt: +b.pitch.toFixed(3), f: flags,
        w: W_CODE[this.curKey()], fx: this.fxOut.length ? this.fxOut : undefined, pr: s1 ? s1.key : null, am: s1 ? [s1.mag, s1.res] : undefined,
      }, this.fxOut.length > 0);
      this.fxOut = [];
    }

    this.drawHud(now, dt, w, scoped);
  }

  drawHud(now, dt, w, scoped) {
    const me = this.me;
    $('hud-hp').textContent = Math.max(0, me.hp);
    const bar = $('hud-hpbar'); bar.style.width = Math.max(0, me.hp) + '%'; bar.classList.toggle('low', me.hp <= 30);
    const s = me.slots[me.cur];
    $('hud-wname').textContent = w.key === 'crossbow' ? (this.blastMode ? '유탄발사기 · 유탄' : '유탄발사기 · 기본 화살') : w.name;
    $('hud-ammo').innerHTML = w.melee ? '∞' : w.throwable ? `${s ? s.mag : 0}` : s ? `${s.mag}<small> / ${s.res}</small>` : '-';
    $('hud-ammo').classList.toggle('low', !!(s && w.mag && s.mag <= Math.ceil(w.mag * 0.2)));
    const slots = [1, 2, 3, 4].map(k => {
      const sl = me.slots[k];
      const name = k === 3 ? '칼' : sl ? WEAPONS[sl.key].name : k === 1 ? '(없음)' : '';
      const off = !this.has(k);
      return `<span class="${me.cur === k ? 'on' : ''}${off ? ' off' : ''}">${k} ${name}</span>`;
    }).join('');
    if (this._slots !== slots) { $('hud-slots').innerHTML = slots; this._slots = slots; }
    const mm = Math.floor(this.timeLeft / 60), ss = this.timeLeft % 60;
    $('hud-time').textContent = `${mm}:${String(ss).padStart(2, '0')}`;
    // 조준선 (퍼짐에 따라 벌어짐)
    const gap = Math.min(70, 4 + this.spread() * 420 * (FOV / this.curFov()));
    const xh = $('xhair');
    xh.style.setProperty('--gap', gap.toFixed(1) + 'px');
    xh.classList.toggle('hidden', scoped || !me.alive || w.key === 'sniper');
    $('xdot').classList.toggle('hidden', scoped || !me.alive);
    $('scope').classList.toggle('hidden', !scoped);
    $('scope').classList.toggle('light', !!(scoped && w.lightScope));
    this.hitT -= dt; $('hitmark').classList.toggle('show', this.hitT > 0);
    this.centerT -= dt; $('center-msg').classList.toggle('hidden', this.centerT <= 0);
    this.dmgFlash = Math.max(0, this.dmgFlash - dt * 1.6);
    $('vignette').style.opacity = Math.max(this.dmgFlash, me.alive && me.hp <= 30 ? 0.35 : 0).toFixed(2);
    $('hud-prot').classList.toggle('hidden', !(me.alive && now < this.protUntil));
    this.healT = (this.healT || 0) - dt;
    $('hud-heal').classList.toggle('hidden', !(this.healT > 0));
    $('hud-reload').classList.toggle('hidden', !(this.reloadT > 0));
    // 줍기 안내
    const pk = me.alive ? this.nearPickup() : null;
    const hint = $('hud-pick');
    if (pk) { hint.classList.remove('hidden'); hint.textContent = `E: ${WEAPONS[pk.w].name} 줍기 (탄 ${pk.mag}/${pk.res})`; } else hint.classList.add('hidden');
    // 조준한 적 이름
    let en = '';
    if (me.alive) {
      const b = me.body, o = this.eye(), d = dirOf(b.yaw, b.pitch);
      const wall = this.world.raycast(o, d, 80).t;
      const h = this.traceEnemies(o, d, wall);
      if (h) { const r = this.roster.get(h.id); en = r ? r.name : ''; }
    }
    const ee = $('enemy-name'); if (ee.textContent !== en) ee.textContent = en;
    this.drawMinimap(now);
    this.drawScoreboard();
  }

  resize() {
    const c = this.o.canvas;
    const w = c.clientWidth || window.innerWidth, h = c.clientHeight || window.innerHeight;
    this.render.resize(w, h);
  }

  stop() {
    this.running = false;
    window.removeEventListener('keydown', this.h.kd);
    window.removeEventListener('keyup', this.h.ku);
    window.removeEventListener('mouseup', this.h.mu);
    window.removeEventListener('mousemove', this.h.mm);
    window.removeEventListener('resize', this.onResize);
    const c = this.o.canvas;
    c.removeEventListener('mousedown', this.h.md);
    c.removeEventListener('wheel', this.h.wheel);
    c.removeEventListener('contextmenu', this.h.cm);
    document.removeEventListener('pointerlockchange', this.h.plc);
    document.removeEventListener('fullscreenchange', this.h.fs);
    if (document.pointerLockElement) document.exitPointerLock();
    try { if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock(); } catch (e) { /* */ }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    this.render.dispose();
  }
}
