// =====================================================================
// 총격 대작전 - 화면 흐름 (로그인, 대기실, 방, 게임, 결과, 랭킹, 연습)
// =====================================================================
import * as net from './net.js';
import { RoomHost, RoomGuest, setChannelFactory, supabaseChannels, randId } from './link.js';
import { Sim } from './sim.js';
import { GameClient } from './client.js';
import { MAP_NAMES } from './maps.js';
import { BOT_LEVELS } from './bot.js';
import { WEAPONS, PRIMARIES } from './weapons.js';
import { STUDENT_NO_PATTERN, VERSION } from './config.js';
import { initAudio, setVolume } from './audio.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const TEAM_NAME = ['블루팀', '레드팀'];
const MAP_KEYS = Object.keys(MAP_NAMES);

const S = {
  online: false, me: null, rooms: [], lobbyTimer: null, room: null, game: null,
  settings: loadSettings(),
  practice: { map: 'warehouse', size: 3, level: 'normal', target: 30, minutes: 10, pref: 'rifle' },
  pref: PRIMARIES.includes(localStorage.getItem('fps-pref')) ? localStorage.getItem('fps-pref') : 'rifle',
};
window.__S = S;

function loadSettings() {
  try { return { sens: 1, vol: 0.6, low: false, ...JSON.parse(localStorage.getItem('fps-settings') || '{}') }; }
  catch (e) { return { sens: 1, vol: 0.6, low: false }; }
}
function saveSettings() { try { localStorage.setItem('fps-settings', JSON.stringify(S.settings)); } catch (e) { /* */ } setVolume(S.settings.vol); }

function show(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'scr-' + id));
  document.body.classList.toggle('in-game', id === 'game');
  clearInterval(S.lobbyTimer); S.lobbyTimer = null;
  if (id === 'lobby' && S.online && S.me) S.lobbyTimer = setInterval(loadRooms, 4000);
}
let toastT = null;
function toast(msg, ms = 2800) {
  const t = $('toast'); t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), ms);
}
function seg(el, value, onChange) {
  const btns = [...el.querySelectorAll('button')];
  const set = (v) => btns.forEach(b => b.classList.toggle('on', b.dataset.v === String(v)));
  set(value);
  btns.forEach(b => b.onclick = () => { set(b.dataset.v); onChange && onChange(b.dataset.v); });
  return set;
}

// ------------------------------------------------------------ 시작
async function boot() {
  const ld = $('loading'); if (ld) ld.remove();
  $('ver').textContent = '버전 ' + VERSION;
  S.online = net.configured();
  setVolume(S.settings.vol);
  if (!S.online) {
    $('login-form').classList.add('hidden');
    $('login-off').classList.remove('hidden');
    show('login'); return;
  }
  net.initSupabase();
  setChannelFactory(supabaseChannels(net.sb));
  show('login');
  try {
    const u = await net.currentUser();
    if (u) { S.me = { uid: u.id }; await enterLobby(); }
  } catch (e) { console.warn(e); }
}

$('login-form').onsubmit = async (e) => {
  e.preventDefault();
  const no = $('in-no').value.trim(), name = $('in-name').value.trim();
  $('login-err').textContent = '';
  if (!new RegExp(STUDENT_NO_PATTERN).test(no)) { $('login-err').textContent = '학번을 숫자로 정확히 입력해 주세요.'; return; }
  if (name.length < 2 || name.length > 10) { $('login-err').textContent = '이름은 2~10글자로 입력해 주세요.'; return; }
  $('btn-login').disabled = true;
  try { const u = await net.login(no, name); S.me = { uid: u.id }; await enterLobby(); }
  catch (err) { $('login-err').textContent = err.message; }
  finally { $('btn-login').disabled = false; }
};
$('btn-practice-login').onclick = () => openPractice();
$('btn-practice-off').onclick = () => openPractice();
$('btn-logout').onclick = async () => { await net.logout(); S.me = null; show('login'); };

async function refreshProfile() {
  const p = await net.fetchProfile(S.me.uid);
  S.me.no = p.student_no; S.me.name = p.name; S.me.stats = p.stats;
  $('me-name').textContent = `${p.name} (${p.student_no})`;
  const st = p.stats;
  $('me-stats').textContent = `랭킹 점수 ${st.points}점 · ${st.games}경기 ${st.wins}승 · ${st.kills}킬 ${st.deaths}데스`;
}

async function enterLobby() {
  if (!S.online || !S.me) { show('login'); return; }
  try { await refreshProfile(); } catch (e) { $('login-err').textContent = e.message; toast(e.message, 6000); show('login'); return; }
  show('lobby');
  loadRooms();
}

async function loadRooms() {
  try { S.rooms = await net.listRooms(); S.roomsErr = null; } catch (e) { S.roomsErr = e.message; }
  renderRooms();
}
function renderRooms() {
  const el = $('room-list');
  if (S.roomsErr) { el.innerHTML = `<p class="err">${esc(S.roomsErr)}</p>`; return; }
  $('room-count').textContent = `방 ${S.rooms.length}개`;
  if (!S.rooms.length) { el.innerHTML = '<p class="muted">아직 방이 없어요. 방을 만들어 보세요!</p>'; return; }
  el.innerHTML = S.rooms.map(r => {
    const full = r.count >= r.size * 2;
    return `<div class="room-card"><b>${esc(r.title)}</b>
      <div><span class="tag">${r.size}:${r.size}</span><span class="tag">${esc(MAP_NAMES[r.map] || r.map)}</span><span class="tag">목표 ${r.target}킬</span>${r.started ? '<span class="tag live">경기 중</span>' : ''}</div>
      <div class="small muted">방장 ${esc(r.host_name)} · ${r.count}/${r.size * 2}명 · 코드 <code>${esc(r.id)}</code></div>
      <button class="btn primary" data-join="${esc(r.id)}" ${full ? 'disabled' : ''}>${full ? '가득 참' : r.started ? '난입하기' : '입장'}</button></div>`;
  }).join('');
  el.querySelectorAll('[data-join]').forEach(b => b.onclick = () => joinRoom(b.dataset.join));
}
$('btn-refresh').onclick = () => { loadRooms(); toast('방 목록을 새로 불러왔어요.', 1200); };
$('btn-code').onclick = async () => {
  const code = $('in-code').value.trim().toLowerCase();
  if (!code) { toast('방 코드를 입력해 주세요.'); return; }
  joinRoom(code);
};
$('btn-rank').onclick = () => openRank();
$('btn-practice').onclick = () => openPractice();
$('btn-settings').onclick = () => openSettings();

// ------------------------------------------------------------ 설정
function openSettings() {
  $('set-sens').value = S.settings.sens; $('set-vol').value = S.settings.vol; $('set-low').checked = !!S.settings.low;
  const upd = () => { $('set-sens-v').textContent = (+$('set-sens').value).toFixed(1); };
  upd();
  $('set-sens').oninput = upd;
  $('dlg-settings').classList.remove('hidden');
}
$('set-ok').onclick = () => {
  S.settings.sens = +$('set-sens').value; S.settings.vol = +$('set-vol').value; S.settings.low = $('set-low').checked;
  saveSettings(); $('dlg-settings').classList.add('hidden');
};

// ------------------------------------------------------------ 랭킹
async function openRank() {
  show('rank');
  $('rank-body').innerHTML = '<tr><td colspan="9" class="muted">불러오는 중...</td></tr>';
  try {
    const rows = await net.fetchRanking();
    $('rank-body').innerHTML = rows.map((r, i) => {
      const kd = r.deaths ? (r.kills / r.deaths).toFixed(2) : r.kills ? r.kills.toFixed(2) : '-';
      return `<tr class="${r.id === S.me.uid ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.name)}</td><td><b>${r.points}</b></td><td>${r.games}</td><td>${r.wins}</td><td>${r.kills}</td><td>${r.deaths}</td><td>${kd}</td><td>${r.headshots}</td></tr>`;
    }).join('') || '<tr><td colspan="9" class="muted">아직 기록이 없어요.</td></tr>';
  } catch (e) { $('rank-body').innerHTML = `<tr><td colspan="9" class="err">${esc(e.message)}</td></tr>`; }
}
$('rank-back').onclick = () => enterLobby();

// ------------------------------------------------------------ 연습 (컴퓨터와)
function openPractice() {
  const P = S.practice;
  seg($('pr-map'), P.map, v => P.map = v);
  seg($('pr-size'), P.size, v => P.size = +v);
  seg($('pr-level'), P.level, v => P.level = v);
  seg($('pr-target'), P.target, v => P.target = +v);
  seg($('pr-pref'), S.pref, v => { S.pref = v; localStorage.setItem('fps-pref', v); });
  show('practice');
}
$('pr-back').onclick = () => S.online && S.me ? enterLobby() : show('login');
$('pr-start').onclick = () => {
  initAudio();
  const P = S.practice;
  const cfg = { map: P.map, size: P.size, target: P.target, minutes: P.minutes, botLevel: P.level, fillBots: true };
  const me = { id: 'me', name: S.me && S.me.name ? S.me.name : '나', team: 0, pref: S.pref };
  startHostGame(cfg, [me], null, { practice: true });
};

// ------------------------------------------------------------ 방 만들기
$('btn-create').onclick = () => {
  const C = S.createCfg = S.createCfg || { size: 5, map: 'warehouse', target: 40, minutes: 10, fillBots: false, botLevel: 'normal' };
  $('cr-title').value = (S.me.name || '') + '의 방';
  seg($('cr-size'), C.size, v => C.size = +v);
  seg($('cr-map'), C.map, v => C.map = v);
  seg($('cr-target'), C.target, v => C.target = +v);
  seg($('cr-min'), C.minutes, v => C.minutes = +v);
  seg($('cr-bots'), C.fillBots ? 1 : 0, v => C.fillBots = v === '1');
  seg($('cr-level'), C.botLevel, v => C.botLevel = v);
  $('dlg-create').classList.remove('hidden');
};
$('cr-cancel').onclick = () => $('dlg-create').classList.add('hidden');
$('cr-ok').onclick = () => {
  $('dlg-create').classList.add('hidden');
  const cfg = { ...S.createCfg, title: $('cr-title').value.trim().slice(0, 24) || '총격전' };
  createRoom(cfg);
};

async function createRoom(cfg) {
  const code = randId(6);
  const me = { id: 'h' + randId(5), uid: S.me.uid, name: S.me.name, no: S.me.no, team: 0, ready: true, pref: S.pref, conn: 'host' };
  const room = S.room = { code, isHost: true, cfg, members: [me], my: me, started: false, links: new Map() };
  room.host = new RoomHost(code, {
    onHello: (info) => {
      if (room.members.length >= cfg.size * 2) return '방이 가득 찼어요.';
      if (room.members.some(m => m.uid && m.uid === info.uid)) return '이미 이 방에 들어와 있어요. (다른 창을 닫아 주세요)';
      return null;
    },
    onJoin: (id, info, link) => hostOnJoin(room, id, info, link),
    onLeave: (id) => hostOnLeave(room, id),
    onMsg: (id, m) => hostOnMsg(room, id, m),
  });
  try { await room.host.open(); } catch (e) { toast(e.message, 5000); S.room = null; return; }
  publishRoom();
  room.pubT = setInterval(publishRoom, 10000);
  renderRoom();
  show('room');
}

async function publishRoom() {
  const r = S.room; if (!r || !r.isHost) return;
  const err = await net.upsertRoom({ id: r.code, title: r.cfg.title, size: r.cfg.size, map: r.cfg.map, target: r.cfg.target, count: r.members.length, started: r.started });
  if (err && !r.warned) { r.warned = true; toast('방 목록 등록 실패: ' + err + ' (방 코드로는 들어올 수 있어요)', 8000); }
}

function smallerTeam(room) {
  const c = [0, 0]; for (const m of room.members) c[m.team]++;
  if (c[0] >= room.cfg.size && c[1] >= room.cfg.size) return -1;
  return c[0] <= c[1] ? (c[0] < room.cfg.size ? 0 : 1) : (c[1] < room.cfg.size ? 1 : 0);
}

function hostOnJoin(room, id, info, link) {
  if (S.room !== room) { link.close(); return; }
  const team = smallerTeam(room);
  if (team < 0) { room.host.kick(id, '방이 가득 찼어요.'); return; }
  const m = { id, uid: info.uid, name: String(info.name || '?').slice(0, 10), no: info.no, team, ready: false, pref: PRIMARIES.includes(info.pref) ? info.pref : 'rifle', conn: link.kind };
  room.members.push(m);
  room.links.set(id, link);
  if (room.started && S.game && S.game.sim) {
    // 경기 중에 들어오면 바로 참가
    m.ready = true;
    const sim = S.game.sim;
    if (room.cfg.fillBots) { const bot = [...sim.players.values()].find(q => q.bot && q.team === team); if (bot) sim.removePlayer(bot.id); }
    const p = S.game.sim.addPlayer({ id, uid: m.uid, name: m.name, team, pref: m.pref });
    link.send({ t: 'start', welcome: S.game.sim.welcome(id), relay: link.kind === 'relay' });
    S.game.humans.add(id);
    toast(m.name + ' 님이 경기에 들어왔어요.');
    void p;
  }
  broadcastRoom(room);
  publishRoom();
}

function hostOnLeave(room, id) {
  const m = room.members.find(x => x.id === id);
  room.members = room.members.filter(x => x.id !== id);
  room.links.delete(id);
  if (S.game && S.game.sim) {
    S.game.sim.removePlayer(id); S.game.humans.delete(id);
    if (room.cfg.fillBots && !S.game.sim.ended) S.game.sim.addBots(room.cfg.botLevel);
  }
  if (m) toast(m.name + ' 님이 나갔어요.');
  broadcastRoom(room);
  publishRoom();
}

function hostOnMsg(room, id, m) {
  if (S.game && S.game.sim && S.game.humans.has(id) && !['rteam', 'rready', 'rpref'].includes(m.t)) { S.game.sim.onMsg(id, m); return; }
  const mem = room.members.find(x => x.id === id);
  if (!mem) return;
  if (m.t === 'rteam' && !room.started) {
    const t = m.team === 1 ? 1 : 0;
    if (room.members.filter(x => x.team === t).length < room.cfg.size) { mem.team = t; mem.ready = false; }
  } else if (m.t === 'rready') mem.ready = !!m.v;
  else if (m.t === 'rpref') mem.pref = PRIMARIES.includes(m.w) ? m.w : 'rifle';
  broadcastRoom(room);
}

function roomView(room) {
  return { code: room.code, cfg: room.cfg, started: room.started, members: room.members.map(m => ({ id: m.id, name: m.name, team: m.team, ready: m.ready, conn: m.conn })) };
}
function broadcastRoom(room) {
  const v = roomView(room);
  for (const l of room.links.values()) l.send({ t: 'room', room: v });
  if (S.room === room) { room.view = v; renderRoom(); }
}

// ------------------------------------------------------------ 방 들어가기
async function joinRoom(code) {
  if (S.room) return;
  const found = await net.findRoom(code).catch(() => null);
  if (!found) { toast('그 코드의 방이 목록에 없어요. 그래도 들어가 볼게요...', 2500); }
  const me = { id: 'p' + randId(6), uid: S.me.uid, name: S.me.name, no: S.me.no, pref: S.pref };
  const room = S.room = { code, isHost: false, members: [], my: me, view: null, started: false };
  $('room-wait').classList.remove('hidden');
  show('room'); renderRoom();
  room.guest = new RoomGuest(code, me, {
    onOpen: (kind) => { room.kind = kind; $('room-wait').classList.add('hidden'); if (kind === 'relay') toast('직접 연결이 안 돼서 우회 연결로 들어왔어요. 조금 끊겨 보일 수 있어요.', 5000); },
    onMsg: (m) => guestOnMsg(room, m),
    onClose: (why) => { if (S.room === room) { toast(why, 5000); leaveRoom(true); } },
  });
  try { await room.guest.connect(); } catch (e) { toast(e.message, 5000); leaveRoom(true); }
}

function guestOnMsg(room, m) {
  if (m.t === 'room') { room.view = m.room; room.started = m.room.started; renderRoom(); return; }
  if (m.t === 'start') { startGuestGame(room, m.welcome, m.relay); return; }
  if (m.t === 'saved') { if (S.game) S.game.pendingSaved = m.delta || {}; applySaved(m.delta || {}); return; }
  if (m.t === 'kicked' || m.t === 'closed') return;
  if (S.game && S.game.client) S.game.client.onMsg(m);
}

function renderRoom() {
  const room = S.room; if (!room) return;
  const v = room.isHost ? roomView(room) : room.view;
  if (!v) { $('room-title').textContent = '방에 연결하는 중...'; $('room-teams').innerHTML = ''; return; }
  const myId = room.my.id;
  $('room-title').textContent = v.cfg.title;
  $('room-info').innerHTML = `<span class="tag">${v.cfg.size}:${v.cfg.size}</span><span class="tag">${esc(MAP_NAMES[v.cfg.map])}</span><span class="tag">목표 ${v.cfg.target}킬</span><span class="tag">${v.cfg.minutes}분</span>${v.cfg.fillBots ? `<span class="tag">빈자리 봇(${BOT_LEVELS[v.cfg.botLevel].name})</span>` : ''} · 방 코드 <code class="big">${esc(v.code)}</code>`;
  const CONN = { host: '방장', p2p: '직접 연결', relay: '우회 연결' };
  $('room-teams').innerHTML = [0, 1].map(t => {
    const list = v.members.filter(m => m.team === t);
    const slots = [];
    for (let i = 0; i < v.cfg.size; i++) {
      const m = list[i];
      slots.push(m ? `<div class="slot ${m.id === myId ? 'me' : ''}"><b>${esc(m.name)}</b> <span class="small muted">${CONN[m.conn] || ''}</span> <span class="ready ${m.ready ? 'on' : ''}">${m.conn === 'host' ? '★' : m.ready ? '준비 완료' : '대기'}</span></div>`
        : `<div class="slot empty">${v.cfg.fillBots ? '봇' : '빈자리'}</div>`);
    }
    return `<div class="team-col t${t}"><h3>${TEAM_NAME[t]}</h3>${slots.join('')}<button class="btn" data-team="${t}">${TEAM_NAME[t]}으로 가기</button></div>`;
  }).join('');
  $('room-teams').querySelectorAll('[data-team]').forEach(b => b.onclick = () => {
    const t = +b.dataset.team;
    if (room.isHost) { const me = room.members[0]; if (room.members.filter(x => x.team === t).length < room.cfg.size) { me.team = t; broadcastRoom(room); } }
    else room.guest.send({ t: 'rteam', team: t });
  });
  seg($('room-pref'), S.pref, (w) => {
    S.pref = w; localStorage.setItem('fps-pref', w);
    if (room.isHost) room.members[0].pref = w; else room.guest.send({ t: 'rpref', w });
  });
  const mine = v.members.find(m => m.id === myId);
  $('btn-ready').classList.toggle('hidden', room.isHost);
  $('btn-start').classList.toggle('hidden', !room.isHost);
  if (mine) $('btn-ready').textContent = mine.ready ? '준비 취소' : '준비';
  if (room.isHost) {
    const notReady = v.members.filter(m => !m.ready).length;
    const c = [0, 1].map(t => v.members.filter(m => m.team === t).length);
    const ok = v.cfg.fillBots || (c[0] > 0 && c[1] > 0);
    $('btn-start').disabled = !ok || notReady > 0 || v.started;
    $('room-hint').textContent = v.started ? '경기 중이에요.' : !ok ? '두 팀에 한 명 이상 있어야 해요. (또는 빈자리 봇 켜기)' : notReady ? `${notReady}명이 아직 준비하지 않았어요.` : '모두 준비됐어요! 시작을 누르세요.';
    const relays = v.members.filter(m => m.conn === 'relay').length;
    $('room-net').textContent = relays ? `우회 연결 ${relays}명: 직접 연결이 안 되는 컴퓨터예요. 3명 이상이면 끊김이 생길 수 있어요.` : '';
  } else { $('room-hint').textContent = room.started ? '경기가 진행 중이에요. 잠시 뒤 들어가요...' : '준비를 누르고 방장이 시작할 때까지 기다려요.'; $('room-net').textContent = ''; }
}
$('btn-ready').onclick = () => {
  const room = S.room; if (!room || room.isHost || !room.view) return;
  const mine = room.view.members.find(m => m.id === room.my.id);
  room.guest.send({ t: 'rready', v: !(mine && mine.ready) });
};
$('btn-start').onclick = () => {
  const room = S.room; if (!room || !room.isHost) return;
  initAudio();
  room.started = true;
  broadcastRoom(room); publishRoom();
  const humans = room.members.map(m => ({ id: m.id, uid: m.uid, name: m.name, team: m.team, pref: m.pref }));
  startHostGame({ ...room.cfg }, humans, room, {});
};
$('btn-leave').onclick = () => leaveRoom(false);

function leaveRoom(silent) {
  const room = S.room; if (!room) return;
  S.room = null;
  if (S.game) stopGame();
  if (room.isHost) { clearInterval(room.pubT); room.host.close(); net.closeRoom(room.code); }
  else if (room.guest) room.guest.leave();
  if (!silent) toast('방에서 나왔어요.', 1500);
  enterLobbyOrLogin();
}
function enterLobbyOrLogin() { if (S.online && S.me) enterLobby(); else show('login'); }

// ------------------------------------------------------------ 게임 (방장)
function startHostGame(cfg, humans, room, opts) {
  const myId = humans[0].id;
  const G = S.game = { sim: null, client: null, humans: new Set(humans.map(h => h.id)), room, myId, practice: !!opts.practice, queue: [] };
  const deliver = (id, msg) => {
    if (id === myId) { G.queue.push(msg); return; }
    const l = room && room.links.get(id);
    if (l) l.send(msg, msg.t !== 'w');
  };
  const sim = G.sim = new Sim(cfg, (to, msg) => {
    if (to === '*') for (const id of G.humans) deliver(id, msg); else deliver(to, msg);
  });
  for (const h of humans) sim.addPlayer(h);
  if (cfg.fillBots) sim.addBots(cfg.botLevel);
  sim.onEnd = (winner, results) => onHostEnd(G, winner, results);
  G.startedAt = Date.now();
  // 참가자들에게 시작 알리기
  for (const h of humans.slice(1)) { const l = room.links.get(h.id); if (l) l.send({ t: 'start', welcome: sim.welcome(h.id), relay: l.kind === 'relay' }); }
  G.client = makeClient(sim.welcome(myId), myId, (msg) => sim.onMsg(myId, msg), false);
  // 1초에 30번 판정, 20번 위치 보내기
  let last = performance.now(), acc = 0;
  G.tickT = setInterval(() => {
    const now = performance.now(); const dt = Math.min(0.1, (now - last) / 1000); last = now;
    sim.tick(dt);
    acc += dt;
    if (acc >= 0.05 && !sim.ended) { acc = 0; const pkt = sim.worldPacket(); for (const id of G.humans) deliver(id, pkt); }
    const q = G.queue; G.queue = [];
    for (const m of q) G.client && G.client.onMsg(m);
  }, 1000 / 30);
  show('game');
}

function makeClient(welcome, myId, send, relay) {
  return new GameClient({
    canvas: $('game-canvas'), welcome, myId, send, relay, settings: S.settings, pref: S.pref,
    saveSettings, onPref: (w) => { S.pref = w; localStorage.setItem('fps-pref', w); },
    onEnd: (m) => showResults(m), onQuit: () => quitGame(),
  });
}

async function onHostEnd(G, winner, results) {
  // 점수 저장 (사람이 2명 이상일 때만)
  const humans = results.filter(r => !r.bot && r.uid);
  if (G.practice || !S.online || humans.length < 2) { G.saveNote = G.practice ? '연습 경기는 랭킹에 저장되지 않아요.' : '사람이 2명 이상일 때만 랭킹에 저장돼요.'; return; }
  const enemyHumans = [0, 1].map(t => humans.some(r => r.team !== t));
  const payload = humans.map(r => ({ uid: r.uid, team: r.team, win: r.win && enemyHumans[r.team], kills: r.humanKills, hs: Math.min(r.hs, r.humanKills), deaths: r.deaths, dmg: r.dmg }));
  try {
    const out = await net.submitMatch(G.room.code + '-' + G.startedAt, G.sim.cfg.map, G.sim.cfg.size, payload);
    const delta = {}; for (const o of out || []) delta[o.uid] = o.delta;
    for (const l of G.room.links.values()) l.send({ t: 'saved', delta });
    G.saved = delta;
    if (G.shown) applySaved(delta);
  } catch (e) { toast('점수 저장 실패: ' + e.message, 6000); }
}

// ------------------------------------------------------------ 게임 (참가자)
function startGuestGame(room, welcome, relay) {
  if (S.game) stopGame();
  $('result').classList.add('hidden');
  const G = S.game = { client: null, room, myId: room.my.id };
  G.client = makeClient(welcome, room.my.id, (msg, rel) => room.guest.send(msg, rel !== false), relay);
  room.started = true;
  show('game');
}

function stopGame() {
  const G = S.game; if (!G) return;
  clearInterval(G.tickT);
  if (G.client) G.client.stop();
  S.game = null;
}

function quitGame() {
  const G = S.game;
  if (!G) return;
  if (G.practice) { stopGame(); $('result').classList.add('hidden'); openPractice(); return; }
  leaveRoom(false);
}

// ------------------------------------------------------------ 결과
function showResults(m) {
  const G = S.game; if (!G) return;
  const res = m.results;
  const mine = res.find(r => r.id === G.myId);
  const title = m.winner === -1 ? '무승부!' : `${TEAM_NAME[m.winner]} 승리!`;
  $('res-title').textContent = title;
  $('res-title').className = 'res-title t' + m.winner;
  $('res-sub').textContent = mine ? (m.winner === -1 ? '비겼어요' : mine.win ? '우리 팀이 이겼어요!' : '아쉽게 졌어요') : '';
  const mvp = [...res].sort((a, b) => (b.kills - a.kills) || (a.deaths - b.deaths))[0];
  $('res-body').innerHTML = [0, 1].map(t => `<div class="sb-team t${t}"><h3>${TEAM_NAME[t]} <b>${m.score[t]}</b></h3><table><tr><th>이름</th><th>킬</th><th>데스</th><th>헤드샷</th><th>피해</th><th>점수</th></tr>` +
    res.filter(r => r.team === t).sort((a, b) => b.kills - a.kills).map(r => `<tr class="${r.id === G.myId ? 'me' : ''}"><td>${r === mvp ? '👑 ' : ''}${esc(r.name)}${r.bot ? ' <small>봇</small>' : ''}</td><td>${r.kills}</td><td>${r.deaths}</td><td>${r.hs}</td><td>${r.dmg}</td><td class="delta" data-uid="${esc(r.uid || '')}">${r.bot ? '' : '…'}</td></tr>`).join('') + '</table></div>').join('');
  $('res-note').textContent = G.saveNote || (G.practice ? '연습 경기는 랭킹에 저장되지 않아요.' : '점수 저장 중...');
  if (G.practice) $('res-body').querySelectorAll('.delta').forEach(e => e.textContent = '');
  $('result').classList.remove('hidden');
  G.shown = true;
  if (G.saved) applySaved(G.saved);
  else if (G.pendingSaved) applySaved(G.pendingSaved);
  setTimeout(() => { if (S.game === G && G.saveNote) $('res-note').textContent = G.saveNote; }, 300);
}
function applySaved(delta) {
  $('res-body').querySelectorAll('.delta').forEach(e => { const d = delta[e.dataset.uid]; e.textContent = d === undefined ? '' : (d >= 0 ? '+' : '') + d; });
  $('res-note').textContent = '랭킹 점수가 저장됐어요.';
}
$('res-ok').onclick = () => {
  $('result').classList.add('hidden');
  const G = S.game;
  if (!G) return;
  const room = G.room;
  const practice = G.practice;
  stopGame();
  if (practice) { openPractice(); return; }
  if (room && S.room === room) {
    if (room.isHost) { room.started = false; room.members.forEach((m, i) => m.ready = i === 0); broadcastRoom(room); publishRoom(); }
    else room.started = false;
    show('room'); renderRoom();
  } else enterLobbyOrLogin();
};

// 실수로 창을 닫지 않게 (게임 중 Ctrl+W 등)
window.addEventListener('beforeunload', (e) => { if (S.game || S.room) { e.preventDefault(); e.returnValue = ''; } });

boot();

export { S, startHostGame, guestOnMsg, applySaved, WEAPONS, MAP_KEYS };
