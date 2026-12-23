// =====================================================================
// 움직임 (내 캐릭터와 봇이 같은 규칙으로 움직여요)
// =====================================================================
import { STAND_H, CROUCH_H, PLAYER_R } from './maps.js';

export const MOVE = {
  run: 5.4, walk: 2.5, crouch: 1.9,
  accel: 55, airAccel: 9, friction: 11,
  jump: 6.3, gravity: 19, step: 0.45,
};

export function newBody(x, y, z, yaw = 0) {
  return { x, y, z, vx: 0, vy: 0, vz: 0, yaw, pitch: 0, crouch: false, h: STAND_H, onGround: true, eye: 1.62 };
}

export const fwdOf = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)];

// inp: { f: 앞(-1..1), s: 옆(-1..1), jump, crouch, walk }, mul: 무기에 따른 속도 배율
export function stepBody(b, inp, dt, world, mul = 1) {
  // 앉기 / 일어서기
  if (inp.crouch && !b.crouch) {
    b.crouch = true;
    if (!b.onGround) {
      // 공중에서 앉으면 다리를 접어서 더 높은 곳에 올라갈 수 있어요 (앉아 점프)
      const dh = STAND_H - CROUCH_H;
      if (!world.blocked(b.x, b.y + dh, b.z, CROUCH_H)) b.y += dh;
    }
    b.h = CROUCH_H;
  } else if (!inp.crouch && b.crouch) {
    if (!world.blocked(b.x, b.y, b.z, STAND_H)) { b.crouch = false; b.h = STAND_H; }
  }

  // 원하는 속도
  const [fx, fz] = fwdOf(b.yaw);
  const rx = -fz, rz = fx; // 오른쪽
  let wx = fx * inp.f + rx * inp.s, wz = fz * inp.f + rz * inp.s;
  const wl = Math.hypot(wx, wz);
  if (wl > 1) { wx /= wl; wz /= wl; }
  const top = (b.crouch ? MOVE.crouch : inp.walk ? MOVE.walk : MOVE.run) * mul;
  const tx = wx * top, tz = wz * top;
  if (b.onGround) {
    const k = Math.min(1, MOVE.friction * dt);
    if (wl < 0.01) { b.vx -= b.vx * k; b.vz -= b.vz * k; }
    const ax = tx - b.vx, az = tz - b.vz, al = Math.hypot(ax, az);
    const m = Math.min(al, MOVE.accel * dt);
    if (al > 1e-6) { b.vx += ax / al * m; b.vz += az / al * m; }
    if (inp.jump) { b.vy = MOVE.jump; b.onGround = false; }
  } else {
    const ax = tx - b.vx, az = tz - b.vz, al = Math.hypot(ax, az);
    const m = Math.min(al, MOVE.airAccel * dt) * (wl > 0.01 ? 1 : 0);
    if (al > 1e-6) { b.vx += ax / al * m; b.vz += az / al * m; }
  }
  b.vy -= MOVE.gravity * dt;

  // 잘게 나눠서 이동 (얇은 지붕을 뚫지 않게)
  const n = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / n;
  let ground = false;
  for (let i = 0; i < n; i++) {
    moveAxis(b, 0, b.vx * h, world);
    moveAxis(b, 2, b.vz * h, world);
    if (moveY(b, b.vy * h, world)) ground = true;
  }
  b.onGround = ground || (b.vy <= 0 && standing(b, world));
  // 눈 높이 부드럽게
  const eyeT = b.crouch ? 1.08 : 1.62;
  b.eye += (eyeT - b.eye) * Math.min(1, dt * 14);
  return b;
}

function standing(b, world) {
  if (b.y <= 0.001) return true;
  return !!world.blocked(b.x, b.y - 0.03, b.z, 0.03);
}

function moveAxis(b, axis, d, world) {
  if (!d) return;
  const key = axis === 0 ? 'x' : 'z';
  b[key] += d;
  const hit = world.blocked(b.x, b.y, b.z, b.h);
  if (!hit) return;
  // 낮은 턱은 올라가기
  if (b.onGround && hit !== true && hit.max[1] - b.y <= MOVE.step && !world.blocked(b.x, hit.max[1] + 0.001, b.z, b.h)) {
    b.y = hit.max[1] + 0.001; return;
  }
  b[key] -= d;
  // 미끄러지듯 조금씩 다가가기
  const sgn = Math.sign(d);
  let lo = 0, hi = Math.abs(d);
  for (let k = 0; k < 5; k++) {
    const mid = (lo + hi) / 2;
    b[key] += sgn * mid;
    const bl = world.blocked(b.x, b.y, b.z, b.h);
    b[key] -= sgn * mid;
    if (bl) hi = mid; else lo = mid;
  }
  b[key] += sgn * lo;
  if (axis === 0) b.vx = 0; else b.vz = 0;
}

function moveY(b, d, world) {
  b.y += d;
  if (b.y < 0) { b.y = 0; b.vy = 0; return true; }
  const hit = world.blocked(b.x, b.y, b.z, b.h);
  if (!hit || hit === true) return false;
  if (d < 0) { b.y = hit.max[1] + 0.0005; b.vy = 0; return true; }
  b.y = hit.min[1] - b.h - 0.001; b.vy = Math.min(0, b.vy);
  return false;
}

export { PLAYER_R };
