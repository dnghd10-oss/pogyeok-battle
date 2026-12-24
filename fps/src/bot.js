// =====================================================================
// 컴퓨터 병사(봇) - 방장 컴퓨터에서만 움직여요
// =====================================================================
import { WEAPONS, rayPlayer, spreadDir } from './weapons.js';
import { fwdOf } from './physics.js';

export const BOT_LEVELS = {
  easy:   { name: '쉬움',   react: 0.8,  turn: 2.4, err: 0.065, head: 0.04, view: 34, fov: 1.7, burst: [2, 4], pause: 0.55, sniper: 0 },
  normal: { name: '보통',   react: 0.45, turn: 4.2, err: 0.032, head: 0.14, view: 50, fov: 2.0, burst: [3, 6], pause: 0.35, sniper: 0.15 },
  hard:   { name: '어려움', react: 0.25, turn: 7.5, err: 0.014, head: 0.3,  view: 75, fov: 2.3, burst: [4, 9], pause: 0.2, sniper: 0.25 },
};
export const BOT_NAMES = ['다람쥐', '너구리', '고라니', '수달', '오소리', '두더지', '족제비', '청설모', '판다', '펭귄'];

const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

export function newBrain(rng) {
  return { target: null, react: 0, path: null, pi: 0, pathT: 0, goal: null, fireCD: 0, burst: 0, pauseT: 0,
    strafe: 1, strafeT: 0, errX: 0, errY: 0, errT: 0, aimHead: false, seen: null, stuckT: 0, lx: 0, lz: 0, crouchT: 0, rng };
}

// 매 틱: 입력(움직임)과 사격을 정해요. sim은 Sim 객체
export function botThink(sim, p, dt) {
  const br = p.brain, L = BOT_LEVELS[p.level] || BOT_LEVELS.normal, b = p.body, w = sim.world;
  const rng = br.rng;
  const eye = [b.x, b.y + b.eye, b.z];
  const inp = { f: 0, s: 0, jump: false, crouch: false, walk: false };

  // 1) 보이는 적 찾기 (0.1초마다)
  br.scanT = (br.scanT || 0) - dt;
  if (br.scanT <= 0) {
    br.scanT = 0.1;
    let best = null, bd = 1e9;
    for (const q of sim.players.values()) {
      if (!q.alive || q.team === p.team) continue;
      const qb = q.body;
      const dx = qb.x - b.x, dz = qb.z - b.z, dist = Math.hypot(dx, dz);
      if (dist > L.view) continue;
      const ang = Math.abs(angDiff(Math.atan2(-dx, -dz), b.yaw));
      const recentlyHurt = br.hurtBy === q.id && sim.time - br.hurtT < 2;
      if (ang > L.fov / 2 && dist > 7 && !recentlyHurt && br.target !== q.id) continue;
      const chest = [qb.x, qb.y + (qb.crouch ? 0.75 : 1.2), qb.z];
      const head = [qb.x, qb.y + (qb.crouch ? 1.05 : 1.62), qb.z];
      if (!w.visible(eye, chest) && !w.visible(eye, head)) continue;
      if (dist < bd) { bd = dist; best = q; }
    }
    if (best) {
      if (br.target !== best.id) { br.target = best.id; br.react = L.react * (0.7 + rng() * 0.6); br.aimHead = rng() < L.head; }
      br.seen = { x: best.body.x, z: best.body.z, t: sim.time };
    } else br.target = null;
  }

  const tgt = br.target && sim.players.get(br.target);
  const wpn = WEAPONS[p.primary || 'pistol'];

  if (tgt && tgt.alive) {
    // 2) 조준
    const tb = tgt.body;
    const ty = tb.y + (br.aimHead ? (tb.crouch ? 1.05 : 1.62) : (tb.crouch ? 0.7 : 1.15));
    const dx = tb.x - b.x, dy = ty - eye[1], dz = tb.z - b.z, dist = Math.hypot(dx, dz);
    br.errT -= dt;
    if (br.errT <= 0) { br.errT = 0.35 + rng() * 0.4; br.errX = (rng() - 0.5) * 2 * L.err; br.errY = (rng() - 0.5) * 2 * L.err; }
    const wantYaw = Math.atan2(-dx, -dz) + br.errX * (8 / Math.max(8, dist)) * 2;
    const wantPitch = Math.atan2(dy, dist) + br.errY * 0.6;
    const dyaw = angDiff(wantYaw, b.yaw), dp = wantPitch - b.pitch;
    const step = L.turn * dt;
    b.yaw += Math.max(-step, Math.min(step, dyaw));
    b.pitch += Math.max(-step, Math.min(step, dp));
    br.react -= dt;

    // 3) 움직임: 좌우로 피하기
    br.strafeT -= dt;
    if (br.strafeT <= 0) { br.strafeT = 0.5 + rng() * 1.2; br.strafe = rng() < 0.5 ? -1 : 1; if (rng() < 0.2) br.strafe = 0; }
    const isSniper = p.primary === 'sniper' || p.primary === 'marksman';
    inp.s = isSniper ? 0 : br.strafe;
    if (dist > 25 && !isSniper) inp.f = 0.6;
    if (p.primary === 'shotgun' && dist > 7) { inp.f = 1; inp.s *= 0.5; }
    if (p.level === 'hard' && dist > 12) { br.crouchT -= dt; if (br.crouchT < -1.5) br.crouchT = 1 + rng(); inp.crouch = br.crouchT > 0; }

    // 4) 사격
    br.fireCD -= dt; br.pauseT -= dt;
    if (p.reloadT > 0) { p.reloadT -= dt; if (p.reloadT <= 0) p.mag = wpn.mag; }
    else if (br.react <= 0 && br.pauseT <= 0 && br.fireCD <= 0 && Math.abs(dyaw) < 0.12 + 0.6 / Math.max(3, dist)) {
      if (p.mag <= 0) { p.reloadT = wpn.reload; }
      else {
        br.fireCD = wpn.interval * (isSniper ? 1.6 : 1);
        p.mag--;
        let spread = isSniper ? wpn.scopedSpread * 4 : wpn.key === 'marksman' ? wpn.scopedSpread * 3 : wpn.spread + (inp.s ? wpn.moveSpread * 0.5 : 0) + br.burst * wpn.bloom * 0.5;
        const d = spreadDir(b.yaw, b.pitch, spread, rng);
        sim.botShoot(p, eye, d, wpn.key, b.yaw, b.pitch, spread);
        br.burst++;
        if (!isSniper && br.burst >= L.burst[0] + Math.floor(rng() * (L.burst[1] - L.burst[0] + 1))) { br.burst = 0; br.pauseT = L.pause * (0.6 + rng() * 0.8); }
      }
    }
    return inp;
  }

  // 적이 안 보이면: 마지막으로 본 곳이나 목표 지점으로 이동
  br.burst = 0;
  if (p.reloadT > 0) { p.reloadT -= dt; if (p.reloadT <= 0) p.mag = wpn.mag; }
  else if (p.mag < wpn.mag * 0.5 && rng() < dt) p.reloadT = wpn.reload;

  br.pathT -= dt;
  const seenRecent = br.seen && sim.time - br.seen.t < 5;
  if (!br.path || br.pathT <= 0 || br.pi >= br.path.length) {
    let gx, gz;
    if (br.hurtBy && sim.time - br.hurtT < 3) { const a = sim.players.get(br.hurtBy); if (a) { gx = a.body.x; gz = a.body.z; } }
    if (gx === undefined && p.hp < 60 && sim.meds && sim.meds.size) {
      // 체력이 낮으면 가까운 치료제로
      let best = null, bd = 25;
      for (const md of sim.meds.values()) { const d = Math.hypot(md.p[0] - b.x, md.p[2] - b.z); if (d < bd) { bd = d; best = md; } }
      if (best) { gx = best.p[0]; gz = best.p[2]; }
    }
    if (gx === undefined && seenRecent) { gx = br.seen.x; gz = br.seen.z; }
    if (gx === undefined) {
      if (!br.goal || Math.hypot(br.goal[0] - b.x, br.goal[1] - b.z) < 2 || br.pathT < -8) {
        const side = p.team === 0 ? 1 : -1;
        const r = rng();
        br.goal = r < 0.55 ? w.randomWalkable(rng, -w.hx * 0.45, w.hx * 0.45)
          : w.randomWalkable(rng, side > 0 ? 0 : -w.hx + 2, side > 0 ? w.hx - 2 : 0);
      }
      [gx, gz] = br.goal;
    }
    br.path = w.path(b.x, b.z, gx, gz) || [];
    br.pi = 0; br.pathT = 3 + rng() * 2;
  }
  if (br.path && br.pi < br.path.length) {
    const [px, pz] = br.path[br.pi];
    const dx = px - b.x, dz = pz - b.z;
    if (Math.hypot(dx, dz) < 0.6) br.pi++;
    else {
      const want = Math.atan2(-dx, -dz);
      const dy = angDiff(want, b.yaw);
      b.yaw += Math.max(-L.turn * dt * 0.8, Math.min(L.turn * dt * 0.8, dy));
      b.pitch *= 0.9;
      inp.f = Math.abs(dy) < 1.2 ? 1 : 0.2;
    }
  }
  // 막혔으면 점프 + 길 다시 찾기
  br.stuckT += dt;
  if (br.stuckT > 0.8) {
    if (inp.f > 0.5 && Math.hypot(b.x - br.lx, b.z - br.lz) < 0.3) { inp.jump = true; br.pathT = 0; br.goal = null; }
    br.stuckT = 0; br.lx = b.x; br.lz = b.z;
  }
  return inp;
}

export { fwdOf, rayPlayer };
