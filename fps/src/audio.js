// =====================================================================
// 효과음 (파일 없이 컴퓨터가 직접 만들어요)
// =====================================================================
let ctx = null, master = null, noiseBuf = null;
let volume = 0.6;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function setVolume(v) { volume = v; if (master) master.gain.value = v; }

function out(vol, pan) {
  const g = ctx.createGain(); g.gain.value = vol;
  if (ctx.createStereoPanner && pan) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(master); }
  else g.connect(master);
  return g;
}

function noise(dest, t, dur, f0, f1, q = 1, type = 'lowpass', a = 1) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q;
  f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f); f.connect(g); g.connect(dest);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}
function tone(dest, t, dur, f0, f1, type = 'sine', a = 0.5) {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
}

// dist: 소리 난 곳까지 거리(m), pan: -1(왼쪽)~1(오른쪽)
export function play(name, dist = 0, pan = 0) {
  if (!ctx || ctx.state !== 'running') return;
  const att = 1 / (1 + dist * 0.09);
  if (att < 0.03) return;
  const t = ctx.currentTime, o = out(att, pan);
  switch (name) {
    case 'rifle': noise(o, t, 0.16, 5000, 300, 0.8, 'lowpass', 0.9); tone(o, t, 0.08, 160, 50, 'square', 0.25); break;
    case 'pistol': noise(o, t, 0.12, 6000, 500, 0.7, 'lowpass', 0.7); tone(o, t, 0.06, 240, 80, 'square', 0.18); break;
    case 'sniper': noise(o, t, 0.55, 3500, 120, 0.6, 'lowpass', 1.2); tone(o, t, 0.3, 120, 35, 'sawtooth', 0.35); noise(o, t + 0.05, 0.6, 900, 100, 0.5, 'lowpass', 0.25); break;
    case 'shotgun': noise(o, t, 0.35, 2500, 100, 0.5, 'lowpass', 1.3); tone(o, t, 0.15, 110, 40, 'square', 0.35); break;
    case 'pump': noise(o, t, 0.06, 2000, 800, 1, 'bandpass', 0.3); noise(o, t + 0.14, 0.06, 1500, 600, 1, 'bandpass', 0.3); break;
    case 'crossbow': tone(o, t, 0.12, 300, 90, 'triangle', 0.4); noise(o, t, 0.15, 4000, 1500, 2, 'bandpass', 0.25); break;
    case 'marksman': noise(o, t, 0.3, 4000, 200, 0.7, 'lowpass', 1.0); tone(o, t, 0.15, 150, 45, 'square', 0.3); break;
    case 'heal': [660, 880, 1100].forEach((f, i) => tone(o, t + i * 0.07, 0.12, f, f, 'sine', 0.2)); break;
    case 'bolt': tone(o, t, 0.04, 900, 600, 'square', 0.12); tone(o, t + 0.25, 0.05, 700, 500, 'square', 0.12); break;
    case 'knife': noise(o, t, 0.18, 3000, 9000, 2, 'bandpass', 0.35); break;
    case 'stab': noise(o, t, 0.1, 600, 200, 1, 'lowpass', 0.6); break;
    case 'reload': tone(o, t, 0.03, 1200, 800, 'square', 0.12); tone(o, t + 0.35, 0.04, 900, 700, 'square', 0.14); tone(o, t + 0.8, 0.05, 1500, 1100, 'square', 0.12); break;
    case 'empty': tone(o, t, 0.03, 1800, 1500, 'square', 0.1); break;
    case 'switch': tone(o, t, 0.04, 700, 900, 'triangle', 0.1); break;
    case 'step': noise(o, t, 0.08, 700, 150, 1, 'lowpass', 0.45); break;
    case 'jump': noise(o, t, 0.1, 500, 120, 1, 'lowpass', 0.4); break;
    case 'hit': tone(o, t, 0.06, 1400, 1100, 'triangle', 0.25); break;
    case 'head': tone(o, t, 0.12, 2200, 2000, 'sine', 0.35); tone(o, t, 0.15, 3300, 3100, 'sine', 0.15); break;
    case 'hurt': noise(o, t, 0.15, 400, 150, 1, 'lowpass', 0.7); tone(o, t, 0.12, 180, 90, 'sine', 0.3); break;
    case 'kill': tone(o, t, 0.08, 880, 880, 'triangle', 0.25); tone(o, t + 0.08, 0.14, 1320, 1320, 'triangle', 0.25); break;
    case 'nade': tone(o, t, 0.05, 500, 300, 'triangle', 0.15); break;
    case 'pop': noise(o, t, 0.5, 2200, 80, 0.6, 'lowpass', 1.0); tone(o, t, 0.3, 140, 40, 'sine', 0.5); break;
    case 'boom': noise(o, t, 1.1, 1800, 60, 0.5, 'lowpass', 1.4); tone(o, t, 0.6, 90, 30, 'sine', 0.8); break;
    case 'pick': tone(o, t, 0.05, 600, 900, 'triangle', 0.18); tone(o, t + 0.07, 0.05, 900, 1200, 'triangle', 0.18); break;
    case 'spawn': tone(o, t, 0.2, 400, 800, 'sine', 0.18); break;
    case 'win': [523, 659, 784, 1046].forEach((f, i) => tone(o, t + i * 0.13, 0.3, f, f, 'triangle', 0.25)); break;
    case 'lose': [392, 330, 262].forEach((f, i) => tone(o, t + i * 0.18, 0.35, f, f * 0.98, 'triangle', 0.22)); break;
  }
}
