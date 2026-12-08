// =====================================================================
// 포격 대작전 - Supabase 연결 (로그인, 랭킹, 실시간 대기실/방)
// =====================================================================
import { SUPABASE_URL, SUPABASE_ANON_KEY, EMAIL_DOMAIN } from './config.js';

export let sb = null;

export function configured() {
  return !!(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export async function initSupabase() {
  if (!configured()) return null;
  const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');
  sb = mod.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true },
    realtime: { params: { eventsPerSecond: 20 } },
  });
  return sb;
}

const emailOf = (no) => `s${no}@${EMAIL_DOMAIN}`;
const passOf = (no, name) => `${name.trim()}#${no}#pg`;

// 학번 + 이름으로 로그인. 처음이면 자동으로 가입.
export async function login(studentNo, name) {
  const email = emailOf(studentNo), password = passOf(studentNo, name);
  const r1 = await sb.auth.signInWithPassword({ email, password });
  if (!r1.error) return r1.data.user;
  if (!/invalid login credentials/i.test(r1.error.message)) throw new Error(r1.error.message);
  const r2 = await sb.auth.signUp({ email, password, options: { data: { student_no: studentNo, name: name.trim() } } });
  if (r2.error) {
    if (/already registered|already exists/i.test(r2.error.message))
      throw new Error('학번과 이름이 맞지 않아요. 처음 들어올 때 쓴 이름을 그대로 입력하세요.');
    throw new Error(r2.error.message);
  }
  if (!r2.data.session) throw new Error('Supabase 설정에서 이메일 확인(Confirm email)을 꺼야 해요. README를 확인해 주세요.');
  return r2.data.user;
}

export async function currentUser() {
  const { data } = await sb.auth.getSession();
  return data.session ? data.session.user : null;
}

export async function logout() { await sb.auth.signOut(); }

export async function fetchProfile(uid) {
  const { data, error } = await sb.from('pg_profiles').select('*').eq('id', uid).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new Error('프로필이 없어요. 선생님이 supabase/schema.sql 을 먼저 실행했는지 확인해 주세요.');
  return data;
}

export async function saveLook(uid, look) {
  const { error } = await sb.from('pg_profiles').update({ look }).eq('id', uid);
  if (error) console.warn('look save failed', error.message);
}

export async function fetchRanking(kind) {
  const col = kind === 'solo' ? 'solo_points' : 'team_points';
  const { data, error } = await sb.from('pg_profiles')
    .select('id,name,look,solo_points,solo_wins,solo_losses,team_points,team_games,team_wins,total_damage,total_kills')
    .order(col, { ascending: false }).order('total_damage', { ascending: false }).limit(200);
  if (error) throw new Error(error.message);
  return data;
}

export async function submitMatch(gameKey, mode, size, map, results) {
  const { data, error } = await sb.rpc('pg_submit_match', {
    p_game_key: gameKey, p_mode: mode, p_size: size, p_map: map,
    p_results: results.map(r => ({ uid: r.uid, team: r.team, win: r.win, damage: r.damage, kills: r.kills, friendly: r.friendly })),
  });
  if (error) throw new Error(error.message);
  return data;
}

// ------------------------------------------------------------ 방 목록 (데이터베이스)
export async function listRooms() {
  const { data, error } = await sb.from('pg_rooms_live').select('id,host,host_name,title,size,map,count,started').limit(60);
  if (error) throw new Error(/pg_rooms_live/.test(error.message) ? '방 목록 기능이 아직 설치되지 않았어요. 선생님이 supabase/update-rooms.sql 을 실행해야 해요.' : error.message);
  return data;
}

export async function findRoom(id) {
  const { data, error } = await sb.from('pg_rooms_live').select('id,host,host_name,title,size,map,count,started').eq('id', id).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}

export async function upsertRoom(r) {
  const { error } = await sb.rpc('pg_room_upsert', { p_id: r.id, p_title: r.title, p_size: r.size, p_map: r.map, p_count: r.count, p_started: r.started });
  if (error) { console.warn('room upsert failed', error.message); return error.message; }
  return null;
}

export async function closeRoom(id) {
  const { error } = await sb.rpc('pg_room_close', { p_id: id });
  if (error) console.warn('room close failed', error.message);
}

// ------------------------------------------------------------ 실시간 채널
class PresenceChannel {
  constructor(name, key, onSync, onMsg) {
    this.state = null;
    this.ch = sb.channel(name, { config: { presence: { key }, broadcast: { self: true, ack: false } } });
    this.ch.on('presence', { event: 'sync' }, () => onSync && onSync(this.members()));
    this.ch.on('broadcast', { event: 'msg' }, ({ payload }) => onMsg && onMsg(payload));
  }
  join(state) {
    this.state = state;
    return new Promise((resolve, reject) => {
      let done = false;
      this.ch.subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await this.ch.track(this.state);
          if (!done) { done = true; resolve(); }
        } else if ((status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') && !done) {
          done = true; reject(new Error('실시간 연결에 실패했어요 (' + status + ')'));
        }
      });
    });
  }
  members() {
    const st = this.ch.presenceState();
    return Object.values(st).map(a => a[0]).filter(Boolean).sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
  }
  update(partial) {
    this.state = { ...this.state, ...partial };
    return this.ch.track(this.state);
  }
  send(payload) {
    return this.ch.send({ type: 'broadcast', event: 'msg', payload });
  }
  leave() {
    try { sb.removeChannel(this.ch); } catch (e) { /* ignore */ }
  }
}

export function roomChannel(roomId, uid, onSync, onMsg) {
  return new PresenceChannel('pg-room-' + roomId, uid, onSync, onMsg);
}
