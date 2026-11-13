// =====================================================================
// 포격 대작전 - 화면 그리기 (캐릭터, 지형, 미사일, 미니맵)
// =====================================================================
import { VW, VH, TYPES, MAX_HP } from './engine.js';

export const TEAM_COLORS = [
  ['#D85A30', '#993C1D', '#F0997B'],   // 빨강팀: 몸, 진한색, 밝은색
  ['#378ADD', '#0C447C', '#85B7EB'],   // 파랑팀
];

const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

function eyes(g, cx, cy, t, dead) {
  g.fillStyle = '#2C2C2A'; g.strokeStyle = '#2C2C2A';
  for (const x of [cx - 3.5, cx + 3.5]) {
    g.beginPath();
    if (dead) { g.lineWidth = 1.3; g.moveTo(x - 2, cy - 2); g.lineTo(x + 2, cy + 2); g.moveTo(x + 2, cy - 2); g.lineTo(x - 2, cy + 2); g.stroke(); }
    else if (t === 0) { g.arc(x, cy, 1.5, 0, 7); g.fill(); }
    else if (t === 1) { g.lineWidth = 1.4; g.arc(x, cy + 1.2, 2, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
    else if (t === 2) { g.lineWidth = 1.4; g.moveTo(x - 2, cy); g.lineTo(x + 2, cy); g.stroke(); }
    else { g.arc(x, cy, 2.3, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 0.8, cy - 0.8, 0.8, 0, 7); g.fill(); g.fillStyle = '#2C2C2A'; }
  }
}

function hat(g, cx, tp, h) {
  g.lineWidth = 1;
  if (h === 1) {
    g.fillStyle = '#EF9F27'; g.strokeStyle = '#854F0B'; g.beginPath();
    [[-7, 1], [-7, -6], [-3.5, -2.5], [0, -8], [3.5, -2.5], [7, -6], [7, 1]].forEach(([a, b], k) => k ? g.lineTo(cx + a, tp + b) : g.moveTo(cx + a, tp + b));
    g.closePath(); g.fill(); g.stroke();
  } else if (h === 2) {
    g.fillStyle = '#7F77DD'; g.beginPath(); g.moveTo(cx - 5, tp + 2); g.lineTo(cx, tp - 11); g.lineTo(cx + 5, tp + 2); g.fill();
    g.fillStyle = '#FAC775'; g.beginPath(); g.arc(cx, tp - 12, 2, 0, 7); g.fill();
  } else if (h === 3) {
    g.fillStyle = '#ED93B1'; g.beginPath();
    g.moveTo(cx, tp); g.lineTo(cx - 7, tp - 5); g.lineTo(cx - 7, tp + 3); g.closePath();
    g.moveTo(cx, tp); g.lineTo(cx + 7, tp - 5); g.lineTo(cx + 7, tp + 3); g.closePath(); g.fill();
    g.fillStyle = '#D4537E'; g.beginPath(); g.arc(cx, tp, 2, 0, 7); g.fill();
  } else if (h === 4) {
    g.strokeStyle = '#3B6D11'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx, tp + 1); g.lineTo(cx, tp - 4); g.stroke();
    g.fillStyle = '#97C459'; g.beginPath(); g.ellipse(cx - 3.5, tp - 6, 4, 2, -0.5, 0, 7); g.ellipse(cx + 3.5, tp - 6, 4, 2, 0.5, 0, 7); g.fill();
  }
}

// 캐릭터 그리기. look = {type, eye, hat}, (x, y) = 바닥 중심
export function drawUnit(g, x, y, dir, s, ang, team, look, opt = {}) {
  const [col, dk, lt] = TEAM_COLORS[team], a = ang * Math.PI / 180, ty = look.type | 0;
  g.save();
  if (opt.alpha != null) g.globalAlpha = opt.alpha;
  g.translate(x, y + (opt.bob || 0)); g.scale(dir * s, s);
  const tube = (px, py, L, w, aa, cl) => { g.save(); g.translate(px, py); g.rotate(-aa); g.fillStyle = cl; g.beginPath(); g.roundRect(0, -w / 2, L, w, w / 2); g.fill(); g.restore(); };
  if (ty === 0) {
    tube(4, -20, 18, 6.5, a, '#444441');
    g.save(); g.translate(4, -20); g.rotate(-a); g.fillStyle = '#E24B4A'; g.fillRect(14, -3.25, 4, 6.5); g.restore();
    g.fillStyle = dk; g.beginPath(); g.roundRect(-17, -8, 34, 8, 4); g.fill();
    g.fillStyle = '#2C2C2A'; [-11, -4, 3, 10].forEach(wx => { g.beginPath(); g.arc(wx, -4, 2, 0, 7); g.fill(); });
    g.fillStyle = col; g.beginPath(); g.roundRect(-15, -18, 30, 11, 4); g.fill(); g.fillStyle = dk; g.fillRect(-15, -12, 30, 2);
    g.fillStyle = lt; g.strokeStyle = dk; g.lineWidth = 1.5; g.beginPath(); g.arc(-3, -24, 10, 0, 7); g.fill(); g.stroke();
    eyes(g, 0, -25, look.eye | 0, opt.dead); hat(g, -3, -34, look.hat | 0);
  } else if (ty === 1) {
    [-0.22, 0, 0.22].forEach(o => tube(-3, -20, 13, 3.6, a + o, '#5F5E5A'));
    g.fillStyle = dk;
    for (const th of [100, 125, 150, 175, 200, 225]) {
      const r = th * Math.PI / 180, r1 = (th - 12) * Math.PI / 180, r2 = (th + 12) * Math.PI / 180;
      g.beginPath(); g.moveTo(Math.cos(r1) * 15, -12 - Math.sin(r1) * 10); g.lineTo(Math.cos(r) * 25, -12 - Math.sin(r) * 19); g.lineTo(Math.cos(r2) * 15, -12 - Math.sin(r2) * 10); g.fill();
    }
    g.fillStyle = dk; g.beginPath(); g.ellipse(-8, -1.5, 4, 2, 0, 0, 7); g.ellipse(7, -1.5, 4, 2, 0, 0, 7); g.fill();
    g.fillStyle = col; g.strokeStyle = dk; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, -12, 17, 11, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = lt; g.beginPath(); g.ellipse(9, -10, 7.5, 6.5, 0, 0, 7); g.fill();
    g.fillStyle = '#2C2C2A'; g.beginPath(); g.arc(16.5, -11, 2, 0, 7); g.fill();
    eyes(g, 8, -15, look.eye | 0, opt.dead); hat(g, 3, -23, look.hat | 0);
  } else if (ty === 3) {
    // 두더: 등에 드릴 대포를 멘 두더지, 안전모와 헤드램프
    g.save(); g.translate(-2, -22); g.rotate(-a);
    g.fillStyle = '#5F5E5A'; g.beginPath(); g.roundRect(0, -4, 13, 8, 2.5); g.fill();
    g.fillStyle = '#B4B2A9'; g.beginPath(); g.moveTo(12, -6); g.lineTo(24, 0); g.lineTo(12, 6); g.fill();
    g.strokeStyle = '#5F5E5A'; g.lineWidth = 1.2; g.beginPath();
    g.moveTo(14, -5); g.lineTo(16, 4.4); g.moveTo(17.5, -3.4); g.lineTo(19.2, 2.8); g.moveTo(21, -1.6); g.lineTo(22, 1.2); g.stroke();
    g.restore();
    g.fillStyle = dk; [[-9, -1], [-1, -1], [7, -1]].forEach(([fx, fy]) => { g.beginPath(); g.ellipse(fx, fy, 4, 2, 0, 0, 7); g.fill(); });
    g.fillStyle = col; g.strokeStyle = dk; g.lineWidth = 1.5; g.beginPath(); g.ellipse(-1, -12, 15, 11, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = lt; g.beginPath(); g.ellipse(7, -9, 7, 6.5, 0, 0, 7); g.fill();
    g.fillStyle = '#ED93B1'; g.beginPath(); g.arc(15, -10, 3.2, 0, 7); g.fill();
    g.fillStyle = '#F1EFE8'; g.strokeStyle = '#888780'; g.lineWidth = 0.8;   // 앞발 발톱
    for (const cx of [10, 13]) { g.beginPath(); g.moveTo(cx, -2); g.lineTo(cx + 2.5, 1); g.lineTo(cx + 4, -2); g.fill(); g.stroke(); }
    g.fillStyle = '#EF9F27'; g.beginPath(); g.arc(1, -20, 9, Math.PI, 0); g.fill();      // 안전모
    g.fillStyle = '#BA7517'; g.fillRect(-9, -21, 20, 2.5);
    g.fillStyle = '#FAEEDA'; g.beginPath(); g.arc(9, -24, 2.3, 0, 7); g.fill();          // 램프
    eyes(g, 7, -15, look.eye | 0, opt.dead); hat(g, 1, -29, look.hat | 0);
  } else {
    g.fillStyle = '#2C2C2A'; [-8, 8].forEach(wx => { g.beginPath(); g.arc(wx, -4.5, 4.5, 0, 7); g.fill(); });
    g.fillStyle = '#B4B2A9'; [-8, 8].forEach(wx => { g.beginPath(); g.arc(wx, -4.5, 1.5, 0, 7); g.fill(); });
    g.strokeStyle = dk; g.lineWidth = 2; g.beginPath(); g.moveTo(-8, -5); g.lineTo(-3, -12); g.moveTo(8, -5); g.lineTo(3, -12); g.stroke();
    g.fillStyle = dk; g.beginPath(); g.moveTo(-10, -16); g.lineTo(-21, -22); g.lineTo(-18, -12); g.fill();
    g.fillStyle = col; g.strokeStyle = dk; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, -14, 12, 7, 0, 0, 7); g.fill(); g.stroke();
    g.strokeStyle = col; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(5, -18); g.lineTo(8, -30); g.stroke(); g.lineCap = 'butt';
    tube(8, -32, 24, 3, a, '#BA7517');
    g.fillStyle = lt; g.strokeStyle = dk; g.lineWidth = 1.5; g.beginPath(); g.arc(8, -32, 7, 0, 7); g.fill(); g.stroke();
    eyes(g, 8, -33, look.eye | 0, opt.dead); hat(g, 8, -39, look.hat | 0);
  }
  g.restore();
}

// 캐릭터 미리보기 캔버스 (카드용)
export function drawPreview(canvas, team, look, ang = 40) {
  const g = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;   // 화면에 안 보이는 중이면 나중에 다시 그림
  canvas.width = w * dpr; canvas.height = h * dpr;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  const s = Math.min(h / 58, w / 52);
  drawUnit(g, w / 2 - 2 * s, h - 4, 1, s, ang, team, look);
}

function missile(g, s, frame) {
  const t = TYPES[s.type], sc = t.ms;
  g.save(); g.translate(s.x, s.y); g.rotate(Math.atan2(s.vy, s.vx)); g.scale(sc, sc);
  if (t.digger) {   // 드릴 모양 미사일 (돌아가는 줄무늬)
    g.fillStyle = '#EF9F27'; g.beginPath(); g.moveTo(-9, -2.5); g.lineTo(-(frame % 6 < 3 ? 16 : 13), 0); g.lineTo(-9, 2.5); g.fill();
    g.fillStyle = '#2C2C2A'; g.beginPath(); g.moveTo(-9, -3.5); g.lineTo(-13, -8); g.lineTo(-4, -3.5); g.moveTo(-9, 3.5); g.lineTo(-13, 8); g.lineTo(-4, 3.5); g.fill();
    g.fillStyle = t.mb; g.beginPath(); g.roundRect(-9, -4, 12, 8, 3); g.fill();
    g.fillStyle = t.mt; g.beginPath(); g.moveTo(3, -5); g.lineTo(15, 0); g.lineTo(3, 5); g.fill();
    g.strokeStyle = '#5F5E5A'; g.lineWidth = 1.2; const o = (frame % 4) * 1.2;
    g.beginPath(); for (const k of [0, 3.5, 7]) { g.moveTo(4 + k + o * 0.3, -4 + (k + o) * 0.33); g.lineTo(5 + k + o * 0.3, 4 - (k + o) * 0.33); } g.stroke();
    g.restore();
    return;
  }
  const fl = (frame % 6 < 3) ? 16 : 13;
  g.fillStyle = '#EF9F27'; g.beginPath(); g.moveTo(-9, -2.5); g.lineTo(-fl, 0); g.lineTo(-9, 2.5); g.fill();
  g.fillStyle = '#FAC775'; g.beginPath(); g.moveTo(-9, -1.2); g.lineTo(-12, 0); g.lineTo(-9, 1.2); g.fill();
  g.fillStyle = '#2C2C2A'; g.beginPath();
  g.moveTo(-9, -3.5); g.lineTo(-13, -8); g.lineTo(-4, -3.5); g.moveTo(-9, 3.5); g.lineTo(-13, 8); g.lineTo(-4, 3.5); g.fill();
  g.fillStyle = t.mb; g.beginPath(); g.roundRect(-9, -3.5, 17, 7, 3.5); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-6, -2.5, 10, 1.5);
  g.fillStyle = t.mt; g.beginPath(); g.moveTo(7, -3.5); g.quadraticCurveTo(14, 0, 7, 3.5); g.fill();
  g.restore();
}

const CLOUDS = [[80, 46, 1], [330, 84, .7], [560, 36, .9], [780, 72, .8], [1000, 50, 1.1]];
const MINI = { x: VW - 236, y: 8, w: 228, h: 56 };

export class Renderer {
  constructor(canvas, battle) {
    this.canvas = canvas;
    this.g = canvas.getContext('2d');
    this.b = battle;
    this.camX = 0;
    this.manual = false;
    this.myIdx = -1;          // 내 캐릭터 번호 (표시용)
    this.oc = document.createElement('canvas');
    this.oc.width = battle.W; this.oc.height = VH;
    this.octx = this.oc.getContext('2d');
    this.img = this.octx.createImageData(battle.W, VH);
    this.paint(0, battle.W - 1);
    this.resize();
    const p = battle.cur;
    this.camX = this.clampCam(p.x - VW / 2);
  }

  resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = this.canvas.clientWidth || VW;
    this.scale = (w / VW) * dpr;
    this.canvas.width = Math.round(VW * this.scale);
    this.canvas.height = Math.round(VH * this.scale);
  }

  clampCam(x) { return Math.max(0, Math.min(this.b.W - VW, x)); }

  // 지형 색칠 (x0~x1 세로줄만 다시 칠함)
  paint(x0, x1) {
    const b = this.b, M = b.map, W = b.W, mask = b.mask, d = this.img.data;
    const cT = hex(M.top), cB = hex(M.body), cP = hex(M.pat), cE = hex(M.edge);
    const m = (x, y) => x < 0 || x >= W || y >= VH ? 1 : y < 0 ? 0 : mask[y * W + x];
    for (let x = x0; x <= x1; x++) {
      let run = 0;
      for (let y = 0; y < VH; y++) {
        const i = y * W + x, o = i * 4;
        if (!mask[i]) { run = 0; d[o + 3] = 0; continue; }
        run++;
        let col;
        if (!m(x - 1, y) || !m(x + 1, y) || !m(x, y - 1) || !m(x, y + 1) || !m(x - 2, y) || !m(x + 2, y) || !m(x, y - 2) || !m(x, y + 2)) col = cE;
        else if (run <= 8) col = cT;
        else { const off = (Math.floor(y / 12) % 2) * 8; col = ((x + off) % 16 < 4 && y % 12 < 3) ? cP : cB; }
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
    }
    this.octx.putImageData(this.img, 0, 0, x0, 0, x1 - x0 + 1, VH);
  }

  followCamera() {
    const b = this.b;
    if (b.dirty) { this.paint(b.dirty[0], b.dirty[1]); b.dirty = null; }
    if (this.manual) return;
    const tx = (b.shots.length ? b.shots.reduce((a, s) => a + s.x, 0) / b.shots.length
      : b.fx.length ? b.fx[b.fx.length - 1].x : b.cur.x) - VW / 2;
    this.camX += (tx - this.camX) * (b.shots.length ? 0.12 : 0.07);
    this.camX = this.clampCam(this.camX);
  }

  pan(dx) { this.manual = true; this.camX = this.clampCam(this.camX + dx); }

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
    g.strokeStyle = 'rgba(90,90,85,.6)'; g.lineWidth = 1.2; g.beginPath();
    if (dir > 0) g.arc(cx, cy, R, -Math.PI / 2, 0); else g.arc(cx, cy, R, Math.PI, Math.PI * 1.5);
    g.stroke();
    for (let d = 0; d <= 90; d += 15) {
      const a = d * P; g.beginPath();
      g.moveTo(cx + Math.cos(a) * (R - 5) * dir, cy - Math.sin(a) * (R - 5)); g.lineTo(cx + Math.cos(a) * R * dir, cy - Math.sin(a) * R); g.stroke();
    }
    if (p.la != null) {
      const a = p.la * P; g.setLineDash([3, 3]); g.strokeStyle = 'rgba(90,90,85,.85)'; g.beginPath();
      g.moveTo(cx + Math.cos(a) * 28 * dir, cy - Math.sin(a) * 28); g.lineTo(cx + Math.cos(a) * (R + 4) * dir, cy - Math.sin(a) * (R + 4)); g.stroke(); g.setLineDash([]);
    }
    const a = p.ang * P; g.strokeStyle = dk; g.lineWidth = 2.5; g.beginPath();
    g.moveTo(cx + Math.cos(a) * 28 * dir, cy - Math.sin(a) * 28); g.lineTo(cx + Math.cos(a) * (R + 6) * dir, cy - Math.sin(a) * (R + 6)); g.stroke();
    g.fillStyle = dk; g.beginPath(); g.arc(cx + Math.cos(a) * (R + 6) * dir, cy - Math.sin(a) * (R + 6), 3, 0, 7); g.fill();
    g.font = '600 13px sans-serif'; g.textAlign = 'center'; g.fillText(p.ang + '°', cx, cy - R - 12);
  }

  draw() {
    const g = this.g, b = this.b, M = b.map;
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    g.fillStyle = M.sky; g.fillRect(0, 0, VW, VH);
    g.fillStyle = 'rgba(255,255,255,.85)';
    for (const [x, y, s] of CLOUDS) {
      const sx = ((x - this.camX * 0.3) % 1150 + 1150) % 1150 - 150;
      g.beginPath(); g.arc(sx, y, 16 * s, 0, 7); g.arc(sx + 18 * s, y - 6 * s, 20 * s, 0, 7); g.arc(sx + 38 * s, y, 15 * s, 0, 7); g.fill();
    }
    g.save();
    g.translate(-this.camX, 0);
    g.imageSmoothingEnabled = false;
    g.drawImage(this.oc, 0, 0);
    g.imageSmoothingEnabled = true;
    g.fillStyle = 'rgba(44,44,42,.18)'; g.fillRect(0, VH - 6, b.W, 6);

    const cur = b.cur;
    for (const p of b.players) {
      if (p.fell || p.absent) continue;
      if (p.x < this.camX - 60 || p.x > this.camX + VW + 60) continue;
      const moving = p === cur && b.moving && b.phase === 'aim';
      drawUnit(g, p.x, p.y, b.dir(p), 1, p.ang, p.team, p, { alpha: p.dead ? 0.45 : 1, dead: p.dead, bob: moving ? (b.frame % 8 < 4 ? -1 : 0) : 0 });
      if (moving) { g.fillStyle = 'rgba(180,178,169,.7)'; g.beginPath(); g.arc(p.x - b.moving * 16, p.y - 3, 3 + (b.frame % 6) / 2, 0, 7); g.fill(); }
      // 체력 막대와 이름
      if (!p.dead) {
        g.fillStyle = 'rgba(44,44,42,.45)'; g.fillRect(p.x - 17, p.y + 4, 34, 5);
        const hr = p.hp / MAX_HP; g.fillStyle = hr > 0.5 ? '#1D9E75' : hr > 0.25 ? '#EF9F27' : '#E24B4A'; g.fillRect(p.x - 16, p.y + 5, 32 * hr, 3);
      }
      g.font = (p.idx === this.myIdx ? '700 ' : '600 ') + '12px sans-serif'; g.textAlign = 'center';
      g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineJoin = 'round';
      const ny = Math.min(VH - 4, p.y + 21);
      g.strokeText(p.name, p.x, ny);
      g.fillStyle = TEAM_COLORS[p.team][1];
      g.fillText(p.name, p.x, ny);
      if (p === cur && b.phase === 'aim' && !p.dead) {
        this.guide(p);
        // 차례 표시 화살표
        const by = p.y - TYPES[p.type].h - 62 - (b.frame % 30 < 15 ? 0 : 3);
        g.fillStyle = TEAM_COLORS[p.team][0];
        g.beginPath(); g.moveTo(p.x - 7, by); g.lineTo(p.x + 7, by); g.lineTo(p.x, by + 9); g.fill();
      }
    }
    for (const s of b.shots) {
      const n = s.tr.length;
      s.tr.forEach((pt, k) => {
        const f = (k + 1) / n; g.fillStyle = 'rgba(136,135,128,' + (f * 0.5) + ')';
        g.beginPath(); g.arc(pt[0], pt[1], (1.5 + f * 3) * TYPES[s.type].ms + 0.8, 0, 7); g.fill();
      });
    }
    for (const s of b.shots) {
      missile(g, s, b.frame);
      if (s.y < 0) { // 화면 위로 올라간 미사일 위치 표시
        g.fillStyle = 'rgba(44,44,42,.7)'; g.beginPath(); g.moveTo(s.x, 3); g.lineTo(s.x - 6, 13); g.lineTo(s.x + 6, 13); g.fill();
        g.font = '11px sans-serif'; g.textAlign = 'center'; g.fillText(Math.round(-s.y) + '', s.x, 25);
      }
    }
    for (const d of b.debris) {
      g.fillStyle = b.map.edge; g.globalAlpha = Math.min(1, d.t / 12);
      g.fillRect(d.x - 2, d.y - 2, 4, 4);
    }
    g.globalAlpha = 1;
    for (const f of b.fx) {
      const k = f.t / 18;
      g.fillStyle = 'rgba(239,159,39,' + k + ')'; g.beginPath(); g.arc(f.x, f.y, f.r * (1.2 - k * 0.4), 0, 7); g.fill();
      g.fillStyle = 'rgba(250,199,117,' + k + ')'; g.beginPath(); g.arc(f.x, f.y, f.r * 0.55, 0, 7); g.fill();
    }
    g.font = '700 15px sans-serif'; g.textAlign = 'center';
    for (const p of b.pops) {
      g.fillStyle = 'rgba(163,45,45,' + Math.min(1, p.t / 20) + ')';
      g.fillText(p.txt, p.x, p.y - (60 - p.t) * 0.6);
    }
    g.restore();
    this.mini();
    // 화면 밖에 있는 현재 차례 플레이어 방향 표시
    if (cur && (cur.x < this.camX || cur.x > this.camX + VW) && !b.shots.length) {
      const left = cur.x < this.camX;
      g.fillStyle = TEAM_COLORS[cur.team][0];
      g.beginPath();
      if (left) { g.moveTo(8, VH / 2); g.lineTo(20, VH / 2 - 9); g.lineTo(20, VH / 2 + 9); }
      else { g.moveTo(VW - 8, VH / 2); g.lineTo(VW - 20, VH / 2 - 9); g.lineTo(VW - 20, VH / 2 + 9); }
      g.fill();
    }
  }

  mini() {
    const g = this.g, b = this.b, { x: mx, y: my, w: mw, h: mh } = MINI, s = mw / b.W;
    g.fillStyle = 'rgba(255,255,255,.82)'; g.beginPath(); g.roundRect(mx, my, mw, mh, 6); g.fill();
    g.drawImage(this.oc, mx, my, mw, mh);
    g.strokeStyle = '#444441'; g.lineWidth = 1; g.strokeRect(mx + this.camX * s, my + 1, VW * s, mh - 2);
    for (const p of b.players) {
      if (p.fell || p.absent || p.dead) continue;
      g.fillStyle = TEAM_COLORS[p.team][0];
      g.beginPath(); g.arc(mx + p.x * s, my + Math.min(VH, p.y) / VH * mh - 2, p === b.cur ? 4.5 : 3.5, 0, 7); g.fill();
      if (p.idx === this.myIdx) { g.strokeStyle = '#2C2C2A'; g.lineWidth = 1.2; g.stroke(); }
    }
    for (const sh of b.shots) { g.fillStyle = '#2C2C2A'; g.beginPath(); g.arc(mx + sh.x * s, my + Math.max(0, sh.y) / VH * mh, 2, 0, 7); g.fill(); }
  }
}
