"""Turns the downloaded layers into the compact files the game loads.

Units: decimetres, x to the east and y to the north of ORIGIN. Outlines are delta-encoded.
"""
import heapq, json, math, random, sys
from collections import defaultdict
import pyarrow.parquet as pq
import shapely
from shapely import STRtree, wkb
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import substring

RAW, OUT = sys.argv[1:3]
ORIGIN = (55.10, 51.77)
KX, KY = 111320 * math.cos(math.radians(ORIGIN[1])), 111250
TILE = 400  # metres
AREA = (55.03, 51.738, 55.207, 51.86)
random.seed(56)

def project(g):
    return shapely.transform(g, lambda c: (c - ORIGIN) * (KX, KY))
frame = project(box(*AREA))

def rows(layer, cols):
    t = pq.read_table(f"{RAW}/{layer}.parquet", columns=cols + ["geometry"]).to_pylist()
    for r in t:
        g = project(wkb.loads(r["geometry"]))
        if g.intersects(frame):
            yield r, g

def dm(v): return round(v * 10)
def line(coords):
    out, px, py = [], 0, 0
    for x, y in coords:
        x, y = dm(x), dm(y)
        out += [x - px, y - py]
        px, py = x, y
    return out
def polygons(g):
    if g.geom_type == "Polygon": return [g]
    return [p for p in getattr(g, "geoms", []) if p.geom_type == "Polygon"]
def tile_of(x, y): return (math.floor(x / TILE), math.floor(y / TILE))
def name_of(r): return (r.get("names") or {}).get("primary")
def dump(name, records):
    with open(f"{OUT}/{name}.json", "w", encoding="utf-8") as f:
        f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in records) + "\n]\n")
    print(name, len(records))

# ---------------------------------------------------------------- roads
WIDTH = dict(trunk=15, primary=14, secondary=11, tertiary=9, unclassified=7.5, residential=6.5, living_street=6, service=4.5)
CLASSES = list(WIDTH)
nodes, node_ids, edges, names, name_ids = [], {}, [], [], {}
walks, rails = [], []

def node(key, p):
    if key not in node_ids:
        node_ids[key] = len(nodes)
        nodes.append([dm(p.x), dm(p.y), 0])
    return node_ids[key]

def ranges(rules, wanted):
    out = []
    for r in rules or []:
        if wanted(r): out.append(r["between"] or [0, 1])
    return out

for r, g in rows("segment", ["id", "names", "subtype", "class", "connectors", "road_flags", "level_rules", "access_restrictions"]):
    if g.geom_type != "LineString": continue
    if r["subtype"] == "rail":
        rails.append(line(g.simplify(0.5).coords)); continue
    c = r["class"]
    if c in ("pedestrian", "footway"):
        walks.append([1 if c == "pedestrian" else 0] + line(g.simplify(0.4).coords)); continue
    if c not in WIDTH: continue
    bridges = ranges(r["road_flags"], lambda f: "is_bridge" in (f["values"] or []))
    oneway = 0
    for a in r["access_restrictions"] or []:
        w = a.get("when") or {}
        if a["access_type"] == "denied" and w.get("heading") and not w.get("mode") and not w.get("vehicle"):
            oneway = 1 if w["heading"] == "backward" else 2
    cuts = {round(c["at"], 6): c["connector_id"] for c in r["connectors"] or []}
    for b in bridges:
        for at in b: cuts.setdefault(round(at, 6), f"{r['id']}@{at:.5f}")
    cuts.setdefault(0.0, r["id"] + "@0"); cuts.setdefault(1.0, r["id"] + "@1")
    ats = sorted(cuts)
    label = name_of(r)
    if label and label not in name_ids:
        name_ids[label] = len(names); names.append(label)
    for s, e in zip(ats, ats[1:]):
        part = substring(g, s, e, normalized=True)
        if part.geom_type != "LineString" or part.length < 0.3: continue
        mid = (s + e) / 2
        bridge = any(b[0] <= mid <= b[1] for b in bridges)
        part = part.simplify(0.25)
        a, z = node(cuts[s], Point(part.coords[0])), node(cuts[e], Point(part.coords[-1]))
        edges.append([a, z, CLASSES.index(c), name_ids.get(label, -1), oneway + (4 if bridge else 0), part])

# Bridges are 6 m up; roads leading to them climb at 6 %.
RISE, SLOPE = 6.0, 0.06
graph = defaultdict(list)
for a, z, *_, part in edges:
    graph[a].append((z, part.length)); graph[z].append((a, part.length))
height = {}
queue = [(-RISE, n) for e in edges if e[4] & 4 for n in e[:2]]
heapq.heapify(queue)
while queue:
    h, n = heapq.heappop(queue)
    if height.get(n, 0) >= -h: continue
    height[n] = -h
    for m, length in graph[n]:
        nh = -h - length * SLOPE
        if nh > 0.05 and nh > height.get(m, 0): heapq.heappush(queue, (-nh, m))
for n, h in height.items(): nodes[n][2] = dm(h)
road_union = shapely.buffer([e[5] for e in edges], [WIDTH[CLASSES[e[2]]] / 2 + 0.8 for e in edges])
road_tree = STRtree(road_union)
dump("nodes", nodes)
dump("roads", [e[:5] + line(e[5].coords) for e in edges])
dump("names", names)
dump("walks", walks)
dump("rails", rails)

# ---------------------------------------------------------------- buildings
KIND = dict(house=0, flats=1, public=2, garage=3, church=4)
LOW = {"detached", "house", "shed", "hut", "cabin", "bungalow", "farm"}
GARAGE = {"garages", "garage", "kiosk", "service", "roof", "carport"}
FLATS = {"apartments", "residential", "dormitory"}
tiles, footprints = defaultdict(list), []
for r, g in rows("building", ["class", "height", "num_floors"]):
    for p in polygons(g):
        if p.area < 14: continue
        p = p.simplify(0.4)
        if not p.is_valid or p.is_empty or p.geom_type != "Polygon": continue
        rect = p.minimum_rotated_rectangle
        if rect.geom_type != "Polygon": continue
        xs = list(rect.exterior.coords)
        sides = sorted((math.dist(xs[0], xs[1]), math.dist(xs[1], xs[2])))
        c, floors, tall = r["class"], r["num_floors"], r["height"]
        slab = 9 < sides[0] < 19 and sides[1] > 32
        if c in ("church", "temple", "mosque", "cathedral", "chapel"): kind, h = "church", 9
        elif c in GARAGE or p.area < 40 and c not in LOW: kind, h = "garage", 2.8
        elif c in LOW or c is None and p.area < 230 and not floors: kind, h = "house", 3.2 if p.area < 130 else 4.5
        elif c in FLATS or floors and floors >= 4 or c is None and slab: kind, h = "flats", 15.4
        else: kind, h = "public", 7.5 if p.area < 1500 else 9.5
        if floors: h = floors * 3 + (1 if floors > 2 else 0.4)
        if tall: h = tall
        # A road drawn through a footprint means an archway or stale data: keep the street open.
        center = p.representative_point()
        tiles[tile_of(center.x, center.y)].append([KIND[kind], dm(h)] + line(shapely.geometry.polygon.orient(p).exterior.coords[:-1]))
        footprints.append(p)
built = STRtree(footprints)
dump("buildings", [[*k, *v] for k, v in sorted(tiles.items())])

# ---------------------------------------------------------------- ground
areas = []
def add_area(kind, g, tolerance=1.0):
    for p in polygons(g.intersection(frame.buffer(300)).simplify(tolerance)):
        if p.area > 60: areas.append([kind, line(p.exterior.coords[:-1])] + [line(h.coords[:-1]) for h in p.interiors if Polygon(h).area > 60])
GREEN = {"park", "garden", "grass", "meadow", "allotments", "recreation_ground", "cemetery", "golf_course", "village_green"}
woods, parks, water = [], [], []
for r, g in rows("land_use", ["class"]):
    if r["class"] in GREEN:
        add_area("g", g)
        if r["class"] in ("park", "garden", "cemetery"): parks.append(g)
    elif r["class"] in ("pitch", "stadium", "track"): add_area("p", g)
    elif r["class"] == "pedestrian": add_area("s", g)
for r, g in rows("land", ["class"]):
    if r["class"] in ("wood", "forest", "scrub"): add_area("f", g); woods.append(g)
    elif r["class"] in ("beach", "sand"): add_area("b", g)
for r, g in rows("water", ["class"]):
    if "Polygon" in g.geom_type: water.append(g)
    elif g.geom_type == "LineString" and r["class"] in ("stream", "canal"): water.append(g.buffer(2))
for w in water: add_area("w", w, 0.8)
dump("areas", areas)

# ---------------------------------------------------------------- trees
wet = STRtree(water)
trees = defaultdict(list)
def plant(x, y):
    p = Point(x, y)
    if not frame.contains(p): return
    if len(built.query(p, "dwithin", 1.8)) or len(road_tree.query(p, "intersects")) or len(wet.query(p, "intersects")): return
    trees[tile_of(x, y)] += [dm(x), dm(y)]
def scatter(shape, per_ha, cap):
    shape = shape.intersection(frame)
    if shape.is_empty: return
    x0, y0, x1, y1 = shape.bounds
    shapely.prepare(shape)
    for _ in range(min(cap, int((x1 - x0) * (y1 - y0) / 1e4 * per_ha))):
        x, y = random.uniform(x0, x1), random.uniform(y0, y1)
        if shape.contains(Point(x, y)): plant(x, y)
for r, g in rows("land", ["class"]):
    if r["class"] == "tree" and g.geom_type == "Point": plant(g.x, g.y)
for g in parks: scatter(g, 60, 1500)
for g in woods: scatter(g, 22, 1800)
for e in edges:
    if CLASSES[e[2]] in ("primary", "secondary", "tertiary", "residential") and not e[4] & 4 and not nodes[e[0]][2] and not nodes[e[1]][2]:
        off = WIDTH[CLASSES[e[2]]] / 2 + 4.2
        for side in (off, -off):
            row = e[5].offset_curve(side)
            if row.geom_type != "LineString": continue
            at = random.uniform(4, 14)
            while at < row.length:
                p = row.interpolate(at); plant(p.x, p.y); at += random.uniform(12, 24)
dump("trees", [[*k, *v] for k, v in sorted(trees.items())])

# ---------------------------------------------------------------- street furniture
signals, stops = [], []
for r, g in rows("infrastructure", ["class"]):
    if g.geom_type != "Point": continue
    if r["class"] == "traffic_signals": signals.append([dm(g.x), dm(g.y)])
    elif r["class"] == "bus_stop": stops.append([dm(g.x), dm(g.y)])
dump("points", [signals, stops])
