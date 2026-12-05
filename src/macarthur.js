// The MacArthur Center's front on Placerita Canyon Rd, from photos of it (written
// observations, no imagery copied). Trophy Coffee's own front and pergola are in trophy.js;
// this is everything around it, in the same frame (a along the wall, east; o out toward the
// road):
// - the entry portico: a big front-gable roof reaching out from the glass entrance, brown
//   fascia and exposed rafters over a pale ceiling, carried on two tall stacked-stone piers
//   with timber posts, a beam and an open truss with braces; under it a two-story wall of
//   dark-framed glass and the double doors
// - the patio: round marble bistro tables with blue-and-white woven bistro chairs, navy
//   market umbrellas (mostly furled), gray picnic tables and big tan domed trash cans
// - out front by the road, laid out as in a photo from across the road: the big blue TMU
//   letters ("FOR CHRIST & SCRIPTURE" on the base) on a low curved stone wall on the lawn at
//   the corner of the drive, a lantern pillar with a crest plaque, beds of ornamental grasses,
//   dark red flax and golden shrubs with a stone-legged bench, a low stone planter and a big
//   raised one with a tree in front of the portico, a yellow hydrant at the curb, and more
//   beds, low walls and a planter in front of Trophy Coffee
// - across the road, between the curb and the fence: a stone pillar with the 1927 crest
//   facing west and a lower wall running east from it, among purple lantana
import * as THREE from 'three';
import { heightAtCampus } from './terrain.js';
import { mat, GEOM } from './models.js';
import { stoneTexture, stoneBox } from './fireplace.js';
import { grassGeometry } from './grill.js';

const TIMBER = 0x5a4232, FASCIA = 0x4a3628, ROOF = 0x5b4a3e, CEILING = 0xd9ccb2, CAP = 0xd8ccb2;
const BLACK = 0x1b1b1b, NAVY = 0x1f2c48, RATTAN = 0x2d4f8a, MARBLE = 0xeeeeea, BAMBOO = 0xc9a86e;
const CAN = 0x9a7d62, MULCH = 0x6b5440, CONCRETE = 0xcfc8ba;

function canvasTex(c) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// The TMU letters: heavy royal-blue capitals with a thin lighter edge, on transparent
function lettersTexture(color, edge) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 384;
  const ctx = c.getContext('2d');
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 360px "Arial Black", "Helvetica Neue", Arial, sans-serif';
  if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = 10; ctx.strokeText('TMU', 512, 360, 1000); }
  ctx.fillStyle = color; ctx.fillText('TMU', 512, 360, 1000);
  return canvasTex(c);
}

function mottoTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1d3a7a'; ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = '#f4f2ec'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 62px "Helvetica Neue", Arial, sans-serif';
  ctx.fillText('FOR CHRIST & SCRIPTURE', 512, 66, 960);
  return canvasTex(c);
}

// The crest plaque: a dark shield with a gold border, a gold emblem and 1927
function crestTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 320;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#2a2622'; ctx.fillRect(0, 0, 256, 320);
  const shield = (inset) => {
    ctx.beginPath();
    ctx.moveTo(28 + inset, 26 + inset); ctx.lineTo(228 - inset, 26 + inset); ctx.lineTo(228 - inset, 180);
    ctx.quadraticCurveTo(226 - inset, 262 - inset, 128, 300 - inset);
    ctx.quadraticCurveTo(30 + inset, 262 - inset, 28 + inset, 180); ctx.closePath();
  };
  ctx.fillStyle = '#c9a227'; shield(0); ctx.fill();
  ctx.fillStyle = '#1e1a17'; shield(9); ctx.fill();
  // the emblem: a row of pillars under an arched lintel (an open book's pages)
  ctx.fillStyle = '#d6b44a';
  ctx.beginPath(); ctx.moveTo(62, 92); ctx.quadraticCurveTo(128, 60, 194, 92); ctx.lineTo(194, 104); ctx.quadraticCurveTo(128, 74, 62, 104); ctx.fill();
  for (let k = 0; k < 9; k++) { const x = 70 + k * 15.5; ctx.fillRect(x, 102, 8, 78 - Math.abs(k - 4) * 2); }
  ctx.font = 'bold 34px Georgia, serif'; ctx.textAlign = 'center';
  ctx.fillText('1927', 128, 240);
  return canvasTex(c);
}

// Glass storefront: dark glass with a sky reflection and the warm lobby behind
function lobbyGlassTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 384;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 384);
  g.addColorStop(0, '#6f8796'); g.addColorStop(0.45, '#33424d'); g.addColorStop(1, '#2a2f33');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 384);
  // lit lobby, low down: warm ceiling lights and a dark floor
  for (let k = 0; k < 5; k++) { const x = 50 + k * 100; const r = ctx.createRadialGradient(x, 250, 0, x, 250, 60); r.addColorStop(0, 'rgba(255,214,150,0.55)'); r.addColorStop(1, 'rgba(255,214,150,0)'); ctx.fillStyle = r; ctx.fillRect(x - 60, 190, 120, 120); }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (const x of [80, 300, 430]) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 50, 0); ctx.lineTo(x - 70, 384); ctx.lineTo(x - 120, 384); ctx.fill(); }
  return canvasTex(c);
}

export function buildMacArthurFront(world, boxes) {
  const t = world.trophy;
  if (!t) return;
  const { P, tx, ty, nx, ny, wing, recess, pOut, west } = t;
  const scene = world.scene, colliders = world.colliders, shadows = !world.lowSpec;
  const wallA = Math.atan2(ty, tx), face = Math.atan2(nx, -ny);
  const gAt = (a, o) => heightAtCampus(...P(a, o));
  const g = gAt(0, 1);
  // A box in the frame (center a, o; absolute height y; sizes along a / up / along o), tilted
  // rz about o (lifts its +a end); and a member between two points in the a-y plane at o
  const B = (color, a, o, y, sa, sy, so, rz = 0) => { const [x, yy] = P(a, o); boxes.add(color, x, y, -yy, sa, sy, so, wallA, rz); };
  const member = (color, o, a0, y0, a1, y1, th, d = th) => B(color, (a0 + a1) / 2, o, (y0 + y1) / 2, Math.hypot(a1 - a0, y1 - y0), th, d, Math.atan2(y1 - y0, a1 - a0));
  const stoneMat = new THREE.MeshLambertMaterial({ map: stoneTexture() });
  const stone = (a, o, w, d, y0, y1) => {
    const m = stoneBox(w, y1 - y0, d, stoneMat);
    const [x, y] = P(a, o);
    m.position.set(x, (y0 + y1) / 2, -y); m.rotation.y = wallA; m.castShadow = shadows; m.receiveShadow = true;
    scene.add(m);
  };
  const plane = (w, h, material, a, o, y) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    const [x, yy] = P(a, o);
    m.position.set(x, y, -yy); m.rotation.y = face;
    scene.add(m);
    return m;
  };
  const circle = (a, o, r, kind, h) => { const [x, y] = P(a, o); colliders.addCircle(x, -y, r, kind, h); };
  const rect = (a0, a1, o0, o1, kind, h) => colliders.addPoly([P(a0, o0), P(a1, o0), P(a1, o1), P(a0, o1)].map(([x, y]) => [x, -y]), kind, h);

  // ---- the entry portico over the glass entrance ----
  if (recess) {
    const ac = (recess.a0 + Math.min(recess.a1, wing.a0)) / 2;
    const half = Math.min(5.2, (Math.min(recess.a1, wing.a0) - recess.a0) / 2 + 0.1); // roof half-width
    const oW = recess.o, oF = 2.0; // from the wall out past the piers
    const pierO = 0.9, pierA = half - 1.25;
    const yE = g + 5.0; // eave beam top
    const pitch = Math.atan(0.55), yR = yE + half * Math.tan(pitch) + 0.3;
    const roofY = (a) => yR - Math.abs(a - ac) * Math.tan(pitch);
    // glass: two stories of dark-framed panes on the recessed wall, double doors in the middle
    {
      const ga0 = recess.a0 + 1.0, ga1 = Math.min(recess.a1, wing.a0) - 0.9, gw = ga1 - ga0, gh = 6.2;
      const gl = new THREE.MeshLambertMaterial({ map: lobbyGlassTexture(), emissive: 0x161a1e });
      plane(gw, gh, gl, (ga0 + ga1) / 2, oW + 0.22, g + gh / 2);
      const n = Math.round(gw / 1.05);
      for (let k = 0; k <= n; k++) B(BLACK, ga0 + (gw * k) / n, oW + 0.28, g + gh / 2, 0.1, gh, 0.1);
      for (const h of [0.06, 2.55, 3.05, 4.6, gh]) B(BLACK, (ga0 + ga1) / 2, oW + 0.28, g + h, gw + 0.1, 0.1, 0.1);
      for (const a of [ac - 0.9, ac + 0.9]) B(0xc0c4c8, a + (a < ac ? 0.35 : -0.35), oW + 0.36, g + 1.15, 0.04, 0.8, 0.04); // door pulls
    }
    // the two tall stone piers, each with a timber post up to the beam
    const yPier = yE - 1.25;
    for (const s of [-1, 1]) {
      const a = ac + s * pierA, gp = gAt(a, pierO);
      stone(a, pierO, 1.15, 1.15, gp - 0.1, gp + 0.8);
      stone(a, pierO, 1.02, 1.02, gp + 0.8, yPier);
      B(CAP, a, pierO, yPier + 0.07, 1.2, 0.14, 1.2);
      B(TIMBER, a, pierO, (yPier + yE - 0.5) / 2, 0.45, yE - 0.5 - yPier, 0.45);
      B(BLACK, a, pierO + 0.6 * 1, g + 3.0, 0.24, 0.36, 0.12); // lantern sconce, toward the road
      B(0xffe2a8, a, pierO + 0.67, g + 2.97, 0.16, 0.22, 0.02);
      circle(a, pierO, 0.68, 'pier', yE);
      // side beam from the post back to the wall, and a brace under it
      B(TIMBER, a, (pierO + oW) / 2, yE - 0.3, 0.36, 0.5, pierO - oW + 0.4);
    }
    // the front beam across the posts, an open truss over it and big diagonal braces
    B(TIMBER, ac, pierO, yE - 0.3, pierA * 2 + 1.0, 0.55, 0.4);
    B(TIMBER, ac, pierO, (yE + yR) / 2 - 0.1, 0.34, yR - yE - 0.2, 0.3); // king post
    for (const s of [-1, 1]) {
      member(TIMBER, pierO, ac + s * 0.18, yE + 0.1, ac + s * half * 0.55, roofY(ac + s * half * 0.55) - 0.3, 0.24, 0.26);
      member(TIMBER, pierO, ac + s * (pierA - 0.2), yE - 1.6, ac + s * (pierA - 1.6), yE - 0.55, 0.22, 0.26); // knee brace
    }
    // roof: pale ceiling boards under brown shingle, exposed rafters, purlins, fascia
    const depth = oF - oW, oc = (oF + oW) / 2;
    const sl = half / Math.cos(pitch);
    for (const s of [-1, 1]) {
      B(CEILING, ac + s * half / 2, oc, roofY(ac + s * half / 2) + 0.04, sl, 0.08, depth, -s * pitch);
      B(ROOF, ac + s * half / 2, oc + 0.1, roofY(ac + s * half / 2) + 0.2, sl + 0.15, 0.16, depth + 0.2, -s * pitch);
      B(FASCIA, ac + s * (half + 0.03), oc + 0.1, roofY(ac + s * half) + 0.05, 0.12, 0.38, depth + 0.3); // eave fascia
      member(FASCIA, oF + 0.18, ac + s * (half + 0.05), roofY(ac + s * half) + 0.1, ac, yR + 0.38, 0.42, 0.12); // barge board
      for (const f of [0.3, 0.62]) B(TIMBER, ac + s * half * f, oc, roofY(ac + s * half * f) - 0.16, 0.22, 0.26, depth - 0.1);
      for (let o = oW + 0.4; o <= oF; o += 0.9) member(TIMBER, o, ac + s * (half + 0.25), roofY(ac + s * (half + 0.25)) - 0.1, ac + s * 0.1, yR - 0.1, 0.12, 0.14);
    }
    B(TIMBER, ac, oc, yR - 0.08, 0.34, 0.36, depth); // ridge beam
  }

  // ---- patio furniture ----
  const bistro = (a, o) => {
    const ga = gAt(a, o), [x, y] = P(a, o);
    const top = new THREE.Mesh(GEOM.cyl, mat(MARBLE)); top.scale.set(0.75, 0.04, 0.75); top.position.set(x, ga + 0.74, -y); scene.add(top);
    B(BLACK, a, o, ga + 0.37, 0.07, 0.74, 0.07);
    B(BLACK, a, o, ga + 0.03, 0.5, 0.05, 0.5);
    for (const s of [-1, 1]) {
      // woven bistro chair: blue-and-white seat and curved back on a bamboo-look frame
      const ca = a + s * 0.62;
      B(RATTAN, ca, o, ga + 0.46, 0.42, 0.05, 0.42);
      B(0xf2f0ea, ca, o, ga + 0.475, 0.3, 0.02, 0.3);
      B(RATTAN, ca + s * 0.22, o, ga + 0.74, 0.05, 0.52, 0.42);
      B(0xf2f0ea, ca + s * 0.23, o, ga + 0.78, 0.05, 0.2, 0.3);
      B(BAMBOO, ca + s * 0.22, o, ga + 1.0, 0.06, 0.05, 0.44);
      for (const d of [-0.17, 0.17]) for (const e of [-0.17, 0.17]) B(BAMBOO, ca + d, o + e, ga + 0.23, 0.035, 0.46, 0.035);
    }
    circle(a, o, 0.55, 'table', ga + 0.8);
  };
  const umbrella = (a, o, open) => {
    const ga = gAt(a, o), [x, y] = P(a, o);
    B(0xd8d2c4, a, o, ga + 1.35, 0.05, 2.7, 0.05);
    B(0x7f7f7f, a, o, ga + 0.04, 0.6, 0.08, 0.6); // base
    const um = new THREE.Mesh(GEOM.cone8, mat(NAVY));
    if (open) { um.scale.set(3.2, 0.5, 3.2); um.position.set(x, ga + 2.5, -y); } else { um.scale.set(0.42, 1.9, 0.42); um.position.set(x, ga + 1.75, -y); um.rotation.x = Math.PI; }
    um.castShadow = shadows; scene.add(um);
    if (!open) { const tip = new THREE.Mesh(GEOM.cone8, mat(NAVY)); tip.scale.set(0.2, 0.35, 0.2); tip.position.set(x, ga + 2.85, -y); scene.add(tip); }
    const fin = new THREE.Mesh(GEOM.sphere, mat(0x1b2236)); fin.scale.setScalar(0.13); fin.position.set(x, ga + (open ? 2.8 : 3.05), -y); scene.add(fin);
    circle(a, o, 0.3, 'umbrella', ga + 2.8);
  };
  const picnic = (a, o) => {
    const ga = gAt(a, o);
    B(0xb9bcbf, a, o, ga + 0.76, 2.2, 0.06, 0.8); // gray painted top
    for (const s of [-0.68, 0.68]) B(0xb9bcbf, a, o + s, ga + 0.45, 2.2, 0.05, 0.3);
    for (const s of [-0.8, 0.8]) { B(0xe8e8e4, a + s, o, ga + 0.4, 0.08, 0.8, 1.5); B(0xe8e8e4, a + s, o, ga + 0.42, 0.08, 0.06, 1.7); }
    circle(a - 0.5, o, 0.9, 'table', ga + 0.8); circle(a + 0.5, o, 0.9, 'table', ga + 0.8);
  };
  const trashCan = (a, o) => {
    const ga = gAt(a, o), [x, y] = P(a, o);
    const body = new THREE.Mesh(GEOM.cyl, mat(CAN)); body.scale.set(0.72, 1.0, 0.72); body.position.set(x, ga + 0.5, -y); body.castShadow = shadows; scene.add(body);
    const lip = new THREE.Mesh(GEOM.cyl, mat(0x8c705a)); lip.scale.set(0.82, 0.1, 0.82); lip.position.set(x, ga + 0.08, -y); scene.add(lip);
    const dome = new THREE.Mesh(GEOM.sphere, mat(CAN)); dome.scale.set(0.76, 0.5, 0.76); dome.position.set(x, ga + 1.02, -y); scene.add(dome);
    B(0x2b2520, a, o + 0.3, ga + 1.08, 0.36, 0.16, 0.12); // the opening, toward the patio
    circle(a, o, 0.42, 'can', ga + 1.3);
  };
  bistro(wing.a0 + 3.8, 5.3);
  bistro(0.2, 5.4);
  bistro(wing.a1 - 2.8, 5.2);
  umbrella(wing.a0 + 5.6, 5.6, false);
  umbrella(-2.0, 5.9, false);
  umbrella(wing.a1 - 4.8, 5.8, false);
  trashCan(-4.2, 2.4);
  trashCan(4.3, 2.5);
  if (recess) {
    picnic(west + 2.6, 4.6);
    picnic(wing.a0 - 3.3, 4.9);
    umbrella(west + 2.6, 4.6, true);
    bistro(west + 3.0, recess.o + 3.0);
    trashCan(wing.a0 - 0.8, 1.5);
  }

  // ---- out front, between the patio and the road, as in the photo from across the road ----
  // West to east: the lawn at the corner of the drive with the TMU letters on a low curved
  // stone wall, a lantern pillar, beds of grasses and red flax with a stone bench, a low stone
  // planter and the big raised stone planter with a tree in front of the portico's east half
  // (the yellow hydrant by the curb between them), then more beds and low walls in front of
  // Trophy Coffee, with a walk through to its patio.
  const oW0 = pOut + 0.05, oW1 = 10.4; // the planting strip
  const aE = wing.a1 + 0.3;
  const signA = west - 0.8, signO = 7.9, signW = 4.2; // TMU, on the lawn by the drive
  const lanternA = signA + signW / 2 + 0.9;
  const bedA = lanternA + 0.6; // the beds start past the lantern pillar
  const lowP = [-14.9, -12.9], treeP = [-12.7, -8.4]; // the low planter, and the tree planter under the portico
  const benchA = -14.6, benchO = 9.35;
  const gapB = [1.0, 2.9]; // the walk in to Trophy's patio
  const hydrant = [(lowP[1] + treeP[0]) / 2 - 0.4, 10.1];
  // mulch beds, and the concrete walk
  const bed = (a0, a1) => B(MULCH, (a0 + a1) / 2, (oW0 + oW1) / 2, gAt((a0 + a1) / 2, (oW0 + oW1) / 2) + 0.03, a1 - a0, 0.08, oW1 - oW0);
  bed(bedA, gapB[0]); bed(gapB[1], aE);
  B(CONCRETE, (gapB[0] + gapB[1]) / 2, (oW0 + oW1 + 0.4) / 2, gAt((gapB[0] + gapB[1]) / 2, 8.5) + 0.04, gapB[1] - gapB[0], 0.08, oW1 - oW0 + 0.4);
  // low stacked-stone walls along the patio's edge, with pale caps
  const lowWall = (a0, a1) => {
    const am = (a0 + a1) / 2, gw = gAt(am, oW0 + 0.2);
    stone(am, oW0 + 0.22, a1 - a0, 0.44, gw - 0.1, gw + 0.5);
    B(CAP, am, oW0 + 0.22, gw + 0.55, a1 - a0 + 0.06, 0.1, 0.52);
    rect(a0, a1, oW0, oW0 + 0.45, 'wall', gw + 0.6);
  };
  lowWall(lanternA + 0.5, lowP[0]); lowWall(treeP[1], gapB[0] - 0.5); lowWall(gapB[1], aE - 5.2);
  // raised stone planters: four walls with pale caps, mulch inside, maybe a tree
  const planter = (p0, p1, q0, q1, ht, tree) => {
    const gp = gAt((p0 + p1) / 2, (q0 + q1) / 2), h = gp + ht;
    stone((p0 + p1) / 2, q0 + 0.22, p1 - p0, 0.44, gp - 0.1, h); stone((p0 + p1) / 2, q1 - 0.22, p1 - p0, 0.44, gp - 0.1, h);
    for (const a of [p0 + 0.22, p1 - 0.22]) stone(a, (q0 + q1) / 2, 0.44, q1 - q0 - 0.88, gp - 0.1, h);
    for (const [a, o, sa, so] of [[(p0 + p1) / 2, q0 + 0.22, p1 - p0 + 0.06, 0.52], [(p0 + p1) / 2, q1 - 0.22, p1 - p0 + 0.06, 0.52], [p0 + 0.22, (q0 + q1) / 2, 0.52, q1 - q0], [p1 - 0.22, (q0 + q1) / 2, 0.52, q1 - q0]]) B(CAP, a, o, h + 0.05, sa, 0.1, so);
    B(MULCH, (p0 + p1) / 2, (q0 + q1) / 2, h - 0.1, p1 - p0 - 0.8, 0.08, q1 - q0 - 0.8);
    rect(p0, p1, q0, q1, 'planter', h + 0.1);
    if (tree) smallTree((p0 + p1) / 2, (q0 + q1) / 2, h - 0.1, tree);
    return h;
  };
  const lowTop = planter(lowP[0], lowP[1], oW0, oW0 + 1.5, 0.6, 0);
  planter(treeP[0], treeP[1], oW0, oW1 - 0.6, 1.05, 5.2);
  planter(aE - 5.2, aE, oW0, oW1 - 0.7, 1.05, 4.2);
  // a lantern pillar with a crest plaque between the TMU letters and the beds, and one by the
  // walk to Trophy
  const crest = new THREE.MeshLambertMaterial({ map: crestTexture() });
  for (const a of [lanternA, gapB[0] - 0.5]) {
    const o = oW0 + 0.4, gp = gAt(a, o);
    stone(a, o, 0.95, 0.95, gp - 0.1, gp + 2.35);
    B(CAP, a, o, gp + 2.42, 1.08, 0.14, 1.08);
    // lantern: black frame, warm glass, little roof
    B(BLACK, a, o, gp + 2.55, 0.42, 0.1, 0.42);
    B(0xffe2a8, a, o, gp + 2.82, 0.3, 0.42, 0.3);
    for (const d of [-0.16, 0.16]) for (const e of [-0.16, 0.16]) B(BLACK, a + d, o + e, gp + 2.82, 0.04, 0.46, 0.04);
    B(BLACK, a, o, gp + 3.08, 0.46, 0.1, 0.46);
    const pl = plane(0.36, 0.45, crest, a, o + 0.49, gp + 1.75);
    pl.castShadow = false;
    circle(a, o, 0.62, 'pillar', gp + 3.1);
  }
  // the stone-legged bench out front in the bed, facing the road
  {
    const a = benchA, o = benchO, gb = gAt(a, o);
    for (const s of [-0.75, 0.75]) stone(a + s, o, 0.42, 0.45, gb - 0.05, gb + 0.42);
    B(CONCRETE, a, o, gb + 0.47, 2.1, 0.1, 0.52);
    rect(a - 1.05, a + 1.05, o - 0.26, o + 0.26, 'bench', gb + 0.55);
  }
  // planting: ornamental grasses, dark red flax, golden shrubs
  {
    const grass = grassGeometry();
    const greens = [0x748448, 0x8e9c7c, 0x9aa86a].map((c) => new THREE.MeshLambertMaterial({ color: c, side: THREE.DoubleSide }));
    const sets = greens.map(() => []);
    let seed = 41;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const flax = (a, o, s, y0) => {
      for (let k = 0; k < 9; k++) {
        const ang = (k / 9) * Math.PI * 2, lean = 0.25 + (k % 3) * 0.12;
        const [x, y] = P(a + Math.cos(ang) * 0.12 * s, o + Math.sin(ang) * 0.12 * s);
        boxes.add(k % 2 ? 0x5e1f2b : 0x7a2a36, x, y0 + 0.55 * s, -y, 0.07, 1.15 * s, 0.03, wallA + ang, lean * Math.cos(ang), lean * Math.sin(ang));
      }
    };
    const shrub = (a, o, s, y0 = gAt(a, o)) => {
      const [x, y] = P(a, o);
      const m = new THREE.Mesh(GEOM.sphere, mat(rnd() < 0.5 ? 0xc2b23a : 0xa9a43a)); m.scale.set(1.0 * s, 0.65 * s, 0.9 * s); m.position.set(x, y0 + 0.25 * s, -y); m.rotation.y = rnd() * 3; m.castShadow = shadows; scene.add(m);
    };
    const tuft = (a, o, s, y0 = gAt(a, o)) => { const [x, y] = P(a, o); sets[Math.floor(rnd() * 3)].push([x, y0, -y, s, rnd() * 6]); };
    const skip = (a, o) => (a > gapB[0] - 1 && a < gapB[1] + 0.3) || a > aE - 5.4 ||
      (a > lowP[0] - 0.3 && a < treeP[1] + 0.3 && o < oW1 - 0.4) || // the planters
      (Math.abs(a - benchA) < 1.4 && Math.abs(o - benchO) < 0.6) || Math.abs(a - hydrant[0]) < 0.7;
    for (let a = bedA + 0.4; a < aE - 0.2; a += 0.85) {
      for (const o of [7.6, 8.6, 9.7]) {
        const ja = a + (rnd() - 0.5) * 0.4, jo = o + (rnd() - 0.5) * 0.3;
        if (skip(ja, jo)) continue;
        const r = rnd();
        if (o > 9.5 && r < 0.6) shrub(ja, jo, 0.8 + rnd() * 0.4);
        else if (r < 0.28) flax(ja, jo, 0.8 + rnd() * 0.4, gAt(ja, jo));
        else if (r < 0.85) tuft(ja, jo, 0.9 + rnd() * 0.6);
      }
    }
    // the low planter: spiky flax and grasses up top, golden shrubs along its front
    for (let a = lowP[0] + 0.5; a < lowP[1] - 0.3; a += 0.6) (rnd() < 0.5 ? flax(a, oW0 + 0.75, 0.9, lowTop - 0.1) : tuft(a, oW0 + 0.75, 1.2, lowTop - 0.1));
    for (let a = lowP[0] + 0.4; a < lowP[1]; a += 0.9) shrub(a, oW0 + 1.95, 0.8);
    // golden shrubs in front of the TMU letters' wall, and a few at the lawn's edge
    for (const [a, o, s] of [[signA - signW / 2 - 0.5, signO + 0.7, 0.7], [signA + signW / 2 + 0.4, signO + 0.8, 0.75], [signA + signW / 2 + 0.6, 9.6, 0.9], [signA - signW / 2 - 0.9, 7.6, 0.8]]) shrub(a, o, s);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    sets.forEach((list, i) => {
      if (!list.length) return;
      const inst = new THREE.InstancedMesh(grass, greens[i], list.length);
      list.forEach(([x, y, z, s, r], k) => inst.setMatrixAt(k, m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, r), new THREE.Vector3(s, s, s))));
      scene.add(inst);
    });
    smallTree(signA + 0.4, oW0 - 0.2 + 0.0, gAt(signA + 0.4, oW0 - 0.2), 4.4); // behind the letters
  }
  // the yellow fire hydrant at the curb
  {
    const [a, o] = hydrant, gh = gAt(a, o), [x, y] = P(a, o);
    const body = new THREE.Mesh(GEOM.cyl, mat(0xf2c418)); body.scale.set(0.26, 0.6, 0.26); body.position.set(x, gh + 0.3, -y); scene.add(body);
    const cap = new THREE.Mesh(GEOM.sphere, mat(0xf2c418)); cap.scale.set(0.3, 0.2, 0.3); cap.position.set(x, gh + 0.62, -y); scene.add(cap);
    B(0xf2c418, a, o, gh + 0.4, 0.5, 0.1, 0.1);
    B(0xf2c418, a, o + 0.12, gh + 0.38, 0.12, 0.12, 0.2);
    circle(a, o, 0.25, 'hydrant', gh + 0.8);
  }

  // ---- the TMU letters on the lawn at the corner of the drive, facing the road ----
  {
    const a = signA, o = signO, gs = gAt(a, o);
    // a low stacked-stone wall under and behind them, curving forward at the drive end
    for (let k = 0; k <= 7; k++) {
      const u = k / 7, sa = a - signW / 2 - 0.9 + u * (signW + 2.2);
      const so = o - 0.55 + Math.max(0, 0.35 - u) * 2.6; // curls toward the road at the west end
      const th = u < 0.35 ? -0.9 * (0.35 - u) / 0.35 : 0;
      const [x, y] = P(sa, so), gw = gAt(sa, so);
      const m = stoneBox(0.95, 0.55, 0.5, stoneMat);
      m.position.set(x, gw + 0.2, -y); m.rotation.y = wallA - th; m.castShadow = shadows; scene.add(m);
      const [cx, cy] = P(sa, so);
      boxes.add(CAP, cx, gw + 0.51, -cy, 1.0, 0.08, 0.56, wallA - th);
    }
    rect(a - signW / 2 - 0.9, a + signW / 2 + 1.3, o - 0.85, o - 0.25, 'wall', gs + 0.6);
    // the navy base with the motto, and the letters on it
    B(0x1d3a7a, a, o, gs + 0.25, signW + 0.1, 0.5, 0.5);
    plane(signW, 0.45, new THREE.MeshLambertMaterial({ map: mottoTexture() }), a, o + 0.26, gs + 0.25);
    const front = new THREE.MeshLambertMaterial({ map: lettersTexture('#2a4fae', '#3d66c8'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
    const side = new THREE.MeshLambertMaterial({ map: lettersTexture('#1d3a85'), transparent: true, alphaTest: 0.5, side: THREE.DoubleSide });
    const lh = signW * 0.375;
    for (let k = 0; k <= 6; k++) {
      const m = plane(signW, lh, k === 0 || k === 6 ? front : side, a, o + 0.16 - k * 0.05, gs + 0.5 + lh / 2 - lh * 0.1);
      m.castShadow = shadows && k === 3;
    }
    rect(a - signW / 2, a + signW / 2, o - 0.25, o + 0.3, 'sign', gs + 2.1);
  }

  // ---- across the road: the stone crest pillar among purple lantana ----
  // It stands on the strip between the curb and the fence, across from the portico's east
  // side, with its crest toward the west and a lower wall running east from it
  {
    const a = -8.0, o = 24.0, gm = gAt(a, o);
    stone(a, o, 1.25, 1.6, gm - 0.15, gm + 3.3);
    B(CAP, a, o, gm + 3.38, 1.42, 0.16, 1.78);
    stone(a + 2.2, o + 0.05, 3.0, 0.9, gm - 0.15, gm + 1.75); // the lower wall
    B(CAP, a + 2.2, o + 0.05, gm + 1.82, 3.06, 0.12, 0.98);
    const pl = plane(1.0, 1.25, new THREE.MeshLambertMaterial({ map: crestTexture() }), a - 0.66, o, gm + 2.3);
    pl.rotation.y = Math.atan2(-tx, ty); // facing west, along the road
    B(0xb9a46a, a - 0.635, o, gm + 2.3, 0.02, 1.35, 1.1);
    rect(a - 0.65, a + 3.75, o - 0.8, o + 0.8, 'monument', gm + 3.5);
    // lantana along the curb and around the pillar's foot
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const spots = [];
    for (let k = 0; k < 11; k++) spots.push([a - 6 + rnd() * 12, 22.9 + rnd() * 0.3]);
    for (let k = 0; k < 4; k++) spots.push([a - 1.0 - rnd() * 0.9, o - 0.6 + rnd() * 1.3]);
    for (const [la, lo] of spots) {
      const [x, y] = P(la, lo), gl = gAt(la, lo);
      const m = new THREE.Mesh(GEOM.sphere, mat(rnd() < 0.5 ? 0x9b84c8 : 0x8a76b8)); m.scale.set(1.1, 0.55, 0.9); m.position.set(x, gl + 0.22, -y); m.rotation.y = rnd() * 3; scene.add(m);
      const leaf = new THREE.Mesh(GEOM.sphere, mat(0x5c7a3e)); leaf.scale.set(1.0, 0.45, 0.85); leaf.position.set(x, gl + 0.12, -y); scene.add(leaf);
    }
  }

  // A small ornamental tree: slender gray trunk, a few light green clumps
  function smallTree(a, o, gy, h) {
    const [x, y] = P(a, o);
    boxes.add(0x6a625a, x, gy + h * 0.3, -y, 0.14, h * 0.6, 0.14, 0);
    let seed = Math.round(a * 13 + o * 7) + 3;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(GEOM.sphere, mat(k % 2 ? 0x86a84e : 0x9ab85a));
      const r = 0.9 + rnd() * 0.5;
      m.scale.set(r * 1.6, r * 1.2, r * 1.6);
      m.position.set(x + (rnd() - 0.5) * 1.2, gy + h * 0.62 + rnd() * h * 0.3, -y + (rnd() - 0.5) * 1.2);
      m.castShadow = shadows;
      scene.add(m);
    }
    colliders.addCircle(x, -y, 0.2, 'tree', gy + h);
  }
}
