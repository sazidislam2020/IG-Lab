"""Render the course art to WebP: public/course-art/<key>/cover.webp, congrats.webp, book-cover.webp.

SVG text needs the brand fonts, so each picture is wrapped in a small HTML page that loads them from Google Fonts,
screenshotted with headless Chrome, and saved as WebP with Pillow.

    python scripts/course-books/brand/render.py            # all courses
    python scripts/course-books/brand/render.py drone      # one course
"""
import os
import subprocess
import sys
import tempfile

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import art  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))
OUT = os.path.join(ROOT, "public", "course-art")
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
FONTS = ('<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700&display=block" '
         'rel="stylesheet">')


def shot(svg, w, h, dest, quality=88):
    tmp = tempfile.mkdtemp()
    page = os.path.join(tmp, "p.html")
    png = os.path.join(tmp, "p.png")
    with open(page, "w", encoding="utf-8") as f:
        f.write(f'<!doctype html><html><head><meta charset="utf-8">{FONTS}<style>html,body{{margin:0;padding:0;'
                f'overflow:hidden;background:#000}}svg{{display:block}}</style></head><body>{svg}</body></html>')
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                    f"--window-size={w},{h}", "--virtual-time-budget=15000", f"--screenshot={png}",
                    "file:///" + page.replace("\\", "/")], check=True, capture_output=True)
    img = Image.open(png).convert("RGB").crop((0, 0, w, h))
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    img.save(dest, "WEBP", quality=quality, method=6)
    return dest


def render(key):
    d = os.path.join(OUT, key)
    shot(art.cover(key), 1600, 900, os.path.join(d, "cover.webp"))
    shot(art.congrats(key), 1200, 480, os.path.join(d, "congrats.webp"))
    shot(art.book_cover(key), 840, 1188, os.path.join(d, "book-cover.webp"))
    print("rendered", key)


if __name__ == "__main__":
    keys = sys.argv[1:] or list(art.COURSES)
    for k in keys:
        render(k)
