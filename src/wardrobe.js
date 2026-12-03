// The dressing room: pick your skin tone, hair, T-shirt (plain or a TMU print), pants and a
// hat, with a turning preview of yourself. Opens from the title screen and the pause menu.
// The look is kept on this device apart from the game save, so starting a new game keeps
// your clothes, and other players see it online (net.js sends it).
import * as THREE from 'three';
import { makePerson, dressPerson, animatePerson } from './models.js';
import {
  SKIN_TONES, HAIR_COLORS, HAIR_STYLES, SHIRT_COLORS, SHIRT_DESIGNS, PANTS_COLORS, HATS, HAT_COLORS,
  DEFAULT_LOOK, cleanLook, randomWardrobe,
} from './data/wardrobe.js';

const KEY = 'gma-look-v1';

export function loadLook() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return cleanLook(JSON.parse(raw));
  } catch { /* storage blocked or bad data: the default look */ }
  return { ...DEFAULT_LOOK };
}

export function saveLook(look) {
  try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* not saved: still worn this session */ }
}

// Rows of the dressing room: [look key, heading, options, kind]
const ROWS = [
  ['design', 'T-shirt', SHIRT_DESIGNS, 'chip'],
  ['shirt', 'Shirt color', SHIRT_COLORS, 'swatch'],
  ['hat', 'Hat', HATS, 'chip'],
  ['hatColor', 'Hat color', HAT_COLORS, 'swatch'],
  ['hairStyle', 'Hair', HAIR_STYLES, 'chip'],
  ['hair', 'Hair color', HAIR_COLORS, 'swatch'],
  ['skin', 'Skin tone', SKIN_TONES, 'swatch'],
  ['pants', 'Pants', PANTS_COLORS, 'swatch'],
];

const hex = (c) => '#' + c.toString(16).padStart(6, '0');

export class Wardrobe {
  constructor(game) {
    this.game = game;
    this.panel = document.getElementById('wardrobe');
    this.rows = document.getElementById('wd-rows');
    this.canvas = document.getElementById('wd-preview');
    this.back = null;
    this.look = { ...game.player.look };
    this.spin = 0.5;
    this.drag = null;
    this.buildRows();
    document.getElementById('wd-done').addEventListener('click', () => this.close());
    document.getElementById('wd-random').addEventListener('click', () => this.set(randomWardrobe()));
    document.getElementById('wd-reset').addEventListener('click', () => this.set({ ...DEFAULT_LOOK }));
    // Drag the preview to turn yourself around
    this.canvas.addEventListener('pointerdown', (e) => { this.drag = e.clientX; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.drag === null) return;
      this.spin += (e.clientX - this.drag) * 0.012;
      this.drag = e.clientX;
    });
    const up = () => { this.drag = null; };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
    // Esc closes the dressing room (and doesn't reach the game's pause key)
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || !this.panel.classList.contains('show')) return;
      e.stopPropagation();
      e.preventDefault();
      this.close();
    }, true);
  }

  buildRows() {
    this.rows.innerHTML = '';
    this.buttons = {};
    for (const [key, heading, options, kind] of ROWS) {
      const row = document.createElement('div');
      row.className = 'wd-row';
      const h = document.createElement('div');
      h.className = 'wd-head';
      h.textContent = heading;
      const name = document.createElement('span');
      name.className = 'wd-name';
      h.appendChild(name);
      row.appendChild(h);
      const list = document.createElement('div');
      list.className = 'wd-opts';
      this.buttons[key] = { name, items: [] };
      for (const [value, label] of options) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = kind === 'swatch' ? 'wd-swatch' : 'wd-chip';
        b.title = label;
        b.setAttribute('aria-label', `${heading}: ${label}`);
        if (kind === 'swatch') b.style.background = hex(value);
        else b.textContent = label;
        b.addEventListener('click', () => this.set({ ...this.look, [key]: value }));
        list.appendChild(b);
        this.buttons[key].items.push([value, label, b]);
      }
      row.appendChild(list);
      this.rows.appendChild(row);
    }
  }

  // Wear it: on the preview and on you, saved right away
  set(look) {
    this.look = cleanLook(look);
    for (const [key, { name, items }] of Object.entries(this.buttons)) {
      for (const [value, label, b] of items) {
        const on = value === this.look[key];
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on);
        if (on) name.textContent = label;
      }
    }
    // the hat color only matters with a hat on
    this.buttons.hatColor.items[0][2].closest('.wd-row').classList.toggle('wd-off', this.look.hat === 'none');
    if (this.person) dressPerson(this.person, this.look);
    this.game.player.setLook(this.look);
  }

  open(from) {
    this.back = from;
    if (from) from.classList.remove('show');
    this.panel.classList.add('show');
    this.ensurePreview();
    this.set(this.game.player.look);
    this.last = performance.now();
    if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  close() {
    this.panel.classList.remove('show');
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (this.back) this.back.classList.add('show');
    if (this.game.net) this.game.net.sendLook();
  }

  ensurePreview() {
    if (this.renderer) return;
    try {
      this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true });
    } catch {
      this.canvas.style.display = 'none'; // no second WebGL context: the choices still work
      return;
    }
    this.renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x6b5a48, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(2, 4, 5);
    this.scene.add(sun);
    // a little patch of campus lawn to stand on
    const lawn = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.06, 32), new THREE.MeshLambertMaterial({ color: 0x6f9a4a }));
    lawn.position.y = -0.03;
    this.scene.add(lawn);
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    this.person = makePerson(this.look);
    this.scene.add(this.person);
  }

  frame(t) {
    this.raf = requestAnimationFrame((tt) => this.frame(tt));
    if (!this.renderer) return;
    const dt = Math.min(0.1, (t - this.last) / 1000);
    this.last = t;
    if (this.drag === null) this.spin += dt * 0.6;
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (w && h && (this.canvas.width !== Math.round(w * this.renderer.getPixelRatio()) || this.canvas.height !== Math.round(h * this.renderer.getPixelRatio()))) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    this.person.rotation.y = this.spin;
    animatePerson(this.person, t / 1000 * 2, 0.08);
    this.camera.position.set(0, 1.3, 4.4);
    this.camera.lookAt(0, 1.05, 0);
    this.renderer.render(this.scene, this.camera);
  }
}
