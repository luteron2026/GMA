import { makePerson, dressPerson, animatePerson, poseRider } from './models.js';
import { loadLook, saveLook } from './wardrobe.js';
import { clamp, startHop, stepHop } from './physics.js';
import * as THREE from 'three';
import { groundY } from './terrain.js';
import { perks } from './market.js';

// On foot you stand on whatever is under you: the ground, a roof, a wall, a fence, a bench, a car
const STEP = 0.35; // walk straight up onto anything this much higher (curbs, low steps)
const MANTLE = 0.6; // in the air, pull yourself up onto a ledge this far above your feet
const JUMP_V = 8.2; // about 1.7 m up
const GRAV = 20;
// How high a vehicle's roof is above its mesh's origin (measured once)
const roofOf = (v) => {
  if (v._roofH == null) {
    const b = new THREE.Box3().setFromObject(v.mesh);
    v._roofH = Math.min(3, b.max.y - v.mesh.position.y);
  }
  return v.mesh.position.y + v._roofH;
};
// The nearest point to (x, z) on a vehicle's middle line (the line through its two collision
// circles; with their radius around it, that's the whole body)
const nearOnVehicle = (v, x, z) => {
  const [[ax, az], [bx, bz]] = v.circles();
  const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez;
  const t = L2 > 0 ? clamp(((x - ax) * ex + (z - az) * ez) / L2, 0, 1) : 0;
  return [ax + ex * t, az + ez * t];
};


export class Player {
  constructor(game, x, z) {
    this.game = game;
    this.look = loadLook(); // from the dressing room (wardrobe.js)
    this.mesh = makePerson(this.look);
    game.scene.add(this.mesh);
    this.x = x; this.z = z;
    this.heading = Math.PI; // facing north
    this.speed = 0;
    this.joy = 100;
    this.vehicle = null;
    this.throwCd = 0;
    this.boostT = 0; // seconds of Kingdom Fuel left (market.js)
    this.throwAnim = 0;
    this.phase = 0;
    this.hurtCd = 0;
    this.sinceHurt = 10;
    this.radius = 0.45;
    this.jumpH = 0; // height of the feet above the ground
    this.y = 0; // height of the feet
    this.floorY = 0; // what they stand on (the ground, a roof, a wall top...)
    this.air = false;
    this.vy = 0;
  }

  get airborne() { return this.air || !!this.hop; }

  // The highest thing to stand on at (x, z) no more than reach above the feet
  floorAt(x, z, reach) {
    const g = this.game, w = g.world, top = this.y + reach;
    let f = Math.max(w.surfaceAt(x, z), w.colliders.supportAt(x, z, top, 0.2));
    for (const v of g.vehicles) {
      if (Math.abs(v.x - x) > 6 || Math.abs(v.z - z) > 6) continue;
      const roof = roofOf(v);
      if (roof > top || roof <= f) continue;
      const [cx, cz] = nearOnVehicle(v, x, z);
      if (Math.hypot(x - cx, z - cz) < v.circleR) f = roof;
    }
    return f;
  }

  get fx() { return Math.sin(this.heading); }
  get fz() { return Math.cos(this.heading); }

  // Back in your own clothes (missions lend you a blazer and a tie)
  resetOutfit() {
    const p = this.mesh.userData.parts;
    if (p.tie) { this.mesh.remove(p.tie); p.tie = null; }
    dressPerson(this.mesh, this.look);
  }

  setLook(look) {
    this.look = look;
    saveLook(look);
    this.resetOutfit();
  }

  update(dt) {
    const g = this.game, inp = g.input;
    this.throwCd = Math.max(0, this.throwCd - dt);
    if (this.boostT > 0) {
      this.boostT -= dt;
      if (this.boostT <= 0) g.toast('🥤 The Kingdom Fuel wore off.');
    }
    this.throwAnim = Math.max(0, this.throwAnim - dt);
    this.hurtCd = Math.max(0, this.hurtCd - dt);
    this.sinceHurt += dt;
    if (this.sinceHurt > 5 && this.joy < 100) this.joy = Math.min(100, this.joy + 4 * dt);

    if (this.vehicle) {
      const v = this.vehicle;
      this.x = v.x; this.z = v.z; this.heading = v.heading;
      this.jumpH = 0; this.vy = 0; this.hop = null; this.air = false;
      this.y = this.floorY = v.mesh.position.y;
      if (v.spec.rider) {
        // On a bike or scooter you're out in the open: ride it where everyone can see you
        if (this.mesh.parent !== v.mesh) v.mesh.add(this.mesh);
        this.mesh.visible = true;
        poseRider(this.mesh, v.spec.rider, v.wheelSpin * 0.5);
      } else this.mesh.visible = false;
      if (inp.wasPressed('throw') && !v.spec.air) this.horn(); // in the chopper Space climbs
      return;
    }
    this.mesh.visible = true;

    // Going over a fence: no steering until you're down on the other side
    if (this.hop) {
      this.jumpH = stepHop(this, dt); this.vy = 0; this.air = false;
      this.y = this.floorY = groundY(this.x, this.z) + this.jumpH;
      this.phase += dt * 9;
      animatePerson(this.mesh, this.phase, 0.6, { airborne: true });
      this.mesh.position.set(this.x, this.y, this.z);
      this.mesh.rotation.y = this.heading;
      return;
    }

    const sprint = inp.isDown('sprint');
    const fwd = inp.forward, turn = inp.turn;
    // Running shoes from the Mustang Market, and a can of Kingdom Fuel, make you faster
    const maxSpeed = (sprint ? 8.5 : 5) * perks.speed(g.save) * (this.boostT > 0 ? 1.3 : 1);
    // Tank-style turning (works the same with keys and the touch stick)
    this.heading -= turn * 3.2 * dt * (sprint ? 0.85 : 1);
    const target = fwd * (fwd < 0 ? 2.5 : maxSpeed);
    this.speed += (target - this.speed) * Math.min(1, dt * 10);
    // Climbing is slower than walking on the flat
    const here = groundY(this.x, this.z);
    const grade = (groundY(this.x + this.fx * Math.sign(this.speed), this.z + this.fz * Math.sign(this.speed)) - here);
    const climb = clamp(1 - Math.max(0, grade) * 0.9, 0.4, 1);
    this.x += this.fx * this.speed * climb * dt;
    this.z += this.fz * this.speed * climb * dt;

    // Only what stands taller than you can step or pull yourself up onto gets in the way
    const r = g.world.colliders.resolve(this.x, this.z, this.radius, this.y + (this.air ? MANTLE : STEP));
    this.x = r.x; this.z = r.z;
    // Keep walking into a low fence and you climb over it
    if (this.speed > 1 && !this.airborne && (this.hop = startHop(g.world.colliders, this, r, this.fx, this.fz, dt))) {
      g.audio.jump();
      if (!this.hoppedOnce) { this.hoppedOnce = true; g.toast('🧗 Over the fence!'); }
    }
    // Don't walk through vehicles
    for (const v of g.vehicles) {
      if (Math.abs(v.x - this.x) > 6 || Math.abs(v.z - this.z) > 6) continue;
      if (roofOf(v) <= this.y + (this.air ? MANTLE : STEP)) continue; // up on it, or getting on
      const [cx, cz] = nearOnVehicle(v, this.x, this.z);
      const dx = this.x - cx, dz = this.z - cz;
      const d = Math.hypot(dx, dz), min = v.circleR + this.radius;
      if (d < min && d > 1e-4) {
        this.x = cx + (dx / d) * min; this.z = cz + (dz / d) * min;
        if (Math.abs(v.speed) > 6 && !v.drivenByPlayer) this.hurt(6, 'Watch for traffic! (Even golf carts.)');
      }
    }

    // Jump (Space / ⤴): about 1.7 m up, onto or over whatever's that high. Walk off an edge
    // and you drop. Coming down on an imp stomps it.
    const floor = this.floorAt(this.x, this.z, this.air ? MANTLE : STEP);
    if (inp.wasPressed('jump') && !this.air) {
      this.vy = JUMP_V; this.air = true;
      g.audio.jump();
      g.emit('jump');
    }
    if (this.air) {
      this.vy -= GRAV * dt;
      this.y = Math.max(this.y + this.vy * dt, floor); // (a ledge you reach pulls you up onto it)
      if (this.y <= floor && this.vy <= 0) { this.vy = 0; this.air = false; this.land(); }
    } else if (this.y - floor > 0.6) { this.air = true; this.vy = 0; } // off the edge
    else this.y = floor;
    if (!this.air) this.floorY = this.y;
    else if (floor > this.floorY) this.floorY = floor; // landing somewhere higher
    else if (floor < this.floorY - 0.6) this.floorY += (floor - this.floorY) * Math.min(1, dt * 3);
    this.jumpH = this.y - groundY(this.x, this.z);

    this.phase += Math.abs(this.speed) * dt * 2.2;
    animatePerson(this.mesh, this.phase, clamp(Math.abs(this.speed) / 5, 0, 1.2), { throwing: this.throwAnim > 0, airborne: this.airborne });
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.heading;

    if (inp.wasPressed('bible') && this.throwCd <= 0) this.throwBible();
  }

  land() {
    const g = this.game;
    for (const imp of g.imps) {
      if (imp.dead || Math.hypot(imp.x - this.x, imp.z - this.z) > 1.4) continue;
      if (imp.state === 'stunned') imp.banish(); else imp.stun(3);
      this.vy = 4.5; this.air = true; // bounce off it
      g.shake(0.15);
      g.toast('👟 <b>Stomp!</b>');
      break;
    }
  }

  throwBible() {
    const g = this.game;
    this.throwCd = perks.throwCd(g.save); // quicker with the Study Bible
    this.throwAnim = 0.2;
    // Gentle auto-aim toward the closest imp in front
    let dir = this.heading;
    let best = 0.6, bestD = 30;
    for (const imp of g.allEnemies()) {
      if (imp.dead) continue;
      const dx = imp.x - this.x, dz = imp.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d > bestD) continue;
      const a = Math.atan2(dx, dz);
      let diff = a - this.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(diff) < best) { best = Math.abs(diff); dir = a; bestD = d; }
    }
    g.spawnBible(this.x + Math.sin(dir) * 0.6, this.z + Math.cos(dir) * 0.6, dir, this.jumpH);
    g.audio.throw();
    g.emit('throw');
  }

  horn() {
    const g = this.game, v = this.vehicle;
    if (v.spec.forklift) {
      v.forksUp = !v.forksUp;
      g.audio.beep();
      g.toast(v.forksUp ? '⬆️ Forks up. Mind the coffee beans.' : '⬇️ Forks down.');
      return;
    }
    if (v.hornCd > 0) return;
    v.hornCd = 4;
    if (v.spec.rider) g.audio.bikeBell(); else g.audio.horn();
    g.hornWave(v.x, v.z, v.spec.rider ? '🔔 <b>Hallelujah Bell!</b>' : undefined);
    if (v.spec.tracks) { v.fireT = 0.4; g.shake(0.35); g.toast('💥 <b>Hallelujah Shell!</b> (blanks, praise God)'); }
  }

  hurt(amount, msg) {
    if (this.hurtCd > 0 || this.game.state !== 'play') return;
    this.hurtCd = 0.8;
    this.sinceHurt = 0;
    this.joy = Math.max(0, this.joy - amount * perks.hurt(this.game.save)); // the Breastplate of Righteousness
    this.game.audio.hurt();
    this.game.hud.flashHurt();
    if (msg) this.game.toast(msg);
    if (this.joy <= 0) this.game.faint();
  }

  enter(v) {
    this.vehicle = v;
    v.drivenByPlayer = true;
    v.ai = null;
    this.mesh.visible = false;
    this.speed = 0;
  }

  exit() {
    const v = this.vehicle;
    if (!v) return;
    v.drivenByPlayer = false;
    this.vehicle = null;
    if (this.mesh.parent !== this.game.scene) {
      // Off the bike: back on your own two feet in the world
      this.game.scene.add(this.mesh);
      this.mesh.rotation.set(0, this.heading, 0);
    }
    if (v.spec.rider) {
      // Hop off to the side of a bike; it stays on its kickstand
      const sx = -v.fz, sz = v.fx;
      for (const s of [1, -1]) {
        const x = v.x + sx * s * 0.9, z = v.z + sz * s * 0.9;
        if (!this.game.world.colliders.pointBlocked(x, z, 0.4)) { this.x = x; this.z = z; this.mesh.visible = true; this.mesh.position.set(x, groundY(x, z), z); return; }
      }
    }
    // Step out on the left side (or right if blocked)
    const side = [-v.fz, v.fx];
    for (const s of [1, -1]) {
      const x = v.x + side[0] * s * (v.spec.width / 2 + 1), z = v.z + side[1] * s * (v.spec.width / 2 + 1);
      if (!this.game.world.colliders.pointBlocked(x, z, 0.5)) { this.x = x; this.z = z; break; }
      this.x = v.x - v.fx * (v.spec.length / 2 + 1); this.z = v.z - v.fz * (v.spec.length / 2 + 1);
    }
    this.mesh.visible = true;
    this.y = this.floorY = groundY(this.x, this.z); this.air = false; this.vy = 0;
    this.mesh.position.set(this.x, this.y, this.z);
  }

  teleport(x, z, heading = Math.PI) {
    if (this.vehicle) this.exit();
    this.x = x; this.z = z; this.heading = heading; this.speed = 0; this.hop = null;
    this.y = this.floorY = groundY(x, z); this.air = false; this.vy = 0;
    this.mesh.position.set(x, this.y, z);
  }
}
