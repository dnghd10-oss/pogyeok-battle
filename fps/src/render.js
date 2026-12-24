// =====================================================================
// 3D 화면 그리기 (three.js)
// =====================================================================
import * as THREE from 'three';

const TEAM_COL = [
  { shirt: 0x3d73c9, pants: 0x27395a, helmet: 0x2a4f8c, band: 0x7fd3ff, tag: '#7fc4ff' },
  { shirt: 0xc8503c, pants: 0x5a2a27, helmet: 0x8c2f2a, band: 0xffb36b, tag: '#ff9b8a' },
];
const SKIN = 0xf0c8a0;
const PICK_COL = { rifle: 0xffd84a, shotgun: 0xff8a3d, crossbow: 0x7dff6a, marksman: 0x6ad8ff, sniper: 0xc58bff };

// ------------------------------------------------------------ 그림(텍스처) 만들기
function canvasTex(w, h, draw, repeat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  return t;
}
function speckle(g, w, h, base, n, amp) {
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) {
    const v = (Math.random() - 0.5) * amp;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 3);
  }
}
const TEX = {
  crate: () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#b8823f'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#c48d48' : '#ad7837'; g.fillRect(0, i * h / 6, w, h / 6 - 2); }
    g.strokeStyle = '#6e4a1f'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.lineWidth = 8; g.beginPath(); g.moveTo(10, 10); g.lineTo(w - 10, h - 10); g.stroke();
  }, false),
  wall: () => canvasTex(128, 128, (g, w, h) => {
    speckle(g, w, h, '#c9c2b4', 300, 0.12);
    g.strokeStyle = 'rgba(80,70,60,.35)'; g.lineWidth = 2;
    for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? 32 : 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); }
  }),
  concrete: () => canvasTex(128, 128, (g, w, h) => { speckle(g, w, h, '#9a9b98', 500, 0.15); g.fillStyle = 'rgba(230,190,40,.85)'; g.fillRect(0, h - 18, w, 10); }),
  outer: () => canvasTex(128, 256, (g, w, h) => { speckle(g, w, h, '#8f8a80', 600, 0.14); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, h * 0.82, w, 6); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, h * 0.3, w, 4); }),
  roof: () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#7d8a8f'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, 0, 4, h); } }),
  container: (col) => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 12) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 3, h); g.fillStyle = 'rgba(255,255,255,.1)'; g.fillRect(x + 4, 0, 2, h); }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, w, 5); g.fillRect(0, h - 5, w, 5);
  }),
  building: (col) => canvasTex(128, 128, (g, w, h) => {
    speckle(g, w, h, col, 250, 0.1);
    for (let y = 14; y < h; y += 64) for (let x = 14; x < w; x += 64) {
      g.fillStyle = '#3b4a5a'; g.fillRect(x, y, 36, 40); g.fillStyle = 'rgba(180,220,255,.35)'; g.fillRect(x + 3, y + 3, 14, 34);
      g.fillStyle = '#e8e0d0'; g.fillRect(x - 3, y + 40, 42, 5);
    }
  }),
  stall: () => canvasTex(128, 64, (g, w, h) => { for (let x = 0; x < w; x += 16) { g.fillStyle = (x / 16) % 2 ? '#f4f0e6' : '#2f9e6a'; g.fillRect(x, 0, 16, h); } g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, h - 10, w, 10); }, false),
  car: (col) => canvasTex(128, 64, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = '#2a3440'; g.fillRect(12, 6, w - 24, 22); g.fillStyle = '#222'; g.fillRect(10, h - 14, 26, 14); g.fillRect(w - 36, h - 14, 26, 14); }, false),
  metal: () => canvasTex(128, 128, (g, w, h) => { speckle(g, w, h, '#6d7680', 300, 0.12); g.fillStyle = 'rgba(255,210,40,.9)'; for (let i = -h; i < w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 16 + h, h); g.lineTo(i + h, h); g.fill(); } g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 20, w, h - 40); g.fillStyle = '#6d7680'; g.fillRect(0, 22, w, h - 44); }),
  scaffold: () => canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#56616b'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a7b2bb'; g.lineWidth = 3; for (let x = 0; x <= w; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } g.fillStyle = 'rgba(230,140,30,.9)'; g.fillRect(0, 0, w, 6); }),
  pipe: () => canvasTex(128, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9aa3ab'); gr.addColorStop(0.5, '#c9d0d6'); gr.addColorStop(1, '#717a82'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(w / 2 - 3, 0, 6, h); }),
  sand: () => canvasTex(128, 128, (g, w, h) => speckle(g, w, h, '#d9b77a', 900, 0.16)),
  stone: () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#c4a473'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) { g.fillStyle = `hsl(${34 + Math.random() * 6},${35 + Math.random() * 10}%,${55 + Math.random() * 10}%)`; g.fillRect(x + 2, y + 2, 60, 28); }
  }),
  dirt: () => canvasTex(256, 256, (g, w, h) => speckle(g, w, h, '#a58a62', 2500, 0.15)),
  concrete2: () => canvasTex(256, 256, (g, w, h) => { speckle(g, w, h, '#8e9396', 2000, 0.12); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(w, x); g.stroke(); } }),
  asphalt: () => canvasTex(256, 256, (g, w, h) => { speckle(g, w, h, '#5d6066', 2500, 0.16); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(0, h / 2 - 3, w * 0.4, 6); g.fillRect(w * 0.6, h / 2 - 3, w * 0.4, 6); }),
  brick: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#9a7a62'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) { g.fillStyle = `hsl(${20 + Math.random() * 10},${25 + Math.random() * 15}%,${46 + Math.random() * 10}%)`; g.fillRect(x + 2, y + 2, 60, 28); }
  }),
};

// 상자 여러 개를 한 덩어리로 (빠르게 그리려고)
function boxesGeometry(boxes, mode, scale, skipBottom = true) {
  const pos = [], nrm = [], uv = [];
  const quad = (a, b, c, d, n, ua, va, ub, vb) => {
    for (const [p, u, v] of [[a, ua, va], [b, ub, va], [c, ub, vb], [a, ua, va], [c, ub, vb], [d, ua, vb]]) { pos.push(...p); nrm.push(...n); uv.push(u, v); }
  };
  for (const bx of boxes) {
    const [x0, y0, z0] = bx.min, [x1, y1, z1] = bx.max;
    const W = x1 - x0, H = y1 - y0, D = z1 - z0;
    const U = (len, start) => mode === 'face' ? [0, 1] : [start / scale, (start + len) / scale];
    let [ua, ub] = U(D, z0), [va, vb] = U(H, y0);
    if (mode === 'face') { va = 0; vb = 1; }
    quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], ua, va, ub, vb);
    quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], ua, va, ub, vb);
    [ua, ub] = U(W, x0);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], ua, va, ub, vb);
    quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], ua, va, ub, vb);
    let [wa, wb] = U(D, z0);
    quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], ua, wa, ub, wb);
    if (!skipBottom || y0 > 0.01) quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], ua, wa, ub, wb);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

function mat(map, extra = {}) { return new THREE.MeshLambertMaterial({ map, ...extra }); }
function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z); return m;
}

// ------------------------------------------------------------ 총 모양 (3인칭 / 1인칭 / 바닥에 떨어진 것 모두 사용)
export function gunModel(key, scale = 1) {
  const g = new THREE.Group();
  const dark = 0x2b2d31, mid = 0x4a4d52, wood = 0x7a5230;
  if (key === 'rifle') {
    g.add(box(0.07, 0.1, 0.5, dark, 0, 0, -0.05));
    g.add(box(0.04, 0.04, 0.32, mid, 0, 0.02, -0.45));
    g.add(box(0.05, 0.16, 0.08, mid, 0, -0.12, -0.1));
    g.add(box(0.06, 0.1, 0.22, wood, 0, -0.02, 0.28));
    g.add(box(0.05, 0.12, 0.05, dark, 0, -0.1, 0.08));
  } else if (key === 'sniper') {
    g.add(box(0.07, 0.09, 0.6, 0x3f4a35, 0, 0, 0));
    g.add(box(0.035, 0.035, 0.55, dark, 0, 0.02, -0.55));
    g.add(box(0.06, 0.06, 0.3, 0x15171a, 0, 0.1, -0.05));
    g.add(box(0.075, 0.075, 0.04, 0x15171a, 0, 0.1, -0.21));
    g.add(box(0.06, 0.12, 0.25, 0x3f4a35, 0, -0.04, 0.35));
    g.add(box(0.04, 0.1, 0.05, dark, 0, -0.1, 0.1));
  } else if (key === 'shotgun') {
    g.add(box(0.08, 0.1, 0.42, dark, 0, 0, 0));
    g.add(box(0.06, 0.06, 0.5, mid, 0, 0.03, -0.42));
    g.add(box(0.07, 0.06, 0.18, wood, 0, -0.04, -0.36));      // 펌프
    g.add(box(0.06, 0.13, 0.26, wood, 0, -0.04, 0.3));
    g.add(box(0.05, 0.12, 0.05, dark, 0, -0.1, 0.08));
  } else if (key === 'crossbow') {
    g.add(box(0.06, 0.08, 0.6, wood, 0, 0, -0.05));
    g.add(box(0.6, 0.04, 0.05, dark, 0, 0.02, -0.34));          // 활 날개
    g.add(box(0.58, 0.01, 0.01, 0xdddddd, 0, 0.03, -0.27));      // 시위
    g.add(box(0.02, 0.02, 0.4, 0x6fd16a, 0, 0.06, -0.15));       // 화살
    g.add(box(0.05, 0.12, 0.05, dark, 0, -0.1, 0.1));
    g.add(box(0.06, 0.11, 0.2, wood, 0, -0.03, 0.32));
  } else if (key === 'marksman') {
    g.add(box(0.07, 0.09, 0.55, 0x4a4136, 0, 0, 0));
    g.add(box(0.035, 0.035, 0.42, dark, 0, 0.02, -0.48));
    g.add(box(0.05, 0.05, 0.2, 0x15171a, 0, 0.09, -0.04));
    g.add(box(0.05, 0.14, 0.07, mid, 0, -0.11, -0.08));
    g.add(box(0.06, 0.12, 0.24, 0x4a4136, 0, -0.03, 0.34));
    g.add(box(0.04, 0.1, 0.05, dark, 0, -0.1, 0.1));
  } else if (key === 'pistol') {
    g.add(box(0.05, 0.07, 0.22, dark, 0, 0, -0.04));
    g.add(box(0.045, 0.13, 0.06, mid, 0, -0.08, 0.04));
  } else if (key === 'knife') {
    g.add(box(0.02, 0.05, 0.22, 0xd9dde2, 0, 0, -0.14));
    g.add(box(0.04, 0.06, 0.12, 0x222222, 0, 0, 0.03));
  } else if (key === 'nade') {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshLambertMaterial({ color: 0x3d5a2e }));
    g.add(s); g.add(box(0.03, 0.05, 0.03, 0x999999, 0, 0.07, 0));
  }
  g.scale.setScalar(scale);
  return g;
}

// ------------------------------------------------------------ 병사 모양
function nameSprite(text, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 48;
  const g = c.getContext('2d');
  g.font = 'bold 26px "Malgun Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 5; g.strokeStyle = 'rgba(0,0,0,.7)'; g.strokeText(text, 128, 24);
  g.fillStyle = color; g.fillText(text, 128, 24);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }));
  s.scale.set(1.6, 0.3, 1); s.renderOrder = 10;
  return s;
}

class Soldier {
  constructor(team, name, showName) {
    const C = TEAM_COL[team];
    this.g = new THREE.Group();
    this.legL = new THREE.Group(); this.legR = new THREE.Group();
    this.legL.position.set(-0.13, 0.85, 0); this.legR.position.set(0.13, 0.85, 0);
    this.legL.add(box(0.2, 0.82, 0.24, C.pants, 0, -0.41, 0)); this.legR.add(box(0.2, 0.82, 0.24, C.pants, 0, -0.41, 0));
    this.legL.add(box(0.21, 0.1, 0.3, 0x222222, 0, -0.8, -0.03)); this.legR.add(box(0.21, 0.1, 0.3, 0x222222, 0, -0.8, -0.03));
    this.upper = new THREE.Group(); this.upper.position.y = 0.85;
    this.upper.add(box(0.52, 0.62, 0.3, C.shirt, 0, 0.31, 0));
    this.upper.add(box(0.53, 0.12, 0.31, 0x3b3b3b, 0, 0.02, 0));     // 허리띠
    this.upper.add(box(0.54, 0.08, 0.32, C.band, 0, 0.5, 0));         // 팀 표시 띠
    this.head = new THREE.Group(); this.head.position.y = 0.78;
    this.head.add(box(0.3, 0.32, 0.3, SKIN, 0, 0, 0));
    this.head.add(box(0.34, 0.14, 0.36, C.helmet, 0, 0.15, 0.01));
    this.head.add(box(0.36, 0.04, 0.12, C.helmet, 0, 0.09, -0.19));
    this.head.add(box(0.06, 0.05, 0.02, 0x222222, -0.07, 0.01, -0.155)); this.head.add(box(0.06, 0.05, 0.02, 0x222222, 0.07, 0.01, -0.155));
    this.upper.add(this.head);
    this.aim = new THREE.Group(); this.aim.position.y = 0.5; this.upper.add(this.aim);
    const armL = box(0.13, 0.13, 0.5, C.shirt, -0.2, -0.05, -0.2); armL.rotation.y = 0.35;
    const armR = box(0.13, 0.13, 0.45, C.shirt, 0.2, -0.08, -0.12); armR.rotation.y = -0.2;
    this.aim.add(armL, armR);
    this.aim.add(box(0.1, 0.1, 0.1, SKIN, -0.07, -0.08, -0.43));
    this.gunHolder = new THREE.Group(); this.gunHolder.position.set(0.12, -0.08, -0.35); this.aim.add(this.gunHolder);
    this.g.add(this.legL, this.legR, this.upper);
    if (showName) { this.tag = nameSprite(name, C.tag); this.tag.position.y = 2.15; this.g.add(this.tag); }
    this.wkey = null; this.phase = 0; this.deadT = -1;
    this.meshes = []; this.g.traverse(o => { if (o.isMesh) this.meshes.push(o); });
    this.alpha = 1;
  }
  setWeapon(key) {
    if (key === this.wkey) return;
    this.wkey = key;
    this.gunHolder.clear();
    const m = gunModel(key, 1.0);
    this.gunHolder.add(m);
    m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); this.meshes.push(o); } });
  }
  setAlpha(a) {
    if (Math.abs(a - this.alpha) < 0.01) return;
    this.alpha = a;
    for (const m of this.meshes) { m.material.transparent = a < 1; m.material.opacity = a; }
  }
  update(s, dt) {
    const g = this.g;
    g.position.set(s.x, s.y, s.z);
    g.rotation.set(0, s.yaw, 0);
    const crouch = s.flags & 1;
    const moving = s.flags & 32;
    const speed = (s.flags & 16) || crouch ? 5 : 9;
    if (moving) this.phase += dt * speed; else this.phase *= 0.85;
    const sw = Math.sin(this.phase) * (moving ? 0.6 : 0);
    if (crouch) {
      this.upper.position.y = 0.45; this.legL.position.y = this.legR.position.y = 0.45;
      this.legL.rotation.x = -1.1 + sw * 0.3; this.legR.rotation.x = 0.4 - sw * 0.3;
      this.legL.scale.y = this.legR.scale.y = 0.62;
    } else {
      this.upper.position.y = 0.85; this.legL.position.y = this.legR.position.y = 0.85;
      this.legL.rotation.x = sw; this.legR.rotation.x = -sw;
      this.legL.scale.y = this.legR.scale.y = 1;
    }
    if (!(s.flags & 8)) { this.legL.rotation.x = -0.5; this.legR.rotation.x = 0.3; }
    this.aim.rotation.x = s.pitch;
    this.head.rotation.x = s.pitch * 0.6;
    this.aim.rotation.z = (s.flags & 4) ? 0.6 : 0;
    // 부활 보호 중이면 깜빡깜빡
    this.setAlpha((s.flags & 64) ? 0.45 + 0.25 * Math.sin(performance.now() / 70) : 1);
  }
  die(dt) {
    this.deadT += dt;
    const k = Math.min(1, this.deadT / 0.35);
    this.g.rotation.x = -k * Math.PI / 2;
    this.g.position.y = Math.max(this.baseY - 0.1, this.g.position.y - dt * 2);
    if (this.deadT > 2.4) this.setAlpha(Math.max(0, 1 - (this.deadT - 2.4) / 0.6));
    return this.deadT < 3;
  }
}

// ------------------------------------------------------------ 메인
export class Renderer {
  constructor(canvas, world, myTeam, opts = {}) {
    this.world = world; this.myTeam = myTeam;
    this.r = new THREE.WebGLRenderer({ canvas, antialias: !opts.low, powerPreference: 'high-performance' });
    this.low = !!opts.low;
    this.r.setPixelRatio(opts.low ? 0.7 : Math.min(window.devicePixelRatio || 1, 1.5));
    this.r.autoClear = false;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(world.sky);
    this.scene.fog = new THREE.Fog(world.fog, 30, 110);
    this.cam = new THREE.PerspectiveCamera(78, 1, 0.05, 300);
    this.cam.rotation.order = 'YXZ';
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8070, 2.0));
    const sun = new THREE.DirectionalLight(0xfff2dd, 1.7); sun.position.set(30, 50, 18); this.scene.add(sun);
    this.buildWorld();
    this.avatars = new Map();
    this.corpses = [];
    this.pickups = new Map();
    this.nades = new Map();
    this.initFx();
    this.initViewmodel(myTeam);
    this.shake = 0;
  }

  buildWorld() {
    const w = this.world;
    const groups = {};
    for (const b of w.boxes) {
      let k = b.kind;
      if (k === 'container' || k === 'building' || k === 'car') k += (b.side === 1 ? '1' : (b.min[0] + b.max[0] > 0.01 ? '1' : '0'));
      (groups[k] = groups[k] || []).push(b);
    }
    const spec = {
      crate: [TEX.crate(), 'face', 1], wall: [TEX.wall(), 'world', 2.4], concrete: [TEX.concrete(), 'world', 1.6],
      outer: [TEX.outer(), 'world', 4], roof: [TEX.roof(), 'world', 2],
      container0: [TEX.container('#3f6fa8'), 'world', 2.6], container1: [TEX.container('#b4523a'), 'world', 2.6],
      building0: [TEX.building('#d9cbb4'), 'world', 3.2], building1: [TEX.building('#c9d3c0'), 'world', 3.2],
      stall: [TEX.stall(), 'face', 1], metal: [TEX.metal(), 'world', 2], scaffold: [TEX.scaffold(), 'world', 2],
      pipe: [TEX.pipe(), 'face', 1], sand: [TEX.sand(), 'world', 3], stone: [TEX.stone(), 'world', 2], car0: [TEX.car('#4f86c6'), 'face', 1], car1: [TEX.car('#d0a43a'), 'face', 1],
    };
    for (const [k, list] of Object.entries(groups)) {
      const [t, mode, sc] = spec[k] || [TEX.concrete(), 'world', 2];
      this.scene.add(new THREE.Mesh(boxesGeometry(list, mode, sc), mat(t)));
    }
    const gt = (TEX[w.ground] || TEX.asphalt)();
    gt.repeat.set(w.hx / 4, w.hz / 4);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(w.hx * 2, w.hz * 2), mat(gt));
    ground.rotation.x = -Math.PI / 2; this.scene.add(ground);
    // 부활 지점 표시
    for (let t = 0; t < 2; t++) {
      const xs = w.spawns[t].map(s => s[0]), zs = w.spawns[t].map(s => s[1]);
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(Math.max(...xs) - Math.min(...xs) + 3, Math.max(...zs) - Math.min(...zs) + 3),
        new THREE.MeshBasicMaterial({ color: TEAM_COL[t].shirt, transparent: true, opacity: 0.22 }));
      pad.rotation.x = -Math.PI / 2; pad.position.set(cx, 0.02, cz); this.scene.add(pad);
    }
  }

  // ---------------------------------------------------------- 효과
  initFx() {
    const N = 96;
    this.tr = { n: N, life: new Float32Array(N), i: 0 };
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    tg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
    this.tr.geo = tg;
    this.tr.base = new Float32Array(N * 3);
    const tl = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    tl.frustumCulled = false; this.scene.add(tl);

    const P = 300;
    this.pt = { n: P, i: 0, life: new Float32Array(P), vel: new Float32Array(P * 3), max: new Float32Array(P) };
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P * 3).fill(-999), 3));
    pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(P * 3), 3));
    this.pt.geo = pg;
    const dot = canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); }, false);
    const pts = new THREE.Points(pg, new THREE.PointsMaterial({ size: 0.12, vertexColors: true, map: dot, transparent: true, depthWrite: false }));
    pts.frustumCulled = false; this.scene.add(pts);

    // 총알 자국
    const D = 120;
    this.dec = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.09), new THREE.MeshBasicMaterial({ color: 0x1a1a1a, transparent: true, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }), D);
    this.dec.count = 0; this.decI = 0; this.decN = D; this.dec.frustumCulled = false;
    this.scene.add(this.dec);

    // 폭발
    this.fireTex = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,250,210,1)'); r.addColorStop(0.35, 'rgba(255,170,60,.9)'); r.addColorStop(0.7, 'rgba(160,60,20,.5)'); r.addColorStop(1, 'rgba(60,40,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false);
    this.booms = [];
    this.tmpM = new THREE.Matrix4(); this.tmpQ = new THREE.Quaternion(); this.tmpV = new THREE.Vector3(); this.tmpS = new THREE.Vector3(1, 1, 1);
  }

  tracer(a, b, col = [1, 0.85, 0.4]) {
    const T = this.tr, i = T.i; T.i = (T.i + 1) % T.n;
    const p = T.geo.attributes.position.array;
    // 총알이 날아가는 느낌: 짧은 선이 끝점 쪽으로
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const k = Math.max(0, 1 - Math.min(6, len) / len);
    p.set([a[0] + dx * k * 0.3, a[1] + dy * k * 0.3, a[2] + dz * k * 0.3, b[0], b[1], b[2]], i * 6);
    T.base.set(col, i * 3);
    T.life[i] = 0.09;
    T.geo.attributes.position.needsUpdate = true;
  }

  burst(p, n, col, speed = 2, life = 0.5) {
    const P = this.pt;
    const pos = P.geo.attributes.position.array, c = P.geo.attributes.color.array;
    for (let k = 0; k < n; k++) {
      const i = P.i; P.i = (P.i + 1) % P.n;
      pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2];
      P.vel[i * 3] = (Math.random() - 0.5) * speed; P.vel[i * 3 + 1] = Math.random() * speed; P.vel[i * 3 + 2] = (Math.random() - 0.5) * speed;
      c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2];
      P.life[i] = life * (0.6 + Math.random() * 0.6); P.max[i] = P.life[i];
    }
  }

  impact(p, n, bolt) {
    this.burst(p, 5, [0.75, 0.72, 0.65], 1.6, 0.45);
    if (!n) return;
    if (bolt) {
      if (!this.bolts) this.bolts = [];
      const m = box(0.025, 0.025, 0.4, 0x6fd16a);
      m.position.set(p[0] + n[0] * 0.18, p[1] + n[1] * 0.18, p[2] + n[2] * 0.18);
      m.lookAt(p[0] + n[0], p[1] + n[1], p[2] + n[2]);
      this.scene.add(m); this.bolts.push(m);
      if (this.bolts.length > 30) { const o = this.bolts.shift(); this.scene.remove(o); }
      return;
    }
    const i = this.decI; this.decI = (this.decI + 1) % this.decN;
    this.tmpV.set(n[0], n[1], n[2]);
    this.tmpQ.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.tmpV);
    this.tmpM.compose(new THREE.Vector3(p[0] + n[0] * 0.01, p[1] + n[1] * 0.01, p[2] + n[2] * 0.01), this.tmpQ, this.tmpS);
    this.dec.setMatrixAt(i, this.tmpM);
    this.dec.count = Math.max(this.dec.count, i + 1);
    this.dec.instanceMatrix.needsUpdate = true;
  }
  hitSpark(p, head) { this.burst(p, head ? 12 : 7, head ? [1, 0.9, 0.3] : [1, 0.55, 0.2], 2.4, 0.3); }

  explosion(p, small = false) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.fireTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.position.set(p[0], p[1] + (small ? 0.2 : 0.5), p[2]); s.scale.setScalar(1); this.scene.add(s);
    this.booms.push({ s, t: 0, k: small ? 9 : 14 });
    this.burst([p[0], p[1] + 0.3, p[2]], small ? 18 : 40, [0.4, 0.38, 0.35], small ? 4 : 7, small ? 0.8 : 1.2);
    this.burst([p[0], p[1] + 0.3, p[2]], small ? 14 : 25, [1, 0.6, 0.2], small ? 6 : 9, 0.5);
  }

  // ---------------------------------------------------------- 사람
  avatar(id, team, name) {
    let a = this.avatars.get(id);
    if (a && a.team === team) return a;
    if (a) this.removeAvatar(id);
    const s = new Soldier(team, name, team === this.myTeam);
    s.team = team; s.id = id;
    this.scene.add(s.g);
    this.avatars.set(id, s);
    return s;
  }
  removeAvatar(id) { const a = this.avatars.get(id); if (a) { this.scene.remove(a.g); this.avatars.delete(id); } }
  killAvatar(id) {
    const a = this.avatars.get(id);
    if (!a) return;
    this.avatars.delete(id);
    a.deadT = 0; a.baseY = a.g.position.y;
    if (a.tag) a.tag.visible = false;
    this.corpses.push(a);
  }

  // ---------------------------------------------------------- 바닥의 무기
  addPickup(pk) {
    if (this.pickups.has(pk.id)) return;
    const g = new THREE.Group();
    const m = gunModel(pk.w, 1.4); m.rotation.z = Math.PI / 2; m.position.y = 0.25; g.add(m);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.35, 0.45, 24), new THREE.MeshBasicMaterial({ color: PICK_COL[pk.w] || 0xffd84a, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
    g.position.set(pk.p[0], pk.p[1], pk.p[2]);
    g.userData.m = m;
    this.scene.add(g); this.pickups.set(pk.id, g);
  }
  removePickup(id) { const g = this.pickups.get(id); if (g) { this.scene.remove(g); this.pickups.delete(id); } }

  addMed(md) {
    if (!this.meds) this.meds = new Map();
    if (this.meds.has(md.id)) return;
    const g = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(box(0.5, 0.32, 0.36, 0xf4f4f4, 0, 0, 0));
    inner.add(box(0.3, 0.08, 0.37, 0xe03a3a, 0, 0, 0.001)); inner.add(box(0.1, 0.24, 0.37, 0xe03a3a, 0, 0, 0.002));
    inner.add(box(0.51, 0.08, 0.1, 0xe03a3a, 0, 0, 0)); inner.add(box(0.1, 0.08, 0.3, 0xe03a3a, 0, 0.13, 0));
    inner.position.y = 0.45; g.add(inner);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.55, 24), new THREE.MeshBasicMaterial({ color: 0x5fe07a, transparent: true, opacity: 0.75, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03; g.add(ring);
    g.position.set(md.p[0], md.p[1], md.p[2]); g.userData.m = inner;
    this.scene.add(g); this.meds.set(md.id, g);
  }
  removeMed(id) { const g = this.meds && this.meds.get(id); if (g) { this.scene.remove(g); this.meds.delete(id); } }

  addNade(id, path) {
    const m = gunModel('nade', 1.3); this.scene.add(m);
    this.nades.set(id, { m, path, t0: performance.now() });
  }
  removeNade(id) { const n = this.nades.get(id); if (n) { this.scene.remove(n.m); this.nades.delete(id); } }

  // ---------------------------------------------------------- 1인칭 총
  initViewmodel(team) {
    this.vScene = new THREE.Scene();
    this.vScene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 2.2));
    const d = new THREE.DirectionalLight(0xffffff, 1.2); d.position.set(1, 2, 1); this.vScene.add(d);
    this.vCam = new THREE.PerspectiveCamera(62, 1, 0.01, 10);
    this.vRoot = new THREE.Group(); this.vScene.add(this.vRoot);
    this.vTeam = team;
    this.vModels = {};
    const C = TEAM_COL[team];
    for (const k of ['rifle', 'shotgun', 'crossbow', 'marksman', 'sniper', 'pistol', 'knife', 'nade']) {
      const g = new THREE.Group();
      const gun = gunModel(k, 1);
      const long = ['rifle', 'sniper', 'shotgun', 'crossbow', 'marksman'].includes(k);
      if (long) { gun.position.z = -0.14; for (const ch of [...gun.children]) if (ch.position.z > 0.2) gun.remove(ch); }
      g.add(gun);
      // 팔 (오른손은 손잡이, 왼손은 총 앞쪽)
      const sleeve = box(0.085, 0.085, 0.4, C.shirt, 0.04, -0.2, long ? 0.2 : 0.3); sleeve.rotation.x = 0.55; g.add(sleeve);
      g.add(box(0.075, 0.075, 0.08, SKIN, 0.0, -0.1, long ? -0.04 : 0.08));
      if (long) {
        const s2 = box(0.08, 0.08, 0.4, C.shirt, -0.16, -0.2, -0.22); s2.rotation.set(0.35, 0.85, 0); g.add(s2);
        g.add(box(0.07, 0.07, 0.09, SKIN, -0.02, -0.07, -0.4));
      }
      g.visible = false;
      g.scale.setScalar(0.72);
      this.vRoot.add(g);
      this.vModels[k] = g;
    }
    const fl = canvasTex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,220,1)'); r.addColorStop(0.4, 'rgba(255,200,80,.8)'); r.addColorStop(1, 'rgba(255,120,0,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); }, false);
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: fl, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.flash.scale.setScalar(0.22); this.flash.visible = false; this.vScene.add(this.flash);
    this.vKey = null;
  }

  // vm: { key, bob, kick, reload(0..1), draw(0..1), swing(0..1), flash, hidden, sway[x,y] }
  updateViewmodel(vm) {
    if (vm.key !== this.vKey) { for (const k in this.vModels) this.vModels[k].visible = false; this.vKey = vm.key; }
    const g = this.vModels[vm.key];
    if (!g) return;
    g.visible = !vm.hidden;
    const base = vm.key === 'knife' ? [0.17, -0.17, -0.36] : vm.key === 'pistol' ? [0.13, -0.14, -0.36] : vm.key === 'nade' ? [0.16, -0.16, -0.34] : [0.19, -0.2, -0.5];
    const bx = Math.sin(vm.bob) * 0.012, by = Math.abs(Math.cos(vm.bob)) * 0.012;
    let rx = 0, ry = 0, rz = 0, ox = 0, oy = 0, oz = 0;
    oz += vm.kick * 0.06; rx += vm.kick * 0.12;
    if (vm.reload > 0) { const k = Math.sin(vm.reload * Math.PI); rx -= k * 0.6; rz += k * 0.5; oy -= k * 0.08; }
    if (vm.draw < 1) { const k = 1 - vm.draw; oy -= k * 0.25; rx -= k * 0.8; }
    if (vm.swing > 0) { const k = Math.sin(vm.swing * Math.PI); ry += k * 1.1; ox -= k * 0.15; oz -= k * 0.1; rz -= k * 0.4; }
    g.position.set(base[0] + bx + ox + vm.sway[0], base[1] + by + oy + vm.sway[1], base[2] + oz);
    g.rotation.set(rx, ry + 0.05, rz);
    if (vm.flash > 0 && !vm.hidden && vm.key !== 'knife' && vm.key !== 'nade' && vm.key !== 'crossbow') {
      this.flash.visible = true;
      const len = ({ sniper: 1.0, rifle: 0.78, shotgun: 0.82, crossbow: 0.6, marksman: 0.84 }[vm.key] || 0.2) * 0.72;
      this.flash.position.set(g.position.x, g.position.y + 0.02, g.position.z - len);
      this.flash.material.rotation = Math.random() * 6;
      this.flash.scale.setScalar(vm.key === 'pistol' ? 0.14 : vm.key === 'shotgun' ? 0.34 : 0.24);
    } else this.flash.visible = false;
  }

  // 1인칭 총구의 월드 위치 (총알 선이 시작하는 곳)
  muzzleWorld() {
    const v = new THREE.Vector3(0.12, -0.12, -0.6).applyQuaternion(this.cam.quaternion).add(this.cam.position);
    return [v.x, v.y, v.z];
  }

  // 화면 좌표로 바꾸기 (이름표 등)
  project(p) {
    const v = new THREE.Vector3(p[0], p[1], p[2]).project(this.cam);
    return v.z < 1 ? [(v.x + 1) / 2, (1 - v.y) / 2] : null;
  }

  resize(w, h) {
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.vCam.aspect = w / h; this.vCam.updateProjectionMatrix();
  }

  setCamera(x, y, z, yaw, pitch, fov, roll = 0) {
    let sx = 0, sy = 0;
    if (this.shake > 0) { sx = (Math.random() - 0.5) * this.shake * 0.08; sy = (Math.random() - 0.5) * this.shake * 0.08; }
    this.cam.position.set(x + sx, y + sy, z);
    this.cam.rotation.set(pitch, yaw, roll);
    if (Math.abs(this.cam.fov - fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }

  render(dt) {
    this.shake = Math.max(0, this.shake - dt * 3);
    // 총알 선
    const T = this.tr, tc = T.geo.attributes.color.array;
    let any = false;
    for (let i = 0; i < T.n; i++) {
      if (T.life[i] <= 0) continue;
      T.life[i] -= dt; any = true;
      const k = Math.max(0, T.life[i] / 0.09);
      for (let j = 0; j < 2; j++) for (let c = 0; c < 3; c++) tc[i * 6 + j * 3 + c] = T.base[i * 3 + c] * k * (j ? 1 : 0.3);
    }
    if (any) T.geo.attributes.color.needsUpdate = true;
    // 파편
    const P = this.pt, pp = P.geo.attributes.position.array, pc = P.geo.attributes.color.array;
    let pany = false;
    for (let i = 0; i < P.n; i++) {
      if (P.life[i] <= 0) continue;
      P.life[i] -= dt; pany = true;
      if (P.life[i] <= 0) { pp[i * 3 + 1] = -999; continue; }
      P.vel[i * 3 + 1] -= 6 * dt;
      pp[i * 3] += P.vel[i * 3] * dt; pp[i * 3 + 1] += P.vel[i * 3 + 1] * dt; pp[i * 3 + 2] += P.vel[i * 3 + 2] * dt;
      if (pp[i * 3 + 1] < 0.02) { pp[i * 3 + 1] = 0.02; P.vel[i * 3 + 1] = 0; }
    }
    if (pany) { P.geo.attributes.position.needsUpdate = true; P.geo.attributes.color.needsUpdate = true; }
    // 폭발
    for (let i = this.booms.length - 1; i >= 0; i--) {
      const b = this.booms[i]; b.t += dt;
      b.s.scale.setScalar(1 + b.t * (b.k || 14)); b.s.material.opacity = Math.max(0, 1 - b.t / 0.5);
      if (b.t > 0.5) { this.scene.remove(b.s); b.s.material.dispose(); this.booms.splice(i, 1); }
    }
    // 쓰러진 사람
    for (let i = this.corpses.length - 1; i >= 0; i--) if (!this.corpses[i].die(dt)) { this.scene.remove(this.corpses[i].g); this.corpses.splice(i, 1); }
    // 떨어진 무기 빙글빙글
    const t = performance.now() / 1000;
    for (const g of this.pickups.values()) { g.userData.m.rotation.y = t * 1.5; g.userData.m.position.y = 0.25 + Math.sin(t * 3) * 0.05; }
    if (this.meds) for (const g of this.meds.values()) { g.userData.m.rotation.y = t * 1.2; g.userData.m.position.y = 0.45 + Math.sin(t * 2.5) * 0.08; }
    // 수류탄
    for (const n of this.nades.values()) {
      const k = Math.min(n.path.length - 1, Math.floor((performance.now() - n.t0) / (1000 / 30)));
      const p = n.path[k]; n.m.position.set(p[0], p[1], p[2]); n.m.rotation.x += dt * 8;
    }

    this.r.clear();
    this.r.render(this.scene, this.cam);
    this.r.clearDepth();
    this.r.render(this.vScene, this.vCam);
  }

  dispose() {
    this.r.dispose();
    this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  }
}

export { TEAM_COL };
