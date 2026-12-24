// 선생님 설정(js/config.js 의 window.FPS_CONFIG)을 읽어요.
const C = (typeof window !== 'undefined' && window.FPS_CONFIG) || {};
export const SUPABASE_URL = (C.SUPABASE_URL || '').trim();
export const SUPABASE_ANON_KEY = (C.SUPABASE_ANON_KEY || '').trim();
export const EMAIL_DOMAIN = C.EMAIL_DOMAIN || 'pogyeok-game.com';   // 포격 대작전과 같은 계정을 써요
export const STUDENT_NO_PATTERN = C.STUDENT_NO_PATTERN || '^\\d{4,6}$';
export const RESPAWN_SECONDS = C.RESPAWN_SECONDS ?? 4;
export const ICE_SERVERS = C.ICE_SERVERS || [{ urls: 'stun:stun.l.google.com:19302' }];
export const VERSION = '2026-12-24';
