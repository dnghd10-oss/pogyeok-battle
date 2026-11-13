// js/config.js(선생님이 수정하는 파일)에서 설정값을 읽어 옴
const C = (typeof window !== 'undefined' && window.PG_CONFIG) || {};
export const SUPABASE_URL = (C.SUPABASE_URL || '').trim();
export const SUPABASE_ANON_KEY = (C.SUPABASE_ANON_KEY || '').trim();
export const EMAIL_DOMAIN = C.EMAIL_DOMAIN || 'pogyeok-game.com';
export const STUDENT_NO_PATTERN = new RegExp(C.STUDENT_NO_PATTERN || '^\\d{4,6}$');
export const CFG_MAX_HP = +C.MAX_HP || 100;
export const CFG_TURN_SECONDS = +C.TURN_SECONDS || 30;
export const CFG_FUEL = +C.FUEL || 70;
export const CFG_MISSILE_SPEED = +C.MISSILE_SPEED || 2;
