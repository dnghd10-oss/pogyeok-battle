// =====================================================================
// 무기 능력치 + 몸통 판정(머리/몸/다리)
// =====================================================================

// spread: 탄 퍼짐(라디안). 서 있을 때/움직일 때/공중/앉으면 곱하기
export const WEAPONS = {
  rifle: {
    key: 'rifle', name: '기관총', slot: 1, auto: true, interval: 0.1, mag: 30, reserve: 120, reload: 2.3,
    dmg: { head: 100, body: 30, leg: 22 }, range: 140, falloff: 0.004,
    spread: 0.006, bloom: 0.0045, bloomMax: 0.05, moveSpread: 0.035, airSpread: 0.12, crouchMul: 0.6, walkMul: 0.75,
    kick: 0.011, kickSide: 0.004, speed: 1.0, sound: 'rifle',
  },
  // 샷건: 한 번에 산탄 8발. 한 발 한 발은 약하고, 가까울수록 세요
  shotgun: {
    key: 'shotgun', name: '샷건', slot: 1, auto: false, interval: 0.42, mag: 8, reserve: 32, reload: 2.6, pellets: 8, cone: 0.065,
    dmg: { head: 14, body: 7, leg: 5 }, range: 60, falloffStart: 6, falloff: 0.06, minMul: 0.25,
    spread: 0.008, bloom: 0.01, bloomMax: 0.03, moveSpread: 0.02, airSpread: 0.05, crouchMul: 0.85, walkMul: 0.9,
    kick: 0.045, kickSide: 0.01, speed: 1.0, sound: 'shotgun',
  },
  // 석궁: 화살 한 발이 꽤 세요 (머리 한 발)
  crossbow: {
    key: 'crossbow', name: '석궁', slot: 1, auto: false, interval: 0.65, mag: 5, reserve: 25, reload: 2.4,
    dmg: { head: 124, body: 62, leg: 45 }, range: 160, falloff: 0,
    spread: 0.004, bloom: 0.006, bloomMax: 0.02, moveSpread: 0.04, airSpread: 0.12, crouchMul: 0.6, walkMul: 0.7,
    kick: 0.02, kickSide: 0.004, speed: 0.97, sound: 'crossbow',
  },
  // 소총(지정사수 소총): 저격총보다 빠르고 조금 약해요. 오른쪽 클릭으로 1단계 조준
  marksman: {
    key: 'marksman', name: '소총', slot: 1, auto: false, interval: 0.9, mag: 10, reserve: 40, reload: 2.6,
    dmg: { head: 160, body: 80, leg: 60 }, range: 220, falloff: 0,
    spread: 0.012, scopedSpread: 0.0015, bloom: 0.01, bloomMax: 0.03, moveSpread: 0.05, airSpread: 0.15, crouchMul: 0.65, walkMul: 0.7,
    kick: 0.035, kickSide: 0.005, speed: 0.95, scopeSpeed: 0.7, zoom: [45], sound: 'marksman',
  },
  sniper: {
    key: 'sniper', name: '저격총', slot: 1, auto: false, interval: 1.35, mag: 5, reserve: 20, reload: 3.0,
    dmg: { head: 200, body: 110, leg: 75 }, range: 300, falloff: 0,
    spread: 0.11, scopedSpread: 0.0008, bloom: 0, bloomMax: 0, moveSpread: 0.07, airSpread: 0.25, crouchMul: 0.7, walkMul: 0.6,
    kick: 0.05, kickSide: 0.006, speed: 0.92, scopeSpeed: 0.55, zoom: [30, 12], sound: 'sniper',
  },
  pistol: {
    key: 'pistol', name: '권총', slot: 2, auto: false, interval: 0.16, mag: 12, reserve: 48, reload: 1.6,
    dmg: { head: 64, body: 24, leg: 18 }, range: 90, falloff: 0.005,
    spread: 0.008, bloom: 0.012, bloomMax: 0.05, moveSpread: 0.025, airSpread: 0.1, crouchMul: 0.7, walkMul: 0.8,
    kick: 0.018, kickSide: 0.004, speed: 1.05, sound: 'pistol',
  },
  knife: {
    key: 'knife', name: '칼', slot: 3, auto: true, interval: 0.45, heavyInterval: 1.0, mag: 0, reserve: 0, reload: 0,
    dmg: { head: 40, body: 40, leg: 40 }, heavy: 70, range: 2.1, speed: 1.12, melee: true, sound: 'knife',
  },
  nade: {
    key: 'nade', name: '수류탄', slot: 4, auto: false, interval: 0.9, mag: 1, reserve: 0, speed: 1.05, throwable: true,
    dmg: 110, radius: 6.5, fuse: 2.4, sound: 'nade',
  },
};
export const PRIMARIES = ['rifle', 'shotgun', 'crossbow', 'marksman', 'sniper'];
// 연사 속도: 기관총 > 샷건 > 석궁 > 소총 > 저격총  /  한 발 피해(몸): 30 < 56(8발 합) < 62 < 80 < 110
export const W_CODE = { rifle: 1, sniper: 2, pistol: 3, knife: 4, nade: 5, shotgun: 6, crossbow: 7, marksman: 8 };
export const W_FROM = ['', 'rifle', 'sniper', 'pistol', 'knife', 'nade', 'shotgun', 'crossbow', 'marksman'];

// 몸통 판정 상자들 (발 기준 높이). 앉으면 낮아져요
export function hitboxes(x, y, z, crouch) {
  if (crouch) return [
    { part: 'head', min: [x - 0.15, y + 0.9, z - 0.15], max: [x + 0.15, y + 1.22, z + 0.15] },
    { part: 'body', min: [x - 0.27, y + 0.45, z - 0.27], max: [x + 0.27, y + 0.9, z + 0.27] },
    { part: 'leg', min: [x - 0.24, y, z - 0.24], max: [x + 0.24, y + 0.45, z + 0.24] },
  ];
  return [
    { part: 'head', min: [x - 0.15, y + 1.46, z - 0.15], max: [x + 0.15, y + 1.8, z + 0.15] },
    { part: 'body', min: [x - 0.27, y + 0.85, z - 0.27], max: [x + 0.27, y + 1.46, z + 0.27] },
    { part: 'leg', min: [x - 0.22, y, z - 0.22], max: [x + 0.22, y + 0.85, z + 0.22] },
  ];
}

export function rayBox(o, d, b, maxT) {
  let t0 = 0, t1 = maxT;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (o[i] < b.min[i] || o[i] > b.max[i]) return -1; continue; }
    const inv = 1 / d[i];
    let ta = (b.min[i] - o[i]) * inv, tb = (b.max[i] - o[i]) * inv;
    if (ta > tb) { const t = ta; ta = tb; tb = t; }
    if (ta > t0) t0 = ta;
    if (tb < t1) t1 = tb;
    if (t0 > t1) return -1;
  }
  return t0;
}

// 광선이 사람 한 명의 어느 부위에 맞는지 (머리 우선)
export function rayPlayer(o, d, p, maxT) {
  // 큰 상자로 먼저 빠르게 거르기
  const top = p.crouch ? 1.22 : 1.8;
  if (rayBox(o, d, { min: [p.x - 0.3, p.y, p.z - 0.3], max: [p.x + 0.3, p.y + top, p.z + 0.3] }, maxT) < 0) return null;
  let best = null;
  for (const hb of hitboxes(p.x, p.y, p.z, p.crouch)) {
    const t = rayBox(o, d, hb, maxT);
    if (t >= 0 && (!best || t < best.t - 0.02 || (Math.abs(t - best.t) <= 0.02 && hb.part === 'head'))) best = { t, part: hb.part };
  }
  return best;
}

export function damageFor(wkey, part, dist) {
  const w = WEAPONS[wkey];
  if (!w || !w.dmg) return 0;
  let d = w.dmg[part] || w.dmg.body;
  const fs = w.falloffStart ?? 20;
  if (w.falloff && dist > fs) d *= Math.max(w.minMul ?? 0.6, 1 - (dist - fs) * w.falloff);
  return Math.round(d);
}

// 방향에 퍼짐 더하기
export function spreadDir(yaw, pitch, amount, rnd = Math.random) {
  const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * amount;
  const p = pitch + Math.sin(a) * r, y = yaw + Math.cos(a) * r / Math.max(0.3, Math.cos(pitch));
  return dirOf(y, p);
}
export function dirOf(yaw, pitch) {
  const c = Math.cos(pitch);
  return [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c];
}
