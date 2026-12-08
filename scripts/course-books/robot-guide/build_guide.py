"""Make the Industrial Robot Programming guide book (A4 PDF) for course 5.

    python scripts/course-books/robot-guide/build_guide.py          # HTML, then PDF with Chrome
    python scripts/course-books/robot-guide/build_guide.py --html   # HTML only

Writes guide.html next to this file, then prints it with Chrome to
public/course-books/IgniteLab_5_Industrial_Robot_Programming_Guide.pdf (and a copy in ../Courses for review).
The weekly tasks come from ../robot_industrial.py, the missions from missions.py and the text from chapters.py, so
the book always matches the course.
"""
import html
import math
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)
from robot_industrial import ROBOT_IND  # noqa: E402
from missions import MISSIONS  # noqa: E402
from chapters import (CH, COMMANDS, SPEED_ZONE, LANG, GLOSSARY, SAFETY_RULES, CLASS_PLAN,  # noqa: E402
                      TEACHER_NOTES)

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
NAME = ROBOT_IND["page"]["guide"]
OUT_HTML = os.path.join(HERE, "guide.html")
OUT_PDF = os.path.join(ROOT, "public", "course-books", NAME)
REVIEW_COPY = os.path.join(os.path.dirname(ROOT), "Courses", NAME)
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

e = html.escape


def code(src):
    return f'<pre class="code"><code>{e(src.rstrip())}</code></pre>'


def ic(s):
    """Inline code: `x` in book text becomes <code>x</code>."""
    parts = e(s).split("`")
    return "".join(f"<code>{p}</code>" if i % 2 else p for i, p in enumerate(parts))


def para(s):
    return f"<p>{ic(s)}</p>"


def table(header, rows, cls="cmds"):
    head = "".join(f"<th>{e(h)}</th>" for h in header)
    body = "".join("<tr>" + "".join(f"<td>{ic(c)}</td>" for c in r) + "</tr>" for r in rows)
    return f'<table class="{cls}"><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>'


# ------------------------------------------------------------------------- pictures (inline SVG)
ORANGE, DARK, SLATE, GREEN, RED, BLUE, YEL, GREY = ("#EA580C", "#18181B", "#334155", "#16A34A", "#DC2626",
                                                    "#2563EB", "#EAB308", "#94A3B8")
BG = "#F1F5F9"


def svg(w, h, body, cls="fig"):
    return (f'<svg class="{cls}" viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" '
            f'font-family="Poppins, sans-serif">{DEFS}{body}</svg>')


DEFS = ('<defs>' + "".join(
    f'<marker id="ah{n}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" '
    f'orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{c}"/></marker>'
    for n, c in [("", DARK), ("r", RED), ("g", GREEN), ("b", BLUE), ("o", ORANGE), ("s", SLATE)]) + '</defs>')
MARK = {DARK: "", RED: "r", GREEN: "g", BLUE: "b", ORANGE: "o", SLATE: "s"}


def arrow(x1, y1, x2, y2, color=DARK, w=3, dash=""):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="{w}"{d} '
            f'marker-end="url(#ah{MARK.get(color, "")})"/>')


def line(x1, y1, x2, y2, color=GREY, w=2, dash="5 5"):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{color}" stroke-width="{w}"{d}/>'


def label(x, y, text, size=13, color=DARK, anchor="middle", weight=500):
    return (f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" font-size="{size}" fill="{color}" '
            f'font-weight="{weight}">{e(text)}</text>')


def dot(x, y, r=5, color=DARK):
    return f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r}" fill="{color}"/>'


def panel(w, h):
    return f'<rect x="6" y="6" width="{w - 12}" height="{h - 12}" rx="14" fill="{BG}"/>'


def arc(cx, cy, r, a0, a1, color=ORANGE, w=2):
    """Arc in maths angles (degrees, counter-clockwise, y up) around an SVG point."""
    x0, y0 = cx + r * math.cos(math.radians(a0)), cy - r * math.sin(math.radians(a0))
    x1, y1 = cx + r * math.cos(math.radians(a1)), cy - r * math.sin(math.radians(a1))
    large = 1 if abs(a1 - a0) > 180 else 0
    sweep = 0 if a1 > a0 else 1
    return (f'<path d="M{x0:.1f} {y0:.1f} A{r} {r} 0 {large} {sweep} {x1:.1f} {y1:.1f}" fill="none" '
            f'stroke="{color}" stroke-width="{w}"/>')


def arm2(ox, oy, l1, l2, a1, a2, color=SLATE, width=14, ghost=False):
    """A two-link arm in side view. Angles in degrees (maths sense). Returns (svg, elbow, tip)."""
    r1, r12 = math.radians(a1), math.radians(a1 + a2)
    ex, ey = ox + l1 * math.cos(r1), oy - l1 * math.sin(r1)
    tx, ty = ex + l2 * math.cos(r12), ey - l2 * math.sin(r12)
    op = ' stroke-opacity=".45"' if ghost else ""
    s = (f'<polyline points="{ox:.1f},{oy:.1f} {ex:.1f},{ey:.1f} {tx:.1f},{ty:.1f}" fill="none" stroke="{color}" '
         f'stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"{op}/>'
         f'<circle cx="{ox:.1f}" cy="{oy:.1f}" r="{width * 0.7:.1f}" fill="{ORANGE}"/>'
         f'<circle cx="{ex:.1f}" cy="{ey:.1f}" r="{width * 0.6:.1f}" fill="{ORANGE}"{op}/>')
    return s, (ex, ey), (tx, ty)


def robot_side(x, floor, scale=1.0):
    """A simple industrial arm on a pedestal, side view, with a gripper. Returns svg and the TCP."""
    s = scale
    base = (f'<rect x="{x - 34 * s:.1f}" y="{floor - 26 * s:.1f}" width="{68 * s:.1f}" height="{26 * s:.1f}" rx="5" '
            f'fill="{SLATE}"/><rect x="{x - 22 * s:.1f}" y="{floor - 62 * s:.1f}" width="{44 * s:.1f}" '
            f'height="{38 * s:.1f}" rx="6" fill="{DARK}"/>')
    a, el, tip = arm2(x, floor - 70 * s, 120 * s, 110 * s, 62, -95, SLATE, 16 * s)
    wx, wy = tip
    grip = (f'<rect x="{wx - 5 * s:.1f}" y="{wy:.1f}" width="{10 * s:.1f}" height="{16 * s:.1f}" fill="{DARK}"/>'
            f'<rect x="{wx - 14 * s:.1f}" y="{wy + 16 * s:.1f}" width="{28 * s:.1f}" height="{6 * s:.1f}" fill="{DARK}"/>'
            f'<rect x="{wx - 14 * s:.1f}" y="{wy + 22 * s:.1f}" width="{6 * s:.1f}" height="{16 * s:.1f}" fill="{DARK}"/>'
            f'<rect x="{wx + 8 * s:.1f}" y="{wy + 22 * s:.1f}" width="{6 * s:.1f}" height="{16 * s:.1f}" fill="{DARK}"/>')
    return base + a + grip, (wx, wy + 38 * s)


def axes(x, y, size=50, labels=("X", "Y", "Z"), ang=(0, 90, 215), colors=(RED, GREEN, BLUE), w=3):
    out = ""
    for lab, a, c in zip(labels, ang, colors):
        if lab is None:
            continue
        x2, y2 = x + size * math.cos(math.radians(a)), y - size * math.sin(math.radians(a))
        out += arrow(x, y, x2, y2, c, w)
        lx, ly = x + (size + 12) * math.cos(math.radians(a)), y - (size + 12) * math.sin(math.radians(a)) + 5
        out += label(lx, ly, lab, 13, c, "middle", 700)
    return out


def fig_cell():
    w, h, floor = 560, 300, 260
    rob, tcp = robot_side(190, floor, 1.0)
    body = panel(w, h) + line(20, floor, 540, floor, DARK, 2, "")
    body += rob + dot(*tcp, 4, ORANGE) + label(tcp[0] + 10, tcp[1] + 4, "TCP", 12, ORANGE, "start", 700)
    body += "".join(line(x, 40, x, floor, GREY, 3, "8 6") for x in (40, 330))
    body += label(185, 34, "Fence: nobody inside in Auto", 12, "#475569")
    body += (f'<rect x="380" y="150" width="70" height="110" rx="6" fill="{SLATE}"/>'
             f'<rect x="390" y="162" width="50" height="22" rx="3" fill="#0F172A"/>'
             + "".join(dot(400 + 12 * i, 205, 4, "#CBD5E1") for i in range(4)))
    body += label(415, 280, "Controller", 13, DARK, "middle", 600)
    body += (f'<rect x="475" y="120" width="56" height="80" rx="9" fill="{DARK}"/>'
             f'<rect x="482" y="128" width="42" height="40" rx="3" fill="#0EA5E9"/>' + dot(503, 186, 8, RED))
    body += label(503, 222, "Teach pendant", 12, DARK, "middle", 600)
    body += f'<path d="M475 170 C 450 175, 455 230, 450 230" fill="none" stroke="{DARK}" stroke-width="2"/>'
    body += f'<path d="M380 240 C 300 250, 260 255, 220 255" fill="none" stroke="{DARK}" stroke-width="2"/>'
    body += label(110, 80, "Arm: 6 joints", 13, DARK, "middle", 600)
    body += label(503, 112, "e-stop", 11, RED, "middle", 600)
    return svg(w, h, body)


def fig_jog():
    w, h = 600, 230
    body = panel(w, h)
    for i, (title, note) in enumerate([("Joint", "one button = one joint"), ("World", "TCP moves along base X, Y, Z"),
                                       ("Tool", "TCP moves along the tool's axes")]):
        cx = 100 + i * 195
        floor = 190
        a, el, tip = arm2(cx - 40, floor - 20, 80, 70, 60, -80, SLATE, 10)
        body += a + line(cx - 80, floor - 8, cx + 70, floor - 8, DARK, 2, "")
        body += label(cx, 30, title, 15, ORANGE, "middle", 700) + label(cx, 214, note, 11, "#475569")
        if i == 0:
            body += arc(el[0], el[1], 22, 200, 340, ORANGE, 3) + arc(cx - 40, floor - 20, 26, 20, 120, ORANGE, 3)
        elif i == 1:
            body += axes(cx - 40, floor - 20, 38, ("X", "Z", "Y"), (0, 90, 215))
            body += dot(*tip, 5, ORANGE)
        else:
            body += dot(*tip, 5, ORANGE) + axes(tip[0], tip[1], 26, ("X", None, "Z"), (20, 0, -70))
    return svg(w, h, body)


def fig_arm6():
    w, h, floor = 520, 300, 270
    body = panel(w, h) + line(20, floor, 500, floor, DARK, 2, "")
    body += f'<rect x="140" y="{floor - 30}" width="80" height="30" rx="6" fill="{SLATE}"/>'
    body += f'<rect x="155" y="{floor - 80}" width="50" height="52" rx="6" fill="{DARK}"/>'
    a, el, tip = arm2(180, floor - 90, 130, 140, 70, -80, SLATE, 18)
    body += a
    wx, wy = tip
    body += f'<rect x="{wx - 2}" y="{wy - 11}" width="30" height="22" rx="5" fill="{DARK}"/>'
    body += f'<rect x="{wx + 28}" y="{wy - 16}" width="8" height="32" fill="{ORANGE}"/>'
    labels = [(180, floor - 40, "J1 base turn", 70, floor - 40), (180, floor - 90, "J2 shoulder", 60, floor - 110),
              (el[0], el[1], "J3 elbow", el[0] - 40, el[1] - 34), ((el[0] + wx) / 2, (el[1] + wy) / 2,
                                                                    "J4 forearm roll", (el[0] + wx) / 2 + 30,
                                                                    (el[1] + wy) / 2 - 40),
              (wx + 12, wy, "J5 wrist bend", wx + 20, wy + 50), (wx + 34, wy, "J6 flange roll", wx + 70, wy - 40)]
    for px, py, t, lx, ly in labels:
        body += line(px, py, lx, ly, GREY, 1.5, "") + dot(px, py, 4, ORANGE)
        body += label(lx, ly - 4, t, 12, DARK, "middle", 600)
    body += label(395, 200, "J1-J3: where the wrist is", 12, "#475569", "start")
    body += label(395, 218, "J4-J6: where the tool points", 12, "#475569", "start")
    return svg(w, h, body)


def fig_twolink():
    w, h = 520, 330
    ox, oy, s = 90, 290, 0.95
    l1, l2 = 200 * s, 150 * s
    body = panel(w, h) + arrow(ox, oy, ox + 400, oy, DARK, 2) + arrow(ox, oy, ox, 30, DARK, 2)
    body += label(ox + 405, oy + 18, "x", 14, DARK) + label(ox - 14, 34, "y", 14, DARK)
    a, el, tip = arm2(ox, oy, l1, l2, 30, 45, SLATE, 12)
    body += a + dot(*tip, 6, ORANGE)
    body += arc(ox, oy, 50, 0, 30, ORANGE, 2.5) + label(ox + 62, oy - 10, "a1 = 30", 13, ORANGE, "start", 600)
    ext = (el[0] + 70 * math.cos(math.radians(30)), el[1] - 70 * math.sin(math.radians(30)))
    body += line(el[0], el[1], ext[0], ext[1], GREY, 2)
    body += arc(el[0], el[1], 40, 30, 75, BLUE, 2.5) + label(el[0] + 46, el[1] - 34, "a2 = 45", 13, BLUE, "start", 600)
    body += label((ox + el[0]) / 2 - 22, (oy + el[1]) / 2 - 14, "L1 = 200", 13, DARK, "middle", 600)
    body += label((el[0] + tip[0]) / 2 - 40, (el[1] + tip[1]) / 2, "L2 = 150", 13, DARK, "middle", 600)
    body += line(tip[0], tip[1], tip[0], oy) + line(tip[0], tip[1], ox, tip[1])
    body += label(tip[0] + 10, tip[1] - 8, "tool (212.0, 244.9)", 13, ORANGE, "start", 700)
    body += label(505, 240, "a2 is measured from link 1,", 11, "#475569", "end") + label(505, 256, "not from the level", 11, "#475569", "end")
    return svg(w, h, body)


def fig_topside():
    w, h = 600, 280
    body = panel(w, h)
    ox, oy, s = 60, 240, 0.33
    body += label(150, 30, "Side view: reach r and height", 13, DARK, "middle", 700)
    body += line(30, oy, 290, oy, DARK, 2, "") + f'<rect x="{ox - 12}" y="{oy - 96}" width="24" height="96" fill="{SLATE}"/>'
    a, el, tip = arm2(ox, oy - 96, 270 * s, 300 * s, 40, -30, SLATE, 9)
    body += a + dot(*tip, 5, ORANGE) + line(tip[0], tip[1], tip[0], oy)
    body += label(ox - 18, oy - 50, "290", 11, "#475569", "end")
    body += arrow(ox, oy + 16, tip[0], oy + 16, ORANGE, 2) + label((ox + tip[0]) / 2, oy + 32, "r = 502.3", 12,
                                                                       ORANGE, "middle", 600)
    body += label(tip[0] + 6, tip[1] - 8, "z = 515.6", 12, BLUE, "start", 600)
    cx, cy = 360, 230
    body += label(460, 30, "Top view: turn by J1", 13, DARK, "middle", 700)
    body += arrow(cx, cy, cx + 200, cy, RED, 2) + arrow(cx, cy, cx, cy - 190, GREEN, 2)
    body += label(cx + 205, cy + 16, "x", 13, RED, "middle", 700) + label(cx - 12, cy - 186, "y", 13, GREEN, "middle", 700)
    r = 160
    tx, ty = cx + r * math.cos(math.radians(60)), cy - r * math.sin(math.radians(60))
    body += f'<line x1="{cx}" y1="{cy}" x2="{tx:.1f}" y2="{ty:.1f}" stroke="{SLATE}" stroke-width="9" stroke-linecap="round"/>'
    body += dot(cx, cy, 9, ORANGE) + dot(tx, ty, 6, ORANGE) + arc(cx, cy, 40, 0, 60, ORANGE, 2.5)
    body += label(cx + 46, cy - 18, "J1 = 60", 12, ORANGE, "start", 600)
    body += line(tx, ty, tx, cy) + line(tx, ty, cx, ty)
    body += label(tx, cy + 18, "x = r cos J1 = 251.1", 11, RED) + label(cx - 6, ty + 4, "y = 435.0", 11, GREEN, "end")
    return svg(w, h, body)


def fig_reach():
    w, h = 520, 330
    ox, oy, s = 260, 165, 0.42
    body = panel(w, h)
    body += f'<circle cx="{ox}" cy="{oy}" r="{350 * s:.1f}" fill="#DCFCE7" stroke="{GREEN}" stroke-width="2"/>'
    body += f'<circle cx="{ox}" cy="{oy}" r="{50 * s:.1f}" fill="{BG}" stroke="{RED}" stroke-width="2"/>'
    body += dot(ox, oy, 6, ORANGE) + label(ox - 8, oy + 4, "shoulder", 11, "#475569", "end")
    pts = [((300, 100), GREEN, "(300, 100) in reach"), ((400, 0), RED, "(400, 0) too far"),
           ((30, 20), RED, "(30, 20) too close"), ((0, 350), GREEN, "(0, 350) on the edge")]
    for (x, y), c, t in pts:
        px, py = ox + x * s, oy - y * s
        body += dot(px, py, 6, c)
        if (x, y) == (30, 20):
            body += line(px, py, ox - 90, oy - 60, c, 1.2, "") + label(ox - 94, oy - 64, t, 12, c, "end", 600)
        else:
            body += label(px + 10, py - 10, t, 12, c, "start", 600)
    body += line(ox, oy, ox - 350 * s * 0.71, oy + 350 * s * 0.71, DARK, 1.5, "")
    body += label(ox - 120, oy + 120, "350 = L1 + L2", 12, DARK, "end", 600)
    body += line(ox + 15, oy + 15, ox + 90, oy + 60, RED, 1.2, "") + label(ox + 94, oy + 64, "50 = L1 - L2", 12, RED, "start", 600)
    return svg(w, h, body)


def fig_elbows():
    w, h = 520, 300
    ox, oy, s = 90, 260, 0.95
    body = panel(w, h) + line(30, oy, 490, oy, DARK, 2, "")
    tx, ty = ox + 250 * s, oy - 150 * s
    a, _, _ = arm2(ox, oy, 200 * s, 150 * s, 2.47, 67.98, SLATE, 12)
    b, el2, _ = arm2(ox, oy, 200 * s, 150 * s, 59.45, -67.98, BLUE, 12, ghost=True)
    body += b + a + line(ox, oy, tx, ty, GREY, 1.5) + dot(tx, ty, 7, ORANGE)
    body += label(tx + 12, ty - 6, "target (250, 150)", 13, ORANGE, "start", 700)
    body += label(440, 240, "elbow down: a1 = 2.5, a2 = 68.0", 12, SLATE, "middle", 600)
    body += label(el2[0] - 20, el2[1] - 16, "elbow up: a1 = 59.5, a2 = -68.0", 12, BLUE, "start", 600)
    return svg(w, h, body)


def fig_paths():
    w, h = 520, 260
    ax, ay, bx, by = 80, 200, 440, 120
    body = panel(w, h)
    body += f'<path d="M{ax} {ay} Q 220 30 {bx} {by}" fill="none" stroke="{BLUE}" stroke-width="3" stroke-dasharray="8 6"/>'
    body += arrow(ax, ay, bx - 6, by + 2, ORANGE, 3)
    body += dot(ax, ay, 7) + dot(bx, by, 7) + label(ax, ay + 24, "start", 12) + label(bx, by + 24, "p20", 12)
    body += label(200, 70, "MoveJ: joints move together, TCP path curves", 12, BLUE, "middle", 600)
    body += label(280, 196, "MoveL: TCP in a straight line", 12, ORANGE, "middle", 600)
    body += label(260, 240, "MoveJ for free air, MoveL near the work", 12, "#475569")
    return svg(w, h, body)


def fig_trapezoid():
    w, h = 580, 280
    ox, oy = 60, 230
    sx, sy = 200, 0.8   # px per s, px per mm/s
    body = panel(w, h) + arrow(ox, oy, 520, oy, DARK, 2) + arrow(ox, oy, ox, 40, DARK, 2)
    body += label(524, oy + 4, "time", 12, DARK, "start") + label(ox + 6, 40, "speed (mm/s)", 12, DARK, "start")
    pts = [(0, 0), (0.2, 200), (2.0, 200), (2.2, 0)]
    poly = " ".join(f"{ox + t * sx:.1f},{oy - v * sy:.1f}" for t, v in pts)
    body += f'<polygon points="{poly}" fill="#FFEDD5" stroke="{ORANGE}" stroke-width="3"/>'
    t3 = 0.3464
    tri = f"{ox},{oy} {ox + t3 / 2 * sx:.1f},{oy - 173 * sy:.1f} {ox + t3 * sx:.1f},{oy}"
    body += f'<polygon points="{tri}" fill="#DBEAFE" stroke="{BLUE}" stroke-width="2.5"/>'
    body += label(ox + 1.1 * sx, oy - 200 * sy - 10, "400 mm at v200: 0.2 s up, 1.8 s cruise, 0.2 s down = 2.2 s", 12,
                  ORANGE, "middle", 600)
    body += label(ox + 0.42 * sx, oy - 120 * sy, "30 mm: a triangle, 0.35 s", 12, BLUE, "start", 600)
    for t in (0.2, 2.0, 2.2):
        body += line(ox + t * sx, oy, ox + t * sx, oy - 200 * sy) + label(ox + t * sx, oy + 18, str(t), 11)
    body += label(ox - 6, oy - 200 * sy + 4, "200", 11, DARK, "end")
    return svg(w, h, body)


def fig_frames():
    w, h = 560, 300
    s = 0.5                       # px per mm, drawn to scale
    ox, oy = 60, 170              # the base frame's origin
    a = math.radians(30)

    def pt(x, y):                 # base-frame mm -> SVG px
        return ox + x * s, oy - y * s

    body = panel(w, h) + axes(ox, oy, 60, ("X", "Y", None), (0, 90, 0)) + label(ox - 8, oy + 18, "base", 12, DARK, "middle", 600)
    wx, wy = pt(350, -100)
    corners = [(-20, -20), (240, -20), (240, 160), (-20, 160)]
    poly = " ".join("%.1f,%.1f" % pt(350 + cx * math.cos(a) - cy * math.sin(a), -100 + cx * math.sin(a) + cy * math.cos(a))
                    for cx, cy in corners)
    body += f'<polygon points="{poly}" fill="#FEF3C7" stroke="#CA8A04" stroke-width="2"/>'
    body += axes(wx, wy, 50, ("X", "Y", None), (30, 120, 0), (RED, GREEN, BLUE), 2.5)
    body += line(ox, oy, wx, wy, GREY, 1.5) + dot(wx, wy, 5)
    body += label(wx + 6, wy + 22, "table origin (350, -100), turned 30", 12, "#475569", "start")
    body += arc(wx, wy, 30, 0, 30, ORANGE, 2) + line(wx, wy, wx + 55, wy, GREY, 1.5)
    tx, ty = pt(463.2, 103.9)
    body += line(tx, ty, tx, oy, GREY, 1.2) + line(tx, ty, ox, ty, GREY, 1.2)
    body += dot(tx, ty, 7, ORANGE)
    body += line(tx, ty, 390, 52, ORANGE, 1.2, "")
    body += label(394, 48, "pPlace: (200, 120) in table", 12, ORANGE, "start", 700)
    body += label(394, 64, "= (463.2, 103.9) in base", 12, DARK, "start", 600)
    body += label(wx - 20, wy - 70, "table", 12, "#A16207", "end", 700)
    return svg(w, h, body)


def fig_tcp():
    w, h = 560, 270
    body = panel(w, h)
    for i, (name, length, col) in enumerate([("tool0", 0, DARK), ("gripper", 110, ORANGE), ("pen", 145, BLUE)]):
        cx, top = 110 + i * 170, 50
        body += f'<rect x="{cx - 40}" y="{top}" width="80" height="18" rx="4" fill="{SLATE}"/>'
        fy = top + 18
        body += line(cx - 40, fy, cx + 40, fy, ORANGE, 3, "")
        if name == "gripper":
            body += f'<rect x="{cx - 22}" y="{fy}" width="44" height="40" fill="{DARK}"/>'
            body += f'<rect x="{cx - 22}" y="{fy + 40}" width="10" height="{length - 40}" fill="{DARK}"/>'
            body += f'<rect x="{cx + 12}" y="{fy + 40}" width="10" height="{length - 40}" fill="{DARK}"/>'
        elif name == "pen":
            body += f'<rect x="{cx - 8}" y="{fy}" width="16" height="{length - 14}" fill="{BLUE}"/>'
            body += f'<polygon points="{cx - 8},{fy + length - 14} {cx + 8},{fy + length - 14} {cx},{fy + length}" fill="{DARK}"/>'
        tcp = fy + length
        body += dot(cx, tcp, 6, RED) + label(cx, tcp + 22, f"{name}: TCP {length} mm out", 12, col, "middle", 700)
        body += label(cx, top - 8, "flange", 11, "#475569")
        if length:
            body += line(cx + 50, fy, cx + 50, tcp, GREY, 1.5) + label(cx + 56, (fy + tcp) / 2, f"{length}", 11,
                                                                       DARK, "start")
    body += label(280, 254, "Flange at z = 300, pointing down: TCP z = 300, 190 and 155", 11, "#475569")
    return svg(w, h, body)


def fig_zone():
    w, h = 520, 260
    ax, ay, cx, cy, bx, by = 60, 210, 300, 60, 470, 210
    body = panel(w, h)
    body += f'<polyline points="{ax},{ay} {cx},{cy} {bx},{by}" fill="none" stroke="{GREY}" stroke-width="3" stroke-dasharray="7 5"/>'
    body += f'<circle cx="{cx}" cy="{cy}" r="55" fill="none" stroke="{ORANGE}" stroke-width="1.5" stroke-dasharray="4 4"/>'
    d1 = math.hypot(cx - ax, cy - ay)
    d2 = math.hypot(bx - cx, by - cy)
    p1 = (cx - (cx - ax) / d1 * 55, cy - (cy - ay) / d1 * 55)
    p2 = (cx + (bx - cx) / d2 * 55, cy + (by - cy) / d2 * 55)
    body += (f'<path d="M{ax} {ay} L{p1[0]:.1f} {p1[1]:.1f} Q{cx} {cy} {p2[0]:.1f} {p2[1]:.1f} L{bx} {by}" '
             f'fill="none" stroke="{ORANGE}" stroke-width="4"/>')
    body += dot(cx, cy, 6) + label(cx, cy - 12, "p20", 12, DARK, "middle", 700)
    body += label(cx + 62, cy - 4, "zone z10:", 12, ORANGE, "start", 600) + label(cx + 62, cy + 12, "start rounding here", 12, ORANGE, "start", 600)
    body += label(120, 130, "fine: stop exactly at p20", 12, "#475569", "middle", 600)
    body += label(260, 240, "z10: the TCP never stops, and misses p20 by a little", 12, ORANGE, "middle", 600)
    return svg(w, h, body)


def fig_io():
    w, h = 560, 240
    ox, sx = 110, 88   # px per second
    rows = [("diPart", [(0, 0), (1.5, 1), (4.2, 1)], BLUE), ("doGrip", [(0, 0), (1.5, 1), (3.8, 0), (4.2, 0)], ORANGE),
            ("doConveyor", [(0, 0), (1.8, 1), (4.2, 1)], GREEN)]
    body = panel(w, h)
    for i, (name, steps, c) in enumerate(rows):
        base = 70 + i * 55
        body += label(ox - 12, base, name, 13, c, "end", 700)
        pts = []
        for k, (t, v) in enumerate(steps):
            x = ox + t * sx
            y = base - v * 28
            if k:
                pts.append(f"{x:.1f},{base - steps[k - 1][1] * 28:.1f}")
            pts.append(f"{x:.1f},{y:.1f}")
        body += f'<polyline points="{" ".join(pts)}" fill="none" stroke="{c}" stroke-width="3"/>'
    body += arrow(ox, 210, ox + 4.3 * sx, 210, DARK, 1.5) + label(ox + 4.4 * sx, 214, "time (s)", 11, DARK, "start")
    for t in (0, 1.5, 1.8, 3.8):
        body += line(ox + t * sx, 30, ox + t * sx, 210, GREY, 1) + label(ox + t * sx, 228, str(t), 11)
    return svg(w, h, body)


def fig_safety():
    w, h = 560, 320
    cx, cy = 200, 170
    body = panel(w, h)
    body += f'<rect x="70" y="40" width="300" height="250" rx="6" fill="#DCFCE7" stroke="{GREEN}" stroke-width="2"/>'
    body += label(80, 58, "allowed box (TCP must stay inside)", 12, GREEN, "start", 600)
    body += f'<rect x="250" y="190" width="120" height="100" fill="#FEF9C3" stroke="{YEL}" stroke-width="2"/>'
    body += label(310, 285, "reduced speed", 11, "#854D0E", "middle", 600)
    body += f'<circle cx="{cx}" cy="{cy}" r="16" fill="{SLATE}"/>' + label(cx, cy + 34, "robot", 11, DARK)
    px, py = 470, 240
    body += arc(px, py, 70, 95, 265, RED, 2) + arc(px, py, 140, 100, 260, YEL, 2)
    body += f'<circle cx="{px}" cy="{py - 18}" r="9" fill="{DARK}"/><rect x="{px - 9}" y="{py - 8}" width="18" height="34" rx="6" fill="{DARK}"/>'
    body += label(px, py + 50, "person", 12, DARK, "middle", 600)
    body += label(470, 40, "Scanner fields:", 12, DARK, "middle", 700)
    body += label(470, 56, "over 1000 mm: full speed", 11, GREEN, "middle")
    body += label(470, 72, "500 to 1000 mm: 250 mm/s", 11, "#854D0E", "middle")
    body += label(470, 88, "under 500 mm: stop", 11, RED, "middle")
    body += dot(420, 170, 6, RED) + label(420, 160, "p2 outside: stop", 11, RED, "middle", 600)
    return svg(w, h, body)


def fig_stopping():
    w, h = 560, 170
    ox, s = 60, 2.4
    body = panel(w, h)
    body += f'<rect x="{ox}" y="60" width="{50 * s}" height="36" fill="#FDE68A"/>'
    body += f'<rect x="{ox + 50 * s}" y="60" width="{125 * s}" height="36" fill="#FECACA"/>'
    body += label(ox + 25 * s, 84, "react 50 mm", 12, DARK, "middle", 600)
    body += label(ox + 50 * s + 62 * s, 84, "brake 125 mm", 12, DARK, "middle", 600)
    body += label(ox, 46, "from 1000 mm/s: 175 mm in all", 13, DARK, "start", 700)
    body += f'<rect x="{ox}" y="120" width="{20.3 * s}" height="20" fill="{GREEN}"/>'
    body += label(ox + 20.3 * s + 8, 135, "from 250 mm/s: 20.3 mm", 12, GREEN, "start", 600)
    return svg(w, h, body)


def fig_cell_plan():
    w, h = 580, 260
    floor = 220
    body = panel(w, h) + line(20, floor, 560, floor, DARK, 2, "")
    pick, place = (130, 190), (450, 190)
    body += f'<rect x="80" y="{floor - 20}" width="100" height="20" fill="{GREY}"/>' + label(130, floor + 18, "conveyor", 11)
    body += f'<rect x="420" y="{floor - 20}" width="60" height="20" fill="#FDE68A"/>' + label(450, floor + 18, "stack", 11)
    body += f'<rect x="120" y="180" width="20" height="20" fill="{RED}"/>'
    path = (f'M{pick[0]} 70 L{pick[0]} {pick[1]} L{pick[0]} 80 Q{pick[0]} 60 {pick[0] + 30} 60 '
            f'L{place[0] - 30} 60 Q{place[0]} 60 {place[0]} 80 L{place[0]} {place[1]}')
    body += f'<path d="{path}" fill="none" stroke="{ORANGE}" stroke-width="3"/>'
    body += dot(pick[0], 70, 5) + dot(place[0], 70, 5)
    body += label(pick[0] - 8, 134, "MoveL v100 fine", 11, DARK, "end", 600)
    body += label(place[0] + 8, 134, "MoveL v100 fine", 11, DARK, "start", 600)
    body += label(290, 50, "MoveJ v500 z20 (free air)", 12, ORANGE, "middle", 600)
    body += label(pick[0] + 8, 92, "approach: Offs(+80)", 11, "#475569", "start")
    body += label(290, 245, "approach, work, retract at both ends", 12, "#475569")
    return svg(w, h, body)


def fig_nodes():
    w, h = 600, 180
    boxes = [(78, "camera"), (226, "planner"), (380, "arm_controller"), (528, "ROS view")]
    body = panel(w, h)
    for x, t in boxes:
        body += f'<rect x="{x - 58}" y="70" width="116" height="44" rx="22" fill="{SLATE}"/>'
        body += label(x, 97, t, 12, "#fff", "middle", 600)
    topics = ["/part_pose", "/target", "/joint_states"]
    for i, t in enumerate(topics):
        x1, x2 = boxes[i][0] + 58, boxes[i + 1][0] - 58
        body += arrow(x1, 92, x2 - 2, 92, ORANGE, 2.5) + label((x1 + x2) / 2, 60, t, 11, ORANGE, "middle", 600)
    body += label(300, 150, "Nodes (round boxes) publish and subscribe to topics (arrows).", 12, "#475569")
    return svg(w, h, body)


def fig_tf():
    w, h = 600, 300
    nodes = {"world": (300, 40), "base_link": (300, 100), "link_1 ... link_6": (180, 160), "tool0": (180, 215),
             "gripper_tcp": (180, 270), "table": (420, 160), "part": (420, 215)}
    edges = [("world", "base_link"), ("base_link", "link_1 ... link_6"), ("link_1 ... link_6", "tool0"),
             ("tool0", "gripper_tcp"), ("base_link", "table"), ("table", "part")]
    body = panel(w, h)
    for a, b in edges:
        (x1, y1), (x2, y2) = nodes[a], nodes[b]
        body += arrow(x1, y1 + 15, x2, y2 - 17, SLATE, 2)
    for n, (x, y) in nodes.items():
        c = ORANGE if n in ("table", "part") else DARK
        body += f'<rect x="{x - 72}" y="{y - 15}" width="144" height="30" rx="7" fill="#fff" stroke="{c}" stroke-width="2"/>'
        body += label(x, y + 5, n, 12, c, "middle", 600)
    body += label(500, 100, "table = your work object", 11, ORANGE, "start", 600)
    body += label(560, 280, "Each arrow is one transform: parent to child.", 11, "#475569", "end")
    return svg(w, h, body)


def fig_lab():
    w, h = 600, 300
    body = panel(w, h)
    body += f'<rect x="20" y="20" width="330" height="260" rx="10" fill="#0F172A"/>'
    rob, tcp = robot_side(150, 250, 0.8)
    body += rob + label(185, 40, "3D view", 12, "#fff", "middle", 600)
    body += f'<rect x="30" y="30" width="58" height="20" rx="10" fill="{ORANGE}"/>' + label(59, 44, "T1", 11, "#fff", "middle", 700)
    body += f'<rect x="270" y="30" width="70" height="22" rx="6" fill="{RED}"/>' + label(305, 45, "E-stop", 11, "#fff", "middle", 700)
    tabs = ["Jog", "Code", "Points", "I/O", "Frames", "Safety", "Data", "ROS view"]
    for i, t in enumerate(tabs):
        x = 365 + (i % 4) * 56
        y = 24 + (i // 4) * 28
        body += f'<rect x="{x}" y="{y}" width="52" height="22" rx="5" fill="{SLATE if t != "Code" else ORANGE}"/>'
        body += label(x + 26, y + 15, t, 9.5, "#fff", "middle", 600)
    body += f'<rect x="365" y="86" width="220" height="194" rx="8" fill="#fff" stroke="{GREY}"/>'
    lines_ = ["Kids | Industrial", "PROC main()", "  MoveJ p10, v200, fine, tool0;", "  MoveL p20, v100, fine, tool0;",
              "ENDPROC", "", "[ Run ]  [ Stop ]  [ Teach ]"]
    for i, t in enumerate(lines_):
        body += label(375, 108 + i * 22, t, 10, DARK if i else ORANGE, "start", 600 if i in (0, 6) else 400)
    return svg(w, h, body)


FIG = {"cell": fig_cell(), "jog": fig_jog(), "arm6": fig_arm6(), "twolink": fig_twolink(), "topside": fig_topside(),
       "reach": fig_reach(), "elbows": fig_elbows(), "paths": fig_paths(), "trapezoid": fig_trapezoid(),
       "frames": fig_frames(), "tcp": fig_tcp(), "zone": fig_zone(), "io": fig_io(), "safety": fig_safety(),
       "stopping": fig_stopping(), "cell_plan": fig_cell_plan(), "nodes": fig_nodes(), "tf": fig_tf(),
       "lab": fig_lab()}

CAPTION = {
    "cell": "A robot cell: the arm, its controller, and the teach pendant with the emergency stop.",
    "jog": "Three ways to jog. Know which one you are in before you press a button.",
    "arm6": "The six joints of an industrial arm.",
    "twolink": "The flat two-link arm: the angles and the tool's position.",
    "topside": "From flat to 3D: work out r and the height from the side, then turn by J1 from above.",
    "reach": "The reach ring of the arm with L1 = 200 and L2 = 150 (not to scale).",
    "elbows": "One point, two answers: elbow down and elbow up.",
    "paths": "MoveJ and MoveL between the same two points.",
    "trapezoid": "Speed against time: a long move is a trapezoid, a short one a triangle.",
    "frames": "A point taught in the work object table, and the same point in the base frame.",
    "tcp": "Three tools on the same flange: three different TCPs.",
    "zone": "fine stops at the point; a zone rounds the corner.",
    "io": "The I/O log as signals over time.",
    "safety": "A safety zone, a reduced-speed zone and a scanner, seen from above.",
    "stopping": "Stopping distance: the reaction part and the braking part.",
    "cell_plan": "One pick and place, seen from the side.",
    "nodes": "A tiny ROS 2 system: three nodes talking on three topics.",
    "tf": "The TF tree of the cell.",
    "lab": "The virtual arm lab in Industrial mode (sketch).",
}


def figure(key, cls=""):
    return f'<div class="figure {cls}">{FIG[key]}<p class="cap">{e(CAPTION[key])}</p></div>'


# ------------------------------------------------------------------------- page building
def section_html(sec):
    h, ps, extra = sec
    out = f"<h3>{e(h)}</h3>" + "".join(para(p) for p in ps)
    if isinstance(extra, str):
        out += code(extra)
    elif extra:
        _, header, rows = extra
        out += table(header, rows)
    return out


def tasks_html(week, hints):
    rows = []
    for i, (t, hint) in enumerate(zip(week["tasks"], hints), start=1):
        head = ('<div class="task-head"><h3>This week\'s graded tasks</h3><p class="small">Write them on the course\'s '
                'task page and press Submit. The grader checks what your program prints, so match the text exactly: '
                'spaces, capitals and decimals.</p>') if i == 1 else ""
        rows.append(head + f'<div class="task"><div class="tn">{i}</div><div><h4>{e(t["title"])} <span>{t["points"]} '
                    f'points</span></h4><p>{ic(t["prompt"])}</p><p class="hint"><b>Hint:</b> {ic(hint)}</p></div></div>'
                    + ("</div>" if i == 1 else ""))
    return "".join(rows)


def worked_html(worked):
    out = ""
    for title, steps, result in worked:
        li = "".join(f"<li>{ic(s)}</li>" for s in steps)
        out += (f'<div class="box worked"><div class="m-tag">Worked example</div><h3>{e(title)}</h3><ol>{li}</ol>'
                f'<p class="result"><b>Answer:</b> {ic(result)}</p></div>')
    return out


def chapter(n, ch, week, mission):
    learn = "".join(f"<li>{ic(t)}</li>" for t in week["topics"])
    intro = "".join(para(p) for p in ch["intro"])
    secs = ch["sections"]
    # put the figures between the sections, so the pictures sit near their text
    figs = list(ch["figs"])
    step = max(1, len(secs) // (len(figs) + 1))
    body = ""
    for i, s in enumerate(secs):
        body += section_html(s)
        if figs and (i + 1) % step == 0 and i + 1 < len(secs):
            body += figure(figs.pop(0))
    body += "".join(figure(f) for f in figs)
    walk = "".join(f"<li>{ic(s)}</li>" for s in mission["walk"])
    tryit = "".join(f"<li>{ic(s)}</li>" for s in ch["tryit"])
    check = "".join(f"<li>{ic(q)}</li>" for q, _ in ch["check"])
    mistakes = "".join(f"<li>{ic(s)}</li>" for s in ch["mistakes"])
    industry = "".join(para(p) for p in ch["industry"])
    boss = ' <span class="boss">Boss week</span>' if week.get("boss") else ""
    return f'''
<section class="chapter" id="ch{n}">
  <div class="ch-head">
    <div class="ch-num">Week {n}</div>
    <h2>{e(week["title"])}{boss}</h2>
    <p class="tagline">{e(week["tagline"])}</p>
  </div>
  <div class="learn"><b>This week you will learn</b><ul>{learn}</ul></div>
  {intro}
  {body}
  {worked_html(ch["worked"])}
  <div class="box industry"><div class="m-tag">In industry</div>{industry}</div>
  <div class="mission"><div class="m-tag">Run it in the virtual lab</div><h3>Mission {n}: {e(mission["title"])}</h3>
    <p><b>The room:</b> {ic(mission["room"])}</p><p><b>Goal:</b> {ic(mission["goal"])}</p><ol>{walk}</ol></div>
  <div class="tasks">{tasks_html(week, ch["hints"])}</div>
  <div class="two">
    <div class="box try"><h3>Try this</h3><ul>{tryit}</ul></div>
    <div class="box check"><h3>Check yourself</h3><ol>{check}</ol></div>
    <div class="box oops"><h3>Common mistakes</h3><ul>{mistakes}</ul></div>
  </div>
</section>'''


LOGO = ('<svg viewBox="3 0 58 62" width="34" height="36"><rect x="9.5" y="24.5" width="45" height="33" rx="11" '
        'fill="none" stroke="#fff" stroke-width="5"/><line x1="32" y1="24" x2="32" y2="17.5" stroke="#fff" '
        'stroke-width="5" stroke-linecap="round"/><circle fill="#fff" cx="24" cy="41" r="4.5"/><circle fill="#fff" '
        'cx="40" cy="41" r="4.5"/><path d="M32 1C32.9 7.3 34.7 9.1 41 10C34.7 10.9 32.9 12.7 32 19C31.1 12.7 29.3 '
        '10.9 23 10C29.3 9.1 31.1 7.3 32 1Z" fill="#FF6B2B"/></svg>')


def cover_art():
    floor = 300
    rob, tcp = robot_side(200, floor, 1.35)
    body = (f'<circle cx="200" cy="170" r="150" fill="{ORANGE}" fill-opacity=".16"/>'
            f'<circle cx="200" cy="170" r="110" fill="none" stroke="{ORANGE}" stroke-opacity=".5" stroke-width="2" '
            f'stroke-dasharray="6 8"/>')
    body += rob.replace(SLATE, "#CBD5E1").replace(DARK, "#E5E7EB")
    body += f'<rect x="{tcp[0] - 16}" y="{tcp[1]}" width="32" height="22" fill="{ORANGE}"/>'
    body += axes(80, 280, 42, ("X", "Y", "Z"), (0, 90, 215))
    return svg(400, 330, body, "art")


def build():
    weeks = ROBOT_IND["weeks"]
    toc = "".join(f'<li><a href="#ch{i}"><span>Week {i}</span>{e(w["title"])}</a></li>'
                  for i, w in enumerate(weeks, start=1))
    cmd_rows = "".join(f"<tr><td><code>{e(c)}</code></td><td>{e(d)}</td></tr>" for c, d in COMMANDS)
    data_rows = "".join(f"<tr><th>{e(a)}</th><td>{ic(b)}</td></tr>" for a, b in SPEED_ZONE)
    lang = table(["", "ABB RAPID", "KUKA KRL", "FANUC TP", "UR URScript", "ROS 2 + MoveIt"],
                 [list(r) for r in LANG], "lang")
    glossary = "".join(f'<tr><td>{e(a)}</td><td class="bn">{e(b)}</td><td>{e(c)}</td></tr>' for a, b, c in GLOSSARY)
    rules = "".join(f"<li>{e(r)}</li>" for r in SAFETY_RULES)
    plan = "".join(f"<tr><td>{a}</td><td><b>{b}</b></td><td>{c}</td></tr>" for a, b, c in CLASS_PLAN)
    notes = "".join(f'<tr><td>Week {i}</td><td>{e(w["title"])}</td><td>{e(nn)}</td></tr>'
                    for i, (w, nn) in enumerate(zip(weeks, TEACHER_NOTES), start=1))
    answers = "".join(f'<div class="ans"><h4>Mission {i}: {e(m["title"])}</h4>{code(m["answer"])}</div>'
                      for i, m in enumerate(MISSIONS, start=1))
    keys = ""
    for i, w in enumerate(weeks, start=1):
        keys += f'<h3>Week {i}: {e(w["title"])}</h3><div class="answers">'
        for t in w["tasks"]:
            keys += (f'<div class="ans"><h4>{e(t["title"])} ({t["points"]} points)</h4>{code(t["solution"])}'
                     f'<p class="small">Prints:</p>{code(t["expected"])}</div>')
        keys += "</div>"
    check_ans = "".join(f'<li><b>Week {i}.</b> ' + " ".join(f"{ic(q)} <i>{ic(a)}</i>" for q, a in ch["check"]) + "</li>"
                        for i, ch in enumerate(CH, start=1))
    chapters = "".join(chapter(i, ch, w, m) for i, (ch, w, m) in enumerate(zip(CH, weeks, MISSIONS), start=1))
    outcomes = "".join(f"<li>{e(o)}</li>" for o in ROBOT_IND["page"]["outcomes"])
    total_tasks = sum(len(w["tasks"]) for w in weeks)
    total_points = sum(t["points"] for w in weeks for t in w["tasks"])
    week_rows = "".join(f'<tr><td>{i}</td><td><b>{e(w["title"])}</b><br><span class="small">{e(w["tagline"])}</span>'
                        f'</td><td>{e(m["title"])}</td><td>{len(w["tasks"])} ({sum(t["points"] for t in w["tasks"])} '
                        f'points)</td></tr>' for i, (w, m) in enumerate(zip(weeks, MISSIONS), start=1))

    return f'''
<section class="cover">
  <div class="brand">{LOGO}<span>IGNITE <b>LAB</b></span></div>
  <div class="cover-art">{cover_art()}</div>
  <p class="kicker">Course 5 &nbsp;·&nbsp; Industrial track &nbsp;·&nbsp; Class 9 to 12 and university</p>
  <h1>Industrial Robot Programming</h1>
  <p class="sub">{e(ROBOT_IND["page"]["tagline"])}</p>
  <p class="meta">Guide book &nbsp;·&nbsp; 8 weeks &nbsp;·&nbsp; {total_tasks} graded tasks &nbsp;·&nbsp; 8 lab missions
  &nbsp;·&nbsp; virtual robot, nothing to buy</p>
</section>

<section class="page-section">
  <h2 class="plain">Contents</h2>
  <ol class="toc">
    <li><a href="#how"><span>Start</span>How this course works</a></li>
    <li><a href="#lab"><span>Start</span>The virtual arm lab in Industrial mode</a></li>
    <li><a href="#commands"><span>Start</span>Command card</a></li>
    {toc}
    <li><a href="#langs"><span>End</span>One move in five robot languages</a></li>
    <li><a href="#safety"><span>End</span>Safety rules</a></li>
    <li><a href="#glossary"><span>End</span>Words in English and Bangla</a></li>
    <li><a href="#teachers"><span>End</span>For teachers: class plan, answers and keys</a></li>
  </ol>
  <div class="box welcome"><h3>Welcome, robot programmer</h3><p>In eight weeks you will learn to program a factory
  robot arm the way it's done in industry: jog it on a teach pendant, teach points, write MoveJ and MoveL programs,
  set speed and zones, use tool and work-object frames, drive a gripper with I/O signals, and keep people safe. In
  the last week you build a full pick-and-place cell, and see the same robot through ROS 2.</p>
  <p><b>You don't need a robot.</b> Everything runs in the Ignite Lab virtual arm lab, in your browser: an industrial
  6-axis arm with real joint limits, speeds, motor torques and safety stops. A crash costs nothing, so try things.
  The ideas and the language are the ones used on real ABB, KUKA, FANUC and Universal Robots arms.</p></div>
  <div class="box"><h3>Before you start</h3><ul>
    <li>Basic Python: variables, if, for and while loops, lists and functions. The Python courses on Ignite Lab
    cover it.</li>
    <li>School maths: sin, cos, Pythagoras. The book explains the rest step by step.</li>
    <li>A computer with Chrome or Edge. A phone works for reading and tasks, but the 3D lab is easier on a bigger
    screen.</li></ul></div>
</section>

<section class="page-section" id="how">
  <h2 class="plain">How this course works</h2>
  <div class="three">
    <div class="box"><div class="big">1</div><h3>Live class</h3><p>Once a week, 75 minutes online with your teacher. You
    learn the week's idea, see it in the lab and run the mission together.</p></div>
    <div class="box"><div class="big">2</div><h3>Lab mission</h3><p>Run the week's mission yourself in the virtual arm
    lab, in Industrial mode. It counts when your program completes it.</p></div>
    <div class="box"><div class="big">3</div><h3>Graded tasks</h3><p>Three or four Python tasks each week. The grader
    checks what your program prints when you press Submit.</p></div>
  </div>
  <h3>What you'll be able to do</h3><ul class="outcomes">{outcomes}</ul>
  <h3>The eight weeks</h3>
  <table class="cmds"><thead><tr><th>Week</th><th>Topic</th><th>Lab mission</th><th>Tasks</th></tr></thead>
  <tbody>{week_rows}</tbody></table>
  <h3>Good to know</h3>
  <ul>
    <li>Weeks 1 and 2 are free. The rest comes with the Industrial track.</li>
    <li>The graded tasks run on Ignite Lab's server, not in the lab, so they can't move the robot. Instead they ask
    you to work out what the controller works out: positions, angles, move times, frames, I/O logs, cycle times. Some
    ask you to print robot code. The lab missions are where the robot moves.</li>
    <li>There are {total_tasks} graded tasks worth {total_points} points in all. Week 8 is the boss week.</li>
    <li>Each chapter has worked examples. Do them with a pencil and a calculator before the tasks.</li>
    <li>Stuck? Read the error: it tells you the line. Check the hint under the task. Then ask in the live class.</li>
  </ul>
</section>

<section class="page-section" id="lab">
  <h2 class="plain">The virtual arm lab in Industrial mode</h2>
  {para("Open it from your dashboard: Robot Lab, then Arm. At the top of the Code tab, switch the language from Kids to Industrial. Kids mode is the simple language from the beginner lessons (MOVEJ, MOVEL, OPEN, CLOSE). Industrial mode is the RAPID-style language this course uses. Both drive the same robot.")}
  {figure("lab", "small")}
  <table class="grid">
  <tr><th>3D view</th><td>The arm, the bench and the parts. Drag to turn the view, scroll to zoom. The mode badge (T1 or Auto) and the E-stop button sit on top.</td></tr>
  <tr><th>Jog</th><td>Move the arm by hand in Joint, World or Tool mode, like a pendant. In T1 hold Enable (or Shift) while you jog. Press <b>Teach</b> to save where the TCP is as a new point.</td></tr>
  <tr><th>Code</th><td>Write your program. Run starts at the cursor's PROC (main by default). The Output box shows TPWrite text and errors with their line number.</td></tr>
  <tr><th>Points</th><td>Every taught point, with <b>Go to</b> (move there in T1) and <b>Modify position</b> (save where the TCP is now into that point).</td></tr>
  <tr><th>I/O</th><td>Every digital input and output, live. Click an output to switch it by hand.</td></tr>
  <tr><th>Frames</th><td>Tools and work objects: their numbers, the 4-point TCP method and the 3-point work-object method.</td></tr>
  <tr><th>Safety</th><td>The allowed box, reduced-speed zones, the person and the scanner fields, and joint ranges.</td></tr>
  <tr><th>Data</th><td>The arm's joint limits, speeds and DH table, and a cycle timer.</td></tr>
  <tr><th>ROS view</th><td>The same robot as ROS 2 sees it: nodes, topics and the TF tree (week 8).</td></tr></table>
  <h3>Rules the lab follows, like a real controller</h3>
  <ul>
    <li><b>T1</b> caps the TCP at 250 mm/s and needs Enable held. <b>Auto</b> runs at full speed and stops if the
    cell door opens.</li>
    <li>Joints stop at their soft limits. A move that can't be reached, passes a singularity or hits something is
    stopped with a message.</li>
    <li><b>E-stop</b> stops everything. Release it, press Reset, then Motors on.</li>
    <li><b>Speed override</b> (the slider) scales every speed. Start new programs at 25%.</li>
    <li>Every move is timed. The Data tab shows the cycle time of your last run.</li>
  </ul>
</section>

<section class="page-section" id="commands">
  <h2 class="plain">Command card</h2>
  {para("Keep this page open while you write programs. Every instruction ends with a semicolon. Points are in mm, angles in degrees, time in seconds.")}
  <table class="cmds"><thead><tr><th>Write</th><th>What it does</th></tr></thead><tbody>{cmd_rows}</tbody></table>
  <table class="grid">{data_rows}</table>
  <h3>A whole program</h3>
  {code("""MODULE PickPlace
  CONST robtarget pPick  := [[0, 0, 0], [0, 1, 0, 0]];
  CONST robtarget pPlace := [[200, 120, 0], [0, 1, 0, 0]];

  PROC main()
    MoveJ Offs(pPick, 0, 0, 80), v500, z20, gripper \\WObj:=table;
    MoveL pPick, v100, fine, gripper \\WObj:=table;
    SetDO doGrip, 1;
    WaitTime 0.3;
    MoveL Offs(pPick, 0, 0, 80), v200, z10, gripper \\WObj:=table;
    MoveJ Offs(pPlace, 0, 0, 80), v500, z20, gripper \\WObj:=table;
    MoveL pPlace, v100, fine, gripper \\WObj:=table;
    SetDO doGrip, 0;
  ENDPROC
ENDMODULE""")}
</section>

{chapters}

<section class="page-section" id="langs">
  <h2 class="plain">One move in five robot languages</h2>
  {para("Every robot maker has its own language, but the ideas are the same everywhere: joint moves and straight moves, taught points, a tool frame, a work frame, speed, blending and I/O. Learn them once here, and any maker's manual becomes readable.")}
  {lang}
  <h3>The same pick in RAPID and URScript</h3>
  <div class="answers">
  <div class="ans"><h4>ABB RAPID</h4>{code("""MoveJ Offs(pPick, 0, 0, 80), v500, z20, gripper;
MoveL pPick, v100, fine, gripper;
SetDO doGrip, 1;
WaitTime 0.3;
MoveL Offs(pPick, 0, 0, 80), v200, z10, gripper;""")}</div>
  <div class="ans"><h4>Universal Robots URScript</h4>{code("""above = pose_add(pick, p[0, 0, 0.08, 0, 0, 0])
movej(get_inverse_kin(above), a=1.4, v=1.05, r=0.02)
movel(pick, a=1.2, v=0.1)
set_digital_out(0, True)
sleep(0.3)
movel(above, a=1.2, v=0.2, r=0.01)""")}</div></div>
  <p class="small">URScript uses metres and radians, and pose_add for offsets. ROS 2 with MoveIt does the same with a
  pose goal for the approach and a Cartesian path for the last 80 mm.</p>
</section>

<section class="page-section" id="safety">
  <h2 class="plain">Safety rules</h2>
  {para("This course uses a virtual robot, so nobody can get hurt. But you are learning a job where safety matters more than speed. Learn the habits now, while mistakes are free.")}
  <ol class="rules">{rules}</ol>
  <div class="box oops"><h3>Remember</h3><p>Your program is not a safety system. Safety zones, door switches,
  scanners and the e-stop protect people even when a program is wrong. Never switch them off.</p></div>
</section>

<section class="page-section" id="glossary">
  <h2 class="plain">Words in English and Bangla</h2>
  <table class="cmds"><thead><tr><th>English</th><th>বাংলা</th><th>Meaning</th></tr></thead><tbody>{glossary}</tbody></table>
  <div class="box welcome"><h3>You finished the course</h3><p>Run all eight missions and pass the graded tasks to earn
  the course certificate. Then plan your own cell: a sorting station, a box-packing line, or a drawing robot. Draw
  it, list the moves, work out the cycle time, and build it in the lab. Next: the Industrial Drone Programming
  course uses the same ideas (frames, setpoints, safety) for drones.</p></div>
</section>

<section class="page-section" id="teachers">
  <h2 class="plain">For teachers: class plan, answers and keys</h2>
  {para("Each week has one 75-minute live online class. Schedule all eight at once in Live classes: open the week 1 live module, then Schedule a class with Repeat every week. This plan works for every week.")}
  <table class="cmds"><thead><tr><th>Minutes</th><th>Part</th><th>What happens</th></tr></thead><tbody>{plan}</tbody></table>
  <h3>One idea for each week</h3>
  <table class="cmds"><thead><tr><th>Week</th><th>Topic</th><th>In the live class</th></tr></thead><tbody>{notes}</tbody></table>
  <h3>Mission answers</h3>
  {para("One working answer for each lab mission. Students' answers can be different and still be right: check that the mission's goal is met, then look at speed, zones and how easy the program is to read.")}
  <div class="answers">{answers}</div>
  <h3>Check yourself: answers</h3><ul class="checkans">{check_ans}</ul>
</section>

<section class="page-section" id="keys">
  <h2 class="plain">Graded tasks: answer keys</h2>
  {para("One correct answer for each graded task, and what it prints. The grader accepts any program whose printed output contains the expected text, so other answers are fine too. Keep this part away from students until the week is over.")}
  {keys}
</section>'''


CSS = r"""
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Noto+Sans+Bengali:wght@400;600&family=JetBrains+Mono:wght@400;600&display=block');
@page { size: A4; margin: 16mm 15mm 18mm; @bottom-right { content: counter(page); font: 9pt Poppins, sans-serif; color: #71717A; } @bottom-left { content: "Ignite Lab · Industrial Robot Programming guide book"; font: 8pt Poppins, sans-serif; color: #A1A1AA; } }
@page :first { margin: 0; @bottom-right { content: none; } @bottom-left { content: none; } }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { font-family: Poppins, "Noto Sans Bengali", sans-serif; color: #18181B; font-size: 10.5pt; line-height: 1.55; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
a { color: inherit; text-decoration: none; }
p { margin: 0 0 8px; }
code, pre { font-variant-ligatures: none; font-feature-settings: "liga" 0, "calt" 0; }
code { font-family: "JetBrains Mono", Consolas, monospace; font-size: 0.9em; background: #F4F4F5; padding: 0 3px; border-radius: 3px; }
pre.code { background: #18181B; color: #F4F4F5; border-radius: 8px; padding: 9px 13px; font-size: 8.6pt; line-height: 1.45; margin: 4px 0 12px; break-inside: avoid; white-space: pre-wrap; overflow-wrap: anywhere; }
h3 + pre.code, p + pre.code { break-before: avoid; }
.figure.small svg { width: 62%; }
.task-head { break-inside: avoid; }
pre.code code { background: none; padding: 0; color: inherit; font-size: 1em; }
h2 { font-size: 22pt; line-height: 1.15; margin: 0 0 4px; letter-spacing: -0.3px; }
h2.plain { margin-bottom: 14px; }
h3 { font-size: 12.5pt; margin: 14px 0 6px; break-after: avoid; }
h4 { margin: 0 0 2px; font-size: 10.5pt; }
ul, ol { margin: 0 0 8px; padding-left: 20px; }
li { margin-bottom: 3px; }
.small { font-size: 9pt; color: #52525B; }
.page-section, .chapter { break-before: page; }
.cover { height: 297mm; background: #18181B; color: #fff; padding: 22mm 20mm; display: flex; flex-direction: column; position: relative; overflow: hidden; }
.brand { display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 17pt; letter-spacing: 1px; }
.brand b { color: #FF6B2B; }
.cover-art { margin: 16mm auto 6mm; width: 120mm; }
.cover-art svg { width: 100%; }
.cover .kicker { color: #FB923C; font-weight: 600; margin-top: auto; font-size: 11pt; }
.cover h1 { font-size: 40pt; margin: 2mm 0 3mm; line-height: 1.05; letter-spacing: -1px; }
.cover .sub { font-size: 13pt; color: #D4D4D8; max-width: 150mm; }
.cover .meta { color: #A1A1AA; font-size: 10pt; margin-top: 6mm; }
.toc { list-style: none; padding: 0; columns: 1; }
.toc li { border-bottom: 1px solid #E4E4E7; padding: 6px 0; margin: 0; }
.toc a { display: flex; gap: 14px; font-weight: 500; }
.toc span { width: 60px; color: #EA580C; font-weight: 600; font-size: 9pt; padding-top: 2px; }
.box { border: 1px solid #E4E4E7; border-radius: 10px; padding: 10px 14px; margin: 10px 0; break-inside: avoid; }
.box h3 { margin-top: 0; }
.box p:last-child, .box ul:last-child, .box ol:last-child { margin-bottom: 0; }
.welcome { background: #FFF7ED; border-color: #FED7AA; }
.three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.three .box { margin: 0; }
.big { font-size: 26pt; font-weight: 800; color: #EA580C; line-height: 1; }
.outcomes li::marker { color: #EA580C; }
table { width: 100%; border-collapse: collapse; margin: 6px 0 12px; font-size: 9.4pt; break-inside: auto; }
th, td { text-align: left; vertical-align: top; padding: 5px 8px; border-bottom: 1px solid #E4E4E7; }
thead th { background: #18181B; color: #fff; font-weight: 500; }
table.grid th { width: 20%; color: #EA580C; }
tr { break-inside: avoid; }
td.bn { font-family: "Noto Sans Bengali", sans-serif; }
table.lang { font-size: 8.2pt; }
table.lang td:first-child { font-weight: 600; width: 13%; }
table.lang code { font-size: 0.95em; }
.figure { margin: 10px 0 12px; text-align: center; break-inside: avoid; }
.figure svg { width: 78%; max-height: 72mm; }
.cap { font-size: 8.8pt; color: #52525B; margin-top: 2px; font-style: italic; }
.ch-head { background: #18181B; color: #fff; border-radius: 12px; padding: 14px 18px; margin-bottom: 12px; border-left: 8px solid #EA580C; }
.ch-num { font-weight: 600; font-size: 10pt; color: #FB923C; }
.ch-head h2 { color: #fff; }
.tagline { margin: 2px 0 0; font-size: 11pt; opacity: 0.95; }
.boss { background: #EA580C; font-size: 9pt; padding: 2px 8px; border-radius: 99px; vertical-align: 5px; margin-left: 6px; }
.learn { background: #FFF7ED; border-left: 4px solid #EA580C; padding: 8px 14px; border-radius: 6px; margin-bottom: 10px; break-inside: avoid; }
.learn ul { margin: 4px 0 0; }
.worked { background: #F8FAFC; border-color: #CBD5E1; }
.worked .m-tag { color: #334155; }
.result { background: #ECFDF5; border-radius: 6px; padding: 4px 8px; }
.industry { background: #EFF6FF; border-color: #BFDBFE; }
.industry .m-tag { color: #1D4ED8; }
.mission { background: #FFF7ED; border-left: 4px solid #EA580C; border-radius: 6px; padding: 10px 14px; margin: 12px 0; break-inside: avoid; }
.mission h3 { margin: 0 0 6px; }
.m-tag { color: #C2410C; font-weight: 600; font-size: 9pt; }
.task { display: flex; gap: 10px; border: 1px solid #E4E4E7; border-radius: 8px; padding: 8px 12px; margin-bottom: 6px; break-inside: avoid; }
.task p { margin: 0 0 4px; font-size: 9.5pt; }
.task .hint { color: #0F766E; font-size: 9pt; margin: 0; }
.tn { width: 24px; height: 24px; border-radius: 50%; background: #18181B; color: #fff; font-weight: 700; font-size: 10pt; display: grid; place-items: center; flex-shrink: 0; }
.task h4 span { color: #EA580C; font-weight: 500; font-size: 9pt; margin-left: 6px; }
.two { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; break-inside: avoid; font-size: 9.4pt; }
.two .box { margin: 6px 0; }
.try { background: #F0FDF4; border-color: #BBF7D0; }
.check { background: #F0F9FF; border-color: #BAE6FD; }
.oops { background: #FEF2F2; border-color: #FECACA; }
.answers { columns: 2; column-gap: 12px; }
.ans { break-inside: avoid; }
.ans pre.code { font-size: 7.6pt; }
.checkans li { margin-bottom: 6px; }
.checkans i { color: #0F766E; font-style: normal; font-weight: 500; }
.rules li { margin-bottom: 8px; font-size: 11pt; }
"""


def main():
    doc = (f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Industrial Robot Programming: guide '
           f'book</title><style>{CSS}</style></head><body>{build()}</body></html>')
    with open(OUT_HTML, "w", encoding="utf-8") as f:
        f.write(doc)
    print("wrote", OUT_HTML)
    if "--html" in sys.argv:
        return
    os.makedirs(os.path.dirname(OUT_PDF), exist_ok=True)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--no-pdf-header-footer", "--virtual-time-budget=20000",
                    f"--print-to-pdf={OUT_PDF}", "file:///" + OUT_HTML.replace("\\", "/")], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    print("wrote", OUT_PDF)
    if os.path.isdir(os.path.dirname(REVIEW_COPY)):
        shutil.copyfile(OUT_PDF, REVIEW_COPY)
        print("copied to", REVIEW_COPY)


if __name__ == "__main__":
    main()
