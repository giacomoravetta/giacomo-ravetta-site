"""
The site's favicon, 1-bit, in the site's two inks. Two designs are kept here and `ICON`
chooses between them: the monogram "GR" (`MONOGRAM`, the one in use) and a sperm whale's
tail rising out of a dithered sea (`fine()`, `TAIL`). Each has a fine drawing on a
32 x 32 grid and a plain one on 16 x 16 for the sizes where the fine one would turn to mush.

    python3 -I -B scripts/favicon.py

Writes public/favicon.svg (fine), public/favicon.ico (16 and 48 px plain, 32 px fine, for
browsers that ask for it) and public/apple-touch-icon.png (180 px, fine, with two cells
more room all round, as iOS rounds the corners). No packages: the PNGs are written by hand.
The email signature (scripts/email-signature.py) draws its mark from `MONOGRAM_SMALL`.

The monogram was asked for by Giacomo on 2026-12-07, after the tail. He had chosen the tail
the same day from six ideas (the others: a whale from above, initials, a G on black, a G
with the slogan's cursor, a whale from the side). The side-on whale came first, plain and then detailed on a 32 x 32 grid; he was not convinced by it: its head
outweighs its tail, so it never sat in the middle. The tail is symmetric.
"""

import struct
import zlib
from pathlib import Path

YELLOW = (0xF9, 0xDC, 0x4A)  # --color-background
BLACK = (0x0B, 0x0B, 0x0B)  # --color-foreground

# The flukes, the tail stock going down into the water, and the sea as a checker dither
# (like the figures on the site), mirrored about the middle where the stock goes through.
TAIL = """
................
................
.##..........##.
.####......####.
..#####..#####..
...##########...
.....######.....
......####......
......####......
......####......
......####......
#.#.#.####.#.#.#
.#.#.#.##.#.#.#.
#.#.#.#.#.#.#.#.
.#.#.#.#.#.#.#.#
#.#.#.#.#.#.#.#.
""".split()

# The fine drawing, left half only (it is mirrored): for each row, the first and last
# column of the tail, counted from the left edge; column 15 touches the middle. The flukes
# sweep up and out to their tips, with the notch between them; the stock thickens as it
# goes down into the water, four rows deep.
FLUKES = {
    3: (2, 3),
    4: (1, 5),
    5: (1, 7),
    6: (2, 9),
    7: (3, 11),
    8: (4, 13),
    9: (6, 14),
    10: (8, 15),
    11: (10, 15),
    12: (12, 15),
    **{row: (13, 15) for row in range(13, 19)},
    **{row: (12, 15) for row in range(19, 26)},
}
WATERLINE = 22


def fine(room: int = 0):
    """The 32 x 32 drawing as rows of "#" and ".", with `room` more cells on every side."""
    rows = []
    for y in range(-room, 32 + room):
        row = ""
        for x in range(-room, 32 + room):
            side = x if x < 16 else 31 - x  # mirrored about the middle
            first, last = FLUKES.get(y, (1, 0))
            if first <= side <= last:
                ink = True
            elif y < WATERLINE:
                ink = False
            else:
                # The sea: a checker dither, mirrored like the tail, with a little clear
                # water round the stock where it goes in.
                ring = y - WATERLINE < 2 and 10 <= side <= 11
                ink = not ring and (side + y) % 2 == 0
            row += "#" if ink else "."
        rows.append(row)
    return rows


# The monogram: G and R in heavy pixel letters (three cells to a stroke), small enough to
# stay inside the circle Google crops a favicon to.
MONOGRAM = """
................................
................................
................................
................................
................................
................................
................................
................................
.....########....##########.....
....##########...###########....
...############..############...
...###......###..###......###...
...###...........###......###...
...###...........###......###...
...###...........############...
...###...######..###########....
...###...######..##########.....
...###...######..###..####......
...###......###..###...####.....
...###......###..###....####....
...###......###..###.....####...
...############..###......###...
....##########...###......###...
.....########....###......###...
................................
................................
................................
................................
................................
................................
................................
................................
""".split()

# The same on a 16 x 16 grid, for 16 and 48 px.
MONOGRAM_SMALL = """
................
................
................
..####...#####..
.##..##..##..##.
.##......##..##.
.##......##..##.
.##.###..#####..
.##..##..####...
.##..##..##.##..
.##..##..##..##.
..####...##..##.
................
................
................
................
""".split()

# Which drawing the files are made from: "monogram" or "tail".
ICON = "monogram"


def drawing(size: str, room: int = 0):
    """The chosen icon as rows of "#" and ".": `size` is "fine" (32 x 32) or "small" (16 x 16)."""
    if ICON == "tail":
        return fine(room) if size == "fine" else TAIL
    grid = MONOGRAM if size == "fine" else MONOGRAM_SMALL
    width = len(grid) + 2 * room
    return ["." * width] * room + ["." * room + row + "." * room for row in grid] + ["." * width] * room


PUBLIC = Path(__file__).resolve().parent.parent / "public"


def pixels(size: int, grid):
    """The icon as rows of RGB pixels: `grid` scaled to `size`."""
    cells = len(grid)
    return [
        [BLACK if grid[int((y + 0.5) / size * cells)][int((x + 0.5) / size * cells)] == "#" else YELLOW for x in range(size)]
        for y in range(size)
    ]


def png(rows) -> bytes:
    def chunk(kind: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    raw = b"".join(b"\x00" + bytes(value for pixel in row for value in pixel) for row in rows)
    header = struct.pack(">IIBBBBB", len(rows[0]), len(rows), 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def ico(sizes) -> bytes:
    images = [png(pixels(size, drawing("fine" if size == 32 else "small"))) for size in sizes]
    out = struct.pack("<HHH", 0, 1, len(sizes))
    offset = 6 + 16 * len(sizes)
    for size, image in zip(sizes, images):
        out += struct.pack("<BBBBHHII", size, size, 0, 0, 1, 24, len(image), offset)
        offset += len(image)
    return out + b"".join(images)


def svg() -> str:
    # One rectangle per run of black pixels in a row.
    runs = []
    for y, row in enumerate(drawing("fine")):
        x = 0
        while x < 32:
            if row[x] == "#":
                end = x
                while end < 32 and row[end] == "#":
                    end += 1
                runs.append(f"M{x} {y}h{end - x}v1h-{end - x}z")
                x = end
            else:
                x += 1
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">'
        f'<rect width="32" height="32" fill="#{bytes(YELLOW).hex()}"/>'
        f'<path fill="#{bytes(BLACK).hex()}" d="{"".join(runs)}"/>'
        "</svg>\n"
    )


if __name__ == "__main__":
    for grid, cells in ((TAIL, 16), (MONOGRAM_SMALL, 16), (MONOGRAM, 32)):
        assert len(grid) == cells and all(len(row) == cells for row in grid)
    (PUBLIC / "favicon.svg").write_text(svg())
    (PUBLIC / "favicon.ico").write_bytes(ico([16, 32, 48]))
    (PUBLIC / "apple-touch-icon.png").write_bytes(png(pixels(180, drawing("fine", 2))))  # 36 cells, 5 px each
    print("favicon.svg, favicon.ico, apple-touch-icon.png written to", PUBLIC)
