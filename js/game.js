(() => {
  var __create = Object.create;
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __getProtoOf = Object.getPrototypeOf;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __require = /* @__PURE__ */ ((x) => typeof require !== "undefined" ? require : typeof Proxy !== "undefined" ? new Proxy(x, {
    get: (a, b) => (typeof require !== "undefined" ? require : a)[b]
  }) : x)(function(x) {
    if (typeof require !== "undefined") return require.apply(this, arguments);
    throw Error('Dynamic require of "' + x + '" is not supported');
  });
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
    // If the importer is in node compatibility mode or this is not an ESM
    // file that has been converted to a CommonJS file using a Babel-
    // compatible transform (i.e. "__esModule" has not been set), then set
    // "default" to the CommonJS "module.exports" for node compatibility.
    isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
    mod
  ));

  // src/config.js
  var C = typeof window !== "undefined" && window.PG_CONFIG || {};
  var SUPABASE_URL = (C.SUPABASE_URL || "").trim();
  var SUPABASE_ANON_KEY = (C.SUPABASE_ANON_KEY || "").trim();
  var EMAIL_DOMAIN = C.EMAIL_DOMAIN || "pogyeok-game.com";
  var STUDENT_NO_PATTERN = new RegExp(C.STUDENT_NO_PATTERN || "^\\d{4,6}$");
  var CFG_MAX_HP = +C.MAX_HP || 100;
  var CFG_TURN_SECONDS = +C.TURN_SECONDS || 30;
  var CFG_FUEL = +C.FUEL || 70;
  var CFG_MISSILE_SPEED = +C.MISSILE_SPEED || 2;

  // src/engine.js
  var VW = 800;
  var VH = 360;
  var FUEL = CFG_FUEL;
  var CLIMB = 7;
  var STEPS = CFG_MISSILE_SPEED;
  var GRAVITY = 0.06;
  var TURN_SECONDS = CFG_TURN_SECONDS;
  var MAX_HP = CFG_MAX_HP;
  var MAPS = {
    desert: {
      name: "\uC0AC\uB9C9",
      sky: "#FAEEDA",
      top: "#EF9F27",
      body: "#FAC775",
      pat: "#F2B656",
      edge: "#854F0B",
      wm: 1.6,
      pits: 0,
      desc: "\uBAA8\uB798 \uC5B8\uB355\uACFC \uACF5\uC911 \uBC14\uC704\uC12C \xB7 \uBC14\uB78C\uC774 \uAC15\uD558\uACE0 \uB545\uC774 \uC798 \uD30C\uC5EC\uC694"
    },
    jungle: {
      name: "\uBC00\uB9BC",
      sky: "#EAF3DE",
      top: "#639922",
      body: "#C98B4A",
      pat: "#A8713A",
      edge: "#412402",
      wm: 1,
      pits: 2,
      desc: "\uD480\uC232 \uC12C\uACFC \uB0AD\uB5A0\uB7EC\uC9C0 \uC544\uB798 \uBC1C\uD310 \xB7 \uBC14\uB78C\uC774 \uC57D\uD574\uC694"
    },
    glacier: {
      name: "\uBE59\uD558",
      sky: "#E6F1FB",
      top: "#FFFFFF",
      body: "#85B7EB",
      pat: "#B5D4F4",
      edge: "#185FA5",
      wm: 1.2,
      pits: 2,
      desc: "\uC5BC\uC74C \uBD09\uC6B0\uB9AC\uC640 \uD06C\uB808\uBC14\uC2A4 \uC544\uB798 \uC5BC\uC74C \uBC1C\uD310 \xB7 \uB2E8\uB2E8\uD574\uC11C \uB35C \uD30C\uC5EC\uC694",
      hard: true
    }
  };
  var TYPES = [
    {
      key: "boom",
      name: "\uBD90\uBD90",
      role: "\uAE30\uBCF8\uD615",
      desc: "\uBBF8\uC0AC\uC77C 1\uBC1C \xB7 \uD53C\uD574 15 \xB7 \uD3ED\uBC1C\uC774 \uCEE4\uC11C \uB9DE\uD788\uAE30 \uC26C\uC6C0",
      dmg: 15,
      R: 30,
      crater: 30,
      pr: 5,
      len: 18,
      piv: [4, -20],
      h: 36,
      ms: 1,
      mb: "#5F5E5A",
      mt: "#E24B4A",
      spread: [0]
    },
    {
      key: "popcorn",
      name: "\uD31D\uCF58",
      role: "\uC0B0\uD0C4\uD615",
      desc: "\uAF2C\uB9C8 \uBBF8\uC0AC\uC77C 6\uBC1C \uBD80\uCC44\uAF34 \xB7 \uB9DE\uC740 \uBC1C \uC218\uC5D0 \uB530\uB77C 3\uBC1C 15, 4\uBC1C 18, 5\uBC1C 22, 6\uBC1C 28",
      dmg: 5,
      R: 14,
      crater: 19,
      pr: 2.5,
      len: 13,
      piv: [-3, -20],
      h: 28,
      ms: 0.6,
      mb: "#888780",
      mt: "#EF9F27",
      spread: [-7.5, -4.5, -1.5, 1.5, 4.5, 7.5],
      // 한 번 쏠 때 같은 캐릭터가 맞은 발 수별 누적 피해 (1발 5, 2발 10, 3발 15, 4발 18, 5발 22, 6발 28)
      volley: [0, 5, 10, 15, 18, 22, 28]
    },
    {
      key: "pin",
      name: "\uD540",
      role: "\uC800\uACA9\uD615",
      desc: "\uAC00\uB294 \uBBF8\uC0AC\uC77C 1\uBC1C \xB7 \uD53C\uD574 25 \xB7 \uC791\uC544\uC11C \uB9DE\uD788\uAE30 \uC5B4\uB824\uC6C0",
      dmg: 25,
      R: 11,
      crater: 16,
      pr: 2.2,
      len: 24,
      piv: [8, -32],
      h: 44,
      ms: 0.55,
      mb: "#2C2C2A",
      mt: "#FAC775",
      spread: [0]
    },
    {
      key: "mole",
      name: "\uB450\uB354",
      role: "\uAD74\uCC29\uD615",
      desc: "\uB4DC\uB9B4 \uBBF8\uC0AC\uC77C \xB7 \uD53C\uD574 11 \xB7 \uB545\uC744 \uB113\uAC8C \uD30C\uB0C4",
      dmg: 11,
      R: 20,
      crater: 37,
      pr: 4,
      len: 24,
      piv: [-2, -22],
      h: 30,
      ms: 0.85,
      mb: "#888780",
      mt: "#D3D1C7",
      spread: [0],
      digger: true
    }
  ];
  var EYES = ["\uC810\uB208", "\uC6C3\uB294\uB208", "\uC878\uB9B0\uB208", "\uBC18\uC9DD\uB208"];
  var HATS = ["\uC5C6\uC74C", "\uC655\uAD00", "\uACE0\uAE54", "\uB9AC\uBCF8", "\uC0C8\uC2F9"];
  var TEAM_NAMES = ["\uBE68\uAC15\uD300", "\uD30C\uB791\uD300"];
  var MAP_WIDTH = { 1: 1300, 2: 1550, 3: 2400, 4: 2800 };
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function() {
      a |= 0;
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function randomWind(rng = Math.random) {
    return Math.round((rng() * 2 - 1) * 5);
  }
  var Battle = class {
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
          uid: p.uid,
          name: p.name,
          team: p.team,
          type: p.type | 0,
          eye: p.eye | 0,
          hat: p.hat | 0,
          idx: i,
          x,
          y,
          hp: MAX_HP,
          ang: 45,
          la: null,
          lp: null,
          fell: false,
          dead: false,
          absent: false,
          fuel: FUEL,
          dmg: 0,
          ff: 0,
          kills: 0
        };
      });
      this.order = [];
      const n = Math.max(perTeam[0].length, perTeam[1].length);
      for (let k = 0; k < n; k++) {
        if (perTeam[0][k] !== void 0) this.order.push(perTeam[0][k]);
        if (perTeam[1][k] !== void 0) this.order.push(perTeam[1][k]);
      }
      this.ptr = 0;
      this.turnNo = 1;
      this.wind = opts.wind ?? 0;
      this.shots = [];
      this.fx = [];
      this.pops = [];
      this.debris = [];
      this.phase = "aim";
      this.shooter = null;
      this.frame = 0;
      this.dirty = null;
      this.moving = 0;
    }
    // ------------------------------------------------------------ 지형
    // 같은 지형이라도 판마다 모양(layout), 언덕 높이·간격, 섬·낭떠러지 위치가 달라짐
    genTerrain() {
      const W = this.W, rng = this.rng, key = this.mapKey, mask = this.mask;
      const R = (lo, hi) => lo + rng() * (hi - lo);
      const a = R(0, 6.28), a2 = R(0, 6.28);
      const layouts = ["rolling", "mountain", "valley", "terraces", "twin"];
      const layout = layouts[Math.floor(rng() * layouts.length)];
      this.layout = layout;
      this.layoutName = { rolling: "\uBB3C\uACB0 \uC5B8\uB355", mountain: "\uAC00\uC6B4\uB370 \uD070 \uC0B0", valley: "\uAE4A\uC740 \uACC4\uACE1", terraces: "\uACC4\uB2E8 \uC5B8\uB355", twin: "\uC30D\uB465\uC774 \uC5B8\uB355" }[layout];
      const base = { desert: 246, jungle: 240, glacier: 215 }[key] + R(-15, 15);
      const amp1 = { desert: 36, jungle: 38, glacier: 66 }[key] * R(0.55, 1.35);
      const wl1 = { desert: 216, jungle: 144, glacier: 180 }[key] * R(0.65, 1.4);
      const amp2 = { desert: 14, jungle: 19, glacier: 10 }[key] * R(0.4, 1.6);
      const wl2 = { desert: 72, jungle: 54, glacier: 48 }[key] * R(0.7, 1.4);
      const bumpH = R(55, 95), bumpW = W * R(0.1, 0.16);
      const g = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
      const raw = (x) => {
        let y = key === "glacier" ? base - 10 + amp1 * Math.abs(Math.sin(x / wl1 + a)) + amp2 * Math.sin(x / wl2 + a2) : base + amp1 * Math.sin(x / wl1 + a) + amp2 * Math.sin(x / wl2 + a2);
        if (layout === "mountain") y -= bumpH * g(x, W / 2, bumpW);
        else if (layout === "valley") y += bumpH * 0.6 * g(x, W / 2, bumpW * 1.3) - 20;
        else if (layout === "twin") y -= bumpH * 0.75 * (g(x, W * 0.33, bumpW * 0.8) + g(x, W * 0.67, bumpW * 0.8));
        return y;
      };
      const S2 = (x) => {
        let y = raw(x);
        if (layout === "terraces") {
          const t = y / 24, f = t - Math.floor(t);
          y = (Math.floor(t) + (f < 0.7 ? 0 : (f - 0.7) / 0.3)) * 24;
        }
        return Math.max(120, Math.min(VH - 30, y));
      };
      const pits = [];
      if (this.map.pits) {
        const n2 = 1 + Math.floor(rng() * (1 + Math.floor(W / 650)));
        const lo = W * 0.18, hi = W * 0.82, span = (hi - lo) / n2;
        for (let k = 0; k < n2; k++) {
          const cx = lo + span * k + span * R(0.3, 0.7), w = Math.min(R(100, 150), span * 0.5);
          pits.push([cx - w / 2, cx + w / 2, cx, w]);
        }
      }
      for (let x = 0; x < W; x++) {
        const s = Math.round(S2(x));
        this.surface[x] = s;
        if (pits.some((p) => x >= p[0] && x < p[1])) continue;
        for (let y = s; y < VH; y++) mask[y * W + x] = 1;
      }
      for (const p of pits) {
        if (rng() < 0.3 && p[3] > 120) {
          this.blob(p[0] + p[3] * 0.3, p[3] * 0.32, Math.round(Math.min(VH - 50, S2(p[2]) + R(45, 70))), 7, 10, 0);
          this.blob(p[0] + p[3] * 0.72, p[3] * 0.32, Math.round(Math.min(VH - 45, S2(p[2]) + R(70, 95))), 7, 10, 0);
        } else {
          this.blob(p[2], Math.min(p[3] - 45, R(60, 90)), Math.round(Math.min(VH - 55, S2(p[2]) + R(55, 90))), 7, 12, 0);
        }
      }
      const n = Math.max(2, Math.round(W / 330) + Math.floor(R(-1, 2)));
      const sp = W * 0.84 / n;
      for (let k = 0; k < n; k++) {
        const cx = W * 0.08 + sp * k + sp * R(0.2, 0.8), w = Math.min(R(70, 180), sp * 0.85);
        const top = Math.round(Math.min(R(60, 170), S2(cx) - 95));
        if (top >= 40) this.blob(cx, w, top, R(9, 14), R(16, 34), R(1, 4));
      }
    }
    // 시작 위치: 빨강팀은 왼쪽 1/3, 파랑팀은 오른쪽 1/3 안에서 무작위 (공중 섬 위도 가능)
    pickSpawns(n0, n1) {
      const W = this.W, rng = this.rng, all = [];
      const ok = (x) => {
        let y = -1;
        for (let yy = 0; yy < VH - 10; yy++) if (this.solid(x, yy)) {
          y = yy - 1;
          break;
        }
        if (y < 60) return null;
        let support = 0;
        for (let k = -12; k <= 12; k += 4) {
          for (let h = 1; h <= 8; h++) if (this.solid(x + k, y + h)) {
            support++;
            break;
          }
        }
        if (support < 5) return null;
        for (const k of [-10, 0, 10]) for (let h = 24; h < 64; h += 4) if (this.solid(x + k, y - h)) return null;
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
            const onIsland = s[1] < this.surface[x] - 6;
            if (onIsland && tries < 250 && rng() > 0.08) continue;
            if (all.every((q) => Math.abs(q[0] - s[0]) >= 70)) spot = s;
          }
          if (!spot) {
            for (let x = team === 0 ? 40 : W - 40; x > 30 && x < W - 30 && !spot; x += team === 0 ? 7 : -7) {
              const s = ok(x);
              if (s && all.every((q) => Math.abs(q[0] - s[0]) >= 45)) spot = s;
            }
          }
          if (!spot) spot = [team === 0 ? 60 + i * 50 : W - 60 - i * 50, Math.round(this.surface[team === 0 ? 60 : W - 60]) - 1];
          all.push(spot);
          out[team].push(spot);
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
      x = Math.round(x);
      y = Math.round(y);
      return x >= 0 && x < this.W && y >= 0 && y < VH && this.mask[y * this.W + x] === 1;
    }
    // ------------------------------------------------------------ 플레이어
    get cur() {
      return this.players[this.order[this.ptr]];
    }
    dir(p) {
      return p.team === 0 ? 1 : -1;
    }
    alive(p) {
      return !p.dead && !p.fell && !p.absent;
    }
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
      while (this.solid(nx, ny) || this.solid(nx + d * 9, ny)) {
        ny--;
        up++;
        if (up > CLIMB) return false;
      }
      let g = ny, down = 0;
      while (!this.solid(nx, g + 1) && !this.solid(nx + d * 9, g + 1) && !this.solid(nx - d * 9, g + 1) && down < 8) {
        g++;
        down++;
      }
      const dy = up > 0 ? -up : down;
      const cost = dy < 0 ? 1 + 0.9 * -dy : dy > 0 && down < 8 ? Math.max(0.35, 1 - 0.22 * dy) : 1;
      if (p.fuel < cost) return false;
      p.fuel -= cost;
      p.x = nx;
      p.y = down < 8 ? g : ny;
      return true;
    }
    // 현재 차례 플레이어를 d(-1 왼쪽, 1 오른쪽) 방향으로 n칸 이동
    move(d, n = 1) {
      if (this.phase !== "aim") return false;
      const p = this.cur;
      if (!this.alive(p) || !this.grounded(p)) return false;
      let moved = false;
      for (let i = 0; i < n; i++) {
        if (!this.step(p, d)) break;
        moved = true;
      }
      return moved;
    }
    setAngle(a) {
      if (this.phase !== "aim") return;
      this.cur.ang = Math.max(5, Math.min(85, Math.round(a)));
    }
    // power: 0~100, jseed: 산탄 흩어짐용 seed
    fire(power, jseed = 1) {
      if (this.phase !== "aim") return false;
      const p = this.cur, t = TYPES[p.type], d = this.dir(p);
      const vmax = Math.sqrt(this.W * 0.95 * GRAVITY);
      const v = Math.max(0, Math.min(100, power)) / 100 * vmax;
      const r = mulberry32(jseed);
      const [px, py] = this.pivot(p);
      p.la = p.ang;
      p.lp = Math.round(power);
      for (const o of t.spread) {
        const a = (p.ang + o) * Math.PI / 180;
        const vv = t.spread.length > 1 ? v * (0.97 + r() * 0.06) : v;
        this.shots.push({
          x: px + Math.cos(a) * t.len * d,
          y: py - Math.sin(a) * t.len,
          vx: Math.cos(a) * vv * d,
          vy: -Math.sin(a) * vv,
          type: p.type,
          owner: p.idx,
          age: 0,
          tr: []
        });
      }
      this.shooter = p;
      this.volleyHits = {};
      this.phase = "flying";
      return true;
    }
    // 미리 계산: 이 각도와 힘으로 쏘면 어디에 떨어질까 (컴퓨터 상대용, 게임 상태는 바꾸지 않음)
    predict(p, ang, power) {
      const t = TYPES[p.type], d = this.dir(p);
      const vmax = Math.sqrt(this.W * 0.95 * GRAVITY);
      const v = Math.max(0, Math.min(100, power)) / 100 * vmax, a = ang * Math.PI / 180;
      const [px, py] = this.pivot(p);
      const s = { x: px + Math.cos(a) * t.len * d, y: py - Math.sin(a) * t.len, vx: Math.cos(a) * v * d, vy: -Math.sin(a) * v };
      for (let age = 1; age < 3e3; age++) {
        s.vx += this.wind * 12e-4 * this.map.wm;
        s.vy += GRAVITY;
        s.x += s.vx;
        s.y += s.vy;
        if (s.x < 0 || s.x >= this.W || s.y > VH + 10) return { x: s.x, y: s.y, out: true };
        if (s.y >= 0 && this.solid(s.x, s.y)) return { x: s.x, y: s.y };
        for (const q of this.players) {
          if (!this.alive(q) || q === p && age < 25) continue;
          if (Math.abs(s.x - q.x) < 16 + t.pr && s.y > q.y - TYPES[q.type].h - t.pr && s.y < q.y + 2) return { x: s.x, y: s.y, hit: q };
        }
      }
      return { x: s.x, y: s.y, out: true };
    }
    stepShot(s) {
      s.vx += this.wind * 12e-4 * this.map.wm;
      s.vy += GRAVITY;
      s.x += s.vx;
      s.y += s.vy;
      s.age++;
      if (s.age % 3 === 0) {
        s.tr.push([s.x, s.y]);
        if (s.tr.length > 28) s.tr.shift();
      }
      if (s.x < 0 || s.x >= this.W || s.y > VH + 10) return "gone";
      if (s.y >= 0 && this.solid(s.x, s.y)) return "hit";
      const pr = TYPES[s.type].pr;
      for (const p of this.players) {
        if (!this.alive(p) || p.idx === s.owner && s.age < 25) continue;
        if (Math.abs(s.x - p.x) < 16 + pr && s.y > p.y - TYPES[p.type].h - pr && s.y < p.y + 2) return "hit";
      }
      return null;
    }
    boom(s) {
      const t = TYPES[s.type];
      const C2 = t.crater ?? t.R;
      const R = this.map.hard ? Math.round(C2 * 0.7) : C2;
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
        if (dmg && t.volley) {
          const k = Math.min((this.volleyHits[p.idx] || 0) + 1, t.volley.length - 1);
          this.volleyHits[p.idx] = k;
          dmg = t.volley[k] - t.volley[k - 1];
        }
        if (dmg) this.damage(p, dmg, shooter);
      }
      this.fx.push({ x: cx, y: cy, r: R, t: 18 });
      if (t.digger) {
        for (let k = 0; k < 14; k++) {
          const ang = Math.PI * (1.05 + k / 13 * 0.9);
          this.debris.push({ x: cx, y: cy, vx: Math.cos(ang) * (1.5 + k % 3), vy: Math.sin(ang) * (2.5 + k % 4 * 0.6), t: 34 });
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
      this.pops.push({ x: p.x + (Math.random() * 16 - 8), y: p.y - 55, txt: "-" + dmg, t: 60, team: p.team });
      if (p.hp <= 0 && !p.dead) {
        p.hp = 0;
        p.dead = true;
        if (shooter && shooter.team !== p.team) shooter.kills++;
        this.pops.push({ x: p.x, y: p.y - 75, txt: "\uACA9\uD30C!", t: 70, team: p.team });
      }
    }
    markDirty(x0, x1) {
      x0 = Math.max(0, x0);
      x1 = Math.min(this.W - 1, x1);
      this.dirty = this.dirty ? [Math.min(this.dirty[0], x0), Math.max(this.dirty[1], x1)] : [x0, x1];
    }
    // 매 프레임 호출
    update() {
      this.frame++;
      for (let k = 0; k < STEPS; k++) {
        this.shots = this.shots.filter((s) => {
          const r = this.stepShot(s);
          if (r === "hit") {
            this.boom(s);
            return false;
          }
          return r !== "gone";
        });
      }
      for (const p of this.players) {
        if (p.fell || p.absent) continue;
        for (let k = 0; k < 3; k++) {
          if (this.grounded(p)) break;
          p.y++;
          if (p.y > VH + 20) {
            p.fell = true;
            if (!p.dead) {
              p.hp = 0;
              p.dead = true;
              const s = this.phase === "flying" ? this.shooter : null;
              if (s && s.team !== p.team) s.kills++;
            }
            this.pops.push({ x: p.x, y: VH - 30, txt: "\uB099\uC0AC!", t: 70, team: p.team });
            if (this.phase === "aim" && p === this.cur) this.phase = "flying";
            break;
          }
        }
      }
      this.fx = this.fx.filter((f) => --f.t > 0);
      this.pops = this.pops.filter((p) => --p.t > 0);
      this.debris = this.debris.filter((d) => {
        d.x += d.vx;
        d.y += d.vy;
        d.vy += 0.15;
        return --d.t > 0;
      });
      if (this.phase === "flying" && !this.shots.length && !this.fx.length && this.players.every((p) => p.fell || p.absent || this.grounded(p))) {
        this.phase = "settled";
      }
    }
    // 남은 팀 확인. 0 또는 1 = 이긴 팀, 'draw' = 무승부, null = 계속
    winner() {
      const a0 = this.players.some((p) => p.team === 0 && this.alive(p));
      const a1 = this.players.some((p) => p.team === 1 && this.alive(p));
      if (a0 && a1) return null;
      if (!a0 && !a1) return "draw";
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
      this.phase = "aim";
    }
    // 온라인에서 방장 컴퓨터의 상태로 맞추기
    snapshot() {
      return this.players.map((p) => [p.x, p.y, p.hp, p.dead ? 1 : 0, p.fell ? 1 : 0, p.absent ? 1 : 0, p.dmg, p.ff, p.kills]);
    }
    applySnapshot(snap) {
      snap.forEach((s, i) => {
        const p = this.players[i];
        if (!p) return;
        [p.x, p.y, p.hp] = s;
        p.dead = !!s[3];
        p.fell = !!s[4];
        p.absent = !!s[5];
        p.dmg = s[6];
        p.ff = s[7];
        p.kills = s[8];
      });
    }
    results() {
      const w = this.winner();
      return this.players.map((p) => ({
        uid: p.uid,
        name: p.name,
        team: p.team,
        type: p.type,
        win: w === p.team,
        damage: p.dmg,
        kills: p.kills,
        friendly: p.ff,
        hp: Math.max(0, p.hp),
        absent: p.absent
      }));
    }
  };
  function teamDelta(r) {
    return Math.max(Math.floor(r.damage / 10) + r.kills * 3 + (r.win ? 5 : 0) + 2 - Math.floor(r.friendly / 10) * 2, -10);
  }
  function soloTier(pt) {
    if (pt >= 200) return "\uB2E4\uC774\uC544";
    if (pt >= 160) return "\uD50C\uB798\uD2F0\uB118";
    if (pt >= 130) return "\uACE8\uB4DC";
    if (pt >= 110) return "\uC2E4\uBC84";
    return "\uBE0C\uB860\uC988";
  }
  function teamTier(pt) {
    if (pt >= 300) return "\uB2E4\uC774\uC544";
    if (pt >= 180) return "\uD50C\uB798\uD2F0\uB118";
    if (pt >= 100) return "\uACE8\uB4DC";
    if (pt >= 40) return "\uC2E4\uBC84";
    return "\uBE0C\uB860\uC988";
  }

  // src/render.js
  var TEAM_COLORS = [
    ["#D85A30", "#993C1D", "#F0997B"],
    // 빨강팀: 몸, 진한색, 밝은색
    ["#378ADD", "#0C447C", "#85B7EB"]
    // 파랑팀
  ];
  var hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  function eyes(g, cx, cy, t, dead) {
    g.fillStyle = "#2C2C2A";
    g.strokeStyle = "#2C2C2A";
    for (const x of [cx - 3.5, cx + 3.5]) {
      g.beginPath();
      if (dead) {
        g.lineWidth = 1.3;
        g.moveTo(x - 2, cy - 2);
        g.lineTo(x + 2, cy + 2);
        g.moveTo(x + 2, cy - 2);
        g.lineTo(x - 2, cy + 2);
        g.stroke();
      } else if (t === 0) {
        g.arc(x, cy, 1.5, 0, 7);
        g.fill();
      } else if (t === 1) {
        g.lineWidth = 1.4;
        g.arc(x, cy + 1.2, 2, Math.PI * 1.1, Math.PI * 1.9);
        g.stroke();
      } else if (t === 2) {
        g.lineWidth = 1.4;
        g.moveTo(x - 2, cy);
        g.lineTo(x + 2, cy);
        g.stroke();
      } else {
        g.arc(x, cy, 2.3, 0, 7);
        g.fill();
        g.fillStyle = "#fff";
        g.beginPath();
        g.arc(x + 0.8, cy - 0.8, 0.8, 0, 7);
        g.fill();
        g.fillStyle = "#2C2C2A";
      }
    }
  }
  function hat(g, cx, tp, h) {
    g.lineWidth = 1;
    if (h === 1) {
      g.fillStyle = "#EF9F27";
      g.strokeStyle = "#854F0B";
      g.beginPath();
      [[-7, 1], [-7, -6], [-3.5, -2.5], [0, -8], [3.5, -2.5], [7, -6], [7, 1]].forEach(([a, b], k) => k ? g.lineTo(cx + a, tp + b) : g.moveTo(cx + a, tp + b));
      g.closePath();
      g.fill();
      g.stroke();
    } else if (h === 2) {
      g.fillStyle = "#7F77DD";
      g.beginPath();
      g.moveTo(cx - 5, tp + 2);
      g.lineTo(cx, tp - 11);
      g.lineTo(cx + 5, tp + 2);
      g.fill();
      g.fillStyle = "#FAC775";
      g.beginPath();
      g.arc(cx, tp - 12, 2, 0, 7);
      g.fill();
    } else if (h === 3) {
      g.fillStyle = "#ED93B1";
      g.beginPath();
      g.moveTo(cx, tp);
      g.lineTo(cx - 7, tp - 5);
      g.lineTo(cx - 7, tp + 3);
      g.closePath();
      g.moveTo(cx, tp);
      g.lineTo(cx + 7, tp - 5);
      g.lineTo(cx + 7, tp + 3);
      g.closePath();
      g.fill();
      g.fillStyle = "#D4537E";
      g.beginPath();
      g.arc(cx, tp, 2, 0, 7);
      g.fill();
    } else if (h === 4) {
      g.strokeStyle = "#3B6D11";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(cx, tp + 1);
      g.lineTo(cx, tp - 4);
      g.stroke();
      g.fillStyle = "#97C459";
      g.beginPath();
      g.ellipse(cx - 3.5, tp - 6, 4, 2, -0.5, 0, 7);
      g.ellipse(cx + 3.5, tp - 6, 4, 2, 0.5, 0, 7);
      g.fill();
    }
  }
  function drawUnit(g, x, y, dir, s, ang, team, look, opt = {}) {
    const [col, dk, lt] = TEAM_COLORS[team], a = ang * Math.PI / 180, ty = look.type | 0;
    g.save();
    if (opt.alpha != null) g.globalAlpha = opt.alpha;
    g.translate(x, y + (opt.bob || 0));
    g.scale(dir * s, s);
    const tube = (px, py, L, w, aa, cl) => {
      g.save();
      g.translate(px, py);
      g.rotate(-aa);
      g.fillStyle = cl;
      g.beginPath();
      g.roundRect(0, -w / 2, L, w, w / 2);
      g.fill();
      g.restore();
    };
    if (ty === 0) {
      tube(4, -20, 18, 6.5, a, "#444441");
      g.save();
      g.translate(4, -20);
      g.rotate(-a);
      g.fillStyle = "#E24B4A";
      g.fillRect(14, -3.25, 4, 6.5);
      g.restore();
      g.fillStyle = dk;
      g.beginPath();
      g.roundRect(-17, -8, 34, 8, 4);
      g.fill();
      g.fillStyle = "#2C2C2A";
      [-11, -4, 3, 10].forEach((wx) => {
        g.beginPath();
        g.arc(wx, -4, 2, 0, 7);
        g.fill();
      });
      g.fillStyle = col;
      g.beginPath();
      g.roundRect(-15, -18, 30, 11, 4);
      g.fill();
      g.fillStyle = dk;
      g.fillRect(-15, -12, 30, 2);
      g.fillStyle = lt;
      g.strokeStyle = dk;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(-3, -24, 10, 0, 7);
      g.fill();
      g.stroke();
      eyes(g, 0, -25, look.eye | 0, opt.dead);
      hat(g, -3, -34, look.hat | 0);
    } else if (ty === 1) {
      [-0.22, 0, 0.22].forEach((o) => tube(-3, -20, 13, 3.6, a + o, "#5F5E5A"));
      g.fillStyle = dk;
      for (const th of [100, 125, 150, 175, 200, 225]) {
        const r = th * Math.PI / 180, r1 = (th - 12) * Math.PI / 180, r2 = (th + 12) * Math.PI / 180;
        g.beginPath();
        g.moveTo(Math.cos(r1) * 15, -12 - Math.sin(r1) * 10);
        g.lineTo(Math.cos(r) * 25, -12 - Math.sin(r) * 19);
        g.lineTo(Math.cos(r2) * 15, -12 - Math.sin(r2) * 10);
        g.fill();
      }
      g.fillStyle = dk;
      g.beginPath();
      g.ellipse(-8, -1.5, 4, 2, 0, 0, 7);
      g.ellipse(7, -1.5, 4, 2, 0, 0, 7);
      g.fill();
      g.fillStyle = col;
      g.strokeStyle = dk;
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(0, -12, 17, 11, 0, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = lt;
      g.beginPath();
      g.ellipse(9, -10, 7.5, 6.5, 0, 0, 7);
      g.fill();
      g.fillStyle = "#2C2C2A";
      g.beginPath();
      g.arc(16.5, -11, 2, 0, 7);
      g.fill();
      eyes(g, 8, -15, look.eye | 0, opt.dead);
      hat(g, 3, -23, look.hat | 0);
    } else if (ty === 3) {
      g.save();
      g.translate(-2, -22);
      g.rotate(-a);
      g.fillStyle = "#5F5E5A";
      g.beginPath();
      g.roundRect(0, -4, 13, 8, 2.5);
      g.fill();
      g.fillStyle = "#B4B2A9";
      g.beginPath();
      g.moveTo(12, -6);
      g.lineTo(24, 0);
      g.lineTo(12, 6);
      g.fill();
      g.strokeStyle = "#5F5E5A";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(14, -5);
      g.lineTo(16, 4.4);
      g.moveTo(17.5, -3.4);
      g.lineTo(19.2, 2.8);
      g.moveTo(21, -1.6);
      g.lineTo(22, 1.2);
      g.stroke();
      g.restore();
      g.fillStyle = dk;
      [[-9, -1], [-1, -1], [7, -1]].forEach(([fx, fy]) => {
        g.beginPath();
        g.ellipse(fx, fy, 4, 2, 0, 0, 7);
        g.fill();
      });
      g.fillStyle = col;
      g.strokeStyle = dk;
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(-1, -12, 15, 11, 0, 0, 7);
      g.fill();
      g.stroke();
      g.fillStyle = lt;
      g.beginPath();
      g.ellipse(7, -9, 7, 6.5, 0, 0, 7);
      g.fill();
      g.fillStyle = "#ED93B1";
      g.beginPath();
      g.arc(15, -10, 3.2, 0, 7);
      g.fill();
      g.fillStyle = "#F1EFE8";
      g.strokeStyle = "#888780";
      g.lineWidth = 0.8;
      for (const cx of [10, 13]) {
        g.beginPath();
        g.moveTo(cx, -2);
        g.lineTo(cx + 2.5, 1);
        g.lineTo(cx + 4, -2);
        g.fill();
        g.stroke();
      }
      g.fillStyle = "#EF9F27";
      g.beginPath();
      g.arc(1, -20, 9, Math.PI, 0);
      g.fill();
      g.fillStyle = "#BA7517";
      g.fillRect(-9, -21, 20, 2.5);
      g.fillStyle = "#FAEEDA";
      g.beginPath();
      g.arc(9, -24, 2.3, 0, 7);
      g.fill();
      eyes(g, 7, -15, look.eye | 0, opt.dead);
      hat(g, 1, -29, look.hat | 0);
    } else {
      g.fillStyle = "#2C2C2A";
      [-8, 8].forEach((wx) => {
        g.beginPath();
        g.arc(wx, -4.5, 4.5, 0, 7);
        g.fill();
      });
      g.fillStyle = "#B4B2A9";
      [-8, 8].forEach((wx) => {
        g.beginPath();
        g.arc(wx, -4.5, 1.5, 0, 7);
        g.fill();
      });
      g.strokeStyle = dk;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-8, -5);
      g.lineTo(-3, -12);
      g.moveTo(8, -5);
      g.lineTo(3, -12);
      g.stroke();
      g.fillStyle = dk;
      g.beginPath();
      g.moveTo(-10, -16);
      g.lineTo(-21, -22);
      g.lineTo(-18, -12);
      g.fill();
      g.fillStyle = col;
      g.strokeStyle = dk;
      g.lineWidth = 1.5;
      g.beginPath();
      g.ellipse(0, -14, 12, 7, 0, 0, 7);
      g.fill();
      g.stroke();
      g.strokeStyle = col;
      g.lineWidth = 4.5;
      g.lineCap = "round";
      g.beginPath();
      g.moveTo(5, -18);
      g.lineTo(8, -30);
      g.stroke();
      g.lineCap = "butt";
      tube(8, -32, 24, 3, a, "#BA7517");
      g.fillStyle = lt;
      g.strokeStyle = dk;
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(8, -32, 7, 0, 7);
      g.fill();
      g.stroke();
      eyes(g, 8, -33, look.eye | 0, opt.dead);
      hat(g, 8, -39, look.hat | 0);
    }
    g.restore();
  }
  function drawPreview(canvas, team, look, ang = 40) {
    const g = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const s = Math.min(h / 58, w / 52);
    drawUnit(g, w / 2 - 2 * s, h - 4, 1, s, ang, team, look);
  }
  function missile(g, s, frame) {
    const t = TYPES[s.type], sc = t.ms;
    g.save();
    g.translate(s.x, s.y);
    g.rotate(Math.atan2(s.vy, s.vx));
    g.scale(sc, sc);
    if (t.digger) {
      g.fillStyle = "#EF9F27";
      g.beginPath();
      g.moveTo(-9, -2.5);
      g.lineTo(-(frame % 6 < 3 ? 16 : 13), 0);
      g.lineTo(-9, 2.5);
      g.fill();
      g.fillStyle = "#2C2C2A";
      g.beginPath();
      g.moveTo(-9, -3.5);
      g.lineTo(-13, -8);
      g.lineTo(-4, -3.5);
      g.moveTo(-9, 3.5);
      g.lineTo(-13, 8);
      g.lineTo(-4, 3.5);
      g.fill();
      g.fillStyle = t.mb;
      g.beginPath();
      g.roundRect(-9, -4, 12, 8, 3);
      g.fill();
      g.fillStyle = t.mt;
      g.beginPath();
      g.moveTo(3, -5);
      g.lineTo(15, 0);
      g.lineTo(3, 5);
      g.fill();
      g.strokeStyle = "#5F5E5A";
      g.lineWidth = 1.2;
      const o = frame % 4 * 1.2;
      g.beginPath();
      for (const k of [0, 3.5, 7]) {
        g.moveTo(4 + k + o * 0.3, -4 + (k + o) * 0.33);
        g.lineTo(5 + k + o * 0.3, 4 - (k + o) * 0.33);
      }
      g.stroke();
      g.restore();
      return;
    }
    const fl = frame % 6 < 3 ? 16 : 13;
    g.fillStyle = "#EF9F27";
    g.beginPath();
    g.moveTo(-9, -2.5);
    g.lineTo(-fl, 0);
    g.lineTo(-9, 2.5);
    g.fill();
    g.fillStyle = "#FAC775";
    g.beginPath();
    g.moveTo(-9, -1.2);
    g.lineTo(-12, 0);
    g.lineTo(-9, 1.2);
    g.fill();
    g.fillStyle = "#2C2C2A";
    g.beginPath();
    g.moveTo(-9, -3.5);
    g.lineTo(-13, -8);
    g.lineTo(-4, -3.5);
    g.moveTo(-9, 3.5);
    g.lineTo(-13, 8);
    g.lineTo(-4, 3.5);
    g.fill();
    g.fillStyle = t.mb;
    g.beginPath();
    g.roundRect(-9, -3.5, 17, 7, 3.5);
    g.fill();
    g.fillStyle = "rgba(255,255,255,.35)";
    g.fillRect(-6, -2.5, 10, 1.5);
    g.fillStyle = t.mt;
    g.beginPath();
    g.moveTo(7, -3.5);
    g.quadraticCurveTo(14, 0, 7, 3.5);
    g.fill();
    g.restore();
  }
  var CLOUDS = [[80, 46, 1], [330, 84, 0.7], [560, 36, 0.9], [780, 72, 0.8], [1e3, 50, 1.1]];
  var MINI = { x: VW - 236, y: 8, w: 228, h: 56 };
  var Renderer = class {
    constructor(canvas, battle) {
      this.canvas = canvas;
      this.g = canvas.getContext("2d");
      this.b = battle;
      this.camX = 0;
      this.manual = false;
      this.myIdx = -1;
      this.oc = document.createElement("canvas");
      this.oc.width = battle.W;
      this.oc.height = VH;
      this.octx = this.oc.getContext("2d");
      this.img = this.octx.createImageData(battle.W, VH);
      this.paint(0, battle.W - 1);
      this.resize();
      const p = battle.cur;
      this.camX = this.clampCam(p.x - VW / 2);
    }
    resize() {
      const dpr = window.devicePixelRatio || 1;
      const w = this.canvas.clientWidth || VW;
      this.scale = w / VW * dpr;
      this.canvas.width = Math.round(VW * this.scale);
      this.canvas.height = Math.round(VH * this.scale);
    }
    clampCam(x) {
      return Math.max(0, Math.min(this.b.W - VW, x));
    }
    // 지형 색칠 (x0~x1 세로줄만 다시 칠함)
    paint(x0, x1) {
      const b = this.b, M = b.map, W = b.W, mask = b.mask, d = this.img.data;
      const cT = hex(M.top), cB = hex(M.body), cP = hex(M.pat), cE = hex(M.edge);
      const m = (x, y) => x < 0 || x >= W || y >= VH ? 1 : y < 0 ? 0 : mask[y * W + x];
      for (let x = x0; x <= x1; x++) {
        let run = 0;
        for (let y = 0; y < VH; y++) {
          const i = y * W + x, o = i * 4;
          if (!mask[i]) {
            run = 0;
            d[o + 3] = 0;
            continue;
          }
          run++;
          let col;
          if (!m(x - 1, y) || !m(x + 1, y) || !m(x, y - 1) || !m(x, y + 1) || !m(x - 2, y) || !m(x + 2, y) || !m(x, y - 2) || !m(x, y + 2)) col = cE;
          else if (run <= 8) col = cT;
          else {
            const off = Math.floor(y / 12) % 2 * 8;
            col = (x + off) % 16 < 4 && y % 12 < 3 ? cP : cB;
          }
          d[o] = col[0];
          d[o + 1] = col[1];
          d[o + 2] = col[2];
          d[o + 3] = 255;
        }
      }
      this.octx.putImageData(this.img, 0, 0, x0, 0, x1 - x0 + 1, VH);
    }
    followCamera() {
      const b = this.b;
      if (b.dirty) {
        this.paint(b.dirty[0], b.dirty[1]);
        b.dirty = null;
      }
      if (this.manual) return;
      const tx = (b.shots.length ? b.shots.reduce((a, s) => a + s.x, 0) / b.shots.length : b.fx.length ? b.fx[b.fx.length - 1].x : b.cur.x) - VW / 2;
      this.camX += (tx - this.camX) * (b.shots.length ? 0.12 : 0.07);
      this.camX = this.clampCam(this.camX);
    }
    pan(dx) {
      this.manual = true;
      this.camX = this.clampCam(this.camX + dx);
    }
    // 화면 좌표(논리) -> 미니맵 클릭이면 true
    miniClick(x, y) {
      if (x >= MINI.x && x <= MINI.x + MINI.w && y >= MINI.y && y <= MINI.y + MINI.h) {
        this.manual = true;
        this.camX = this.clampCam((x - MINI.x) / MINI.w * this.b.W - VW / 2);
        return true;
      }
      return false;
    }
    guide(p) {
      const g = this.g, b = this.b, dir = b.dir(p), [cx, cy] = b.pivot(p), R = 42, P = Math.PI / 180, dk = TEAM_COLORS[p.team][1];
      g.strokeStyle = "rgba(90,90,85,.6)";
      g.lineWidth = 1.2;
      g.beginPath();
      if (dir > 0) g.arc(cx, cy, R, -Math.PI / 2, 0);
      else g.arc(cx, cy, R, Math.PI, Math.PI * 1.5);
      g.stroke();
      for (let d = 0; d <= 90; d += 15) {
        const a2 = d * P;
        g.beginPath();
        g.moveTo(cx + Math.cos(a2) * (R - 5) * dir, cy - Math.sin(a2) * (R - 5));
        g.lineTo(cx + Math.cos(a2) * R * dir, cy - Math.sin(a2) * R);
        g.stroke();
      }
      if (p.la != null) {
        const a2 = p.la * P;
        g.setLineDash([3, 3]);
        g.strokeStyle = "rgba(90,90,85,.85)";
        g.beginPath();
        g.moveTo(cx + Math.cos(a2) * 28 * dir, cy - Math.sin(a2) * 28);
        g.lineTo(cx + Math.cos(a2) * (R + 4) * dir, cy - Math.sin(a2) * (R + 4));
        g.stroke();
        g.setLineDash([]);
      }
      const a = p.ang * P;
      g.strokeStyle = dk;
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 28 * dir, cy - Math.sin(a) * 28);
      g.lineTo(cx + Math.cos(a) * (R + 6) * dir, cy - Math.sin(a) * (R + 6));
      g.stroke();
      g.fillStyle = dk;
      g.beginPath();
      g.arc(cx + Math.cos(a) * (R + 6) * dir, cy - Math.sin(a) * (R + 6), 3, 0, 7);
      g.fill();
      g.font = "600 13px sans-serif";
      g.textAlign = "center";
      g.fillText(p.ang + "\xB0", cx, cy - R - 12);
    }
    draw() {
      const g = this.g, b = this.b, M = b.map;
      g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      g.fillStyle = M.sky;
      g.fillRect(0, 0, VW, VH);
      g.fillStyle = "rgba(255,255,255,.85)";
      for (const [x, y, s] of CLOUDS) {
        const sx = ((x - this.camX * 0.3) % 1150 + 1150) % 1150 - 150;
        g.beginPath();
        g.arc(sx, y, 16 * s, 0, 7);
        g.arc(sx + 18 * s, y - 6 * s, 20 * s, 0, 7);
        g.arc(sx + 38 * s, y, 15 * s, 0, 7);
        g.fill();
      }
      g.save();
      g.translate(-this.camX, 0);
      g.imageSmoothingEnabled = false;
      g.drawImage(this.oc, 0, 0);
      g.imageSmoothingEnabled = true;
      g.fillStyle = "rgba(44,44,42,.18)";
      g.fillRect(0, VH - 6, b.W, 6);
      const cur = b.cur;
      for (const p of b.players) {
        if (p.fell || p.absent) continue;
        if (p.x < this.camX - 60 || p.x > this.camX + VW + 60) continue;
        const moving = p === cur && b.moving && b.phase === "aim";
        drawUnit(g, p.x, p.y, b.dir(p), 1, p.ang, p.team, p, { alpha: p.dead ? 0.45 : 1, dead: p.dead, bob: moving ? b.frame % 8 < 4 ? -1 : 0 : 0 });
        if (moving) {
          g.fillStyle = "rgba(180,178,169,.7)";
          g.beginPath();
          g.arc(p.x - b.moving * 16, p.y - 3, 3 + b.frame % 6 / 2, 0, 7);
          g.fill();
        }
        if (!p.dead) {
          g.fillStyle = "rgba(44,44,42,.45)";
          g.fillRect(p.x - 17, p.y + 4, 34, 5);
          const hr = p.hp / MAX_HP;
          g.fillStyle = hr > 0.5 ? "#1D9E75" : hr > 0.25 ? "#EF9F27" : "#E24B4A";
          g.fillRect(p.x - 16, p.y + 5, 32 * hr, 3);
        }
        g.font = (p.idx === this.myIdx ? "700 " : "600 ") + "12px sans-serif";
        g.textAlign = "center";
        g.lineWidth = 3;
        g.strokeStyle = "rgba(255,255,255,.9)";
        g.lineJoin = "round";
        const ny = Math.min(VH - 4, p.y + 21);
        g.strokeText(p.name, p.x, ny);
        g.fillStyle = TEAM_COLORS[p.team][1];
        g.fillText(p.name, p.x, ny);
        if (p === cur && b.phase === "aim" && !p.dead) {
          this.guide(p);
          const by = p.y - TYPES[p.type].h - 62 - (b.frame % 30 < 15 ? 0 : 3);
          g.fillStyle = TEAM_COLORS[p.team][0];
          g.beginPath();
          g.moveTo(p.x - 7, by);
          g.lineTo(p.x + 7, by);
          g.lineTo(p.x, by + 9);
          g.fill();
        }
      }
      for (const s of b.shots) {
        const n = s.tr.length;
        s.tr.forEach((pt, k) => {
          const f = (k + 1) / n;
          g.fillStyle = "rgba(136,135,128," + f * 0.5 + ")";
          g.beginPath();
          g.arc(pt[0], pt[1], (1.5 + f * 3) * TYPES[s.type].ms + 0.8, 0, 7);
          g.fill();
        });
      }
      for (const s of b.shots) {
        missile(g, s, b.frame);
        if (s.y < 0) {
          g.fillStyle = "rgba(44,44,42,.7)";
          g.beginPath();
          g.moveTo(s.x, 3);
          g.lineTo(s.x - 6, 13);
          g.lineTo(s.x + 6, 13);
          g.fill();
          g.font = "11px sans-serif";
          g.textAlign = "center";
          g.fillText(Math.round(-s.y) + "", s.x, 25);
        }
      }
      for (const d of b.debris) {
        g.fillStyle = b.map.edge;
        g.globalAlpha = Math.min(1, d.t / 12);
        g.fillRect(d.x - 2, d.y - 2, 4, 4);
      }
      g.globalAlpha = 1;
      for (const f of b.fx) {
        const k = f.t / 18;
        g.fillStyle = "rgba(239,159,39," + k + ")";
        g.beginPath();
        g.arc(f.x, f.y, f.r * (1.2 - k * 0.4), 0, 7);
        g.fill();
        g.fillStyle = "rgba(250,199,117," + k + ")";
        g.beginPath();
        g.arc(f.x, f.y, f.r * 0.55, 0, 7);
        g.fill();
      }
      g.font = "700 15px sans-serif";
      g.textAlign = "center";
      for (const p of b.pops) {
        g.fillStyle = "rgba(163,45,45," + Math.min(1, p.t / 20) + ")";
        g.fillText(p.txt, p.x, p.y - (60 - p.t) * 0.6);
      }
      g.restore();
      this.mini();
      if (cur && (cur.x < this.camX || cur.x > this.camX + VW) && !b.shots.length) {
        const left = cur.x < this.camX;
        g.fillStyle = TEAM_COLORS[cur.team][0];
        g.beginPath();
        if (left) {
          g.moveTo(8, VH / 2);
          g.lineTo(20, VH / 2 - 9);
          g.lineTo(20, VH / 2 + 9);
        } else {
          g.moveTo(VW - 8, VH / 2);
          g.lineTo(VW - 20, VH / 2 - 9);
          g.lineTo(VW - 20, VH / 2 + 9);
        }
        g.fill();
      }
    }
    mini() {
      const g = this.g, b = this.b, { x: mx, y: my, w: mw, h: mh } = MINI, s = mw / b.W;
      g.fillStyle = "rgba(255,255,255,.82)";
      g.beginPath();
      g.roundRect(mx, my, mw, mh, 6);
      g.fill();
      g.drawImage(this.oc, mx, my, mw, mh);
      g.strokeStyle = "#444441";
      g.lineWidth = 1;
      g.strokeRect(mx + this.camX * s, my + 1, VW * s, mh - 2);
      for (const p of b.players) {
        if (p.fell || p.absent || p.dead) continue;
        g.fillStyle = TEAM_COLORS[p.team][0];
        g.beginPath();
        g.arc(mx + p.x * s, my + Math.min(VH, p.y) / VH * mh - 2, p === b.cur ? 4.5 : 3.5, 0, 7);
        g.fill();
        if (p.idx === this.myIdx) {
          g.strokeStyle = "#2C2C2A";
          g.lineWidth = 1.2;
          g.stroke();
        }
      }
      for (const sh of b.shots) {
        g.fillStyle = "#2C2C2A";
        g.beginPath();
        g.arc(mx + sh.x * s, my + Math.max(0, sh.y) / VH * mh, 2, 0, 7);
        g.fill();
      }
    }
  };

  // src/net.js
  var sb = null;
  function configured() {
    return !!(SUPABASE_URL && SUPABASE_ANON_KEY);
  }
  async function initSupabase() {
    if (!configured()) return null;
    const mod = await import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm");
    sb = mod.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true },
      realtime: { params: { eventsPerSecond: 20 } }
    });
    return sb;
  }
  var emailOf = (no) => `s${no}@${EMAIL_DOMAIN}`;
  var passOf = (no, name) => `${name.trim()}#${no}#pg`;
  async function login(studentNo, name) {
    const email = emailOf(studentNo), password = passOf(studentNo, name);
    const r1 = await sb.auth.signInWithPassword({ email, password });
    if (!r1.error) return r1.data.user;
    if (!/invalid login credentials/i.test(r1.error.message)) throw new Error(r1.error.message);
    const r2 = await sb.auth.signUp({ email, password, options: { data: { student_no: studentNo, name: name.trim() } } });
    if (r2.error) {
      if (/already registered|already exists/i.test(r2.error.message))
        throw new Error("\uD559\uBC88\uACFC \uC774\uB984\uC774 \uB9DE\uC9C0 \uC54A\uC544\uC694. \uCC98\uC74C \uB4E4\uC5B4\uC62C \uB54C \uC4F4 \uC774\uB984\uC744 \uADF8\uB300\uB85C \uC785\uB825\uD558\uC138\uC694.");
      throw new Error(r2.error.message);
    }
    if (!r2.data.session) throw new Error("Supabase \uC124\uC815\uC5D0\uC11C \uC774\uBA54\uC77C \uD655\uC778(Confirm email)\uC744 \uAEBC\uC57C \uD574\uC694. README\uB97C \uD655\uC778\uD574 \uC8FC\uC138\uC694.");
    return r2.data.user;
  }
  async function currentUser() {
    const { data } = await sb.auth.getSession();
    return data.session ? data.session.user : null;
  }
  async function logout() {
    await sb.auth.signOut();
  }
  async function fetchProfile(uid) {
    const { data, error } = await sb.from("pg_profiles").select("*").eq("id", uid).maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) throw new Error("\uD504\uB85C\uD544\uC774 \uC5C6\uC5B4\uC694. \uC120\uC0DD\uB2D8\uC774 supabase/schema.sql \uC744 \uBA3C\uC800 \uC2E4\uD589\uD588\uB294\uC9C0 \uD655\uC778\uD574 \uC8FC\uC138\uC694.");
    return data;
  }
  async function saveLook(uid, look) {
    const { error } = await sb.from("pg_profiles").update({ look }).eq("id", uid);
    if (error) console.warn("look save failed", error.message);
  }
  async function fetchRanking(kind) {
    const col = kind === "solo" ? "solo_points" : "team_points";
    const { data, error } = await sb.from("pg_profiles").select("id,name,look,solo_points,solo_wins,solo_losses,team_points,team_games,team_wins,total_damage,total_kills").order(col, { ascending: false }).order("total_damage", { ascending: false }).limit(200);
    if (error) throw new Error(error.message);
    return data;
  }
  async function submitMatch(gameKey, mode, size, map, results) {
    const { data, error } = await sb.rpc("pg_submit_match", {
      p_game_key: gameKey,
      p_mode: mode,
      p_size: size,
      p_map: map,
      p_results: results.map((r) => ({ uid: r.uid, team: r.team, win: r.win, damage: r.damage, kills: r.kills, friendly: r.friendly }))
    });
    if (error) throw new Error(error.message);
    return data;
  }
  async function listRooms() {
    const { data, error } = await sb.from("pg_rooms_live").select("id,host,host_name,title,size,map,count,started").limit(60);
    if (error) throw new Error(/pg_rooms_live/.test(error.message) ? "\uBC29 \uBAA9\uB85D \uAE30\uB2A5\uC774 \uC544\uC9C1 \uC124\uCE58\uB418\uC9C0 \uC54A\uC558\uC5B4\uC694. \uC120\uC0DD\uB2D8\uC774 supabase/update-rooms.sql \uC744 \uC2E4\uD589\uD574\uC57C \uD574\uC694." : error.message);
    return data;
  }
  async function findRoom(id) {
    const { data, error } = await sb.from("pg_rooms_live").select("id,host,host_name,title,size,map,count,started").eq("id", id).maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  }
  async function upsertRoom(r) {
    const { error } = await sb.rpc("pg_room_upsert", { p_id: r.id, p_title: r.title, p_size: r.size, p_map: r.map, p_count: r.count, p_started: r.started });
    if (error) {
      console.warn("room upsert failed", error.message);
      return error.message;
    }
    return null;
  }
  async function closeRoom(id) {
    const { error } = await sb.rpc("pg_room_close", { p_id: id });
    if (error) console.warn("room close failed", error.message);
  }
  var PresenceChannel = class {
    constructor(name, key, onSync, onMsg) {
      this.state = null;
      this.ch = sb.channel(name, { config: { presence: { key }, broadcast: { self: true, ack: false } } });
      this.ch.on("presence", { event: "sync" }, () => onSync && onSync(this.members()));
      this.ch.on("broadcast", { event: "msg" }, ({ payload }) => onMsg && onMsg(payload));
    }
    join(state) {
      this.state = state;
      return new Promise((resolve, reject) => {
        let done = false;
        this.ch.subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            await this.ch.track(this.state);
            if (!done) {
              done = true;
              resolve();
            }
          } else if ((status === "CHANNEL_ERROR" || status === "TIMED_OUT") && !done) {
            done = true;
            reject(new Error("\uC2E4\uC2DC\uAC04 \uC5F0\uACB0\uC5D0 \uC2E4\uD328\uD588\uC5B4\uC694 (" + status + ")"));
          }
        });
      });
    }
    members() {
      const st = this.ch.presenceState();
      return Object.values(st).map((a) => a[0]).filter(Boolean).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
    }
    update(partial) {
      this.state = { ...this.state, ...partial };
      return this.ch.track(this.state);
    }
    send(payload) {
      return this.ch.send({ type: "broadcast", event: "msg", payload });
    }
    leave() {
      try {
        sb.removeChannel(this.ch);
      } catch (e) {
      }
    }
  };
  function roomChannel(roomId, uid, onSync, onMsg) {
    return new PresenceChannel("pg-room-" + roomId, uid, onSync, onMsg);
  }

  // src/ai.js
  var AI_LEVELS = {
    easy: { name: "\uC26C\uC6C0", angNoise: 7, powNoise: 9, learn: 0.85, think: 1400 },
    normal: { name: "\uBCF4\uD1B5", angNoise: 3, powNoise: 4.5, learn: 0.7, think: 1100 },
    hard: { name: "\uC5B4\uB824\uC6C0", angNoise: 1, powNoise: 1.4, learn: 0.6, think: 800 }
  };
  var AiPlayer = class {
    constructor(level = "normal") {
      this.level = AI_LEVELS[level] ? level : "normal";
      this.miss = 1;
      this.lastTarget = null;
    }
    // 이번 차례에 쏠 각도와 힘 정하기
    plan(b, me) {
      const L = AI_LEVELS[this.level];
      const enemies = b.players.filter((q) => q.team !== me.team && b.alive(q));
      if (!enemies.length) return { ang: 45, power: 50 };
      const tgt = enemies.reduce((a, q) => Math.abs(q.x - me.x) < Math.abs(a.x - me.x) ? q : a);
      if (this.lastTarget !== tgt) {
        this.miss = 1;
        this.lastTarget = tgt;
      }
      const tx = tgt.x, ty = tgt.y - TYPES[tgt.type].h / 2, R = TYPES[me.type].R;
      let best = null;
      for (let ang = 15; ang <= 80; ang += 5) {
        for (let pw = 15; pw <= 100; pw += 1.5) {
          const r = b.predict(me, ang, pw);
          let score = r.hit === tgt ? 0 : Math.hypot(r.x - tx, (r.y - ty) * 0.7);
          if (r.out && r.hit !== tgt) score += 400;
          if (Math.hypot(r.x - me.x, r.y - (me.y - 15)) < R + 25) score += 2e3;
          score += Math.abs(ang - 50) * 0.15;
          if (!best || score < best.score) best = { ang, power: pw, score };
        }
      }
      const rnd = () => Math.random() * 2 - 1;
      const k = this.miss;
      this.miss = Math.max(0.35, this.miss * L.learn);
      return {
        ang: Math.max(5, Math.min(85, Math.round(best.ang + rnd() * L.angNoise * k))),
        power: Math.max(5, Math.min(100, best.power + rnd() * L.powNoise * k))
      };
    }
  };

  // src/app.js
  var $ = (id) => document.getElementById(id);
  var esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  var MAP_KEYS = Object.keys(MAPS);
  var windSpan = () => 3 + (Math.random() < 0.5 ? 0 : 1);
  var sizeLabel = (n) => n + ":" + n + (n === 1 ? " \uAC1C\uC778\uC804" : " \uD300\uC804");
  var mapLabel = (k) => k === "random" ? "\uB79C\uB364" : MAPS[k].name;
  var S = {
    online: false,
    // Supabase 설정 여부
    me: null,
    // { uid, profile }
    look: { type: 0, eye: 1, hat: 0 },
    rooms: [],
    // 대기실 방 목록 (데이터베이스에서 읽음)
    lobbyTimer: null,
    room: null,
    game: null,
    practiceCfg: { vs: "ai", level: "normal", size: 1, map: "random", looks: [{ type: 0, eye: 1, hat: 1 }, { type: 2, eye: 3, hat: 4 }] }
  };
  function show(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === "scr-" + id));
    window.scrollTo(0, 0);
    clearInterval(S.lobbyTimer);
    S.lobbyTimer = null;
    if (id === "lobby" && S.online && S.me) S.lobbyTimer = setInterval(loadRooms, 4e3);
  }
  var toastTimer = null;
  function toast(msg, ms = 2600) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add("hidden"), ms);
  }
  function seg(el, value, onChange) {
    const btns = [...el.querySelectorAll("button")];
    const set = (v) => btns.forEach((b) => b.classList.toggle("on", b.dataset.v === String(v)));
    set(value);
    btns.forEach((b) => b.onclick = () => {
      set(b.dataset.v);
      onChange && onChange(b.dataset.v);
    });
    return set;
  }
  function buildPicker(container, team, look, onChange) {
    container.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "picker";
    TYPES.forEach((t, k) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "ccard" + (look.type === k ? " on" : "");
      card.innerHTML = `<canvas></canvas><b>${t.name} \xB7 ${t.role}</b><div class="small muted">${t.desc}</div>`;
      card.onclick = () => {
        look.type = k;
        onChange(look);
        buildPicker(container, team, look, onChange);
      };
      wrap.appendChild(card);
      requestAnimationFrame(() => drawPreview(card.querySelector("canvas"), team, { ...look, type: k }));
    });
    const opts = document.createElement("div");
    opts.className = "picker-opts";
    const eb = document.createElement("button");
    eb.type = "button";
    eb.className = "btn";
    eb.textContent = "\uB208: " + EYES[look.eye];
    eb.onclick = () => {
      look.eye = (look.eye + 1) % EYES.length;
      onChange(look);
      buildPicker(container, team, look, onChange);
    };
    const hb = document.createElement("button");
    hb.type = "button";
    hb.className = "btn";
    hb.textContent = "\uBAA8\uC790: " + HATS[look.hat];
    hb.onclick = () => {
      look.hat = (look.hat + 1) % HATS.length;
      onChange(look);
      buildPicker(container, team, look, onChange);
    };
    opts.append(eb, hb);
    wrap.appendChild(opts);
    container.appendChild(wrap);
  }
  document.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => go(b.dataset.go)));
  function go(where) {
    if (where === "lobby") return enterLobby();
    if (where === "char") return openChar();
    if (where === "rank") return openRank();
    if (where === "practice") return openPractice();
  }
  async function boot() {
    S.online = configured();
    if (!S.online) {
      show("setup");
      return;
    }
    try {
      await initSupabase();
    } catch (e) {
      $("login-err").textContent = "Supabase \uB77C\uC774\uBE0C\uB7EC\uB9AC\uB97C \uBD88\uB7EC\uC624\uC9C0 \uBABB\uD588\uC5B4\uC694. \uC778\uD130\uB137 \uC5F0\uACB0\uC744 \uD655\uC778\uD574 \uC8FC\uC138\uC694.";
      show("login");
      return;
    }
    const user = await currentUser();
    if (user) {
      S.me = { uid: user.id };
      enterLobby();
    } else show("login");
  }
  $("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const no = $("in-no").value.trim(), name = $("in-name").value.trim();
    $("login-err").textContent = "";
    if (!STUDENT_NO_PATTERN.test(no)) {
      $("login-err").textContent = "\uD559\uBC88\uC744 \uC22B\uC790\uB85C \uC815\uD655\uD788 \uC785\uB825\uD574 \uC8FC\uC138\uC694.";
      return;
    }
    if (name.length < 2) {
      $("login-err").textContent = "\uC774\uB984\uC744 \uC785\uB825\uD574 \uC8FC\uC138\uC694.";
      return;
    }
    $("btn-login").disabled = true;
    try {
      const user = await login(no, name);
      S.me = { uid: user.id };
      await enterLobby();
    } catch (err) {
      $("login-err").textContent = err.message;
    } finally {
      $("btn-login").disabled = false;
    }
  });
  $("btn-logout").onclick = async () => {
    clearInterval(S.lobbyTimer);
    S.lobbyTimer = null;
    await logout();
    S.me = null;
    show("login");
  };
  async function refreshProfile() {
    S.me.profile = await fetchProfile(S.me.uid);
    const lk = S.me.profile.look || {};
    S.look = { type: lk.type | 0, eye: lk.eye ?? 1, hat: lk.hat | 0 };
  }
  function renderMe() {
    const p = S.me.profile;
    $("me-name").textContent = p.name + " (" + p.student_no + ")";
    $("me-score").innerHTML = `\uAC1C\uC778\uC804 <span class="tier ${soloTier(p.solo_points)}">${soloTier(p.solo_points)}</span> ${p.solo_points}\uC810 \xB7 \uD300\uC804 <span class="tier ${teamTier(p.team_points)}">${teamTier(p.team_points)}</span> ${p.team_points}\uC810`;
    drawPreview($("me-face"), 0, S.look);
  }
  async function enterLobby() {
    if (!S.online) {
      show("setup");
      return;
    }
    if (!S.me) {
      show("login");
      return;
    }
    try {
      await refreshProfile();
    } catch (e) {
      toast(e.message, 6e3);
      $("login-err").textContent = e.message;
      show("login");
      return;
    }
    show("lobby");
    renderMe();
    loadRooms();
  }
  var loadingRooms = false;
  async function loadRooms() {
    if (loadingRooms || !S.me) return;
    loadingRooms = true;
    try {
      S.rooms = await listRooms();
      S.roomsErr = null;
    } catch (e) {
      S.roomsErr = e.message;
    } finally {
      loadingRooms = false;
    }
    renderRooms();
  }
  $("btn-refresh").onclick = () => {
    loadRooms();
    toast("\uBC29 \uBAA9\uB85D\uC744 \uC0C8\uB85C \uBD88\uB7EC\uC654\uC5B4\uC694.", 1200);
  };
  $("btn-code").onclick = () => joinByCode();
  $("in-code").addEventListener("keydown", (e) => {
    if (e.key === "Enter") joinByCode();
  });
  async function joinByCode() {
    const code = $("in-code").value.trim().toLowerCase();
    if (!code) {
      toast("\uBC29 \uCF54\uB4DC\uB97C \uC785\uB825\uD574 \uC8FC\uC138\uC694.");
      return;
    }
    try {
      const r = await findRoom(code);
      if (!r) {
        toast("\uADF8 \uCF54\uB4DC\uC758 \uBC29\uC744 \uCC3E\uC744 \uC218 \uC5C6\uC5B4\uC694. \uCF54\uB4DC\uB97C \uB2E4\uC2DC \uD655\uC778\uD574 \uC8FC\uC138\uC694.");
        return;
      }
      if (r.started) {
        toast("\uC774\uBBF8 \uACBD\uAE30 \uC911\uC778 \uBC29\uC774\uC5D0\uC694.");
        return;
      }
      if (r.count >= r.size * 2) {
        toast("\uBC29\uC774 \uAC00\uB4DD \uCC3C\uC5B4\uC694.");
        return;
      }
      $("in-code").value = "";
      enterRoom(r.id, false, null);
    } catch (e) {
      toast(e.message, 4e3);
    }
  }
  function renderRooms() {
    const list = $("room-list");
    const rooms = S.rooms.map((r) => ({ ...r, hostName: r.host_name }));
    $("lobby-online").textContent = `\uBC29 ${rooms.length}\uAC1C`;
    if (S.roomsErr) {
      list.innerHTML = `<div class="empty err">${esc(S.roomsErr)}</div>`;
      return;
    }
    if (!rooms.length) {
      list.innerHTML = '<div class="empty">\uC544\uC9C1 \uB9CC\uB4E4\uC5B4\uC9C4 \uBC29\uC774 \uC5C6\uC5B4\uC694. "\uBC29 \uB9CC\uB4E4\uAE30"\uB85C \uCCAB \uBC29\uC744 \uB9CC\uB4E4\uC5B4 \uBCF4\uC138\uC694.</div>';
      return;
    }
    list.innerHTML = "";
    for (const r of rooms) {
      const need = r.size * 2, full = r.count >= need;
      const card = document.createElement("div");
      card.className = "room-card";
      card.innerHTML = `<b>${esc(r.title)}</b>
      <div><span class="tag ${r.size === 1 ? "solo" : "team"}">${sizeLabel(r.size)}</span><span class="tag">${mapLabel(r.map)}</span>${r.started ? '<span class="tag playing">\uACBD\uAE30 \uC911</span>' : ""}</div>
      <div class="muted small">\uBC29\uC7A5 ${esc(r.hostName)} \xB7 ${r.count}/${need}\uBA85 \xB7 \uCF54\uB4DC <span class="room-code">${esc(r.id.toUpperCase())}</span></div>`;
      const btn = document.createElement("button");
      btn.className = "btn primary";
      btn.textContent = r.started ? "\uACBD\uAE30 \uC911" : full ? "\uAC00\uB4DD \uCC38" : "\uC785\uC7A5";
      btn.disabled = r.started || full || !!S.room;
      btn.onclick = () => enterRoom(r.id, false, null);
      card.appendChild(btn);
      list.appendChild(card);
    }
  }
  var createCfg = { size: 1, map: "random" };
  seg($("sel-size"), 1, (v) => createCfg.size = +v);
  seg($("sel-map"), "random", (v) => createCfg.map = v);
  $("btn-create").onclick = () => $("dlg-create").classList.remove("hidden");
  $("btn-create-cancel").onclick = () => $("dlg-create").classList.add("hidden");
  $("btn-create-ok").onclick = () => {
    $("dlg-create").classList.add("hidden");
    const id = Math.random().toString(36).slice(2, 8);
    enterRoom(id, true, { title: S.me.profile.name + "\uC758 \uBC29", size: createCfg.size, map: createCfg.map });
  };
  var saveTimer = null;
  function saveLookSoon() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      if (S.online && S.me) saveLook(S.me.uid, S.look);
    }, 600);
  }
  function openChar() {
    show("char");
    buildPicker($("char-picker"), 0, S.look, (lk) => {
      S.look = lk;
      saveLookSoon();
      renderMe();
    });
  }
  var rankKind = "solo";
  seg($("rank-tab"), "solo", (v) => {
    rankKind = v;
    loadRank();
  });
  function openRank() {
    show("rank");
    loadRank();
  }
  async function loadRank() {
    $("rank-note").textContent = rankKind === "solo" ? "1:1 \uAC1C\uC778\uC804: \uC2B9\uB9AC +10, \uD328\uBC30 -5 (\uC2DC\uC791 100\uC810)" : "\uD300\uC804: \uC900 \uD53C\uD574 10\uB2F9 +1, \uACA9\uD30C +3, \uD300 \uC2B9\uB9AC +5, \uCC38\uC5EC +2, \uC544\uAD70 \uD53C\uD574 10\uB2F9 -2";
    $("rank-table").innerHTML = '<p class="muted">\uBD88\uB7EC\uC624\uB294 \uC911...</p>';
    try {
      const rows = await fetchRanking(rankKind);
      const head = rankKind === "solo" ? "<th>\uC21C\uC704</th><th>\uC774\uB984</th><th>\uD2F0\uC5B4</th><th>\uC810\uC218</th><th>\uC804\uC801</th><th>\uCD1D \uD53C\uD574</th>" : "<th>\uC21C\uC704</th><th>\uC774\uB984</th><th>\uD2F0\uC5B4</th><th>\uD3EC\uC778\uD2B8</th><th>\uACBD\uAE30</th><th>\uCD1D \uD53C\uD574 / \uACA9\uD30C</th>";
      const body = rows.map((r, i) => {
        const mine = r.id === S.me.uid ? ' class="mine"' : "";
        if (rankKind === "solo") {
          const t2 = soloTier(r.solo_points);
          return `<tr${mine}><td>${i + 1}</td><td>${esc(r.name)}</td><td><span class="tier ${t2}">${t2}</span></td><td>${r.solo_points}</td><td>${r.solo_wins}\uC2B9 ${r.solo_losses}\uD328</td><td>${r.total_damage}</td></tr>`;
        }
        const t = teamTier(r.team_points);
        return `<tr${mine}><td>${i + 1}</td><td>${esc(r.name)}</td><td><span class="tier ${t}">${t}</span></td><td>${r.team_points}</td><td>${r.team_games}\uACBD\uAE30 ${r.team_wins}\uC2B9</td><td>${r.total_damage} / ${r.total_kills}</td></tr>`;
      }).join("");
      $("rank-table").innerHTML = `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
    } catch (e) {
      $("rank-table").innerHTML = `<p class="err">${esc(e.message)}</p>`;
    }
  }
  async function enterRoom(id, isHost, cfg) {
    if (S.room) return;
    const room = S.room = { id, isHost, cfg, members: [], sawHost: isHost, started: false, joinedAt: Date.now() };
    room.my = {
      uid: S.me.uid,
      name: S.me.profile.name,
      team: isHost ? 0 : -1,
      type: S.look.type,
      eye: S.look.eye,
      hat: S.look.hat,
      ready: false,
      host: isHost,
      joinedAt: Date.now(),
      cfg: isHost ? cfg : null
    };
    room.ch = roomChannel(id, S.me.uid, (m) => onRoomSync(room, m), (msg) => onRoomMsg(room, msg));
    show("room");
    $("room-title").textContent = "\uBC29\uC5D0 \uB4E4\uC5B4\uAC00\uB294 \uC911...";
    try {
      await room.ch.join(room.my);
    } catch (e) {
      toast(e.message, 5e3);
      leaveRoom();
      return;
    }
    buildPicker($("room-picker"), Math.max(0, room.my.team), S.look, (lk) => {
      S.look = lk;
      saveLookSoon();
      room.ch.update({ type: lk.type, eye: lk.eye, hat: lk.hat });
      room.my = room.ch.state;
    });
    if (isHost) {
      publishRoom();
      room.heartbeat = setInterval(publishRoom, 1e4);
    } else {
      setTimeout(() => {
        if (S.room === room && !room.sawHost) {
          toast("\uBC29\uC7A5\uC774 \uC5C6\uB294 \uBC29\uC774\uC5D0\uC694. \uB300\uAE30\uC2E4\uB85C \uB3CC\uC544\uAC08\uAC8C\uC694.");
          leaveRoom();
        }
      }, 5e3);
    }
  }
  async function publishRoom() {
    const r = S.room;
    if (!r || !r.isHost || !r.cfg) return;
    const err = await upsertRoom({ id: r.id, title: r.cfg.title, size: r.cfg.size, map: r.cfg.map, count: r.members.length || 1, started: r.started });
    if (err && !r.warned) {
      r.warned = true;
      toast(/pg_room_upsert|function/i.test(err) ? "\uBC29\uC774 \uB300\uAE30\uC2E4 \uBAA9\uB85D\uC5D0 \uC62C\uB77C\uAC00\uC9C0 \uC54A\uC558\uC5B4\uC694. \uC120\uC0DD\uB2D8\uC774 supabase/update-rooms.sql \uC744 \uC2E4\uD589\uD574\uC57C \uD574\uC694. (\uBC29 \uCF54\uB4DC\uB85C\uB294 \uB4E4\uC5B4\uC62C \uC218 \uC788\uC5B4\uC694)" : "\uBC29 \uBAA9\uB85D \uB4F1\uB85D \uC2E4\uD328: " + err + " (\uBC29 \uCF54\uB4DC\uB85C\uB294 \uB4E4\uC5B4\uC62C \uC218 \uC788\uC5B4\uC694)", 8e3);
    }
  }
  function onRoomSync(room, members) {
    if (S.room !== room) return;
    room.members = members;
    const host = members.find((m) => m.host);
    if (host) {
      room.sawHost = true;
      if (!room.isHost) room.cfg = host.cfg;
    }
    if (!host && room.sawHost && !room.isHost) {
      if (S.game && S.game.room === room) S.game.onMembers(members);
      else {
        toast("\uBC29\uC7A5\uC774 \uB098\uAC00\uC11C \uBC29\uC774 \uB2EB\uD614\uC5B4\uC694.");
        leaveRoom();
      }
      return;
    }
    if (!room.cfg) return;
    if (room.my.team === -1) {
      const others = members.filter((m) => m.uid !== S.me.uid);
      const n0 = others.filter((m) => m.team === 0).length, n1 = others.filter((m) => m.team === 1).length;
      const size = room.cfg.size;
      let t = -1;
      if (n0 <= n1 && n0 < size) t = 0;
      else if (n1 < size) t = 1;
      else if (n0 < size) t = 0;
      if (t === -1) {
        toast("\uBC29\uC774 \uAC00\uB4DD \uCC3C\uC5B4\uC694.");
        leaveRoom();
        return;
      }
      room.my.team = t;
      room.ch.update({ team: t });
      buildPicker($("room-picker"), t, S.look, (lk) => {
        S.look = lk;
        saveLookSoon();
        room.ch.update({ type: lk.type, eye: lk.eye, hat: lk.hat });
      });
    }
    if (S.game && S.game.room === room) {
      S.game.onMembers(members);
      return;
    }
    if (!room.started && room.my.team >= 0) {
      const size = room.cfg.size, mine = members.filter((m) => m.team === room.my.team).sort((a, b) => a.joinedAt - b.joinedAt);
      const otherCount = members.filter((m) => m.team === 1 - room.my.team).length;
      const myRank = mine.findIndex((m) => m.uid === S.me.uid);
      if (myRank >= size && otherCount < size && !room.isHost) {
        const t = 1 - room.my.team;
        room.my.team = t;
        room.my.ready = false;
        room.ch.update({ team: t, ready: false });
        buildPicker($("room-picker"), t, S.look, (lk) => {
          S.look = lk;
          saveLookSoon();
          room.ch.update({ type: lk.type, eye: lk.eye, hat: lk.hat });
        });
        return;
      }
    }
    renderRoom();
    if (room.isHost) publishRoom();
  }
  var setRoomSize = null;
  var setRoomMap = null;
  function renderRoom() {
    const room = S.room;
    if (!room || !room.cfg) return;
    const cfg = room.cfg, size = cfg.size;
    $("room-title").innerHTML = `${esc(cfg.title)} <span class="room-code" title="\uCE5C\uAD6C\uC5D0\uAC8C \uC54C\uB824 \uC8FC\uBA74 \uCF54\uB4DC\uB85C \uB4E4\uC5B4\uC62C \uC218 \uC788\uC5B4\uC694">${esc(room.id.toUpperCase())}</span>`;
    $("room-info").textContent = `${sizeLabel(size)} \xB7 \uC9C0\uD615 ${mapLabel(cfg.map)} \xB7 ${size === 1 ? "\uAC1C\uC778\uC804 \uB7AD\uD0B9 \uBC18\uC601" : "\uD300\uC804 \uD3EC\uC778\uD2B8 \uBC18\uC601"}`;
    $("room-host-opts").classList.toggle("hidden", !room.isHost);
    if (room.isHost) {
      if (!setRoomSize) {
        setRoomSize = seg($("room-size"), size, (v) => {
          if (!S.room) return;
          S.room.cfg = { ...S.room.cfg, size: +v };
          S.room.ch.update({ cfg: S.room.cfg });
          renderRoom();
          publishRoom();
        });
        setRoomMap = seg($("room-map"), cfg.map, (v) => {
          if (!S.room) return;
          S.room.cfg = { ...S.room.cfg, map: v };
          S.room.ch.update({ cfg: S.room.cfg });
          renderRoom();
          publishRoom();
        });
      }
      setRoomSize(size);
      setRoomMap(cfg.map);
    }
    for (const t of [0, 1]) {
      const box = $("slots-" + t);
      box.innerHTML = "";
      const ms = room.members.filter((m) => m.team === t);
      ms.forEach((m) => {
        const d = document.createElement("div");
        d.className = "slot";
        const badge = m.host ? '<span class="badge host">\uBC29\uC7A5</span>' : m.ready ? '<span class="badge ready">\uC900\uBE44 \uC644\uB8CC</span>' : '<span class="badge wait">\uB300\uAE30 \uC911</span>';
        d.innerHTML = `<canvas></canvas><div><div class="nm">${esc(m.name)}${m.uid === S.me.uid ? " (\uB098)" : ""}</div><div class="small muted">${TYPES[m.type | 0].name} \xB7 ${TYPES[m.type | 0].role}</div></div>${badge}`;
        box.appendChild(d);
        requestAnimationFrame(() => drawPreview(d.querySelector("canvas"), t, m));
      });
      for (let k = ms.length; k < size; k++) {
        const d = document.createElement("div");
        d.className = "slot empty-slot";
        d.textContent = "\uBE48 \uC790\uB9AC";
        box.appendChild(d);
      }
    }
    const me = room.members.find((m) => m.uid === S.me.uid) || room.my;
    const other = 1 - me.team;
    const canSwitch = me.team >= 0 && room.members.filter((m) => m.team === other).length < size;
    $("btn-team").disabled = !canSwitch;
    $("btn-ready").classList.toggle("hidden", room.isHost);
    $("btn-ready").textContent = me.ready ? "\uC900\uBE44 \uCDE8\uC18C" : "\uC900\uBE44";
    $("btn-ready").classList.toggle("on", !!me.ready);
    $("btn-start").classList.toggle("hidden", !room.isHost);
    const c0 = room.members.filter((m) => m.team === 0).length, c1 = room.members.filter((m) => m.team === 1).length;
    const allReady = room.members.every((m) => m.host || m.ready);
    const ok = c0 === size && c1 === size && allReady;
    $("btn-start").disabled = !ok;
    $("room-msg").textContent = room.started ? "\uACBD\uAE30 \uC911\uC774\uC5D0\uC694." : c0 > size || c1 > size ? "\uD55C \uD300 \uC778\uC6D0\uC774 \uB108\uBB34 \uB9CE\uC544\uC694. \uB204\uAD70\uAC00 \uD300\uC744 \uBC14\uAFB8\uAC70\uB098 \uB098\uAC00\uC57C \uD574\uC694." : c0 < size || c1 < size ? `\uC778\uC6D0\uC744 \uAE30\uB2E4\uB9AC\uB294 \uC911 (${c0 + c1}/${size * 2})` : !allReady ? "\uBAA8\uB450 \uC900\uBE44\uD558\uBA74 \uBC29\uC7A5\uC774 \uC2DC\uC791\uD560 \uC218 \uC788\uC5B4\uC694." : room.isHost ? "\uBAA8\uB450 \uC900\uBE44 \uC644\uB8CC! \uC2DC\uC791\uD558\uC138\uC694." : "\uBC29\uC7A5\uC774 \uC2DC\uC791\uD558\uAE30\uB97C \uAE30\uB2E4\uB9AC\uB294 \uC911";
  }
  $("btn-team").onclick = () => {
    const room = S.room;
    if (!room) return;
    const t = 1 - room.my.team;
    room.my.team = t;
    room.ch.update({ team: t, ready: false });
    room.my.ready = false;
    buildPicker($("room-picker"), t, S.look, (lk) => {
      S.look = lk;
      saveLookSoon();
      room.ch.update({ type: lk.type, eye: lk.eye, hat: lk.hat });
    });
  };
  $("btn-ready").onclick = () => {
    const room = S.room;
    if (!room) return;
    room.my.ready = !room.my.ready;
    room.ch.update({ ready: room.my.ready });
  };
  $("btn-room-leave").onclick = () => leaveRoom();
  $("btn-start").onclick = () => {
    const room = S.room;
    if (!room || !room.isHost) return;
    const roster = [...room.members].sort((a, b) => a.team - b.team || a.joinedAt - b.joinedAt).map((m) => ({ uid: m.uid, name: m.name, team: m.team, type: m.type | 0, eye: m.eye | 0, hat: m.hat | 0 }));
    const map = room.cfg.map === "random" ? MAP_KEYS[Math.floor(Math.random() * MAP_KEYS.length)] : room.cfg.map;
    room.ch.send({
      t: "start",
      seed: Math.floor(Math.random() * 2 ** 31),
      map,
      size: room.cfg.size,
      roster,
      wind: randomWind(),
      windLeft: windSpan(),
      gameKey: room.id + "-" + Date.now()
    });
  };
  function leaveRoom() {
    const room = S.room;
    if (room) {
      clearInterval(room.heartbeat);
      if (room.isHost) closeRoom(room.id);
      room.ch.leave();
      S.room = null;
    }
    setRoomSize = setRoomMap = null;
    enterLobby();
  }
  function onRoomMsg(room, msg) {
    if (S.room !== room) return;
    if (msg.t === "start") {
      if (!msg.roster.some((r) => r.uid === S.me.uid)) {
        room.started = true;
        renderRoom();
        return;
      }
      room.started = true;
      if (room.isHost) publishRoom();
      const battle = new Battle({ seed: msg.seed, map: msg.map, size: msg.size, mode: msg.size === 1 ? "solo" : "team", wind: msg.wind, players: msg.roster });
      startGame(new Game({ battle, online: true, room, gameKey: msg.gameKey, windLeft: msg.windLeft }));
    } else if (S.game && S.game.room === room) {
      S.game.onMsg(msg);
    }
  }
  seg($("pr-size"), 1, (v) => S.practiceCfg.size = +v);
  seg($("pr-vs"), "ai", (v) => {
    S.practiceCfg.vs = v;
    practiceUi();
  });
  seg($("pr-level"), "normal", (v) => S.practiceCfg.level = v);
  function practiceUi() {
    const ai = S.practiceCfg.vs === "ai";
    $("pr-level-row").classList.toggle("hidden", !ai);
    $("pr-size-row").classList.toggle("hidden", ai);
    $("pr-title-0").textContent = ai ? "\uB0B4 \uCE90\uB9AD\uD130 (\uBE68\uAC15)" : "\uBE68\uAC15\uD300 \uCE90\uB9AD\uD130";
    $("pr-title-1").textContent = ai ? "\uCEF4\uD4E8\uD130 \uCE90\uB9AD\uD130 (\uD30C\uB791)" : "\uD30C\uB791\uD300 \uCE90\uB9AD\uD130";
    $("pr-desc").textContent = ai ? "\uCEF4\uD4E8\uD130\uC640 1:1\uB85C \uC5F0\uC2B5\uD574\uC694. \uB7AD\uD0B9\uC5D0\uB294 \uBC18\uC601\uB418\uC9C0 \uC54A\uC544\uC694." : "\uD55C \uCEF4\uD4E8\uD130\uC5D0\uC11C \uBC88\uAC08\uC544 \uC870\uC791\uD574\uC694. \uB7AD\uD0B9\uC5D0\uB294 \uBC18\uC601\uB418\uC9C0 \uC54A\uC544\uC694.";
  }
  seg($("pr-map"), "random", (v) => S.practiceCfg.map = v);
  function openPractice() {
    show("practice");
    practiceUi();
    if (S.me && S.me.profile) S.practiceCfg.looks[0] = { ...S.look };
    buildPicker($("pr-picker-0"), 0, S.practiceCfg.looks[0], (lk) => S.practiceCfg.looks[0] = lk);
    buildPicker($("pr-picker-1"), 1, S.practiceCfg.looks[1], (lk) => S.practiceCfg.looks[1] = lk);
  }
  $("btn-pr-back").onclick = () => S.online && S.me ? enterLobby() : show(S.online ? "login" : "setup");
  $("btn-pr-start").onclick = () => {
    const c = S.practiceCfg, players = [], ai = c.vs === "ai", size = ai ? 1 : c.size;
    for (const t of [0, 1]) for (let k = 0; k < size; k++) {
      const name = ai ? t ? "\uCEF4\uD4E8\uD130(" + AI_LEVELS[c.level].name + ")" : S.me && S.me.profile ? S.me.profile.name : "\uB098" : (t ? "\uD30C\uB791" : "\uBE68\uAC15") + (size > 1 ? k + 1 : "");
      players.push({ uid: "p" + t + k, name, team: t, ...c.looks[t] });
    }
    const map = c.map === "random" ? MAP_KEYS[Math.floor(Math.random() * MAP_KEYS.length)] : c.map;
    const battle = new Battle({ seed: Math.floor(Math.random() * 2 ** 31), map, size, mode: "practice", wind: randomWind(), players });
    if (ai) battle.players[1].ai = true;
    startGame(new Game({ battle, online: false, ai: ai ? new AiPlayer(c.level) : null }));
  };
  function startGame(game) {
    if (S.game) S.game.stop();
    S.game = game;
    show("game");
    game.start();
  }
  var Game = class {
    constructor({ battle, online, room = null, gameKey = null, windLeft = null, ai = null }) {
      this.ai = ai;
      this.aiStep = null;
      this.b = battle;
      this.online = online;
      this.room = room;
      this.isHost = !!(room && room.isHost);
      this.gameKey = gameKey;
      this.myUid = S.me ? S.me.uid : null;
      this.mv = 0;
      this.acc = 0;
      this.charging = false;
      this.pow = 0;
      this.deadline = performance.now() + TURN_SECONDS * 1e3;
      this.settleHandled = false;
      this.pendingTurn = null;
      this.sentTurnFor = -1;
      this.windLeft = windLeft || windSpan();
      this.windChanged = false;
      this.finished = false;
      this.lastState = "";
      this.lastStateT = 0;
      this.remoteMv = 0;
      this.remoteT = 0;
      this.hostUid = room ? (room.members.find((m) => m.host) || {}).uid : null;
    }
    start() {
      this.r = new Renderer($("cv"), this.b);
      this.r.myIdx = this.b.players.findIndex((p) => p.uid === this.myUid);
      this.bind();
      this.hudAll();
      $("hud-map").textContent = MAPS[this.b.mapKey].name + " \xB7 " + this.b.layoutName;
      this.banner(MAPS[this.b.mapKey].name + " \xB7 " + this.b.layoutName, 1600);
      setTimeout(() => {
        if (!this.stopped) this.announceTurn();
      }, 1600);
      const loop = () => {
        if (this.stopped) return;
        this.frame();
        this.raf = requestAnimationFrame(loop);
      };
      this.raf = requestAnimationFrame(loop);
    }
    stop() {
      this.stopped = true;
      cancelAnimationFrame(this.raf);
      (this.unbind || []).forEach((f) => f());
    }
    get myTurn() {
      const c = this.b.cur;
      if (!this.online) return !c.ai;
      return c.uid === this.myUid;
    }
    // 컴퓨터 차례: 잠깐 생각 → 각도를 천천히 맞춤 → 힘을 모아서 발사
    aiFrame(now) {
      const b = this.b, c = b.cur;
      if (!this.ai || !c.ai || b.phase !== "aim" || this.finished || !b.alive(c)) {
        this.aiStep = null;
        return;
      }
      if (!this.aiStep) {
        this.aiStep = { stage: "think", until: now + AI_LEVELS[this.ai.level].think };
        return;
      }
      const st = this.aiStep;
      if (st.stage === "think") {
        if (now < st.until) return;
        Object.assign(st, this.ai.plan(b, c), { stage: "aim" });
      } else if (st.stage === "aim") {
        if (b.frame % 2) return;
        if (c.ang !== st.ang) b.setAngle(c.ang + Math.sign(st.ang - c.ang));
        else {
          st.stage = "charge";
          this.pow = 0;
        }
      } else if (st.stage === "charge") {
        this.pow = Math.min(100, this.pow + 0.9);
        if (this.pow >= st.power) {
          this.pow = st.power;
          b.fire(st.power, Math.floor(Math.random() * 2 ** 31));
          st.stage = "done";
        }
      }
    }
    canControl() {
      const b = this.b;
      return !this.finished && b.phase === "aim" && b.alive(b.cur) && this.myTurn && performance.now() < this.deadline;
    }
    bind() {
      const offs = [];
      const on = (el, ev, fn, opt) => {
        el.addEventListener(ev, fn, opt);
        offs.push(() => el.removeEventListener(ev, fn, opt));
      };
      const typing = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName || "");
      on(window, "keydown", (e) => {
        if (typing()) return;
        const k = e.code;
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(k)) e.preventDefault();
        if (k === "ArrowLeft") this.mv = -1;
        else if (k === "ArrowRight") this.mv = 1;
        else if (k === "ArrowUp") this.angle(1);
        else if (k === "ArrowDown") this.angle(-1);
        else if (k === "Space" && !e.repeat) this.charge();
        else if (k === "KeyA") this.r.pan(-40);
        else if (k === "KeyD") this.r.pan(40);
      });
      on(window, "keyup", (e) => {
        if (e.code === "Space") {
          e.preventDefault();
          this.release();
        }
        if (e.code === "ArrowLeft" && this.mv < 0 || e.code === "ArrowRight" && this.mv > 0) this.mv = 0;
      });
      const hold = (id, down, up, repeat) => {
        const el = $(id);
        let iv = null;
        on(el, "pointerdown", (e) => {
          e.preventDefault();
          down();
          if (repeat) iv = setInterval(down, 90);
        });
        const stop = () => {
          clearInterval(iv);
          iv = null;
          up && up();
        };
        on(el, "pointerup", stop);
        on(el, "pointerleave", stop);
        on(el, "pointercancel", stop);
      };
      hold("c-left", () => this.mv = -1, () => this.mv = 0);
      hold("c-right", () => this.mv = 1, () => this.mv = 0);
      hold("c-up", () => this.angle(1), null, true);
      hold("c-down", () => this.angle(-1), null, true);
      hold("c-fire", () => this.charge(), () => this.release());
      const cv = $("cv");
      let drag = null;
      const logical = (e) => {
        const r = cv.getBoundingClientRect();
        return [(e.clientX - r.left) * VW / r.width, (e.clientY - r.top) * VW / r.width];
      };
      on(cv, "pointerdown", (e) => {
        const [x, y] = logical(e);
        if (this.r.miniClick(x, y)) return;
        drag = { x: e.clientX, cam: this.r.camX };
        cv.style.cursor = "grabbing";
      });
      on(window, "pointermove", (e) => {
        if (!drag) return;
        const r = cv.getBoundingClientRect();
        this.r.manual = true;
        this.r.camX = this.r.clampCam(drag.cam - (e.clientX - drag.x) * VW / r.width);
      });
      on(window, "pointerup", () => {
        drag = null;
        cv.style.cursor = "grab";
      });
      on(window, "resize", () => this.r.resize());
      $("c-quit").onclick = () => this.quit();
      $("btn-res-ok").onclick = () => this.exit();
      this.unbind = offs;
    }
    angle(d) {
      if (!this.canControl()) return;
      this.b.setAngle(this.b.cur.ang + d);
      this.r.manual = false;
    }
    charge() {
      if (!this.canControl() || this.charging) return;
      this.charging = true;
      this.pow = 0;
      this.mv = 0;
      this.r.manual = false;
    }
    release() {
      if (!this.charging) return;
      this.charging = false;
      if (!this.canControl()) {
        this.pow = 0;
        return;
      }
      const power = Math.round(this.pow * 10) / 10, jseed = Math.floor(Math.random() * 2 ** 31), c = this.b.cur;
      if (this.online) {
        this.room.ch.send({ t: "fire", turnNo: this.b.turnNo, uid: this.myUid, ang: c.ang, x: c.x, y: c.y, power, jseed });
      } else {
        this.b.fire(power, jseed);
      }
    }
    frame() {
      const b = this.b, now = performance.now();
      if (this.canControl()) {
        if (this.mv) {
          b.moving = this.mv;
          this.acc += 0.8;
          while (this.acc >= 1) {
            this.acc--;
            if (!b.move(this.mv)) break;
          }
          this.r.manual = false;
        } else b.moving = 0;
        if (this.charging) {
          this.pow = Math.min(100, this.pow + 0.9);
          if (this.pow >= 100) this.release();
        }
        if (this.online) this.sendState(now);
      } else if (!this.online && this.ai && b.cur.ai) {
        b.moving = 0;
        this.aiFrame(now);
      } else if (this.online && !this.myTurn) {
        const c = b.cur, t = this.remoteTarget;
        if (t && b.phase === "aim") {
          const dx = t.x - c.x, dy = t.y - c.y;
          c.x += Math.max(-1.2, Math.min(1.2, dx));
          c.y += Math.max(-3, Math.min(3, dy));
          if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) this.remoteTarget = null;
        }
        b.moving = now - this.remoteT < 400 && this.remoteTarget ? this.remoteMv : 0;
      } else {
        b.moving = 0;
        if (this.charging && b.phase !== "aim") this.charging = false;
      }
      b.update();
      this.r.followCamera();
      this.r.draw();
      if (b.phase === "settled" && !this.settleHandled) {
        this.settleHandled = true;
        if (this.pendingTurn) {
          const t = this.pendingTurn;
          this.pendingTurn = null;
          setTimeout(() => this.applyTurn(t), 250);
        } else if (!this.online) setTimeout(() => this.localAdvance(), 600);
        else if (this.isHost) setTimeout(() => this.hostAdvance(), 600);
      }
      if (b.phase === "aim" && !this.finished && now > this.deadline) {
        if (this.charging) {
          this.charging = false;
          this.pow = 0;
        }
        if (!this.online && now > this.deadline + 800) {
          this.deadline = Infinity;
          this.localAdvance();
        } else if (this.online && this.isHost && now > this.deadline + 1500) this.hostAdvance();
      }
      if (b.frame % 6 === 0) this.hud(now);
      $("g-pow").style.width = this.pow + "%";
    }
    sendState(now) {
      const c = this.b.cur;
      const key = c.ang + "," + c.x + "," + c.y + "," + this.b.moving;
      if (key === this.lastState || now - this.lastStateT < 180) return;
      this.lastState = key;
      this.lastStateT = now;
      this.room.ch.send({ t: "state", turnNo: this.b.turnNo, uid: this.myUid, ang: c.ang, x: c.x, y: c.y, fuel: c.fuel, mv: this.b.moving });
    }
    onMsg(msg) {
      const b = this.b;
      if (msg.t === "state") {
        if (msg.uid === this.myUid || msg.turnNo !== b.turnNo || b.phase !== "aim" || b.cur.uid !== msg.uid) return;
        const c = b.cur;
        c.ang = msg.ang;
        c.fuel = msg.fuel;
        this.remoteTarget = { x: msg.x, y: msg.y };
        this.remoteMv = msg.mv || (Math.abs(msg.x - c.x) > 0.5 ? Math.sign(msg.x - c.x) : 0);
        this.remoteT = performance.now();
      } else if (msg.t === "fire") {
        if (msg.turnNo !== b.turnNo || b.phase !== "aim" || b.cur.uid !== msg.uid) return;
        const c = b.cur;
        c.x = msg.x;
        c.y = msg.y;
        c.ang = msg.ang;
        this.remoteTarget = null;
        b.fire(msg.power, msg.jseed);
        this.pow = 0;
      } else if (msg.t === "turn") {
        if (msg.turnNo <= b.turnNo) return;
        if (b.phase === "flying") this.pendingTurn = msg;
        else this.applyTurn(msg);
      } else if (msg.t === "end") {
        this.showResult(msg);
      }
    }
    applyTurn(msg) {
      const b = this.b;
      if (msg.turnNo <= b.turnNo) return;
      b.applySnapshot(msg.snap);
      b.startTurn(msg.ptr, msg.wind);
      b.turnNo = msg.turnNo;
      if (msg.windLeft) this.windLeft = msg.windLeft;
      this.windChanged = !!msg.changed;
      this.afterTurnStart();
    }
    afterTurnStart() {
      this.settleHandled = false;
      this.aiStep = null;
      this.remoteTarget = null;
      this.deadline = performance.now() + TURN_SECONDS * 1e3;
      this.pow = 0;
      this.charging = false;
      this.mv = 0;
      this.r.manual = false;
      this.hudAll();
      this.announceTurn();
    }
    announceTurn() {
      const c = this.b.cur, wc = this.windChanged ? " \xB7 \uBC14\uB78C\uC774 \uBC14\uB00C\uC5C8\uC5B4\uC694!" : "";
      if (this.online && c.uid === this.myUid) this.banner("\uB0B4 \uCC28\uB840!" + wc, wc ? 1800 : 1200);
      else if (!this.online) this.banner(c.name + " \uCC28\uB840" + wc, wc ? 1800 : 1200);
      else if (wc) this.banner("\uBC14\uB78C\uC774 \uBC14\uB00C\uC5C8\uC5B4\uC694!", 1500);
      $("hud-wind").classList.toggle("changed", this.windChanged);
    }
    banner(text, ms = 1200) {
      const el = $("banner");
      el.textContent = text;
      el.classList.remove("hidden");
      clearTimeout(this.bannerT);
      this.bannerT = setTimeout(() => el.classList.add("hidden"), ms);
    }
    // 3~4차례마다 바람 바꾸기
    rollWind() {
      let wind = this.b.wind, windLeft = this.windLeft - 1, changed = false;
      if (windLeft <= 0) {
        let w = wind;
        for (let i = 0; i < 10 && w === wind; i++) w = randomWind();
        wind = w;
        windLeft = windSpan();
        changed = true;
      }
      return { wind, windLeft, changed };
    }
    localAdvance() {
      const b = this.b, w = b.winner();
      if (w !== null) {
        this.finished = true;
        this.showResult({ winner: w, results: b.results(), deltas: null });
        return;
      }
      const wd = this.rollWind();
      this.windLeft = wd.windLeft;
      this.windChanged = wd.changed;
      b.startTurn(b.nextPtr(), wd.wind);
      this.afterTurnStart();
    }
    async hostAdvance() {
      const b = this.b;
      if (this.finished || this.sentTurnFor === b.turnNo) return;
      this.sentTurnFor = b.turnNo;
      const w = b.winner();
      if (w !== null) return this.hostFinish(w);
      const wd = this.rollWind();
      this.room.ch.send({ t: "turn", turnNo: b.turnNo + 1, ptr: b.nextPtr(), wind: wd.wind, windLeft: wd.windLeft, changed: wd.changed, snap: b.snapshot() });
    }
    async hostFinish(w) {
      if (this.finished) return;
      this.finished = true;
      const b = this.b, results = b.results(), mode = b.size === 1 ? "solo" : "team";
      let deltas = null, err = null;
      try {
        deltas = await submitMatch(this.gameKey, mode, b.size, b.mapKey, results);
      } catch (e) {
        err = e.message;
      }
      this.room.ch.send({ t: "end", winner: w, results, deltas, err, mode });
    }
    // 방 인원 변화 (누가 나감)
    onMembers(members) {
      const b = this.b, here = new Set(members.map((m) => m.uid));
      if (this.hostUid && !here.has(this.hostUid) && !this.finished) {
        this.finished = true;
        this.banner("\uBC29\uC7A5\uC774 \uB098\uAC00\uC11C \uACBD\uAE30\uAC00 \uB05D\uB0AC\uC5B4\uC694", 3e3);
        setTimeout(() => {
          this.stop();
          S.game = null;
          if (S.room) leaveRoom();
          else enterLobby();
        }, 3e3);
        return;
      }
      for (const p of b.players) {
        if (!p.absent && !here.has(p.uid)) {
          p.absent = true;
          b.pops.push({ x: p.x, y: p.y - 60, txt: p.name + " \uB098\uAC10", t: 90, team: p.team });
        }
      }
      this.hudAll();
      if (this.isHost && !this.finished && b.phase === "aim" && (b.cur.absent || b.winner() !== null)) this.hostAdvance();
    }
    hudAll() {
      const b = this.b;
      for (const t of [0, 1]) {
        $("hud-" + t).innerHTML = b.players.filter((p) => p.team === t).map((p) => `<div class="hp ${p === b.cur ? "cur" : ""} ${b.alive(p) ? "" : "dead"}" data-i="${p.idx}"><b>${esc(p.name)}</b> ${TYPES[p.type].name} <span class="hpv">${p.absent ? "\uB098\uAC10" : Math.max(0, p.hp)}</span><div class="bar"><i style="width:${Math.max(0, p.hp) / MAX_HP * 100}%"></i></div></div>`).join("");
      }
    }
    hud(now) {
      const b = this.b, c = b.cur;
      document.querySelectorAll(".hp").forEach((el) => {
        const p = b.players[+el.dataset.i];
        if (!p) return;
        el.classList.toggle("cur", p === c && b.phase !== "over");
        el.classList.toggle("dead", !b.alive(p));
        el.querySelector(".hpv").textContent = p.absent ? "\uB098\uAC10" : Math.max(0, p.hp);
        const hr = Math.max(0, p.hp) / MAX_HP, bar = el.querySelector(".bar i");
        bar.style.width = hr * 100 + "%";
        bar.style.background = hr > 0.5 ? "#1D9E75" : hr > 0.25 ? "#EF9F27" : "#E24B4A";
      });
      const mine = this.online && c.uid === this.myUid;
      $("hud-turn").innerHTML = this.finished ? "\uACBD\uAE30 \uC885\uB8CC" : `<span style="color:${c.team ? "#0C447C" : "#993C1D"}">${esc(c.name)}</span> \uCC28\uB840${mine ? " \xB7 \uB0B4 \uCC28\uB840!" : ""}`;
      const left = Math.max(0, Math.ceil((this.deadline - now) / 1e3));
      $("hud-timer").textContent = b.phase === "aim" && isFinite(left) ? `\uB0A8\uC740 \uC2DC\uAC04 ${left}\uCD08` : "";
      $("hud-wind").textContent = "\uBC14\uB78C " + (b.wind === 0 ? "\uC5C6\uC74C" : (b.wind > 0 ? "\u2192 " : "\u2190 ") + Math.abs(b.wind)) + (this.windLeft <= 1 ? " (\uB2E4\uC74C \uCC28\uB840\uC5D0 \uBC14\uB01C)" : ` (${this.windLeft - 1}\uCC28\uB840 \uB4A4 \uBC14\uB01C)`);
      $("g-fuel").style.width = c.fuel / FUEL * 100 + "%";
      const lm = $("g-last");
      lm.classList.toggle("hidden", c.lp == null);
      if (c.lp != null) lm.style.left = c.lp + "%";
      const ctrl = this.canControl();
      ["c-left", "c-right", "c-up", "c-down", "c-fire"].forEach((id) => $(id).disabled = !ctrl);
    }
    showResult(msg) {
      this.finished = true;
      this.b.phase = "over";
      const res = msg.results, deltas = msg.deltas || [];
      const dOf = (uid) => {
        const d = deltas.find((x) => x.uid === uid);
        return d ? d.delta : null;
      };
      const w = msg.winner;
      $("res-title").textContent = w === "draw" ? "\uBB34\uC2B9\uBD80!" : this.b.size === 1 ? res.find((r) => r.team === w)?.name + " \uC2B9\uB9AC!" : TEAM_NAMES[w] + " \uC2B9\uB9AC!";
      const mvp = [...res].sort((a, b) => b.damage + b.kills * 30 - (a.damage + a.kills * 30))[0];
      const rows = res.map((r) => {
        const d = dOf(r.uid);
        const dTxt = !this.online ? "-" : d == null ? "" : `<span class="${d >= 0 ? "plus" : "minus"}">${d >= 0 ? "+" : ""}${d}</span>`;
        const preview = this.online && this.b.size > 1 && d == null ? ` <span class="muted small">(\uC608\uC0C1 ${teamDelta(r) >= 0 ? "+" : ""}${teamDelta(r)})</span>` : "";
        return `<tr${r.uid === this.myUid ? ' class="mine"' : ""}><td style="color:${r.team ? "#0C447C" : "#993C1D"}">${esc(r.name)}${r === mvp && r.damage > 0 ? " \u2B50MVP" : ""}</td><td>${TYPES[r.type].name}</td><td class="${r.win ? "win" : "lose"}">${r.absent ? "\uB098\uAC10" : r.win ? "\uC2B9\uB9AC" : "\uD328\uBC30"}</td><td>${r.damage}</td><td>${r.kills}</td><td>${r.friendly}</td><td>${dTxt}${preview}</td></tr>`;
      }).join("");
      $("res-table").innerHTML = `<table><thead><tr><th>\uC774\uB984</th><th>\uCE90\uB9AD\uD130</th><th>\uACB0\uACFC</th><th>\uC900 \uD53C\uD574</th><th>\uACA9\uD30C</th><th>\uC544\uAD70 \uD53C\uD574</th><th>${this.b.size === 1 ? "\uB7AD\uD0B9 \uC810\uC218" : "\uD300\uC804 \uD3EC\uC778\uD2B8"}</th></tr></thead><tbody>${rows}</tbody></table>`;
      $("res-note").textContent = !this.online ? "\uC5F0\uC2B5 \uBAA8\uB4DC\uB294 \uB7AD\uD0B9\uC5D0 \uBC18\uC601\uB418\uC9C0 \uC54A\uC544\uC694." : msg.err ? "\uC810\uC218 \uC800\uC7A5\uC5D0 \uC2E4\uD328\uD588\uC5B4\uC694: " + msg.err : "\uB7AD\uD0B9\uC5D0 \uBC18\uC601\uB410\uC5B4\uC694.";
      $("dlg-result").classList.remove("hidden");
    }
    quit() {
      if (!this.finished && this.online && !confirm("\uACBD\uAE30 \uC911\uC5D0 \uB098\uAC00\uBA74 \uD328\uBC30\uB85C \uAE30\uB85D\uB3FC\uC694. \uB098\uAC08\uAE4C\uC694?")) return;
      if (!this.finished && !this.online && !confirm("\uC5F0\uC2B5\uC744 \uADF8\uB9CC\uD560\uAE4C\uC694?")) return;
      this.exit(true);
    }
    async exit(leaveRoomToo = false) {
      $("dlg-result").classList.add("hidden");
      this.stop();
      S.game = null;
      if (!this.online) {
        openPractice();
        return;
      }
      const room = this.room;
      if (leaveRoomToo || !S.room || S.room !== room) {
        if (S.room === room) leaveRoom();
        else enterLobby();
        return;
      }
      room.started = false;
      room.my.ready = false;
      room.ch.update({ ready: false });
      if (room.isHost) publishRoom();
      try {
        await refreshProfile();
        renderMe();
      } catch (e) {
      }
      show("room");
      renderRoom();
    }
  };
  window.__pg = S;
  boot();
})();
