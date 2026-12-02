// Multiplayer: up to 8 players share a room and see each other walk and drive around campus.
//
// Browsers connect straight to each other (WebRTC) through PeerJS. The host's browser is the
// hub: everyone else connects to it, and it passes each player's position on to the others.
// PeerJS's free public server only introduces the browsers to each other. When a network
// blocks direct connections (school and work Wi-Fi often do), a relay (TURN) server carries
// the traffic instead: Metered's free Open Relay when it's set up below, else PeerJS's own.
//
// Each player still plays their own game: their own students, imps, missions and Chapel
// Credits. Shared: where you are (on foot, jumping, on a bike, in a vehicle, or inside a
// building) and the room chat. Chat goes through the host, which filters out bad words
// (every player's game filters what it shows too, in case someone's game doesn't).

import * as THREE from 'three';
import { makePerson, makeLabel, makeVehicle, animatePerson, poseRider, randomLook, VEHICLE_TYPES } from './models.js';
import { cleanText } from './filter.js';
import { cleanRef, myRefId } from './referral.js';
import { mulberry32 } from './physics.js';
import { groundY } from './terrain.js';

const PREFIX = 'grand-mustang-auto-room-';
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const CODE_LEN = 5;
const PROTOCOL = 2; // bump when messages change, so an old cached copy of the game can't join
export const CHAT_MAX = 120; // characters per chat message
const CHAT_GAP = 700; // ms: the host drops chat from a player faster than this (spam)
export const MAX_PLAYERS = 8;
const SEND_EVERY = 0.1; // seconds between position updates
const RENDER_DELAY = 120; // ms: draw others slightly in the past so motion stays smooth
const STALE_MS = 90000; // drop a player we haven't heard from in this long
// Shirt colors for the other players, so friends are easy to tell apart (and from you, in navy)
const SHIRTS = [0xd8342b, 0x2fa84f, 0xf08c1a, 0x8e44ad, 0x17a2b8, 0xe84393, 0xf1c40f, 0x6d4c41];

// Relay servers for networks that block direct connections. From a free Metered account
// (https://www.metered.ca/tools/openrelay/): the app name (the part before .metered.live)
// and the TURN API key. This key is meant to be used from web pages, so it's fine to have it
// here in the public code; the free plan is capped at 20 GB a month, so it can't run up a bill.
const METERED_APP = 'gma';
const METERED_KEY = 'd61ce1b2d0f185b4d9b6affee3d594362f11';
const JOIN_TIMEOUT = 25000; // ms: going through a relay takes longer than a direct connection
const BLOCKED = 'Couldn\'t connect to the host. One of your networks (school or work Wi-Fi often does this) is blocking connections between devices. Try again, or have one of you switch to phone data.';

let iceServers = null;
async function relayServers() {
  if (!METERED_APP || !METERED_KEY) return null; // PeerJS's built-in servers
  if (!iceServers) {
    iceServers = fetch(`https://${METERED_APP}.metered.live/api/v1/turn/credentials?apiKey=${encodeURIComponent(METERED_KEY)}`,
      AbortSignal.timeout ? { signal: AbortSignal.timeout(6000) } : {})
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
      .then((list) => (Array.isArray(list) && list.length ? [{ urls: 'stun:stun.l.google.com:19302' }, ...list] : null))
      .catch((err) => { console.warn('multiplayer: relay servers unavailable', err); iceServers = null; return null; });
  }
  return iceServers;
}

let peerScript = null;
function loadPeerJS() {
  if (window.Peer) return Promise.resolve(window.Peer);
  if (!peerScript) {
    peerScript = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'vendor/peerjs/peerjs.min.js';
      s.onload = () => (window.Peer ? resolve(window.Peer) : reject(new Error('PeerJS did not load')));
      s.onerror = () => { peerScript = null; reject(new Error('Could not load the multiplayer code. Check your connection.')); };
      document.head.appendChild(s);
    });
  }
  return peerScript;
}

// ?signal=localhost:9000 points at your own PeerJS server (handy for testing offline)
async function peerOptions() {
  const sig = new URLSearchParams(location.search).get('signal');
  const opts = { debug: 0 };
  const ice = await relayServers();
  if (ice) opts.config = { iceServers: ice };
  if (sig) {
    const [host, port] = sig.split(':');
    Object.assign(opts, { host, port: Number(port) || 9000, path: '/', secure: location.protocol === 'https:' && host !== 'localhost' });
  }
  return opts;
}

export function cleanName(s) {
  return cleanText(String(s ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16));
}
export function cleanChat(s) {
  return cleanText(String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX));
}
export function cleanCode(s) {
  return String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
}
export function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function randomCode() {
  let c = '';
  for (let i = 0; i < CODE_LEN; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  return c;
}
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
function angleLerp(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function friendlyError(err) {
  switch (err && err.type) {
    case 'peer-unavailable': return 'No room with that code. Check the code, and make sure the host is still in the game.';
    case 'browser-incompatible': return 'This browser can\'t do multiplayer. Try a recent Chrome, Safari, Edge or Firefox.';
    case 'network':
    case 'server-error':
    case 'socket-error':
    case 'socket-closed': return 'Couldn\'t reach the multiplayer server. Check your internet connection and try again.';
    default: return (err && err.message) || 'Something went wrong connecting. Try again.';
  }
}

// Another player as you see them: a person with a name tag, or the vehicle they're driving
class RemotePlayer {
  constructor(net, id, name, slot, info = {}) {
    this.net = net;
    this.id = id;
    this.name = name;
    this.ref = cleanRef(info.ref);
    this.by = cleanRef(info.by);
    this.root = new THREE.Group();
    const seed = [...(name + id)].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);
    const look = randomLook(mulberry32(seed));
    look.shirt = SHIRTS[slot % SHIRTS.length];
    this.color = '#' + look.shirt.toString(16).padStart(6, '0');
    this.person = makePerson(look);
    this.root.add(this.person);
    this.label = makeLabel(name, null, { width: 3.4, border: this.color });
    this.label.material.depthTest = false; // readable even behind a car or a tree
    this.label.renderOrder = 10;
    this.root.add(this.label);
    this.vehicles = {}; // one mesh per vehicle type+color they've driven
    this.vehicle = null;
    this.buf = [];
    this.mode = 'walk';
    this.place = '';
    this.phase = 0;
    this.lastHeard = performance.now();
    this.root.visible = false;
    net.game.scene.add(this.root);
  }

  push(s) {
    if (!finite(s.x) || !finite(s.z) || !finite(s.h)) return;
    this.lastHeard = performance.now();
    this.buf.push({ ...s, t: this.lastHeard });
    if (this.buf.length > 20) this.buf.shift();
  }

  vehicleMesh(type, color) {
    if (!VEHICLE_TYPES[type]) return null;
    const key = `${type}:${color}`;
    if (!this.vehicles[key]) {
      const m = makeVehicle(type, finite(color) ? color : VEHICLE_TYPES[type].colors[0]);
      m.rotation.order = 'YXZ';
      m.visible = false;
      const top = new THREE.Box3().setFromObject(m).max.y;
      m.userData.labelY = VEHICLE_TYPES[type].rider ? 2.65 : top + 0.8; // over the rider's head
      this.root.add(m);
      this.vehicles[key] = m;
    }
    return this.vehicles[key];
  }

  update(dt, now) {
    const buf = this.buf;
    if (!buf.length) return;
    const rt = now - RENDER_DELAY;
    while (buf.length > 2 && buf[1].t <= rt) buf.shift();
    let a = buf[0], b = buf[1] || buf[0];
    const k = b.t > a.t ? Math.min(1, Math.max(0, (rt - a.t) / (b.t - a.t))) : 1;
    const s = k >= 1 ? b : a;
    this.mode = s.m;
    this.place = s.at || '';
    if (s.m === 'in') { this.root.visible = false; return; }
    this.root.visible = true;
    const x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, h = angleLerp(a.h, b.h, k);

    const vm = s.m === 'car' && s.v ? this.vehicleMesh(s.v.k, s.v.c) : null;
    if (vm !== this.vehicle) {
      if (this.vehicle) this.vehicle.visible = false;
      this.vehicle = vm;
      if (vm) vm.visible = true;
    }
    const rider = vm && VEHICLE_TYPES[s.v.k].rider;
    if (rider) {
      // On a bike or scooter: draw them riding it
      if (this.person.parent !== vm) vm.add(this.person);
      this.phase += (finite(s.sp) ? Math.abs(s.sp) : 0) * dt * 1.4;
      poseRider(this.person, rider, this.phase);
    } else if (this.person.parent !== this.root) {
      this.root.add(this.person);
    }
    if (vm) {
      this.person.visible = !!rider;
      const av = a.v && a.v.k === s.v.k ? a.v : s.v, bv = b.v && b.v.k === s.v.k ? b.v : s.v;
      const y = finite(av.y) && finite(bv.y) ? av.y + (bv.y - av.y) * k : groundY(x, z);
      this.root.position.set(x, y, z);
      vm.rotation.set(finite(s.v.rx) ? s.v.rx : 0, h, finite(s.v.rz) ? s.v.rz : 0);
      const ud = vm.userData;
      if (ud.rotor) { ud.rotor.rotation.y += dt * 30; if (ud.tailRotor) ud.tailRotor.rotation.x += dt * 50; }
      this.label.position.y = ud.labelY;
    } else {
      this.person.visible = true;
      const ja = finite(a.j) ? a.j : 0, jb = finite(b.j) ? b.j : 0, jump = ja + (jb - ja) * k;
      this.root.position.set(x, groundY(x, z) + jump, z);
      this.person.position.set(0, 0, 0);
      this.person.rotation.set(0, h, 0);
      const sp = finite(s.sp) ? Math.abs(s.sp) : 0;
      this.phase += sp * dt * 2.2;
      animatePerson(this.person, this.phase, Math.min(1.2, sp / 5), { airborne: jump > 0.05 });
      this.label.position.y = 2.45;
    }
  }

  dispose() {
    this.net.game.scene.remove(this.root);
  }
}

export class Net {
  constructor(game, name) {
    this.game = game;
    this.name = cleanName(name) || 'Mustang';
    this.peer = null;
    this.isHost = false;
    this.code = null;
    this.myId = null;
    this.hostConn = null; // guest: the connection to the host
    this.conns = new Map(); // host: id -> { conn, name, slot }
    this.remotes = new Map(); // id -> RemotePlayer
    this.sendT = 0;
    this.nextSlot = 1;
    this.closed = false;
    this.onChange = () => {};
    this.onClosed = () => {};
    this.onChat = () => {}; // (name, color, text) when someone else says something
    this.onMeet = () => {}; // (remote) when a player turns up, for the invite bonus
  }

  // What we tell the room about ourselves, for the invite bonus (referral.js)
  get refInfo() { return { ref: myRefId(), by: this.game.save.referredBy || '' }; }

  get count() { return this.remotes.size + 1; }

  async createPeer(id) {
    const [Peer, opts] = await Promise.all([loadPeerJS(), peerOptions()]);
    return new Promise((resolve, reject) => {
      const peer = id ? new Peer(id, opts) : new Peer(opts);
      const fail = (err) => { peer.destroy(); reject(err); };
      peer.once('open', () => { peer.off('error', fail); resolve(peer); });
      peer.once('error', fail);
    });
  }

  watchPeer() {
    this.peer.on('error', (err) => { if (err.type !== 'peer-unavailable') console.warn('multiplayer:', err.type, err); });
    // Lost the matchmaking server (not the players): reconnect so new friends can still join
    this.peer.on('disconnected', () => { if (!this.closed) setTimeout(() => this.peer && !this.peer.destroyed && this.peer.reconnect(), 2000); });
  }

  // ---------- host ----------

  async host() {
    for (let tries = 0; ; tries++) {
      const code = randomCode();
      try {
        this.peer = await this.createPeer(PREFIX + code);
        this.code = code;
        break;
      } catch (err) {
        if (err.type === 'unavailable-id' && tries < 5) continue; // that code's taken: pick another
        throw new Error(friendlyError(err));
      }
    }
    this.isHost = true;
    this.myId = 'h';
    this.watchPeer();
    this.peer.on('connection', (conn) => this.acceptGuest(conn));
    return this.code;
  }

  acceptGuest(conn) {
    let id = null;
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (!id) {
        if (msg.t !== 'hello') return;
        if (msg.v !== PROTOCOL) { conn.send({ t: 'nope', why: 'version' }); setTimeout(() => conn.close(), 500); return; }
        if (this.count >= MAX_PLAYERS) { conn.send({ t: 'nope', why: 'full' }); setTimeout(() => conn.close(), 500); return; }
        id = 'p' + this.nextSlot;
        const slot = this.nextSlot++;
        const name = cleanName(msg.name) || 'Mustang';
        const info = { ref: cleanRef(msg.ref), by: cleanRef(msg.by) };
        this.conns.set(id, { conn, name, slot, info, lastChat: 0 });
        const players = [{ id: 'h', name: this.name, slot: 0, ...this.refInfo }];
        for (const [pid, c] of this.conns) if (pid !== id) players.push({ id: pid, name: c.name, slot: c.slot, ...c.info });
        conn.send({ t: 'welcome', v: PROTOCOL, id, players });
        this.broadcast({ t: 'join', id, name, slot, ...info }, id);
        this.addRemote(id, name, slot, true, info);
        return;
      }
      if (msg.t === 's') {
        const r = this.remotes.get(id);
        if (r) r.push(msg);
        this.broadcast({ ...msg, id }, id);
      } else if (msg.t === 'c') {
        const c = this.conns.get(id), now = performance.now();
        if (!c || now - c.lastChat < CHAT_GAP) return;
        c.lastChat = now;
        const text = cleanChat(msg.text);
        if (!text) return;
        this.broadcast({ t: 'c', id, text }, id);
        this.heardChat(id, text);
      }
    });
    const gone = () => {
      if (!id || !this.conns.has(id)) return;
      this.conns.delete(id);
      this.broadcast({ t: 'leave', id });
      this.removeRemote(id, true);
      id = null;
    };
    conn.on('close', gone);
    conn.on('error', gone);
  }

  broadcast(msg, except) {
    for (const [id, c] of this.conns) {
      if (id === except || !c.conn.open) continue;
      try { c.conn.send(msg); } catch { /* closing */ }
    }
  }

  // ---------- guest ----------

  async join(code) {
    code = cleanCode(code);
    if (code.length !== CODE_LEN) throw new Error(`Room codes are ${CODE_LEN} letters and numbers.`);
    try {
      this.peer = await this.createPeer(null);
    } catch (err) {
      throw new Error(friendlyError(err));
    }
    this.watchPeer();
    this.code = code;
    return new Promise((resolve, reject) => {
      let done = false;
      const finish = (err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        this.peer.off('error', onErr);
        if (err) { this.leave(true); reject(new Error(err)); } else resolve();
      };
      const onErr = (err) => finish(friendlyError(err));
      this.peer.on('error', onErr);
      const timer = setTimeout(() => finish(BLOCKED), JOIN_TIMEOUT);
      const conn = this.peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      this.hostConn = conn;
      let opened = false;
      conn.on('open', () => { opened = true; conn.send({ t: 'hello', v: PROTOCOL, name: this.name, ...this.refInfo }); });
      // The connection between the two devices couldn't be made, even through the relay
      conn.on('error', (err) => { if (!done) { console.warn('multiplayer:', err.type, err); finish(BLOCKED); } });
      conn.on('data', (msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (msg.t === 'welcome') {
          this.myId = msg.id;
          for (const p of msg.players || []) this.addRemote(p.id, cleanName(p.name) || 'Mustang', p.slot | 0, false, p);
          finish(null);
        } else if (msg.t === 'nope') {
          finish(msg.why === 'full' ? `That room is full (${MAX_PLAYERS} players).` : 'Your game is out of date. Reload the page and try again.');
        } else if (msg.t === 'join') {
          this.addRemote(msg.id, cleanName(msg.name) || 'Mustang', msg.slot | 0, true, msg);
        } else if (msg.t === 'leave') {
          this.removeRemote(msg.id, true);
        } else if (msg.t === 's') {
          const r = this.remotes.get(msg.id);
          if (r) r.push(msg);
        } else if (msg.t === 'c') {
          this.heardChat(msg.id, cleanChat(msg.text));
        }
      });
      conn.on('close', () => {
        if (!done) { finish(opened ? 'The room closed.' : BLOCKED); return; }
        if (this.closed) return;
        this.leave(true);
        this.onClosed('The host left, so the room closed. You\'re playing solo now.');
      });
    });
  }

  // ---------- players ----------

  addRemote(id, name, slot, announce, info) {
    if (this.remotes.has(id) || id === this.myId) return;
    const r = new RemotePlayer(this, id, name, slot, info);
    this.remotes.set(id, r);
    if (announce) this.game.toast(`👋 <b>${escapeHTML(name)}</b> joined the room.`);
    this.onChange();
    this.onMeet(r);
  }

  // ---------- chat ----------

  sendChat(text) {
    text = cleanChat(text);
    if (!text || this.closed) return null;
    if (this.isHost) this.broadcast({ t: 'c', id: 'h', text });
    else if (this.hostConn && this.hostConn.open) { try { this.hostConn.send({ t: 'c', text }); } catch { return null; } }
    return text;
  }

  heardChat(id, text) {
    const r = this.remotes.get(id);
    if (!r || !text) return;
    this.onChat(r.name, r.color, text);
  }

  removeRemote(id, announce) {
    const r = this.remotes.get(id);
    if (!r) return;
    r.dispose();
    this.remotes.delete(id);
    if (announce) this.game.toast(`<b>${escapeHTML(r.name)}</b> left the room.`);
    this.onChange();
  }

  // What everyone else needs to draw you
  myState() {
    const g = this.game, p = g.player;
    const s = { t: 's', x: +p.x.toFixed(2), z: +p.z.toFixed(2), h: +p.heading.toFixed(3), m: 'walk', sp: 0 };
    if (g.interior) { s.m = 'in'; s.at = g.interior.name; return s; }
    const v = p.vehicle;
    if (v) {
      s.m = 'car';
      s.v = { k: v.type, c: v.color, y: +v.mesh.position.y.toFixed(2), rx: +v.mesh.rotation.x.toFixed(3), rz: +v.mesh.rotation.z.toFixed(3) };
    } else if (g.state === 'play') {
      s.sp = +p.speed.toFixed(2);
      if (p.jumpH > 0.02) s.j = +p.jumpH.toFixed(2);
    }
    if (v && v.spec.rider) s.sp = +v.speed.toFixed(2);
    if (g.sport) s.at = 'playing a game';
    return s;
  }

  update(dt) {
    if (this.closed) return;
    this.sendT -= dt;
    if (this.sendT <= 0) {
      this.sendT = SEND_EVERY;
      const s = this.myState();
      if (this.isHost) this.broadcast({ ...s, id: 'h' });
      else if (this.hostConn && this.hostConn.open) { try { this.hostConn.send(s); } catch { /* closing */ } }
    }
    const now = performance.now();
    for (const r of [...this.remotes.values()]) {
      if (now - r.lastHeard > STALE_MS) {
        if (this.isHost) { const c = this.conns.get(r.id); if (c) c.conn.close(); }
        this.removeRemote(r.id, true);
        continue;
      }
      r.update(dt, now);
    }
  }

  players() {
    const list = [{ name: this.name, you: true, color: '#1f3a6e', place: '' }];
    for (const r of this.remotes.values()) list.push({ name: r.name, color: r.color, place: r.mode === 'in' ? r.place : (r.place || '') });
    return list;
  }

  inviteLink() {
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('room', this.code);
    u.searchParams.set('ref', myRefId()); // a new player joining from it counts as your invite
    const sig = new URLSearchParams(location.search).get('signal');
    if (sig) u.searchParams.set('signal', sig);
    return u.toString();
  }

  leave(quiet = false) {
    if (this.closed) return;
    this.closed = true;
    for (const id of [...this.remotes.keys()]) this.removeRemote(id, false);
    try { if (this.hostConn) this.hostConn.close(); } catch { /* already closed */ }
    for (const c of this.conns.values()) { try { c.conn.close(); } catch { /* already closed */ } }
    this.conns.clear();
    if (this.peer && !this.peer.destroyed) {
      const peer = this.peer;
      // Give the goodbye a moment to go out before tearing the connection down
      setTimeout(() => peer.destroy(), quiet ? 0 : 300);
    }
    this.onChange();
  }
}
