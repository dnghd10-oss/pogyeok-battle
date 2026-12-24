// =====================================================================
// 방 연결: Supabase는 "처음 인사(연결 정보 교환)"에만 쓰고,
// 게임 데이터는 컴퓨터끼리 직접(WebRTC) 주고받아요.
// 직접 연결이 안 되는 컴퓨터는 Supabase를 거쳐(우회) 느리게 주고받아요.
// =====================================================================
import { ICE_SERVERS } from './config.js';

// 우회 연결이 많아지면 Supabase 무료 한도(초당 100개)를 넘지 않게 더 천천히 보내요
let relayCount = 0;
const relayInterval = (host) => host ? (relayCount > 3 ? 200 : 125) : 160;
const P2P_WAIT = 9000;

// 채널 만들기: 기본은 Supabase broadcast. 테스트에서는 바꿔 끼울 수 있어요.
let channelFactory = null;
export function setChannelFactory(f) { channelFactory = f; }
export function supabaseChannels(sb) {
  return (name, onMsg) => {
    const ch = sb.channel(name, { config: { broadcast: { self: false, ack: false } } });
    ch.on('broadcast', { event: 'm' }, ({ payload }) => onMsg(payload));
    const ready = new Promise((res, rej) => {
      let done = false;
      ch.subscribe((st) => {
        if (st === 'SUBSCRIBED' && !done) { done = true; res(); }
        else if ((st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') && !done) { done = true; rej(new Error('실시간 연결 실패 (' + st + ')')); }
      });
    });
    return { ready, send: (p) => ch.send({ type: 'broadcast', event: 'm', payload: p }), close: () => { try { sb.removeChannel(ch); } catch (e) { /* */ } } };
  };
}

export const randId = (n = 6) => Array.from({ length: n }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join('');

// ------------------------------------------------------------ 한 사람과의 연결
class PeerLink {
  constructor(peerId, onMsg, onClose) {
    this.peerId = peerId; this.onMsg = onMsg; this.onClose = onClose;
    this.kind = 'connecting'; this.open = false; this.closed = false;
    this.lastRecv = Date.now();
    this.relayQ = []; this.relayU = null; this.relayTimer = null;
  }
  recv(raw) {
    this.lastRecv = Date.now();
    let m = raw;
    if (typeof raw === 'string') { try { m = JSON.parse(raw); } catch (e) { return; } }
    if (m && m.b) { for (const x of m.b) if (x && !x.__ping && !x.__ready) this.onMsg(x); return; }
    if (m && m.__ping) return;
    this.onMsg(m);
  }
  send(msg, reliable = true) {
    if (this.closed) return;
    if (this.kind === 'p2p') {
      const ch = (!reliable && this.u && this.u.readyState === 'open') ? this.u : this.r;
      if (ch && ch.readyState === 'open') { try { ch.send(JSON.stringify(msg)); } catch (e) { /* 버퍼가 가득 차면 버림 */ } }
    } else if (this.kind === 'relay') {
      if (reliable) this.relayQ.push(msg); else this.relayU = msg;
    }
  }
  // 우회 연결은 1초에 8번만 묶어서 보내요
  startRelay(chan, host = false) {
    this.kind = 'relay'; this.relay = chan; this.isHostSide = host;
    if (host) relayCount++;
    const loop = () => {
      if (this.closed) return;
      const b = this.relayQ.splice(0, 60);
      if (this.relayU) { b.push(this.relayU); this.relayU = null; }
      if (b.length) { chan.send({ b }); this.lastSend = Date.now(); }
      else if (Date.now() - (this.lastSend || 0) > 2000) { chan.send({ b: [{ __ping: 1 }] }); this.lastSend = Date.now(); }
      this.relayTimer = setTimeout(loop, relayInterval(host));
    };
    loop();
  }
  close() {
    if (this.closed) return;
    this.closed = true; this.open = false;
    clearTimeout(this.relayTimer);
    if (this.relay && this.isHostSide) relayCount = Math.max(0, relayCount - 1);
    try { this.pc && this.pc.close(); } catch (e) { /* */ }
    try { this.relay && this.relay.close(); } catch (e) { /* */ }
    this.onClose && this.onClose();
  }
}

function setupChannel(link, ch, onReady) {
  ch.onmessage = (e) => link.recv(e.data);
  ch.onopen = onReady;
  ch.onclose = () => link.close();
  if (ch.readyState === 'open') onReady();
}

// ------------------------------------------------------------ 방장
export class RoomHost {
  // h: { onHello(info) -> null(허락) | '거절 이유', onJoin(id, info, link), onLeave(id), onMsg(id, msg) }
  constructor(code, h) { this.code = code; this.h = h; this.peers = new Map(); }

  async open() {
    this.ch = channelFactory('fps-' + this.code, (p) => this.onSig(p));
    await this.ch.ready;
    this.watch = setInterval(() => {
      const now = Date.now();
      for (const [id, l] of this.peers) {
        if (l.open && now - l.lastRecv > 9000) l.close();
        if (l.open && l.kind === 'p2p' && now - (l.pingT || 0) > 2000) { l.pingT = now; l.send({ __ping: 1 }, false); }
      }
    }, 1000);
  }

  sig(p) { this.ch.send(p); }

  async onSig(p) {
    if (!p || p.to && p.to !== 'host') return;
    if (p.k === 'hello') {
      if (this.peers.has(p.from)) return;
      const why = this.h.onHello(p.info);
      if (why) { this.sig({ k: 'reject', to: p.from, why }); return; }
      this.connect(p.from, p.info);
    } else if (p.k === 'answer') {
      const l = this.peers.get(p.from);
      if (l && l.pc && !l.pc.remoteDescription) { await l.pc.setRemoteDescription(p.sdp); for (const c of l.iceQ) l.pc.addIceCandidate(c).catch(() => {}); l.iceQ = []; }
    } else if (p.k === 'ice') {
      const l = this.peers.get(p.from);
      if (!l || !l.pc) return;
      if (l.pc.remoteDescription) l.pc.addIceCandidate(p.c).catch(() => {}); else l.iceQ.push(p.c);
    } else if (p.k === 'bye') {
      const l = this.peers.get(p.from); if (l) l.close();
    }
  }

  connect(id, info) {
    const l = new PeerLink(id, (m) => this.h.onMsg(id, m), () => {
      this.peers.delete(id);
      if (l.wasOpen) this.h.onLeave(id);
    });
    l.info = info; l.iceQ = [];
    this.peers.set(id, l);
    const markOpen = (kind) => {
      if (l.open || l.closed) return;
      l.open = true; l.wasOpen = true; l.kind = kind; l.lastRecv = Date.now();
      clearTimeout(l.fallbackT);
      this.h.onJoin(id, info, l);
    };
    l.useRelay = async () => {
      if (l.kind === 'relay' || l.closed) return;
      try { l.pc && l.pc.close(); } catch (e) { /* */ }
      l.pc = null;
      const chan = channelFactory('fps-' + this.code + '-' + id, (m) => {
        if (m && m.b && m.b.some(x => x && x.__ready)) markOpen('relay');
        l.recv(m);
      });
      await chan.ready.catch(() => null);
      l.startRelay(chan, true);
      this.sig({ k: 'relay', to: id });
      l.fallbackT = setTimeout(() => { if (!l.open) l.close(); }, 12000);
    };
    if (typeof RTCPeerConnection === 'undefined' || info.forceRelay) { l.useRelay(); return; }
    const pc = l.pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    l.r = pc.createDataChannel('r', { ordered: true });
    l.u = pc.createDataChannel('u', { ordered: false, maxRetransmits: 0 });
    let opened = 0;
    const ready = () => { opened++; if (opened === 2) { l.kind = 'p2p'; markOpen('p2p'); } };
    setupChannel(l, l.r, ready); setupChannel(l, l.u, ready);
    l.r.onclose = () => { if (l.kind === 'p2p') l.close(); };
    l.u.onclose = () => {};
    pc.onicecandidate = (e) => { if (e.candidate) this.sig({ k: 'ice', to: id, from: 'host', c: e.candidate.toJSON() }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed' && l.kind === 'p2p') l.close(); };
    (async () => {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.sig({ k: 'offer', to: id, from: 'host', sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : pc.localDescription });
    })().catch(() => l.useRelay());
    l.fallbackT = setTimeout(() => { if (!l.open) l.useRelay(); }, P2P_WAIT);
  }

  kick(id, why) { const l = this.peers.get(id); if (l) { l.send({ t: 'kicked', why }); setTimeout(() => l.close(), 300); } }

  close() {
    clearInterval(this.watch);
    for (const l of [...this.peers.values()]) { l.send({ t: 'closed' }); }
    setTimeout(() => { for (const l of [...this.peers.values()]) l.close(); try { this.ch.close(); } catch (e) { /* */ } }, 300);
  }
}

// ------------------------------------------------------------ 참가자
export class RoomGuest {
  // h: { onOpen(kind), onMsg(msg), onClose(why) }
  constructor(code, info, h) { this.code = code; this.info = info; this.h = h; this.id = info.id; }

  async connect() {
    this.ch = channelFactory('fps-' + this.code, (p) => this.onSig(p));
    await this.ch.ready;
    this.link = new PeerLink('host', (m) => this.onData(m), () => { if (!this.leaving) this.h.onClose(this.closeWhy || '방장과 연결이 끊겼어요.'); });
    this.link.iceQ = [];
    const hello = () => this.ch.send({ k: 'hello', from: this.id, info: this.info });
    hello();
    this.helloT = setInterval(() => { if (!this.gotOffer && !this.link.open) hello(); }, 2000);
    this.giveUpT = setTimeout(() => {
      if (!this.link.open) { this.leaving = true; this.cleanup(); this.h.onClose(this.gotOffer ? '방장 컴퓨터와 연결하지 못했어요.' : '방장이 응답하지 않아요. (방이 닫혔을 수 있어요)'); }
    }, 25000);
    this.watch = setInterval(() => {
      const l = this.link;
      if (l.open && Date.now() - l.lastRecv > 9000) { this.closeWhy = '방장과 연결이 끊겼어요.'; l.close(); }
      if (l.open && l.kind === 'p2p' && Date.now() - (l.pingT || 0) > 2000) { l.pingT = Date.now(); l.send({ __ping: 1 }, false); }
    }, 1000);
  }

  onData(m) {
    if (m.t === 'kicked' || m.t === 'closed') { this.closeWhy = m.t === 'closed' ? '방장이 방을 닫았어요.' : (m.why || '방에서 나가게 되었어요.'); }
    this.h.onMsg(m);
  }

  markOpen(kind) {
    const l = this.link;
    if (l.open) return;
    l.open = true; l.kind = kind; l.lastRecv = Date.now();
    clearTimeout(this.giveUpT); clearInterval(this.helloT);
    this.h.onOpen(kind);
  }

  async onSig(p) {
    if (!p || p.to !== this.id) return;
    const l = this.link;
    if (p.k === 'reject') { this.leaving = true; this.cleanup(); this.h.onClose(p.why); return; }
    if (p.k === 'offer') {
      if (this.gotOffer) return;
      this.gotOffer = true;
      if (typeof RTCPeerConnection === 'undefined') return;
      const pc = l.pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      let opened = 0;
      pc.ondatachannel = (e) => {
        const ch = e.channel;
        if (ch.label === 'r') l.r = ch; else l.u = ch;
        setupChannel(l, ch, () => { opened++; if (opened === 2) { l.kind = 'p2p'; this.markOpen('p2p'); } });
        if (ch.label === 'r') ch.onclose = () => { if (l.kind === 'p2p') l.close(); };
        else ch.onclose = () => {};
      };
      pc.onicecandidate = (e) => { if (e.candidate) this.ch.send({ k: 'ice', to: 'host', from: this.id, c: e.candidate.toJSON() }); };
      await pc.setRemoteDescription(p.sdp);
      for (const c of l.iceQ) pc.addIceCandidate(c).catch(() => {});
      l.iceQ = [];
      const ans = await pc.createAnswer();
      await pc.setLocalDescription(ans);
      this.ch.send({ k: 'answer', to: 'host', from: this.id, sdp: pc.localDescription.toJSON ? pc.localDescription.toJSON() : pc.localDescription });
    } else if (p.k === 'ice') {
      if (l.pc && l.pc.remoteDescription) l.pc.addIceCandidate(p.c).catch(() => {}); else l.iceQ.push(p.c);
    } else if (p.k === 'relay') {
      if (l.kind === 'relay') return;
      this.gotOffer = true;
      try { l.pc && l.pc.close(); } catch (e) { /* */ }
      l.pc = null;
      const chan = channelFactory('fps-' + this.code + '-' + this.id, (m) => l.recv(m));
      await chan.ready;
      l.startRelay(chan);
      l.relayQ.push({ __ready: 1 });
      this.markOpen('relay');
    }
  }

  send(m, reliable = true) { if (this.link && this.link.open) this.link.send(m, reliable); }

  cleanup() {
    clearInterval(this.helloT); clearTimeout(this.giveUpT); clearInterval(this.watch);
    try { this.ch && this.ch.close(); } catch (e) { /* */ }
  }
  leave() {
    this.leaving = true;
    try { this.ch && this.ch.send({ k: 'bye', from: this.id, to: 'host' }); } catch (e) { /* */ }
    if (this.link) this.link.close();
    setTimeout(() => this.cleanup(), 200);
  }
}
