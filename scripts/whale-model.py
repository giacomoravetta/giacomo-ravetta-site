#!/usr/bin/env python3
"""
Turn the sperm whale model (binary FBX, one static mesh) into the small file the Home hero
loads: public/models/sperm-whale-4.bin. Only the shape is kept (no textures, no UVs), and a
skeleton is added here, in code: the model comes without one.

    python3 scripts/whale-model.py "path/to/Grand cachalot_LODa.fbx"

Space: the whale is 2 long, flukes at z = -1, snout at z = +1; y up, x across, centred on
the trunk.

Skeleton (joint 0 is the rigid head, the root):
    1..8   spine, from the chest back to the root of the flukes; each turns about its pivot
           and carries everything behind it
    9, 10  the side fins (right-hand side of the file first: x < 0, then x > 0), hung on
           the spine joint they sit on
Every vertex follows two joints with a weight between them. Along the spine the weights
come from where the vertex is along the body: half and half at a pivot, wholly one joint
midway to the next. A fin vertex follows its fin the more the further out from the trunk
it is.

Output, little-endian:
    uint32  vertex count, index count, joint count, 0
    float32 pivot x, y, z per joint
    int32   parent per joint (-1 for the root)
    int16   x, y, z per vertex        (/ 32767)
    int8    nx, ny, nz, 0 per vertex   (/ 127, smooth normals)
    uint8   joint a, joint b, weight of b (/ 255), 0 per vertex
    uint16  triangle indices

The FBX is not kept in the repository.
"""
import math, struct, sys, zlib
from pathlib import Path


def read_fbx(path):
    d = Path(path).read_bytes()
    assert d[:20] == b"Kaydara FBX Binary  ", "not a binary FBX"
    wide = struct.unpack_from("<I", d, 23)[0] >= 7500

    def node(o):
        if wide:
            end, nprops, _ = struct.unpack_from("<QQQ", d, o); o += 24
        else:
            end, nprops, _ = struct.unpack_from("<III", d, o); o += 12
        n = d[o]; o += 1
        name = d[o:o + n].decode("latin1"); o += n
        if end == 0:
            return None, o
        props = []
        for _ in range(nprops):
            t = chr(d[o]); o += 1
            if t in "YCIFDL":
                f = {"Y": "<h", "C": "<b", "I": "<i", "F": "<f", "D": "<d", "L": "<q"}[t]
                props.append(struct.unpack_from(f, d, o)[0]); o += struct.calcsize(f)
            elif t in "fdlib":
                count, packed, size = struct.unpack_from("<III", d, o); o += 12
                raw = d[o:o + size]; o += size
                if packed:
                    raw = zlib.decompress(raw)
                props.append(list(struct.unpack("<%d%s" % (count, {"f": "f", "d": "d", "l": "q", "i": "i", "b": "b"}[t]), raw)))
            elif t in "SR":
                size = struct.unpack_from("<I", d, o)[0]; o += 4
                props.append(d[o:o + size].decode("latin1") if t == "S" else None); o += size
            else:
                raise ValueError("unknown FBX property type " + t)
        kids = []
        while o < end:
            kid, o = node(o)
            if kid:
                kids.append(kid)
        return (name, props, kids), end

    o, top = 27, []
    while o < len(d) - 200:
        n, o = node(o)
        if not n:
            break
        top.append(n)
    return top


def child(node, name):
    return next(k for k in node[2] if k[0] == name)


def main(src, out):
    objects = next(n for n in read_fbx(src) if n[0] == "Objects")
    geometry = child(objects, "Geometry")
    flat = child(geometry, "Vertices")[1][0]
    points = [flat[i:i + 3] for i in range(0, len(flat), 3)]
    corners = child(geometry, "PolygonVertexIndex")[1][0]
    layer = child(geometry, "LayerElementNormal")
    assert child(layer, "MappingInformationType")[1][0] == "ByPolygonVertex"
    assert child(layer, "ReferenceInformationType")[1][0] == "Direct"
    flat_normals = child(layer, "Normals")[1][0]

    # Smooth normals: each vertex gets the sum of the normals of its polygon corners.
    normals = [[0.0, 0.0, 0.0] for _ in points]
    triangles, polygon = [], []
    for k, index in enumerate(corners):
        v = index if index >= 0 else ~index
        for a in range(3):
            normals[v][a] += flat_normals[k * 3 + a]
        polygon.append(v)
        if index < 0:  # last corner of a polygon: fan it into triangles
            for i in range(1, len(polygon) - 1):
                triangles += [polygon[0], polygon[i], polygon[i + 1]]
            polygon = []
    assert len(points) < 65536

    # Length along z (snout at +z, flukes at -z in this model): centre it and make it 2 long.
    zs = [p[2] for p in points]
    mid_z, half = (max(zs) + min(zs)) / 2, (max(zs) - min(zs)) / 2
    # Height: centre on the trunk (the tail hangs lower than the body).
    trunk = [p[1] for p in points if p[2] > mid_z]
    mid_y = (max(trunk) + min(trunk)) / 2
    points = [[x / half, (y - mid_y) / half, (z - mid_z) / half] for x, y, z in points]

    def centre_height(z):
        ys = [p[1] for p in points if abs(p[2] - z) < 0.04]
        return (max(ys) + min(ys)) / 2

    # The chain along the body, front to back: the head's joint, then the spine. The stretch
    # between the head and the first spine joint (the chest) is the root: it follows no
    # joint, so the body bends away from its chest both ways, head and tail, as a whale's does.
    chain = [HEAD] + BENT

    def along_chain(z):
        """Which two stretches a vertex lies between and how far into the second (0..1).
        Stretch 0 is the head, 1 the chest, k + 1 the one behind spine joint k."""
        if z >= chain[0]:
            along = 0.5 - (z - chain[0]) / (chain[0] - chain[1])
        elif z <= chain[-1]:
            along = len(chain) - 0.5 + (chain[-1] - z) / (chain[-2] - chain[-1])
        else:
            k = max(i for i, pivot in enumerate(chain) if pivot >= z)
            along = k + 0.5 + (chain[k] - z) / (chain[k] - chain[k + 1])
        along = max(0.0, min(float(len(chain)), along))
        a = min(int(along), len(chain) - 1)
        u = along - a
        # Eased, so a bend is spread round the joint and leaves no crease.
        return a, a + 1, u * u * (3 - 2 * u)

    # Joint numbers: 0 the chest (root), 1 the head, 2.. the spine.
    joint_of = [1, 0] + [2 + k for k in range(len(SPINE))]

    # The model's tail hangs (it was modelled in mid stroke): straighten it, so that the
    # rest pose is a level whale and every stroke swings evenly either side of it. Each
    # spine joint is turned by what its stretch of the centre line droops more than the
    # one before, and the mesh is taken through that pose once, here.
    marks = BENT + [-0.97]
    heights = [centre_height(z) for z in marks]
    droop = [math.atan2(heights[k + 1] - heights[k], marks[k] - marks[k + 1]) for k in range(len(BENT))]
    lift = [-(droop[k] - (droop[k - 1] if k else 0.0)) for k in range(len(BENT))]

    def turn_x(angle, pivot):
        c, s = math.cos(angle), math.sin(angle)
        return lambda q: [q[0], pivot[1] + c * (q[1] - pivot[1]) - s * (q[2] - pivot[2]), pivot[2] + s * (q[1] - pivot[1]) + c * (q[2] - pivot[2])]

    def straighten(q, k):
        """A point as spine joint k carries it (k = -1: not at all), and the angle it is turned by."""
        angle = 0.0
        for j in range(k, -1, -1):
            q = turn_x(lift[j], [0.0, heights[j], BENT[j]])(q)
            angle += lift[j]
        return q, angle

    def spin(n, angle):
        c, s = math.cos(angle), math.sin(angle)
        return [n[0], c * n[1] - s * n[2], s * n[1] + c * n[2]]

    for i, q in enumerate(points):
        a, b, w = along_chain(q[2])
        (qa, ta), (qb, tb) = straighten(q, a - 2), straighten(q, b - 2)
        points[i] = [qa[c] + (qb[c] - qa[c]) * w for c in range(3)]
        na, nb = spin(normals[i], ta), spin(normals[i], tb)
        normals[i] = [na[c] + (nb[c] - na[c]) * w for c in range(3)]
    print("z now", min(q[2] for q in points), "to", max(q[2] for q in points))
    print("straightened: joint angles", " ".join(f"{math.degrees(v):+.1f}" for v in lift))

    # The skeleton proper, on the straightened body: its joints sit where that body needs
    # them (it is longer, lying straight), pivots on its centre line.
    chain = [HEAD] + SPINE
    pivots = [[0.0, 0.0, 0.0], [0.0, centre_height(HEAD), HEAD]] + [[0.0, centre_height(z), z] for z in SPINE]
    parents = [-1, 0] + [0] + [2 + k for k in range(len(SPINE) - 1)]
    last = 1 + len(SPINE)
    # The fluke blades hang on the last spine joint, one each side, so their tips can give.
    fluke_y = centre_height(FLUKE["z"] - 0.1)
    first_fluke = len(pivots)
    for side in (-1, 1):
        pivots.append([side * FLUKE["out"][0], fluke_y, FLUKE["z"]])
        parents.append(last)
    # Fins hang on the stretch of body they grow from.
    fin_stretch = max(i for i, z in enumerate(chain) if z >= FIN["z"][1] - 0.02) + 1
    first_fin = len(pivots)
    for side in (-1, 1):
        pivots.append([side * FIN["root"][0], FIN["root"][1], FIN["root"][2]])
        parents.append(joint_of[fin_stretch])
    # Each blade and each fin is a chain of two: a second joint part-way out, which the
    # outer half follows, so they bend along their length and do not swing as flat plates.
    first_fluke_tip = len(pivots)
    for k, side in enumerate((-1, 1)):
        pivots.append([side * FLUKE["tip"][0], fluke_y, FLUKE["z"] - 0.1])
        parents.append(first_fluke + k)
    first_fin_tip = len(pivots)
    for k, side in enumerate((-1, 1)):
        pivots.append([side * FIN["tip"][0], FIN["root"][1] - 0.02, FIN["root"][2] - 0.03])
        parents.append(first_fin + k)

    def ease(u):
        u = max(0.0, min(1.0, u))
        return u * u * (3 - 2 * u)

    skin, counts = [], [0.0] * len(pivots)
    for x, y, z in points:
        sa, sb, weight = along_chain(z)
        a, b = joint_of[sa], joint_of[sb]
        part, joint, tip, tip_joint = 0.0, 0, 0.0, 0
        side = 0 if x < 0 else 1
        if FIN["z"][0] <= z <= FIN["z"][1] and FIN["y"][0] <= y <= FIN["y"][1]:
            part = max(0.0, min(1.0, (abs(x) - FIN["out"][0]) / (FIN["out"][1] - FIN["out"][0])))
            tip = ease((abs(x) - FIN["tip"][0]) / (FIN["tip"][1] - FIN["tip"][0]))
            joint, tip_joint = first_fin + side, first_fin_tip + side
        elif z <= FLUKE["z"]:
            part = ease((abs(x) - FLUKE["out"][0]) / (FLUKE["out"][1] - FLUKE["out"][0]))
            tip = ease((abs(x) - FLUKE["tip"][0]) / (FLUKE["tip"][1] - FLUKE["tip"][0]))
            joint, tip_joint = first_fluke + side, first_fluke_tip + side
        if part >= 1 and tip > 0:
            # The outer half: between the fin's own joint and its second one.
            a, b, weight = joint, tip_joint, tip
        elif part > 0:
            # The root of the fin or blade, and under it whichever body joint holds this vertex more.
            a = b if weight > 0.5 else a
            b, weight = joint, part
        counts[a] += 1 - weight
        counts[b] += weight
        skin.append((a, b, round(weight * 255)))

    blob = struct.pack("<4I", len(points), len(triangles), len(pivots), 0)
    for pivot in pivots:
        blob += struct.pack("<3f", *pivot)
    blob += struct.pack("<%di" % len(parents), *parents)
    for q in points:
        # The straightened tail reaches a little past -1: positions are stored over REACH.
        assert all(abs(c) <= REACH for c in q), q
        blob += struct.pack("<3h", *(round(c / REACH * 32767) for c in q))
    for n in normals:
        length = math.hypot(*n) or 1
        blob += struct.pack("<4b", *(round(c / length * 127) for c in n), 0)
    for a, b, weight in skin:
        blob += struct.pack("<4B", a, b, weight, 0)
    blob += struct.pack("<%dH" % len(triangles), *triangles)
    Path(out).write_bytes(blob)
    print(f"{len(points)} vertices, {len(triangles) // 3} triangles, {len(pivots)} joints, {len(blob)} bytes -> {out}")
    for k, (pivot, share) in enumerate(zip(pivots, counts)):
        print(f"  joint {k:2d}  parent {parents[k]:2d}  pivot {pivot[0]:+.3f} {pivot[1]:+.3f} {pivot[2]:+.3f}  vertices {share:7.1f}")


# Where the head hinges on the chest, and where the spine joints sit along the body (z),
# chest to fluke root. A sperm whale's head is a third of it.
HEAD = 0.5
# What a stored position of 1 stands for (the loader multiplies by the same).
REACH = 1.25
# BENT: the joints the modelled (hanging) tail is straightened about; SPINE: the joints of
# the skeleton, on the straightened body, closer together towards the flukes, where a
# whale bends most.
BENT = [0.22, 0.02, -0.18, -0.36, -0.52, -0.66, -0.78, -0.88]
SPINE = [0.22, 0.0, -0.22, -0.44, -0.64, -0.81, -0.94, -1.04]
# The side fins, found by measuring the mesh: the stretch of body they grow from (z), their
# height on the flank (y), how far from the middle the fin starts and is wholly fin (|x|),
# and where it hinges.
# "tip": where its second joint is (|x|) and from where to where the fin passes over to it.
FIN = {"z": (-0.1, 0.2), "y": (-0.17, -0.03), "out": (0.165, 0.195), "root": (0.16, -0.11, 0.08), "tip": (0.2, 0.236)}
# The fluke blades: behind this z, from the stock outwards (|x| where a blade starts and
# is wholly blade); "tip": from where to where a blade passes over to its second joint.
FLUKE = {"z": -1.02, "out": (0.05, 0.11), "tip": (0.115, 0.2)}

if __name__ == "__main__":
    main(sys.argv[1], Path(__file__).resolve().parent.parent / "public/models/sperm-whale-4.bin")
