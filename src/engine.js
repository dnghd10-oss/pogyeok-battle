// =====================================================================
// 포격 대작전 - 게임 규칙과 물리 (화면 그리기와 분리)
// 같은 seed와 같은 입력이면 모든 컴퓨터에서 같은 결과가 나오도록 만듦
// =====================================================================

export const VW = 800;          // 화면에 보이는 가로 크기(논리 좌표)
export const VH = 360;          // 맵 세로 크기
import { CFG_MAX_HP, CFG_TURN_SECONDS, CFG_FUEL, CFG_MISSILE_SPEED } from './config.js';

export const FUEL = CFG_FUEL;   // 한 차례에 쓸 수 있는 이동 연료
export const CLIMB = 7;         // 한 칸 이동할 때 올라갈 수 있는 최대 높이
export const STEPS = CFG_MISSILE_SPEED; // 한 프레임에 계산하는 포탄 이동 횟수 (작을수록 느리게 보임)
export const GRAVITY = 0.06;
export const TURN_SECONDS = CFG_TURN_SECONDS; // 한 차례 제한 시간
export const MAX_HP = CFG_MAX_HP; // 체력 (낮추면 경기가 빨리 끝나요)

export const MAPS = {
  desert:  { name: '사막', sky: '#FAEEDA', top: '#EF9F27', body: '#FAC775', pat: '#F2B656', edge: '#854F0B', wm: 1.6, pits: 0,
             desc: '모래 언덕과 공중 바위섬 · 바람이 강하고 땅이 잘 파여요' },
  jungle:  { name: '밀림', sky: '#EAF3DE', top: '#639922', body: '#C98B4A', pat: '#A8713A', edge: '#412402', wm: 1.0, pits: 2,
             desc: '풀숲 섬과 낭떠러지 아래 발판 · 바람이 약해요' },
  glacier: { name: '빙하', sky: '#E6F1FB', top: '#FFFFFF', body: '#85B7EB', pat: '#B5D4F4', edge: '#185FA5', wm: 1.2, pits: 2,
             desc: '얼음 봉우리와 크레바스 아래 얼음 발판 · 단단해서 덜 파여요', hard: true },
};

// 캐릭터 4종. dmg = 정통으로 맞았을 때 피해, R = 피해 반경, crater = 땅이 파이는 반경, pr = 포탄 크기(맞는 판정)
export const TYPES = [
  { key: 'boom',   name: '붐붐', role: '기본형', desc: '미사일 1발 · 피해 15 · 폭발이 커서 맞히기 쉬움',
    dmg: 15, R: 30, crater: 30, pr: 5, len: 18, piv: [4, -20],  h: 36, ms: 1.0,  mb: '#5F5E5A', mt: '#E24B4A', spread: [0] },
  { key: 'popcorn', name: '팝콘', role: '산탄형', desc: '꼬마 미사일 6발 부채꼴 · 맞은 발 수에 따라 3발 15, 4발 18, 5발 22, 6발 28',
    dmg: 5,  R: 14, crater: 19, pr: 2.5, len: 13, piv: [-3, -20], h: 28, ms: 0.6,  mb: '#888780', mt: '#EF9F27', spread: [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5],
    // 한 번 쏠 때 같은 캐릭터가 맞은 발 수별 누적 피해 (1발 5, 2발 10, 3발 15, 4발 18, 5발 22, 6발 28)
    volley: [0, 5, 10, 15, 18, 22, 28] },
  { key: 'pin',    name: '핀',   role: '저격형', desc: '가는 미사일 1발 · 피해 25 · 작아서 맞히기 어려움',
    dmg: 25, R: 11, crater: 16, pr: 2.2, len: 24, piv: [8, -32],  h: 44, ms: 0.55, mb: '#2C2C2A', mt: '#FAC775', spread: [0] },
  { key: 'mole',   name: '두더', role: '굴착형', desc: '드릴 미사일 · 피해 11 · 땅을 넓게 파냄',
    dmg: 11, R: 20, crater: 37, pr: 4, len: 24, piv: [-2, -22], h: 30, ms: 0.85, mb: '#888780', mt: '#D3D1C7', spread: [0], digger: true },
];

export const EYES = ['점눈', '웃는눈', '졸린눈', '반짝눈'];
export const HATS = ['없음', '왕관', '고깔', '리본', '새싹'];
export const TEAM_NAMES = ['빨강팀', '파랑팀'];
// 맵 가로 크기 (화면 한 칸 = 800). 1:1도 두 캐릭터가 한 화면에 다 보이지는 않을 정도
export const MAP_WIDTH = { 1: 1300, 2: 1550, 3: 2400, 4: 2800 };   // 3:3, 4:4는 인원이 많아 더 넓게

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomWind(rng = Math.random) {
  return Math.round((rng() * 2 - 1) * 5);
}

export class Battle {
  /**
   * opts: { seed, map, size, mode('solo'|'team'|'practice'), wind, players: [{uid,name,team,type,eye,hat}] }
   */
  constructor(opts) {
    this.mode = opts.mode;
    this.mapKey = opts.map;
    this.map = MAPS[opts.map];
    this.size = opts.size;
    this.W = MAP_WIDTH[opts.size] || 1300;
    this.mask = new Uint8Array(this.W * VH);
    this.rng = mulberry32(opts.seed);
    this.surface = new Float32Array(this.W);
    this.genTerrain();

    const perTeam = [[], []];
    opts.players.forEach((p, i) => perTeam[p.team].push(i));
    const spots = this.pickSpawns(perTeam[0].length, perTeam[1].length);
    const used = [0, 0];
    this.players = opts.players.map((p, i) => {
      const [x, y] = spots[p.team][used[p.team]++];
      return {
        uid: p.uid, name: p.name, team: p.team, type: p.type | 0, eye: p.eye | 0, hat: p.hat | 0,
        idx: i, x, y, hp: MAX_HP, ang: 45, la: null, lp: null,
        fell: false, dead: false, absent: false, fuel: FUEL, dmg: 0, ff: 0, kills: 0,
      };
    });
    // 차례 순서: 빨강1, 파랑1, 빨강2, 파랑2 ...
    this.order = [];
    const n = Math.max(perTeam[0].length, perTeam[1].length);
    for (let k = 0; k < n; k++) {
      if (perTeam[0][k] !== undefined) this.order.push(perTeam[0][k]);
      if (perTeam[1][k] !== undefined) this.order.push(perTeam[1][k]);
    }
    this.ptr = 0;
    this.turnNo = 1;
    this.wind = opts.wind ?? 0;
    this.shots = [];
    this.fx = [];
    this.pops = [];
    this.debris = [];        // 드릴이 파낸 흙 부스러기 (보기용)
    this.phase = 'aim';      // aim -> flying -> settled -> (nextTurn) aim ... -> over
    this.shooter = null;
    this.frame = 0;
    this.dirty = null;       // 다시 칠해야 하는 지형 가로 범위 [x0, x1]
    this.moving = 0;
  }

  // ------------------------------------------------------------ 지형
  // 같은 지형이라도 판마다 모양(layout), 언덕 높이·간격, 섬·낭떠러지 위치가 달라짐
  genTerrain() {
    const W = this.W, rng = this.rng, key = this.mapKey, mask = this.mask;
    const R = (lo, hi) => lo + rng() * (hi - lo);
    const a = R(0, 6.28), a2 = R(0, 6.28);
    const layouts = ['rolling', 'mountain', 'valley', 'terraces', 'twin'];
    const layout = layouts[Math.floor(rng() * layouts.length)];
    this.layout = layout;
    this.layoutName = { rolling: '물결 언덕', mountain: '가운데 큰 산', valley: '깊은 계곡', terraces: '계단 언덕', twin: '쌍둥이 언덕' }[layout];
    const base = { desert: 246, jungle: 240, glacier: 215 }[key] + R(-15, 15);
    const amp1 = { desert: 36, jungle: 38, glacier: 66 }[key] * R(0.55, 1.35);
    const wl1 = { desert: 216, jungle: 144, glacier: 180 }[key] * R(0.65, 1.4);
    const amp2 = { desert: 14, jungle: 19, glacier: 10 }[key] * R(0.4, 1.6);
    const wl2 = { desert: 72, jungle: 54, glacier: 48 }[key] * R(0.7, 1.4);
    const bumpH = R(55, 95), bumpW = W * R(0.1, 0.16);
    const g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
    const raw = (x) => {
      let y = key === 'glacier'
        ? base - 10 + amp1 * Math.abs(Math.sin(x / wl1 + a)) + amp2 * Math.sin(x / wl2 + a2)
        : base + amp1 * Math.sin(x / wl1 + a) + amp2 * Math.sin(x / wl2 + a2);
      if (layout === 'mountain') y -= bumpH * g(x, W / 2, bumpW);
      else if (layout === 'valley') y += bumpH * 0.6 * g(x, W / 2, bumpW * 1.3) - 20;
      else if (layout === 'twin') y -= bumpH * 0.75 * (g(x, W * 0.33, bumpW * 0.8) + g(x, W * 0.67, bumpW * 0.8));
      return y;
    };
    const S = (x) => {
      let y = raw(x);
      if (layout === 'terraces') {   // 평평한 단 + 짧은 경사로
        const t = y / 24, f = t - Math.floor(t);
        y = (Math.floor(t) + (f < 0.7 ? 0 : (f - 0.7) / 0.3)) * 24;
      }
      return Math.max(120, Math.min(VH - 30, y));
    };
    // 낭떠러지 (밀림, 빙하): 개수와 위치가 매번 다름
    const pits = [];
    if (this.map.pits) {
      const n = 1 + Math.floor(rng() * (1 + Math.floor(W / 650)));   // 1:1은 1~3개, 4:4는 1~4개
      const lo = W * 0.18, hi = W * 0.82, span = (hi - lo) / n;
      for (let k = 0; k < n; k++) {
        const cx = lo + span * k + span * R(0.3, 0.7), w = Math.min(R(100, 150), span * 0.5);
        pits.push([cx - w / 2, cx + w / 2, cx, w]);
      }
    }
    for (let x = 0; x < W; x++) {
      const s = Math.round(S(x));
      this.surface[x] = s;
      if (pits.some(p => x >= p[0] && x < p[1])) continue;
      for (let y = s; y < VH; y++) mask[y * W + x] = 1;
    }
    // 낭떠러지 아래 짧은 발판 (가끔 2개)
    for (const p of pits) {
      if (rng() < 0.3 && p[3] > 120) {
        this.blob(p[0] + p[3] * 0.3, p[3] * 0.32, Math.round(Math.min(VH - 50, S(p[2]) + R(45, 70))), 7, 10, 0);
        this.blob(p[0] + p[3] * 0.72, p[3] * 0.32, Math.round(Math.min(VH - 45, S(p[2]) + R(70, 95))), 7, 10, 0);
      } else {
        this.blob(p[2], Math.min(p[3] - 45, R(60, 90)), Math.round(Math.min(VH - 55, S(p[2]) + R(55, 90))), 7, 12, 0);
      }
    }
    // 공중 섬: 개수, 크기, 높이가 매번 다름
    const n = Math.max(2, Math.round(W / 330) + Math.floor(R(-1, 2)));
    const sp = (W * 0.84) / n;
    for (let k = 0; k < n; k++) {
      const cx = W * 0.08 + sp * k + sp * R(0.2, 0.8), w = Math.min(R(70, 180), sp * 0.85);
      const top = Math.round(Math.min(R(60, 170), S(cx) - 95));
      if (top >= 40) this.blob(cx, w, top, R(9, 14), R(16, 34), R(1, 4));
    }
  }

  // 시작 위치: 빨강팀은 왼쪽 1/3, 파랑팀은 오른쪽 1/3 안에서 무작위 (공중 섬 위도 가능)
  pickSpawns(n0, n1) {
    const W = this.W, rng = this.rng, all = [];
    const ok = (x) => {
      let y = -1;
      for (let yy = 0; yy < VH - 10; yy++) if (this.solid(x, yy)) { y = yy - 1; break; }
      if (y < 60) return null;
      let support = 0;   // 발 밑 7곳 중 5곳 이상이 바로 아래(8칸 안)에 땅이어야 함
      for (let k = -12; k <= 12; k += 4) { for (let h = 1; h <= 8; h++) if (this.solid(x + k, y + h)) { support++; break; } }
      if (support < 5) return null;
      for (const k of [-10, 0, 10]) for (let h = 24; h < 64; h += 4) if (this.solid(x + k, y - h)) return null; // 머리 위가 막히면 안 됨
      return [x, y];
    };
    const region = (team) => {
      const w = this.size === 1 ? Math.min(W * 0.3, 380) : W * 0.34;
      return team === 0 ? [50, 50 + w] : [W - 50 - w, W - 50];
    };
    const out = [[], []];
    for (const [team, n] of [[0, n0], [1, n1]]) {
      const [lo, hi] = region(team);
      for (let i = 0; i < n; i++) {
        let spot = null;
        for (let tries = 0; tries < 300 && !spot; tries++) {
          const x = Math.round(lo + rng() * (hi - lo));
          const s = ok(x);
          if (!s) continue;
          const onIsland = s[1] < this.surface[x] - 6;   // 공중 섬 위 시작은 가끔만
          if (onIsland && tries < 250 && rng() > 0.08) continue;
          if (all.every(q => Math.abs(q[0] - s[0]) >= 70)) spot = s;
        }
        if (!spot) {  // 자리가 없으면 왼쪽/오른쪽 끝부터 차례로 찾기
          for (let x = team === 0 ? 40 : W - 40; x > 30 && x < W - 30 && !spot; x += team === 0 ? 7 : -7) {
            const s = ok(x);
            if (s && all.every(q => Math.abs(q[0] - s[0]) >= 45)) spot = s;
          }
        }
        if (!spot) spot = [team === 0 ? 60 + i * 50 : W - 60 - i * 50, Math.round(this.surface[team === 0 ? 60 : W - 60]) - 1];
        all.push(spot); out[team].push(spot);
      }
      out[team].sort((p, q) => team === 0 ? p[0] - q[0] : q[0] - p[0]);
    }
    return out;
  }

  blob(cx, w, top, th, belly, bump) {
    const W = this.W;
    for (let x = Math.round(cx - w / 2); x < cx + w / 2; x++) {
      if (x < 0 || x >= W) continue;
      const u = (x - cx) / (w / 2);
      const t0 = Math.round(top + bump * Math.sin(x / 9));
      const b = Math.round(top + th + belly * Math.sqrt(Math.max(0, 1 - u * u)));
      for (let y = Math.max(0, t0); y < Math.min(VH, b); y++) this.mask[y * W + x] = 1;
    }
  }

  solid(x, y) {
    x = Math.round(x); y = Math.round(y);
    return x >= 0 && x < this.W && y >= 0 && y < VH && this.mask[y * this.W + x] === 1;
  }

  // ------------------------------------------------------------ 플레이어
  get cur() { return this.players[this.order[this.ptr]]; }
  dir(p) { return p.team === 0 ? 1 : -1; }
  alive(p) { return !p.dead && !p.fell && !p.absent; }

  grounded(p) {
    if (p.y + 1 >= VH) return false;
    for (let k = -9; k <= 9; k += 3) if (this.solid(p.x + k, p.y + 1)) return true;
    return false;
  }

  pivot(p) {
    const t = TYPES[p.type], d = this.dir(p);
    return [p.x + d * t.piv[0], p.y + t.piv[1]];
  }

  // 한 칸 이동. 오르막은 연료를 많이, 내리막은 적게 씀
  step(p, d) {
    const nx = p.x + d;
    if (nx < 20 || nx > this.W - 20) return false;
    let ny = p.y, up = 0;
    while (this.solid(nx, ny) || this.solid(nx + d * 9, ny)) { ny--; up++; if (up > CLIMB) return false; }
    let g = ny, down = 0;
    while (!this.solid(nx, g + 1) && !this.solid(nx + d * 9, g + 1) && !this.solid(nx - d * 9, g + 1) && down < 8) { g++; down++; }
    const dy = up > 0 ? -up : down;
    const cost = dy < 0 ? 1 + 0.9 * (-dy) : (dy > 0 && down < 8) ? Math.max(0.35, 1 - 0.22 * dy) : 1;
    if (p.fuel < cost) return false;
    p.fuel -= cost; p.x = nx; p.y = down < 8 ? g : ny;
    return true;
  }

  // 현재 차례 플레이어를 d(-1 왼쪽, 1 오른쪽) 방향으로 n칸 이동
  move(d, n = 1) {
    if (this.phase !== 'aim') return false;
    const p = this.cur;
    if (!this.alive(p) || !this.grounded(p)) return false;
    let moved = false;
    for (let i = 0; i < n; i++) { if (!this.step(p, d)) break; moved = true; }
    return moved;
  }

  setAngle(a) {
    if (this.phase !== 'aim') return;
    this.cur.ang = Math.max(5, Math.min(85, Math.round(a)));
  }

  // power: 0~100, jseed: 산탄 흩어짐용 seed
  fire(power, jseed = 1) {
    if (this.phase !== 'aim') return false;
    const p = this.cur, t = TYPES[p.type], d = this.dir(p);
    const vmax = Math.sqrt(this.W * 0.95 * GRAVITY);  // 힘 100이면 맵 너비의 95%까지 날아감
    const v = Math.max(0, Math.min(100, power)) / 100 * vmax;
    const r = mulberry32(jseed);
    const [px, py] = this.pivot(p);
    p.la = p.ang; p.lp = Math.round(power);
    for (const o of t.spread) {
      const a = (p.ang + o) * Math.PI / 180;
      const vv = t.spread.length > 1 ? v * (0.97 + r() * 0.06) : v;
      this.shots.push({
        x: px + Math.cos(a) * t.len * d, y: py - Math.sin(a) * t.len,
        vx: Math.cos(a) * vv * d, vy: -Math.sin(a) * vv, type: p.type, owner: p.idx, age: 0, tr: [],
      });
    }
    this.shooter = p;
    this.volleyHits = {};   // 이번 발사에서 캐릭터별로 맞은 발 수 (산탄형용)
    this.phase = 'flying';
    return true;
  }

  // 미리 계산: 이 각도와 힘으로 쏘면 어디에 떨어질까 (컴퓨터 상대용, 게임 상태는 바꾸지 않음)
  predict(p, ang, power) {
    const t = TYPES[p.type], d = this.dir(p);
    const vmax = Math.sqrt(this.W * 0.95 * GRAVITY);
    const v = Math.max(0, Math.min(100, power)) / 100 * vmax, a = ang * Math.PI / 180;
    const [px, py] = this.pivot(p);
    const s = { x: px + Math.cos(a) * t.len * d, y: py - Math.sin(a) * t.len, vx: Math.cos(a) * v * d, vy: -Math.sin(a) * v };
    for (let age = 1; age < 3000; age++) {
      s.vx += this.wind * 0.0012 * this.map.wm; s.vy += GRAVITY; s.x += s.vx; s.y += s.vy;
      if (s.x < 0 || s.x >= this.W || s.y > VH + 10) return { x: s.x, y: s.y, out: true };
      if (s.y >= 0 && this.solid(s.x, s.y)) return { x: s.x, y: s.y };
      for (const q of this.players) {
        if (!this.alive(q) || (q === p && age < 25)) continue;
        if (Math.abs(s.x - q.x) < 16 + t.pr && s.y > q.y - TYPES[q.type].h - t.pr && s.y < q.y + 2) return { x: s.x, y: s.y, hit: q };
      }
    }
    return { x: s.x, y: s.y, out: true };
  }

  stepShot(s) {
    s.vx += this.wind * 0.0012 * this.map.wm;
    s.vy += GRAVITY;
    s.x += s.vx; s.y += s.vy; s.age++;
    if (s.age % 3 === 0) { s.tr.push([s.x, s.y]); if (s.tr.length > 28) s.tr.shift(); }
    if (s.x < 0 || s.x >= this.W || s.y > VH + 10) return 'gone';
    if (s.y >= 0 && this.solid(s.x, s.y)) return 'hit';
    const pr = TYPES[s.type].pr;
    for (const p of this.players) {
      if (!this.alive(p) || (p.idx === s.owner && s.age < 25)) continue;
      if (Math.abs(s.x - p.x) < 16 + pr && s.y > p.y - TYPES[p.type].h - pr && s.y < p.y + 2) return 'hit';
    }
    return null;
  }

  boom(s) {
    const t = TYPES[s.type];
    const C = t.crater ?? t.R;
    const R = this.map.hard ? Math.round(C * 0.7) : C;   // 땅이 파이는 크기 (빙하는 단단해서 덜 파임)
    const cx = Math.round(s.x), cy = Math.round(s.y), W = this.W;
    for (let y = Math.max(0, cy - R); y < Math.min(VH, cy + R); y++)
      for (let x = Math.max(0, cx - R); x < Math.min(W, cx + R); x++)
        if ((x - cx) ** 2 + (y - cy) ** 2 <= R * R) this.mask[y * W + x] = 0;
    this.markDirty(cx - R - 3, cx + R + 3);
    const shooter = this.players[s.owner];
    for (const p of this.players) {
      if (!this.alive(p)) continue;
      const d = Math.hypot(p.x - cx, p.y - TYPES[p.type].h / 2 - cy);
      let dmg = 0;
      if (d <= t.R * 0.5 + 12) dmg = t.dmg;
      else if (d <= t.R + 16) dmg = Math.round(t.dmg * 0.5);
      if (dmg && t.volley) {   // 산탄형: 맞은 발 수에 따라 정해진 누적 피해가 되도록
        const k = Math.min((this.volleyHits[p.idx] || 0) + 1, t.volley.length - 1);
        this.volleyHits[p.idx] = k;
        dmg = t.volley[k] - t.volley[k - 1];
      }
      if (dmg) this.damage(p, dmg, shooter);
    }
    this.fx.push({ x: cx, y: cy, r: R, t: 18 });
    if (t.digger) {   // 파낸 흙이 사방으로 튀는 효과 (보기용, 결과에 영향 없음)
      for (let k = 0; k < 14; k++) {
        const ang = Math.PI * (1.05 + k / 13 * 0.9);
        this.debris.push({ x: cx, y: cy, vx: Math.cos(ang) * (1.5 + (k % 3)), vy: Math.sin(ang) * (2.5 + (k % 4) * 0.6), t: 34 });
      }
    }
  }

  damage(p, dmg, shooter) {
    const real = Math.min(dmg, p.hp);
    p.hp -= dmg;
    if (shooter) {
      if (shooter.team !== p.team) shooter.dmg += real;
      else if (shooter !== p) shooter.ff += real;
    }
    this.pops.push({ x: p.x + (Math.random() * 16 - 8), y: p.y - 55, txt: '-' + dmg, t: 60, team: p.team });
    if (p.hp <= 0 && !p.dead) {
      p.hp = 0; p.dead = true;
      if (shooter && shooter.team !== p.team) shooter.kills++;
      this.pops.push({ x: p.x, y: p.y - 75, txt: '격파!', t: 70, team: p.team });
    }
  }

  markDirty(x0, x1) {
    x0 = Math.max(0, x0); x1 = Math.min(this.W - 1, x1);
    this.dirty = this.dirty ? [Math.min(this.dirty[0], x0), Math.max(this.dirty[1], x1)] : [x0, x1];
  }

  // 매 프레임 호출
  update() {
    this.frame++;
    for (let k = 0; k < STEPS; k++) {
      this.shots = this.shots.filter(s => {
        const r = this.stepShot(s);
        if (r === 'hit') { this.boom(s); return false; }
        return r !== 'gone';
      });
    }
    // 떨어지기
    for (const p of this.players) {
      if (p.fell || p.absent) continue;
      for (let k = 0; k < 3; k++) {
        if (this.grounded(p)) break;
        p.y++;
        if (p.y > VH + 20) {
          p.fell = true;
          if (!p.dead) {
            p.hp = 0; p.dead = true;
            const s = this.phase === 'flying' ? this.shooter : null;
            if (s && s.team !== p.team) s.kills++;
          }
          this.pops.push({ x: p.x, y: VH - 30, txt: '낙사!', t: 70, team: p.team });
          if (this.phase === 'aim' && p === this.cur) this.phase = 'flying'; // 내 차례에 떨어지면 차례 종료
          break;
        }
      }
    }
    this.fx = this.fx.filter(f => --f.t > 0);
    this.pops = this.pops.filter(p => --p.t > 0);
    this.debris = this.debris.filter(d => { d.x += d.vx; d.y += d.vy; d.vy += 0.15; return --d.t > 0; });
    if (this.phase === 'flying' && !this.shots.length && !this.fx.length &&
        this.players.every(p => p.fell || p.absent || this.grounded(p))) {
      this.phase = 'settled';
    }
  }

  // 남은 팀 확인. 0 또는 1 = 이긴 팀, 'draw' = 무승부, null = 계속
  winner() {
    const a0 = this.players.some(p => p.team === 0 && this.alive(p));
    const a1 = this.players.some(p => p.team === 1 && this.alive(p));
    if (a0 && a1) return null;
    if (!a0 && !a1) return 'draw';
    return a0 ? 0 : 1;
  }

  // 다음 살아있는 플레이어 차례 번호 (없으면 -1)
  nextPtr() {
    for (let k = 1; k <= this.order.length; k++) {
      const q = (this.ptr + k) % this.order.length;
      if (this.alive(this.players[this.order[q]])) return q;
    }
    return -1;
  }

  startTurn(ptr, wind) {
    this.ptr = ptr;
    this.wind = wind;
    this.turnNo++;
    this.shots = [];
    this.shooter = null;
    const p = this.cur;
    p.fuel = FUEL;
    this.phase = 'aim';
  }

  // 온라인에서 방장 컴퓨터의 상태로 맞추기
  snapshot() {
    return this.players.map(p => [p.x, p.y, p.hp, p.dead ? 1 : 0, p.fell ? 1 : 0, p.absent ? 1 : 0, p.dmg, p.ff, p.kills]);
  }

  applySnapshot(snap) {
    snap.forEach((s, i) => {
      const p = this.players[i]; if (!p) return;
      [p.x, p.y, p.hp] = s;
      p.dead = !!s[3]; p.fell = !!s[4]; p.absent = !!s[5];
      p.dmg = s[6]; p.ff = s[7]; p.kills = s[8];
    });
  }

  results() {
    const w = this.winner();
    return this.players.map(p => ({
      uid: p.uid, name: p.name, team: p.team, type: p.type,
      win: w === p.team, damage: p.dmg, kills: p.kills, friendly: p.ff, hp: Math.max(0, p.hp), absent: p.absent,
    }));
  }
}

// 팀전 포인트 계산 (서버의 pg_submit_match와 같은 규칙, 화면 미리보기용)
export function teamDelta(r) {
  return Math.max(Math.floor(r.damage / 10) + r.kills * 3 + (r.win ? 5 : 0) + 2 - Math.floor(r.friendly / 10) * 2, -10);
}

export function soloTier(pt) {
  if (pt >= 200) return '다이아';
  if (pt >= 160) return '플래티넘';
  if (pt >= 130) return '골드';
  if (pt >= 110) return '실버';
  return '브론즈';
}

export function teamTier(pt) {
  if (pt >= 300) return '다이아';
  if (pt >= 180) return '플래티넘';
  if (pt >= 100) return '골드';
  if (pt >= 40) return '실버';
  return '브론즈';
}
