// The Oaks Pavilion on the Under the Oaks lawn, from a photo of it (written observations, no
// imagery copied): a big open timber gable roof, brown metal over exposed rafters and purlins,
// with an open truss at each bay (tie beam, king post, struts) and black speakers hung under
// it. It stands on six tall stacked-stone piers with pale caps, a timber post on each carrying
// the beams, knee braces at the corners, lantern sconces and a crest on the front piers. Under
// it, a raised concrete stage with steps along the front and Adirondack chairs; out on the
// lawn, picnic tables (one painted white), a teak bench, a pair of cornhole boards and a low
// concrete seat wall. The LiDAR sees the roof as an open structure; its footprint places it.
import * as THREE from 'three';
import { heightAtCampus, addPlatform } from './terrain.js';
import { mat } from './models.js';
import { stoneTexture, stoneBox } from './fireplace.js';

const TIMBER = 0x6b4c36, ROOF = 0x5a473a, FASCIA = 0x4f3a2c, CAP = 0xd8ccb2;
const CONCRETE = 0xd3cbbd, STAGE = 0xc9c1b2, IRON = 0x2b2724, SPEAKER = 0x1c1c1e;

// cx, cy: the footprint's center (campus); len along `ang` (the ridge), wid across it
export function buildOaksPavilion(world, boxes, cx, cy, len, wid, ang) {
  const scene = world.scene, colliders = world.colliders, shadows = !world.lowSpec;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  // a: along the ridge, b: across it (+b is the front, where the steps are: toward the open
  // lawn, away from the nearest building)
  let flip = 1;
  {
    const mid = (poly) => [poly.reduce((t, p) => t + p[0], 0) / poly.length, poly.reduce((t, p) => t + p[1], 0) / poly.length];
    const probe = (s) => world.buildings.reduce((m, bd) => { const [bx, by] = mid(bd.poly); return Math.min(m, Math.hypot(bx - (cx - sa * s * 14), by - (cy + ca * s * 14))); }, Infinity);
    if (probe(-1) > probe(1)) flip = -1;
  }
  const P = (a, b) => [cx + ca * a - sa * b * flip, cy + sa * a + ca * b * flip];
  const A = ang; // heading that lays a box's local x along a
  const AB = ang + (flip > 0 ? Math.PI / 2 : -Math.PI / 2); // ...along +b
  const B = (color, a, b, y, sa_, sy, sb, rz = 0) => { const [x, yy] = P(a, b); boxes.add(color, x, y, -yy, sa_, sy, sb, A, rz); };
  const Bb = (color, a, b, y, sb, sy, sa_, rz = 0) => { const [x, yy] = P(a, b); boxes.add(color, x, y, -yy, sb, sy, sa_, AB, rz); };
  // A member between two points in the b-y plane at a, and in the a-y plane at b
  const memberB = (color, a, b0, y0, b1, y1, t, d = t) => Bb(color, a, (b0 + b1) / 2, (y0 + y1) / 2, Math.hypot(b1 - b0, y1 - y0), t, d, Math.atan2(y1 - y0, b1 - b0));
  const memberA = (color, b, a0, y0, a1, y1, t, d = t) => B(color, (a0 + a1) / 2, b, (y0 + y1) / 2, Math.hypot(a1 - a0, y1 - y0), t, d, Math.atan2(y1 - y0, a1 - a0));
  const gAt = (a, b) => heightAtCampus(...P(a, b));

  const halfA = Math.min(8, len / 2), halfB = Math.min(7.2, wid / 2); // roof edges
  const pa = halfA - 1.4, pb = halfB - 2.1; // pier lines
  const sA = pa + 0.6, sB = pb + 0.55; // stage edges
  // The stage stands about knee high, set into the slope: on the uphill side it's a low curb
  let gMax = -Infinity, gMin = Infinity, gSum = 0, n = 0;
  for (let a = -sA; a <= sA + 0.01; a += sA / 4) for (let b = -sB; b <= sB + 1.01; b += (sB + 1) / 4) {
    const g = gAt(a, b); gMax = Math.max(gMax, g); gMin = Math.min(gMin, g); gSum += g; n++;
  }
  const top = Math.max(gMax + 0.12, gSum / n + 0.45);

  // -- the stage, and two steps the length of the front --
  const slab = (a0, a1, b0, b1, y1, color) => {
    const yb = gMin - 0.3;
    B(color, (a0 + a1) / 2, (b0 + b1) / 2, (yb + y1) / 2, a1 - a0, y1 - yb, b1 - b0);
    addPlatform([P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)], y1);
  };
  slab(-sA, sA, -sB, sB, top, STAGE);
  slab(-sA + 0.6, sA - 0.6, sB, sB + 0.42, top - 0.17, CONCRETE);
  slab(-sA + 0.6, sA - 0.6, sB + 0.42, sB + 0.84, top - 0.34, CONCRETE);
  B(CONCRETE, 0, 0, top + 0.005, sA * 2 - 0.1, 0.01, sB * 2 - 0.1); // lighter topping

  // -- the six stone piers, capped, each with a timber post up to the beams --
  const yP = top + 2.3; // pier tops
  const yBeam = yP + 1.2; // beam center
  const stoneMat = new THREE.MeshLambertMaterial({ map: stoneTexture() });
  const piers = [];
  for (const a of [-pa, 0, pa]) for (const b of [-pb, pb]) piers.push([a, b]);
  for (const [a, b] of piers) {
    const [x, y] = P(a, b);
    const g = Math.min(gAt(a, b), top) - 0.15;
    // a wider base course, then the shaft
    const base = stoneBox(1.15, 0.7, 1.15, stoneMat);
    base.position.set(x, g + 0.35, -y); base.rotation.y = A;
    const shaft = stoneBox(1.0, yP - g - 0.6, 1.0, stoneMat);
    shaft.position.set(x, (g + 0.6 + yP) / 2, -y); shaft.rotation.y = A;
    for (const m of [base, shaft]) { m.castShadow = shadows; scene.add(m); }
    B(CAP, a, b, yP + 0.07, 1.2, 0.14, 1.2);
    B(TIMBER, a, b, (yP + 0.14 + yBeam - 0.25) / 2, 0.42, yBeam - 0.25 - yP - 0.14, 0.42);
    B(IRON, a, b, yP + 0.2, 0.5, 0.08, 0.5); // steel base plate
    colliders.addCircle(x, -y, 0.62, 'pier', yBeam + 0.3);
    // a lantern sconce on the outward face of the corner and front piers
    const out = Math.sign(b);
    if (a !== 0 || b > 0) {
      B(IRON, a, b + out * 0.56, yP - 0.55, 0.22, 0.34, 0.12);
      B(0xffe2a8, a, b + out * 0.62, yP - 0.58, 0.14, 0.2, 0.02);
    }
  }
  // the crest on the middle front pier
  B(0x1d2b4f, 0, pb + 0.51, top + 1.5, 0.42, 0.5, 0.04);
  B(0xc9a227, 0, pb + 0.53, top + 1.52, 0.26, 0.3, 0.03);

  // -- beams on the posts, down each side, with knee braces --
  for (const b of [-pb, pb]) {
    B(TIMBER, 0, b, yBeam, pa * 2 + 1.6, 0.5, 0.38);
    for (const a of [-pa, 0, pa]) for (const s of [-1, 1]) {
      if (Math.abs(a + s * 1.2) > pa + 0.1) continue;
      memberA(TIMBER, b, a + s * 0.21, yBeam - 1.15, a + s * 1.25, yBeam - 0.2, 0.18, 0.2);
    }
  }

  // -- the roof: two slopes of brown metal over rafters and purlins --
  const pitch = Math.atan(0.42);
  const yR = yBeam + 0.25 + pb * Math.tan(pitch) + 0.35; // under the ridge
  const roofY = (b) => yR - Math.abs(b) * Math.tan(pitch); // underside of the roof deck
  const sl = halfB / Math.cos(pitch);
  for (const s of [-1, 1]) {
    // deck, and a thin metal skin over it
    Bb(TIMBER, 0, s * halfB / 2, roofY(halfB / 2) + 0.06, sl, 0.12, halfA * 2, -s * pitch);
    Bb(ROOF, 0, s * halfB / 2, roofY(halfB / 2) + 0.17, sl + 0.1, 0.1, halfA * 2 + 0.2, -s * pitch);
    // fascia along the eave
    B(FASCIA, 0, s * (halfB + 0.02), roofY(halfB) + 0.02, halfA * 2 + 0.3, 0.38, 0.1);
    // purlins and a closely spaced row of rafters
    for (const f of [0.22, 0.5, 0.78]) B(TIMBER, 0, s * pb * f + s * 0.1, roofY(pb * f) - 0.14, halfA * 2 - 0.2, 0.26, 0.18);
    B(TIMBER, 0, s * (pb + 0.1), roofY(pb) - 0.14, halfA * 2 - 0.2, 0.3, 0.2); // eave plate over the beam
    for (let a = -halfA + 0.4; a <= halfA - 0.3; a += 1.0) {
      memberB(TIMBER, a, s * (halfB - 0.05), roofY(halfB) - 0.06, s * 0.15, yR - 0.06, 0.12, 0.14);
    }
    // barge boards up the gable edges
    for (const e of [-1, 1]) memberB(FASCIA, e * (halfA + 0.08), s * (halfB + 0.02), roofY(halfB) + 0.08, 0, yR + 0.28, 0.4, 0.12);
  }
  B(TIMBER, 0, 0, yR - 0.05, halfA * 2, 0.36, 0.32); // ridge beam
  B(ROOF, 0, 0, yR + 0.3, halfA * 2 + 0.2, 0.08, 0.5); // ridge cap

  // -- an open truss over each pair of piers --
  for (const a of [-pa, 0, pa]) {
    const yT = yBeam + 0.1;
    Bb(TIMBER, a, 0, yT, pb * 2 + 0.9, 0.42, 0.32); // tie beam
    B(TIMBER, a, 0, (yT + yR) / 2, 0.32, yR - yT, 0.3); // king post
    for (const s of [-1, 1]) {
      memberB(TIMBER, a, s * (pb + 0.3), yT + 0.1, 0, yR - 0.15, 0.3, 0.3); // principal rafters
      memberB(TIMBER, a, s * 0.16, yT + 0.25, s * pb * 0.55, roofY(pb * 0.55) - 0.35, 0.22, 0.24); // struts
      memberB(TIMBER, a, s * pb * 0.55, yT + 0.15, s * pb * 0.55, roofY(pb * 0.55) - 0.3, 0.2, 0.22); // queen posts
      // speakers hung under the tie beam at the end trusses
      if (a !== 0) {
        Bb(SPEAKER, a + Math.sign(a) * -0.05, s * pb * 0.45, yT - 0.42, 0.5, 0.34, 0.3);
        Bb(IRON, a, s * pb * 0.45, yT - 0.2, 0.06, 0.18, 0.06);
      }
    }
  }

  // -- furniture --
  const chair = (a, b, y, face, color) => {
    // Adirondack chair; face: the way the sitter looks, as an angle in the a-b plane
    const fa = Math.cos(face), fb = Math.sin(face);
    const at = (f, r) => [a + fa * f - fb * r, b + fb * f + fa * r];
    const heading = A + Math.atan2(fb, fa) * flip; // a box's local x along the chair's forward
    // f: forward, r: across; sizes forward / up / across; lean tips the top back
    const put = (f, r, yy, sf, sy, sr, lean = 0) => {
      const [x, yw] = P(...at(f, r));
      boxes.add(color, x, y + yy, -yw, sf, sy, sr, heading, lean);
    };
    put(0, 0, 0.38, 0.68, 0.06, 0.62, 0.12); // seat, front edge up
    for (const r of [-0.24, -0.08, 0.08, 0.24]) put(-0.45, r, 0.8, 0.05, 0.85, 0.12, 0.35); // slatted back
    for (const r of [-0.42, 0.42]) { put(-0.02, r, 0.62, 0.78, 0.04, 0.14); put(0.28, r, 0.3, 0.07, 0.6, 0.07); put(-0.3, r, 0.22, 0.07, 0.44, 0.07); }
  };
  const woods = [0x9a6b45, 0x7d5536, 0xa8794f];
  [[-4.6, 1.6], [-3.2, 2.4], [3.4, 2.2], [4.8, 1.4], [-1.0, -2.6], [1.2, -2.8]].forEach(([a, b], i) => chair(a, b, top, Math.PI / 2 + (i % 2 ? 0.25 : -0.25) * (b > 0 ? 1 : -1), woods[i % 3]));

  const table = (a, b, color, rot = 0) => {
    // picnic table: top, two benches, A-frame legs; rot turns it in the a-b plane
    const g = gAt(a, b);
    const c = Math.cos(rot), s = Math.sin(rot);
    const at = (u, v) => P(a + u * c - v * s, b + u * s + v * c);
    const put = (u, v, y, su, sy, sv, rz = 0) => { const [x, yy] = at(u, v); boxes.add(color, x, g + y, -yy, su, sy, sv, A + rot * flip, rz); };
    put(0, 0, 0.74, 2.2, 0.06, 0.8);
    for (const v of [-0.68, 0.68]) put(0, v, 0.44, 2.2, 0.05, 0.28);
    for (const u of [-0.8, 0.8]) {
      for (const v of [-0.35, 0.35]) put(u, v * 1.4, 0.37, 0.08, 0.78, 0.08);
      put(u, 0, 0.44, 0.08, 0.06, 1.6);
    }
    const [x, yy] = at(0, 0);
    colliders.addCircle(x, -yy, 1.0, 'table', g + 0.8);
  };
  table(-2.5, sB + 4.2, 0xf2f2ee, 0.08);
  table(4.0, sB + 5.0, 0x7d5536, -0.12);
  table(-pa - 4.0, 1.0, 0x8a6040, Math.PI / 2 + 0.1);

  // teak bench facing the pavilion
  {
    const a = 1.5, b = sB + 8.5, g = gAt(a, b), wood = 0x9c7a55;
    B(wood, a, b, g + 0.45, 1.6, 0.05, 0.45);
    for (const u of [-0.7, 0.7]) for (const v of [-0.18, 0.18]) B(wood, a + u, b + v, g + 0.22, 0.06, 0.45, 0.06);
    B(wood, a, b + 0.24, g + 0.75, 1.6, 0.4, 0.05, 0);
    const [x, y] = P(a, b); colliders.addCircle(x, -y, 0.6, 'bench', g + 0.9);
  }
  // cornhole boards, one at each end of a lane on the lawn
  for (const [a, b, face] of [[-5.5, sB + 7.5, 1], [5.5, sB + 8.5, -1]]) {
    const g = gAt(a, b);
    B(0xd9b27c, a, b, g + 0.18, 1.2, 0.04, 0.6, face * 0.2);
    B(0x7a1f2b, a + face * 0.25, b, g + 0.24, 0.16, 0.01, 0.16, face * 0.2); // the hole (painted ring)
    B(0x1f3a6e, a - face * 0.7, b + 0.2, g + 0.03, 0.15, 0.05, 0.15); // a bag on the grass
  }
  // low concrete seat wall along the lawn's edge
  {
    const a = pa + 4.2, b = sB + 3.5, g = gAt(a, b);
    Bb(CONCRETE, a, b, g + 0.25, 6, 0.55, 0.55);
    colliders.addPoly([P(a - 0.3, b - 3), P(a + 0.3, b - 3), P(a + 0.3, b + 3), P(a - 0.3, b + 3)].map(([x, y]) => [x, -y]), 'wall', g + 0.55);
  }
}
