import * as THREE from 'three';
import { World } from './world.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { HUD } from './hud.js';
import { Player } from './player.js';
import { Vehicle, vehicleContacts } from './vehicles.js';
import { NPC } from './npcs.js';
import { Imp, Officer, Projectile } from './enemies.js';
import { Missions } from './missions.js';
import { loadSave, writeSave, clearSave, hasProgress } from './save.js';
import { VEHICLE_TYPES } from './models.js';
import { clamp, lerp, mulberry32, pointInPoly } from './physics.js';
import { groundY } from './terrain.js';
import { Pickleball, Volleyball } from './sports.js';
import { Soccer } from './soccer.js';
import { Interior, INTERIORS } from './interiors.js';
import { Professor, PROFS } from './profs.js';
import { SINS, OFFICERS_AT, SPAWN_EVERY } from './sins.js';
import { Tutorial } from './tutorial.js';
import { Market } from './market.js';

const BORROW_LINES = [
  'You shared Romans 12:13 ("practice hospitality"). The driver insists you borrow the car.',
  'The driver hands you the keys: "Bring it back with a full tank. And a full heart."',
  '"Take it," says the driver. "I was going to walk to chapel anyway. For my sanctification."',
  'You asked nicely. The driver said yes. That is the whole heist.',
  '"Borrow it, brother. Just don\'t touch my worship playlist."',
];
const PARKED_LINES = [
  'The keys were in the cupholder with a note: "Love your neighbor. Borrow me."',
  'Unlocked, keys in the visor. Classic Placerita Canyon trust.',
  'A sticky note on the dash says: "Return by curfew."',
];
const FAINT_LINES = [
  'You fainted. You woke up at the Health Center with a juice box.',
  'Overwhelmed. A kind nursing student revived you with granola.',
  'You collapsed. Somebody prayed over you until you got up. It worked.',
];

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.input = new Input();
    this.lowSpec = this.input.isTouch || (navigator.hardwareConcurrency || 8) <= 4;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: !this.lowSpec, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.lowSpec ? 1.25 : 2));
    this.renderer.shadowMap.enabled = !this.lowSpec;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    const sky = 0xbfdcf2;
    this.scene.background = new THREE.Color(sky);
    // Far enough to see the real San Gabriel foothills around the canyon
    this.scene.fog = this.lowSpec ? new THREE.Fog(sky, 300, 1400) : new THREE.Fog(sky, 380, 2300);
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.5, 3600);

    const hemi = new THREE.HemisphereLight(0xdcecff, 0x8a7a50, 2.2);
    this.scene.add(hemi);
    this.sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
    this.sun.position.set(80, 140, 60);
    this.sun.castShadow = !this.lowSpec;
    if (this.sun.castShadow) {
      const s = this.sun.shadow;
      s.mapSize.set(2048, 2048);
      s.camera.left = s.camera.bottom = -90;
      s.camera.right = s.camera.top = 90;
      s.camera.near = 10; s.camera.far = 400;
      s.bias = -0.0005;
      s.normalBias = 0.05;
    }
    this.scene.add(this.sun, this.sun.target);

    this.world = new World(this.scene, { lowSpec: this.lowSpec });
    this.audio = new Audio();
    this.save = loadSave();
    this.vehicles = [];
    this.npcs = [];
    this.imps = [];
    this.projectiles = [];
    this.boss = null;
    this.heat = 0;
    this.time = 8 * 3600;
    this.clockOverride = null;
    this.state = 'title';
    this.shakeAmt = 0;
    this.camFar = false;
    // Free look: how far the camera is swung around the player (radians, + to their left) and
    // tilted up from its usual angle; it drifts back behind them once they get moving
    this.camYaw = 0; this.camPitch = 0; this.lookIdle = 9; this.camAng = null;
    this.spawnCd = 0;
    this.needCd = 2;
    this.ride = null;
    this.net = null; // multiplayer (net.js), when playing online
    this.calmT = 99; // seconds since your last sin
    this.sinCd = {};
    this.tutorial = null;
    this.listeners = [];

    const sp = this.world.places.spawn;
    this.player = new Player(this, sp[0], sp[1]);
    this.hud = new HUD(this);
    this.market = new Market(this); // the Mustang Market's shop panel
    this.missions = new Missions(this);
    this.missions.init();
    this.populate();
    this.setupInteriors();
    this.started = false;
    this.autosaveT = 0;
    this.restoreState();

    const pp = this.player;
    const py0 = groundY(pp.x, pp.z);
    this.camPos = new THREE.Vector3(pp.x - Math.sin(pp.heading) * 8, py0 + 30, pp.z - Math.cos(pp.heading) * 8);
    this.camLook = new THREE.Vector3(pp.x, py0, pp.z);
    this.camera.position.copy(this.camPos);

    this.input.bindCanvas(canvas);
    addEventListener('resize', () => this.resize());
    // Save whenever the player leaves: closing the tab, switching apps, or navigating away
    addEventListener('pagehide', () => { this.persist(); if (this.net) this.net.leave(true); });
    addEventListener('beforeunload', () => this.persist());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.persist(); });
    this.resize();
    this.clock = new THREE.Clock();
    this.t = 0;
    this.renderer.setAnimationLoop(() => this.frame());
  }

  // ---------- setup ----------

  // Walk-in interiors: a door spot outside each building that has one (see interiors.js)
  setupInteriors() {
    const w = this.world;
    this.interior = null;
    this.interiors = [];
    const ring = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.35, depthWrite: false });
    for (const id of Object.keys(INTERIORS)) {
      const def = INTERIORS[id];
      let door = null;
      if (def.door === 'trophy') {
        const t = w.trophy;
        if (t) { const [x, y] = t.P(0, 1.3); door = { x, z: -y, heading: Math.atan2(t.nx, -t.ny) }; }
      } else {
        const b = w.buildings.find((q) => q.id === (def.building || id));
        const e = b && w.doorEdge(b);
        if (e) {
          // Slide along the entrance wall, if need be, so the door's prompt doesn't sit on a
          // mission's start marker
          const gap = (x, y) => Math.min(...this.missions.startMarkers.map((m) => Math.hypot(m.pos[0] - x, m.pos[1] + y)));
          let along = 0, bestGap = -1;
          for (const a of [0, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8, -8, 10, -10]) {
            if (Math.abs(a) > e.len / 2 - 1) continue;
            const d = gap(e.mx + e.tx * a + e.nx * 1.4, e.my + e.ty * a + e.ny * 1.4);
            if (d > 3.9) { along = a; break; }
            if (d > bestGap) { bestGap = d; along = a; }
          }
          const x = e.mx + e.tx * along + e.nx * 1.4, y = e.my + e.ty * along + e.ny * 1.4;
          door = { x, z: -y, heading: Math.atan2(e.nx, -e.ny) };
        }
      }
      if (!door) continue;
      const it = new Interior(this, id, door);
      this.interiors.push(it);
      // A soft blue welcome mat marks the way in
      const m = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.8, 24), ring);
      m.rotation.x = -Math.PI / 2;
      m.position.set(door.x, groundY(door.x, door.z) + 0.06, door.z);
      this.scene.add(m);
    }
  }

  enterInterior(it) {
    if (this.missions.active) { this.toast('Finish your mission first. Then you can go inside.'); return; }
    this.interior = it;
    it.enter();
    this.state = 'inside';
    this.hud.setPrompt(null);
    this.hud.big(it.name, it.def.sub || '');
    this.audio.beep();
  }

  leaveInterior() {
    const it = this.interior;
    if (!it) return;
    it.leave();
    this.interior = null;
    const d = it.door;
    this.player.teleport(d.x, d.z, d.heading);
    this.camPos.set(d.x - Math.sin(d.heading) * 6, groundY(d.x, d.z) + 3.2, d.z - Math.cos(d.heading) * 6);
    this.state = 'play';
    this.hud.setPrompt(null);
  }

  populate() {
    const w = this.world;
    const rng = mulberry32(2024);
    // Parked cars in real parking stalls (nose-in)
    const stalls = w.data.stalls;
    const nParked = Math.min(stalls.length, this.lowSpec ? 22 : 36);
    const used = new Set();
    while (used.size < nParked) {
      const k = Math.floor(rng() * stalls.length);
      if (used.has(k)) continue;
      used.add(k);
      const [x, y, a] = stalls[k];
      const r = rng();
      if (Math.hypot(x - w.places.helipad[0], -y - w.places.helipad[1]) < 11) continue; // keep the pad clear
      const type = r < 0.62 ? 'sedan' : r < 0.78 ? 'van' : r < 0.92 ? 'truck' : 'cart';
      this.spawnVehicle(type, x, -y, Math.atan2(-Math.cos(a), Math.sin(a)));
    }
    // Golf carts by the buildings, and the dean's golden cart outside Vider
    for (const key of ['cartHotchkiss', 'cartDunkin', 'cartDorms', 'cartNorth']) {
      const h = rng() * Math.PI * 2;
      const [x, z] = w.parkingSpot(...w.places[key], h, VEHICLE_TYPES.cart);
      this.spawnVehicle('cart', x, z, h);
    }
    const [dx, dz] = w.parkingSpot(...w.places.deanCart, Math.PI / 2, VEHICLE_TYPES.deanCart, 30);
    this.spawnVehicle('deanCart', dx, dz, Math.PI / 2);
    // The black Campus Safety cart by the guard shack
    if (w.places.safetyCart) {
      const [sx, sz, sh] = w.places.safetyCart;
      const [x, z] = w.openVehicleSpot(sx, sz, sh, VEHICLE_TYPES.cart);
      const v = new Vehicle(this, 'cart', x, z, sh, 0x1e1f22);
      v.label = 'Campus Safety Cart';
      v.home = { x, z, heading: sh };
      this.vehicles.push(v);
    }
    // The ROTC-surplus tank on the North Campus lawn, and the chopper on its pad south of the Reese Center
    const tk = w.places.tankSpot;
    this.spawnVehicle('tank', tk[0], tk[1], tk[2]);
    const hp = w.places.helipad;
    this.spawnVehicle('heli', hp[0], hp[1], hp[2]);
    if (w.places.forkliftSpot) {
      // Somewhere it fits whole, clear of the fence along the road and the patio tables
      const f = w.places.forkliftSpot;
      const [x, z] = w.openVehicleSpot(f[0], f[1], f[2], VEHICLE_TYPES.forklift);
      this.spawnVehicle('forklift', x, z, f[2]);
    }
    // Traffic on the real streets, carts on the campus service roads
    // Lanes share their end points at junctions, so step along a lane until the spot is
    // clear of the vehicles already placed (no two cars spawning inside each other)
    const clearIdx = (lane, idx) => {
      for (let k = idx; k < lane.pts.length - 1; k++) {
        const [x, z] = lane.pts[k];
        if (!this.vehicles.some((q) => Math.hypot(q.x - x, q.z - z) < 9)) return k;
      }
      return idx;
    };
    const addTraffic = (type, lane, idx0) => {
      const idx = clearIdx(lane, idx0);
      const v = this.spawnVehicle(type, 0, 0, 0);
      v.setAI(lane, idx);
      v.homeLane = { lane, idx };
    };
    const carLanes = w.lanes.filter((l) => l.kind === 'car' && l.length > 150);
    for (const lane of carLanes) {
      const n = lane.length > 450 && !this.lowSpec ? 2 : 1;
      for (let i = 0; i < n; i++) addTraffic(['sedan', 'truck', 'sedan', 'van'][Math.floor(rng() * 4)], lane, Math.floor((i / n) * (lane.pts.length - 1)));
    }
    const cartLanes = w.lanes.filter((l) => l.kind === 'cart').sort((a, b) => b.length - a.length);
    for (const lane of cartLanes.slice(0, this.lowSpec ? 3 : 6)) addTraffic('cart', lane, 0);
    // Students on bikes and scooters, on the walks and the campus service roads
    const rideLanes = [...w.lanes.filter((l) => l.kind === 'bike'), ...cartLanes.slice(6)].sort((a, b) => b.length - a.length);
    rideLanes.slice(0, this.lowSpec ? 4 : 8).forEach((lane, i) => addTraffic(i % 3 === 2 ? 'scooter' : 'bike', lane, Math.floor(lane.pts.length / 2)));
    // Parked bikes and scooters outside the dorms and the busy buildings, free to borrow
    for (const [i, key] of ['hotchkiss', 'waldock', 'dixon', 'smith', 'library', 'grill', 'chapelDoor', 'reece', 'sweazy', 'slight', 'biblical', 'trophy'].entries()) {
      const at = w.places[key];
      if (!at || (this.lowSpec && i % 2)) continue;
      const type = i % 3 === 1 ? 'scooter' : 'bike';
      const [x, z] = w.randomOpenSpot(rng, at, 10, true);
      const h = rng() * Math.PI * 2;
      const [px, pz] = w.parkingSpot(x, z, h, VEHICLE_TYPES[type], 25);
      this.spawnVehicle(type, px, pz, h);
    }
    // Pedestrians around campus hot spots
    const spots = ['grill', 'library', 'reece', 'chapelDoor', 'waldock', 'smith', 'hotchkiss', 'dixon', 'slight', 'sweazy', 'quad', 'stadium',
      'gym', 'king', 'biblical', 'music', 'education', 'herwaldtLawn', 'northLawn', 'placeritos', 'westLot', 'eastLot', 'trophy'];
    const count = this.lowSpec ? 30 : 50;
    for (let i = 0; i < count; i++) {
      const spot = w.places[spots[i % spots.length]];
      const [x, z] = w.randomOpenSpot(Math.random, spot, 25, true);
      const npc = new NPC(this, x, z);
      this.npcs.push(npc);
    }
    // Professors on their rounds between the academic buildings
    const academic = ['library', 'biblical', 'music', 'education', 'king', 'business', 'humanities', 'communication'];
    PROFS.slice(0, this.lowSpec ? 5 : PROFS.length).forEach((def, i) => {
      const [x, z] = w.randomOpenSpot(Math.random, w.places[academic[i % academic.length]], 15, true);
      this.npcs.push(new Professor(this, x, z, def));
    });
  }

  spawnVehicle(type, x, z, heading) {
    const v = new Vehicle(this, type, x, z, heading);
    v.home = { x, z, heading }; // where the reset button puts it back
    this.vehicles.push(v);
    return v;
  }

  // A spot near (x, z) where a vehicle of this type fits: clear of walls, fences, trees,
  // roads, other vehicles and the player
  freeVehicleSpot(type, x, z, heading) {
    const spec = VEHICLE_TYPES[type], p = this.player;
    return this.world.openVehicleSpot(x, z, heading, spec, 25, (px, pz) =>
      Math.hypot(p.x - px, p.z - pz) > spec.length / 2 + 1.5 &&
      !this.vehicles.some((v) => Math.hypot(v.x - px, v.z - pz) < (v.spec.length + spec.length) / 2 + 0.5));
  }

  removeVehicle(v) {
    v.dispose();
    this.vehicles = this.vehicles.filter((q) => q !== v);
  }

  // Put every vehicle back where it started: parked ones in their spots, traffic back on
  // its roads with drivers, the tank, chopper and forklift on their pads
  resetVehicles() {
    if (this.state !== 'play' && this.state !== 'pause') return;
    if (this.sport) this.endSport();
    if (this.player.vehicle) {
      const v = this.player.vehicle;
      const up = v.spec.air && v.y - groundY(v.x, v.z) > 0.3;
      if (this.ride) this.endRide(false);
      this.player.exit();
      if (up) {
        // Step out of a hovering or roof-parked chopper onto open ground below
        let r = { x: this.player.x, z: this.player.z };
        for (let i = 0; i < 4; i++) r = this.world.colliders.resolve(r.x, r.z, 0.7);
        this.player.teleport(r.x, r.z, this.player.heading);
      }
    }
    // Vehicles brought back from a save or left over from a mission (not part of the starting
    // lineup) go away; the current mission keeps the ones it handed out
    const keep = this.missions.active ? this.missions.active.vehicles : [];
    if (this.tutorial) this.tutorial.forgetVehicles();
    for (const v of this.vehicles.filter((q) => q.fromSave || (q.missionSpawned && !keep.includes(q)))) this.removeVehicle(v);
    for (const v of this.vehicles) {
      v.speed = 0; v.steer = 0; v.climb = 0; v.alt = 0; v.y = undefined; v.fireT = 0; v.forksUp = false;
      if (v.homeLane) v.setAI(v.homeLane.lane, v.homeLane.idx);
      else { v.x = v.home.x; v.z = v.home.z; v.heading = v.home.heading; }
      v.sync(0);
    }
    // Drivers who handed over their cars were left standing around; they're back behind the wheel
    for (const n of this.npcs.filter((q) => q.fromCar && !q.need)) this.removeNPC(n);
    this.toast('🔄 All vehicles are back where they started.');
  }

  spawnMissionNPC(x, z) {
    const npc = new NPC(this, x, z);
    npc.missionOwned = true;
    this.npcs.push(npc);
    return npc;
  }

  removeNPC(npc) {
    npc.dispose();
    this.npcs = this.npcs.filter((n) => n !== npc);
  }

  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? 75 : 62;
    this.camera.updateProjectionMatrix();
  }

  // ---------- state ----------

  // SIN level, 0-5 stars (GTA's wanted level, with Campus Safety for police)
  get stars() { return Math.min(5, Math.floor(this.heat)); }

  // Losing them: once you've gone a while without sinning and no officer is right on you,
  // the stars blink and start to wear off
  get evading() {
    if (this.heat <= 0 || this.calmT < 12) return false;
    const p = this.player;
    return !this.imps.some((i) => !i.dead && !i.tag && i.state === 'chase' && Math.hypot(i.x - p.x, i.z - p.z) < 16);
  }

  sin(kind) {
    const s = SINS[kind];
    if (!s || (this.sinCd[kind] || 0) > this.t || this.state !== 'play') return;
    this.sinCd[kind] = this.t + s.cd;
    const before = this.stars;
    this.heat = clamp(this.heat + s.stars, 0, 5.99);
    this.calmT = 0;
    this.save.sins = (this.save.sins || 0) + 1;
    if (s.credits) this.addCredits(-Math.min(s.credits, this.save.credits));
    const line = s.lines[Math.floor(Math.random() * s.lines.length)];
    this.toast(`😈 <b>${s.name}</b>${s.credits ? ` (−${s.credits})` : ''}. ${line}`, 'sin');
    if (this.stars > before) {
      this.audio.sin();
      this.spawnCd = Math.min(this.spawnCd, 0.3); // they're coming
      if (this.stars >= 3 && before < 3) this.hud.big('★'.repeat(this.stars), 'Campus Safety is coming in force. Lose them, or repent.', 'red');
      else if (before === 0) this.toast('Sin draws <b>Campus Safety</b> 🚓. The more stars, the more officers come after you. Lose them, do good, or repent at the church.');
    }
    this.emit('sin', kind);
  }

  // Clear every star at Placerita Bible Church or the cross on Prayer Hill
  repent(where) {
    this.heat = 0;
    this.calmT = 99;
    this.clearImps(false);
    this.audio.repent();
    this.hud.big('FORGIVEN', `You repented at ${where}. Campus Safety calls off the search.`, 'gold');
  }

  updateWanted(dt) {
    this.calmT += dt;
    if (this.missions.noAmbient) return;
    const had = this.stars;
    if (this.evading) this.heat = Math.max(0, this.heat - dt / 9);
    if (had > 0 && this.stars === 0) this.toast('😇 Campus Safety lost track of you. Sin level clear.');
  }

  // Small event bus (the tutorial listens to it)
  emit(name, data) { if (this.tutorial) this.tutorial.on(name, data); }

  addCredits(n) {
    this.save.credits = Math.max(0, this.save.credits + n);
    this.persist();
  }

  // Put the player back where they left off last visit
  restoreState() {
    const s = this.save;
    this.time = s.time;
    this.heat = s.heat;
    this.player.joy = s.joy;
    if (!s.pos) return;
    const [x, z] = s.pos;
    if (!this.world.inBounds(x, z, 3)) return;
    if (s.vehicle && VEHICLE_TYPES[s.vehicle.type]) {
      // There's only one tank and one chopper: take the parked one along
      const one = VEHICLE_TYPES[s.vehicle.type].unique && this.vehicles.find((q) => q.type === s.vehicle.type);
      const v = one || this.spawnVehicle(s.vehicle.type, x, z, s.heading);
      if (!one) v.fromSave = true;
      if (one) { v.x = x; v.z = z; v.heading = s.heading; v.alt = 0; v.y = undefined; v.climb = 0; }
      v.collideWorld();
      v.everBorrowed = true;
      this.player.teleport(v.x, v.z, s.heading);
      this.player.enter(v);
    } else {
      const r = this.world.colliders.resolve(x, z, 0.6);
      this.player.teleport(r.x, r.z, s.heading);
    }
  }

  // Copy the live world state into the save object
  snapshot() {
    if (!this.started || this.state === 'faint') return;
    const p = this.player, s = this.save;
    s.pos = [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
    s.heading = Math.round(p.heading * 1000) / 1000;
    s.vehicle = p.vehicle ? { type: p.vehicle.type } : null;
    s.time = Math.floor(this.time);
    s.heat = Math.round(this.heat * 100) / 100;
    s.joy = Math.max(10, Math.round(p.joy));
  }

  persist() {
    this.snapshot();
    writeSave(this.save);
  }

  resetProgress() {
    clearSave();
    this.save = loadSave();
    if (this.missions.active) this.missions.active.fail('Starting over.');
    if (this.ride) this.endRide(false);
    const sp = this.world.places.spawn;
    this.player.teleport(sp[0], sp[1], Math.PI);
    this.player.resetOutfit();
    this.player.joy = 100;
    this.player.boostT = 0;
    this.time = 8 * 3600;
    this.heat = 0;
    this.clearImps(true);
    this.missions.refreshMarkers();
    this.hud.lastCredits = -1;
  }

  toast(t, cls) { this.hud.toast(t, cls); }
  shake(a) { this.shakeAmt = Math.max(this.shakeAmt, a); }

  clockText() {
    const t = this.clockOverride ?? this.time;
    const h = Math.floor(t / 3600) % 24, m = Math.floor(t / 60) % 60;
    const s = Math.floor(t) % 60;
    const h12 = ((h + 11) % 12) + 1;
    return this.clockOverride != null
      ? `${h12}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
      : `${h12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
  }

  allEnemies() {
    return this.boss && !this.boss.dead ? [...this.imps, this.boss] : this.imps;
  }

  start() {
    this.audio.unlock();
    this.state = 'play';
    this.started = true;
    this.clock.getDelta();
    document.body.classList.add('playing');
    if (this.onStart) this.onStart(); // referral welcome bonus (main.js)
    const s = this.save, brandNew = !s.pos && !s.deeds && !s.completed.length && !s.banished;
    if (!s.tutorialDone && brandNew && !this.tutorial) {
      this.startTutorial();
    } else if (hasProgress(this.save)) {
      const n = this.missions.completedCount() + (this.save.completed.includes('boss') ? 1 : 0);
      setTimeout(() => this.toast(`Welcome back! <b>${this.save.credits.toLocaleString()}</b> Chapel Credits · ${n}/${this.missions.defs.length} missions done.`), 600);
    } else {
      setTimeout(() => this.toast('Welcome to Placerita Canyon! Help students (<b>!</b>) to earn <b>Chapel Credits</b>.'), 800);
      setTimeout(() => this.toast('Yellow markers on the map are missions. Sin draws Campus Safety, so mind the crosswalks.'), 4500);
    }
  }

  startTutorial() {
    if (this.tutorial) this.tutorial.stop(false);
    this.tutorial = new Tutorial(this);
  }

  // Pause menu → Main menu: wrap up whatever you're in the middle of, save, and go back to
  // the title screen (Single Player picks up right where you were)
  toTitle() {
    if (this.state === 'title') return;
    if (this.sport) this.endSport();
    if (this.interior) this.leaveInterior();
    if (this.missions.active) this.missions.active.fail('Back to the main menu.');
    if (this.ride) this.endRide(false);
    if (this.tutorial) this.tutorial.stop(false);
    this.persist();
    this.state = 'title';
    this.audio.setEngine(0, false);
    this.hud.setPrompt(null);
    document.getElementById('pause').classList.remove('show');
    document.body.classList.remove('playing');
    document.getElementById('title').classList.add('show');
  }

  pause(on) {
    if (this.state === 'title' || this.state === 'ending') return;
    this.state = on ? 'pause' : (this.sport ? 'sport' : this.interior ? 'inside' : 'play');
    document.getElementById('pause').classList.toggle('show', on);
    document.getElementById('abandon').style.display = this.missions.active ? '' : 'none';
    this.clock.getDelta();
  }

  faint() {
    if (this.state !== 'play') return;
    this.state = 'faint';
    const lost = Math.floor(this.save.credits * 0.1);
    this.addCredits(-lost);
    if (this.missions.active) this.missions.active.fail('You fainted mid-mission.');
    if (this.ride) this.endRide(false);
    document.getElementById('faint').classList.add('show');
    document.getElementById('faint-text').textContent = FAINT_LINES[Math.floor(Math.random() * FAINT_LINES.length)];
    document.getElementById('faint-sub').textContent = lost ? `Lost ${lost} Chapel Credits` : '';
    setTimeout(() => {
      document.getElementById('faint').classList.remove('show');
      const r = this.world.places.respawn;
      this.player.teleport(r[0], r[1], 0);
      this.player.joy = 100;
      this.heat = 0;
      this.clearImps(true);
      this.state = 'play';
      this.clock.getDelta();
    }, 2600);
  }

  showEnding() {
    setTimeout(() => {
      this.state = 'ending';
      const el = document.getElementById('ending');
      document.getElementById('end-stats').innerHTML =
        `Chapel Credits: <b>${this.save.credits.toLocaleString()}</b><br>Good deeds: <b>${this.save.deeds}</b><br>Imps banished: <b>${this.save.banished}</b>`;
      el.classList.add('show');
    }, 4500);
  }

  // ---------- spawning ----------

  spawnBible(x, z, dir, lift = 0) { this.projectiles.push(new Projectile(this, 'bible', x, z, dir, { lift })); }
  spawnFireball(x, z, dir, dmg) { this.projectiles.push(new Projectile(this, 'fire', x, z, dir, { dmg })); }
  spawnTicket(x, z, dir) { this.projectiles.push(new Projectile(this, 'ticket', x, z, dir, { dmg: 6 })); }

  spawnImpsAround(cx, cz, n, radius, tag = null) {
    for (let i = 0; i < n; i++) {
      const [x, z] = this.world.randomOpenSpot(Math.random, [cx, cz], radius);
      this.imps.push(new Imp(this, x, z, { tag, speed: 4.8 + this.stars * 0.25 }));
    }
  }

  clearImps(instant = false) {
    for (const imp of this.imps) {
      if (instant) imp.dispose();
      else imp.flee();
    }
    if (instant) this.imps = [];
  }

  onImpBanished(imp) {
    if (imp.human) {
      // Shaking off Campus Safety is no deed: no credits, it just buys you time
      if ((this.officerLineT || 0) < this.t) { this.officerLineT = this.t + 5; this.toast(`🚓 The officer ${Officer.giveUpLine()}`); }
      return;
    }
    this.save.banished++;
    this.addCredits(10);
    this.missions.onImpBanished(imp);
    this.emit('banish', imp);
  }

  hornWave(x, z, msg = '🎺 <b>Hallelujah Horn!</b>') {
    for (const e of this.allEnemies()) {
      if (e.dead) continue;
      if (Math.hypot(e.x - x, e.z - z) < 13) e.stun(3);
    }
    this.toast(msg);
  }

  // Campus Safety hunts you according to your SIN level: more officers, faster, and at three
  // stars and up, ticket-writers and sergeants among them
  ambientImps(dt) {
    if (this.missions.noAmbient) return;
    const st = this.stars;
    const want = OFFICERS_AT[st];
    const ambient = this.imps.filter((i) => !i.dead && !i.tag && i.state !== 'flee');
    this.spawnCd -= dt;
    if (ambient.length < want && this.spawnCd <= 0) {
      this.spawnCd = SPAWN_EVERY[st];
      const p = this.player;
      for (let k = 0; k < 10; k++) {
        const a = Math.random() * Math.PI * 2, r = 30 + Math.random() * 18;
        const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        if (!this.world.inBounds(x, z, 3) || this.world.colliders.pointBlocked(x, z, 1)) continue;
        const roll = Math.random();
        const kind = st >= 4 && roll < 0.25 ? 'sergeant' : st >= 3 && roll > 0.7 ? 'writer' : 'officer';
        this.imps.push(new Officer(this, x, z, { speed: 4.6 + st * 0.35, kind }));
        break;
      }
    } else if (ambient.length > want) {
      ambient[0].flee();
    }
  }

  // ---------- interactions ----------

  findInteraction() {
    const p = this.player;
    // Kick the stunned boss or imps
    if (!p.vehicle) {
      if (this.boss && this.boss.stunned && Math.hypot(this.boss.x - p.x, this.boss.z - p.z) < 6) {
        return { text: '<b>KICK</b> The Tempter!', fn: () => this.boss.kick() };
      }
      for (const imp of this.imps) {
        if (!imp.dead && imp.state === 'stunned' && Math.hypot(imp.x - p.x, imp.z - p.z) < 2.8) {
          return { text: imp.human ? 'Shove past the officer!' : 'Kick the imp!', fn: () => { p.throwAnim = 0.2; imp.banish(); } };
        }
      }
    }
    // Building doors you can walk into
    if (!p.vehicle) {
      for (const it of this.interiors) {
        if (Math.hypot(it.door.x - p.x, it.door.z - p.z) < 1.3) return { text: `🚪 Go inside <b>${it.name}</b>`, fn: () => this.enterInterior(it) };
      }
    }
    const mi = this.missions.interaction();
    if (mi) return mi;
    // Repent: Placerita Bible Church, or the white cross on Prayer Hill
    if (!p.vehicle && this.heat > 0) {
      const ch = this.world.places.church, hill = this.world.places.hill;
      if (ch && Math.hypot(ch[0] - p.x, ch[1] - p.z) < 9) return { text: `🙏 <b>Repent</b> at Placerita Bible Church (clears your ${'★'.repeat(Math.max(1, this.stars))})`, fn: () => this.repent('Placerita Bible Church') };
      if (hill && Math.hypot(hill[0] - p.x, hill[1] - p.z) < 9) return { text: '✝️ <b>Repent</b> at the cross (clears your sin level)', fn: () => this.repent('the cross on Prayer Hill') };
    }
    // Campus Safety at the guard shack window
    const sh = this.world.places.shack;
    if (!p.vehicle && sh && Math.hypot(sh[0] - p.x, sh[1] - p.z) < 2.6) {
      return { text: '🚓 Say hi to <b>Campus Safety</b>', fn: () => this.toast([
        '🚓 "Morning! Drive slow, there are students everywhere." You promise you will.',
        '🚓 The officer waves. "Saw you helping folks out there. Keep it up."',
        '🚓 "Lost and found has three water bottles and a Greek lexicon. Yours?"',
        '🚓 "Yes, the golf cart is ours. No, you may not borrow it. ...Fine, ask nicely."',
      ][Math.floor(Math.random() * 4)]) };
    }
    // Trophy North's walk-up window
    const tn = this.world.places.trophyNorth;
    if (!p.vehicle && tn && Math.hypot(tn[0] - p.x, tn[1] - p.z) < 2.2) {
      return { text: '☕ Order at <b>Trophy North</b> (5 Chapel Credits)', fn: () => this.buyCoffee() };
    }
    // Trophy Coffee
    const tc = this.world.places.trophy;
    if (!p.vehicle && tc && Math.hypot(tc[0] - p.x, tc[1] - p.z) < 4) {
      return { text: '☕ Order a cold brew at <b>Trophy Coffee</b> (5 Chapel Credits)', fn: () => this.buyCoffee() };
    }
    // The Mustang Market by the spawn point
    const mk = this.world.places.market;
    if (!p.vehicle && mk && Math.hypot(mk[0] - p.x, mk[1] - p.z) < 2.4) {
      return { text: '🛒 Shop at the <b>Mustang Market</b> (spend Chapel Credits)', fn: () => this.market.open() };
    }
    // The Dixon fireplace
    const fp = this.world.places.dixonFire;
    if (!p.vehicle && fp && Math.hypot(fp[0] - p.x, fp[1] - p.z) < 3.5) {
      return { text: '🔥 Warm up at the <b>Dixon fireplace</b>', fn: () => this.warmUp() };
    }
    // The games below cover whole fields and courts, so a vehicle parked on one comes first
    // (walk away from it to play)
    const nearCar = !p.vehicle && this.nearestVehicle();
    // Pickleball: walk onto the courts at West Campus
    const cb = this.world.courts && this.world.courts.block;
    if (!p.vehicle && !nearCar && cb && !this.missions.active && pointInPoly(p.x, -p.z, cb.outline)) {
      let best = null, bd = Infinity;
      for (const c of this.world.courts.pickle) { const d = Math.hypot(c.cx - p.x, c.cy + p.z); if (d < bd) { bd = d; best = c; } }
      if (best) return { text: '🏓 Play <b>pickleball</b>', fn: () => this.startSport(new Pickleball(this, best)) };
    }
    // Sand volleyball next to them
    const sb = this.world.courts && this.world.courts.sandBlock;
    if (!p.vehicle && !nearCar && sb && !this.missions.active && pointInPoly(p.x, -p.z, sb.outline)) {
      let best = null, bd = Infinity;
      for (const c of this.world.courts.volley) { const d = Math.hypot(c.cx - p.x, c.cy + p.z); if (d < bd) { bd = d; best = c; } }
      if (best) return { text: '🏐 Play <b>beach volleyball</b>', fn: () => this.startSport(new Volleyball(this, best)) };
    }
    // Soccer on the intramural field
    const pitch = this.world.pitch;
    if (!p.vehicle && !nearCar && pitch && !this.missions.active && pointInPoly(p.x, -p.z, pitch.outline)) {
      return { text: '⚽ Play <b>soccer</b>', fn: () => this.startSport(new Soccer(this, pitch)) };
    }
    // Offer rides from a vehicle
    if (p.vehicle && !this.ride && Math.abs(p.vehicle.speed) < 3) {
      const npc = this.nearestNPC(7, (n) => n.need && n.need.type === 'ride');
      if (npc) return { text: `Offer a ride to <b>${npc.need.destName}</b>`, fn: () => this.startRide(npc) };
    }
    if (p.vehicle) {
      if (p.vehicle.alt > 0.3) return { text: 'Land to get out (hold <b>Shift</b> / ⚡)', fn: () => this.toast('Hold Shift (⚡) to set the chopper down first.') };
      if (Math.abs(p.vehicle.speed) < 4) return { text: 'Get out', fn: () => this.exitVehicle() };
      return null;
    }
    const npc = this.nearestNPC(3, (n) => n.need && n.need.type === 'help');
    if (npc) return { text: `Help: "${npc.need.ask}"`, fn: () => this.helpNPC(npc) };
    const prof = this.nearestNPC(2.6, (n) => n.isProf && n.state !== 'down');
    if (prof) return { text: `🎓 Talk to <b>${prof.def.name}</b> (${prof.def.subject})`, fn: () => prof.talk() };
    const rider = this.nearestNPC(3, (n) => n.need && n.need.type === 'ride');
    if (rider) return { text: `"${rider.need.ask}" (get a car first)`, fn: () => this.toast('Find a vehicle, then come back to offer a ride.') };
    const car = this.nearestVehicle();
    if (car) return { text: car.driver ? `Borrow the <b>${car.name}</b> (ask nicely)` : `Drive the <b>${car.name}</b>`, fn: () => this.enterVehicle(car) };
    return null;
  }

  // The vehicle you're close enough to get into, if any
  nearestVehicle() {
    const p = this.player;
    let best = null, bd = 4;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - p.x, v.z - p.z) - v.spec.length / 3;
      if (d < bd && Math.abs(v.speed) < 6) { bd = d; best = v; }
    }
    return best;
  }

  nearestNPC(r, pred) {
    const p = this.player;
    let best = null, bd = r;
    for (const n of this.npcs) {
      if (!n.visible || !pred(n)) continue;
      const d = Math.hypot(n.x - p.x, n.z - p.z);
      if (d < bd) { bd = d; best = n; }
    }
    return best;
  }

  enterVehicle(v) {
    const p = this.player;
    if (v.driver) {
      const look = v.removeDriver();
      const side = [-v.fz, v.fx];
      const npc = new NPC(this, v.x + side[0] * 2.2, v.z + side[1] * 2.2, look);
      this.npcs.push(npc);
      npc.fromCar = true;
      this.toast(v.spec.rider ? `"Sure, take my ${v.spec.rider}! I'll walk." ${v.spec.rider === 'bike' ? '🚲' : '🛴'}` : BORROW_LINES[Math.floor(Math.random() * BORROW_LINES.length)]);
    } else if (!v.everBorrowed) {
      this.toast(v.spec.rider ? (v.spec.rider === 'bike' ? '🚲 Not locked. Somebody trusts Placerita Canyon. <b>Space</b> rings the bell.' : '🛴 Fully charged. <b>Space</b> rings the bell.')
        : PARKED_LINES[Math.floor(Math.random() * PARKED_LINES.length)]);
    }
    v.everBorrowed = true;
    v.speed = 0;
    p.enter(v);
    this.emit('enterVehicle', v);
    if (v.spec.air) this.toast(this.input.isTouch ? '🚁 Hold <b>📖</b> to climb, <b>⚡</b> to descend. Stick flies and turns.' : '🚁 Hold <b>Space</b> to climb, <b>Shift</b> to descend. <b>W/S</b> fly, <b>A/D</b> turn.');
    else if (v.spec.forklift) this.toast(this.input.isTouch ? '🏗️ The back wheels steer. <b>📖</b> raises and lowers the forks.' : '🏗️ The back wheels steer. <b>Space</b> raises and lowers the forks.');
    else if (v.spec.tracks) this.toast(this.input.isTouch ? '🪖 Tracks turn in place. <b>📖</b> fires a Hallelujah Shell.' : '🪖 Tracks turn in place. <b>Space</b> fires a Hallelujah Shell.');
  }

  buyCoffee() {
    if (this.save.credits < 5) { this.toast('☕ The barista smiles: "On the house. Pay it forward."'); this.player.joy = 100; return; }
    this.addCredits(-5);
    this.player.joy = 100;
    const lines = ['☕ Cold brew acquired. Joy fully restored. Theology now 20% easier to read.', '☕ An oat milk latte with a little cross in the foam. Joy restored.', '☕ "Name for the order?" You said your name. They spelled it wrong. Joy restored anyway.'];
    this.toast(lines[Math.floor(Math.random() * lines.length)]);
    this.audio.pickup();
  }

  warmUp() {
    this.player.joy = Math.min(100, (this.player.joy ?? 0) + 40);
    const lines = ['🔥 You pull up an Adirondack chair. Someone hands you a s\'more. Joy +40.',
      '🔥 A Dixon guy is explaining supralapsarianism by the fire. You nod thoughtfully. Joy +40.',
      '🔥 Somebody brought a guitar. It\'s "In Christ Alone" again. Nobody minds. Joy +40.',
      '🔥 You warm your hands. A marshmallow catches fire. You blow it out like a pro. Joy +40.'];
    this.toast(lines[Math.floor(Math.random() * lines.length)]);
    this.audio.pickup();
  }

  // Pickleball, volleyball and soccer each take over the controls and camera until you quit
  startSport(sport) {
    this.sport = sport;
    this.state = 'sport';
    this.hud.setPrompt(null);
    if (sport.intro) this.toast(sport.intro);
  }

  endSport() {
    const sp = this.sport;
    if (!sp) return;
    sp.dispose();
    this.sport = null;
    // Back on your feet where you were playing
    const { x, z, heading } = sp.exitPose();
    const r = this.world.colliders.resolve(x, z, 0.6);
    this.player.teleport(r.x, r.z, heading);
    this.state = 'play';
  }

  exitVehicle() {
    if (this.ride) this.endRide(false);
    const v = this.player.vehicle;
    const onRoof = v && v.spec.air && v.y - groundY(v.x, v.z) > 1.5;
    this.player.exit();
    if (onRoof) {
      // Down the roof ladder to the ground beside the building
      const p = this.player;
      let r = { x: p.x, z: p.z };
      for (let i = 0; i < 4; i++) r = this.world.colliders.resolve(r.x, r.z, 0.7);
      p.teleport(r.x, r.z, p.heading);
      this.toast('🪜 You climb down the roof ladder. The chopper stays parked up top.');
    }
  }

  helpNPC(npc) {
    this.toast(`💛 ${npc.need.thanks}`);
    npc.clearNeed();
    this.goodDeed(20);
  }

  goodDeed(credits) {
    this.save.deeds++;
    this.addCredits(credits);
    this.audio.deed();
    // "Love covers a multitude of sins" (1 Peter 4:8)
    if (this.heat >= 1) {
      this.heat = Math.max(0, this.heat - 1);
      setTimeout(() => this.toast('💛 Love covers a multitude of sins (1 Peter 4:8). Sin level −1 ★'), 700);
    }
    this.emit('deed');
  }

  startRide(npc) {
    const need = npc.need;
    npc.clearNeed();
    npc.setVisible(false);
    this.ride = { npc, dest: need.dest, destName: need.destName, t: 0 };
    this.player.vehicle.passengers++;
    this.toast(`🚗 Drive your passenger to <b>${need.destName}</b> (blue marker).`);
  }

  endRide(success) {
    const r = this.ride;
    if (!r) return;
    this.ride = null;
    const v = this.player.vehicle;
    if (v) v.passengers = Math.max(0, v.passengers - 1);
    const npc = r.npc;
    const p = this.player;
    npc.x = p.x + 2; npc.z = p.z + 2;
    npc.home = success ? [...r.dest] : [npc.x, npc.z];
    npc.setVisible(true);
    npc.target = null;
    if (success) {
      this.toast(`💛 "Thanks for the ride to ${r.destName}! You're a real Good Samaritan."`);
      this.goodDeed(40);
    } else {
      this.toast('Your passenger decided to walk. (They said it was fine.)');
    }
  }

  // ---------- main loop ----------

  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    this.t += dt;
    const inp = this.input;
    if (inp.wasPressed('mute')) {
      const m = this.audio.toggleMute();
      this.toast(m ? '🔇 Sound off' : '🔊 Sound on');
      document.getElementById('btn-mute').textContent = m ? '🔇' : '🔊';
    }
    if (inp.wasPressed('pause') && (this.state === 'play' || this.state === 'pause' || this.state === 'sport' || this.state === 'inside')) this.pause(this.state !== 'pause');
    if (inp.wasPressed('chat') && this.chat && this.net && this.state !== 'title' && this.state !== 'shop') this.chat.open();

    if (this.state === 'play') this.update(dt);
    else if (this.state === 'sport') { this.sport.update(dt); this.updateWorldOnly(dt); this.fadeLabels(); }
    else if (this.state === 'inside') this.interior.update(dt);
    else if (this.state === 'title') this.titleCam(dt);
    else if (this.state === 'faint' || this.state === 'ending') { this.updateWorldOnly(dt); this.updateCamera(dt); }
    if (this.net && this.state !== 'title') this.net.update(dt);

    this.renderer.render(this.interior && (this.state === 'inside' || this.state === 'pause') ? this.interior.scene : this.scene, this.camera);
    inp.endFrame();
  }

  titleCam(dt) {
    // Slow orbit over the real campus
    const a = this.t * 0.04;
    const gy = groundY(-20, 40);
    this.camera.position.set(-20 + Math.sin(a) * 240, gy + 95, 40 + Math.cos(a) * 240);
    this.camera.lookAt(-20, gy, 40);
    this.updateWorldOnly(dt);
  }

  updateWorldOnly(dt) {
    for (const v of this.vehicles) if (!v.drivenByPlayer) v.update(dt);
    for (const n of this.npcs) n.update(dt);
    this.world.update(dt, this.t);
  }

  update(dt) {
    const p = this.player, inp = this.input;
    this.time += dt * 6;
    this.save.playTime += dt;
    this.autosaveT += dt;
    if (this.autosaveT > 5) { this.autosaveT = 0; this.persist(); }
    this.updateWanted(dt);
    if (this.tutorial) this.tutorial.update(dt);

    // Interaction
    const it = this.findInteraction();
    this.hud.setPrompt(it ? it.text : null);
    if (it && inp.wasPressed('action')) it.fn();
    else if (!it && inp.wasPressed('action') && p.vehicle) this.toast('Slow down to get out!');
    if (inp.wasPressed('camera')) { this.camFar = !this.camFar; this.camYaw = this.camPitch = 0; }

    p.update(dt);
    for (const v of this.vehicles) v.update(dt);
    vehicleContacts(this);
    if (p.vehicle) { p.x = p.vehicle.x; p.z = p.vehicle.z; p.heading = p.vehicle.heading; }
    this.pedestrianSafety(dt);
    for (const n of this.npcs) n.update(dt);
    this.updateNeeds(dt);

    this.imps = this.imps.filter((imp) => { const keep = imp.update(dt); if (!keep) imp.dispose(); return keep; });
    if (this.boss && !this.boss.dead) this.boss.update(dt);
    this.projectiles = this.projectiles.filter((pr) => { const keep = pr.update(dt); if (!keep) pr.dispose(); return keep; });
    this.ambientImps(dt);

    if (this.ride) {
      const r = this.ride;
      if (Math.hypot(p.x - r.dest[0], p.z - r.dest[1]) < 9 && p.vehicle && Math.abs(p.vehicle.speed) < 6) this.endRide(true);
    }

    this.missions.update(dt);
    this.world.update(dt, this.t);
    const motor = p.vehicle && p.vehicle.type !== 'bike';
    this.audio.setEngine(motor ? Math.abs(p.vehicle.speed) / p.vehicle.spec.maxSpeed * (p.vehicle.spec.rider ? 0.4 : 1) : 0, !!motor);
    this.updateCamera(dt);
    this.fadeLabels();
    this.updateSun();
    this.hud.update();
  }

  updateNeeds(dt) {
    this.needCd -= dt;
    if (this.needCd > 0) return;
    this.needCd = 3;
    const withNeed = this.npcs.filter((n) => n.need && !n.missionOwned).length;
    const max = this.lowSpec ? 6 : 9;
    if (withNeed >= max) return;
    const cands = this.npcs.filter((n) => !n.need && n.visible && !n.missionOwned && !n.fromCar && !n.isProf && n.state !== 'down');
    if (!cands.length) return;
    const npc = cands[Math.floor(Math.random() * cands.length)];
    // Don't pop a request right in front of the player
    if (Math.hypot(npc.x - this.player.x, npc.z - this.player.z) < 15) return;
    npc.randomizeNeed();
  }

  // People jump out of the way of traffic. Come at them too fast in a car and they can't:
  // knocking someone down is a sin, and so is scaring them half to death.
  pedestrianSafety(dt) {
    for (const v of this.vehicles) {
      const sp = Math.abs(v.speed);
      if (sp < 3 || v.airborne) continue;
      for (const n of this.npcs) {
        if (!n.visible || n.state === 'dive' || n.state === 'down') continue;
        if (Math.abs(n.x - v.x) > 8 || Math.abs(n.z - v.z) > 8) continue;
        const dx = n.x - v.x, dz = n.z - v.z;
        const along = dx * v.fx + dz * v.fz;
        const side = Math.abs(dx * v.fz - dz * v.fx);
        const ahead = along * Math.sign(v.speed);
        if (side < v.spec.width / 2 + 0.7 && ahead > -v.spec.length / 2 && ahead < v.spec.length / 2 + sp * 0.35) {
          if (v.drivenByPlayer && sp > 9 && !v.spec.rider) {
            const contact = side < v.spec.width / 2 + 0.35 && ahead < v.spec.length / 2 + 0.5;
            if (contact && n.knockDown(4, v.x, v.z)) {
              this.shake(0.35);
              this.audio.bump();
              this.sin(n.isProf ? 'hitProf' : 'hit');
              continue;
            }
            if (n.freezeT > 0) continue;
            // The faster you come, the likelier they freeze like a deer in the headlights
            if (n.sawCar !== v || this.t - n.sawT > 2) {
              n.sawCar = v; n.sawT = this.t;
              if (!n.missionOwned && !n.special && Math.random() < clamp((sp - 9) / 12, 0, 0.8)) { n.freezeT = 1.2; continue; }
            }
          }
          n.dive(v.x, v.z, v.fx, v.fz);
          if (v.drivenByPlayer && sp > 6) this.sin('scare');
        }
      }
    }
  }

  updateCamera(dt) {
    const p = this.player;
    const v = p.vehicle;
    const speed = v ? Math.abs(v.speed) : Math.abs(p.speed);
    const far = this.camFar ? 1.6 : 1;
    const two = v && v.spec.rider; // bikes and scooters: in close, like on foot
    const dist = (v ? (two ? 5.5 + speed * 0.12 : 9 + speed * 0.18 + v.spec.length * 0.4) : 6.5) * far;
    const height = (v ? (two ? 3 : 4.2) + speed * 0.05 : 3.2) * far;
    // Drag to swing the camera around and tilt it; hold B to look behind
    const look = this.input.look, back = this.input.isDown('lookback');
    if (look && (look.dx || look.dy)) {
      this.camYaw -= look.dx * 0.006;
      this.camPitch = clamp(this.camPitch + look.dy * 0.004, -0.3, 0.95);
      this.lookIdle = 0;
    } else if (!(look && look.dragging)) this.lookIdle += dt;
    this.camYaw = Math.atan2(Math.sin(this.camYaw), Math.cos(this.camYaw));
    if (this.lookIdle > 1 && speed > 1) { // moving again: ease back behind
      const e = Math.exp(-dt * 1.8);
      this.camYaw *= e; this.camPitch *= e;
    }
    // The camera swings around the player (never through them) toward where it should be
    const want = p.heading + (back ? Math.PI : this.camYaw);
    if (this.camAng == null) this.camAng = want;
    const turnK = 1 - Math.exp(-dt * (back || (look && look.dragging) ? 14 : v ? 4 : 6));
    this.camAng += Math.atan2(Math.sin(want - this.camAng), Math.cos(want - this.camAng)) * turnK;
    const el = clamp(Math.atan2(height, dist) + this.camPitch, 0.04, 1.35), R = Math.hypot(dist, height);
    const fx = Math.sin(this.camAng), fz = Math.cos(this.camAng);
    const k = 1 - Math.exp(-dt * (v ? 4 : 6));
    this.camPos.x = p.x - fx * R * Math.cos(el);
    this.camPos.z = p.z - fz * R * Math.cos(el);
    const py = v ? v.mesh.position.y : p.floorY ?? groundY(p.x, p.z); // up with you onto whatever you stand on
    this.camPos.y = lerp(this.camPos.y, py + R * Math.sin(el), k);
    // Keep the camera out of buildings
    // (only things taller than the camera: up in the chopper it isn't shoved around by roofs)
    const r = this.world.colliders.resolve(this.camPos.x, this.camPos.z, 0.6, this.camPos.y);
    const lookX = p.x + fx * 3, lookZ = p.z + fz * 3;
    this.camLook.set(lookX, py + 1.4, lookZ);
    // Never sink into a hillside behind the player
    this.camPos.y = Math.max(this.camPos.y, this.world.surfaceAt(r.x, r.z) + 1.3); // or a roof
    this.camera.position.set(r.x, this.camPos.y, r.z);
    if (this.shakeAmt > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmt;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmt;
      this.shakeAmt = Math.max(0, this.shakeAmt - dt * 2);
    }
    this.camera.lookAt(this.camLook);
  }

  // Building name tags hide when the camera is right next to one (e.g. on a rooftop)
  fadeLabels() {
    const c = this.camera.position;
    for (const l of this.world.labels) l.visible = !this.sport && c.distanceToSquared(l.position) > 16 * 16;
  }

  updateSun() {
    if (!this.sun.castShadow) return;
    const p = this.player;
    const gy = groundY(p.x, p.z);
    this.sun.position.set(p.x + 60, gy + 140, p.z + 40);
    this.sun.target.position.set(p.x, gy, p.z);
  }
}
