"""
The site's favicon: a 1-bit pixel sperm whale in the site's two inks, drawn on a 16 x 16 grid.

    python3 -I -B scripts/favicon.py

Writes public/favicon.svg (sharp at every size), public/favicon.ico (16, 32 and 48 px, for
browsers that ask for it) and public/apple-touch-icon.png (180 px, with more room round the
whale, as iOS rounds the corners). No packages: the PNGs are written by hand.
"""

import struct
import zlib
from pathlib import Path

YELLOW = (0xF9, 0xDC, 0x4A)  # --color-background
BLACK = (0x0B, 0x0B, 0x0B)  # --color-foreground

# Seen from the side, swimming to the right: flukes, hump, the great square head with its
# eye, the narrow lower jaw under it and a side fin.
WHALE = """
................
................
................
................
#.#.............
###.............
.##....#######..
.##..##########.
..#############.
..##########.##.
...############.
....######......
......#..####...
................
................
................
""".split()

PUBLIC = Path(__file__).resolve().parent.parent / "public"


def pixels(size: int, margin: float = 0.0):
    """The icon as rows of RGB pixels, the grid scaled to `size` less a margin on each side."""
    inner = size * (1 - 2 * margin)
    start = size * margin
    rows = []
    for y in range(size):
        row = []
        for x in range(size):
            gx = int((x + 0.5 - start) / inner * 16)
            gy = int((y + 0.5 - start) / inner * 16)
            inside = start <= x + 0.5 < size - start and start <= y + 0.5 < size - start
            row.append(BLACK if inside and WHALE[gy][gx] == "#" else YELLOW)
        rows.append(row)
    return rows


def png(rows) -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    raw = b"".join(b"\x00" + bytes(value for pixel in row for value in pixel) for row in rows)
    header = struct.pack(">IIBBBBB", len(rows[0]), len(rows), 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def ico(sizes) -> bytes:
    images = [png(pixels(size)) for size in sizes]
    out = struct.pack("<HHH", 0, 1, len(sizes))
    offset = 6 + 16 * len(sizes)
    for size, image in zip(sizes, images):
        out += struct.pack("<BBBBHHII", size, size, 0, 0, 1, 24, len(image), offset)
        offset += len(image)
    return out + b"".join(images)


def svg() -> str:
    # One rectangle per run of black pixels in a row.
    runs = []
    for y, row in enumerate(WHALE):
        x = 0
        while x < 16:
            if row[x] == "#":
                end = x
                while end < 16 and row[end] == "#":
                    end += 1
                runs.append(f"M{x} {y}h{end - x}v1h-{end - x}z")
                x = end
            else:
                x += 1
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">'
        f'<rect width="16" height="16" fill="#{bytes(YELLOW).hex()}"/>'
        f'<path fill="#{bytes(BLACK).hex()}" d="{"".join(runs)}"/>'
        "</svg>\n"
    )


if __name__ == "__main__":
    assert len(WHALE) == 16 and all(len(row) == 16 for row in WHALE)
    (PUBLIC / "favicon.svg").write_text(svg())
    (PUBLIC / "favicon.ico").write_bytes(ico([16, 32, 48]))
    (PUBLIC / "apple-touch-icon.png").write_bytes(png(pixels(180, 0.1)))
    print("favicon.svg, favicon.ico, apple-touch-icon.png written to", PUBLIC)
