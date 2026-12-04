// The Campus Safety guard shack ("25") at the entrance drive off Placerita Canyon Rd: placed
// from the university's campus map marker and the aerial photo (the brown roof about 7 m west
// of the marker, on the south edge of the drive), and built from photos of it from the plaza
// at the foot of the Hotchkiss stairs (written observations, no imagery copied). Khaki
// vertical board siding on a stacked-stone base with a pale ledge, a dark brown shingle gable
// roof with its ridge along the drive, and the front gable toward the lot and the entrance:
// "25 / CAMPUS SAFETY" in black letters over a wide sliding window, a small navy sign beside
// it and a security camera under the peak. On the south side a window AC unit, a dark window,
// a sconce and a satellite dish; a raised red-and-white gate arm past its west end.
import * as THREE from 'three';
import { heightAtCampus } from './terrain.js';
import { mat, GEOM, makePerson } from './models.js';
import { stoneTexture, stoneBox } from './fireplace.js';
import { CAMPUS } from './data/campus.js';
import { toCampus, project } from './geo.js';

const MARKER = [34.382364, -118.519493];
const TAN = 0xb3a68c, BATTEN = 0xa69a80, TRIM = 0x3f3129, ROOF = 0x4a3d35, GLASS = 0x2a3138, FRAME = 0xd9d4c6, CAP = 0xcfc4ad;
const L = 5.2, Wd = 3.0; // along the drive, across it

export function planGuardShack(world) {
  const [mx, my] = toCampus(MARKER);
  // The drive it watches: the nearest service road
  let best = null;
  for (const r of CAMPUS.roads) {
    if (r.kind === 'trail' || r.kind === 'street') continue;
    const p = project(r.pts, mx, my);
    if (!best || p.d < best.p.d) best = { r, p };
  }
  if (!best) return;
  const { r, p } = best;
  // 7 m west along the drive, then out of the lane to its south side
  const sgn = p.tx < 0 ? 1 : -1; // walk toward the west
  let tx = p.tx * sgn, ty = p.ty * sgn;
  const ax = p.px + tx * 7, ay = p.py + ty * 7;
  let nx = -ty, ny = tx;
  if (ny > 0) { nx = -nx; ny = -ny; } // the south side
  const off = r.width / 2 + Wd / 2 + 0.4;
  const x = ax + nx * off, y = ay + ny * off;
  world.shack = { x, y, tx, ty, nx, ny };
  world.places.shack = [x + nx * -2.2, -(y + ny * -2.2)]; // the window, from the lane
  // The Campus Safety cart parked off the front corner toward the lane, nose to the drive
  const [cx, cy] = [x - tx * (L / 2 + 4.2) - nx * 0.4, y - ty * (L / 2 + 4.2) - ny * 0.4];
  world.places.safetyCart = [cx, -cy, Math.atan2(-nx, ny)];
}

export function buildGuardShack(world, boxes) {
  const s = world.shack;
  if (!s) return;
  const { x, y, tx, ty, nx, ny } = s;
  const scene = world.scene, shadows = !world.lowSpec;
  const A = Math.atan2(ty, tx); // local a runs along the drive (west), o away from it (south)
  const P = (a, o) => [x + tx * a + nx * o, y + ty * a + ny * o];
  const g = Math.min(heightAtCampus(x, y), heightAtCampus(...P(-L / 2, 0)), heightAtCampus(...P(L / 2, 0)));
  const STONE = 1.05, EAVE = 2.75, pitch = Math.atan(0.62), OV = 0.45;
  const hs = Wd / 2 + OV, ridge = EAVE + (Wd / 2) * Math.tan(pitch);
  const at = (a, o, yy, w, h, d, color, rz = 0, rx = 0) => { const [px, py] = P(a, o); boxes.add(color, px, yy, -py, w, h, d, A, rz, rx); };
  // A plane facing campus direction (fx, fy)
  const plane = (w, h, material, a, o, yy, fx, fy) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    const [px, py] = P(a, o);
    m.position.set(px, yy, -py); m.rotation.y = Math.atan2(fx, -fy);
    scene.add(m);
    return m;
  };
  const zs = Math.sign(ty * nx - tx * ny) || 1; // box local z along +o or -o
  const east = [-tx, -ty], south = [nx, ny], north = [-nx, -ny], west = [tx, ty];

  // Stacked-stone base with a pale ledge, then the khaki board siding up to the eaves
  {
    const m = stoneBox(L, STONE + 0.15, Wd, new THREE.MeshLambertMaterial({ map: stoneTexture() }));
    m.position.set(x, g - 0.15 + (STONE + 0.15) / 2, -y); m.rotation.y = A; m.castShadow = shadows;
    scene.add(m);
  }
  at(0, 0, g + STONE + 0.04, L + 0.16, 0.08, Wd + 0.16, CAP);
  at(0, 0, (g + STONE + g + EAVE) / 2 + 0.04, L - 0.08, EAVE - STONE - 0.08, Wd - 0.08, TAN);
  for (let a = -L / 2 + 0.15; a < L / 2; a += 0.3) for (const o of [-Wd / 2 + 0.02, Wd / 2 - 0.02]) at(a, o, g + (STONE + EAVE) / 2 + 0.04, 0.05, EAVE - STONE - 0.08, 0.04, BATTEN);
  for (let o = -Wd / 2 + 0.15; o < Wd / 2; o += 0.3) for (const a of [-L / 2 + 0.02, L / 2 - 0.02]) at(a, o, g + (STONE + EAVE) / 2 + 0.04, 0.04, EAVE - STONE - 0.08, 0.05, BATTEN);
  for (const a of [-L / 2 + 0.02, L / 2 - 0.02]) for (const o of [-Wd / 2 + 0.02, Wd / 2 - 0.02]) at(a, o, g + (STONE + EAVE) / 2 + 0.04, 0.1, EAVE - STONE - 0.08, 0.1, TRIM);
  // The gable ends: khaki triangles with battens, under dark rake boards
  {
    const tri = new THREE.BufferGeometry();
    const v = [];
    for (const a of [-L / 2 + 0.04, L / 2 - 0.04]) {
      const p0 = P(a, -Wd / 2 + 0.04), p1 = P(a, Wd / 2 - 0.04), pt = P(a, 0);
      v.push(p0[0], g + EAVE, -p0[1], p1[0], g + EAVE, -p1[1], pt[0], g + ridge, -pt[1]);
    }
    tri.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    tri.computeVertexNormals();
    scene.add(new THREE.Mesh(tri, new THREE.MeshLambertMaterial({ color: TAN, side: THREE.DoubleSide })));
    for (const a of [-L / 2 + 0.01, L / 2 - 0.01]) for (let o = -Wd / 2 + 0.3; o < Wd / 2 - 0.2; o += 0.3) {
      const hgt = (Wd / 2 - Math.abs(o)) * Math.tan(pitch);
      at(a, o, g + EAVE + hgt / 2, 0.04, hgt, 0.05, BATTEN);
    }
  }
  // The roof: two shingle slopes over the ridge, dark fascia and rake boards
  {
    const span = hs / Math.cos(pitch), rise = hs * Math.tan(pitch);
    for (const sd of [-1, 1]) {
      // each slope tilts down toward its own side (o = sd)
      at(0, (sd * hs) / 2, g + EAVE + (Wd / 2) * Math.tan(pitch) - rise / 2 + 0.1, L + 2 * OV, 0.12, span + 0.05, ROOF, 0, sd * zs * pitch);
      at(0, sd * (hs - 0.02), g + ridge - rise + 0.02, L + 2 * OV, 0.2, 0.06, TRIM); // fascia
      for (const a of [-L / 2 - OV + 0.03, L / 2 + OV - 0.03]) at(a, (sd * hs) / 2, g + ridge - rise / 2 + 0.06, 0.08, 0.22, span + 0.08, TRIM, 0, sd * zs * pitch);
    }
    at(0, 0, g + ridge + 0.13, L + 2 * OV, 0.08, 0.2, TRIM); // ridge cap
  }
  // Windows: a wide sliding one in the front gable wall, one toward the lane, one at the back
  // end and a dark one on the south side
  const win = (a, o, w, h, yc, face) => {
    const [fx, fy] = face;
    const along = Math.abs(fx * tx + fy * ty) < 0.5; // the wall runs along the drive
    const sx = along ? w : 0.06, sz = along ? 0.06 : w;
    at(a, o, yc, along ? w + 0.16 : 0.08, h + 0.16, along ? 0.08 : w + 0.16, FRAME);
    const [qa, qo] = along ? [a, o + Math.sign(o) * 0.02] : [a + Math.sign(a) * 0.02, o];
    at(qa, qo, yc, along ? w : 0.05, h, along ? 0.05 : w, GLASS);
    at(qa, qo, yc, along ? 0.05 : 0.07, h, along ? 0.07 : 0.05, FRAME); // the slider's meeting rail
  };
  win(-L / 2 - 0.02, 0.15, 1.75, 1.0, g + STONE + 0.68, east);
  win(0.2, -Wd / 2 - 0.02, 2.2, 1.1, g + STONE + 0.78, north);
  win(L / 2 + 0.02, -0.2, 1.1, 1.0, g + STONE + 0.78, west);
  win(-0.9, Wd / 2 + 0.02, 0.9, 1.0, g + STONE + 0.8, south);
  // The door at the back end, beside its window
  at(L / 2 + 0.03, 0.95, g + STONE / 2 + 0.95, 0.06, 2.0, 0.85, TRIM);
  at(L / 2 + 0.07, 0.62, g + STONE / 2 + 0.95, 0.06, 0.06, 0.06, 0xc9a227);
  // South side: the window AC unit, a sconce, the satellite dish
  at(-1.9, Wd / 2 + 0.2, g + STONE + 0.55, 0.62, 0.42, 0.4, 0xc9c9c4);
  at(-1.9, Wd / 2 + 0.41, g + STONE + 0.55, 0.56, 0.36, 0.02, 0x8e8e8a);
  at(0.1, Wd / 2 + 0.06, g + STONE + 1.25, 0.14, 0.24, 0.1, 0x1b1b1b);
  at(0.1, Wd / 2 + 0.12, g + STONE + 1.22, 0.09, 0.14, 0.02, 0xffe2a8);
  {
    const [px, py] = P(1.6, Wd / 2 + 0.35);
    const dish = new THREE.Mesh(GEOM.cyl, mat(0xb8bab8));
    dish.scale.set(0.62, 0.06, 0.62); dish.position.set(px, g + EAVE - 0.7, -py);
    // facing out from the wall, tipped up toward the sky
    dish.lookAt(px + nx * 3, g + EAVE + 0.85, -(py + ny * 3)); dish.rotateX(Math.PI / 2);
    scene.add(dish);
    at(1.6, Wd / 2 + 0.18, g + EAVE - 0.75, 0.05, 0.05, 0.36, 0x8e8e8a);
  }
  // Front gable: "25 / CAMPUS SAFETY" in black letters, a little navy sign, the camera
  {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#151515'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 92px "Helvetica Neue", Arial, sans-serif'; ctx.fillText('25', 256, 70);
    ctx.font = 'bold 64px "Helvetica Neue", Arial, sans-serif'; ctx.fillText('CAMPUS SAFETY', 256, 186, 500);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    plane(1.7, 0.85, new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.4 }), -L / 2 - 0.05, 0, g + EAVE + 0.02, ...east);
    const n2 = document.createElement('canvas'); n2.width = 128; n2.height = 192;
    const q = n2.getContext('2d');
    q.fillStyle = '#1f2c4f'; q.fillRect(0, 0, 128, 192);
    q.fillStyle = '#f2f0ea'; q.font = 'bold 18px Arial, sans-serif'; q.textAlign = 'center';
    q.fillText('VISITORS', 64, 90); q.fillText('CHECK IN', 64, 114); q.fillRect(30, 30, 68, 30);
    const nt = new THREE.CanvasTexture(n2); nt.colorSpace = THREE.SRGBColorSpace;
    plane(0.28, 0.42, new THREE.MeshLambertMaterial({ map: nt }), -L / 2 - 0.06, -1.15, g + STONE + 0.7, ...east);
    at(-L / 2 - 0.12, 0, g + ridge - 0.45, 0.16, 0.12, 0.12, 0xe8e8e4); // the camera
    at(-L / 2 - 0.24, 0, g + ridge - 0.47, 0.14, 0.08, 0.08, 0x222222);
  }
  // The officer on duty, inside at the lane window
  {
    const officer = makePerson({ skin: 0xe0ac84, hair: 0x3b2a1a, shirt: 0x1b1b1b, pants: 0x2b2f3a, longHair: false });
    const [px, py] = P(-0.3, -0.45);
    officer.position.set(px, g + 0.15, -py);
    officer.rotation.y = Math.atan2(-nx, ny);
    scene.add(officer);
  }
  // The gate arm past the west end, raised: a white operator box and a red-and-white pole
  {
    const [ga, go] = [L / 2 + 1.1, Wd / 2 + 0.2];
    at(ga, go, g + 0.55, 0.42, 1.1, 0.36, 0xe9e9e4);
    for (let k = 0; k < 8; k++) at(ga, go + 0.24, g + 1.0 + k * 0.42 + 0.21, 0.07, 0.42, 0.07, k % 2 ? 0xc4342b : 0xf4f4f0);
    world.colliders.addCircle(...(([px, py]) => [px, -py])(P(ga, go)), 0.35, 'gate', g + 4.4);
  }
  // Yellow stripes on the pavement between the shack and the lane, and the curb painted yellow
  for (let k = -4; k <= 4; k++) {
    const [px, py] = P(k * 0.6, -Wd / 2 - 0.95);
    boxes.add(0xe8c22a, px, heightAtCampus(px, py) + 0.03, -py, 0.22, 0.03, 1.2, A + Math.PI / 4);
  }
  at(0, -Wd / 2 - 0.4, g + 0.06, L + 0.6, 0.12, 0.12, 0xe8c22a);
  world.colliders.addPoly([P(-L / 2 - 0.15, -Wd / 2 - 0.15), P(L / 2 + 0.15, -Wd / 2 - 0.15), P(L / 2 + 0.15, Wd / 2 + 0.15), P(-L / 2 - 0.15, Wd / 2 + 0.15)].map(([a, b]) => [a, -b]), 'shack', g + ridge + 0.3);
}
