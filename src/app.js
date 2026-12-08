// =====================================================================
// 포격 대작전 - 화면 흐름 (로그인, 대기실, 방, 게임, 결과, 랭킹, 연습 모드)
// =====================================================================
import { Battle, VW, FUEL, TURN_SECONDS, MAX_HP, TYPES, EYES, HATS, MAPS, TEAM_NAMES, randomWind, soloTier, teamTier, teamDelta } from './engine.js';
import { Renderer, drawPreview } from './render.js';
import * as net from './net.js';
import { AiPlayer, AI_LEVELS } from './ai.js';
import { STUDENT_NO_PATTERN } from './config.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAP_KEYS = Object.keys(MAPS);
const windSpan = () => 3 + (Math.random() < 0.5 ? 0 : 1);   // 바람이 유지되는 차례 수 (3~4)
const sizeLabel = (n) => n + ':' + n + (n === 1 ? ' 개인전' : ' 팀전');
const mapLabel = (k) => k === 'random' ? '랜덤' : MAPS[k].name;

const S = {
  online: false,      // Supabase 설정 여부
  me: null,           // { uid, profile }
  look: { type: 0, eye: 1, hat: 0 },
  rooms: [],          // 대기실 방 목록 (데이터베이스에서 읽음)
  lobbyTimer: null,
  room: null,
  game: null,
  practiceCfg: { vs: 'ai', level: 'normal', size: 1, map: 'random', looks: [{ type: 0, eye: 1, hat: 1 }, { type: 2, eye: 3, hat: 4 }] },
};

// ------------------------------------------------------------ 공통 UI
function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'scr-' + id));
  window.scrollTo(0, 0);
  // 대기실에 있을 때만 4초마다 방 목록 새로 읽기
  clearInterval(S.lobbyTimer); S.lobbyTimer = null;
  if (id === 'lobby' && S.online && S.me) S.lobbyTimer = setInterval(loadRooms, 4000);
}

let toastTimer = null;
function toast(msg, ms = 2600) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), ms);
}

function seg(el, value, onChange) {
  const btns = [...el.querySelectorAll('button')];
  const set = (v) => btns.forEach(b => b.classList.toggle('on', b.dataset.v === String(v)));
  set(value);
  btns.forEach(b => b.onclick = () => { set(b.dataset.v); onChange && onChange(b.dataset.v); });
  return set;
}

// 캐릭터 고르기 (카드 3장 + 눈/모자)
function buildPicker(container, team, look, onChange) {
  container.innerHTML = '';
  const wrap = document.createElement('div'); wrap.className = 'picker';
  TYPES.forEach((t, k) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'ccard' + (look.type === k ? ' on' : '');
    card.innerHTML = `<canvas></canvas><b>${t.name} · ${t.role}</b><div class="small muted">${t.desc}</div>`;
    card.onclick = () => { look.type = k; onChange(look); buildPicker(container, team, look, onChange); };
    wrap.appendChild(card);
    requestAnimationFrame(() => drawPreview(card.querySelector('canvas'), team, { ...look, type: k }));
  });
  const opts = document.createElement('div'); opts.className = 'picker-opts';
  const eb = document.createElement('button'); eb.type = 'button'; eb.className = 'btn'; eb.textContent = '눈: ' + EYES[look.eye];
  eb.onclick = () => { look.eye = (look.eye + 1) % EYES.length; onChange(look); buildPicker(container, team, look, onChange); };
  const hb = document.createElement('button'); hb.type = 'button'; hb.className = 'btn'; hb.textContent = '모자: ' + HATS[look.hat];
  hb.onclick = () => { look.hat = (look.hat + 1) % HATS.length; onChange(look); buildPicker(container, team, look, onChange); };
  opts.append(eb, hb);
  wrap.appendChild(opts);
  container.appendChild(wrap);
}

document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));

function go(where) {
  if (where === 'lobby') return enterLobby();
  if (where === 'char') return openChar();
  if (where === 'rank') return openRank();
  if (where === 'practice') return openPractice();
}

// ------------------------------------------------------------ 시작
async function boot() {
  S.online = net.configured();
  if (!S.online) { show('setup'); return; }
  try {
    await net.initSupabase();
  } catch (e) {
    $('login-err').textContent = 'Supabase 라이브러리를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.';
    show('login'); return;
  }
  const user = await net.currentUser();
  if (user) { S.me = { uid: user.id }; enterLobby(); }
  else show('login');
}

$('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const no = $('in-no').value.trim(), name = $('in-name').value.trim();
  $('login-err').textContent = '';
  if (!STUDENT_NO_PATTERN.test(no)) { $('login-err').textContent = '학번을 숫자로 정확히 입력해 주세요.'; return; }
  if (name.length < 2) { $('login-err').textContent = '이름을 입력해 주세요.'; return; }
  $('btn-login').disabled = true;
  try {
    const user = await net.login(no, name);
    S.me = { uid: user.id };
    await enterLobby();
  } catch (err) {
    $('login-err').textContent = err.message;
  } finally { $('btn-login').disabled = false; }
});

$('btn-logout').onclick = async () => {
  clearInterval(S.lobbyTimer); S.lobbyTimer = null;
  await net.logout();
  S.me = null;
  show('login');
};

// ------------------------------------------------------------ 대기실
async function refreshProfile() {
  S.me.profile = await net.fetchProfile(S.me.uid);
  const lk = S.me.profile.look || {};
  S.look = { type: lk.type | 0, eye: lk.eye ?? 1, hat: lk.hat | 0 };
}

function renderMe() {
  const p = S.me.profile;
  $('me-name').textContent = p.name + ' (' + p.student_no + ')';
  $('me-score').innerHTML = `개인전 <span class="tier ${soloTier(p.solo_points)}">${soloTier(p.solo_points)}</span> ${p.solo_points}점 · ` +
    `팀전 <span class="tier ${teamTier(p.team_points)}">${teamTier(p.team_points)}</span> ${p.team_points}점`;
  drawPreview($('me-face'), 0, S.look);
}

async function enterLobby() {
  if (!S.online) { show('setup'); return; }
  if (!S.me) { show('login'); return; }
  try { await refreshProfile(); } catch (e) { toast(e.message, 6000); $('login-err').textContent = e.message; show('login'); return; }
  show('lobby');
  renderMe();
  loadRooms();
}

let loadingRooms = false;
async function loadRooms() {
  if (loadingRooms || !S.me) return;
  loadingRooms = true;
  try { S.rooms = await net.listRooms(); S.roomsErr = null; }
  catch (e) { S.roomsErr = e.message; }
  finally { loadingRooms = false; }
  renderRooms();
}

$('btn-refresh').onclick = () => { loadRooms(); toast('방 목록을 새로 불러왔어요.', 1200); };
$('btn-code').onclick = () => joinByCode();
$('in-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') joinByCode(); });
async function joinByCode() {
  const code = $('in-code').value.trim().toLowerCase();
  if (!code) { toast('방 코드를 입력해 주세요.'); return; }
  try {
    const r = await net.findRoom(code);
    if (!r) { toast('그 코드의 방을 찾을 수 없어요. 코드를 다시 확인해 주세요.'); return; }
    if (r.started) { toast('이미 경기 중인 방이에요.'); return; }
    if (r.count >= r.size * 2) { toast('방이 가득 찼어요.'); return; }
    $('in-code').value = '';
    enterRoom(r.id, false, null);
  } catch (e) { toast(e.message, 4000); }
}

function renderRooms() {
  const list = $('room-list');
  const rooms = S.rooms.map(r => ({ ...r, hostName: r.host_name }));
  $('lobby-online').textContent = `방 ${rooms.length}개`;
  if (S.roomsErr) { list.innerHTML = `<div class="empty err">${esc(S.roomsErr)}</div>`; return; }
  if (!rooms.length) { list.innerHTML = '<div class="empty">아직 만들어진 방이 없어요. "방 만들기"로 첫 방을 만들어 보세요.</div>'; return; }
  list.innerHTML = '';
  for (const r of rooms) {
    const need = r.size * 2, full = r.count >= need;
    const card = document.createElement('div'); card.className = 'room-card';
    card.innerHTML = `<b>${esc(r.title)}</b>
      <div><span class="tag ${r.size === 1 ? 'solo' : 'team'}">${sizeLabel(r.size)}</span><span class="tag">${mapLabel(r.map)}</span>${r.started ? '<span class="tag playing">경기 중</span>' : ''}</div>
      <div class="muted small">방장 ${esc(r.hostName)} · ${r.count}/${need}명 · 코드 <span class="room-code">${esc(r.id.toUpperCase())}</span></div>`;
    const btn = document.createElement('button'); btn.className = 'btn primary'; btn.textContent = r.started ? '경기 중' : full ? '가득 참' : '입장';
    btn.disabled = r.started || full || !!S.room;
    btn.onclick = () => enterRoom(r.id, false, null);
    card.appendChild(btn);
    list.appendChild(card);
  }
}

// 방 만들기 창
const createCfg = { size: 1, map: 'random' };
seg($('sel-size'), 1, v => createCfg.size = +v);
seg($('sel-map'), 'random', v => createCfg.map = v);
$('btn-create').onclick = () => $('dlg-create').classList.remove('hidden');
$('btn-create-cancel').onclick = () => $('dlg-create').classList.add('hidden');
$('btn-create-ok').onclick = () => {
  $('dlg-create').classList.add('hidden');
  const id = Math.random().toString(36).slice(2, 8);
  enterRoom(id, true, { title: S.me.profile.name + '의 방', size: createCfg.size, map: createCfg.map });
};

// ------------------------------------------------------------ 캐릭터
let saveTimer = null;
function saveLookSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { if (S.online && S.me) net.saveLook(S.me.uid, S.look); }, 600);
}

function openChar() {
  show('char');
  buildPicker($('char-picker'), 0, S.look, (lk) => { S.look = lk; saveLookSoon(); renderMe(); });
}

// ------------------------------------------------------------ 랭킹
let rankKind = 'solo';
seg($('rank-tab'), 'solo', v => { rankKind = v; loadRank(); });
function openRank() { show('rank'); loadRank(); }
async function loadRank() {
  $('rank-note').textContent = rankKind === 'solo'
    ? '1:1 개인전: 승리 +10, 패배 -5 (시작 100점)'
    : '팀전: 준 피해 10당 +1, 격파 +3, 팀 승리 +5, 참여 +2, 아군 피해 10당 -2';
  $('rank-table').innerHTML = '<p class="muted">불러오는 중...</p>';
  try {
    const rows = await net.fetchRanking(rankKind);
    const head = rankKind === 'solo' ? '<th>순위</th><th>이름</th><th>티어</th><th>점수</th><th>전적</th><th>총 피해</th>'
      : '<th>순위</th><th>이름</th><th>티어</th><th>포인트</th><th>경기</th><th>총 피해 / 격파</th>';
    const body = rows.map((r, i) => {
      const mine = r.id === S.me.uid ? ' class="mine"' : '';
      if (rankKind === 'solo') {
        const t = soloTier(r.solo_points);
        return `<tr${mine}><td>${i + 1}</td><td>${esc(r.name)}</td><td><span class="tier ${t}">${t}</span></td><td>${r.solo_points}</td><td>${r.solo_wins}승 ${r.solo_losses}패</td><td>${r.total_damage}</td></tr>`;
      }
      const t = teamTier(r.team_points);
      return `<tr${mine}><td>${i + 1}</td><td>${esc(r.name)}</td><td><span class="tier ${t}">${t}</span></td><td>${r.team_points}</td><td>${r.team_games}경기 ${r.team_wins}승</td><td>${r.total_damage} / ${r.total_kills}</td></tr>`;
    }).join('');
    $('rank-table').innerHTML = `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
  } catch (e) { $('rank-table').innerHTML = `<p class="err">${esc(e.message)}</p>`; }
}

// ------------------------------------------------------------ 방
async function enterRoom(id, isHost, cfg) {
  if (S.room) return;
  const room = S.room = { id, isHost, cfg, members: [], sawHost: isHost, started: false, joinedAt: Date.now() };
  room.my = { uid: S.me.uid, name: S.me.profile.name, team: isHost ? 0 : -1, type: S.look.type, eye: S.look.eye, hat: S.look.hat,
    ready: false, host: isHost, joinedAt: Date.now(), cfg: isHost ? cfg : null };
  room.ch = net.roomChannel(id, S.me.uid, (m) => onRoomSync(room, m), (msg) => onRoomMsg(room, msg));
  show('room');
  $('room-title').textContent = '방에 들어가는 중...';
  try { await room.ch.join(room.my); }
  catch (e) { toast(e.message, 5000); leaveRoom(); return; }
  buildPicker($('room-picker'), Math.max(0, room.my.team), S.look, (lk) => {
    S.look = lk; saveLookSoon(); room.ch.update({ type: lk.type, eye: lk.eye, hat: lk.hat }); room.my = room.ch.state;
  });
  if (isHost) {
    publishRoom();
    room.heartbeat = setInterval(publishRoom, 10000);   // 10초마다 "방이 아직 있어요" 신호
  } else {
    setTimeout(() => {   // 5초가 지나도 방장이 안 보이면 없어진 방
      if (S.room === room && !room.sawHost) { toast('방장이 없는 방이에요. 대기실로 돌아갈게요.'); leaveRoom(); }
    }, 5000);
  }
}

async function publishRoom() {
  const r = S.room; if (!r || !r.isHost || !r.cfg) return;
  const err = await net.upsertRoom({ id: r.id, title: r.cfg.title, size: r.cfg.size, map: r.cfg.map, count: r.members.length || 1, started: r.started });
  if (err && !r.warned) {   // 방이 대기실에 안 올라가면 방장에게 이유를 알려 줌
    r.warned = true;
    toast(/pg_room_upsert|function/i.test(err)
      ? '방이 대기실 목록에 올라가지 않았어요. 선생님이 supabase/update-rooms.sql 을 실행해야 해요. (방 코드로는 들어올 수 있어요)'
      : '방 목록 등록 실패: ' + err + ' (방 코드로는 들어올 수 있어요)', 8000);
  }
}

function onRoomSync(room, members) {
  if (S.room !== room) return;
  room.members = members;
  const host = members.find(m => m.host);
  if (host) { room.sawHost = true; if (!room.isHost) room.cfg = host.cfg; }
  if (!host && room.sawHost && !room.isHost) {
    if (S.game && S.game.room === room) S.game.onMembers(members);
    else { toast('방장이 나가서 방이 닫혔어요.'); leaveRoom(); }
    return;
  }
  if (!room.cfg) return;
  // 처음 들어왔을 때 팀 자동 배정
  if (room.my.team === -1) {
    const others = members.filter(m => m.uid !== S.me.uid);
    const n0 = others.filter(m => m.team === 0).length, n1 = others.filter(m => m.team === 1).length;
    const size = room.cfg.size;
    let t = -1;
    if (n0 <= n1 && n0 < size) t = 0; else if (n1 < size) t = 1; else if (n0 < size) t = 0;
    if (t === -1) { toast('방이 가득 찼어요.'); leaveRoom(); return; }
    room.my.team = t; room.ch.update({ team: t });
    buildPicker($('room-picker'), t, S.look, (lk) => { S.look = lk; saveLookSoon(); room.ch.update({ type: lk.type, eye: lk.eye, hat: lk.hat }); });
  }
  if (S.game && S.game.room === room) { S.game.onMembers(members); return; }
  // 여러 명이 동시에 들어와 한 팀이 넘치면, 늦게 들어온 사람이 자리가 남는 팀으로 자동 이동
  if (!room.started && room.my.team >= 0) {
    const size = room.cfg.size, mine = members.filter(m => m.team === room.my.team).sort((a, b) => a.joinedAt - b.joinedAt);
    const otherCount = members.filter(m => m.team === 1 - room.my.team).length;
    const myRank = mine.findIndex(m => m.uid === S.me.uid);
    if (myRank >= size && otherCount < size && !room.isHost) {
      const t = 1 - room.my.team;
      room.my.team = t; room.my.ready = false; room.ch.update({ team: t, ready: false });
      buildPicker($('room-picker'), t, S.look, (lk) => { S.look = lk; saveLookSoon(); room.ch.update({ type: lk.type, eye: lk.eye, hat: lk.hat }); });
      return;
    }
  }
  renderRoom();
  if (room.isHost) publishRoom();
}

let setRoomSize = null, setRoomMap = null;
function renderRoom() {
  const room = S.room; if (!room || !room.cfg) return;
  const cfg = room.cfg, size = cfg.size;
  $('room-title').innerHTML = `${esc(cfg.title)} <span class="room-code" title="친구에게 알려 주면 코드로 들어올 수 있어요">${esc(room.id.toUpperCase())}</span>`;
  $('room-info').textContent = `${sizeLabel(size)} · 지형 ${mapLabel(cfg.map)} · ${size === 1 ? '개인전 랭킹 반영' : '팀전 포인트 반영'}`;
  $('room-host-opts').classList.toggle('hidden', !room.isHost);
  if (room.isHost) {
    if (!setRoomSize) {
      setRoomSize = seg($('room-size'), size, v => { if (!S.room) return; S.room.cfg = { ...S.room.cfg, size: +v }; S.room.ch.update({ cfg: S.room.cfg }); renderRoom(); publishRoom(); });
      setRoomMap = seg($('room-map'), cfg.map, v => { if (!S.room) return; S.room.cfg = { ...S.room.cfg, map: v }; S.room.ch.update({ cfg: S.room.cfg }); renderRoom(); publishRoom(); });
    }
    setRoomSize(size); setRoomMap(cfg.map);
  }
  for (const t of [0, 1]) {
    const box = $('slots-' + t); box.innerHTML = '';
    const ms = room.members.filter(m => m.team === t);
    ms.forEach(m => {
      const d = document.createElement('div'); d.className = 'slot';
      const badge = m.host ? '<span class="badge host">방장</span>' : m.ready ? '<span class="badge ready">준비 완료</span>' : '<span class="badge wait">대기 중</span>';
      d.innerHTML = `<canvas></canvas><div><div class="nm">${esc(m.name)}${m.uid === S.me.uid ? ' (나)' : ''}</div><div class="small muted">${TYPES[m.type | 0].name} · ${TYPES[m.type | 0].role}</div></div>${badge}`;
      box.appendChild(d);
      requestAnimationFrame(() => drawPreview(d.querySelector('canvas'), t, m));
    });
    for (let k = ms.length; k < size; k++) {
      const d = document.createElement('div'); d.className = 'slot empty-slot'; d.textContent = '빈 자리'; box.appendChild(d);
    }
  }
  const me = room.members.find(m => m.uid === S.me.uid) || room.my;
  const other = 1 - me.team;
  const canSwitch = me.team >= 0 && room.members.filter(m => m.team === other).length < size;
  $('btn-team').disabled = !canSwitch;
  $('btn-ready').classList.toggle('hidden', room.isHost);
  $('btn-ready').textContent = me.ready ? '준비 취소' : '준비';
  $('btn-ready').classList.toggle('on', !!me.ready);
  $('btn-start').classList.toggle('hidden', !room.isHost);
  const c0 = room.members.filter(m => m.team === 0).length, c1 = room.members.filter(m => m.team === 1).length;
  const allReady = room.members.every(m => m.host || m.ready);
  const ok = c0 === size && c1 === size && allReady;
  $('btn-start').disabled = !ok;
  $('room-msg').textContent = room.started ? '경기 중이에요.'
    : (c0 > size || c1 > size) ? '한 팀 인원이 너무 많아요. 누군가 팀을 바꾸거나 나가야 해요.'
    : (c0 < size || c1 < size) ? `인원을 기다리는 중 (${c0 + c1}/${size * 2})`
    : !allReady ? '모두 준비하면 방장이 시작할 수 있어요.' : (room.isHost ? '모두 준비 완료! 시작하세요.' : '방장이 시작하기를 기다리는 중');
}

$('btn-team').onclick = () => {
  const room = S.room; if (!room) return;
  const t = 1 - room.my.team;
  room.my.team = t; room.ch.update({ team: t, ready: false }); room.my.ready = false;
  buildPicker($('room-picker'), t, S.look, (lk) => { S.look = lk; saveLookSoon(); room.ch.update({ type: lk.type, eye: lk.eye, hat: lk.hat }); });
};
$('btn-ready').onclick = () => {
  const room = S.room; if (!room) return;
  room.my.ready = !room.my.ready; room.ch.update({ ready: room.my.ready });
};
$('btn-room-leave').onclick = () => leaveRoom();
$('btn-start').onclick = () => {
  const room = S.room; if (!room || !room.isHost) return;
  const roster = [...room.members].sort((a, b) => a.team - b.team || a.joinedAt - b.joinedAt)
    .map(m => ({ uid: m.uid, name: m.name, team: m.team, type: m.type | 0, eye: m.eye | 0, hat: m.hat | 0 }));
  const map = room.cfg.map === 'random' ? MAP_KEYS[Math.floor(Math.random() * MAP_KEYS.length)] : room.cfg.map;
  room.ch.send({ t: 'start', seed: Math.floor(Math.random() * 2 ** 31), map, size: room.cfg.size, roster, wind: randomWind(), windLeft: windSpan(),
    gameKey: room.id + '-' + Date.now() });
};

function leaveRoom() {
  const room = S.room;
  if (room) {
    clearInterval(room.heartbeat);
    if (room.isHost) net.closeRoom(room.id);
    room.ch.leave(); S.room = null;
  }
  setRoomSize = setRoomMap = null;
  enterLobby();
}

function onRoomMsg(room, msg) {
  if (S.room !== room) return;
  if (msg.t === 'start') {
    if (!msg.roster.some(r => r.uid === S.me.uid)) { room.started = true; renderRoom(); return; }
    room.started = true;
    if (room.isHost) publishRoom();
    const battle = new Battle({ seed: msg.seed, map: msg.map, size: msg.size, mode: msg.size === 1 ? 'solo' : 'team', wind: msg.wind, players: msg.roster });
    startGame(new Game({ battle, online: true, room, gameKey: msg.gameKey, windLeft: msg.windLeft }));
  } else if (S.game && S.game.room === room) {
    S.game.onMsg(msg);
  }
}

// ------------------------------------------------------------ 연습 모드
seg($('pr-size'), 1, v => S.practiceCfg.size = +v);
seg($('pr-vs'), 'ai', v => { S.practiceCfg.vs = v; practiceUi(); });
seg($('pr-level'), 'normal', v => S.practiceCfg.level = v);
function practiceUi() {
  const ai = S.practiceCfg.vs === 'ai';
  $('pr-level-row').classList.toggle('hidden', !ai);
  $('pr-size-row').classList.toggle('hidden', ai);
  $('pr-title-0').textContent = ai ? '내 캐릭터 (빨강)' : '빨강팀 캐릭터';
  $('pr-title-1').textContent = ai ? '컴퓨터 캐릭터 (파랑)' : '파랑팀 캐릭터';
  $('pr-desc').textContent = ai ? '컴퓨터와 1:1로 연습해요. 랭킹에는 반영되지 않아요.' : '한 컴퓨터에서 번갈아 조작해요. 랭킹에는 반영되지 않아요.';
}
seg($('pr-map'), 'random', v => S.practiceCfg.map = v);
function openPractice() {
  show('practice');
  practiceUi();
  if (S.me && S.me.profile) S.practiceCfg.looks[0] = { ...S.look };
  buildPicker($('pr-picker-0'), 0, S.practiceCfg.looks[0], lk => S.practiceCfg.looks[0] = lk);
  buildPicker($('pr-picker-1'), 1, S.practiceCfg.looks[1], lk => S.practiceCfg.looks[1] = lk);
}
$('btn-pr-back').onclick = () => S.online && S.me ? enterLobby() : show(S.online ? 'login' : 'setup');
$('btn-pr-start').onclick = () => {
  const c = S.practiceCfg, players = [], ai = c.vs === 'ai', size = ai ? 1 : c.size;
  for (const t of [0, 1]) for (let k = 0; k < size; k++) {
    const name = ai ? (t ? '컴퓨터(' + AI_LEVELS[c.level].name + ')' : (S.me && S.me.profile ? S.me.profile.name : '나'))
      : (t ? '파랑' : '빨강') + (size > 1 ? k + 1 : '');
    players.push({ uid: 'p' + t + k, name, team: t, ...c.looks[t] });
  }
  const map = c.map === 'random' ? MAP_KEYS[Math.floor(Math.random() * MAP_KEYS.length)] : c.map;
  const battle = new Battle({ seed: Math.floor(Math.random() * 2 ** 31), map, size, mode: 'practice', wind: randomWind(), players });
  if (ai) battle.players[1].ai = true;
  startGame(new Game({ battle, online: false, ai: ai ? new AiPlayer(c.level) : null }));
};

// ------------------------------------------------------------ 게임 진행
function startGame(game) {
  if (S.game) S.game.stop();
  S.game = game;
  show('game');
  game.start();
}

class Game {
  constructor({ battle, online, room = null, gameKey = null, windLeft = null, ai = null }) {
    this.ai = ai;           // 컴퓨터 상대 (연습 모드)
    this.aiStep = null;
    this.b = battle;
    this.online = online;
    this.room = room;
    this.isHost = !!(room && room.isHost);
    this.gameKey = gameKey;
    this.myUid = S.me ? S.me.uid : null;
    this.mv = 0; this.acc = 0; this.charging = false; this.pow = 0;
    this.deadline = performance.now() + TURN_SECONDS * 1000;
    this.settleHandled = false;
    this.pendingTurn = null;
    this.sentTurnFor = -1;
    this.windLeft = windLeft || windSpan();   // 지금 바람이 남은 차례 수 (현재 차례 포함)
    this.windChanged = false;
    this.finished = false;
    this.lastState = ''; this.lastStateT = 0;
    this.remoteMv = 0; this.remoteT = 0;
    this.hostUid = room ? (room.members.find(m => m.host) || {}).uid : null;
  }

  start() {
    this.r = new Renderer($('cv'), this.b);
    this.r.myIdx = this.b.players.findIndex(p => p.uid === this.myUid);
    this.bind();
    this.hudAll();
    $('hud-map').textContent = MAPS[this.b.mapKey].name + ' · ' + this.b.layoutName;
    this.banner(MAPS[this.b.mapKey].name + ' · ' + this.b.layoutName, 1600);
    setTimeout(() => { if (!this.stopped) this.announceTurn(); }, 1600);
    const loop = () => { if (this.stopped) return; this.frame(); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    (this.unbind || []).forEach(f => f());
  }

  get myTurn() {
    const c = this.b.cur;
    if (!this.online) return !c.ai;
    return c.uid === this.myUid;
  }

  // 컴퓨터 차례: 잠깐 생각 → 각도를 천천히 맞춤 → 힘을 모아서 발사
  aiFrame(now) {
    const b = this.b, c = b.cur;
    if (!this.ai || !c.ai || b.phase !== 'aim' || this.finished || !b.alive(c)) { this.aiStep = null; return; }
    if (!this.aiStep) { this.aiStep = { stage: 'think', until: now + AI_LEVELS[this.ai.level].think }; return; }
    const st = this.aiStep;
    if (st.stage === 'think') {
      if (now < st.until) return;
      Object.assign(st, this.ai.plan(b, c), { stage: 'aim' });
    } else if (st.stage === 'aim') {
      if (b.frame % 2) return;
      if (c.ang !== st.ang) b.setAngle(c.ang + Math.sign(st.ang - c.ang));
      else { st.stage = 'charge'; this.pow = 0; }
    } else if (st.stage === 'charge') {
      this.pow = Math.min(100, this.pow + 0.9);
      if (this.pow >= st.power) { this.pow = st.power; b.fire(st.power, Math.floor(Math.random() * 2 ** 31)); st.stage = 'done'; }
    }
  }

  canControl() {
    const b = this.b;
    return !this.finished && b.phase === 'aim' && b.alive(b.cur) && this.myTurn && performance.now() < this.deadline;
  }

  bind() {
    const offs = [];
    const on = (el, ev, fn, opt) => { el.addEventListener(ev, fn, opt); offs.push(() => el.removeEventListener(ev, fn, opt)); };
    const typing = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName || '');
    on(window, 'keydown', (e) => {
      if (typing()) return;
      const k = e.code;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(k)) e.preventDefault();
      if (k === 'ArrowLeft') this.mv = -1;
      else if (k === 'ArrowRight') this.mv = 1;
      else if (k === 'ArrowUp') this.angle(1);
      else if (k === 'ArrowDown') this.angle(-1);
      else if (k === 'Space' && !e.repeat) this.charge();
      else if (k === 'KeyA') this.r.pan(-40);
      else if (k === 'KeyD') this.r.pan(40);
    });
    on(window, 'keyup', (e) => {
      if (e.code === 'Space') { e.preventDefault(); this.release(); }
      if ((e.code === 'ArrowLeft' && this.mv < 0) || (e.code === 'ArrowRight' && this.mv > 0)) this.mv = 0;
    });
    const hold = (id, down, up, repeat) => {
      const el = $(id); let iv = null;
      on(el, 'pointerdown', (e) => { e.preventDefault(); down(); if (repeat) iv = setInterval(down, 90); });
      const stop = () => { clearInterval(iv); iv = null; up && up(); };
      on(el, 'pointerup', stop); on(el, 'pointerleave', stop); on(el, 'pointercancel', stop);
    };
    hold('c-left', () => this.mv = -1, () => this.mv = 0);
    hold('c-right', () => this.mv = 1, () => this.mv = 0);
    hold('c-up', () => this.angle(1), null, true);
    hold('c-down', () => this.angle(-1), null, true);
    hold('c-fire', () => this.charge(), () => this.release());
    // 맵 끌어서 보기 / 미니맵
    const cv = $('cv'); let drag = null;
    const logical = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * VW / r.width, (e.clientY - r.top) * VW / r.width]; };
    on(cv, 'pointerdown', (e) => {
      const [x, y] = logical(e);
      if (this.r.miniClick(x, y)) return;
      drag = { x: e.clientX, cam: this.r.camX }; cv.style.cursor = 'grabbing';
    });
    on(window, 'pointermove', (e) => {
      if (!drag) return;
      const r = cv.getBoundingClientRect();
      this.r.manual = true; this.r.camX = this.r.clampCam(drag.cam - (e.clientX - drag.x) * VW / r.width);
    });
    on(window, 'pointerup', () => { drag = null; cv.style.cursor = 'grab'; });
    on(window, 'resize', () => this.r.resize());
    $('c-quit').onclick = () => this.quit();
    $('btn-res-ok').onclick = () => this.exit();
    this.unbind = offs;
  }

  angle(d) {
    if (!this.canControl()) return;
    this.b.setAngle(this.b.cur.ang + d);
    this.r.manual = false;
  }

  charge() {
    if (!this.canControl() || this.charging) return;
    this.charging = true; this.pow = 0; this.mv = 0; this.r.manual = false;
  }

  release() {
    if (!this.charging) return;
    this.charging = false;
    if (!this.canControl()) { this.pow = 0; return; }
    const power = Math.round(this.pow * 10) / 10, jseed = Math.floor(Math.random() * 2 ** 31), c = this.b.cur;
    if (this.online) {
      this.room.ch.send({ t: 'fire', turnNo: this.b.turnNo, uid: this.myUid, ang: c.ang, x: c.x, y: c.y, power, jseed });
    } else {
      this.b.fire(power, jseed);
    }
  }

  frame() {
    const b = this.b, now = performance.now();
    if (this.canControl()) {
      if (this.mv) {
        b.moving = this.mv; this.acc += 0.8;
        while (this.acc >= 1) { this.acc--; if (!b.move(this.mv)) break; }
        this.r.manual = false;
      } else b.moving = 0;
      if (this.charging) { this.pow = Math.min(100, this.pow + 0.9); if (this.pow >= 100) this.release(); }
      if (this.online) this.sendState(now);
    } else if (!this.online && this.ai && b.cur.ai) {
      b.moving = 0;
      this.aiFrame(now);
    } else if (this.online && !this.myTurn) {
      const c = b.cur, t = this.remoteTarget;
      if (t && b.phase === 'aim') {
        const dx = t.x - c.x, dy = t.y - c.y;
        c.x += Math.max(-1.2, Math.min(1.2, dx)); c.y += Math.max(-3, Math.min(3, dy));
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) this.remoteTarget = null;
      }
      b.moving = (now - this.remoteT < 400 && this.remoteTarget) ? this.remoteMv : 0;
    } else {
      b.moving = 0;
      if (this.charging && b.phase !== 'aim') this.charging = false;
    }
    b.update();
    this.r.followCamera();
    this.r.draw();

    if (b.phase === 'settled' && !this.settleHandled) {
      this.settleHandled = true;
      if (this.pendingTurn) { const t = this.pendingTurn; this.pendingTurn = null; setTimeout(() => this.applyTurn(t), 250); }
      else if (!this.online) setTimeout(() => this.localAdvance(), 600);
      else if (this.isHost) setTimeout(() => this.hostAdvance(), 600);
    }
    // 시간 초과
    if (b.phase === 'aim' && !this.finished && now > this.deadline) {
      if (this.charging) { this.charging = false; this.pow = 0; }
      if (!this.online && now > this.deadline + 800) { this.deadline = Infinity; this.localAdvance(); }
      else if (this.online && this.isHost && now > this.deadline + 1500) this.hostAdvance();
    }
    if (b.frame % 6 === 0) this.hud(now);
    $('g-pow').style.width = this.pow + '%';
  }

  sendState(now) {
    const c = this.b.cur;
    const key = c.ang + ',' + c.x + ',' + c.y + ',' + this.b.moving;
    if (key === this.lastState || now - this.lastStateT < 180) return;   // 초당 5번 정도만 보냄 (무료 요금제 메시지 한도 고려)
    this.lastState = key; this.lastStateT = now;
    this.room.ch.send({ t: 'state', turnNo: this.b.turnNo, uid: this.myUid, ang: c.ang, x: c.x, y: c.y, fuel: c.fuel, mv: this.b.moving });
  }

  onMsg(msg) {
    const b = this.b;
    if (msg.t === 'state') {
      if (msg.uid === this.myUid || msg.turnNo !== b.turnNo || b.phase !== 'aim' || b.cur.uid !== msg.uid) return;
      const c = b.cur; c.ang = msg.ang; c.fuel = msg.fuel;
      this.remoteTarget = { x: msg.x, y: msg.y };   // 위치는 프레임마다 부드럽게 따라감
      this.remoteMv = msg.mv || (Math.abs(msg.x - c.x) > 0.5 ? Math.sign(msg.x - c.x) : 0); this.remoteT = performance.now();
    } else if (msg.t === 'fire') {
      if (msg.turnNo !== b.turnNo || b.phase !== 'aim' || b.cur.uid !== msg.uid) return;
      const c = b.cur; c.x = msg.x; c.y = msg.y; c.ang = msg.ang; this.remoteTarget = null;
      b.fire(msg.power, msg.jseed);
      this.pow = 0;
    } else if (msg.t === 'turn') {
      if (msg.turnNo <= b.turnNo) return;
      if (b.phase === 'flying') this.pendingTurn = msg;
      else this.applyTurn(msg);
    } else if (msg.t === 'end') {
      this.showResult(msg);
    }
  }

  applyTurn(msg) {
    const b = this.b;
    if (msg.turnNo <= b.turnNo) return;
    b.applySnapshot(msg.snap);
    b.startTurn(msg.ptr, msg.wind);
    b.turnNo = msg.turnNo;
    if (msg.windLeft) this.windLeft = msg.windLeft;
    this.windChanged = !!msg.changed;
    this.afterTurnStart();
  }

  afterTurnStart() {
    this.settleHandled = false;
    this.aiStep = null;
    this.remoteTarget = null;
    this.deadline = performance.now() + TURN_SECONDS * 1000;
    this.pow = 0; this.charging = false; this.mv = 0;
    this.r.manual = false;
    this.hudAll();
    this.announceTurn();
  }

  announceTurn() {
    const c = this.b.cur, wc = this.windChanged ? ' · 바람이 바뀌었어요!' : '';
    if (this.online && c.uid === this.myUid) this.banner('내 차례!' + wc, wc ? 1800 : 1200);
    else if (!this.online) this.banner(c.name + ' 차례' + wc, wc ? 1800 : 1200);
    else if (wc) this.banner('바람이 바뀌었어요!', 1500);
    $('hud-wind').classList.toggle('changed', this.windChanged);
  }

  banner(text, ms = 1200) {
    const el = $('banner'); el.textContent = text; el.classList.remove('hidden');
    clearTimeout(this.bannerT); this.bannerT = setTimeout(() => el.classList.add('hidden'), ms);
  }

  // 3~4차례마다 바람 바꾸기
  rollWind() {
    let wind = this.b.wind, windLeft = this.windLeft - 1, changed = false;
    if (windLeft <= 0) {
      let w = wind;
      for (let i = 0; i < 10 && w === wind; i++) w = randomWind();
      wind = w; windLeft = windSpan(); changed = true;
    }
    return { wind, windLeft, changed };
  }

  localAdvance() {
    const b = this.b, w = b.winner();
    if (w !== null) { this.finished = true; this.showResult({ winner: w, results: b.results(), deltas: null }); return; }
    const wd = this.rollWind();
    this.windLeft = wd.windLeft; this.windChanged = wd.changed;
    b.startTurn(b.nextPtr(), wd.wind);
    this.afterTurnStart();
  }

  async hostAdvance() {
    const b = this.b;
    if (this.finished || this.sentTurnFor === b.turnNo) return;
    this.sentTurnFor = b.turnNo;
    const w = b.winner();
    if (w !== null) return this.hostFinish(w);
    const wd = this.rollWind();
    this.room.ch.send({ t: 'turn', turnNo: b.turnNo + 1, ptr: b.nextPtr(), wind: wd.wind, windLeft: wd.windLeft, changed: wd.changed, snap: b.snapshot() });
  }

  async hostFinish(w) {
    if (this.finished) return;
    this.finished = true;
    const b = this.b, results = b.results(), mode = b.size === 1 ? 'solo' : 'team';
    let deltas = null, err = null;
    try { deltas = await net.submitMatch(this.gameKey, mode, b.size, b.mapKey, results); }
    catch (e) { err = e.message; }
    this.room.ch.send({ t: 'end', winner: w, results, deltas, err, mode });
  }

  // 방 인원 변화 (누가 나감)
  onMembers(members) {
    const b = this.b, here = new Set(members.map(m => m.uid));
    if (this.hostUid && !here.has(this.hostUid) && !this.finished) {
      this.finished = true;
      this.banner('방장이 나가서 경기가 끝났어요', 3000);
      setTimeout(() => { this.stop(); S.game = null; if (S.room) leaveRoom(); else enterLobby(); }, 3000);
      return;
    }
    for (const p of b.players) {
      if (!p.absent && !here.has(p.uid)) {
        p.absent = true;
        b.pops.push({ x: p.x, y: p.y - 60, txt: p.name + ' 나감', t: 90, team: p.team });
      }
    }
    this.hudAll();
    if (this.isHost && !this.finished && b.phase === 'aim' && (b.cur.absent || b.winner() !== null)) this.hostAdvance();
  }

  hudAll() {
    const b = this.b;
    for (const t of [0, 1]) {
      $('hud-' + t).innerHTML = b.players.filter(p => p.team === t).map(p =>
        `<div class="hp ${p === b.cur ? 'cur' : ''} ${b.alive(p) ? '' : 'dead'}" data-i="${p.idx}"><b>${esc(p.name)}</b> ${TYPES[p.type].name}` +
        ` <span class="hpv">${p.absent ? '나감' : Math.max(0, p.hp)}</span><div class="bar"><i style="width:${Math.max(0, p.hp) / MAX_HP * 100}%"></i></div></div>`).join('');
    }
  }

  hud(now) {
    const b = this.b, c = b.cur;
    document.querySelectorAll('.hp').forEach(el => {
      const p = b.players[+el.dataset.i]; if (!p) return;
      el.classList.toggle('cur', p === c && b.phase !== 'over');
      el.classList.toggle('dead', !b.alive(p));
      el.querySelector('.hpv').textContent = p.absent ? '나감' : Math.max(0, p.hp);
      const hr = Math.max(0, p.hp) / MAX_HP, bar = el.querySelector('.bar i'); bar.style.width = hr * 100 + '%';
      bar.style.background = hr > 0.5 ? '#1D9E75' : hr > 0.25 ? '#EF9F27' : '#E24B4A';
    });
    const mine = this.online && c.uid === this.myUid;
    $('hud-turn').innerHTML = this.finished ? '경기 종료' :
      `<span style="color:${c.team ? '#0C447C' : '#993C1D'}">${esc(c.name)}</span> 차례${mine ? ' · 내 차례!' : ''}`;
    const left = Math.max(0, Math.ceil((this.deadline - now) / 1000));
    $('hud-timer').textContent = b.phase === 'aim' && isFinite(left) ? `남은 시간 ${left}초` : '';
    $('hud-wind').textContent = '바람 ' + (b.wind === 0 ? '없음' : (b.wind > 0 ? '→ ' : '← ') + Math.abs(b.wind)) +
      (this.windLeft <= 1 ? ' (다음 차례에 바뀜)' : ` (${this.windLeft - 1}차례 뒤 바뀜)`);
    $('g-fuel').style.width = (c.fuel / FUEL * 100) + '%';
    const lm = $('g-last');
    lm.classList.toggle('hidden', c.lp == null);
    if (c.lp != null) lm.style.left = c.lp + '%';
    const ctrl = this.canControl();
    ['c-left', 'c-right', 'c-up', 'c-down', 'c-fire'].forEach(id => $(id).disabled = !ctrl);
  }

  showResult(msg) {
    this.finished = true;
    this.b.phase = 'over';
    const res = msg.results, deltas = msg.deltas || [];
    const dOf = (uid) => { const d = deltas.find(x => x.uid === uid); return d ? d.delta : null; };
    const w = msg.winner;
    $('res-title').textContent = w === 'draw' ? '무승부!' : (this.b.size === 1 ? res.find(r => r.team === w)?.name + ' 승리!' : TEAM_NAMES[w] + ' 승리!');
    const mvp = [...res].sort((a, b) => (b.damage + b.kills * 30) - (a.damage + a.kills * 30))[0];
    const rows = res.map(r => {
      const d = dOf(r.uid);
      const dTxt = !this.online ? '-' : d == null ? '' : `<span class="${d >= 0 ? 'plus' : 'minus'}">${d >= 0 ? '+' : ''}${d}</span>`;
      const preview = this.online && this.b.size > 1 && d == null ? ` <span class="muted small">(예상 ${teamDelta(r) >= 0 ? '+' : ''}${teamDelta(r)})</span>` : '';
      return `<tr${r.uid === this.myUid ? ' class="mine"' : ''}><td style="color:${r.team ? '#0C447C' : '#993C1D'}">${esc(r.name)}${r === mvp && r.damage > 0 ? ' ⭐MVP' : ''}</td>` +
        `<td>${TYPES[r.type].name}</td><td class="${r.win ? 'win' : 'lose'}">${r.absent ? '나감' : r.win ? '승리' : '패배'}</td>` +
        `<td>${r.damage}</td><td>${r.kills}</td><td>${r.friendly}</td><td>${dTxt}${preview}</td></tr>`;
    }).join('');
    $('res-table').innerHTML = `<table><thead><tr><th>이름</th><th>캐릭터</th><th>결과</th><th>준 피해</th><th>격파</th><th>아군 피해</th><th>${this.b.size === 1 ? '랭킹 점수' : '팀전 포인트'}</th></tr></thead><tbody>${rows}</tbody></table>`;
    $('res-note').textContent = !this.online ? '연습 모드는 랭킹에 반영되지 않아요.'
      : msg.err ? '점수 저장에 실패했어요: ' + msg.err : '랭킹에 반영됐어요.';
    $('dlg-result').classList.remove('hidden');
  }

  quit() {
    if (!this.finished && this.online && !confirm('경기 중에 나가면 패배로 기록돼요. 나갈까요?')) return;
    if (!this.finished && !this.online && !confirm('연습을 그만할까요?')) return;
    this.exit(true);
  }

  async exit(leaveRoomToo = false) {
    $('dlg-result').classList.add('hidden');
    this.stop();
    S.game = null;
    if (!this.online) { openPractice(); return; }
    const room = this.room;
    if (leaveRoomToo || !S.room || S.room !== room) { if (S.room === room) leaveRoom(); else enterLobby(); return; }
    room.started = false;
    room.my.ready = false;
    room.ch.update({ ready: false });
    if (room.isHost) publishRoom();
    try { await refreshProfile(); renderMe(); } catch (e) { /* ignore */ }
    show('room');
    renderRoom();
  }
}

window.__pg = S; // 개발자 도구에서 상태 확인용
boot();
