"""Shared look for Ignite Lab paper documents (guide books and syllabi): fonts, colours, the drawn cover page,
and printing to PDF with headless Chrome."""
import os
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import art  # noqa: E402

CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", ".."))

FONT_IMPORT = ("@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@400;500;600;700"
               "&family=Inter:wght@400;500;600;700&family=Hind+Siliguri:wght@400;500;600"
               "&family=JetBrains+Mono:wght@400;600&display=block');\n")


def cover_page(key, kind="Guide book"):
    """The full-bleed A4 cover: the course's drawing sheet."""
    svg = art.book_cover(key, kind).replace('width="840" height="1188"',
                                             'width="210mm" height="296.5mm" preserveAspectRatio="xMidYMid slice"', 1)
    return f'<section class="bcover">{svg}</section>'


def css(key, footer):
    """Brand layer. Put FONT_IMPORT first in the stylesheet and this last, so it wins over older styles."""
    p = art.palette(art.COURSES[key]["accent"])
    return f"""
@page {{ @bottom-left {{ content: "{footer}"; font: 8pt Inter, sans-serif; color: #8A93A3; }}
        @bottom-right {{ content: counter(page); font: 600 9pt 'Space Grotesk', sans-serif; color: {p['accent']}; }} }}
@page :first {{ margin: 0; @bottom-left {{ content: none; }} @bottom-right {{ content: none; }} }}
.bcover {{ width: 210mm; height: 296.5mm; overflow: hidden; break-after: page; }}
.bcover svg {{ display: block; }}
body {{ font-family: Inter, 'Hind Siliguri', 'Noto Sans Bengali', sans-serif; color: #141A26; }}
h1, h2, h3, h4, .big, .tn, .brand, .toc a {{ font-family: 'Space Grotesk', Inter, sans-serif; }}
h2 {{ letter-spacing: -0.4px; }}
.bn, td.bn {{ font-family: 'Hind Siliguri', 'Noto Sans Bengali', sans-serif; }}
thead th {{ background: {p['field']}; }}
.toc span, .big {{ color: {p['accent']}; }}
.sheet-band {{ border-top: 3px solid {p['accent']}; }}
"""


def print_pdf(html_path, pdf_path):
    os.makedirs(os.path.dirname(pdf_path), exist_ok=True)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=20000",
                    f"--print-to-pdf={pdf_path}", "file:///" + html_path.replace("\\", "/")], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
