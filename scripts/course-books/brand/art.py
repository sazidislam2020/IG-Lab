"""Ignite Lab course art: one look for every course item (cover, congratulation picture, guide book cover,
syllabus header).

The idea: every course is drawn as an engineering drawing sheet. A deep field in the course colour with a fine
grid, a sheet frame with zone marks, a technical line drawing of what the course builds (a flowchart, a chart, a
graph, a drone, a robot arm, a drone in the NED frame) with dimension lines in Ignite orange, and a title block in
the corner, as on a real drawing. The Ignite Lab mark (the robot head with the orange spark) signs every sheet.

Everything here returns SVG text; render.py turns it into WebP images and the PDF builders embed it.
"""
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))

ORANGE = "#FF6B2B"
LINE = "#EAF0F7"      # the drawing's ink: off-white on the dark field
NAVY = "#0A1222"      # mixed into the course colour to make the field
FONT = "'Space Grotesk', 'Inter', sans-serif"


# ---------------------------------------------------------------- colour helpers
def _rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def _hex(c):
    return "#" + "".join(f"{max(0, min(255, round(v))):02X}" for v in c)


def mix(a, b, t):
    """t = 0 gives a, t = 1 gives b."""
    a, b = _rgb(a), _rgb(b)
    return _hex([a[i] + (b[i] - a[i]) * t for i in range(3)])


def palette(accent):
    return {
        "accent": accent,
        "field": mix(accent, NAVY, 0.74),       # the sheet
        "field2": mix(accent, NAVY, 0.62),      # lighter panels on the sheet
        "glow": mix(accent, "#FFFFFF", 0.35),   # highlights in the drawing
        "soft": mix(accent, "#FFFFFF", 0.80),   # pale tint (paper documents)
        "deep": mix(accent, NAVY, 0.45),
    }


# ---------------------------------------------------------------- the courses
COURSES = {
    "beginner": dict(num=1, accent="#16A34A", level="Beginner", weeks=8,
                     lines=["Python", "Starter"], short="Python Starter",
                     tag="Your first programs, one small step at a time."),
    "intermediate": dict(num=2, accent="#2563EB", level="Intermediate", weeks=8,
                         lines=["Python for", "Data Analysis"], short="Python for Data Analysis",
                         tag="Turn tables into answers with pandas and honest charts."),
    "expert": dict(num=3, accent="#7C3AED", level="Expert", weeks=8,
                   lines=["Olympiad", "Coding Puzzles"], short="Olympiad Coding Puzzles",
                   tag="Contest-level problems, solved step by step."),
    "drone": dict(num=4, accent="#0284C7", level="Beginner", weeks=8,
                  lines=["Drone", "Coding"], short="Drone Coding",
                  tag="Program a drone in Python, from first takeoff to an obstacle course."),
    "robot_industrial": dict(num=5, accent="#EA580C", level="Industrial", weeks=8,
                             lines=["Industrial", "Robot", "Programming"], short="Industrial Robot Programming",
                             tag="Jog, teach, move, frames, I/O and safety, the way factories do."),
    "drone_industrial": dict(num=6, accent="#0F766E", level="Industrial", weeks=8,
                             lines=["Industrial", "Drone", "Programming"], short="Industrial Drone Programming",
                             tag="Tello SDK, async Python, NED frames and failsafes."),
}


# ---------------------------------------------------------------- SVG primitives
def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def text(x, y, s, size=16, fill=LINE, anchor="start", weight=500, opacity=1, family=FONT, extra=""):
    return (f'<text x="{x:.1f}" y="{y:.1f}" font-family="{family}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}" fill-opacity="{opacity}" text-anchor="{anchor}" {extra}>{esc(s)}</text>')


def ln(x1, y1, x2, y2, stroke=LINE, w=3, dash="", opacity=1, cap="round"):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{stroke}" stroke-width="{w}" '
            f'stroke-linecap="{cap}" stroke-opacity="{opacity}"{d}/>')


def path(d, stroke=LINE, w=3, fill="none", dash="", opacity=1, join="round"):
    da = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<path d="{d}" stroke="{stroke}" stroke-width="{w}" fill="{fill}" stroke-linecap="round" '
            f'stroke-linejoin="{join}" stroke-opacity="{opacity}"{da}/>')


def circle(cx, cy, r, stroke=LINE, w=3, fill="none", dash="", opacity=1):
    da = f' stroke-dasharray="{dash}"' if dash else ""
    return f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" stroke="{stroke}" stroke-width="{w}" fill="{fill}" stroke-opacity="{opacity}"{da}/>'


def rect(x, y, w, h, rx=0, stroke=LINE, sw=3, fill="none", dash="", opacity=1):
    da = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" stroke="{stroke}" '
            f'stroke-width="{sw}" fill="{fill}" stroke-opacity="{opacity}"{da}/>')


def arrowhead(x, y, ang, size=12, fill=LINE):
    a = math.radians(ang)
    p1 = (x - size * math.cos(a - 0.45), y - size * math.sin(a - 0.45))
    p2 = (x - size * math.cos(a + 0.45), y - size * math.sin(a + 0.45))
    return f'<path d="M{x:.1f},{y:.1f} L{p1[0]:.1f},{p1[1]:.1f} L{p2[0]:.1f},{p2[1]:.1f} Z" fill="{fill}"/>'


def arrow(x1, y1, x2, y2, stroke=LINE, w=3, dash="", head=12):
    ang = math.degrees(math.atan2(y2 - y1, x2 - x1))
    a = math.radians(ang)
    ex, ey = x2 - head * 0.6 * math.cos(a), y2 - head * 0.6 * math.sin(a)
    return ln(x1, y1, ex, ey, stroke, w, dash) + arrowhead(x2, y2, ang, head, stroke)


def dim(x1, y1, x2, y2, label, off=26, color=ORANGE, size=15):
    """A dimension line: extension lines, the measured line with ticks, and the value."""
    a = math.atan2(y2 - y1, x2 - x1)
    nx, ny = -math.sin(a) * off, math.cos(a) * off
    p1, p2 = (x1 + nx, y1 + ny), (x2 + nx, y2 + ny)
    out = [ln(x1, y1, p1[0] + nx * 0.25, p1[1] + ny * 0.25, color, 1.5, opacity=0.8),
           ln(x2, y2, p2[0] + nx * 0.25, p2[1] + ny * 0.25, color, 1.5, opacity=0.8),
           ln(*p1, *p2, color, 2)]
    for p in (p1, p2):  # architectural ticks
        out.append(ln(p[0] - 7 * math.cos(a + 0.8), p[1] - 7 * math.sin(a + 0.8),
                      p[0] + 7 * math.cos(a + 0.8), p[1] + 7 * math.sin(a + 0.8), color, 2.5))
    mx, my = (p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2
    deg = math.degrees(a)
    if deg > 90 or deg < -90:
        deg += 180
    gap = len(label) * size * 0.32 + 8
    out.append(f'<g transform="translate({mx:.1f},{my:.1f}) rotate({deg:.1f})">'
               f'<rect x="{-gap:.1f}" y="{-size * 0.75:.1f}" width="{2 * gap:.1f}" height="{size * 1.4:.1f}" rx="4" fill="var(--field, #0A1222)"/>'
               + text(0, size * 0.36, label, size, color, "middle", 600) + "</g>")
    return "".join(out)


def callout(x, y, tx, ty, label, color=ORANGE, size=15, anchor="start"):
    """A leader line from a point to a short note."""
    return (circle(x, y, 4, color, 2, fill=color) + ln(x, y, tx, ty, color, 1.6)
            + ln(tx, ty, tx + (60 if anchor == "start" else -60), ty, color, 1.6)
            + text(tx + (6 if anchor == "start" else -6), ty - 8, label, size, color, anchor, 600))


def grid(w, h, minor=24, major=120, opacity=1.0):
    out = [f'<g stroke="#FFFFFF" stroke-opacity="{0.05 * opacity:.3f}" stroke-width="1">']
    for x in range(0, w + 1, minor):
        out.append(f'<line x1="{x}" y1="0" x2="{x}" y2="{h}"/>')
    for y in range(0, h + 1, minor):
        out.append(f'<line x1="0" y1="{y}" x2="{w}" y2="{y}"/>')
    out.append(f'</g><g stroke="#FFFFFF" stroke-opacity="{0.10 * opacity:.3f}" stroke-width="1">')
    for x in range(0, w + 1, major):
        out.append(f'<line x1="{x}" y1="0" x2="{x}" y2="{h}"/>')
    for y in range(0, h + 1, major):
        out.append(f'<line x1="0" y1="{y}" x2="{w}" y2="{y}"/>')
    out.append("</g>")
    return "".join(out)


def logo(x, y, s=1.0, ink=LINE):
    """The Ignite Lab mark (robot head with the orange spark), 58 x 62 units, top-left at x, y."""
    return (f'<g transform="translate({x:.1f},{y:.1f}) scale({s:.3f}) translate(-3,0)">'
            f'<rect x="9.5" y="24.5" width="45" height="33" rx="11" fill="none" stroke="{ink}" stroke-width="5"/>'
            f'<line x1="32" y1="24" x2="32" y2="17.5" stroke="{ink}" stroke-width="5" stroke-linecap="round"/>'
            f'<circle cx="24" cy="41" r="4.5" fill="{ink}"/><circle cx="40" cy="41" r="4.5" fill="{ink}"/>'
            f'<path d="M32 1C32.9 7.3 34.7 9.1 41 10C34.7 10.9 32.9 12.7 32 19C31.1 12.7 29.3 10.9 23 10C29.3 9.1 31.1 7.3 32 1Z" fill="{ORANGE}"/>'
            "</g>")


def spark(cx, cy, r, fill=ORANGE):
    """The four-point spark from the logo, centred."""
    k = r / 9
    pts = f"M{cx},{cy - 9 * k} C{cx + .9 * k},{cy - 2.7 * k} {cx + 2.7 * k},{cy - .9 * k} {cx + 9 * k},{cy} " \
          f"C{cx + 2.7 * k},{cy + .9 * k} {cx + .9 * k},{cy + 2.7 * k} {cx},{cy + 9 * k} " \
          f"C{cx - .9 * k},{cy + 2.7 * k} {cx - 2.7 * k},{cy + .9 * k} {cx - 9 * k},{cy} " \
          f"C{cx - 2.7 * k},{cy - .9 * k} {cx - .9 * k},{cy - 2.7 * k} {cx},{cy - 9 * k}Z"
    return f'<path d="{pts}" fill="{fill}"/>'


# ---------------------------------------------------------------- the drawings (each in a 600 x 600 box)
def art_beginner(p):
    """A flowchart of the guess-the-number game, the course's mini project, with a terminal beside it."""
    g = p["glow"]
    o = []
    # start
    o.append(rect(205, 20, 190, 56, 28, LINE, 3))
    o.append(text(300, 56, "start", 22, LINE, "middle", 600))
    o.append(arrow(300, 76, 300, 122))
    # input (parallelogram)
    o.append(path("M180,126 L440,126 L410,196 L150,196 Z"))
    o.append(text(295, 169, "guess = int(input())", 20, LINE, "middle", 500))
    o.append(arrow(295, 196, 295, 244))
    # decision
    o.append(path("M295,248 L405,318 L295,388 L185,318 Z", g, 3.5, fill=p["field2"]))
    o.append(text(295, 325, "guess == n ?", 20, LINE, "middle", 600))
    # yes -> print
    o.append(arrow(405, 318, 470, 318))
    o.append(text(430, 306, "yes", 16, g, "middle", 600))
    o.append(rect(474, 286, 116, 64, 10))
    o.append(text(532, 314, "print(", 17, LINE, "middle", 500))
    o.append(text(532, 336, '"You win!")', 17, LINE, "middle", 500))
    # no -> loop back
    o.append(path("M185,318 L90,318 L90,160 L156,160", g, 3.5))
    o.append(arrowhead(160, 160, 0, 13, g))
    o.append(text(120, 306, "no", 16, g, "middle", 600))
    o.append(text(70, 245, "loop", 16, g, "middle", 600, extra='transform="rotate(-90 70 245)"'))
    # end
    o.append(arrow(532, 350, 532, 420))
    o.append(rect(452, 424, 160, 52, 26))
    o.append(text(532, 457, "end", 22, LINE, "middle", 600))
    # terminal
    o.append(rect(40, 430, 360, 150, 12, LINE, 2.5, fill=p["deep"]))
    o.append(ln(40, 464, 400, 464, LINE, 1.5, opacity=0.5))
    for i, c in enumerate((ORANGE, g, LINE)):
        o.append(circle(64 + i * 22, 447, 6, c, 0, fill=c, opacity=0.9))
    o.append(text(60, 500, ">>> guess: 42", 19, LINE, "start", 500))
    o.append(text(60, 530, "Too low!", 19, g, "start", 500))
    o.append(text(60, 560, ">>> guess: 57", 19, LINE, "start", 500))
    o.append(rect(222, 546, 12, 20, 0, "none", 0, fill=ORANGE))
    o.append(callout(350, 283, 470, 225, "condition", ORANGE, 15))
    return "".join(o)


def art_intermediate(p):
    """A table becoming a chart: a small DataFrame, a bar chart with its mean, and a trend."""
    g = p["glow"]
    o = []
    # table
    cols = ["city", "sales", "month"]
    rows = [["Dhaka", "120", "Jan"], ["Khulna", "64", "Jan"], ["Sylhet", "88", "Feb"], ["Rajshahi", "71", "Feb"]]
    x0, y0, cw, rh = 20, 20, [120, 80, 80], 38
    W = sum(cw)
    o.append(rect(x0, y0, W, rh * 5, 8, LINE, 2.5, fill=p["deep"]))
    o.append(rect(x0, y0, W, rh, 8, LINE, 0, fill=p["field2"]))
    for r in range(1, 5):
        o.append(ln(x0, y0 + rh * r, x0 + W, y0 + rh * r, LINE, 1.2, opacity=0.45))
    cx = x0
    for c, w in enumerate(cw):
        if c:
            o.append(ln(cx, y0, cx, y0 + rh * 5, LINE, 1.2, opacity=0.45))
        o.append(text(cx + 10, y0 + 25, cols[c], 16, g, "start", 700))
        for r, row in enumerate(rows):
            hl = c == 1 and r == 0
            o.append(text(cx + 10, y0 + rh * (r + 1) + 25, row[c], 16, ORANGE if hl else LINE, "start", 600 if hl else 500))
        cx += w
    o.append(text(x0, y0 + rh * 5 + 30, 'df.groupby("city")["sales"].sum()', 17, LINE, "start", 500, 0.85))
    # arrow table -> chart
    o.append(path("M310,120 C380,120 380,250 420,262", g, 3, dash="2 9"))
    o.append(arrowhead(424, 264, 20, 13, g))
    # bar chart
    bx, by, bw = 110, 560, 470
    o.append(ln(bx, by, bx + bw, by, LINE, 3))
    o.append(ln(bx, by, bx, 290, LINE, 3))
    vals = [120, 64, 88, 71, 102, 95]
    for i, v in enumerate(vals):
        h = v * 2.0
        x = bx + 22 + i * 74
        hot = i == 0
        o.append(rect(x, by - h, 48, h, 4, g if hot else LINE, 2.5, fill=p["glow"] if hot else "none", opacity=1).replace("/>", ' fill-opacity="0.35"/>') if hot else rect(x, by - h, 48, h, 4, LINE, 2.5))
    mean = sum(vals) / len(vals) * 2.0
    o.append(ln(bx, by - mean, bx + bw, by - mean, ORANGE, 2, "10 7"))
    o.append(text(bx - 14, by - mean + 5, "mean", 16, ORANGE, "end", 600))
    # trend line
    pts = [(bx + 46 + i * 74, by - v * 2.0 - 26) for i, v in enumerate([70, 76, 81, 86, 92, 99])]
    o.append(path("M" + " L".join(f"{x:.0f},{y:.0f}" for x, y in pts), g, 3))
    for x, y in pts:
        o.append(circle(x, y, 5, g, 2.5, fill=p["field"]))
    for i in range(0, 5):
        o.append(ln(bx - 8, by - i * 60, bx, by - i * 60, LINE, 2))
    o.append(dim(bx + 22, by + 4, bx + 70, by + 4, "1 bar = 1 city", 26, ORANGE, 14))
    return "".join(o)


def art_expert(p):
    """A weighted graph with its shortest path, and a grid puzzle beside it."""
    g = p["glow"]
    o = []
    nodes = {"A": (60, 300), "B": (190, 150), "C": (200, 420), "D": (340, 250), "E": (330, 530),
             "F": (480, 120), "G": (500, 380), "H": (560, 560)}
    edges = [("A", "B", 4), ("A", "C", 2), ("B", "D", 5), ("C", "D", 3), ("C", "E", 7), ("B", "F", 9),
             ("D", "F", 4), ("D", "G", 2), ("E", "G", 6), ("G", "H", 3), ("E", "H", 5), ("F", "G", 6)]
    best = {("A", "C"), ("C", "D"), ("D", "G"), ("G", "H")}
    for a, b, w in edges:
        (x1, y1), (x2, y2) = nodes[a], nodes[b]
        on = (a, b) in best
        o.append(ln(x1, y1, x2, y2, g if on else LINE, 5 if on else 2.2, opacity=1 if on else 0.6))
        mx, my = (x1 + x2) / 2, (y1 + y2) / 2
        o.append(circle(mx, my, 14, "none", 0, fill=p["field"]))
        o.append(text(mx, my + 6, str(w), 16, ORANGE if on else LINE, "middle", 700 if on else 500))
    for k, (x, y) in nodes.items():
        on = k in "ACDGH"
        o.append(circle(x, y, 24, g if on else LINE, 3, fill=p["field2"] if on else p["field"]))
        o.append(text(x, y + 7, k, 20, LINE, "middle", 700))
    o.append(callout(43, 283, 30, 210, "start", ORANGE, 15))
    o.append(callout(543, 577, 470, 612, "cost 10", ORANGE, 15, "end"))
    o.append(text(600, 40, "dijkstra(graph, \"A\")", 18, LINE, "end", 500, 0.85))
    o.append(text(600, 66, "O((V + E) log V)", 18, g, "end", 600))
    return "".join(o)


def quad_top(cx, cy, s, p, spin=True, body_fill=None):
    """A quadcopter seen from above."""
    g = p["glow"]
    o = []
    arm = 78 * s
    for k in range(4):
        a = math.radians(45 + 90 * k)
        x, y = cx + arm * math.cos(a), cy + arm * math.sin(a)
        o.append(ln(cx, cy, x, y, LINE, 7 * s))
        o.append(circle(x, y, 40 * s, LINE, 2.2, opacity=0.8))
        if spin:
            r = 40 * s
            o.append(path(f"M{x + r * math.cos(-0.4):.1f},{y + r * math.sin(-0.4):.1f} A{r:.1f},{r:.1f} 0 0 1 "
                          f"{x + r * math.cos(0.9):.1f},{y + r * math.sin(0.9):.1f}", g, 4))
        o.append(circle(x, y, 7 * s, LINE, 0, fill=LINE))
    o.append(rect(cx - 30 * s, cy - 22 * s, 60 * s, 44 * s, 12 * s, LINE, 3, fill=body_fill or p["field2"]))
    o.append(path(f"M{cx + 18 * s},{cy - 9 * s} L{cx + 30 * s},{cy} L{cx + 18 * s},{cy + 9 * s}", ORANGE, 3))
    return "".join(o)


def art_drone(p):
    """A drone from above flying a square route through a hoop, with the route's size."""
    g = p["glow"]
    o = []
    # route square
    pts = [(120, 470), (470, 470), (470, 130), (120, 130)]
    o.append(path("M120,470 L470,470 L470,130 L120,130 Z", g, 3, dash="3 12"))
    for i, (x, y) in enumerate(pts):
        o.append(circle(x, y, 18, g, 3, fill=p["field"]))
        o.append(text(x, y + 6, str(i + 1), 17, LINE, "middle", 700))
    o.append(arrowhead(330, 470, 0, 15, g))
    o.append(arrowhead(470, 300, -90, 15, g))
    # hoop on the top side (seen from above: a thin ring)
    o.append(f'<ellipse cx="295" cy="130" rx="12" ry="58" stroke="{ORANGE}" stroke-width="6" fill="none"/>')
    o.append(dim(120, 470, 470, 470, "100 cm", 52, ORANGE, 15))
    o.append(dim(470, 470, 470, 130, "100 cm", 52, ORANGE, 15))
    o.append(quad_top(240, 300, 0.85, p))
    o.append(text(295, 452, "forward(100)", 19, LINE, "middle", 600))
    o.append(text(455, 178, "turn_right(90)", 17, LINE, "end", 500, 0.8))
    return "".join(o)


def art_robot_industrial(p):
    """A six-axis robot arm in side view, its joints and reach, picking a box off a conveyor."""
    g = p["glow"]
    o = []
    floor = 560
    o.append(ln(0, floor, 600, floor, LINE, 2.5, opacity=0.7))
    for x in range(0, 600, 24):
        o.append(ln(x, floor, x - 14, floor + 14, LINE, 1.4, opacity=0.35))
    # base
    o.append(rect(70, floor - 34, 140, 34, 6, LINE, 3, fill=p["field2"]))
    o.append(rect(100, floor - 104, 80, 70, 10, LINE, 3, fill=p["field"]))
    sh = (140, floor - 140)       # shoulder (J2)
    el = (300, floor - 360)       # elbow (J3)
    wr = (500, floor - 300)       # wrist (J5)
    tcp = (520, floor - 214)
    o.append(ln(140, floor - 104, sh[0], sh[1], LINE, 26, cap="butt"))
    # upper arm and forearm as capsules
    def capsule(a, b, wdt, fill):
        ang = math.atan2(b[1] - a[1], b[0] - a[0])
        nx, ny = -math.sin(ang) * wdt / 2, math.cos(ang) * wdt / 2
        d = (f"M{a[0] + nx:.1f},{a[1] + ny:.1f} L{b[0] + nx:.1f},{b[1] + ny:.1f} "
             f"A{wdt / 2:.1f},{wdt / 2:.1f} 0 0 0 {b[0] - nx:.1f},{b[1] - ny:.1f} "
             f"L{a[0] - nx:.1f},{a[1] - ny:.1f} A{wdt / 2:.1f},{wdt / 2:.1f} 0 0 0 {a[0] + nx:.1f},{a[1] + ny:.1f}Z")
        return path(d, LINE, 3, fill=fill)
    o.append(capsule(sh, el, 58, p["field2"]))
    o.append(capsule(el, wr, 44, p["field2"]))
    for j, r in ((sh, 34), (el, 28), (wr, 20)):
        o.append(circle(*j, r, LINE, 3, fill=p["field"]))
        o.append(circle(*j, 6, LINE, 0, fill=g))
    # wrist down to the gripper
    o.append(ln(wr[0], wr[1] + 20, wr[0] + 10, tcp[1] - 34, LINE, 18, cap="butt"))
    gx, gy = wr[0] + 12, tcp[1] - 34
    o.append(path(f"M{gx - 26},{gy} L{gx + 26},{gy} M{gx - 22},{gy} L{gx - 22},{gy + 30} M{gx + 22},{gy} L{gx + 22},{gy + 30}", LINE, 5))
    # tool frame at the TCP
    tx, ty = gx, gy + 40
    o.append(arrow(tx, ty, tx + 54, ty, ORANGE, 3, head=12))
    o.append(arrow(tx, ty, tx, ty + 54, g, 3, head=12))
    o.append(text(tx + 60, ty + 6, "x", 16, ORANGE, "start", 700))
    o.append(text(tx + 8, ty + 70, "z", 16, g, "start", 700))
    # joint arcs
    def jarc(c, r, a0, a1, label):
        x0, y0 = c[0] + r * math.cos(math.radians(a0)), c[1] + r * math.sin(math.radians(a0))
        x1, y1 = c[0] + r * math.cos(math.radians(a1)), c[1] + r * math.sin(math.radians(a1))
        lx, ly = c[0] + (r + 22) * math.cos(math.radians((a0 + a1) / 2)), c[1] + (r + 22) * math.sin(math.radians((a0 + a1) / 2))
        return (path(f"M{x0:.1f},{y0:.1f} A{r},{r} 0 0 1 {x1:.1f},{y1:.1f}", g, 2.5, dash="2 7")
                + arrowhead(x1, y1, a1 + 90, 11, g) + text(lx, ly + 6, label, 17, g, "middle", 700))
    o.append(jarc(sh, 72, 150, 235, "J2"))
    o.append(jarc(el, 62, -150, -60, "J3"))
    o.append(jarc(wr, 50, -40, 40, "J5"))
    o.append(text(140, floor - 50, "J1", 17, g, "middle", 700))
    # conveyor with boxes
    o.append(rect(380, floor - 70, 220, 22, 11, LINE, 2.5, fill=p["field2"]))
    for x in (395, 585):
        o.append(circle(x, floor - 59, 8, LINE, 2.5))
    o.append(ln(395, floor - 48, 395, floor, LINE, 3))
    o.append(ln(585, floor - 48, 585, floor, LINE, 3))
    o.append(rect(492, floor - 116, 52, 46, 4, ORANGE, 3, fill=p["field"]))
    o.append(rect(420, floor - 112, 40, 42, 4, LINE, 2.5, opacity=0.7))
    # reach dimension
    o.append(ln(sh[0], sh[1] - 40, sh[0], 96, ORANGE, 1.4, "4 6", 0.8))
    o.append(ln(gx, gy - 140, gx, 96, ORANGE, 1.4, "4 6", 0.8))
    o.append(dim(sh[0], 96, gx, 96, "reach 600 mm", 0, ORANGE, 15))
    o.append(text(20, 40, "MoveL Offs(p10, 0, 0, 50), v200, fine, tGripper;", 17, LINE, "start", 500, 0.85))
    return "".join(o)


def iso(x, y, z, ox=300, oy=390, s=52):
    """Isometric view of the NED room: north to the upper right, east to the lower right, up is up."""
    c, k = math.cos(math.radians(30)), math.sin(math.radians(30))
    return ox + (x + y) * c * s, oy + (y - x) * k * s - z * s


def art_drone_industrial(p):
    """A drone over a pad in the NED frame, its waypoints, and the geofence box."""
    g = p["glow"]
    o = []
    P = lambda x, y, z=0: iso(x, y, z)  # noqa: E731  (x = north, y = east)
    # floor grid
    for i in range(-2, 7):
        o.append(ln(*P(i, -3), *P(i, 4), LINE, 1, opacity=0.18))
    for j in range(-3, 5):
        o.append(ln(*P(-2, j), *P(6, j), LINE, 1, opacity=0.18))
    # geofence box
    lo, hi, top = (-1.5, -2.5), (5.5, 3.5), 3.4
    corners = [(lo[0], lo[1]), (hi[0], lo[1]), (hi[0], hi[1]), (lo[0], hi[1])]
    for a, b in zip(corners, corners[1:] + corners[:1]):
        o.append(ln(*P(*a), *P(*b), ORANGE, 2, "10 8"))
        o.append(ln(*P(*a, top), *P(*b, top), ORANGE, 2, "10 8", 0.7))
    for a in corners:
        o.append(ln(*P(*a), *P(*a, top), ORANGE, 2, "10 8", 0.7))
    x, y = P(hi[0], lo[1], top)
    o.append(text(x + 8, y - 10, "geofence", 16, ORANGE, "start", 600))
    # home pad and two pads
    def pad(n, e, label, col):
        cx, cy = P(n, e)
        return (f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="{0.55 * 52 * 0.866 * 1.15:.1f}" ry="{0.55 * 52 * 0.5 * 1.15:.1f}" '
                f'stroke="{col}" stroke-width="3" fill="{p["field2"]}"/>' + text(cx, cy + 6, label, 16, col, "middle", 700))
    o.append(pad(0, 0, "H", LINE))
    o.append(pad(4, 2, "1", g))
    o.append(pad(4, -2, "2", g))
    # route at 2 m
    route = [(0, 0, 0), (0, 0, 2), (4, 2, 2), (4, -2, 2), (0, 0, 2)]
    d = "M" + " L".join("{:.1f},{:.1f}".format(*P(*r)) for r in route)
    o.append(path(d, g, 3, dash="2 9"))
    for r in route[2:4]:
        x, y = P(*r)
        o.append(ln(x, y, *P(r[0], r[1], 0), LINE, 1.4, "4 6", 0.6))
        o.append(circle(x, y, 7, g, 0, fill=g))
    # the drone at waypoint 1, with NED axes
    dx, dy = P(-0.5, 1.5, 2.6)
    o.append(f'<g transform="translate({dx:.1f},{dy:.1f}) scale(1,0.58) rotate(-15) translate({-dx:.1f},{-dy:.1f})">'
             + quad_top(dx, dy, 0.62, p) + "</g>")
    nx, ny = P(0.8, 1.5, 2.6)
    ex, ey = P(-0.5, 2.8, 2.6)
    o.append(arrow(dx, dy, nx, ny, ORANGE, 4, head=14))
    o.append(arrow(dx, dy, ex, ey, g, 4, head=14))
    o.append(arrow(dx, dy, dx, dy + 78, LINE, 4, head=14))
    o.append(text(nx + 10, ny - 6, "N", 20, ORANGE, "start", 700))
    o.append(text(ex + 10, ey + 10, "E", 20, g, "start", 700))
    o.append(text(dx + 12, dy + 92, "D", 20, LINE, "start", 700))
    # battery
    bx, by = 430, 40
    o.append(rect(bx, by, 120, 46, 8, LINE, 3))
    o.append(rect(bx + 120, by + 14, 8, 18, 2, LINE, 0, fill=LINE))
    o.append(rect(bx + 7, by + 7, 26, 32, 3, ORANGE, 0, fill=ORANGE))
    o.append(text(bx + 70, by + 30, "25 %", 18, LINE, "middle", 700))
    o.append(text(bx + 60, by + 76, "return to launch", 15, ORANGE, "middle", 600))
    o.append(text(20, 40, "await drone.offboard.start()", 17, LINE, "start", 500, 0.85))
    return "".join(o)


ART = {
    "beginner": art_beginner,
    "intermediate": art_intermediate,
    "expert": art_expert,
    "drone": art_drone,
    "robot_industrial": art_robot_industrial,
    "drone_industrial": art_drone_industrial,
}


def drawing(key, x, y, size):
    """The course's drawing, scaled into a size x size box at x, y."""
    p = palette(COURSES[key]["accent"])
    s = size / 640
    return f'<g transform="translate({x:.1f},{y:.1f}) scale({s:.4f}) translate(20,20)">{ART[key](p)}</g>'


# ---------------------------------------------------------------- sheet parts
def sheet_frame(w, h, inset, p, zones=True):
    """The drawing sheet's border with zone marks (A, B, C... down the side, 1, 2, 3... along the top)."""
    o = [rect(inset, inset, w - 2 * inset, h - 2 * inset, 0, LINE, 1.6, opacity=0.35)]
    if zones:
        cols = max(4, round((w - 2 * inset) / 200))
        rows = max(3, round((h - 2 * inset) / 200))
        for i in range(1, cols):
            x = inset + (w - 2 * inset) * i / cols
            o.append(ln(x, inset, x, inset + 12, LINE, 1.4, opacity=0.35))
            o.append(ln(x, h - inset, x, h - inset - 12, LINE, 1.4, opacity=0.35))
        for i in range(cols):
            x = inset + (w - 2 * inset) * (i + 0.5) / cols
            o.append(text(x, inset - 8, str(i + 1), 12, LINE, "middle", 500, 0.4))
        for i in range(1, rows):
            y = inset + (h - 2 * inset) * i / rows
            o.append(ln(inset, y, inset + 12, y, LINE, 1.4, opacity=0.35))
            o.append(ln(w - inset, y, w - inset - 12, y, LINE, 1.4, opacity=0.35))
        for i in range(rows):
            y = inset + (h - 2 * inset) * (i + 0.5) / rows
            o.append(text(inset - 10, y + 4, "ABCDEFGH"[i], 12, LINE, "middle", 500, 0.4))
    return "".join(o)


def title_block(x, y, w, h, cells, p, size=18):
    """An engineering title block: the mark and the name, then labelled cells."""
    o = [rect(x, y, w, h, 0, LINE, 2, fill=p["field"], opacity=0.8)]
    o.append(logo(x + 14, y + (h - h * 0.62) / 2, h * 0.62 / 62))
    o.append(text(x + 14 + h * 0.62 + 10, y + h / 2 + size * 0.35, "Ignite Lab", size, LINE, "start", 700))
    cx = x + 14 + h * 0.62 + 10 + size * 5.6 + 18
    o.append(ln(cx, y, cx, y + h, LINE, 2, opacity=0.8))
    cw = (x + w - cx) / len(cells)
    for i, (label, value) in enumerate(cells):
        lx = cx + cw * i
        if i:
            o.append(ln(lx, y, lx, y + h, LINE, 1.4, opacity=0.5))
        o.append(text(lx + 10, y + h * 0.36, label, size * 0.62, LINE, "start", 500, 0.6))
        o.append(text(lx + 10, y + h * 0.80, value, size, LINE, "start", 700))
    return "".join(o)


def svg_doc(w, h, body, p, defs=""):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}" '
            f'style="--field:{p["field"]}">{defs}<rect width="{w}" height="{h}" fill="{p["field"]}"/>{body}</svg>')


def glow_defs(p, cx, cy, r, gid="glow"):
    return (f'<defs><radialGradient id="{gid}" cx="{cx}" cy="{cy}" r="{r}" gradientUnits="userSpaceOnUse">'
            f'<stop offset="0" stop-color="{p["accent"]}" stop-opacity="0.55"/>'
            f'<stop offset="1" stop-color="{p["accent"]}" stop-opacity="0"/></radialGradient></defs>')


# ---------------------------------------------------------------- compositions
def cover(key):
    """Course cover, 1600 x 900 (16:9). Everything that matters sits in the middle 1200 px, so a 4:3 crop works."""
    c = COURSES[key]
    p = palette(c["accent"])
    W, H = 1600, 900
    o = [f'<rect width="{W}" height="{H}" fill="url(#glow)"/>', grid(W, H), sheet_frame(W, H, 34, p)]
    o.append(drawing(key, 800, 70, 620))
    # type block
    n = len(c["lines"])
    longest = max(len(s) for s in c["lines"])
    size = min(112, int(600 / (longest * 0.56)), int(430 / (n * 1.02)))
    y = 330 - (n - 2) * size * 0.5
    # level tag
    tag_w = len(c["level"]) * 13 + 44
    o.append(rect(212, y - size - 70, tag_w, 42, 21, p["glow"], 2.5, fill=p["field"]))
    o.append(spark(234, y - size - 49, 9))
    o.append(text(252, y - size - 42, c["level"], 21, LINE, "start", 600))
    for i, s in enumerate(c["lines"]):
        o.append(text(208, y + i * size * 1.0, s, size, "#FFFFFF", "start", 700, extra='letter-spacing="-2"'))
    ty = y + (n - 1) * size + 62
    # tagline, wrapped at about 34 characters
    words, line, lines = c["tag"].split(), "", []
    for wd in words:
        if len(line) + len(wd) + 1 > 34:
            lines.append(line)
            line = wd
        else:
            line = (line + " " + wd).strip()
    lines.append(line)
    for i, s in enumerate(lines[:3]):
        o.append(text(210, ty + i * 38, s, 27, LINE, "start", 500, 0.78))
    # title block
    o.append(title_block(212, 760, 1180, 70, [("Course", str(c["num"])), ("Level", c["level"]),
                                             ("Length", f'{c["weeks"]} weeks'), ("Sheet", "1 of 1")], p, 22))
    return svg_doc(W, H, "".join(o), p, glow_defs(p, 1130, 380, 560))


def medallion(cx, cy, r, p):
    """A seal with gear teeth, a check mark and the spark: the congratulation mark."""
    teeth, o = 28, []
    pts = []
    for i in range(teeth * 2):
        a = math.pi * 2 * i / (teeth * 2)
        rr = r if i % 2 == 0 else r * 0.9
        pts.append(f"{cx + rr * math.cos(a):.1f},{cy + rr * math.sin(a):.1f}")
    o.append(f'<polygon points="{" ".join(pts)}" fill="{p["accent"]}" stroke="{LINE}" stroke-width="3" stroke-linejoin="round"/>')
    o.append(circle(cx, cy, r * 0.76, LINE, 3, fill=p["deep"]))
    o.append(circle(cx, cy, r * 0.66, p["glow"], 1.6, dash="3 6"))
    o.append(path(f"M{cx - r * 0.32:.1f},{cy + r * 0.02:.1f} L{cx - r * 0.08:.1f},{cy + r * 0.26:.1f} L{cx + r * 0.36:.1f},{cy - r * 0.24:.1f}",
                  "#FFFFFF", r * 0.12))
    o.append(spark(cx + r * 0.62, cy - r * 0.62, r * 0.24))
    return "".join(o)


def congrats(key):
    """The congratulation card's picture, 1200 x 480, with no words (the card's text is bilingual)."""
    c = COURSES[key]
    p = palette(c["accent"])
    W, H = 1200, 480
    o = [f'<rect width="{W}" height="{H}" fill="url(#glow)"/>', grid(W, H, 20, 100), sheet_frame(W, H, 24, p, zones=False)]
    o.append(drawing(key, 640, 30, 420))
    # confetti in drawing symbols
    import random
    rnd = random.Random(c["num"] * 97)
    for _ in range(60):
        x, y = rnd.uniform(60, 1140), rnd.uniform(50, 430)
        if 160 < x < 470 and 70 < y < 410 or 630 < x < 1090 and 30 < y < 450:
            continue
        col = rnd.choice([ORANGE, p["glow"], LINE, p["glow"]])
        kind = rnd.randrange(4)
        s = rnd.uniform(6, 12)
        if kind == 0:
            o.append(ln(x - s, y, x + s, y, col, 3) + ln(x, y - s, x, y + s, col, 3))
        elif kind == 1:
            o.append(circle(x, y, s * 0.7, col, 2.5))
        elif kind == 2:
            o.append(path(f"M{x},{y - s} L{x + s},{y + s * 0.8} L{x - s},{y + s * 0.8} Z", col, 2.5))
        else:
            o.append(spark(x, y, s, col))
    o.append(medallion(315, 240, 150, p))
    return svg_doc(W, H, "".join(o), p, glow_defs(p, 315, 240, 420))


def book_cover(key, kind="Guide book", edition="2026"):
    """A4 cover as SVG (840 x 1188 units = 210 x 297 mm at 4 units per mm)."""
    c = COURSES[key]
    p = palette(c["accent"])
    W, H = 840, 1188
    o = [f'<rect width="{W}" height="{H}" fill="url(#glow)"/>', grid(W, H, 21, 105), sheet_frame(W, H, 40, p)]
    o.append(logo(72, 74, 0.9))
    o.append(text(134, 116, "Ignite Lab", 30, "#FFFFFF", "start", 700))
    o.append(text(W - 72, 116, kind, 24, LINE, "end", 500, 0.75))
    o.append(ln(72, 146, W - 72, 146, LINE, 1.5, opacity=0.35))
    n = len(c["lines"])
    ds = 460 if n <= 2 else 380
    o.append(drawing(key, (W - ds) / 2, 176, ds))
    longest = max(len(s) for s in c["lines"])
    size = min(92, int(690 / (longest * 0.56)))
    y = 820 - (n - 1) * size
    for i, s in enumerate(c["lines"]):
        o.append(text(72, y + i * size, s, size, "#FFFFFF", "start", 700, extra='letter-spacing="-2"'))
    ty = y + (n - 1) * size + 52
    words, line, lines = c["tag"].split(), "", []
    for wd in words:
        if len(line) + len(wd) + 1 > 44:
            lines.append(line)
            line = wd
        else:
            line = (line + " " + wd).strip()
    lines.append(line)
    for i, s in enumerate(lines[:3]):
        o.append(text(74, ty + i * 32, s, 24, LINE, "start", 500, 0.8))
    o.append(title_block(72, 1040, W - 144, 70, [("Course", str(c["num"])), ("Level", c["level"]),
                                                ("Length", f'{c["weeks"]} weeks'), ("Edition", edition)], p, 20))
    return svg_doc(W, H, "".join(o), p, glow_defs(p, 420, 440, 520))


def header_band(key, w=840, h=300, kind="Syllabus"):
    """A short band for the top of a paper document (syllabus): field, grid, the drawing and the title."""
    c = COURSES[key]
    p = palette(c["accent"])
    o = [f'<rect width="{w}" height="{h}" fill="url(#glow)"/>', grid(w, h, 20, 100), sheet_frame(w, h, 18, p, zones=False)]
    o.append(drawing(key, w - h - 10, 6, h - 12))
    o.append(logo(46, 40, 0.62))
    o.append(text(88, 70, "Ignite Lab", 22, "#FFFFFF", "start", 700))
    o.append(text(88 + 120, 70, kind, 22, LINE, "start", 500, 0.7))
    n = len(c["lines"])
    size = 52 if n <= 2 else 44
    y = 150 if n <= 2 else 132
    for i, s in enumerate(c["lines"]):
        o.append(text(44, y + i * size, s, size, "#FFFFFF", "start", 700, extra='letter-spacing="-1"'))
    o.append(text(46, h - 34, f'Course {c["num"]}   |   {c["level"]}   |   {c["weeks"]} weeks', 18, LINE, "start", 500, 0.75))
    return svg_doc(w, h, "".join(o), p, glow_defs(p, w - h / 2, h / 2, h))
