// The Mustang Market: a pop-up stall on the lawn by the entrance where you spend Chapel
// Credits. Snacks and drinks for Joy, a Kingdom Fuel speed boost, a golf cart to rent, and
// upgrades you keep (running shoes, a Study Bible, the Breastplate of Righteousness).
// The stall is built here; the shop panel is the Market class at the bottom. What you've
// bought for keeps is saved in save.owned; the boost lasts a minute and isn't saved.
import * as THREE from 'three';
import { groundY } from './terrain.js';
import { makePerson, makeLabel } from './models.js';

// World (x, z) of the middle of the stall: open, nearly level lawn a few steps from the spawn
// point, with its counter turned toward it
export const MARKET_SPOT = [-62.5, 30.5];
const HW = 2.2, BACK = -1.3, FRONT = 1.25; // half its width; back and front of its footprint

const NAVY = 0x1f3a6e, GOLD = 0xc9a227, WOOD = 0x7a5434, DARKWOOD = 0x5a3c24, POST = 0xe3d8c0, TOP = 0xc8a874;

// What the market sells. kind 'snack' is eaten on the spot, 'keep' is bought once and kept,
// 'cart' parks a rented golf cart by the stall, 'none' isn't for sale at all.
export const ITEMS = [
  { id: 'apple', icon: '🍎', name: 'Apple', price: 2, kind: 'snack', joy: 20, desc: '+20 Joy. An apple a day keeps the nurse at the Health Center away.' },
  { id: 'bagel', icon: '🥯', name: 'Everything bagel', price: 4, kind: 'snack', joy: 45, desc: '+45 Joy. With cream cheese, because you deserve it.' },
  { id: 'fuel', icon: '🥤', name: 'Kingdom Fuel', price: 10, kind: 'snack', joy: 10, boost: 60, desc: 'Run 30% faster for a minute, and +10 Joy. "They shall run and not be weary."' },
  { id: 'cart', icon: '🔑', name: 'Rent a golf cart', price: 25, kind: 'cart', desc: 'One parks right by the stall. Rent another and the first one goes back.' },
  { id: 'shoes', icon: '👟', name: 'Running shoes', price: 150, kind: 'keep', desc: 'Walk and sprint 15% faster, for good.' },
  { id: 'bible', icon: '📖', name: 'Study Bible', price: 200, kind: 'keep', desc: 'Thick margins, quick hands: throw Bibles almost twice as fast.' },
  { id: 'armor', icon: '🛡️', name: 'Breastplate of Righteousness', price: 350, kind: 'keep', desc: 'Lose 30% less Joy when you get hurt. (Ephesians 6:14, sold separately from the rest of the armor.)' },
  { id: 'indulgence', icon: '📜', name: 'Indulgence', price: null, kind: 'none', desc: 'Not for sale. Never was.' },
];

const owns = (save, id) => Array.isArray(save.owned) && save.owned.includes(id);

// Keep trees and shrubs off the stall (campus space, so y is -z)
export function planMarket(world) {
  const [x, z] = MARKET_SPOT, r = 4.2;
  world.keepClear.push([[x - r, -z - r], [x + r, -z - r], [x + r, -z + r], [x - r, -z + r]]);
}

export function buildMarket(world, boxes) {
  const [x, z] = MARKET_SPOT;
  const sp = world.places.spawn;
  const A = Math.atan2(sp[0] - x, sp[1] - z); // the counter faces the spawn point
  const fx = Math.sin(A), fz = Math.cos(A), rx = Math.cos(A), rz = -Math.sin(A);
  // a along the counter, o out of the front
  const P = (a, o) => [x + rx * a + fx * o, z + rz * a + fz * o];
  const g = Math.max(...[[-HW, BACK], [HW, BACK], [-HW, FRONT], [HW, FRONT]].map(([a, o]) => groundY(...P(a, o))));
  const at = (a, o, y, w, h, d, color, tilt = 0) => { const [px, pz] = P(a, o); boxes.add(color, px, y, pz, w, h, d, A, 0, tilt); };
  const scene = world.scene;

  // A plank deck that levels the slope
  at(0, 0, g - 0.25, HW * 2 + 0.3, 0.7, FRONT - BACK + 0.3, 0x8a6a48);
  const floor = g + 0.1;
  // Posts: taller at the back so the awning slopes toward the customers
  for (const s of [-1, 1]) {
    at(s * (HW - 0.1), FRONT - 0.15, floor + 1.25, 0.14, 2.5, 0.14, POST);
    at(s * (HW - 0.1), BACK + 0.15, floor + 1.45, 0.14, 2.9, 0.14, POST);
  }
  // The counter: wood with a navy front panel and gold trim, a pale wood top
  at(0, 0.85, floor + 0.5, 4.0, 1.0, 0.6, WOOD);
  at(0, 1.16, floor + 0.5, 3.9, 0.8, 0.02, NAVY);
  at(0, 1.17, floor + 0.88, 3.9, 0.07, 0.02, GOLD);
  at(0, 0.85, floor + 1.03, 4.2, 0.06, 0.75, TOP);
  // Crates of produce on the counter
  const fruit = [0xc0392b, 0xe07b2a, 0xe8c547, 0x5aa832, 0xd2a35c];
  fruit.forEach((c, i) => {
    const a = -1.6 + i * 0.8;
    at(a, 0.85, floor + 1.17, 0.62, 0.22, 0.48, DARKWOOD);
    at(a, 0.85, floor + 1.3, 0.54, 0.08, 0.4, c);
  });
  // The back shelf: cans of Kingdom Fuel, a stack of Study Bibles, a pair of running shoes
  at(0, -1.0, floor + 0.85, 4.0, 1.7, 0.4, DARKWOOD);
  for (const y of [0.75, 1.3]) at(0, -0.78, floor + y, 3.9, 0.05, 0.08, TOP);
  for (let i = 0; i < 6; i++) at(-1.7 + i * 0.16, -0.85, floor + 0.89, 0.1, 0.22, 0.1, 0x2f5fd0);
  for (let k = 0; k < 4; k++) at(0.2, -0.85, floor + 0.82 + k * 0.09, 0.32, 0.08, 0.24, k % 2 ? 0x1e1e22 : 0x2b2b30);
  at(1.3, -0.85, floor + 1.38, 0.3, 0.12, 0.14, 0xffffff);
  at(1.65, -0.85, floor + 1.38, 0.3, 0.12, 0.14, 0xffffff);
  // A striped navy-and-gold awning, from the back posts down past the counter
  const y0 = floor + 2.95, y1 = floor + 2.5, o0 = BACK - 0.1, o1 = FRONT + 0.55;
  const len = Math.hypot(o1 - o0, y0 - y1), tilt = Math.atan2(y0 - y1, o1 - o0);
  const N = 9, sw = (HW * 2 + 0.4) / N;
  for (let i = 0; i < N; i++) at(-HW - 0.2 + sw * (i + 0.5), (o0 + o1) / 2, (y0 + y1) / 2, sw, 0.06, len, i % 2 ? GOLD : NAVY, tilt);
  // and its scalloped edge
  for (let i = 0; i < N; i++) at(-HW - 0.2 + sw * (i + 0.5), o1, y1 - 0.18, sw * 0.9, 0.3, 0.04, i % 2 ? GOLD : NAVY);

  // The sign over the awning
  const c = document.createElement('canvas');
  c.width = 512; c.height = 112;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1f3a6e'; ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 8; ctx.strokeRect(6, 6, c.width - 12, c.height - 12);
  ctx.fillStyle = '#f3d56b'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 58px "Arial Black", Impact, sans-serif';
  ctx.fillText('MUSTANG MARKET', 256, 60, 480);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.74), new THREE.MeshLambertMaterial({ map: tex }));
  const [sx, sz] = P(0, FRONT + 0.1);
  sign.position.set(sx, floor + 3.25, sz);
  sign.rotation.y = A;
  scene.add(sign);
  at(0, FRONT + 0.06, floor + 3.25, 3.5, 0.84, 0.06, DARKWOOD);
  for (const s of [-1.3, 1.3]) at(s, FRONT + 0.02, floor + 2.95, 0.08, 0.5, 0.08, DARKWOOD);

  // A chalkboard A-frame out front
  const [bx, bz] = P(HW + 0.6, FRONT + 0.9);
  for (const s of [-1, 1]) boxes.add(0x2a302a, bx + fx * s * 0.17, floor + 0.45, bz + fz * s * 0.17, 0.6, 0.9, 0.04, A, 0, s * 0.2);

  // The shopkeeper behind the counter
  const keeper = makePerson({ skin: 0xc68863, hair: 0x111111, hairStyle: 'curly', shirt: GOLD, design: 'plain', pants: 0x2b2f3a, hat: 'cap', hatColor: NAVY });
  const [kx, kz] = P(0, 0.05);
  keeper.position.set(kx, floor, kz);
  keeper.rotation.y = A;
  scene.add(keeper);

  const lbl = makeLabel('🛒 Mustang Market', 'Press E to shop', { width: 9 });
  lbl.position.set(x, floor + 5.6, z);
  scene.add(lbl);
  world.labels.push(lbl);

  // Solid all round, roof included (you can jump up on the awning)
  world.colliders.addPoly([P(-HW - 0.15, BACK - 0.1), P(HW + 0.15, BACK - 0.1), P(HW + 0.15, FRONT + 0.25), P(-HW - 0.15, FRONT + 0.25)], 'market', floor + 2.7);
  world.colliders.addCircle(bx, bz, 0.4, 'sign', floor + 1);
  // Where you stand to shop, and where a rented cart parks
  world.places.market = P(0, FRONT + 1.4);
  world.places.marketCart = [...P(-HW - 3.2, FRONT + 1), A];
}

// ---------- the shop panel ----------

export class Market {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('market');
    this.list = document.getElementById('mk-list');
    this.bal = document.getElementById('mk-credits');
    this.note = document.getElementById('mk-note');
    this.rental = null;
    document.getElementById('mk-done').addEventListener('click', () => this.close());
    // Esc closes the shop (and doesn't reach the game's pause key)
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !this.isOpen()) return;
      e.stopPropagation();
      e.preventDefault();
      this.close();
    }, true);
  }

  isOpen() { return this.panel.classList.contains('show'); }

  open() {
    const g = this.game;
    if (g.state !== 'play') return;
    g.state = 'shop';
    g.hud.setPrompt(null);
    this.note.textContent = [
      '"Welcome to the Mustang Market! Everything\'s fair-trade, and the coffee is next door."',
      '"Chapel Credits only. No, we don\'t take Venmo. No, not even for the bagels."',
      '"Our running shoes come with a 30-day return policy. Just kidding: all sales are final."',
    ][Math.floor(Math.random() * 3)];
    this.render();
    this.panel.classList.add('show');
    g.audio.beep();
  }

  close() {
    if (!this.isOpen()) return;
    this.panel.classList.remove('show');
    const g = this.game;
    if (g.state === 'shop') g.state = 'play';
    g.clock.getDelta();
  }

  render() {
    const g = this.game, s = g.save;
    this.bal.textContent = Math.floor(s.credits).toLocaleString();
    this.list.innerHTML = '';
    for (const it of ITEMS) {
      const row = document.createElement('div');
      row.className = 'mk-item';
      const owned = it.kind === 'keep' && owns(s, it.id);
      row.innerHTML = `<div class="mk-icon">${it.icon}</div><div class="mk-text"><b></b><span></span></div>`;
      row.querySelector('b').textContent = it.name + (it.kind === 'keep' ? ' · keep for good' : '');
      row.querySelector('span').textContent = it.desc;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn small-btn mk-buy';
      if (owned) { b.textContent = 'Owned ✓'; b.disabled = true; row.classList.add('mk-owned'); }
      else if (it.kind === 'none') { b.textContent = 'Ask'; }
      else if (s.credits < it.price) { b.textContent = `${it.price} · need ${it.price - Math.floor(s.credits)} more`; b.disabled = true; }
      else b.textContent = `Buy · ${it.price}`;
      b.addEventListener('click', () => this.buy(it));
      row.appendChild(b);
      this.list.appendChild(row);
    }
  }

  buy(it) {
    const g = this.game, s = g.save, p = g.player;
    if (it.kind === 'none') {
      g.toast('📜 The shopkeeper laughs. "We\'re Protestants here. Grace is free: try Placerita Bible Church, or the cross on Prayer Hill."');
      return;
    }
    if (it.kind === 'keep' && owns(s, it.id)) return;
    if (s.credits < it.price) return;
    if (it.kind === 'cart' && !this.parkCart()) {
      g.toast('🔑 "Hmm, no room to park one right now. Try again in a sec."');
      return;
    }
    g.addCredits(-it.price);
    g.audio.pickup();
    if (it.kind === 'snack') {
      p.joy = Math.min(100, p.joy + it.joy);
      if (it.boost) p.boostT = it.boost;
      g.toast({
        apple: '🍎 Crunchy, cold, a little tart. Joy +20.',
        bagel: '🥯 Everything bagel, extra schmear. Joy +45.',
        fuel: '🥤 <b>Kingdom Fuel!</b> You feel like you could outrun Campus Safety. (One minute of 30% faster running.)',
      }[it.id]);
    } else if (it.kind === 'keep') {
      if (!Array.isArray(s.owned)) s.owned = [];
      s.owned.push(it.id);
      g.persist();
      g.toast({
        shoes: '👟 New running shoes! You walk and sprint 15% faster from now on.',
        bible: '📖 A Study Bible, with tabs. You throw Bibles almost twice as fast now.',
        armor: '🛡️ The Breastplate of Righteousness: you lose 30% less Joy when you get hurt.',
      }[it.id]);
    } else if (it.kind === 'cart') {
      g.toast('🔑 Your rental golf cart is parked beside the stall. Walk over and press <b>E</b>.');
    }
    this.render();
  }

  // A rented golf cart beside the stall (one at a time: renting again brings the old one back)
  parkCart() {
    const g = this.game, spot = g.world.places.marketCart;
    if (!spot) return false;
    if (this.rental && g.vehicles.includes(this.rental)) {
      if (g.player.vehicle === this.rental) return false;
      g.removeVehicle(this.rental);
    }
    const [x, z] = g.freeVehicleSpot('cart', spot[0], spot[1], spot[2]);
    const v = g.spawnVehicle('cart', x, z, spot[2]);
    v.fromSave = true; // not part of the starting lineup: the reset button takes it away
    v.label = 'Rental Golf Cart';
    this.rental = v;
    return true;
  }
}

// What the upgrades do, for player.js
export const perks = {
  speed: (save) => (owns(save, 'shoes') ? 1.15 : 1),
  throwCd: (save) => (owns(save, 'bible') ? 0.18 : 0.32),
  hurt: (save) => (owns(save, 'armor') ? 0.7 : 1),
};
