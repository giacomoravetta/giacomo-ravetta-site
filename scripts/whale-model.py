#!/usr/bin/env python3
"""
Turn the sperm whale model (binary FBX, one static mesh) into the small file the Home hero
loads: public/models/sperm-whale.bin. Only the shape is kept (no textures, no UVs), and a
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

The FBX is not kept in the repository (raw material lives in the git-ignored footage/).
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

    # Spine: pivots on the body's centre line (the middle of its height where the pivot is).
    def centre_height(z):
        ys = [p[1] for p in points if abs(p[2] - z) < 0.04]
        return (max(ys) + min(ys)) / 2

    pivots = [[0.0, 0.0, 0.0]] + [[0.0, centre_height(z), z] for z in SPINE]
    parents = [-1] + list(range(len(SPINE)))
    # Fins hang on the spine joint whose stretch of body they grow from.
    fin_parent = 1 + max(k for k, z in enumerate(SPINE) if z >= FIN["z"][1] - 0.02)
    for side in (-1, 1):
        pivots.append([side * FIN["root"][0], FIN["root"][1], FIN["root"][2]])
        parents.append(fin_parent)

    skin, counts = [], [0.0] * len(pivots)
    for x, y, z in points:
        # Position along the chain of spine joints: k - 0.5 at pivot k, k midway to the next.
        if z >= SPINE[0]:
            along = 0.5 - (z - SPINE[0]) / (SPINE[0] - SPINE[1])
        elif z <= SPINE[-1]:
            along = len(SPINE) - 0.5 + (SPINE[-1] - z) / (SPINE[-2] - SPINE[-1])
        else:
            k = max(i for i, pivot in enumerate(SPINE) if pivot >= z)
            along = k + 0.5 + (SPINE[k] - z) / (SPINE[k] - SPINE[k + 1])
        along = max(0.0, min(float(len(SPINE)), along))
        a = min(int(along), len(SPINE) - 1)
        b, weight = a + 1, along - a
        fin = 0.0
        if FIN["z"][0] <= z <= FIN["z"][1] and FIN["y"][0] <= y <= FIN["y"][1]:
            fin = max(0.0, min(1.0, (abs(x) - FIN["out"][0]) / (FIN["out"][1] - FIN["out"][0])))
        if fin > 0:
            # The fin, and under it whichever spine joint holds this vertex more.
            a = b if weight > 0.5 else a
            b, weight = len(SPINE) + (1 if x < 0 else 2), fin
        counts[a] += 1 - weight
        counts[b] += weight
        skin.append((a, b, round(weight * 255)))

    blob = struct.pack("<4I", len(points), len(triangles), len(pivots), 0)
    for pivot in pivots:
        blob += struct.pack("<3f", *pivot)
    blob += struct.pack("<%di" % len(parents), *parents)
    for q in points:
        blob += struct.pack("<3h", *(max(-32767, min(32767, round(c * 32767))) for c in q))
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


# Where the spine joints sit along the body (z), chest to fluke root.
SPINE = [0.45, 0.2, -0.05, -0.28, -0.48, -0.64, -0.78, -0.88]
# The side fins, found by measuring the mesh: the stretch of body they grow from (z), their
# height on the flank (y), how far from the middle the fin starts and is wholly fin (|x|),
# and where it hinges.
FIN = {"z": (-0.1, 0.2), "y": (-0.17, -0.03), "out": (0.165, 0.195), "root": (0.16, -0.11, 0.08)}

if __name__ == "__main__":
    main(sys.argv[1], Path(__file__).resolve().parent.parent / "public/models/sperm-whale.bin")
