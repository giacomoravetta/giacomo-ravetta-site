"""
Giacomo's email signature, in English and Italian, as a page to copy it from.

    python3 -I -B scripts/email-signature.py

Writes email/signature.html (outside public/, so it is not deployed). Open it in a browser,
press "Copy this signature" and paste it into the mail program's signature field.

The signature loads nothing from anywhere (Giacomo, 2026-12-07): the "GR" mark is not an
image but a small table whose cells are the pixels of the monogram (`MONOGRAM_SMALL` in
favicon.py), black cells on a yellow square. An inline SVG would be stripped by Gmail and
Outlook, and an image embedded as a data URI is dropped by Gmail; table cells with a
background colour are shown by every mail program. Everything else is a table with inline
styles and Helvetica/Arial, as mail programs need. No phone number, as on the site.
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from favicon import MONOGRAM_SMALL  # noqa: E402

SITE = "https://www.giacomoravetta.com"
BOOKING = "https://calendar.proton.me/bookings#2OP4yz_Zg2FLqwGcfbzuIdekE_pUTKgLwRNH6LNN4kc="
EMAIL = "info@giacomoravetta.com"
LINKEDIN = "https://www.linkedin.com/in/giacomo-ravetta-2876631a7"
GITHUB = "https://github.com/giacomoravetta"
LANGUAGES = {
    "en": ("English", "/", "Web design, AI, automation &amp; data visualization", "Saronno (VA), Italy", "Book a meeting"),
    "it": ("Italiano", "/it/", "Web design, AI, automazione e visualizzazione dati", "Saronno (VA)", "Prenota un incontro"),
}

YELLOW = "#f9dc4a"
BLACK = "#0b0b0b"
FONT = "font-family:Helvetica,Arial,sans-serif;"
LINK = f"color:{BLACK};text-decoration:underline;"
CELL = 4  # px to a pixel of the mark
BOX = 64  # px, the yellow square's side inside its outline


def mark() -> str:
    """The monogram as a table: one row per row of pixels, one cell per run of the same ink."""
    rows = [row for row in MONOGRAM_SMALL if "#" in row]
    first = min(row.index("#") for row in rows)
    last = max(row.rindex("#") for row in rows)
    lines = []
    for row in rows:
        cells = []
        x = first
        while x <= last:
            end = x
            while end <= last and row[end] == row[x]:
                end += 1
            ink = f' bgcolor="{BLACK}"' if row[x] == "#" else ""
            span = f' colspan="{end - x}"' if end - x > 1 else ""
            cells.append(f'<td{span}{ink} width="{(end - x) * CELL}" height="{CELL}" style="font-size:1px;line-height:1px;padding:0;">&nbsp;</td>')
            x = end
        lines.append("<tr>" + "".join(cells) + "</tr>")
    # A first row of single cells fixes the column widths, whatever the runs below it are.
    sizer = "<tr>" + f'<td width="{CELL}" height="1" style="font-size:1px;line-height:1px;padding:0;"></td>' * (last - first + 1) + "</tr>"
    # The square gets its size from the letters and the padding round them alone.
    pad_x = (BOX - (last - first + 1) * CELL) // 2
    pad_y = (BOX - len(rows) * CELL - 1) // 2
    letters = f'<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;">{sizer}{"".join(lines)}</table>'
    return (
        f'<table cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>'
        f'<td bgcolor="{YELLOW}" align="center" valign="middle" '
        f'style="border:2px solid {BLACK};padding:{pad_y}px {pad_x}px;">{letters}</td></tr></table>'
    )


def signature(path: str, tagline: str, place: str, book: str) -> str:
    return f"""<table cellpadding="0" cellspacing="0" border="0" style="{FONT}color:{BLACK};font-size:14px;line-height:20px;">
  <tr>
    <td valign="top" style="padding:0 14px 0 0;">{mark()}</td>
    <td valign="top" style="{FONT}color:{BLACK};font-size:14px;line-height:20px;">
      <span style="font-size:17px;line-height:22px;font-weight:bold;">Giacomo Ravetta</span><br>
      {tagline}<br>
      <span style="color:#5c5c5c;">{place}</span><br>
      <a href="{SITE}{path}" style="{LINK}font-weight:bold;">www.giacomoravetta.com</a>
      &nbsp;·&nbsp; <a href="mailto:{EMAIL}" style="{LINK}">{EMAIL}</a><br>
      <a href="{BOOKING}" style="{LINK}">{book} &rarr;</a>
      &nbsp;·&nbsp; <a href="{LINKEDIN}" style="{LINK}">LinkedIn</a>
      &nbsp;·&nbsp; <a href="{GITHUB}" style="{LINK}">GitHub</a>
    </td>
  </tr>
</table>"""


def page() -> str:
    blocks = "".join(
        f"""
  <h2>{name}</h2>
  <div class="sig" id="sig-{code}">
{signature(path, tagline, place, book)}
  </div>
  <p><button data-copy="sig-{code}">Copy this signature</button></p>
"""
        for code, (name, path, tagline, place, book) in LANGUAGES.items()
    )
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex">
<title>Email signature · Giacomo Ravetta</title>
<style>
  /* Only this page; the signatures themselves carry all their styles inline. */
  body {{ font-family: Helvetica, Arial, sans-serif; max-width: 44rem; margin: 2rem auto; padding: 0 1rem; color: #222; }}
  h1 {{ font-size: 1.3rem; }}
  h2 {{ font-size: 1rem; margin-top: 2.5rem; }}
  .sig {{ background: #fff; border: 1px dashed #bbb; padding: 1.25rem; }}
  button {{ font: inherit; padding: .5rem 1rem; cursor: pointer; }}
  .note {{ color: #555; font-size: .9rem; }}
</style>
</head>
<body>
  <h1>Email signature</h1>
  <p class="note">Press "Copy this signature" (or select the signature inside the dashed box and copy it), then paste it into the signature field of your mail program. It loads nothing from the internet: the "GR" mark is drawn with table cells, not an image. Made by scripts/email-signature.py.</p>
{blocks}
<script>
  document.querySelectorAll("button[data-copy]").forEach((button) => {{
    button.addEventListener("click", async () => {{
      const node = document.getElementById(button.dataset.copy);
      try {{
        await navigator.clipboard.write([
          new ClipboardItem({{
            "text/html": new Blob([node.innerHTML], {{ type: "text/html" }}),
            "text/plain": new Blob([node.innerText], {{ type: "text/plain" }}),
          }}),
        ]);
      }} catch {{
        // No clipboard access (a file opened from disk in some browsers): select it for a manual copy.
        const range = document.createRange();
        range.selectNodeContents(node);
        getSelection().removeAllRanges();
        getSelection().addRange(range);
        document.execCommand("copy");
      }}
      button.textContent = "Copied";
    }});
  }});
</script>
</body>
</html>
"""


if __name__ == "__main__":
    out = Path(__file__).resolve().parent.parent / "email" / "signature.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(page())
    print("written", out)
