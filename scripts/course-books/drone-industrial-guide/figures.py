"""Pictures for the Industrial Drone Programming guide book, as inline SVG."""
import html

e = html.escape

TEAL, DARK, ORANGE, SKY, GREEN, RED, BLUE, YEL, GREY, SOFT = (
    "#0F766E", "#18181B", "#FF6B2B", "#0284C7", "#16A34A", "#DC2626", "#2563EB", "#F59E0B", "#64748B", "#F1F5F9")


def svg(w, h, body, cls="fig"):
    return (f'<svg class="{cls}" viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" '
            f'font-family="Poppins, sans-serif">{DEFS}{body}</svg>')


DEFS = ('<defs>' + "".join(
    f'<marker id="ah{n}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" '
    f'orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{c}"/></marker>'
    for n, c in [("", DARK), ("r", RED), ("g", GREEN), ("b", BLUE), ("t", TEAL), ("o", ORANGE), ("s", SKY), ("y", GREY)])
    + '</defs>')
MK = {DARK: "", RED: "r", GREEN: "g", BLUE: "b", TEAL: "t", ORANGE: "o", SKY: "s", GREY: "y"}


def arrow(x1, y1, x2, y2, color=DARK, w=3, dash=""):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{w}"{d} '
            f'marker-end="url(#ah{MK.get(color, "")})"/>')


def label(x, y, text, size=13, color=DARK, anchor="middle", weight=500):
    return (f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-size="{size}" fill="{color}" '
            f'font-weight="{weight}">{e(text)}</text>')


def box(x, y, w, h, title, sub="", fill="#fff", stroke=DARK, tcolor=DARK):
    s = (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{fill}" stroke="{stroke}" stroke-width="2"/>'
         + label(x + w / 2, y + (h / 2 + 5 if not sub else h / 2 - 3), title, 14, tcolor, "middle", 600))
    if sub:
        s += label(x + w / 2, y + h / 2 + 15, sub, 11, GREY)
    return s


def bg(w, h):
    return f'<rect x="4" y="4" width="{w - 8}" height="{h - 8}" rx="14" fill="{SOFT}"/>'


def drone_top(size=60, x=0, y=0, rot=0):
    s = size / 120
    arms = (f'<g stroke="{DARK}" stroke-width="7" stroke-linecap="round"><line x1="-38" y1="-38" x2="38" y2="38"/>'
            f'<line x1="-38" y1="38" x2="38" y2="-38"/></g>')
    props = "".join(f'<circle cx="{cx}" cy="{cy}" r="22" fill="#cbd5e1" fill-opacity=".6" stroke="{TEAL}" '
                    f'stroke-width="4"/>' for cx, cy in [(-40, -40), (40, -40), (-40, 40), (40, 40)])
    return (f'<g transform="translate({x},{y}) rotate({rot}) scale({s})">{arms}{props}'
            f'<rect x="-20" y="-14" width="40" height="28" rx="7" fill="{DARK}"/>'
            f'<circle cx="26" cy="0" r="7" fill="{GREEN}"/></g>')


FIG = {}

# 1. Who flies the drone: the layers
FIG["stack"] = svg(620, 330, bg(620, 330) + "".join([
    box(40, 24, 260, 52, "Your program", "mission: where to go, when", "#ECFEFF", TEAL),
    box(40, 100, 260, 52, "SDK", "Tello SDK, MAVSDK or ROS 2", "#fff"),
    box(40, 176, 260, 52, "Autopilot", "PX4 or ArduPilot: modes, failsafes", "#fff"),
    box(40, 252, 260, 52, "Flight controller loops", "position, velocity, attitude, rate", "#fff"),
    arrow(170, 76, 170, 98), arrow(170, 152, 170, 174), arrow(170, 228, 170, 250),
    label(330, 54, "1 to 10 times a second", 12, TEAL, "start", 600),
    label(330, 130, "text or MAVLink messages", 12, GREY, "start"),
    label(330, 206, "50 to 100 times a second", 12, GREY, "start"),
    label(330, 282, "up to 1,000+ times a second", 12, GREY, "start"),
    box(470, 252, 120, 52, "Motors", "4 ESCs", "#FFF7ED", ORANGE),
    arrow(300, 290, 468, 290, ORANGE),
    label(530, 120, "You write", 13, TEAL, "middle", 700), label(530, 138, "the top layer.", 13, TEAL),
    label(530, 160, "The autopilot keeps", 12, GREY), label(530, 176, "the drone in the air.", 12, GREY),
]))

# 2. Tello command flow over UDP
FIG["udp"] = svg(620, 250, bg(620, 250) + "".join([
    box(30, 70, 170, 90, "Your program", "laptop or the lab", "#ECFEFF", TEAL),
    box(420, 70, 170, 90, "Tello", "192.168.10.1", "#FFF7ED", ORANGE),
    arrow(205, 95, 415, 95, TEAL), label(310, 86, '"forward 100"  to port 8889', 12, TEAL, "middle", 600),
    arrow(415, 135, 205, 135, ORANGE), label(310, 155, '"ok"  or  "error"', 12, ORANGE, "middle", 600),
    arrow(505, 165, 505, 205, GREY, 2, "5 4"), label(505, 225, "state: port 8890 (10 times a second)", 11, GREY),
    label(310, 40, "Wi-Fi: the laptop joins the drone's own network", 12, GREY),
]))

# 3. go x y z and mission pads
FIG["go"] = svg(620, 280, bg(620, 280) + "".join([
    f'<rect x="80" y="180" width="70" height="70" rx="6" fill="#fff" stroke="{DARK}" stroke-width="2"/>',
    label(115, 222, "m1", 18, DARK, "middle", 700),
    f'<rect x="420" y="60" width="70" height="70" rx="6" fill="#fff" stroke="{DARK}" stroke-width="2"/>',
    label(455, 102, "m2", 18, DARK, "middle", 700),
    arrow(115, 215, 445, 100, TEAL, 4),
    label(300, 140, "go 200 100 80 50 m1", 14, TEAL, "middle", 700),
    arrow(115, 215, 300, 215, RED, 2), label(310, 220, "x: forward (200)", 12, RED, "start"),
    arrow(115, 215, 115, 70, GREEN, 2), label(125, 66, "y: left (100)", 12, GREEN, "start"),
    label(310, 268, "x, y, z are measured from pad m1; speed 50 cm/s", 12, GREY),
]))

# 4. compass turns
FIG["turns"] = svg(520, 300, bg(520, 300) + "".join([
    f'<circle cx="200" cy="150" r="105" fill="#fff" stroke="{DARK}" stroke-width="2"/>',
    label(200, 36, "0 (north)", 12, DARK, "middle", 600), label(318, 155, "90", 12), label(200, 274, "180", 12),
    label(80, 155, "270", 12, DARK, "end"),
    arrow(200, 150, 252, 59, DARK, 3), label(262, 58, "now 30", 12, DARK, "start", 600),
    arrow(200, 150, 109, 97, BLUE, 3), label(104, 88, "target 300", 12, BLUE, "end", 600),
    f'<path d="M 214 125 A 30 30 0 0 0 175 133" fill="none" stroke="{GREEN}" stroke-width="4" marker-end="url(#ahg)"/>',
    f'<path d="M 230 160 A 30 30 0 1 1 180 172" fill="none" stroke="{RED}" stroke-width="2" stroke-dasharray="5 4" '
    f'marker-end="url(#ahr)"/>',
    label(410, 120, "ccw 90: short", 14, GREEN, "middle", 700),
    label(410, 145, "cw 270: long", 14, RED, "middle", 600),
    label(410, 185, "clockwise turn =", 12, GREY), label(410, 202, "(target - now) % 360", 12, GREY),
]))

# 5. lab frame vs NED
FIG["frames"] = svg(640, 300, bg(640, 300) + "".join([
    label(160, 34, "Lab frame (seen from above)", 14, DARK, "middle", 700),
    drone_top(56, 160, 170, -90),
    arrow(160, 170, 160, 70, RED, 4), label(170, 70, "x: forward", 13, RED, "start", 600),
    arrow(160, 170, 60, 170, GREEN, 4), label(58, 152, "y: left", 13, GREEN, "middle", 600),
    f'<circle cx="160" cy="170" r="7" fill="{BLUE}"/>', label(160, 262, "z: up, out of the page", 13, BLUE, "middle", 600),
    label(480, 34, "NED frame (seen from above)", 14, DARK, "middle", 700),
    drone_top(56, 480, 170, -90),
    arrow(480, 170, 480, 70, RED, 4), label(490, 70, "N: north", 13, RED, "start", 600),
    arrow(480, 170, 580, 170, GREEN, 4), label(580, 152, "E: east", 13, GREEN, "middle", 600),
    f'<circle cx="480" cy="170" r="9" fill="none" stroke="{BLUE}" stroke-width="2"/>'
    f'<line x1="474" y1="164" x2="486" y2="176" stroke="{BLUE}" stroke-width="2"/>'
    f'<line x1="486" y1="164" x2="474" y2="176" stroke="{BLUE}" stroke-width="2"/>',
    label(480, 262, "D: down, into the page", 13, BLUE, "middle", 600),
    label(320, 290, "The lab drone starts facing north: x = N, y = -E, z = -D", 12, GREY),
]))

# 6. body frame and yaw
FIG["yaw"] = svg(560, 320, bg(560, 320) + "".join([
    arrow(170, 260, 170, 40, GREY, 2), label(180, 44, "N", 13, GREY, "start", 700),
    arrow(170, 260, 400, 260, GREY, 2), label(404, 265, "E", 13, GREY, "start", 700),
    drone_top(56, 170, 260, -60),
    arrow(170, 260, 245, 130, RED, 4), label(252, 126, "forward (body x)", 13, RED, "start", 600),
    arrow(170, 260, 256, 310, GREEN, 4), label(262, 312, "right (body y)", 13, GREEN, "start", 600),
    f'<path d="M 170 200 A 60 60 0 0 1 200 208" fill="none" stroke="{BLUE}" stroke-width="3"/>',
    label(196, 190, "yaw 30", 13, BLUE, "start", 700),
    label(420, 80, "vN = f cos(yaw) - r sin(yaw)", 13, DARK, "middle", 600),
    label(420, 102, "vE = f sin(yaw) + r cos(yaw)", 13, DARK, "middle", 600),
    label(420, 140, "yaw: compass degrees,", 12, GREY), label(420, 156, "clockwise from north", 12, GREY),
]))

# 7. heading with atan2
FIG["atan2"] = svg(520, 300, bg(520, 300) + "".join([
    arrow(260, 150, 260, 30, GREY, 2), label(270, 34, "N", 13, GREY, "start", 700),
    arrow(260, 150, 470, 150, GREY, 2), label(474, 155, "E", 13, GREY, "start", 700),
    f'<circle cx="260" cy="150" r="6" fill="{DARK}"/>', label(252, 142, "drone", 12, DARK, "end"),
    f'<circle cx="340" cy="230" r="8" fill="{ORANGE}"/>', label(352, 240, "target N=-2, E=2", 12, ORANGE, "start", 600),
    arrow(260, 150, 334, 224, ORANGE, 3),
    f'<path d="M 260 110 A 40 40 0 0 1 288 178" fill="none" stroke="{BLUE}" stroke-width="3"/>',
    label(320, 100, "heading 135", 13, BLUE, "start", 700),
    label(130, 260, "atan2(east, north) = 135 deg", 13, DARK, "middle", 600),
    label(130, 280, "distance = hypot(-2, 2) = 2.83 m", 12, GREY),
]))

# 8. async timeline
def _lane(y, name, color, spans):
    s = label(70, y + 22, name, 13, color, "end", 700)
    for x1, x2, text in spans:
        s += (f'<rect x="{80 + x1 * 600}" y="{y}" width="{(x2 - x1) * 600}" height="34" rx="6" fill="{color}" '
              f'fill-opacity=".18" stroke="{color}"/>' + label(80 + (x1 + x2) / 2 * 600, y + 22, text, 11, color, "middle", 600))
    return s


FIG["async"] = svg(720, 250, bg(720, 250) + "".join([
    _lane(40, "fly()", TEAL, [(0, 0.04, "1"), (0.04, 0.70, "await sleep(0.7): waiting, not working"), (0.70, 0.76, "2")]),
    _lane(100, "watch()", ORANGE, [(0.0, 0.18, "100 + sleep"), (0.2, 0.38, "98 + sleep"), (0.4, 0.58, "96 + sleep")]),
    "".join(f'<line x1="{80 + t * 600}" y1="150" x2="{80 + t * 600}" y2="160" stroke="{DARK}"/>'
            + label(80 + t * 600, 178, f"{t:.1f} s", 11) for t in (0, 0.2, 0.4, 0.6, 0.8)),
    f'<line x1="80" y1="155" x2="620" y2="155" stroke="{DARK}"/>',
    label(360, 210, "While one job awaits, the event loop runs the other. One program, one thread.", 12, GREY),
    label(360, 228, "Output: takeoff, 100, 98, 96, at target", 12, DARK, "middle", 600),
]))

# 9. offboard setpoint stream
FIG["offboard"] = svg(720, 260, bg(720, 260) + "".join([
    f'<line x1="60" y1="150" x2="680" y2="150" stroke="{DARK}"/>',
    label(370, 238, "time", 12, GREY),
    "".join(f'<line x1="{x}" y1="110" x2="{x}" y2="150" stroke="{TEAL}" stroke-width="3"/>' for x in range(90, 430, 22)),
    label(110, 100, "setpoints, 20 times a second", 12, TEAL, "start", 600),
    f'<line x1="134" y1="60" x2="134" y2="190" stroke="{GREEN}" stroke-width="2" stroke-dasharray="5 4"/>',
    label(134, 208, "offboard.start()", 12, GREEN, "middle", 700),
    label(134, 50, "after the first setpoint", 11, GREEN),
    f'<rect x="420" y="112" width="110" height="38" fill="#FEE2E2" stroke="{RED}"/>',
    label(475, 136, "no setpoints!", 12, RED, "middle", 700),
    f'<line x1="530" y1="60" x2="530" y2="190" stroke="{RED}" stroke-width="2" stroke-dasharray="5 4"/>',
    label(530, 208, "0.5 s later: failsafe", 12, RED, "middle", 700),
    label(530, 50, "hold, return or land", 11, RED),
    box(560, 112, 110, 38, "Hold", "", "#FEF3C7", YEL),
]))

# 10. flight states
FIG["states"] = svg(720, 200, bg(720, 200) + "".join([
    box(20, 70, 100, 50, "Disarmed", "", "#fff"), arrow(120, 95, 148, 95),
    box(150, 70, 90, 50, "Armed", "props idle", "#fff"), arrow(240, 95, 268, 95),
    box(270, 70, 100, 50, "Takeoff", "to altitude", "#fff"), arrow(370, 95, 398, 95),
    box(400, 70, 90, 50, "Hold", "hover", "#fff"), arrow(490, 95, 518, 95),
    box(520, 70, 90, 50, "Offboard", "your setpoints", "#ECFEFF", TEAL), arrow(610, 95, 638, 95),
    box(640, 70, 66, 50, "Land", "", "#fff"),
    label(360, 40, "arm() needs good health. start() needs a setpoint first.", 12, GREY),
    f'<path d="M565 125 Q 565 170 445 170 Q 445 150 445 124" fill="none" stroke="{RED}" stroke-width="2" '
    f'stroke-dasharray="5 4" marker-end="url(#ahr)"/>',
    label(505, 188, "setpoints stop: back to hold", 11, RED, "middle", 600),
]))

# 11. P-controller loop
FIG["ploop"] = svg(720, 230, bg(720, 230) + "".join([
    box(20, 80, 90, 50, "Target", "5.0 m", "#fff"),
    f'<circle cx="160" cy="105" r="16" fill="#fff" stroke="{DARK}" stroke-width="2"/>', label(160, 111, "-", 18, DARK, "middle", 700),
    arrow(110, 105, 142, 105), arrow(176, 105, 218, 105), label(197, 96, "error", 11, GREY),
    box(220, 80, 90, 50, "x kp", "gain 0.8", "#fff"), arrow(310, 105, 338, 105),
    box(340, 80, 100, 50, "Limit", "-2 .. 2 m/s", "#fff"), arrow(440, 105, 468, 105), label(454, 96, "v", 11, GREY),
    box(470, 80, 110, 50, "Drone", "pos += v dt", "#ECFEFF", TEAL), arrow(580, 105, 640, 105),
    label(660, 110, "position", 12, DARK, "middle", 600),
    f'<path d="M610 105 L610 180 L160 180 L160 123" fill="none" stroke="{DARK}" stroke-width="2" marker-end="url(#ah)"/>',
    label(390, 200, "telemetry stream: measured position", 12, GREY),
]))


# 12. P response plot, with and without wind
def _response(wind, steps=12):
    pos, pts = 0.0, [(0, 0.0)]
    for i in range(1, steps + 1):
        v = max(-2, min(2, 0.8 * (5 - pos)))
        pos += (v - wind) * 0.5
        pts.append((i, pos))
    return pts


def _plot():
    x0, y0, sx, sy = 70, 230, 40, 38
    s = (f'<line x1="{x0}" y1="{y0}" x2="{x0 + 12 * sx + 10}" y2="{y0}" stroke="{DARK}"/>'
         f'<line x1="{x0}" y1="{y0}" x2="{x0}" y2="{y0 - 5.6 * sy}" stroke="{DARK}"/>')
    for v in range(0, 6):
        s += label(x0 - 8, y0 - v * sy + 4, str(v), 11, GREY, "end")
    for i in range(0, 13, 2):
        s += label(x0 + i * sx, y0 + 16, str(i), 11, GREY)
    s += f'<line x1="{x0}" y1="{y0 - 5 * sy}" x2="{x0 + 12 * sx}" y2="{y0 - 5 * sy}" stroke="{GREY}" stroke-dasharray="4 4"/>'
    s += label(x0 + 12 * sx + 6, y0 - 5 * sy + 4, "target 5 m", 11, GREY, "start")
    for wind, color, name in ((0, TEAL, "no wind"), (0.4, ORANGE, "wind 0.4 m/s")):
        pts = " ".join(f"{x0 + i * sx:.1f},{y0 - p * sy:.1f}" for i, p in _response(wind))
        s += f'<polyline points="{pts}" fill="none" stroke="{color}" stroke-width="3"/>'
    s += label(x0 + 7 * sx, y0 - 5.35 * sy, "no wind: gets to 5", 12, TEAL, "start", 600)
    s += label(x0 + 7 * sx, y0 - 3.9 * sy, "wind: stops at 4.5", 12, ORANGE, "start", 600)
    s += label(x0 + 6 * sx, y0 + 36, "step (0.5 s each)", 11, GREY)
    s += f'<text x="22" y="{y0 - 2.5 * sy}" font-size="11" fill="{GREY}" transform="rotate(-90 22 {y0 - 2.5 * sy})">north (m)</text>'
    return s


FIG["presp"] = svg(640, 290, bg(640, 290) + _plot())

# 13. geofence and RTL
FIG["geofence"] = svg(620, 320, bg(620, 320) + "".join([
    f'<rect x="120" y="40" width="300" height="240" fill="#ECFDF5" stroke="{GREEN}" stroke-width="3" stroke-dasharray="10 6"/>',
    label(270, 32, "geofence: N 0..20, E -10..10, up to 15 m", 12, GREEN, "middle", 700),
    f'<circle cx="270" cy="270" r="14" fill="#fff" stroke="{DARK}" stroke-width="2"/>', label(270, 275, "H", 13, DARK, "middle", 700),
    f'<path d="M270 256 L200 150 L330 90 L460 70" fill="none" stroke="{SKY}" stroke-width="3"/>',
    f'<circle cx="420" cy="78" r="7" fill="{RED}"/>', label(470, 98, "fence reached", 12, RED, "start", 700),
    f'<path d="M420 78 L272 254" fill="none" stroke="{ORANGE}" stroke-width="3" stroke-dasharray="7 5" marker-end="url(#aho)"/>',
    label(470, 150, "failsafe:", 12, ORANGE, "start", 700), label(470, 166, "hold, then return", 12, ORANGE, "start"),
    label(470, 182, "to launch (RTL)", 12, ORANGE, "start"),
    label(220, 120, "planned path", 11, SKY, "end", 600),
]))

# 14. battery thresholds
FIG["battery"] = svg(680, 190, bg(680, 190) + "".join([
    f'<rect x="40" y="70" width="600" height="46" rx="8" fill="#fff" stroke="{DARK}" stroke-width="2"/>',
    f'<rect x="40" y="70" width="48" height="46" rx="8" fill="{RED}" fill-opacity=".85"/>',
    f'<rect x="88" y="70" width="42" height="46" fill="{ORANGE}" fill-opacity=".85"/>',
    f'<rect x="130" y="70" width="60" height="46" fill="{YEL}" fill-opacity=".85"/>',
    f'<rect x="190" y="70" width="450" height="46" rx="8" fill="{GREEN}" fill-opacity=".35"/>',
    "".join(label(40 + p * 6, 140, f"{p} %", 12, DARK, "middle", 600) for p in (8, 15, 25, 100)),
    label(64, 60, "land", 12, RED, "middle", 700), label(109, 60, "RTL", 12, ORANGE, "middle", 700),
    label(160, 60, "warn", 12, "#B45309", "middle", 700), label(415, 60, "normal flying", 12, GREEN, "middle", 700),
    label(340, 172, "The lab's thresholds. A real autopilot lets you set your own (PX4: BAT_LOW_THR and others).", 11, GREY),
]))

# 15. ROS 2 graph
FIG["ros"] = svg(720, 270, bg(720, 270) + "".join([
    box(30, 40, 150, 50, "/battery_node", "", "#fff"), box(30, 170, 150, 50, "/camera_node", "", "#fff"),
    box(285, 100, 150, 56, "/mission_node", "your code", "#ECFEFF", TEAL),
    box(540, 40, 150, 50, "/px4 (autopilot)", "", "#FFF7ED", ORANGE), box(540, 170, 150, 50, "/failsafe_node", "", "#fff"),
    arrow(180, 65, 283, 115, SKY), label(228, 78, "/battery", 11, SKY, "middle", 700),
    arrow(180, 195, 283, 145, SKY), label(228, 186, "/image", 11, SKY, "middle", 700),
    arrow(435, 118, 538, 70, SKY), label(492, 84, "/trajectory_setpoint", 11, SKY, "middle", 700),
    arrow(615, 92, 615, 168, SKY), label(622, 134, "/vehicle_status", 11, SKY, "start", 700),
    arrow(180, 60, 538, 185, GREY, 1.5, "4 4"),
    label(360, 255, "Boxes are nodes (programs). Arrows are topics (named message streams).", 12, GREY),
]))

# 16. TF tree
FIG["tf"] = svg(620, 300, bg(620, 300) + "".join([
    box(240, 20, 140, 44, "map", "", "#fff"), arrow(310, 64, 310, 88),
    box(240, 90, 140, 44, "odom", "", "#fff"), arrow(310, 134, 310, 158),
    box(240, 160, 140, 44, "base_link", "the drone", "#ECFEFF", TEAL),
    arrow(290, 204, 190, 238), arrow(330, 204, 430, 238),
    box(110, 240, 150, 44, "camera_link", "0.2 fwd, 0.1 down", "#fff"),
    box(370, 240, 150, 44, "gps_link", "", "#fff"),
    label(470, 60, "Each arrow is a transform:", 12, GREY, "start"),
    label(470, 76, "a shift plus a turn.", 12, GREY, "start"),
    label(470, 104, "Chain them to move a point", 12, GREY, "start"),
    label(470, 120, "from the camera to the map.", 12, GREY, "start"),
]))

# 17. tello vs autopilot code shape (blocking vs async)
FIG["modes"] = svg(720, 210, bg(720, 210) + "".join([
    box(20, 30, 210, 150, "", "", "#fff"),
    label(125, 66, "Kids mode", 15, DARK, "middle", 700) + label(125, 100, "forward(100)", 13, DARK), label(125, 120, "waits until done", 11, GREY),
    label(125, 150, "Drone Coding course", 11, GREY),
    box(255, 30, 210, 150, "", "", "#FFF7ED", ORANGE),
    label(360, 66, "Tello mode", 15, DARK, "middle", 700) + label(360, 100, 'send("forward 100")', 13, DARK), label(360, 120, 'returns "ok" or "error"', 11, GREY),
    label(360, 150, "weeks 1 and 2", 11, GREY),
    box(490, 30, 210, 150, "", "", "#ECFEFF", TEAL),
    label(595, 66, "Industrial mode", 15, DARK, "middle", 700) + label(595, 100, "await drone.action...", 13, DARK), label(595, 120, "async, MAVSDK style", 11, GREY),
    label(595, 150, "weeks 3 to 8", 11, GREY),
]))
