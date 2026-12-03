// Trophy Coffee, on the south end of the MacArthur Center, from the photos on the
// university's campus map and of the patio: a deep navy stucco front across the wing with
// TROPHY in big white letters under a little gold star and COFFEE below, a glass door between
// two black-gridded glass garage doors looking into the white cafe (teal cabinets, white brick,
// the flag over the bar), and stacked-stone piers with pale caps out on the patio carrying a
// timber pergola, with lantern sconces and speakers. The patio, the MacArthur Center's entry
// portico and the planting along the road are in macarthur.js. Walk in through the doors:
// the inside is in interiors.js.
import * as THREE from 'three';
import { heightAtCampus } from './terrain.js';
import { mat, GEOM } from './models.js';
import { toCampus } from './geo.js';
import { distToPolyline, pointInPoly } from './physics.js';
import { stoneTexture, stoneBox } from './fireplace.js';

const BLACK = 0x1b1b1b, TIMBER = 0x4f3c2e;

function canvasTex(c, repeat) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

// One meter of deep navy stucco
function sidingTexture(w, h) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#22304e'; ctx.fillRect(0, 0, 128, 128);
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1400; i++) { ctx.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.05)'; ctx.fillRect(rnd() * 128, rnd() * 128, 2, 2); }
  return canvasTex(c, [w, h]);
}

// The lit cafe seen through the windows: spans 8.8 m x 3.0 m of storefront
function interiorTexture() {
  const W = 1024, H = 350, m = W / 8.8;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  const Y = (h) => H - h * m; // meters above the ground -> canvas y
  // Back wall: white, with white-painted brick behind the bar and its black barn sconces
  ctx.fillStyle = '#f2f1ed'; ctx.fillRect(0, 0, W, H);
  for (let y = 0; y < Y(1.0); y += 12) for (let x = (y / 12) % 2 ? 0 : 24; x < 690; x += 48) {
    ctx.fillStyle = `rgba(150,145,135,${0.10 + ((x * 7 + y) % 5) * 0.02})`; ctx.fillRect(330 + (x % 360), y, 46, 1.5);
  }
  for (let y = 0; y < Y(1.0); y += 12) { ctx.fillStyle = 'rgba(150,145,135,0.18)'; ctx.fillRect(330, y, 360, 1.5); }
  for (const x of [390, 450, 510]) { ctx.fillStyle = '#151515'; ctx.fillRect(x - 3, 70, 6, 14); ctx.beginPath(); ctx.moveTo(x - 14, 98); ctx.lineTo(x, 80); ctx.lineTo(x + 14, 98); ctx.fill(); ctx.fillStyle = 'rgba(255,225,160,0.9)'; ctx.fillRect(x - 5, 98, 10, 5); }
  // The flag over the bar, and black metal shelving with plants and bags of beans at the sides
  for (let i = 0; i < 7; i++) { ctx.fillStyle = i % 2 ? '#f4f1ea' : '#b22234'; ctx.fillRect(600, 30 + i * 9, 60, 9); }
  ctx.fillStyle = '#3c3b6e'; ctx.fillRect(600, 30, 26, 32);
  for (const sx of [40, 800]) {
    ctx.fillStyle = '#151515'; ctx.fillRect(sx, 20, 4, Y(0.25) - 20); ctx.fillRect(sx + 156, 20, 4, Y(0.25) - 20);
    for (let k = 0; k < 3; k++) {
      const y = 70 + k * 55;
      ctx.fillStyle = '#151515'; ctx.fillRect(sx, y, 160, 4);
      for (let b = 0; b < 5; b++) {
        ctx.fillStyle = ['#2b2b2b', '#c9a227', '#f1ece0', '#1f2c48', '#f1ece0'][(b + k) % 5];
        ctx.fillRect(sx + 10 + b * 28, y - 28, 18, 28);
      }
    }
    ctx.fillStyle = '#4f7a3a'; ctx.beginPath(); ctx.arc(sx + 80, 30, 26, 0, Math.PI * 2); ctx.fill();
  }
  // Pendant lights: black cords and dome shades with glowing bulbs
  for (let k = 0; k < 6; k++) {
    const x = 150 + k * 145;
    ctx.fillStyle = '#111'; ctx.fillRect(x - 1, 0, 2, 28);
    const g = ctx.createRadialGradient(x, 40, 0, x, 40, 60);
    g.addColorStop(0, 'rgba(255,220,150,0.9)'); g.addColorStop(1, 'rgba(255,200,120,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 60, 0, 120, 110);
    ctx.fillStyle = '#151515'; ctx.beginPath(); ctx.moveTo(x - 18, 40); ctx.quadraticCurveTo(x, 18, x + 18, 40); ctx.fill();
    ctx.fillStyle = '#fff1c4'; ctx.beginPath(); ctx.arc(x, 42, 5, 0, Math.PI * 2); ctx.fill();
  }
  // Barista behind the counter, a customer in front of it
  const person = (x, top, shirt, apron) => {
    ctx.fillStyle = '#c99a7a'; ctx.beginPath(); ctx.arc(x, top + 14, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2a1e'; ctx.beginPath(); ctx.arc(x, top + 9, 13, Math.PI, 0); ctx.fill();
    ctx.fillStyle = shirt; ctx.fillRect(x - 20, top + 28, 40, 90);
    if (apron) { ctx.fillStyle = apron; ctx.fillRect(x - 15, top + 45, 30, 73); }
  };
  person(520, Y(1.95), '#1f2c48', '#222');
  // Counter: white top on deep-teal cabinets, with the espresso machine and pastry case
  ctx.fillStyle = '#2e5a60'; ctx.fillRect(170, Y(1.05), 680, Y(0.25) - Y(1.05));
  for (let x = 170; x < 850; x += 68) { ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(x, Y(1.05), 3, Y(0.25) - Y(1.05)); ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.strokeRect(x + 10, Y(0.95), 48, Y(0.35) - Y(0.95)); }
  ctx.fillStyle = '#f6f4ee'; ctx.fillRect(160, Y(1.12), 700, 9);
  ctx.fillStyle = '#c8ccd0'; ctx.fillRect(250, Y(1.6), 120, Y(1.12) - Y(1.6)); // espresso machine
  ctx.fillStyle = '#2b2b2b'; ctx.fillRect(250, Y(1.6), 120, 10); ctx.fillRect(262, Y(1.3), 96, 8);
  ctx.fillStyle = '#e2e6ea'; for (const x of [275, 305, 335]) ctx.fillRect(x, Y(1.3) + 8, 8, 14);
  ctx.fillStyle = '#2b2b2b'; ctx.fillRect(400, Y(1.55), 26, Y(1.12) - Y(1.55)); // grinder
  ctx.fillStyle = 'rgba(210,235,245,0.55)'; ctx.fillRect(610, Y(1.5), 150, Y(1.12) - Y(1.5)); // pastry case
  for (let k = 0; k < 6; k++) { ctx.fillStyle = ['#d49a4a', '#b5652f', '#e8c27a'][k % 3]; ctx.beginPath(); ctx.ellipse(630 + k * 22, Y(1.25), 9, 6, 0, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#2b2b2b'; ctx.fillRect(790, Y(1.38), 34, Y(1.12) - Y(1.38)); // register
  person(880, Y(1.8), '#2f5d8a');
  // Polished concrete floor
  ctx.fillStyle = '#bdbcb6'; ctx.fillRect(0, Y(0.25), W, H);
  // Glass: a cool sky reflection at the top and a couple of diagonal glints
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, 'rgba(170,200,225,0.35)'); sky.addColorStop(0.5, 'rgba(170,200,225,0.08)'); sky.addColorStop(1, 'rgba(170,200,225,0.0)');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  for (const x of [120, 470, 760]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 70, 0); ctx.lineTo(x - 60, H); ctx.lineTo(x - 130, H); ctx.fill(); }
  // Knee wall under the side windows (the door goes to the ground)
  ctx.fillStyle = '#26292b'; ctx.fillRect(0, Y(0.45), 395, H); ctx.fillRect(629, Y(0.45), W, H);
  // Hours and logo decals on the door glass
  ctx.fillStyle = 'rgba(245,240,230,0.9)'; ctx.font = 'bold 15px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('TROPHY COFFEE', 512, Y(1.55));
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('MON–SAT 7AM–10PM · SUN 3–10PM', 512, Y(1.4));
  return canvasTex(c);
}

function signTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 220;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 220);
  // Painted white letters: a little star, TROPHY in tall heavy capitals, COFFEE spaced out below
  ctx.fillStyle = '#c9a227'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px serif'; ctx.fillText('★', 512, 20);
  ctx.fillStyle = '#f4f2ec';
  ctx.font = 'bold 120px "Arial Black", Impact, "Helvetica Neue", sans-serif';
  ctx.fillText('TROPHY', 512, 100, 600);
  ctx.font = 'bold 40px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('C  O  F  F  E  E', 512, 185);
  return canvasTex(c);
}

export function buildTrophyCoffee(world, boxes) {
  const t = world.trophy;
  if (!t) return;
  const { P, tx, ty, nx, ny } = t;
  const scene = world.scene, colliders = world.colliders, shadows = !world.lowSpec;
  const wallA = Math.atan2(ty, tx), face = Math.atan2(nx, -ny);
  const g = heightAtCampus(...P(0, 1));
  // Local z of a box turned to wallA points out of the wall (+1) or into it (-1)
  const zOut = Math.sign(Math.sin(wallA) * nx - Math.cos(wallA) * ny) || 1;
  // Tilt (about the wall axis) that makes a box's local z run outward and drop by `drop`
  const tilt = (out, drop) => Math.atan2(drop, out * zOut);
  const B = (color, a, o, y, sa, sy, so, rz = 0, rx = 0) => { const [x, yy] = P(a, o); boxes.add(color, x, y, -yy, sa, sy, so, wallA, rz, rx); };
  const plane = (w, h, material, a, o, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    const [x, yy] = P(a, o);
    m.position.set(x, g + y, -yy); m.rotation.y = face;
    scene.add(m);
    return m;
  };

  // ---- the shop front: deep navy across the whole wing, up to the pergola and a bit over ----
  const { a0, a1 } = t.wing; // the wing's front wall, along the wall
  const SW = a1 - a0 - 0.1, SH = 5.2, SA = (a0 + a1) / 2;
  plane(SW, SH, new THREE.MeshLambertMaterial({ map: sidingTexture(SW, SH) }), SA, 0.05, SH / 2 - 0.05).receiveShadow = true;
  B(BLACK, SA, 0.14, g + SH - 0.05, SW + 0.2, 0.2, 0.24);
  B(0x2a2c2e, SA, 0.12, g + 0.12, SW, 0.24, 0.2);
  // Glass across the middle, glowing a little so the cafe looks lit from inside: a glass door
  // between two big glass garage doors, black steel frames gridded into panels
  const itex = interiorTexture();
  const glass = new THREE.MeshLambertMaterial({ map: itex, emissive: 0xffffff, emissiveMap: itex, emissiveIntensity: 0.35 });
  plane(8.8, 3.0, glass, 0, 0.08, 1.5);
  for (const a of [-4.4, -1.0, 1.0, 4.4]) B(BLACK, a, 0.12, g + 1.5, 0.14, 3.0, 0.12);
  B(BLACK, 0, 0.12, g + 3.0, 8.95, 0.12, 0.12);
  for (const [b0, b1] of [[-4.4, -1.0], [1.0, 4.4]]) {
    // garage door: a grid of panes, four across and five high, with a heavier bottom rail
    for (let k = 1; k < 4; k++) B(BLACK, b0 + ((b1 - b0) * k) / 4, 0.13, g + 1.45, 0.05, 2.9, 0.07);
    for (let k = 1; k < 5; k++) B(BLACK, (b0 + b1) / 2, 0.13, g + (2.9 * k) / 5, b1 - b0, 0.05, 0.07);
    B(BLACK, (b0 + b1) / 2, 0.13, g + 0.12, b1 - b0, 0.22, 0.08);
  }
  // Glass double door: frames and long brass pulls
  for (const a of [-0.92, 0, 0.92]) B(BLACK, a, 0.13, g + 1.22, 0.08, 2.45, 0.08);
  B(BLACK, 0, 0.13, g + 0.08, 1.9, 0.16, 0.1);
  B(BLACK, 0, 0.13, g + 2.47, 1.9, 0.08, 0.1);
  for (const a of [-0.18, 0.18]) B(0xc9a227, a, 0.22, g + 1.15, 0.04, 0.9, 0.04);
  // A plain dark glass door into the MacArthur Center near the wing's west end
  {
    const ad = a0 + 1.9;
    B(0x2a3440, ad, 0.08, g + 1.3, 1.8, 2.6, 0.04);
    for (const a of [ad - 0.92, ad, ad + 0.92]) B(BLACK, a, 0.12, g + 1.3, 0.08, 2.6, 0.08);
    B(BLACK, ad, 0.12, g + 2.6, 1.9, 0.1, 0.1);
    B(0xe8e2c8, ad + 0.45, 0.13, g + 1.55, 0.18, 0.12, 0.02); // the hours notice
  }
  // The sign: white painted letters on the navy wall above the pergola, lit by three
  // gooseneck barn lamps
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.95), new THREE.MeshLambertMaterial({ map: signTexture(), transparent: true }));
  { const [x, y] = P(0, 0.1); sign.position.set(x, g + 4.4, -y); sign.rotation.y = face; scene.add(sign); }
  const bulb = new THREE.MeshBasicMaterial({ color: 0xffe2a8 });
  for (const a of [-1.9, 0, 1.9]) {
    B(BLACK, a, 0.1, g + 5.0, 0.14, 0.2, 0.06); // wall plate
    B(BLACK, a, 0.35, g + 5.1, 0.04, 0.04, 0.55, 0, tilt(0.5, -0.15));
    const [sx, sy] = P(a, 0.66);
    const shade = new THREE.Mesh(GEOM.cone8, mat(BLACK)); shade.scale.set(0.42, 0.22, 0.42); shade.position.set(sx, g + 5.11, -sy); scene.add(shade);
    const b = new THREE.Mesh(GEOM.sphere, bulb); b.scale.set(0.12, 0.06, 0.12); b.position.set(sx, g + 4.99, -sy); scene.add(b);
  }

  // ---- the pergola: stacked-stone piers with pale caps out on the patio, a short timber
  // post on each, doubled beams, and rafters from a ledger on the wall out past the beams ----
  const stoneMat = new THREE.MeshLambertMaterial({ map: stoneTexture() });
  const oP = 3.2, piers = [a0 + 1.6, -2.2, 2.2, a1 - 0.7];
  const yTop = g + 2.75;
  for (const a of piers) {
    const [x, y] = P(a, oP), gp = heightAtCampus(x, y);
    const m = stoneBox(0.95, yTop - gp + 0.1, 0.95, stoneMat);
    m.position.set(x, (gp - 0.1 + yTop) / 2, -y); m.rotation.y = wallA; m.castShadow = shadows; scene.add(m);
    B(0xd8ccb2, a, oP, yTop + 0.07, 1.12, 0.14, 1.12);
    B(TIMBER, a, oP, yTop + 0.34, 0.34, 0.42, 0.34);
    // a black lantern sconce on the patio face
    B(BLACK, a, oP + 0.53, g + 2.15, 0.24, 0.36, 0.12);
    B(0xffe2a8, a, oP + 0.6, g + 2.12, 0.16, 0.22, 0.02);
    colliders.addCircle(x, -y, 0.6, 'pier', yTop + 0.2);
  }
  const pa0 = piers[0] - 0.9, pa1 = piers[3] + 0.9;
  for (const d of [-0.17, 0.17]) B(TIMBER, (pa0 + pa1) / 2, oP + d, g + 3.7, pa1 - pa0, 0.36, 0.12); // doubled beams
  B(TIMBER, (pa0 + pa1) / 2, 0.14, g + 3.95, pa1 - pa0, 0.3, 0.16); // ledger on the wall
  for (let a = pa0 + 0.2; a <= pa1 - 0.1; a += 0.62) {
    B(TIMBER, a, (oP + 0.9) / 2 + 0.1, g + 4.0, 0.12, 0.26, oP + 0.9); // rafter, out past the beams
    B(TIMBER, a, oP + 1.08, g + 3.94, 0.12, 0.14, 0.3, 0, tilt(0.3, 0.12)); // its angled tail
  }
  // black speakers hung under the beams
  for (const a of [piers[0] + 2.2, piers[2] + 2.0]) {
    B(0x1c1c1e, a, oP - 0.05, g + 3.25, 0.42, 0.5, 0.36, 0, 0.25);
    B(BLACK, a, oP, g + 3.52, 0.06, 0.15, 0.06);
  }
}

// Trophy North, the walk-up window on North Campus (the campus map's marker and photo): it
// is set into the Stead Center's short south wall under the big oak, facing the plaza. A navy
// stucco face with two service windows (ORDER HERE, PICK UP HERE) over a white counter ledge
// on black brackets, a menu board, a little lantern, a timber shed canopy on braced posts, a
// black railing at the side, and a stone pillar with a lantern like North Oaks Plaza's
const TROPHY_NORTH = [34.38506, -118.516546];
export function buildTrophyNorth(world, boxes) {
  const b = world.buildings.find((q) => q.id === 'humanities');
  if (!b) return;
  const [mx, my] = toCampus(TROPHY_NORTH);
  // the wall the marker sits on
  let e = null, bd = Infinity;
  for (let i = 0; i < b.poly.length; i++) {
    const [ax, ay] = b.poly[i], [bx, by] = b.poly[(i + 1) % b.poly.length];
    const len = Math.hypot(bx - ax, by - ay);
    if (len < 3.5) continue;
    const d = distToPolyline(mx, my, [[ax, ay], [bx, by]]);
    if (d < bd) { bd = d; e = { ax, ay, bx, by, len }; }
  }
  if (!e || bd > 6) return;
  let tx = (e.bx - e.ax) / e.len, ty = (e.by - e.ay) / e.len, nx = ty, ny = -tx;
  const cx0 = (e.ax + e.bx) / 2, cy0 = (e.ay + e.by) / 2;
  if (pointInPoly(cx0 + nx * 0.5, cy0 + ny * 0.5, b.poly)) { nx = -nx; ny = -ny; }
  if (tx * ny - ty * nx < 0) { tx = -tx; ty = -ty; } // a runs left to right, seen from outside
  const P = (a, o) => [cx0 + tx * a + nx * o, cy0 + ty * a + ny * o];
  const A = Math.atan2(ty, tx), face = Math.atan2(nx, -ny);
  const scene = world.scene, shadows = !world.lowSpec;
  const g = heightAtCampus(...P(0, 1));
  const W = Math.min(4.6, e.len - 0.3);
  const plane = (w, h, material, a, o, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    const [x, yy] = P(a, o); m.position.set(x, g + y, -yy); m.rotation.y = face; scene.add(m); return m;
  };
  // navy stucco face
  plane(W, 3.1, new THREE.MeshLambertMaterial({ map: sidingTexture(W, 3.1) }), 0, 0.06, 1.55);
  // service windows (green-gray glass, black frames), signs over them, the ledge below
  const glass = new THREE.MeshLambertMaterial({ color: 0x5f7a74, emissive: 0x1a2a26 });
  const sign = (text) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#f4f2ec'; ctx.fillRect(0, 0, 256, 64);
    ctx.fillStyle = '#1b1b1b'; ctx.font = 'bold 30px "Helvetica Neue", Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 34, 240);
    return new THREE.MeshLambertMaterial({ map: canvasTex(c) });
  };
  for (const [a, text] of [[-0.2, 'ORDER HERE!'], [1.2, 'PICK UP HERE!']]) {
    plane(0.95, 0.95, glass, a, 0.09, 1.65);
    const [fx, fy] = P(a, 0.1);
    for (const dy of [1.15, 2.15]) boxes.add(BLACK, fx, g + dy, -fy, 1.05, 0.07, 0.06, A);
    for (const da of [-0.5, 0.5]) { const [sx, sy] = P(a + da, 0.1); boxes.add(BLACK, sx, g + 1.65, -sy, 0.07, 1.05, 0.06, A); }
    plane(0.75, 0.18, sign(text), a, 0.1, 2.38);
  }
  { const [lx, ly] = P(0.5, 0.25); boxes.add(0xf2f0ea, lx, g + 1.1, -ly, W - 0.4, 0.06, 0.45, A); }
  for (const a of [-1.4, 0.5, 1.9]) { const [kx, ky] = P(a, 0.2); boxes.add(BLACK, kx, g + 0.98, -ky, 0.04, 0.2, 0.3, A); }
  // the menu board at the left: rows of drinks on a pale board in a wood frame
  {
    const c = document.createElement('canvas'); c.width = 160; c.height = 200;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#7a5a3a'; ctx.fillRect(0, 0, 160, 200);
    ctx.fillStyle = '#efece4'; ctx.fillRect(8, 8, 144, 184);
    ctx.fillStyle = '#2a2a2a';
    for (let k = 0; k < 14; k++) ctx.fillRect(16, 18 + k * 12.5, 70 + ((k * 37) % 40), 4);
    for (let k = 0; k < 14; k++) ctx.fillRect(128, 18 + k * 12.5, 16, 4);
    plane(0.85, 1.05, new THREE.MeshLambertMaterial({ map: canvasTex(c) }), -1.65, 0.1, 1.75);
  }
  // a little lantern over the windows
  { const [lx, ly] = P(0.5, 0.18); boxes.add(0x6b4f33, lx, g + 2.72, -ly, 0.16, 0.24, 0.16, A); const bulb = new THREE.Mesh(GEOM.sphere, new THREE.MeshBasicMaterial({ color: 0xffe2a8 })); bulb.scale.setScalar(0.1); bulb.position.set(lx, g + 2.66, -ly); scene.add(bulb); }
  // the timber shed canopy: two posts with knee braces, a beam, rafters and a sloped roof
  const T = 0x7a5a3e, OUT = 2.3, top = 3.1;
  for (const a of [-W / 2 + 0.25, W / 2 - 0.25]) {
    const [px, py] = P(a, OUT); const gp = heightAtCampus(px, py);
    boxes.add(T, px, (gp + g + top) / 2, -py, 0.18, g + top - gp, 0.18, A);
    world.colliders.addCircle(px, -py, 0.18, 'post', g + top);
    const [bx, by] = P(a, OUT - 0.4); boxes.add(T, bx, g + top - 0.45, -by, 0.1, 0.1, 0.9, A, 0, Math.PI / 4);
  }
  { const [bx, by] = P(0, OUT); boxes.add(T, bx, g + top + 0.05, -by, W + 0.4, 0.22, 0.16, A); }
  for (let a = -W / 2; a <= W / 2 + 0.01; a += W / 4) { const [rx, ry] = P(a, OUT / 2); boxes.add(T, rx, g + top + 0.3, -ry, 0.1, 0.16, OUT + 0.6, A, 0, -0.12); }
  {
    const [rx, ry] = P(0, OUT / 2 + 0.05);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(W + 0.6, 0.06, OUT + 0.7), mat(0x5a4636));
    roof.position.set(rx, g + top + 0.42, -ry); roof.rotation.order = 'YXZ'; roof.rotation.y = A; roof.rotation.x = 0.12 * Math.sign(Math.cos(A) * ny - Math.sin(A) * nx || 1);
    roof.castShadow = shadows; scene.add(roof);
  }
  // black railing at the right side, and the stone pillar with its lantern beyond it
  for (let o = 0.4; o <= 2.2; o += 0.12) { const [rx, ry] = P(W / 2 + 0.3, o); boxes.add(0x1b1b1b, rx, g + 0.5, -ry, 0.025, 1.0, 0.025, A); }
  for (const h of [0.08, 1.0]) { const [rx, ry] = P(W / 2 + 0.3, 1.3); boxes.add(0x1b1b1b, rx, g + h, -ry, 0.04, 0.05, 1.9, A); }
  {
    const [sx, sy] = P(W / 2 + 0.9, OUT + 0.4), gs = heightAtCampus(sx, sy);
    const STONES = [0x8a7f72, 0x6f6457, 0x9a8a72, 0x5e544a];
    for (let k = 0; k < 3; k++) boxes.add(STONES[k], sx, gs + 0.2 + k * 0.4, -sy, 0.6, 0.4, 0.6, A);
    boxes.add(0xcfc7b6, sx, gs + 1.25, -sy, 0.7, 0.1, 0.7, A);
    boxes.add(0x6b4f33, sx, gs + 1.5, -sy, 0.34, 0.4, 0.34, A);
    boxes.add(0xffe2a8, sx, gs + 1.5, -sy, 0.26, 0.3, 0.26, A);
    const capm = new THREE.Mesh(GEOM.cone4, mat(0x6b4f33)); capm.scale.set(0.6, 0.25, 0.6); capm.position.set(sx, gs + 1.82, -sy); capm.rotation.y = A + Math.PI / 4; scene.add(capm);
    world.colliders.addCircle(sx, -sy, 0.4, 'pillar', gs + 1.9);
  }
  world.places.trophyNorth = [P(-0.2, 1.3)[0], -P(-0.2, 1.3)[1]];
}
