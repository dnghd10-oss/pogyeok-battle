// 수류탄: 모두의 화면에서 똑같이 굴러가도록 고정 간격(1/60초)으로 계산해요
const DT = 1 / 60, G = 16, R = 0.1;

export function nadeStart(o, d, power = 15) {
  return { x: o[0], y: o[1], z: o[2], vx: d[0] * power, vy: d[1] * power + 2.5, vz: d[2] * power, t: 0 };
}

function inBox(world, x, y, z) {
  if (y < R) return 'floor';
  for (const b of world.solid) {
    if (x > b.min[0] - R && x < b.max[0] + R && y > b.min[1] - R && y < b.max[1] + R && z > b.min[2] - R && z < b.max[2] + R) return b;
  }
  return null;
}

export function nadeStep(n, world) {
  n.vy -= G * DT;
  const axes = [['x', 'vx'], ['y', 'vy'], ['z', 'vz']];
  for (const [p, v] of axes) {
    const old = n[p];
    n[p] += n[v] * DT;
    const hit = inBox(world, n.x, n.y, n.z);
    if (hit) {
      n[p] = old;
      n[v] = -n[v] * 0.38;
      if (p === 'y') { n.vx *= 0.7; n.vz *= 0.7; }
    }
  }
  n.t += DT;
  return n;
}

// 터지는 시간까지의 경로
export function nadeRun(start, world, fuse) {
  const n = { ...start };
  const pts = [];
  const steps = Math.round(fuse / DT);
  for (let i = 0; i < steps; i++) { nadeStep(n, world); if (i % 2 === 0) pts.push([n.x, n.y, n.z]); }
  pts.push([n.x, n.y, n.z]);
  return pts;  // 1/30초마다 위치
}
