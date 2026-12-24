// =====================================================================
// Supabase: 로그인(포격 대작전과 같은 계정), 랭킹, 방 목록
// =====================================================================
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY, EMAIL_DOMAIN } from './config.js';

export let sb = null;
export const configured = () => !!(SUPABASE_URL && SUPABASE_ANON_KEY);

export function initSupabase() {
  if (!configured()) return null;
  sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, storageKey: 'fps-auth' },
    realtime: { params: { eventsPerSecond: 30 } },
  });
  return sb;
}

const emailOf = (no) => `s${no}@${EMAIL_DOMAIN}`;
const passOf = (no, name) => `${name.trim()}#${no}#pg`;

export async function login(no, name) {
  const email = emailOf(no), password = passOf(no, name);
  const r1 = await sb.auth.signInWithPassword({ email, password });
  if (!r1.error) return r1.data.user;
  if (!/invalid login credentials/i.test(r1.error.message)) throw new Error(r1.error.message);
  const r2 = await sb.auth.signUp({ email, password, options: { data: { student_no: no, name: name.trim() } } });
  if (r2.error) {
    if (/already registered|already exists/i.test(r2.error.message)) throw new Error('학번과 이름이 맞지 않아요. 처음 들어올 때 쓴 이름을 그대로 입력하세요.');
    throw new Error(r2.error.message);
  }
  if (!r2.data.session) throw new Error('Supabase에서 이메일 확인(Confirm email)을 꺼야 해요.');
  return r2.data.user;
}
export async function currentUser() { const { data } = await sb.auth.getSession(); return data.session ? data.session.user : null; }
export async function logout() { await sb.auth.signOut(); }

export async function fetchProfile(uid) {
  const { data, error } = await sb.from('pg_profiles').select('id,student_no,name').eq('id', uid).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('프로필이 없어요. 선생님이 포격 대작전의 schema.sql 을 먼저 실행했는지 확인해 주세요.');
  const st = await sb.from('fps_stats').select('*').eq('id', uid).maybeSingle();
  if (st.error) throw new Error(/fps_stats/.test(st.error.message) ? '총격전 데이터베이스가 아직 없어요. 선생님이 supabase/fps-schema.sql 을 실행해야 해요.' : st.error.message);
  return { ...data, stats: st.data || { points: 0, games: 0, wins: 0, kills: 0, deaths: 0, headshots: 0 } };
}

export async function fetchRanking() {
  const { data, error } = await sb.from('fps_ranking').select('*').limit(200);
  if (error) throw new Error(error.message);
  return data;
}

export async function submitMatch(gameKey, map, size, results) {
  const { data, error } = await sb.rpc('fps_submit_match', { p_game_key: gameKey, p_map: map, p_size: size, p_results: results });
  if (error) throw new Error(error.message);
  return data;
}

// ------------------------------------------------------------ 방 목록
const ROOM_COLS = 'id,host,host_name,title,size,map,target,count,started';
export async function listRooms() {
  const { data, error } = await sb.from('fps_rooms_live').select(ROOM_COLS).limit(60);
  if (error) throw new Error(/fps_rooms/.test(error.message) ? '방 목록 기능이 없어요. 선생님이 supabase/fps-schema.sql 을 실행해야 해요.' : error.message);
  return data;
}
export async function findRoom(id) {
  const { data, error } = await sb.from('fps_rooms_live').select(ROOM_COLS).eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
export async function upsertRoom(r) {
  const { error } = await sb.rpc('fps_room_upsert', { p_id: r.id, p_title: r.title, p_size: r.size, p_map: r.map, p_target: r.target, p_count: r.count, p_started: r.started });
  return error ? error.message : null;
}
export async function closeRoom(id) { try { await sb.rpc('fps_room_close', { p_id: id }); } catch (e) { /* ignore */ } }
