// The stairs up to Hotchkiss from the plaza at the west end of the entrance lot, from photos
// of them (written observations, no imagery copied) laid on the 2023 USGS LiDAR, whose ground
// points show every flight and landing and whose low returns trace the walls:
// - the plaza: concrete from the lot's curb to a low hedge, at the foot of the stairs, with
//   three square stacked-stone bollards where the striped crossing from Placerita meets it
// - the stairs climb southwest up the slope: a wide curved fan of two steps, a landing, two
//   more curved steps and a landing, a straight flight of seven to a long landing, then five
//   more; then they turn south-southwest up a walled corridor (two short flights) to a landing,
//   west up two more flights to a landing by the pool, and southwest up two last flights
//   through the trees to the edge of the pavement along the front of Hotchkiss Hall
// - stacked-stone walls with pale caps along both sides, stepping up with the stairs (the one
//   on the north holds back the hill, ivy and pines above it); a stone pier at the bottom of
//   each, with a black post lantern and a navy banner (the crest on one, "100" on the other)
//   and the PRIVATE RESIDENCES sign on the north one; black pipe handrails
// - across the crossing, asphalt out to the drive by the guard shack, and a bed of boulders
//   and shrubs between the north pier and the drive
// - along the walk: a stone pier with a lantern and banner, a domed black trash can and the
//   campus directory on its stone post
// - Placerita's crossing to the lot runs over asphalt the whole way: the grass strip between
//   the road and the drive ends at the tree west of it
import * as THREE from 'three';
import { heightAtCampus, addSurface, capGround } from './terrain.js';
import { mat, GEOM } from './models.js';
import { stoneTexture, stoneBox } from './fireplace.js';

// The frame: s up the stairs (southwest), w across them (southeast), from the north pier
const O = [-57.4, -40.0], U = [-0.627, -0.779], N = [0.779, -0.627];
const P = (s, w) => [O[0] + s * U[0] + w * N[0], O[1] + s * U[1] + w * N[1]];
const toSW = (x, y) => { const dx = x - O[0], dy = y - O[1]; return [dx * U[0] + dy * U[1], dx * N[0] + dy * N[1]]; };

// Where each run of steps starts (s), from the LiDAR ground profile
const sA = (w) => -1.75 + 0.03 * (w - 4) ** 2; // the lower curved pair
const sB = (w) => 1.0 + 0.012 * (w - 2) ** 2; // the upper curved pair
const TREAD = 0.45;
const C0 = 4.3, C1 = 7.6, CN = 7; // the flight to the long landing
const D0 = 12.0, D1 = 13.6, DN = 5; // the last flight
const TOP = 14.0;
// Heights above the plaza: the two landings in the fan, the long landing, the top
const LA = 0.42, LB = 0.83, LC = 2.15, LD = 3.07;

// The stairs' edges: the north wall's inside face, and the hedge then the south wall
const lerp = (pts, s) => {
  if (s <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (s <= pts[i][0]) { const [s0, w0] = pts[i - 1], [s1, w1] = pts[i]; return w0 + ((w1 - w0) * (s - s0)) / (s1 - s0); }
  return pts[pts.length - 1][1];
};
const NORTH = [[-0.75, -0.4], [2.0, 1.0], [TOP, 2.8]];
const SOUTH = [[-0.6, 10.4], [C0, 6.2], [9.4, 4.3], [12.7, 4.95], [TOP, 6.0]];
const wN = (s) => lerp(NORTH, s), wS = (s) => lerp(SOUTH, s);

// Height of the stairs above the plaza at (s, w)
function rel(s, w) {
  if (s >= D0) return LC + (Math.min(DN, Math.floor((s - D0) / ((D1 - D0) / DN)) + 1) * (LD - LC)) / DN;
  if (s >= C0) return LB + (Math.min(CN, Math.floor((s - C0) / ((C1 - C0) / CN)) + 1) * (LC - LB)) / CN;
  const b = sB(w), a = sA(w);
  if (s >= b + TREAD) return LB;
  if (s >= b) return (LA + LB) / 2;
  if (s >= a + TREAD) return LA;
  if (s >= a) return LA / 2;
  return 0;
}
// The same, smoothed into ramps (for handrails): nosing to nosing
function railRel(s, w) {
  const pts = [[sA(w), 0], [sA(w) + 2 * TREAD, LA], [sB(w), LA], [sB(w) + 2 * TREAD, LB], [C0, LB], [C1, LC], [D0, LC], [D1, LD]];
  return lerp(pts, s);
}
const inside = (s, w) => s >= sA(w) && s <= TOP && w >= wN(s) && w <= wS(s);

// Campus outline of the stairs (for paving around them and keeping trees off)
function outline() {
  const pts = [];
  for (let w = -0.4; w <= 10.4; w += 0.5) pts.push(P(sA(w), w));
  for (let s = -0.6; s <= TOP; s += 1) pts.push(P(s, wS(s) + 0.6));
  for (let s = TOP; s >= -0.75; s -= 1) pts.push(P(s, wN(s) - 0.6));
  pts.push(P(-1.7, -1.4));
  return pts;
}


// ---- the upper stairs ----
// Past the top of those flights the LiDAR's low returns trace two more walled runs: a
// corridor about 3.3 m wide south-southwest to a landing 4.6 m above the plaza, then one west
// up two flights to a landing by the pool, where the path along the pool comes in. From its
// south side the last two flights climb southwest through the trees (the pale strip under them
// in the aerial photo) to the pavement along Hotchkiss's front, 4 m higher on the LiDAR.
// Wall center lines (campus m): the east one carries on as the south wall of the west run, the
// west one as its north wall.
const WALL_E = [P(TOP, 6.25), [-62.4, -56], [-63.2, -58], [-63.6, -60], [-64.1, -62], [-64.5, -64], [-64.9, -66], [-65.4, -67.4], [-66.7, -67.1], [-72.4, -66.1], [-76.6, -65.2], [-77.0, -65.1]];
const WALL_W = [P(TOP, 2.5), [-65.0, -54.5], [-65.7, -56], [-66.4, -58], [-66.8, -60], [-67.4, -62], [-68.9, -63.0], [-74.3, -62.0], [-75.5, -61.2], [-79.0, -60.0], [-80.5, -59.5]];
// The last run leaves the landing between these two points (where the south wall stops) and
// ends at the pavement in front of Hotchkiss, its walls straight beside it
const GAP = [[-77.0, -65.1], [-80.5, -64.4]], LAST_END = [-85.2, -70.7];
const LAST_A = [(GAP[0][0] + GAP[1][0]) / 2, (GAP[0][1] + GAP[1][1]) / 2];
const lastWall = (p) => [p, [p[0] + LAST_END[0] - LAST_A[0], p[1] + LAST_END[1] - LAST_A[1]]];
// Each run: an axis from a to b (t along it, its +n side toward its right wall, WALL_E unless
// given), and knots [t, height above the plaza, steps up to it from the knot before (0: level)]
const RUNS = [
  { a: [-62.9, -53.7], b: [-67.2, -66.5], fallback: 1.75, knots: [[-0.8, LD], [1.2, LD], [2.8, 3.71, 4], [5.0, 3.71], [7.4, 4.62, 6]] },
  { a: [-67.3, -65.0], b: [-80.5, -62.0], fallback: 2.0, knots: [[-1.2, 4.62], [0.8, 4.62], [4.6, 6.3, 10], [5.6, 6.3], [9.9, 8.5, 12]] },
  // knots set in planHotchkissStairs, from the ground at each end
  { a: LAST_A, b: LAST_END, fallback: 1.5, walls: [lastWall(GAP[0]), lastWall(GAP[1])], knots: [[-2.6, 8.5]], ext: 1.2 }, // ext: its top runs on past the walls onto the pavement
];
const LAST = RUNS[2];
// The pavement along the front (north face) of Hotchkiss's east wing, 2.4 m deep, where the
// stairs end (the face from the building outline, a little past each end)
const TERRACE = (() => {
  const A = [-80.7, -73.7], B = [-89.3, -71.9], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  const e = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], o = [e[1], -e[0]]; // o: away from the building (north)
  const p = (t, d) => [A[0] + e[0] * t + o[0] * d, A[1] + e[1] * t + o[1] * d];
  return [p(-0.6, -0.1), p(L + 0.3, -0.1), p(L + 0.3, 2.4), p(-0.6, 2.4)];
})();
for (const r of RUNS) {
  r.L = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]);
  r.u = [(r.b[0] - r.a[0]) / r.L, (r.b[1] - r.a[1]) / r.L];
  r.n = [-r.u[1], r.u[0]];
  r.t0 = r.knots[0][0];
}
// Height of a run above the plaza at t: level, or the step you're on
function runRel(r, t) {
  const k = r.knots;
  if (t <= k[0][0]) return k[0][1];
  for (let i = 1; i < k.length; i++) {
    const [ta, ha] = k[i - 1], [tb, hb, n] = k[i];
    if (t > tb) continue;
    if (!n) return hb;
    return ha + (Math.min(n, Math.floor(((t - ta) / (tb - ta)) * n) + 1) * (hb - ha)) / n;
  }
  return k[k.length - 1][1];
}
// The same, smoothed nosing to nosing (handrails)
function runRail(r, t) { return lerp(r.knots.map(([tk, h]) => [tk, h]), t); }
// How far the walls are from the axis at t on each side (rays out to their center lines)
function rayToWall(o, d, wall) {
  let best = Infinity;
  for (let i = 0; i < wall.length - 1; i++) {
    const [px, py] = wall[i], ex = wall[i + 1][0] - px, ey = wall[i + 1][1] - py;
    const den = d[0] * ey - d[1] * ex;
    if (Math.abs(den) < 1e-9) continue;
    const qx = px - o[0], qy = py - o[1];
    const tr = (qx * ey - qy * ex) / den, sg = (qx * d[1] - qy * d[0]) / den;
    if (tr > 0 && sg >= 0 && sg <= 1) best = Math.min(best, tr);
  }
  return best;
}
const DT = 0.25;
for (const r of RUNS) {
  r.left = []; r.right = [];
  for (let t = r.t0; t <= r.L + 1e-6; t += DT) {
    const o = [r.a[0] + r.u[0] * t, r.a[1] + r.u[1] * t];
    const [wr, wl] = r.walls || [WALL_E, WALL_W];
    const R = rayToWall(o, r.n, wr), Lw = rayToWall(o, [-r.n[0], -r.n[1]], wl);
    r.right.push(R < 2.6 ? R : r.fallback);
    r.left.push(Lw < 2.6 ? Lw : r.fallback);
  }
}
const sideAt = (arr, r, t) => arr[Math.max(0, Math.min(arr.length - 1, Math.round((t - r.t0) / DT)))];
const runFrame = (r, x, y) => { const dx = x - r.a[0], dy = y - r.a[1]; return [dx * r.u[0] + dy * r.u[1], dx * r.n[0] + dy * r.n[1]]; };
const runPt = (r, t, o) => [r.a[0] + r.u[0] * t + r.n[0] * o, r.a[1] + r.u[1] * t + r.n[1] * o];
// Height above the plaza of the upper stairs at a campus point (null off them); slack widens
function upperRel(x, y, slack = 0) {
  let h = null;
  for (const r of RUNS) {
    const [t, o] = runFrame(r, x, y);
    const end = r.L + (r.ext || 0);
    if (t < r.t0 - slack || t > end + slack) continue;
    const tc = Math.max(r.t0, Math.min(end, t));
    if (o < -sideAt(r.left, r, tc) - slack || o > sideAt(r.right, r, tc) + slack) continue;
    const v = runRel(r, tc);
    if (h == null || v < h) h = v;
  }
  return h;
}
// Footprint of each run (keeping trees off)
const runOutline = (r, m = 0.8) => {
  const pts = [];
  for (let t = r.t0; t <= r.L + 1e-6; t += 1) pts.push(runPt(r, t, sideAt(r.right, r, t) + m));
  for (let t = r.L; t >= r.t0 - 1e-6; t -= 1) pts.push(runPt(r, t, -sideAt(r.left, r, t) - m));
  return pts;
};

export function planHotchkissStairs(world) {
  const h0 = heightAtCampus(...P(-3, 4)); // the plaza
  { // the last flight lands on the terrace in front of Hotchkiss, as high as the ground there
    const g = RUNS[1], top = Math.max(7.6, Math.min(9.4, heightAtCampus(...g.b) - h0));
    g.knots[g.knots.length - 1][1] = top;
    // the last two flights, from that landing up to the pavement along Hotchkiss's front
    const at = [LAST.b[0] + LAST.u[0] * 0.8, LAST.b[1] + LAST.u[1] * 0.8];
    const end = Math.max(top + 2.4, Math.min(top + 4.6, heightAtCampus(...at) - h0));
    const n1 = 10, n2 = 11, mid = top + ((end - top) * n1) / (n1 + n2), L = LAST.L;
    LAST.knots = [[LAST.t0, top], [0.3, top], [3.8, mid, n1], [4.8, mid], [L - 0.35, end, n2]];
  }
  // Carve the 2 m ground down under the stairs and a band past each wall, so it can't poke
  // through the steps (the walls and the ivy bank behind them cover the band)
  const box = outline().concat([P(-1, -3.5), P(TOP + 1, 1), P(TOP + 1, 7.5), P(4, 9.5)]);
  const xs = box.map((p) => p[0]), ys = box.map((p) => p[1]);
  const orig = new Map();
  capGround(Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) + 3, Math.max(...ys) + 3, (x, y, h) => {
    const [s, w] = toSW(x, y);
    if (s < -1.2 || s > TOP + 0.6) return null;
    if (s < sA(Math.min(w, 10.4)) + 0.3) return null; // the plaza in front
    const lo = wN(s) - 2.6, hi = wS(s) + 2.6;
    if (w < lo || w > hi) return null;
    if (!orig.has(`${x},${y}`)) orig.set(`${x},${y}`, h);
    // the lowest step within a grid cell of the node: the ground between two nodes is a straight
    // slope, so a node at a higher step would lift it through the steps below
    const sc = Math.max(s - 2.1, sA(w)), wc = Math.min(Math.max(w, wN(s)), wS(s));
    return h0 + Math.min(rel(Math.max(s, sA(w)), wc), rel(sc, Math.min(Math.max(w, wN(sc)), wS(sc)))) - 0.06;
  });
  // ... and under the upper runs, the same way
  const ub = RUNS.flatMap((r) => runOutline(r, 3));
  const uxs = ub.map((p) => p[0]), uys = ub.map((p) => p[1]);
  capGround(Math.min(...uxs), Math.min(...uys), Math.max(...uxs), Math.max(...uys), (x, y, h) => {
    let v = upperRel(x, y, 2.6);
    if (v == null) return null;
    for (const r of RUNS) { // the lowest step a grid cell back down the run (as above)
      const [t, o] = runFrame(r, x, y);
      // (not past the top of the last run, where the pavement meets the top step)
      if (t >= r.t0 - 2.6 && t <= (r === LAST ? r.L : r.L + 2.6) && Math.abs(o) < 5) v = Math.min(v, runRel(r, Math.max(r.t0, t - 2.1)));
    }
    if (!orig.has(`${x},${y}`)) orig.set(`${x},${y}`, h);
    return h0 + v - 0.06;
  });
  // Walking on them
  addSurface(Math.min(...xs, ...uxs), Math.min(...ys, ...uys), Math.max(...xs, ...uxs), Math.max(...ys, ...uys), (x, y) => {
    const [s, w] = toSW(x, y);
    if (inside(s, w)) return h0 + rel(s, w);
    const v = upperRel(x, y);
    return v == null ? null : h0 + v;
  });

  // The plaza: from the bollards and the lot's curb to the hedge and the foot of the stairs
  const plaza = [[-57.0, -37.2], [-50.9, -37.85], [-51.2, -39.5], [-38, -41.95], [-38, -47.3], [-48.9, -46.75]];
  for (let w = 10.4; w >= -0.4; w -= 0.5) plaza.push(P(sA(w) + 0.05, w));
  plaza.push(P(-1.7, -0.4), P(-1.7, -1.4));
  world.stairs = {
    h0,
    plaza,
    // The walk on along the lot's south curb to the east end (the traced walk leaves a strip);
    // its north edge tucks under the lot
    walk: [[-38.5, -39.6], [13.1, -49.2], [13.1, -55], [8, -54], [4, -53], [0, -52.5], [-4.5, -51], [-12, -50], [-20, -48], [-28, -46.8], [-38.5, -47.3]],
    // Asphalt from the drive by the guard shack down to the bollards
    asphalt: [[-62, -25.6], [-48.0, -28.6], [-49.6, -37.9], [-57.2, -37.2], [-60.5, -34.5], [-62.5, -30]],
    // Asphalt between Placerita and the drive east of the grass strip's tip (by the tree), so
    // the crossing runs over pavement from curb to curb, as in the aerial photo
    apron: [[-57.3, -14.2], [-48.0, -16.4], [-50.9, -24.2], [-56.7, -21.0]],
    terrace: TERRACE,
    keepClear: [outline(), ...RUNS.map((r) => runOutline(r)), TERRACE, [[-60.2, -35.8], [-56.6, -36.4], [-56.8, -39.3], [-58.4, -40.6], [-60.8, -38.5]]],
  };
  world.stairs.keepClear.push(world.stairs.apron);
  // The striped crossing from Placerita's north curb to the bollards: two side lines and
  // bars across, 6 m wide
  const b0 = [-53.6, -37.3], b1 = [-51.5, -4.0];
  const L = Math.hypot(b1[0] - b0[0], b1[1] - b0[1]), tx = (b1[0] - b0[0]) / L, ty = (b1[1] - b0[1]) / L;
  const paint = [];
  for (const side of [-1, 1]) paint.push([(b0[0] + b1[0]) / 2 + ty * side * 2.85, (b0[1] + b1[1]) / 2 - tx * side * 2.85, tx, ty, L - 0.6, 0.3]);
  for (let t = 1.0; t < L - 0.4; t += 1.3) paint.push([b0[0] + tx * t, b0[1] + ty * t, -ty, tx, 5.7, 0.45]);
  world.stairs.paint = paint;
  world.stairs.orig = orig;
}

// Text on a navy panel (the PRIVATE RESIDENCES sign) or a banner
function panelTexture(draw, w = 256, h = 384) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function shield(ctx, cx, cy, s, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(cx - s, cy - s); ctx.lineTo(cx + s, cy - s); ctx.lineTo(cx + s, cy + s * 0.2);
  ctx.quadraticCurveTo(cx + s * 0.9, cy + s * 1.05, cx, cy + s * 1.35);
  ctx.quadraticCurveTo(cx - s * 0.9, cy + s * 1.05, cx - s, cy + s * 0.2);
  ctx.closePath(); ctx.fill();
}
const NAVY = '#1f2c4f', GOLD = '#c9a227';
const crestBanner = () => panelTexture((ctx, w, h) => {
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, w, h);
  shield(ctx, w / 2, h * 0.42, 62, GOLD);
  shield(ctx, w / 2, h * 0.42, 50, NAVY);
  ctx.fillStyle = GOLD; ctx.font = 'bold 44px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('100', w / 2, h * 0.44);
});
const hundredBanner = () => panelTexture((ctx, w, h) => {
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#f2f0ea'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.arc(w / 2, h * 0.42, 86, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(w / 2, h * 0.42, 72, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#f2f0ea'; ctx.font = 'bold 74px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('100', w / 2, h * 0.43);
  ctx.font = 'bold 20px Arial, sans-serif'; ctx.fillText('1927 · 2027', w / 2, h * 0.75);
});
const residencesSign = () => panelTexture((ctx, w, h) => {
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d8d4c8'; ctx.lineWidth = 6; ctx.strokeRect(8, 8, w - 16, h - 16);
  shield(ctx, w / 2, 92, 34, '#f2f0ea');
  ctx.fillStyle = '#f2f0ea'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px Arial, sans-serif';
  ctx.fillText('PRIVATE', w / 2, 200); ctx.fillText('RESIDENCES', w / 2, 240, w - 30);
  ctx.font = '19px Arial, sans-serif';
  ctx.fillText('Residents & guests only', w / 2, 300, w - 30);
}, 256, 360);
const directoryFace = () => panelTexture((ctx, w, h) => {
  ctx.fillStyle = '#f6f5f1'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = NAVY; ctx.fillRect(0, 0, 10, h);
  // a little campus map: lots, buildings, walks
  ctx.fillStyle = '#d9dee6'; ctx.fillRect(28, 28, w - 56, h * 0.5);
  ctx.fillStyle = '#7d8896';
  for (const [x, y, bw, bh] of [[40, 50, 50, 30], [110, 44, 36, 60], [160, 90, 60, 26], [60, 120, 40, 50], [150, 150, 70, 30]]) ctx.fillRect(x, y, bw, bh);
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(30, 110); ctx.lineTo(220, 130); ctx.stroke();
  ctx.fillStyle = '#c4342b'; ctx.beginPath(); ctx.arc(120, 140, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = NAVY; ctx.font = 'bold 30px Arial, sans-serif'; ctx.textAlign = 'left'; ctx.fillText('Directory', 30, h * 0.62);
  ctx.fillStyle = '#6a7180';
  for (let k = 0; k < 9; k++) ctx.fillRect(30 + (k % 2) * 105, h * 0.68 + Math.floor(k / 2) * 18, 90, 6);
}, 256, 400);

export function buildHotchkissStairs(world, boxes) {
  const st = world.stairs;
  if (!st) return;
  const { h0 } = st;
  const scene = world.scene, colliders = world.colliders, shadows = !world.lowSpec;
  const A = Math.atan2(U[1], U[0]); // boxes' local x runs up the stairs
  const CONC = 0xbab3a5, CAP = 0xd8ccb2, BLACK = 0x1b1b1b;
  const stoneMat = new THREE.MeshLambertMaterial({ map: stoneTexture() });
  const g = (s, w) => heightAtCampus(...P(s, w));
  // A box between two campus points (its length along them), y0..y1 high, d thick
  const between = (color, p, q, y0, y1, d) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    boxes.add(color, (p[0] + q[0]) / 2, (y0 + y1) / 2, -(p[1] + q[1]) / 2, L, y1 - y0, d, Math.atan2(q[1] - p[1], q[0] - p[0]));
  };
  const stoneBetween = (p, q, y0, y1, d) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const m = stoneBox(L, y1 - y0, d, stoneMat);
    m.position.set((p[0] + q[0]) / 2, (y0 + y1) / 2, -(p[1] + q[1]) / 2);
    m.rotation.y = Math.atan2(q[1] - p[1], q[0] - p[0]); m.castShadow = shadows;
    scene.add(m);
  };
  const stoneAt = (x, y, sx, sz, y0, y1, ry = A) => {
    const m = stoneBox(sx, y1 - y0, sz, stoneMat);
    m.position.set(x, (y0 + y1) / 2, -y); m.rotation.y = ry; m.castShadow = shadows;
    scene.add(m);
  };
  const wallPoly = (pts, kind, top) => colliders.addPoly(pts.map(([x, y]) => [x, -y]), kind, top);

  // ---- the steps: each tread a solid block from below the ground up to its top ----
  const bottom = h0 - 0.35;
  // a curved tread between front(w) and front(w) + depth, cut to the walls, in 0.5 m pieces
  const curved = (front, depth, top) => {
    const ws = [];
    for (let w = -0.6; w <= 10.6; w += 0.5) ws.push(w);
    for (let i = 0; i < ws.length - 1; i++) {
      const wa = ws[i], wb = ws[i + 1], wm = (wa + wb) / 2, sm = front(wm) + depth / 2;
      const lo = Math.max(wa, wN(sm)), hi = Math.min(wb, wS(sm));
      if (hi - lo < 0.05) continue;
      const f0 = P(front(lo), lo), f1 = P(front(hi), hi), k0 = P(front(lo) + depth, lo), k1 = P(front(hi) + depth, hi);
      const c = [(f0[0] + f1[0] + k0[0] + k1[0]) / 4, (f0[1] + f1[1] + k0[1] + k1[1]) / 4];
      const ax = (k0[0] + k1[0] - f0[0] - f1[0]) / 2, ay = (k0[1] + k1[1] - f0[1] - f1[1]) / 2;
      boxes.add(CONC, c[0], (bottom + top) / 2, -c[1], Math.hypot(ax, ay), top - bottom, Math.hypot(f1[0] - f0[0], f1[1] - f0[1]) + 0.03, Math.atan2(ay, ax));
    }
  };
  curved(sA, TREAD, h0 + LA / 2);
  curved((w) => sA(w) + TREAD, sB(4) - sA(4) - TREAD, h0 + LA); // the first landing, out to sB
  curved(sB, TREAD, h0 + (LA + LB) / 2);
  curved((w) => sB(w) + TREAD, 0.6, h0 + LB);
  // straight runs: the landing, the flights, the long landing, the top
  // (a little wider than the stairs where the walls slant: the walls hide the overlap)
  const run = (s0, s1, top) => {
    const sm = (s0 + s1) / 2, lo = Math.min(wN(s0), wN(s1)), hi = Math.max(wS(s0), wS(s1));
    const [x, y] = P(sm, (lo + hi) / 2);
    boxes.add(CONC, x, (bottom + top) / 2, -y, s1 - s0 + 0.02, top - bottom, hi - lo, A);
  };
  // the landing between the fan and the flight (from the fan's back edge on)
  for (let s = sB(4) + TREAD + 0.4; s < C0 - 0.01; s += 0.4) run(s, Math.min(C0, s + 0.4), h0 + LB);
  const flight = (s0, s1, n, from, to) => { for (let k = 0; k < n; k++) run(s0 + ((s1 - s0) * k) / n, s0 + ((s1 - s0) * (k + 1)) / n, h0 + from + ((to - from) * (k + 1)) / n); };
  flight(C0, C1, CN, LB, LC);
  for (let s = C1; s < D0 - 0.01; s += 1.1) run(s, Math.min(D0, s + 1.1), h0 + LC);
  flight(D0, D1, DN, LC, LD);
  run(D1, TOP, h0 + LD);

  // ---- the walls, stepping up with the stairs, with pale caps ----
  const wall = (edge, out, s0, s1, extra, thick) => {
    const pts = [];
    for (let s = s0; s < s1 - 0.01; s += 1.3) pts.push(s);
    pts.push(s1);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const p = P(a, edge(a) + (out * thick) / 2), q = P(b, edge(b) + (out * thick) / 2);
      const lvl = h0 + Math.max(rel(b - 0.05, edge(b) - out * 0.3), rel(a, edge(a) - out * 0.3));
      const top = lvl + extra;
      const lo = Math.min(g(a, edge(a) + out * thick), g(b, edge(b) + out * thick), h0 + rel(a, edge(a) - out * 0.3)) - 0.4;
      stoneBetween(p, q, lo, top, thick);
      between(CAP, p, q, top, top + 0.09, thick + 0.1);
      const pa = P(a, edge(a)), pb = P(b, edge(b)), qa = P(a, edge(a) + out * thick), qb = P(b, edge(b) + out * thick);
      wallPoly([pa, pb, qb, qa], 'wall', top + 0.1);
    }
  };
  wall(wN, -1, -0.75, TOP, 1.05, 0.6);
  wall((s) => wS(s), 1, C0 + 0.45, TOP, 0.75, 0.5);
  // the ivy bank behind each wall, back up to the hill the LiDAR saw, over the carved band
  {
    const ivy = new THREE.MeshLambertMaterial({ color: 0x3f5f2e, side: THREE.DoubleSide });
    const pos = [];
    const orig = (x, y) => {
      // the hill's height before the carve, from the uncarved nodes around
      let best = null;
      for (const [k, h] of st.orig) { const [nx, ny] = k.split(',').map(Number); const d = Math.hypot(nx - x, ny - y); if (d < 2.9 && (!best || d < best.d)) best = { d, h }; }
      return best ? best.h : heightAtCampus(x, y);
    };
    const bank = (edge, out, s0, s1, extra, thick) => {
      const ss = [];
      for (let s = s0; s <= s1 + 0.01; s += 0.65) ss.push(Math.min(s, s1));
      const rows = ss.map((s) => {
        const top = h0 + rel(s, edge(s) - out * 0.3) + extra;
        const row = [];
        for (const d of [thick, thick + 0.9, thick + 1.9, thick + 3.0]) {
          const [x, y] = P(s, edge(s) + out * d);
          const h = d === thick ? Math.min(top - 0.02, orig(x, y)) : orig(x, y);
          row.push([x, Math.max(h, heightAtCampus(x, y)) + 0.03, -y]);
        }
        return row;
      });
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < 3; j++) {
        const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j + 1], d = rows[i + 1][j];
        pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
    };
    bank(wN, -1, -0.2, TOP, 1.05, 0.6);
    bank((s) => wS(s), 1, C0 + 0.45, TOP, 0.75, 0.5);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, ivy); m.receiveShadow = true;
    scene.add(m);
  }

  // ---- piers, lanterns and banners ----
  const lantern = (x, y, base, post = 1.25) => {
    boxes.add(BLACK, x, base + post / 2, -y, 0.11, post, 0.11, A);
    boxes.add(BLACK, x, base + post + 0.03, -y, 0.3, 0.06, 0.3, A);
    boxes.add(0xf1e6c8, x, base + post + 0.27, -y, 0.24, 0.42, 0.24, A);
    for (const d of [-0.12, 0.12]) for (const e of [-0.12, 0.12]) {
      const [px, py] = [x + U[0] * d + N[0] * e, y + U[1] * d + N[1] * e];
      boxes.add(BLACK, px, base + post + 0.27, -py, 0.035, 0.46, 0.035, A);
    }
    const roof = new THREE.Mesh(GEOM.cone4, mat(BLACK, { flatShading: true }));
    roof.scale.set(0.42, 0.16, 0.42); roof.rotation.y = A + Math.PI / 4; roof.position.set(x, base + post + 0.58, -y);
    scene.add(roof);
  };
  // A plane's front faces campus direction (nx, ny) when turned this much
  const facing = (nx, ny) => Math.atan2(nx, -ny);
  const banner = (x, y, base, tex) => {
    // an arm off the post, sideways, with the banner hanging under it facing down the stairs
    boxes.add(BLACK, x + N[0] * 0.3, base + 1.07, -(y + N[1] * 0.3), 0.6, 0.04, 0.04, Math.atan2(N[1], N[0]));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.76), new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
    m.position.set(x + N[0] * 0.34, base + 0.66, -(y + N[1] * 0.34));
    m.rotation.y = facing(-U[0], -U[1]);
    scene.add(m);
  };
  const pier = (s, w, height, tex, sign) => {
    const [x, y] = P(s, w), gp = Math.min(g(s, w), h0 + rel(s, w));
    const top = h0 + height;
    stoneAt(x, y, 0.95, 0.95, gp - 0.3, top);
    boxes.add(CAP, x, top + 0.06, -y, 1.08, 0.12, 1.08, A);
    lantern(x, y, top + 0.12);
    if (tex) banner(x, y, top + 0.12, tex);
    if (sign) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.5), new THREE.MeshLambertMaterial({ map: residencesSign() }));
      m.position.set(x + N[0] * 0.485, top - 0.45, -(y + N[1] * 0.485));
      m.rotation.y = facing(N[0], N[1]);
      scene.add(m);
    }
    colliders.addCircle(x, -y, 0.62, 'pier', top + 1.6);
  };
  pier(-1.2, -0.85, 1.65, crestBanner(), true);
  pier(C0, wS(C0) + 0.5, LB + 0.95, hundredBanner(), false);
  // lanterns along the walls, higher up
  for (const s of [C1 + 0.2, TOP - 0.3]) { const [x, y] = P(s, wN(s) - 0.3); lantern(x, y, h0 + rel(s, wN(s) + 0.3) + 1.05 + 0.09); }
  { const s = 10.0, [x, y] = P(s, wS(s) + 0.25); lantern(x, y, h0 + rel(s, wS(s) - 0.3) + 0.75 + 0.09); }

  // ---- black pipe handrails: along the north wall, down the fan, up the middle ----
  const rail = (wf, s0, s1, step = 0.5) => {
    let prev = null;
    let lastPost = -9;
    for (let s = s0; s <= s1 + 1e-6; s += step) {
      const w = wf(s), [x, y] = P(s, w), hy = h0 + railRel(s, w) + 0.9;
      if (prev) {
        const L = Math.hypot(x - prev.p[0], y - prev.p[1]);
        boxes.add(BLACK, (x + prev.p[0]) / 2, (hy + prev.h) / 2, -(y + prev.p[1]) / 2, Math.hypot(L, hy - prev.h), 0.05, 0.05, Math.atan2(y - prev.p[1], x - prev.p[0]), Math.atan2(hy - prev.h, L));
      }
      if (s - lastPost >= 1.45 || s + step > s1 + 1e-6) {
        const fy = h0 + rel(s, w);
        boxes.add(BLACK, x, (fy + hy) / 2, -y, 0.05, hy - fy, 0.05, A);
        lastPost = s;
      }
      prev = { p: [x, y], h: hy };
    }
  };
  rail((s) => wN(s) + 0.2, 0.2, TOP - 0.2);
  rail(() => 3.0, sA(3.0) + 0.15, C0 + 0.3);
  rail(() => 6.4, sA(6.4) + 0.15, sB(6.4) + 1.0);
  rail((s) => (wN(s) + wS(s)) / 2, C0 - 0.3, TOP - 0.2);

  // ---- the upper runs: steps cut to the walls, then the walls, banks, rails and lanterns ----
  {
    const pos = [];
    const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    // A slab between t0 and t1 at top, cut to the walls, with its front (riser) and sides
    const slab = (r, t0, t1, top) => {
      const lo = top - 1.3;
      const c = (t, side) => { const o = side > 0 ? sideAt(r.right, r, t) + 0.1 : -sideAt(r.left, r, t) - 0.1; const [x, y] = runPt(r, t, o); return [x, y]; };
      const a0 = c(t0, -1), b0 = c(t0, 1), a1 = c(t1, -1), b1 = c(t1, 1);
      const v = ([x, y], h) => [x, h, -y];
      quad(v(a0, top), v(b0, top), v(b1, top), v(a1, top)); // the tread
      quad(v(a0, lo), v(b0, lo), v(b0, top), v(a0, top)); // the riser
      quad(v(b1, lo), v(a1, lo), v(a1, top), v(b1, top));
      quad(v(b0, lo), v(b1, lo), v(b1, top), v(b0, top));
      quad(v(a1, lo), v(a0, lo), v(a0, top), v(a1, top));
    };
    for (const r of RUNS) {
      const k = r.knots;
      for (let i = 1; i < k.length; i++) {
        const [ta, ha] = k[i - 1], [tb, hb, n] = k[i];
        if (!n) { slab(r, ta, tb, h0 + hb); continue; }
        for (let j = 0; j < n; j++) slab(r, ta + ((tb - ta) * j) / n, ta + ((tb - ta) * (j + 1)) / n, h0 + ha + ((hb - ha) * (j + 1)) / n);
      }
      const [tl, hl] = k[k.length - 1];
      if (r.L + (r.ext || 0) > tl) slab(r, tl, r.L + (r.ext || 0), h0 + hl);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: CONC, side: THREE.DoubleSide }));
    m.receiveShadow = true; m.castShadow = shadows;
    scene.add(m);

    // Walls along both center lines: stepping pieces about 1.2 m long, 0.95 m above the steps
    // beside them, with caps; the ivy bank behind, out to the hill as the LiDAR had it
    const ivyPos = [];
    const orig = (x, y) => {
      let best = null;
      for (const [k, h] of st.orig) { const [nx, ny] = k.split(',').map(Number); const d = Math.hypot(nx - x, ny - y); if (d < 2.9 && (!best || d < best.d)) best = { d, h }; }
      return best ? best.h : heightAtCampus(x, y);
    };
    const T = 0.45;
    const upperWall = (line) => {
      const pts = [line[0]];
      for (let i = 1; i < line.length; i++) {
        const [px, py] = line[i - 1], [qx, qy] = line[i], L = Math.hypot(qx - px, qy - py), n = Math.max(1, Math.ceil(L / 1.2));
        for (let j = 1; j <= n; j++) pts.push([px + ((qx - px) * j) / n, py + ((qy - py) * j) / n]);
      }
      let prevRow = null;
      for (let i = 0; i < pts.length - 1; i++) {
        const p = pts[i], q = pts[i + 1], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (L < 0.05) continue;
        const ex = (q[0] - p[0]) / L, ey = (q[1] - p[1]) / L;
        // which side the steps are on
        const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        let into = null, lvl = null;
        for (const sg of [1, -1]) {
          const ix = mid[0] - ey * sg * 0.7, iy = mid[1] + ex * sg * 0.7;
          let v = upperRel(ix, iy);
          if (v == null) { const [ss, ww] = toSW(ix, iy); if (inside(ss, ww)) v = rel(ss, ww); }
          if (v != null) {
            const a = upperRel(p[0] - ey * sg * 0.7, p[1] + ex * sg * 0.7, 0.3), b = upperRel(q[0] - ey * sg * 0.7, q[1] + ex * sg * 0.7, 0.3);
            const hv = Math.max(v, a ?? v, b ?? v);
            if (lvl == null || hv > lvl) { lvl = hv; into = sg; }
          }
        }
        if (into == null) { prevRow = null; continue; }
        const top = h0 + lvl + 0.95;
        const ox = ey * into, oy = -ex * into; // outward (away from the steps)
        const gOut = Math.min(heightAtCampus(mid[0] + ox * 0.5, mid[1] + oy * 0.5), h0 + lvl);
        stoneBetween(p, q, gOut - 0.4, top, T);
        between(CAP, p, q, top, top + 0.09, T + 0.1);
        const h = T / 2;
        wallPoly([[p[0] - ox * h, p[1] - oy * h], [q[0] - ox * h, q[1] - oy * h], [q[0] + ox * h, q[1] + oy * h], [p[0] + ox * h, p[1] + oy * h]], 'wall', top + 0.1);
        // ivy bank: rows out from the wall's back at p and q
        const row = (c) => [T / 2, T / 2 + 0.9, T / 2 + 1.9, T / 2 + 3.0].map((d, j) => {
          const x = c[0] + ox * d, y = c[1] + oy * d;
          const hh = j === 0 ? Math.min(top - 0.02, orig(x, y)) : orig(x, y);
          return [x, Math.max(hh, heightAtCampus(x, y)) + 0.03, -y];
        });
        const ra = prevRow || row(p), rb = row(q);
        for (let j = 0; j < 3; j++) ivyPos.push(...ra[j], ...ra[j + 1], ...rb[j + 1], ...ra[j], ...rb[j + 1], ...rb[j]);
        prevRow = rb;
      }
    };
    upperWall(WALL_E);
    upperWall(WALL_W);
    for (const w of LAST.walls) upperWall(w);
    const ig = new THREE.BufferGeometry();
    ig.setAttribute('position', new THREE.Float32BufferAttribute(ivyPos, 3));
    ig.computeVertexNormals();
    const im = new THREE.Mesh(ig, new THREE.MeshLambertMaterial({ color: 0x3f5f2e, side: THREE.DoubleSide }));
    im.receiveShadow = true;
    scene.add(im);

    // Handrails up the middle of every flight, and lanterns on the walls at the landings
    const runRailLine = (r, t0, t1) => {
      let prev = null, lastPost = -9;
      for (let t = t0; t <= t1 + 1e-6; t += 0.5) {
        const [x, y] = runPt(r, t, 0), hy = h0 + runRail(r, t) + 0.9;
        if (prev) {
          const L = Math.hypot(x - prev.p[0], y - prev.p[1]);
          boxes.add(BLACK, (x + prev.p[0]) / 2, (hy + prev.h) / 2, -(y + prev.p[1]) / 2, Math.hypot(L, hy - prev.h), 0.05, 0.05, Math.atan2(y - prev.p[1], x - prev.p[0]), Math.atan2(hy - prev.h, L));
        }
        if (t - lastPost >= 1.45 || t + 0.5 > t1 + 1e-6) {
          const fy = h0 + runRel(r, t);
          boxes.add(BLACK, x, (fy + hy) / 2, -y, 0.05, hy - fy, 0.05, Math.atan2(r.u[1], r.u[0]));
          lastPost = t;
        }
        prev = { p: [x, y], h: hy };
      }
    };
    for (const r of RUNS) {
      const k = r.knots;
      for (let i = 1; i < k.length; i++) if (k[i][2]) runRailLine(r, k[i - 1][0] - 0.4, k[i][0] + 0.4);
    }
    const wallLantern = (x, y) => {
      const v = upperRel(x, y, 1.2);
      if (v != null) lantern(x, y, h0 + v + 0.95 + 0.09);
    };
    for (const [x, y] of [[-64.9, -66.0], [-63.6, -60.0], [-68.9, -63.0], [-74.3, -62.0], [-76.6, -65.2], [-80.3, -59.6], [-80.3, -64.4]]) wallLantern(x, y);
    // and on the last run's walls at its landing and at the top
    for (const t of [4.3, LAST.L - 0.3]) for (const w of LAST.walls) {
      const [x, y] = runPt(LAST, t, runFrame(LAST, ...w[0])[1]);
      lantern(x, y, h0 + runRel(LAST, t) + 0.95 + 0.09);
    }
  }

  // ---- bollards where the crossing meets the plaza ----
  for (const [x, y] of [[-55.35, -37.39], [-53.6, -37.5], [-51.85, -37.61]]) {
    const gb = heightAtCampus(x, y);
    stoneAt(x, y, 0.55, 0.55, gb - 0.1, gb + 0.82, Math.atan2(1, 0.06));
    boxes.add(0x6b6157, x, gb + 0.85, -y, 0.57, 0.06, 0.57, Math.atan2(1, 0.06));
    colliders.addCircle(x, -y, 0.38, 'bollard', gb + 0.9);
  }

  // ---- hedges along the plaza's south edge and up beside the fan ----
  {
    const hedge = [];
    const line = (p, q) => {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(L / 0.7);
      for (let k = 0; k <= n; k++) hedge.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]);
    };
    line(P(-0.3, 10.85), P(C0 - 0.4, wS(C0 - 0.4) + 0.5));
    line([-48.6, -47.35], [-41.5, -47.95]);
    let seed = 5;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const [x, y] of hedge) {
      const m = new THREE.Mesh(GEOM.sphere, mat(rnd() < 0.5 ? 0x3e5a2f : 0x4a6a36));
      const r = 0.55 + rnd() * 0.15;
      m.scale.set(r * 1.25, r * 0.95, r * 1.25);
      m.position.set(x, heightAtCampus(x, y) + 0.45, -y); m.rotation.y = rnd() * 3; m.castShadow = shadows;
      scene.add(m);
      if (rnd() < 0.5) { // white flowers
        const f = new THREE.Mesh(GEOM.sphere, mat(0xeeeee6)); f.scale.setScalar(0.12);
        f.position.set(x + (rnd() - 0.5) * 0.6, heightAtCampus(x, y) + 0.85, -y + (rnd() - 0.5) * 0.6); scene.add(f);
      }
      colliders.addCircle(x, -y, 0.5, 'hedge', heightAtCampus(x, y) + 1);
    }
  }

  // ---- the bed of boulders and shrubs between the north pier and the drive ----
  {
    const curb = [[-60.0, -35.9], [-56.9, -36.5]];
    between(0xb9b3a8, curb[0], curb[1], heightAtCampus(-58.4, -36.2) - 0.05, heightAtCampus(-58.4, -36.2) + 0.16, 0.2);
    boxes.add(0x6b5440, -58.6, heightAtCampus(-58.6, -38) + 0.04, 38, 2.6, 0.08, 2.8, 0.2);
    const rocks = [[-58.0, -37.2, 0.45], [-58.7, -37.0, 0.35], [-59.3, -37.6, 0.5], [-57.6, -37.9, 0.3], [-59.9, -36.8, 0.38]];
    for (const [x, y, r] of rocks) {
      const m = new THREE.Mesh(GEOM.sphere, mat(0xc8b48e, { flatShading: true }));
      m.scale.set(r * 1.3, r * 0.75, r); m.position.set(x, heightAtCampus(x, y) + r * 0.25, -y); m.rotation.y = x * 7;
      m.castShadow = shadows; scene.add(m);
    }
    for (const [x, y, r, c] of [[-59.0, -38.6, 0.6, 0x5b7a40], [-60.3, -37.8, 0.75, 0x6b8a4a], [-58.0, -38.5, 0.45, 0x8a9c5a]]) {
      const m = new THREE.Mesh(GEOM.sphere, mat(c)); m.scale.set(r * 1.2, r, r * 1.2); m.position.set(x, heightAtCampus(x, y) + r * 0.6, -y);
      m.castShadow = shadows; scene.add(m);
    }
  }

  // ---- along the walk: a pier with a lantern and banner, a trash can, the directory ----
  {
    const [x, y] = [-37.2, -47.9], gp = heightAtCampus(x, y);
    stoneAt(x, y, 0.75, 0.75, gp - 0.1, gp + 1.05, 0.2);
    boxes.add(0xd8ccb2, x, gp + 1.1, -y, 0.86, 0.1, 0.86, 0.2);
    lantern(x, y, gp + 1.15);
    banner(x, y, gp + 1.15, hundredBanner());
    colliders.addCircle(x, -y, 0.5, 'pier', gp + 2.8);
  }
  {
    const [x, y] = [-35.9, -47.7], gc = heightAtCampus(x, y);
    const body = new THREE.Mesh(GEOM.cyl, mat(0x1e1e1e)); body.scale.set(0.62, 0.95, 0.62); body.position.set(x, gc + 0.48, -y); body.castShadow = shadows; scene.add(body);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; boxes.add(0x2c2c2c, x + Math.cos(a) * 0.31, gc + 0.5, -(y + Math.sin(a) * 0.31), 0.04, 0.9, 0.06, -a); }
    const dome = new THREE.Mesh(GEOM.sphere, mat(0x1e1e1e)); dome.scale.set(0.66, 0.42, 0.66); dome.position.set(x, gc + 0.98, -y); scene.add(dome);
    colliders.addCircle(x, -y, 0.36, 'can', gc + 1.2);
  }
  {
    const [x, y] = [-29.5, -47.6], gd = heightAtCampus(x, y), fx = 0.5, fy = 0.866; // facing the walk
    const face = facing(fx, fy), along = Math.atan2(-fx, fy);
    stoneAt(x, y, 0.7, 0.42, gd - 0.1, gd + 1.0, along);
    boxes.add(NAVY_HEX, x, gd + 1.75, -y, 0.82, 1.5, 0.12, along);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.12), new THREE.MeshLambertMaterial({ map: directoryFace() }));
    m.position.set(x + fx * 0.07, gd + 1.75, -(y + fy * 0.07));
    m.rotation.y = face;
    scene.add(m);
    colliders.addCircle(x, -y, 0.45, 'sign', gd + 2.6);
  }
}
const NAVY_HEX = 0x1f2c4f;
