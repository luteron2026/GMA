// Multiplayer: everyone who picks Multiplayer plays on the same online campus, and sees the
// others walk and drive around.
//
// Browsers connect straight to each other (WebRTC) through PeerJS. There's no game server:
// one player's browser is the hub for a group of up to 8. Everyone else in the group connects
// to it, and it passes each player's position on to the others. The groups have fixed names
// (room 1, room 2, ...), so nobody needs a code: Multiplayer joins the first room with space,
// and the first player into an empty room becomes its hub. Players never see the rooms; while
// 8 or fewer are on, everyone is together. When the hub leaves, the player who's been there
// longest takes over and the rest reconnect to them, so the room carries on. A player left
// alone in a room looks for a room with players and space every 30 seconds, so players don't
// stay spread out as people leave.
//
// PeerJS's free public server only introduces the browsers to each other. When a network
// blocks direct connections (school and work Wi-Fi often do), a relay (TURN) server carries
// the traffic instead: Metered's free Open Relay when it's set up below, else PeerJS's own.
// To spend less of the relay's monthly allowance, players only send when they've moved (and a
// heartbeat every 2 seconds), and players far apart on campus get each other's position once a
// second instead of 10 times.
//
// Each player still plays their own game: their own students, imps, missions and Chapel
// Credits. Shared: where you are (on foot, jumping, on a bike, in a vehicle, or inside a
// building) and the chat. Chat goes through the hub, which filters out bad words (every
// player's game filters what it shows too, in case someone's game doesn't).

import * as THREE from 'three';
import { makePerson, dressPerson, makeLabel, makeVehicle, animatePerson, poseRider, randomLook, VEHICLE_TYPES } from './models.js';
import { cleanLook } from './data/wardrobe.js';
import { cleanText } from './filter.js';
import { cleanRef, myRefId } from './referral.js';
import { mulberry32 } from './physics.js';
import { groundY } from './terrain.js';

const PROTOCOL = 3; // bump when messages change, so an old cached copy of the game can't join
const PREFIX = `grand-mustang-auto-online-${PROTOCOL}-`; // + room number
export const ROOM_SIZE = 8; // players per room: the hub's connection carries everyone's moves
export const ROOMS = 12;
const roomId = (n) => PREFIX + n;
export const CHAT_MAX = 120; // characters per chat message
const CHAT_GAP = 700; // ms: the hub drops chat from a player faster than this (spam)
const SEND_EVERY = 0.1; // seconds between position updates while moving
const HEARTBEAT = 2000; // ms: send at least this often, even standing still or with the tab hidden
const PING_EVERY = 2000; // ms: guests ping the hub, which answers at once even with its tab hidden
const HUB_SILENT = 7000; // ms: no word from the hub this long means it's gone
const GUEST_SILENT = 12000; // ms: the hub drops a player it hasn't heard from (not even a ping) this long
const FAR = 150; // m: players farther apart than this get each other's position...
const FAR_EVERY = 1000; // ms: ...this often
const LONELY_CHECK = 30000; // ms: a hub alone in its room looks for players in the other rooms this often
const RENDER_DELAY = 120; // ms: draw others slightly in the past so motion stays smooth
const STALE_MS = 30000; // drop a player we haven't heard from in this long
// Shirt colors for the other players, so they're easy to tell apart (and from you, in navy)
const SHIRTS = [0xd8342b, 0x2fa84f, 0xf08c1a, 0x8e44ad, 0x17a2b8, 0xe84393, 0xf1c40f, 0x6d4c41];

// Relay servers for networks that block direct connections. From a free Metered account
// (https://www.metered.ca/tools/openrelay/): the app name (the part before .metered.live)
// and the TURN API key. This key is meant to be used from web pages, so it's fine to have it
// here in the public code; the free plan is capped at 20 GB a month, so it can't run up a bill.
const METERED_APP = 'gma';
const METERED_KEY = 'd61ce1b2d0f185b4d9b6affee3d594362f11';
const JOIN_TIMEOUT = 25000; // ms: going through a relay takes longer than a direct connection
const BLOCKED = 'Couldn\'t connect to the other players. Your network (school or work Wi-Fi often does this) may be blocking connections between devices. Try again, or switch to phone data.';
const OUTDATED = 'Your game is out of date. Reload the page and try again.';
const wait = (ms) => new Promise((res) => setTimeout(res, ms));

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
export function cleanRoom(s) {
  const n = parseInt(s, 10);
  return n >= 1 && n <= ROOMS ? n : 0;
}
export function escapeHTML(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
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
    this.slot = slot;
    this.ref = cleanRef(info.ref);
    this.key = this.ref || 'name:' + name.toLowerCase(); // remembers who you muted
    this.by = cleanRef(info.by);
    this.root = new THREE.Group();
    const seed = [...(name + id)].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7);
    // Their own clothes from the dressing room, or (an older version of the game) a random look
    let look;
    if (info.look) look = cleanLook(info.look);
    else { look = randomLook(mulberry32(seed)); look.shirt = SHIRTS[slot % SHIRTS.length]; }
    this.color = '#' + SHIRTS[slot % SHIRTS.length].toString(16).padStart(6, '0'); // their name tag and chat color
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

  setLook(look) { dressPerson(this.person, cleanLook(look)); }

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
    this.room = 0; // which room we're in (players never see it)
    this.hubPeer = null; // hub: our PeerJS peer, holding the room's name
    this.guestPeer = null; // our PeerJS peer with a random name, for connecting to a hub
    this.isHost = false;
    this.myId = null;
    this.hostConn = null; // guest: the connection to the hub
    this.heardHub = 0;
    this.lastPing = 0;
    this.conns = new Map(); // hub: id -> { conn, name, slot, info, lastChat, pos, fwd }
    this.remotes = new Map(); // id -> RemotePlayer
    this.nextSlot = 1;
    this.sendT = 0;
    this.lastSent = 0;
    this.lastKey = '';
    this.busy = false; // finding a room: at the start, or after the hub left
    this.seeking = false; // alone in our room, looking for players in the others
    this.lonelySince = 0;
    this.closed = false;
    this.onChange = () => {};
    this.onClosed = () => {}; // (message) when we've lost the other players for good
    this.onNotice = () => {}; // (message) something worth telling the player
    this.onChat = () => {}; // (name, color, text, key) when someone else says something
    this.onMeet = () => {}; // (remote) when a player turns up, for the invite bonus
    this.timer = setInterval(() => this.tick(), 1000);
  }

  // What we tell the room about ourselves, for the invite bonus (referral.js)
  get refInfo() { return { ref: myRefId(), by: this.game.save.referredBy || '', look: this.game.player.look }; }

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

  watchPeer(peer) {
    peer.on('error', (err) => { if (err.type !== 'peer-unavailable') console.warn('multiplayer:', err.type, err); });
    // Lost the matchmaking server (not the players): reconnect so new players can still join
    peer.on('disconnected', () => {
      if (!this.closed) setTimeout(() => { if (!this.closed && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 2000);
    });
  }

  async guest() {
    if (!this.guestPeer || this.guestPeer.destroyed) {
      let peer;
      try { peer = await this.createPeer(null); } catch (err) { throw new Error(friendlyError(err)); }
      if (this.closed) { peer.destroy(); this.checkOpen(); }
      this.guestPeer = peer;
      this.watchPeer(peer);
    }
    return this.guestPeer;
  }

  checkOpen() { if (this.closed) throw new Error('Left multiplayer.'); }

  // ---------- finding a room ----------

  // Multiplayer: get into the first room with space. `hint` is the room a friend's invite
  // link says they're in, tried first.
  async start(hint = 0) {
    this.busy = true;
    try { await this.findRoom(cleanRoom(hint)); } finally { this.busy = false; }
    this.onChange();
  }

  // Try the rooms in order. An empty one we take over as its hub (taking its name is the quick
  // way to find out it's empty); then, if nobody's with us, we look for players in other rooms.
  async findRoom(hint = 0, skip = 0) {
    const order = hint ? [hint] : [];
    for (let n = 1; n <= ROOMS; n++) if (n !== hint && n !== skip) order.push(n);
    let unreachable = false;
    for (const n of order) {
      this.checkOpen();
      if (await this.claim(n)) {
        if (unreachable) this.onNotice('Some players couldn\'t be reached, so you may be on your own for a while. School and work Wi-Fi often block multiplayer; phone data usually works.');
        await this.seekPlayers();
        return;
      }
      const r = await this.tryJoin(n);
      if (r === 'ok') return;
      if (r === 'dead') unreachable = true;
    }
    throw new Error(unreachable ? BLOCKED : 'Multiplayer is full right now. Try again in a few minutes.');
  }

  // Is anyone room n's hub? Registering its name is the quick way to ask the matchmaking
  // server (asking the hub itself takes 5 seconds to fail when there isn't one).
  async occupied(n) {
    let peer;
    try {
      peer = await this.createPeer(roomId(n));
    } catch (err) {
      if (err.type === 'unavailable-id') return true;
      throw new Error(friendlyError(err));
    }
    peer.destroy();
    return false;
  }

  // We're a hub with nobody in our room: join a room with players in it, if one has space. A
  // lower room will do with anyone in it, a higher one only with two or more, so two players
  // alone in their rooms don't swap places.
  async seekPlayers() {
    const from = this.room;
    let emptyRun = 0;
    try {
      for (let n = 1; n <= ROOMS && emptyRun < 2; n++) {
        if (n === from) continue;
        if (this.closed || !this.isHost || this.conns.size) return false;
        if (!(await this.occupied(n))) { if (n > from) emptyRun++; continue; }
        emptyRun = 0;
        if ((await this.tryJoin(n, n > from ? 2 : 1)) === 'ok') return true;
      }
    } catch { /* stay put */ } finally {
      if (this.isHost && this.guestPeer) { this.guestPeer.destroy(); this.guestPeer = null; }
    }
    return false;
  }

  // Knock on room n's hub. Resolves 'ok' (we're in), 'full' (or fewer than `min` players),
  // 'empty' (nobody's hub), 'dead' (no answer) or 'closed' (hung up, maybe because it's leaving).
  async tryJoin(n, min = 0) {
    const peer = await this.guest();
    return new Promise((resolve, reject) => {
      const conn = peer.connect(roomId(n), { reliable: true, serialization: 'json' });
      let done = false;
      const finish = (result, err) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        peer.off('error', onErr);
        if (result !== 'ok') { try { conn.close(); } catch { /* never opened */ } }
        if (err) reject(new Error(err)); else resolve(result);
      };
      const onErr = (err) => {
        if (err.type !== 'peer-unavailable') finish(null, friendlyError(err));
        else if (String(err.message).endsWith(roomId(n))) finish('empty');
      };
      peer.on('error', onErr);
      const timer = setTimeout(() => finish('dead'), JOIN_TIMEOUT);
      conn.on('open', () => conn.send({ t: 'hello', v: PROTOCOL, name: this.name, min, ...this.refInfo }));
      // The connection between the two devices couldn't be made, even through the relay
      conn.on('error', (err) => { if (!done) { console.warn('multiplayer:', err.type, err); finish('dead'); } });
      conn.on('close', () => (done ? this.lostHub(conn) : finish('closed')));
      conn.on('data', (msg) => {
        if (!msg || typeof msg !== 'object') return;
        if (!done) {
          if (msg.t === 'welcome') {
            // We left, or (moving down from an empty room) someone just joined ours
            if (this.closed || (this.isHost && this.conns.size)) { finish('full'); return; }
            this.becomeGuest(conn, n, msg);
            finish('ok');
          } else if (msg.t === 'nope') {
            if (msg.why === 'version') finish(null, OUTDATED); else finish('full');
          }
          return;
        }
        if (conn === this.hostConn) this.fromHub(msg);
      });
    });
  }

  becomeGuest(conn, n, msg) {
    if (this.hubPeer) this.dropHub();
    this.isHost = false;
    this.room = n;
    this.hostConn = conn;
    this.heardHub = performance.now();
    this.myId = msg.id;
    for (const p of msg.players || []) this.addRemote(p.id, cleanName(p.name) || 'Mustang', p.slot | 0, false, p);
  }

  // Become room n's hub. False if someone else already is.
  async claim(n) {
    let peer;
    try {
      peer = await this.createPeer(roomId(n));
    } catch (err) {
      if (err.type === 'unavailable-id') return false;
      throw new Error(friendlyError(err));
    }
    if (this.closed) { peer.destroy(); this.checkOpen(); }
    if (this.guestPeer) { this.guestPeer.destroy(); this.guestPeer = null; }
    this.hubPeer = peer;
    this.isHost = true;
    this.myId = 'h';
    this.room = n;
    this.hostConn = null;
    this.nextSlot = 1;
    this.lonelySince = performance.now();
    this.watchPeer(peer);
    peer.on('connection', (conn) => this.acceptGuest(conn));
    return true;
  }

  dropHub() {
    for (const [id, c] of this.conns) { try { c.conn.close(); } catch { /* already closed */ } this.removeRemote(id, false); }
    this.conns.clear();
    const peer = this.hubPeer;
    this.hubPeer = null;
    if (peer && !peer.destroyed) peer.destroy();
  }

  // The hub left, or we lost our connection to it. The player who's been in the room longest
  // takes over as hub; everyone else gives them a moment, then reconnects.
  lostHub(conn) {
    if (conn !== this.hostConn || this.closed) return;
    this.hostConn = null;
    const hub = this.remotes.get('h');
    const mine = parseInt(String(this.myId).slice(1), 10) || 0;
    const next = [...this.remotes.values()].every((r) => r.id === 'h' || r.slot > mine);
    for (const id of [...this.remotes.keys()]) this.removeRemote(id, false);
    if (hub) this.game.toast(`<b>${escapeHTML(hub.name)}</b> left.`);
    this.reconnect(next);
  }

  async reconnect(next) {
    if (this.busy || this.closed) return;
    this.busy = true;
    this.onChange();
    const room = this.room;
    try {
      if (next) {
        // Take over the room. Its name frees up once the matchmaking server notices the old hub is gone.
        let skip = 0;
        for (let i = 0; i < 4; i++) {
          this.checkOpen();
          if (await this.claim(room)) return;
          const r = await this.tryJoin(room); // someone beat us to it
          if (r === 'ok') return;
          if (r === 'dead' || r === 'full') { skip = room; break; } // the old hub's name is stuck: use another room
          await wait(800);
        }
        await this.findRoom(0, skip);
      } else {
        await wait(1500 + Math.random() * 1500);
        await this.findRoom(room);
      }
    } catch (err) {
      if (this.closed) return;
      console.warn('multiplayer: reconnect failed', err);
      this.leave(true);
      this.onClosed('Lost the connection to the other players, so you\'re playing solo now. Pick Multiplayer again to rejoin.');
    } finally {
      this.busy = false;
      this.onChange();
    }
  }

  // Every so often, a hub alone in its room goes looking for other players
  async seek() {
    this.seeking = true;
    try {
      if (await this.seekPlayers()) {
        const names = [...this.remotes.values()].map((r) => `<b>${escapeHTML(r.name)}</b>`);
        if (names.length) this.onNotice(`👥 Found more players: ${names.join(', ')}.`);
      }
    } finally {
      this.lonelySince = performance.now() - Math.random() * 5000; // so two lone players don't keep looking at the same moment
      this.seeking = false;
      this.onChange();
    }
  }

  // ---------- hub ----------

  acceptGuest(conn) {
    if (this.closed || !this.isHost) { conn.on('open', () => conn.close()); return; }
    let id = null;
    conn.on('data', (msg) => {
      if (!msg || typeof msg !== 'object') return;
      if (!id) {
        if (msg.t !== 'hello') return;
        if (msg.v !== PROTOCOL) { conn.send({ t: 'nope', why: 'version' }); setTimeout(() => conn.close(), 500); return; }
        if (this.count >= ROOM_SIZE || this.closed || !this.isHost) { conn.send({ t: 'nope', why: 'full' }); setTimeout(() => conn.close(), 500); return; }
        // A player alone in another room, looking for a busier one
        if (this.count < (msg.min | 0)) { conn.send({ t: 'nope', why: 'small' }); setTimeout(() => conn.close(), 500); return; }
        id = 'p' + this.nextSlot;
        const slot = this.nextSlot++;
        const name = cleanName(msg.name) || 'Mustang';
        const info = { ref: cleanRef(msg.ref), by: cleanRef(msg.by) };
        if (msg.look) info.look = cleanLook(msg.look);
        this.conns.set(id, { conn, name, slot, info, lastChat: 0, pos: null, fwd: new Map(), drop: () => { gone(); try { conn.close(); } catch { /* already closed */ } } });
        const players = [{ id: 'h', name: this.name, slot: 0, ...this.refInfo }];
        for (const [pid, c] of this.conns) if (pid !== id) players.push({ id: pid, name: c.name, slot: c.slot, ...c.info });
        conn.send({ t: 'welcome', v: PROTOCOL, id, players });
        this.broadcast({ t: 'join', id, name, slot, ...info }, id);
        this.addRemote(id, name, slot, true, info);
        this.lastKey = ''; // send the newcomer where we are right away
        return;
      }
      if (msg.t === 'p') {
        const r = this.remotes.get(id);
        if (r) r.lastHeard = performance.now();
        try { conn.send({ t: 'q' }); } catch { /* closing */ }
      } else if (msg.t === 's') {
        const c = this.conns.get(id);
        if (c && finite(msg.x) && finite(msg.z)) c.pos = { x: msg.x, z: msg.z };
        const r = this.remotes.get(id);
        if (r) r.push(msg);
        this.relayState({ ...msg, id }, id);
      } else if (msg.t === 'c') {
        const c = this.conns.get(id), now = performance.now();
        if (!c || now - c.lastChat < CHAT_GAP) return;
        c.lastChat = now;
        const text = cleanChat(msg.text);
        if (!text) return;
        this.broadcast({ t: 'c', id, text }, id);
        this.heardChat(id, text);
      } else if (msg.t === 'look') {
        // Changed clothes in the dressing room
        const c = this.conns.get(id), now = performance.now();
        if (!c || now - (c.lastLook || 0) < 1000) return;
        c.lastLook = now;
        c.info.look = cleanLook(msg.look);
        this.broadcast({ t: 'look', id, look: c.info.look }, id);
        const r = this.remotes.get(id);
        if (r) r.setLook(c.info.look);
      }
    });
    const gone = () => {
      if (!id || !this.conns.has(id)) return;
      this.conns.delete(id);
      for (const c of this.conns.values()) c.fwd.delete(id);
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

  // Pass a position on. Players far apart get it once a second, to spare the relay.
  relayState(s, from) {
    const now = performance.now();
    for (const [id, c] of this.conns) {
      if (id === from || !c.conn.open) continue;
      if (c.pos && Math.hypot(c.pos.x - s.x, c.pos.z - s.z) > FAR && now - (c.fwd.get(from) || 0) < FAR_EVERY) continue;
      c.fwd.set(from, now);
      try { c.conn.send(s); } catch { /* closing */ }
    }
  }

  // ---------- guest ----------

  fromHub(msg) {
    this.heardHub = performance.now();
    if (msg.t === 's') {
      const r = this.remotes.get(msg.id);
      if (r) r.push(msg);
    } else if (msg.t === 'join') {
      this.addRemote(msg.id, cleanName(msg.name) || 'Mustang', msg.slot | 0, true, msg);
      this.lastKey = ''; // send the newcomer where we are right away
    } else if (msg.t === 'leave') {
      this.removeRemote(msg.id, true);
    } else if (msg.t === 'c') {
      this.heardChat(msg.id, cleanChat(msg.text));
    } else if (msg.t === 'look') {
      const r = this.remotes.get(msg.id);
      if (r) r.setLook(msg.look);
    }
  }

  // ---------- players ----------

  addRemote(id, name, slot, announce, info) {
    if (this.remotes.has(id) || id === this.myId) return;
    const r = new RemotePlayer(this, id, name, slot, info);
    this.remotes.set(id, r);
    if (announce) this.game.toast(`👋 <b>${escapeHTML(name)}</b> joined.`);
    this.onChange();
    this.onMeet(r);
  }

  removeRemote(id, announce) {
    const r = this.remotes.get(id);
    if (!r) return;
    r.dispose();
    this.remotes.delete(id);
    if (announce) this.game.toast(`<b>${escapeHTML(r.name)}</b> left.`);
    this.onChange();
  }

  // ---------- chat ----------

  sendChat(text) {
    text = cleanChat(text);
    if (!text || this.closed || this.busy) return null;
    if (this.isHost) this.broadcast({ t: 'c', id: 'h', text });
    else if (this.hostConn && this.hostConn.open) { try { this.hostConn.send({ t: 'c', text }); } catch { return null; } }
    else return null;
    return text;
  }

  // Show everyone your new clothes
  sendLook() {
    if (this.closed) return;
    const look = this.game.player.look;
    if (this.isHost) this.broadcast({ t: 'look', id: 'h', look });
    else if (this.hostConn && this.hostConn.open) { try { this.hostConn.send({ t: 'look', look }); } catch { /* closing */ } }
  }

  heardChat(id, text) {
    const r = this.remotes.get(id);
    if (!r || !text) return;
    this.onChat(r.name, r.color, text, r.key);
  }

  // ---------- positions ----------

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

  sendState(s) {
    this.lastSent = performance.now();
    if (this.isHost) this.relayState({ ...s, id: 'h' }, 'h');
    else if (this.hostConn && this.hostConn.open) { try { this.hostConn.send(s); } catch { /* closing */ } }
  }

  update(dt) {
    if (this.closed) return;
    this.sendT -= dt;
    if (this.sendT <= 0) {
      this.sendT = SEND_EVERY;
      // Only when something changed (plus a heartbeat), to spare the relay
      const s = this.myState(), key = JSON.stringify(s);
      if (key !== this.lastKey || performance.now() - this.lastSent > HEARTBEAT) {
        this.lastKey = key;
        this.sendState(s);
      }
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

  // Once a second, on a timer, so it keeps going while the tab is hidden (update() doesn't)
  tick() {
    if (this.closed) return;
    const now = performance.now();
    if (now - this.lastSent > HEARTBEAT) this.sendState(this.myState());
    if (this.busy || this.seeking) return;
    if (!this.isHost && this.hostConn && this.hostConn.open && now - this.lastPing >= PING_EVERY) {
      this.lastPing = now;
      try { this.hostConn.send({ t: 'p' }); } catch { /* closing */ }
    }
    if (!this.isHost && this.hostConn && now - this.heardHub > HUB_SILENT) {
      const conn = this.hostConn;
      this.lostHub(conn);
      try { conn.close(); } catch { /* already closed */ }
    } else if (this.isHost) {
      for (const [id, c] of [...this.conns]) {
        const r = this.remotes.get(id);
        if (r && now - r.lastHeard > GUEST_SILENT) c.drop(); // their tab closed without saying goodbye
      }
      if (this.conns.size) this.lonelySince = now;
      else if (now - this.lonelySince > LONELY_CHECK) this.seek();
    }
  }

  players() {
    const list = [{ name: this.name, you: true, color: '#1f3a6e', place: '', key: '' }];
    for (const r of this.remotes.values()) list.push({ name: r.name, color: r.color, place: r.place || '', key: r.key });
    return list;
  }

  // An invite link that puts a friend in your room (and counts as your invite, for the bonus)
  inviteLink() {
    const u = new URL(location.href);
    u.search = '';
    u.hash = '';
    u.searchParams.set('online', String(this.room || 1));
    u.searchParams.set('ref', myRefId());
    const sig = new URLSearchParams(location.search).get('signal');
    if (sig) u.searchParams.set('signal', sig);
    return u.toString();
  }

  leave(quiet = false) {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.timer);
    for (const id of [...this.remotes.keys()]) this.removeRemote(id, false);
    const conn = this.hostConn;
    this.hostConn = null;
    try { if (conn) conn.close(); } catch { /* already closed */ }
    // Free the room's name right away, so the next hub can take it
    this.dropHub();
    const peer = this.guestPeer;
    this.guestPeer = null;
    // Give the goodbye a moment to go out before tearing the connection down
    if (peer && !peer.destroyed) setTimeout(() => peer.destroy(), quiet ? 0 : 300);
    this.onChange();
  }
}
