// =====================================================================
// 포격 대작전 - 컴퓨터 상대 (연습 모드)
// 여러 각도와 힘을 미리 계산해 보고 가장 가까이 떨어지는 값을 고른 뒤,
// 난이도에 따라 일부러 오차를 섞어요.
// =====================================================================
import { TYPES } from './engine.js';

export const AI_LEVELS = {
  easy:   { name: '쉬움',   angNoise: 7, powNoise: 9,   learn: 0.85, think: 1400 },
  normal: { name: '보통',   angNoise: 3, powNoise: 4.5, learn: 0.7,  think: 1100 },
  hard:   { name: '어려움', angNoise: 1, powNoise: 1.4, learn: 0.6,  think: 800 },
};

export class AiPlayer {
  constructor(level = 'normal') {
    this.level = AI_LEVELS[level] ? level : 'normal';
    this.miss = 1;            // 같은 상대를 계속 쏠수록 오차가 줄어듦 (연습할수록 잘 맞힘)
    this.lastTarget = null;
  }

  // 이번 차례에 쏠 각도와 힘 정하기
  plan(b, me) {
    const L = AI_LEVELS[this.level];
    const enemies = b.players.filter(q => q.team !== me.team && b.alive(q));
    if (!enemies.length) return { ang: 45, power: 50 };
    const tgt = enemies.reduce((a, q) => Math.abs(q.x - me.x) < Math.abs(a.x - me.x) ? q : a);
    if (this.lastTarget !== tgt) { this.miss = 1; this.lastTarget = tgt; }
    const tx = tgt.x, ty = tgt.y - TYPES[tgt.type].h / 2, R = TYPES[me.type].R;
    let best = null;
    for (let ang = 15; ang <= 80; ang += 5) {
      for (let pw = 15; pw <= 100; pw += 1.5) {
        const r = b.predict(me, ang, pw);
        let score = r.hit === tgt ? 0 : Math.hypot(r.x - tx, (r.y - ty) * 0.7);
        if (r.out && r.hit !== tgt) score += 400;
        if (Math.hypot(r.x - me.x, r.y - (me.y - 15)) < R + 25) score += 2000;   // 내 발밑에 떨어지면 안 됨
        score += Math.abs(ang - 50) * 0.15;                                       // 비슷하면 보기 좋은 각도
        if (!best || score < best.score) best = { ang, power: pw, score };
      }
    }
    const rnd = () => (Math.random() * 2 - 1);
    const k = this.miss;
    this.miss = Math.max(0.35, this.miss * L.learn);
    return {
      ang: Math.max(5, Math.min(85, Math.round(best.ang + rnd() * L.angNoise * k))),
      power: Math.max(5, Math.min(100, best.power + rnd() * L.powNoise * k)),
    };
  }
}
