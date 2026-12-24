// =====================================================================
// 맵(상자들로 만든 지형) + 충돌 + 광선 판정 + 봇 길찾기 격자
// 좌표: x(동서), y(위), z(남북), 단위 m
// =====================================================================

// B(가운데x, 가운데z, 폭(x), 깊이(z), 높이, 종류, 바닥높이)
function B(cx, cz, w, d, h, kind = 'crate', y0 = 0) {
  return { min: [cx - w / 2, y0, cz - d / 2], max: [cx + w / 2, y0 + h, cz + d / 2], kind };
}

// 왼쪽(블루) 절반을 만들면 오른쪽(레드)에 똑같이 거울로 복사
function mirrorX(list) {
  const out = [];
  for (const b of list) {
    out.push(b);
    out.push({ min: [-b.max[0], b.min[1], b.min[2]], max: [-b.min[0], b.max[1], b.max[2]], kind: b.kind, side: 1 });
  }
  return out;
}

// 계단: (x,z)에서 (dx,dz)씩 옮기며 n칸, 한 칸 높이 rise (점프 한 번 높이 ≈ 1m)
function steps(x, z, dx, dz, n, rise, w, d, kind = 'crate') {
  const out = [];
  for (let i = 0; i < n; i++) out.push(B(x + dx * i, z + dz * i, w, d, rise * (i + 1), kind));
  return out;
}

function outer(hx, hz, h) {
  return [
    B(0, -hz - 0.5, hx * 2 + 2, 1, h, 'outer'), B(0, hz + 0.5, hx * 2 + 2, 1, h, 'outer'),
    B(-hx - 0.5, 0, 1, hz * 2, h, 'outer'), B(hx + 0.5, 0, 1, hz * 2, h, 'outer'),
  ];
}

function spawnsFor(x0, x1, zs) {
  const s = [];
  for (const z of zs) for (const x of [x0, x1]) s.push([x, z]);
  return s;
}

// ------------------------------------------------------------ 맵 1: 보급 창고
function warehouse() {
  const half = [
    // 부활 지점 앞 엄폐물
    B(-25, 0, 1.2, 4, 1.3, 'concrete'), B(-24, 7, 1.2, 1.2, 1.2), B(-24, -7, 1.2, 1.2, 1.2),
    B(-21, 12, 1.2, 1.2, 1.2), B(-21, -12, 1.2, 1.2, 1.2),
    // 가운데 마당
    B(-16, 0, 1.2, 1.2, 3.2, 'concrete'), B(-14, 3.5, 1.2, 1.2, 1.2), B(-14, 3.5, 1.2, 1.2, 1.2, 'crate', 1.2),
    B(-14, -3.5, 1.2, 1.2, 1.2), B(-19.5, 4, 2.4, 0.6, 1.1, 'concrete'), B(-19.5, -4, 2.4, 0.6, 1.1, 'concrete'),
    // 북쪽 길
    B(-18, 15, 1.2, 1.2, 1.2), B(-18, 15, 1.2, 1.2, 1.2, 'crate', 1.2), B(-16.8, 15, 1.2, 1.2, 1.2),
    B(-12, 11, 4, 0.6, 1.1, 'concrete'), B(-6, 17, 6, 2.5, 2.6, 'container'), B(-3, 11.5, 1.2, 1.2, 1.2),
    B(-9.5, 16, 1.0, 1.4, 0.9), B(-8.5, 16, 1.0, 1.4, 1.8),
    // 남쪽 컨테이너 길 (계단 상자로 컨테이너 위에 올라갈 수 있어요)
    B(-14, -13, 6, 2.5, 2.6, 'container'), B(-19, -13, 1.0, 1.6, 0.9), B(-18, -13, 1.0, 1.6, 1.8),
    B(-6, -16, 2.5, 6, 2.6, 'container'), B(-10, -9.8, 3, 0.6, 1.1, 'concrete'), B(-3.5, -10.5, 1.2, 1.2, 1.2),
    // 가운데 창고 건물 (문 3개짜리 벽)
    B(-8, -3.9, 0.5, 4.2, 4.2, 'wall'), B(-8, 3.9, 0.5, 4.2, 4.2, 'wall'), B(-8, 0, 0.5, 3.6, 1.4, 'wall', 2.8),
    B(-6.75, 6, 2.5, 0.5, 4.2, 'wall'), B(-4.5, 6, 2, 0.5, 1.4, 'wall', 2.8),
    B(-6.75, -6, 2.5, 0.5, 4.2, 'wall'), B(-4.5, -6, 2, 0.5, 1.4, 'wall', 2.8),
    B(-4.2, 0.8, 1.4, 1.4, 1.4), B(-2.4, -3.6, 1.2, 1.2, 1.2), B(-5.6, -3.4, 1.0, 1.0, 1.0),
    // 창고 지붕으로 올라가는 계단
    ...steps(-6.75, 10.4, 0, -1.2, 4, 0.9, 1.5, 1.2),
  ];
  const single = [
    B(0, 6, 7, 0.5, 4.2, 'wall'), B(0, -6, 7, 0.5, 4.2, 'wall'),
    B(0, 0, 16.5, 12.5, 0.3, 'roof', 4.2),
    B(0, 0, 1, 1, 4.2, 'concrete'), B(0, 3.2, 1.2, 1.2, 1.2), B(0, 13.5, 1.4, 1.4, 1.4),
    B(0, -14.5, 4, 2.5, 2.6, 'container'),
  ];
  return {
    key: 'warehouse', name: '보급 창고', hx: 32, hz: 21, sky: 0x9fc6e8, fog: 0xb8d0e0, ground: 'asphalt',
    boxes: [...outer(32, 21, 7), ...mirrorX(half), ...single],
    spawns: [spawnsFor(-29.5, -27, [-9, -5, -1.5, 1.5, 5, 9]), null],
  };
}

// ------------------------------------------------------------ 맵 2: 골목 시장
function alley() {
  const half = [
    B(-14, 14, 8, 10, 7, 'building'), B(-14, -14, 8, 10, 6, 'building'),
    B(-6.5, 15, 1.2, 1.2, 1.2), B(-6.5, 16.2, 1.2, 1.2, 1.2), B(-5.3, 15, 1.2, 1.2, 1.2, 'crate', 0),
    B(-6.5, -15, 1.2, 1.2, 1.2), B(-7.2, -18, 2.5, 1.2, 1.1, 'stall'),
    B(-5, 4.5, 2.6, 1.4, 1.1, 'stall'), B(-5, -4.5, 2.6, 1.4, 1.1, 'stall'),
    B(-9.5, 7.8, 4, 2, 1.4, 'car'), B(-9.5, -7.8, 4, 2, 1.4, 'car'),
    B(-20, 2.5, 2, 4, 1.4, 'car'), B(-22, -6, 0.6, 4, 1.1, 'concrete'), B(-22, 9, 0.6, 3, 1.1, 'concrete'),
    B(-17, -2.5, 1.2, 1.2, 1.2), B(-17, -2.5, 1.2, 1.2, 1.2, 'crate', 1.2), B(-12.5, 0, 1.2, 1.2, 2.2, 'concrete'),
    B(-24, 15, 1.2, 1.2, 1.2),
    // 올라갈 수 있는 창고 지붕
    B(-20, -15, 4, 3, 2.6, 'building'), ...steps(-23.6, -15, 1.0, 0, 2, 0.85, 1.0, 1.6), B(-20.5, 20, 3, 1.2, 1.1, 'stall'), B(-20.5, -20, 3, 1.2, 1.1, 'stall'),
  ];
  const single = [
    B(0, 18, 6, 12, 8, 'building'), B(0, -18, 6, 12, 8, 'building'),
    B(0, 0, 3, 3, 0.9, 'concrete'), B(0, 0, 0.8, 0.8, 2.4, 'concrete', 0.9),
    B(0, 9, 1.2, 1.2, 1.2), B(0, -9, 1.2, 1.2, 1.2),
  ];
  return {
    key: 'alley', name: '골목 시장', hx: 28, hz: 24, sky: 0xf2c99a, fog: 0xe9d2b6, ground: 'brick',
    boxes: [...outer(28, 24, 8), ...mirrorX(half), ...single],
    spawns: [spawnsFor(-26.5, -24.2, [-10, -4, -1, 2, 5, 11]), null],
  };
}

// ------------------------------------------------------------ 맵 3: 건설 현장 (2층 비계)
function site() {
  const half = [
    B(-10, 0, 8, 8, 0.3, 'scaffold', 2.4),
    B(-13.8, -3.8, 0.4, 0.4, 2.4, 'metal'), B(-13.8, 3.8, 0.4, 0.4, 2.4, 'metal'), B(-6.2, -3.8, 0.4, 0.4, 2.4, 'metal'), B(-6.2, 3.8, 0.4, 0.4, 2.4, 'metal'),
    ...steps(-17, 0, 1.2, 0, 3, 0.85, 1.2, 2),
    B(-6.6, 0, 1.2, 1.6, 0.9, 'crate', 2.7), B(-4.2, 0, 2.4, 1.6, 3.8, 'metal'),
    B(-10, 1.6, 1.2, 1.2, 1.2), B(-9, -2, 1.2, 1.2, 1.2),
    B(-20, 9, 4, 1.2, 1.2, 'pipe'), B(-21, -9, 1.2, 4, 1.2, 'pipe'),
    B(-14, 10, 3, 3, 0.8, 'sand'), B(-14, 10, 1.6, 1.6, 0.8, 'sand', 0.8),
    B(-7, 16, 6, 2.5, 2.6, 'container'), ...steps(-11.4, 16, 1.0, 0, 2, 0.85, 1.0, 1.6), B(-5.5, 16, 3, 2.5, 2.6, 'container', 2.6),
    B(-8, -12, 5, 0.6, 1.1, 'concrete'), B(-15, -14, 1.2, 1.2, 1.2), B(-15, -14, 1.2, 1.2, 1.2, 'crate', 1.2),
    B(-3, -15, 0.6, 6, 2.4, 'wall'), B(-24, 0, 1.2, 4, 1.3, 'concrete'),
  ];
  const single = [
    B(0, 0, 6, 6, 0.3, 'scaffold', 4.4),
    B(-2.8, -2.8, 0.4, 0.4, 4.4, 'metal'), B(-2.8, 2.8, 0.4, 0.4, 4.4, 'metal'), B(2.8, -2.8, 0.4, 0.4, 4.4, 'metal'), B(2.8, 2.8, 0.4, 0.4, 4.4, 'metal'),
    B(0, 13, 1.4, 1.4, 1.4), B(0, -18, 4, 2.5, 2.6, 'container'),
  ];
  return {
    key: 'site', name: '건설 현장', hx: 30, hz: 22, sky: 0xa8c8e8, fog: 0xc4d4e0, ground: 'dirt',
    boxes: [...outer(30, 22, 7), ...mirrorX(half), ...single],
    spawns: [spawnsFor(-28, -25.8, [-9, -5, -1.5, 1.5, 5, 9]), null],
  };
}

// ------------------------------------------------------------ 맵 4: 항구 부두 (쌓인 컨테이너 위 저격 자리)
function harbor() {
  const half = [
    B(-20, -12, 2.5, 6, 2.6, 'container'), B(-20, 12, 2.5, 6, 2.6, 'container'),
    B(-13, -6, 6, 2.5, 2.6, 'container'), B(-11.5, -6, 3, 2.5, 2.6, 'container', 2.6),
    ...steps(-17.6, -6, 1.0, 0, 2, 0.85, 1.0, 2.0),
    B(-14.5, -6, 1.0, 1.6, 0.9, 'crate', 2.6), B(-13.5, -6, 1.0, 1.6, 1.8, 'crate', 2.6),
    B(-13, 7, 6, 2.5, 2.6, 'container'), B(-14.2, 8.75, 1.2, 1.0, 0.9), B(-13, 8.75, 1.2, 1.0, 1.8),
    B(-6, -14, 1, 1, 7, 'metal'), B(-6, 14, 1, 1, 7, 'metal'),
    B(-8, 3, 1.2, 1.2, 1.8), B(-6.8, 3, 1.0, 1.2, 0.9),
    B(-12, 0.5, 4, 0.6, 1.1, 'concrete'), B(-4, -9, 0.6, 4, 1.1, 'concrete'), B(-25, 0, 1.2, 4, 1.3, 'concrete'),
    B(-24, -15, 1.2, 1.2, 1.2), B(-24, 15, 1.2, 1.2, 1.2),
  ];
  const single = [
    B(0, 0, 6, 2.5, 2.6, 'container'),
    B(-1.5, 2.95, 1.4, 1.2, 0.9), B(-1.5, 1.75, 1.4, 1.2, 1.8), B(1.5, -2.95, 1.4, 1.2, 0.9), B(1.5, -1.75, 1.4, 1.2, 1.8),
    B(0, 14, 13, 1, 1, 'metal', 7), B(0, -14, 13, 1, 1, 'metal', 7),
    B(0, 9, 1.2, 1.2, 1.2), B(0, -9, 1.2, 1.2, 1.2),
  ];
  return {
    key: 'harbor', name: '항구 부두', hx: 30, hz: 20, sky: 0x9cc4e4, fog: 0xb4cfe2, ground: 'concrete2',
    boxes: [...outer(30, 20, 7), ...mirrorX(half), ...single],
    spawns: [spawnsFor(-28, -26, [-8, -4.5, -1.5, 1.5, 4.5, 8]), null],
  };
}

// ------------------------------------------------------------ 맵 5: 사막 유적 (계단 피라미드)
function ruins() {
  const half = [
    B(-10, 9, 6, 0.8, 2.6, 'stone'), B(-10, -9, 6, 0.8, 2.6, 'stone'),
    B(-11, 9.9, 1.2, 1.0, 0.9, 'stone'), B(-12.2, 9.9, 1.2, 1.0, 1.8, 'stone'),
    B(-11, -9.9, 1.2, 1.0, 0.9, 'stone'), B(-12.2, -9.9, 1.2, 1.0, 1.8, 'stone'),
    B(-16, 4, 1, 1, 3.2, 'stone'), B(-16, -4, 1, 1, 3.2, 'stone'), B(-19, -12, 1, 1, 1.6, 'stone'), B(-8, 0, 1, 1, 1.2, 'stone'),
    B(-18, 14, 5, 4, 1.8, 'stone'), B(-18, 11.5, 2, 1, 0.9, 'stone'),
    B(-18, -14, 5, 4, 1.8, 'stone'), B(-18, -11.5, 2, 1, 0.9, 'stone'),
    B(-6, 15, 4, 3, 0.6, 'sand'), B(-6, -15, 4, 3, 0.6, 'sand'),
    B(-23, 0, 1.2, 4, 1.3, 'stone'), B(-13, 0, 1.2, 1.2, 1.2),
  ];
  const single = [
    B(0, 0, 12, 12, 0.9, 'stone'), B(0, 0, 9, 9, 0.9, 'stone', 0.9), B(0, 0, 6, 6, 0.9, 'stone', 1.8), B(0, 0, 3, 3, 0.9, 'stone', 2.7),
    B(0, 0, 0.8, 0.8, 1.2, 'stone', 3.6),
    B(0, 17, 1.2, 1.2, 1.2), B(0, -17, 1.2, 1.2, 1.2),
  ];
  return {
    key: 'ruins', name: '사막 유적', hx: 28, hz: 22, sky: 0xf3d7a2, fog: 0xecd5a8, ground: 'sand',
    boxes: [...outer(28, 22, 6), ...mirrorX(half), ...single],
    spawns: [spawnsFor(-26, -24.2, [-8, -4, -1.5, 1.5, 4, 8]), null],
  };
}

export const MAP_DEFS = { warehouse, alley, site, harbor, ruins };
export const MAP_NAMES = { warehouse: '보급 창고', alley: '골목 시장', site: '건설 현장', harbor: '항구 부두', ruins: '사막 유적' };

// ------------------------------------------------------------ World
export const PLAYER_R = 0.32;
export const STAND_H = 1.8, CROUCH_H = 1.25;

export class World {
  constructor(key) {
    const def = (MAP_DEFS[key] || warehouse)();
    Object.assign(this, def);
    this.key = def.key;
    const s0 = def.spawns[0];
    this.spawns = [s0, s0.map(([x, z]) => [-x, z])];
    this.solid = this.boxes; // 모두 단단한 상자
    this.buildGrid();
  }

  // 상자 하나와 겹치는지
  static overlap(b, mn, mx) {
    return mn[0] < b.max[0] && mx[0] > b.min[0] && mn[1] < b.max[1] && mx[1] > b.min[1] && mn[2] < b.max[2] && mx[2] > b.min[2];
  }

  // 플레이어 상자(발 위치 p, 높이 h)가 어떤 상자와 겹치는지
  blocked(x, y, z, h, r = PLAYER_R) {
    const mn = [x - r, y + 0.001, z - r], mx = [x + r, y + h, z + r];
    if (x - r < -this.hx || x + r > this.hx || z - r < -this.hz || z + r > this.hz) return true;
    for (const b of this.solid) if (World.overlap(b, mn, mx)) return b;
    return null;
  }

  // 광선(o에서 방향 d로) - 가장 가까운 상자까지 거리
  raycast(o, d, maxT = 200) {
    let best = maxT, nrm = null;
    for (const b of this.solid) {
      let t0 = 0, t1 = best, axis = -1, sign = 0;
      let ok = true;
      for (let i = 0; i < 3; i++) {
        if (Math.abs(d[i]) < 1e-9) {
          if (o[i] < b.min[i] || o[i] > b.max[i]) { ok = false; break; }
        } else {
          const inv = 1 / d[i];
          let ta = (b.min[i] - o[i]) * inv, tb = (b.max[i] - o[i]) * inv;
          let s = -1;
          if (ta > tb) { const tmp = ta; ta = tb; tb = tmp; s = 1; }
          if (ta > t0) { t0 = ta; axis = i; sign = s; }
          if (tb < t1) t1 = tb;
          if (t0 > t1) { ok = false; break; }
        }
      }
      if (ok && t0 < best && t0 >= 0 && axis >= 0) {
        best = t0; nrm = [0, 0, 0]; nrm[axis] = sign;
      }
    }
    // 바닥 (y=0)
    if (d[1] < -1e-9) {
      const t = -o[1] / d[1];
      if (t >= 0 && t < best) { best = t; nrm = [0, 1, 0]; }
    }
    return { t: best, n: nrm };
  }

  // 두 점 사이가 보이는지
  visible(a, b) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const len = Math.hypot(d[0], d[1], d[2]);
    if (len < 1e-6) return true;
    d[0] /= len; d[1] /= len; d[2] /= len;
    return this.raycast(a, d, len).t >= len - 0.05;
  }

  // 아래로 떨어뜨렸을 때 닿는 높이
  groundAt(x, y, z) {
    let best = 0;
    for (const b of this.solid) {
      if (x >= b.min[0] && x <= b.max[0] && z >= b.min[2] && z <= b.max[2] && b.max[1] <= y + 0.01 && b.max[1] > best) best = b.max[1];
    }
    return best;
  }

  // ---------------------------------------------------------- 봇 길찾기 격자 (1m 칸, 땅바닥만)
  buildGrid() {
    const C = 1;
    this.gw = Math.floor(this.hx * 2 / C); this.gh = Math.floor(this.hz * 2 / C);
    this.grid = new Uint8Array(this.gw * this.gh);
    for (let j = 0; j < this.gh; j++) for (let i = 0; i < this.gw; i++) {
      const x = -this.hx + (i + 0.5) * C, z = -this.hz + (j + 0.5) * C;
      const free = !this.blocked(x, 0.05, z, 1.6, 0.45);
      this.grid[j * this.gw + i] = free ? 1 : 0;
    }
  }
  cellOf(x, z) {
    const i = Math.max(0, Math.min(this.gw - 1, Math.floor(x + this.hx)));
    const j = Math.max(0, Math.min(this.gh - 1, Math.floor(z + this.hz)));
    return [i, j];
  }
  cellCenter(i, j) { return [-this.hx + i + 0.5, -this.hz + j + 0.5]; }
  walk(i, j) { return i >= 0 && j >= 0 && i < this.gw && j < this.gh && this.grid[j * this.gw + i] === 1; }

  nearestWalkable(i, j) {
    if (this.walk(i, j)) return [i, j];
    for (let r = 1; r < 6; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (this.walk(i + di, j + dj)) return [i + di, j + dj];
    }
    return [i, j];
  }

  // A* (8방향). 결과는 [x,z] 점 목록
  path(fx, fz, tx, tz) {
    let [si, sj] = this.nearestWalkable(...this.cellOf(fx, fz));
    let [ti, tj] = this.nearestWalkable(...this.cellOf(tx, tz));
    const W = this.gw, N = W * this.gh;
    const g = new Float32Array(N).fill(1e9), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const open = [];  // 단순 이진 힙
    const push = (k, f) => { open.push([f, k]); let c = open.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (open[p][0] <= open[c][0]) break; [open[p], open[c]] = [open[c], open[p]]; c = p; } };
    const pop = () => { const top = open[0]; const last = open.pop(); if (open.length) { open[0] = last; let c = 0; for (;;) { const l = c * 2 + 1, r = l + 1; let m = c; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === c) break; [open[m], open[c]] = [open[c], open[m]]; c = m; } } return top; };
    const h = (i, j) => { const dx = Math.abs(i - ti), dy = Math.abs(j - tj); return dx + dy + (1.414 - 2) * Math.min(dx, dy); };
    const s = sj * W + si, t = tj * W + ti;
    g[s] = 0; push(s, h(si, sj));
    let iter = 0;
    while (open.length && iter++ < 6000) {
      const [, k] = pop();
      if (closed[k]) continue;
      if (k === t) break;
      closed[k] = 1;
      const ci = k % W, cj = (k / W) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (!this.walk(ni, nj)) continue;
        if (di && dj && (!this.walk(ci + di, cj) || !this.walk(ci, cj + dj))) continue;
        const nk = nj * W + ni;
        const ng = g[k] + (di && dj ? 1.414 : 1);
        if (ng < g[nk]) { g[nk] = ng; came[nk] = k; push(nk, ng + h(ni, nj)); }
      }
    }
    if (came[t] < 0 && s !== t) return null;
    const pts = [];
    for (let k = t; k !== s && k >= 0; k = came[k]) pts.push(this.cellCenter(k % W, (k / W) | 0));
    pts.reverse();
    // 줄이기: 직선으로 보이는 점은 건너뛰기
    const out = []; let cur = [fx, fz];
    for (let i = 0; i < pts.length; i++) {
      const nxt = pts[i + 1];
      if (nxt && this.lineWalk(cur, nxt)) continue;
      out.push(pts[i]); cur = pts[i];
    }
    return out;
  }

  lineWalk(a, b) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.ceil(d / 0.4);
    for (let k = 1; k <= n; k++) {
      const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n;
      const [i, j] = this.cellOf(x, z);
      if (!this.walk(i, j)) return false;
    }
    return true;
  }

  randomWalkable(rng, xmin, xmax) {
    for (let k = 0; k < 200; k++) {
      const x = xmin + rng() * (xmax - xmin), z = -this.hz + 1 + rng() * (this.hz * 2 - 2);
      const [i, j] = this.cellOf(x, z);
      if (this.walk(i, j)) return this.cellCenter(i, j);
    }
    return [0, 0];
  }
}
