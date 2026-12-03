"""Tidy the paving traced from the aerial photo (src/data/walks.js, made by naip_walks.py).

Usage (from the repo root; needs `pip install shapely`):
    node -e "import('./src/data/campus.js').then(({CAMPUS})=>require('fs').writeFileSync('WORK/campus.json',
      JSON.stringify(CAMPUS)))"
    python3 tools/clean_walks.py WORK/campus.json src/data/walks.js

The photo trace is pixel-exact, so on the ground it showed as jagged pale blobs: staircase
edges, spurs, scraps of a few square meters in the middle of the lawn, the stadium's painted
lines and the sand volleyball courts taken for concrete. This rewrites TRACED_PAVING and
TRACED_WALKS in place (OPEN_GROUND is left as it is):
1. Nothing on a sports field, sand court or inside a building.
2. Outlines smoothed: notches under ~1.6 m filled, spurs under ~1.6 m cut, simplified, and
   the corners rounded off.
3. Scraps dropped: pieces under 30 m^2, slivers too thin to walk on, and short walks that
   touch no other pavement or building at either end.
Running it again on its own output changes little.
"""
import sys, json, re
from shapely.geometry import Polygon, LineString, Point, MultiPolygon
from shapely.ops import unary_union

CAMPUS_JSON, WALKS_JS = sys.argv[1], sys.argv[2]
C = json.load(open(CAMPUS_JSON))
src = open(WALKS_JS).read()


def grab(name):
    m = re.search(r'^export const ' + name + r' = (.*);$', src, re.M)
    return json.loads(m.group(1)), m


paving, m_pav = grab('TRACED_PAVING')
walks, m_walk = grab('TRACED_WALKS')

fields = unary_union([Polygon(l['poly']).buffer(0) for l in C['lawns'] if l['kind'] in ('pitch', 'court', 'turf', 'sand', 'field')])
buildings = unary_union([Polygon(b['poly']).buffer(0) for b in C['buildings']])
paved = unary_union([LineString(r['pts']).buffer(r['width'] / 2) for r in C['roads'] if r['kind'] not in ('trail', 'path')] +
                    [Polygon(l['poly']).buffer(0) for l in C['lots']])
keep_out = unary_union([fields.buffer(0.5), buildings])

R = 0.8  # smoothing radius (m)
MIN_AREA = 30
MIN_HOLE = 4

# ---- outlines
pieces = []
for t in paving:
    p = Polygon(t['poly'], t.get('holes') or []).buffer(0)
    p = p.difference(keep_out)
    # closing (fill notches), then opening (cut spurs and slivers)
    p = p.buffer(R, join_style=1).buffer(-2 * R, join_style=1).buffer(R, join_style=1)
    p = p.simplify(0.6, preserve_topology=True)
    parts = list(p.geoms) if isinstance(p, MultiPolygon) else [p] if p.geom_type == 'Polygon' else []
    for q in parts:
        if q.is_empty or q.area < MIN_AREA:
            continue
        pieces.append(q)


def ring(r):
    # Chaikin corner cutting (twice): the photo's wobble becomes a gentle curve
    pts = list(r.coords)[:-1]
    for _ in range(2):
        n = len(pts)
        nxt = []
        for i in range(n):
            (ax, ay), (bx, by) = pts[i], pts[(i + 1) % n]
            nxt += [(0.75 * ax + 0.25 * bx, 0.75 * ay + 0.25 * by), (0.25 * ax + 0.75 * bx, 0.25 * ay + 0.75 * by)]
        pts = nxt
    out = []
    for x, y in pts:
        q = [round(x, 1), round(y, 1)]
        if not out or q != out[-1]:
            out.append(q)
    return out


out_pav = []
for q in pieces:
    item = {'poly': ring(q.exterior)}
    holes = [ring(h) for h in q.interiors if Polygon(h).area >= MIN_HOLE]
    if holes:
        item['holes'] = holes
    out_pav.append(item)

# ---- center lines
pav_union = unary_union(pieces) if pieces else Polygon()
lines = []
for w in walks:
    L = LineString(w['pts'])
    for seg in (lambda g: list(g.geoms) if hasattr(g, 'geoms') else [g])(L.difference(keep_out)):
        if seg.geom_type != 'LineString' or seg.length < 3:
            continue
        lines.append((seg, w['width']))

others = lambda i: unary_union([s.buffer(wd / 2) for j, (s, wd) in enumerate(lines) if j != i])
out_walks = []
for i, (seg, wd) in enumerate(lines):
    if seg.length < 10:
        # A short stub has to lead somewhere: pavement, a building or another walk at an end
        near = unary_union([paved, buildings, pav_union, others(i)])
        ends = [Point(seg.coords[0]), Point(seg.coords[-1])]
        if not any(near.distance(e) < wd / 2 + 1.5 for e in ends):
            continue
    out_walks.append({'pts': [[round(x, 1), round(y, 1)] for x, y in seg.coords], 'width': wd})

print(f'paving: {len(paving)} outlines -> {len(out_pav)}; walks: {len(walks)} -> {len(out_walks)}')
sa = sum(Polygon(t['poly'], t.get('holes') or []).buffer(0).area for t in paving)
print(f'paved area {sa:.0f} -> {sum(q.area for q in pieces):.0f} m^2')

new = src[:m_pav.start(1)] + json.dumps(out_pav, separators=(',', ':')) + src[m_pav.end(1):m_walk.start(1)] + \
    json.dumps(out_walks, separators=(',', ':')) + src[m_walk.end(1):]
open(WALKS_JS, 'w').write(new)
