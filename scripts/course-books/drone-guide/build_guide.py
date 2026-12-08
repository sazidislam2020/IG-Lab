"""Make the Drone Coding guide book (A4 PDF) for course 4.

    python scripts/course-books/drone-guide/build_guide.py

Writes guide.html next to this file, then prints it with Chrome to
public/course-books/IgniteLab_4_Drone_Coding_Guide.pdf (and a copy in ../Courses for review).
The weekly tasks come from ../drone.py and the mission answers from missions.py, so the book always
matches the course and the drone lab.
"""
import html
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)
from drone import DRONE  # noqa: E402
from missions import SOLUTIONS  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
NAME = DRONE["page"]["guide"]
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


# ------------------------------------------------------------------------- pictures (inline SVG)
ORANGE, DARK, SKY, GREEN, RED, BLUE, YEL = "#FF6B2B", "#18181B", "#0284C7", "#22C55E", "#EF4444", "#3B82F6", "#FBBF24"


def drone_top(size=120, x=0, y=0, rot=0):
    s = size / 120
    return f'''<g transform="translate({x},{y}) rotate({rot}) scale({s})">
  <g stroke="{DARK}" stroke-width="7" stroke-linecap="round"><line x1="-38" y1="-38" x2="38" y2="38"/><line x1="-38" y1="38" x2="38" y2="-38"/></g>
  {''.join(f'<circle cx="{cx}" cy="{cy}" r="22" fill="#cbd5e1" fill-opacity=".55" stroke="{ORANGE}" stroke-width="4"/><circle cx="{cx}" cy="{cy}" r="5" fill="{DARK}"/>' for cx, cy in [(-40, -40), (40, -40), (-40, 40), (40, 40)])}
  <rect x="-20" y="-14" width="40" height="28" rx="7" fill="{DARK}"/><rect x="-11" y="-8" width="22" height="16" rx="4" fill="{ORANGE}"/>
  <circle cx="24" cy="0" r="6" fill="#111"/><circle cx="24" cy="0" r="2.5" fill="{GREEN}"/>
</g>'''


def svg(w, h, body, cls="fig"):
    return f'<svg class="{cls}" viewBox="0 0 {w} {h}" xmlns="http://www.w3.org/2000/svg" font-family="Poppins, sans-serif">{body}</svg>'


def arrow(x1, y1, x2, y2, color=DARK, w=3, dash=""):
    d = f' stroke-dasharray="{dash}"' if dash else ""
    return (f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{w}"{d} marker-end="url(#ah)"/>')


DEFS = f'<defs><marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="{DARK}"/></marker></defs>'


def pad(x, y, color="#e5e7eb", r=22, label=""):
    t = f'<text x="{x}" y="{y + 7}" text-anchor="middle" font-size="18" font-weight="700" fill="{DARK}">{label}</text>' if label else ""
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}" stroke="{DARK}" stroke-width="2"/>{t}'


def label(x, y, text, size=13, color=DARK, anchor="middle", weight=500):
    return f'<text x="{x}" y="{y}" text-anchor="{anchor}" font-size="{size}" fill="{color}" font-weight="{weight}">{e(text)}</text>'


FIG = {
    "axes": svg(520, 300, DEFS + f'''
<rect x="10" y="10" width="500" height="280" rx="14" fill="#F1F5F9"/>
{pad(130, 200, label="H")}{drone_top(70, 130, 200, -90)}
{arrow(130, 200, 330, 200, RED, 4)}{label(345, 205, "x: forward", 15, RED, "start", 600)}
{arrow(130, 200, 130, 50, GREEN, 4)}{label(140, 45, "y: left", 15, GREEN, "start", 600)}
{label(130, 260, "Home pad (0, 0). The drone starts facing +x.", 13)}
<circle cx="380" cy="110" r="5" fill="{DARK}"/>{label(388, 100, "(250, 90)", 13, DARK, "start")}
<line x1="130" y1="110" x2="380" y2="110" stroke="#94a3b8" stroke-dasharray="5 5"/><line x1="380" y1="200" x2="380" y2="110" stroke="#94a3b8" stroke-dasharray="5 5"/>
{label(465, 270, "z: up (height)", 13, BLUE, "end", 600)}'''),
    # seen from above with forward pointing up the page: marker 1 ahead, then right turns
    "square": svg(420, 300, f'''
<rect x="10" y="10" width="400" height="280" rx="14" fill="#F1F5F9"/>
<path d="M130 240 L130 70 L300 70 L300 240 Z" fill="none" stroke="{ORANGE}" stroke-width="4"/>
{pad(130, 240, label="H")}
{''.join(pad(x, y, YEL, 14, str(i + 1)) for i, (x, y) in enumerate([(130, 70), (300, 70), (300, 240)]))}
{label(122, 160, "forward(100)", 12, DARK, "end")}{label(215, 55, "forward(100)", 12)}{label(310, 160, "forward(100)", 12, DARK, "start")}{label(215, 262, "forward(100)", 12)}
{label(215, 160, "turn_right(90)", 12, "#475569")}{label(215, 176, "at each corner", 12, "#475569")}'''),
    "hexagon": svg(420, 300, f'''
<rect x="10" y="10" width="400" height="280" rx="14" fill="#F1F5F9"/>
<polygon points="{' '.join(f'{140 + 75 * x:.0f},{240 - 75 * y:.0f}' for x, y in [(0, 0), (1, 0), (1.5, .866), (1, 1.732), (0, 1.732), (-.5, .866)])}" fill="none" stroke="{ORANGE}" stroke-width="4"/>
{pad(140, 240, r=18, label="H")}
{''.join(pad(140 + 75 * x, 240 - 75 * y, YEL, 12, str(i + 1)) for i, (x, y) in enumerate([(1, 0), (1.5, .866), (1, 1.732), (0, 1.732), (-.5, .866)]))}
{label(330, 120, "6 sides of 100 cm", 13, DARK, "start")}{label(330, 140, "turn_left(60)", 13, DARK, "start")}{label(330, 160, "at each corner", 13, DARK, "start")}'''),
    "hoops": svg(560, 260, DEFS + f'''
<rect x="10" y="10" width="540" height="240" rx="14" fill="#F1F5F9"/>
<line x1="30" y1="220" x2="530" y2="220" stroke="{DARK}" stroke-width="2"/>
{''.join(f'<ellipse cx="{x}" cy="{220 - h}" rx="9" ry="35" fill="none" stroke="{ORANGE}" stroke-width="6"/><line x1="{x}" y1="{220 - h + 35}" x2="{x}" y2="220" stroke="#94a3b8" stroke-width="4"/>{label(x, 245, f"{d} cm", 12)}{label(x + 14, 220 - h - 40, f"{h} cm high", 12, DARK, "start")}' for x, h, d in [(150, 80, 100), (250, 140, 200), (350, 100, 300)])}
<path d="M50 120 L100 140 L200 140 L200 80 L300 80 L300 120 L450 120 L450 215" fill="none" stroke="{SKY}" stroke-width="3" stroke-dasharray="7 5"/>
{label(50, 245, "H", 13, DARK, "middle", 700)}{pad(450, 222, GREEN, 14)}{label(450, 245, "400 cm", 12)}
{label(200, 60, "change height between hoops", 12, SKY)}'''),
    "wall": svg(560, 220, DEFS + f'''
<rect x="10" y="10" width="540" height="200" rx="14" fill="#F1F5F9"/>
<rect x="420" y="30" width="26" height="160" fill="#a16207"/>{label(433, 205, "wall (moves each run)", 12)}
{drone_top(60, 120, 110, 0)}
<line x1="150" y1="110" x2="418" y2="110" stroke="{RED}" stroke-width="2" stroke-dasharray="6 5"/>
{label(285, 98, "distance_ahead()", 14, RED, "middle", 600)}
<rect x="330" y="118" width="88" height="26" rx="6" fill="#dcfce7"/>{label(374, 136, "stop: 20 to 80", 11, "#166534")}'''),
    "parcel": svg(520, 300, DEFS + f'''
<rect x="10" y="10" width="500" height="280" rx="14" fill="#F1F5F9"/>
{pad(90, 240, label="H")}{pad(390, 90, BLUE, 26)}{label(390, 135, "blue pad (300, 150)", 13)}
<line x1="90" y1="240" x2="390" y2="90" stroke="{ORANGE}" stroke-width="4"/>
<line x1="90" y1="240" x2="390" y2="240" stroke="#94a3b8" stroke-dasharray="5 5"/><line x1="390" y1="240" x2="390" y2="90" stroke="#94a3b8" stroke-dasharray="5 5"/>
{label(240, 262, "x = 300 cm forward", 13)}{label(400, 175, "y = 150 cm left", 13, DARK, "start")}{label(210, 150, "fly_to(300, 150, 100)", 14, ORANGE, "middle", 600)}'''),
    "pads": svg(520, 170, f'''
<rect x="10" y="10" width="500" height="150" rx="14" fill="#F1F5F9"/>
{pad(70, 90, label="H")}{pad(190, 90, GREEN, 28)}{pad(310, 90, BLUE, 28)}{pad(430, 90, RED, 28)}
{label(190, 140, "100 cm", 12)}{label(310, 140, "200 cm", 12)}{label(430, 140, "300 cm", 12)}
{label(260, 40, "The order changes every run: search, don't count.", 13)}'''),
    "course": svg(600, 260, DEFS + f'''
<rect x="10" y="10" width="580" height="240" rx="14" fill="#F1F5F9"/>
<line x1="30" y1="220" x2="570" y2="220" stroke="{DARK}" stroke-width="2"/>
{label(50, 242, "H", 13, DARK, "middle", 700)}
<ellipse cx="150" cy="120" rx="9" ry="35" fill="none" stroke="{ORANGE}" stroke-width="6"/>{label(150, 242, "140", 12)}
<rect x="280" y="100" width="22" height="120" fill="#a16207"/>{label(291, 242, "260-280", 12)}{label(320, 95, "160 cm high", 12, DARK, "start")}
<ellipse cx="440" cy="140" rx="9" ry="35" fill="none" stroke="{ORANGE}" stroke-width="6"/>{label(440, 242, "400", 12)}
{pad(530, 222, GREEN, 14)}{label(530, 242, "490", 12)}
<path d="M50 120 L250 120 L250 40 L390 40 L390 140 L530 140 L530 212" fill="none" stroke="{SKY}" stroke-width="3" stroke-dasharray="7 5"/>
{label(320, 32, "hop_over(100, 140)", 13, SKY, "middle", 600)}{label(300, 262, "distances in cm from the home pad", 11, "#475569")}'''),
}

# ------------------------------------------------------------------------- chapters
CH = [
    dict(
        mission="takeoff", fig=None,
        intro="A drone is a small flying robot. Four propellers push air down, and the push lifts it up. Make two "
              "propellers spin a bit faster and it tilts and flies that way. A flight controller does that maths "
              "hundreds of times a second. Your job is the plan: what to do, and in what order.",
        sections=[
            ("Commands run in order",
             ["A program is a list of commands. Python runs them from the top line to the bottom line, one after "
              "another. A drone command waits until the drone has finished its move before the next one starts.",
              "`takeoff()` lifts the drone to 100 cm and holds it there. `hover(2)` waits in the air for 2 seconds. "
              "`land()` brings it straight down."],
             "takeoff()\nhover(2)\nland()"),
            ("Brackets matter",
             ["Every command ends with brackets. Some commands need a number inside: `hover(2)` means 2 seconds. "
              "Others need nothing: `takeoff()`. Forget the brackets and Python doesn't run the command."], None),
            ("Fly safely, even in the lab",
             ["Real pilots check three things before every flight: the battery, the space around them, and the plan. "
              "We do the same. Look at the room in the drone lab before you press Run. If something goes wrong, "
              "press Stop: the drone stops and hovers where it is."], None),
        ],
        walk=["Open Robot Lab, then the Drone tab at the top.", "Open Missions and read Mission 1.",
              "Press Start from the example, then Run.", "Watch the readout: height climbs to 100, then falls to 0.",
              "The goal box turns green when the mission is done."],
        tryit=["Change `hover(2)` to `hover(5)`. How long is the flight now?",
               "Add `print(\"Hello from the sky\")` between takeoff and land. Where does the message appear?",
               "Use the Fly tab: press Take off, then Land. Then press Use these in Code."],
        check=[("What does `takeoff()` do?", "Lifts the drone to 100 cm and holds it there."),
               ("In which order do commands run?", "From the top line to the bottom line, one after another."),
               ("What does Stop do?", "Ends the program; the drone hovers where it is.")],
        mistakes=["Writing `Takeoff()` with a capital T: Python is fussy about capitals.",
                  "Writing `land` without brackets: nothing happens."],
    ),
    dict(
        mission="square", fig="square",
        intro="Now the drone moves. `forward(100)` flies 100 cm the way the drone's nose points. `back`, `left` and "
              "`right` work the same way. Distances are always in centimetres.",
        sections=[
            ("The drone's own front",
             ["Forward means the way the nose points, not the way the screen points. After `turn_right(90)` the "
              "nose points somewhere new, so the next `forward()` goes that way. Look for the small green light: "
              "that is the front."], None),
            ("Turning in degrees",
             ["A full turn is 360 degrees. A quarter turn is 90 degrees. `turn_right(90)` turns clockwise when you "
              "look from above; `turn_left(90)` turns the other way. The drone turns on the spot."], None),
            ("Four sides, four turns",
             ["A square is four sides and four turns. Fly the side, turn the corner, and repeat."],
             "takeoff()\nforward(100)\nturn_right(90)\nforward(100)\nturn_right(90)\n# ...two more sides\nland()"),
            ("Keeping track of the heading",
             ["The heading is the way the nose points, in degrees. It starts at 0. Turning left adds, turning right "
              "takes away, and it always stays between 0 and 359. In Python, `% 360` keeps it there: "
              "`(0 - 90) % 360` is 270."], None),
        ],
        walk=["Mission 2 puts three yellow markers on the floor: 1, 2 and 3.", "Fly over them in order, then land on H.",
              "The markers are 100 cm apart. Which way is marker 1 from the start?",
              "Count the lines in your program. Remember this number for next week."],
        tryit=["Fly the same square with `left()` and `back()` and no turns at all.", "Fly a rectangle 200 cm by 100 cm.",
               "What happens if you turn 120 degrees at each corner instead of 90?"],
        check=[("How many degrees in a full turn?", "360."),
               ("After `turn_right(90)`, where does `forward()` go?", "The new way the nose points."),
               ("What is `(0 - 90) % 360`?", "270.")],
        mistakes=["Turning the wrong way: `turn_left` and `turn_right` look alike. Watch the drone, then fix it.",
                  "Landing too early: put `land()` after the last side, not after the third."],
    ),
    dict(
        mission="hexagon", fig="hexagon",
        intro="Last week's square took nine lines, four of them the same. Programmers don't repeat themselves: they "
              "write a loop.",
        sections=[
            ("for and range()",
             ["`for side in range(4):` repeats the lines under it 4 times. The lines inside the loop are indented "
              "by four spaces. The first line that isn't indented runs after the loop has finished."],
             "takeoff()\nfor side in range(4):\n    forward(100)\n    turn_right(90)\nland()"),
            ("The turn for any shape",
             ["To fly a shape with equal sides, the turns must add up to a full turn: 360 degrees. So each corner "
              "is 360 divided by the number of sides. A triangle turns 120, a hexagon 60, an octagon 45."], None),
            ("Changing a number each time round",
             ["`range(20, 101, 20)` gives 20, 40, 60, 80 and 100: start at 20, stop before 101, step 20. Use the "
              "loop's number inside the loop to fly a spiral that grows each side."],
             "takeoff()\nfor d in range(20, 101, 20):\n    forward(d)\n    turn_right(90)\nland()"),
        ],
        walk=["Mission 3 has five markers around a hexagon.", "Each side is 100 cm; each corner is a left turn.",
              "The mission only counts if your program uses a loop.", "The sixth side brings you back over H. Land there."],
        tryit=["Fly a triangle, then an octagon. Only two numbers change.", "Fly the square spiral above. Where does it end?",
               "Put a `print(side)` inside the loop. What numbers does `range(6)` give?"],
        check=[("How many times does `range(6)` repeat?", "6 times (0 to 5)."),
               ("What is the corner turn for a hexagon?", "60 degrees (360 / 6)."),
               ("How does Python know which lines are inside the loop?", "They are indented under the `for` line.")],
        mistakes=["Forgetting the colon at the end of the `for` line.",
                  "Indenting `land()` too: then the drone lands after the first side."],
    ),
    dict(
        mission="hoops", fig="hoops",
        intro="This week the drone climbs and sinks with `up()` and `down()`, and you keep numbers in variables so "
              "you can change a whole flight by changing one line.",
        sections=[
            ("Variables",
             ["A variable is a name for a number. After `gap = 100`, `forward(gap)` flies 100 cm. Change `gap` once "
              "and every line that uses it changes too."], "gap = 100\ntakeoff()\nforward(gap)\nforward(gap)\nland()"),
            ("Working out a change",
             ["The drone is at 100 cm and the hoop is at 80 cm. The change is new minus old: 80 - 100 = -20, so "
              "the drone goes `down(20)`. A positive change means `up()`."], None),
            ("Speed, distance and time",
             ["`set_speed(40)` makes the drone fly 40 cm every second. Time = distance / speed, so 300 cm takes "
              "7.5 seconds. Slower is easier to watch; faster saves battery."], None),
            ("Change height between hoops",
             ["A hoop is a ring. If the drone climbs while it is inside the ring, it hits the ring and crashes. "
              "Fly through, move on a little, then change height."], None),
        ],
        walk=["Three hoops stand 100, 200 and 300 cm ahead, at 80, 140 and 100 cm high.",
              "takeoff() goes to 100 cm, so go down 20 before hoop 1.",
              "Change height halfway between hoops, then fly through.",
              "The green pad is 400 cm ahead. Land on it."],
        tryit=["Fly the mission with `set_speed(100)`, then `set_speed(20)`. Which is easier to get right?",
               "Make a variable `half = 50` and use it for every forward move.",
               "Print `height()` after each hoop to check your sums."],
        check=[("The drone is at 140 cm and the hoop is at 100 cm. Which command?", "`down(40)`."),
               ("How long does 200 cm take at 40 cm per second?", "5 seconds."),
               ("Why not climb inside a hoop?", "The drone hits the ring and crashes.")],
        mistakes=["Climbing right where a hoop is: move forward first.", "Using `up(-20)`: use `down(20)` instead."],
    ),
    dict(
        mission="wall", fig="wall",
        intro="Until now you knew every distance in advance. Real drones don't. They use sensors, and the program "
              "decides what to do from what the sensors say.",
        sections=[
            ("Sensors",
             ["`distance_ahead()` gives the distance in cm from the drone's nose to the nearest thing in front. "
              "`height()` gives the height, and `battery()` the battery left in %. A sensor gives you a number; it "
              "doesn't move the drone."], 'print(distance_ahead())\nprint(height(), "cm high")'),
            ("if, elif and else",
             ["`if` runs some lines only when something is true. `elif` checks another thing, and `else` catches "
              "everything left."], 'd = distance_ahead()\nif d < 50:\n    print("Stop")\nelif d < 100:\n    print("Slow down")\nelse:\n    print("Go")'),
            ("while: repeat until",
             ["`while` repeats as long as something is true. Each time round it checks again. Inside, the drone must "
              "move, or the reading never changes and the loop never ends: the lab stops a program that waits 4 "
              "seconds without moving."], "takeoff()\nwhile distance_ahead() > 50:\n    forward(20)\nland()"),
        ],
        walk=["The wall moves every time you press Run, so counting won't work.",
              "Use `distance_ahead()` in a `while` loop.", "Land between 20 and 80 cm from the wall.",
              "Run it three times: it should work wherever the wall is."],
        tryit=["Print the distance each time round the loop.", "Try steps of 50 cm. Does the drone still stop in time?",
               "Write `while battery() > 20:` and hover. When does it stop?"],
        check=[("Does `distance_ahead()` move the drone?", "No. It only measures."),
               ("When does a `while` loop stop?", "When its condition is no longer true."),
               ("Why must the drone move inside the loop?", "Otherwise the reading never changes and the loop never ends.")],
        mistakes=["Writing `while distance_ahead > 50` without brackets after the sensor.",
                  "Using `if` where you need `while`: `if` checks once, `while` keeps checking."],
    ),
    dict(
        mission="parcel", fig="parcel",
        intro="Delivery drones don't fly forward and turn: they fly to a point. Every spot in the room has an "
              "address made of two numbers.",
        sections=[
            ("x, y and z",
             ["x is how many cm forward from the home pad, y is how many cm to the left, and z is the height. The "
              "home pad is (0, 0). A spot 250 cm forward and 90 cm to the left is (250, 90). Negative y is to the "
              "right."], None),
            ("fly_to(x, y, z)",
             ["`fly_to(300, 150, 100)` flies in a straight line to x = 300, y = 150 at 100 cm high. It doesn't "
              "matter which way the nose points."], "takeoff()\nfly_to(300, 150, 100)\nfly_to(0, 0, 100)\nland()"),
            ("Straight-line distance",
             ["The straight line to (300, 150) is the long side of a right-angled triangle. Python works it out "
              "with `math.hypot(300, 150)`, which is 335.4 cm. Add up each leg to get a whole route."],
             "import math\nprint(round(math.hypot(300, 150), 1))"),
            ("Dropping safely",
             ["`drop()` lets go of the parcel. From higher than 70 cm it breaks. Fly low over the pad first."], None),
            ("Picking up",
             ["`pick()` lowers a line and hooks the box under the drone. The drone must be 40 cm high or lower, "
              "right above the box. `holding()` is True while the drone carries something."],
             "takeoff()\nfly_to(150, 0, 40)\npick()\nprint(holding())\nfly_to(300, 100, 60)\ndrop()\nland()"),
        ],
        walk=["The blue pad is 300 cm forward and 150 cm to the left.", "Fly there, go down to 70 cm or lower, and drop.",
              "Fly home and land on H.", "The parcel must land on the blue pad, unbroken."],
        tryit=["Deliver with `forward`, `left` and turns instead of `fly_to`. Which is shorter to write?",
               "Print `position()` after each move.", "Drop from 100 cm once, just to see what happens."],
        check=[("Which way is +y?", "To the left of the home pad."),
               ("Where is (0, 0)?", "The home pad."),
               ("What happens to a parcel dropped from 100 cm?", "It breaks (above 70 cm).")],
        mistakes=["Mixing up x and y: x is forward first, then y left.", "Dropping before going down."],
        extra=dict(mission="pickup", title="Pick and place",
                   walk=["A yellow box is 150 cm ahead on the floor. The green pad is at (300, 100).",
                         "Fly low over the box (40 cm or lower) and `pick()` it up.",
                         "Carry it to the green pad and drop it from 70 cm or lower.",
                         "Fly home and land on H."]),
    ),
    dict(
        mission="colors", fig="pads",
        intro="Search is one of the most common jobs for real drones: find a person, a field, a landing spot. This "
              "week the drone searches for a red pad.",
        sections=[
            ("Lists",
             ["A list keeps many values in order: `pads = [\"green\", \"blue\", \"red\"]`. `pads[0]` is the first, "
              "`len(pads)` is how many there are, `min()` finds the smallest."], None),
            ("Looking until you find it",
             ["`color_below()` tells you the colour under the drone: \"red\", \"green\", \"blue\", \"white\" or "
              "\"none\". Keep moving while it isn't red."],
             'takeoff()\ndown(50)\nwhile color_below() != "red":\n    forward(100)\nland()'),
            ("Stopping early with break",
             ["Inside a `for` loop, `break` stops the loop at once. Use it when you've found what you were looking "
              "for."], 'for colour in ["blue", "red", "green"]:\n    if colour == "red":\n        print("Found it")\n        break'),
        ],
        walk=["Three pads stand 100, 200 and 300 cm ahead, and swap places every run.",
              "Fly low (50 cm) so the colour sensor can see.", "Search with a loop and land on red.",
              "Run it a few times: it must work for every order."],
        tryit=["Print the colour under every pad you pass.", "Search for green instead.",
               "Keep a list of the colours you saw, and print it at the end."],
        check=[("What does `!=` mean?", "Is not equal to."),
               ("What does `break` do?", "Stops the loop straight away."),
               ("Why fly low over the pads?", "So the colour sensor can see the pad.")],
        mistakes=["Writing `color_below() = \"red\"` with one equals sign. Comparing uses `==` or `!=`.",
                  "Spelling the colour wrong: \"Red\" is not \"red\"."],
    ),
    dict(
        mission="course", fig="course",
        intro="The final week puts everything together. A big flight is easier to plan in small pieces, and each "
              "piece gets a name: a function.",
        sections=[
            ("def: your own command",
             ["`def` makes a new command. The lines indented under it run each time you call it. Inputs in the "
              "brackets (parameters) let one function do slightly different jobs."],
             "def hop_over(height, length):\n    up(height)\n    forward(length)\n    down(height)\n\ntakeoff()\nhop_over(100, 60)\nland()"),
            ("return",
             ["A function can also give an answer back with `return`, like a sensor does. `plan()` in this week's "
              "tasks returns the length of a route."], "def double(n):\n    return n * 2\n\nprint(double(50))"),
            ("Plan on paper first",
             ["Draw the course from the side. Write the distances and heights on it. Then write one line of code for "
              "each part of the drawing. Test one part at a time."], None),
        ],
        walk=["Hoop 1 is 140 cm ahead at 100 cm high. The wall is 260 to 280 cm ahead and 160 cm high.",
              "Hoop 2 is 400 cm ahead at 80 cm high, and the green pad 490 cm ahead.",
              "Write at least one function of your own.", "Fly through both hoops and land on green."],
        tryit=["Write a function `square(side)` and fly three squares of different sizes.",
               "Find a second route: go around the wall instead of over it.",
               "Time your flight. Can you make it faster with `set_speed()`?"],
        check=[("What does `def` do?", "Makes a new command (a function)."),
               ("What is a parameter?", "An input in the brackets that changes what the function does."),
               ("What does `return` do?", "Gives an answer back to the line that called the function.")],
        mistakes=["Calling the function before the `def` lines: define first, then use.",
                  "Changing height right inside a hoop or above the wall's edge."],
        extra=dict(mission="sort", title="Sort the boxes",
                   walk=["Two boxes sit 100 and 200 cm ahead. One is red, one is blue, and they swap every run.",
                         "The red pad is at (100, 150), the blue pad at (200, 150).",
                         "Write a function that flies low over a box, reads `color_below()`, picks it up and uses "
                         "`if` to take it to the pad of its own colour.",
                         "Call it for both boxes, then fly home and land on H."]),
    ),
]

GLOSSARY = [
    ("drone", "ড্রোন", "a small flying robot"), ("command", "কমান্ড", "one instruction, like forward(100)"),
    ("program", "প্রোগ্রাম", "a list of commands"), ("propeller", "প্রপেলার", "the spinning blades that lift the drone"),
    ("heading", "দিক", "the way the nose points, in degrees"), ("degree", "ডিগ্রি", "a full turn is 360"),
    ("loop", "লুপ", "repeats lines: for, while"), ("variable", "ভেরিয়েবল", "a name for a value"),
    ("sensor", "সেন্সর", "measures something: distance, colour, height"),
    ("condition", "শর্ত", "something true or false, like d < 50"), ("coordinates", "স্থানাঙ্ক", "the address of a spot: x, y"),
    ("list", "তালিকা", "many values in order"), ("function", "ফাংশন", "your own named command (def)"),
    ("parameter", "প্যারামিটার", "an input to a function"), ("indent", "ইনডেন্ট", "spaces at the start of a line"),
    ("battery", "ব্যাটারি", "the drone's power, in %"),
]

COMMANDS = [
    ("takeoff()", "Rise to 100 cm and hold there."), ("land()", "Land straight down."),
    ("forward(cm)  back(cm)", "Fly forward or back, the way the nose points."), ("left(cm)  right(cm)", "Fly sideways."),
    ("up(cm)  down(cm)", "Climb or sink."), ("turn_left(deg)  turn_right(deg)", "Turn on the spot."),
    ("fly_to(x, y, z)", "Fly straight to a point: cm forward, cm left, height."), ("hover(seconds)", "Wait in the air."),
    ("pick()", "Pick up the box below (40 cm high or lower)."),
    ("drop()", "Let go of what the drone carries."), ("holding()", "True while the drone carries something."), ("set_speed(cm_per_s)", "10 to 100 (50 to start)."),
    ("height()", "Height above the floor, in cm."), ("distance_ahead()", "cm to the nearest thing in front."),
    ("color_below()", "\"red\", \"green\", \"blue\", \"white\" or \"none\"."), ("position()", "[x, y] in cm from the home pad."),
    ("heading()", "Direction in degrees; 0 is the start direction."), ("battery()", "Battery left, in %."),
]

CLASS_PLAN = [
    ("0-5", "Warm-up", "Show last week's best flights. One question on the board."),
    ("5-20", "New idea", "Teach the chapter's idea with a live demo in the drone lab (share your screen)."),
    ("20-40", "Fly the mission", "Students fly the week's mission. Ask early finishers to help others or try a Try this."),
    ("40-55", "First task", "Do the first graded task together; students start the second."),
    ("55-60", "Wrap up", "Three Check yourself questions. Homework: finish the week's graded tasks."),
]

TEACHER_NOTES = [
    "Ask: what happens if we swap two lines? Try it live. Order is the whole lesson.",
    "Have students stand up and turn right 90 degrees, then point forward. Then do it in the lab.",
    "Count the lines of last week's square on the board, then write the loop together. Show the indent error once.",
    "Work out the first height change together on the board (new minus old). Crash into a hoop on purpose once.",
    "Run the wall mission three times to show the wall moves. Then show an endless loop and the lab's message.",
    "Draw the room as a grid on the board. Let students call out coordinates for the drone to fly to.",
    "Play a guessing game: three cards face down, find the red one. That is the search loop.",
    "Draw the course from the side together. Let groups present their plan before they code.",
]


# ------------------------------------------------------------------------- page building
def tasks_html(week):
    rows = []
    for i, t in enumerate(week["tasks"], start=1):
        rows.append(f'<div class="task"><div class="tn">{i}</div><div><h4>{e(t["title"])} <span>{t["points"]} points</span></h4>'
                    f'<p>{ic(t["prompt"])}</p></div></div>')
    return "".join(rows)


EXTRA_NUMBER = {"pickup": 9, "sort": 10}


def extra_html(ch):
    x = ch.get("extra")
    if not x:
        return ""
    walk = "".join(f"<li>{ic(s)}</li>" for s in x["walk"])
    return (f'<div class="mission extra"><div class="m-tag">Extra challenge in the lab</div>'
            f'<h3>Mission {EXTRA_NUMBER[x["mission"]]}: {e(x["title"])}</h3><ol>{walk}</ol></div>')


def chapter(n, ch, week):
    mission_title = {
        "takeoff": "Take off and land", "square": "Fly a square", "hexagon": "Shapes with loops",
        "hoops": "Through the hoops", "wall": "Stop before the wall", "parcel": "Deliver the parcel",
        "colors": "Find the red pad", "course": "Final challenge: the course"}[ch["mission"]]
    learn = "".join(f"<li>{ic(t)}</li>" for t in week["topics"])
    secs = "".join(f'<h3>{e(h)}</h3>' + "".join(para(p) for p in ps) + (code(c) if c else "") for h, ps, c in ch["sections"])
    walk = "".join(f"<li>{ic(s)}</li>" for s in ch["walk"])
    tryit = "".join(f"<li>{ic(s)}</li>" for s in ch["tryit"])
    check = "".join(f"<li>{ic(q)}</li>" for q, _ in ch["check"])
    mistakes = "".join(f"<li>{ic(s)}</li>" for s in ch["mistakes"])
    fig = FIG[ch["fig"]] if ch["fig"] else svg(420, 220, f'<rect x="10" y="10" width="400" height="200" rx="14" fill="#F1F5F9"/>{drone_top(150, 210, 110)}{label(210, 205, "Front: the green light", 13)}')
    boss = ' <span class="boss">Boss week</span>' if week.get("boss") else ""
    return f'''
<section class="chapter" id="ch{n}">
  <div class="ch-head">
    <div class="ch-num">Week {n}</div>
    <h2>{e(week["title"])}{boss}</h2>
    <p class="tagline">{e(week["tagline"])}</p>
  </div>
  <div class="learn"><b>This week you will learn</b><ul>{learn}</ul></div>
  {para(ch["intro"])}
  {secs}
  <div class="figure">{fig}</div>
  <div class="mission"><div class="m-tag">Fly it in the lab</div><h3>Mission {n}: {e(mission_title)}</h3><ol>{walk}</ol></div>
  {extra_html(ch)}
  <div class="tasks"><h3>This week's graded tasks</h3><p class="small">Write them in the course's task page and press Submit. The grader checks what your program prints, so match the text exactly.</p>{tasks_html(week)}</div>
  <div class="two">
    <div class="box try"><h3>Try this</h3><ul>{tryit}</ul></div>
    <div class="box check"><h3>Check yourself</h3><ol>{check}</ol></div>
    <div class="box oops"><h3>Common mistakes</h3><ul>{mistakes}</ul></div>
  </div>
</section>'''


def build():
    weeks = DRONE["weeks"]
    toc = "".join(f'<li><a href="#ch{i}"><span>Week {i}</span>{e(w["title"])}</a></li>' for i, w in enumerate(weeks, start=1))
    cmd_rows = "".join(f"<tr><td><code>{e(c)}</code></td><td>{e(d)}</td></tr>" for c, d in COMMANDS)
    glossary = "".join(f'<tr><td>{e(a)}</td><td class="bn">{e(b)}</td><td>{e(c)}</td></tr>' for a, b, c in GLOSSARY)
    plan = "".join(f"<tr><td>{a}</td><td><b>{b}</b></td><td>{c}</td></tr>" for a, b, c in CLASS_PLAN)
    notes = "".join(f'<tr><td>Week {i}</td><td>{e(w["title"])}</td><td>{e(nn)}</td></tr>' for i, (w, nn) in enumerate(zip(weeks, TEACHER_NOTES), start=1))
    answers = "".join(f'<div class="ans"><h4>Mission {i}: {e(w["title"])}</h4>{code(SOLUTIONS[ch["mission"]])}</div>'
                      for i, (w, ch) in enumerate(zip(weeks, CH), start=1))
    answers += "".join(f'<div class="ans"><h4>Mission {EXTRA_NUMBER[ch["extra"]["mission"]]}: {e(ch["extra"]["title"])} '
                       f'(extra)</h4>{code(SOLUTIONS[ch["extra"]["mission"]])}</div>' for ch in CH if ch.get("extra"))
    check_ans = "".join(f'<li><b>Week {i}.</b> ' + " ".join(f"{ic(q)} <i>{ic(a)}</i>" for q, a in ch["check"]) + "</li>"
                        for i, ch in enumerate(CH, start=1))
    chapters = "".join(chapter(i, ch, w) for i, (ch, w) in enumerate(zip(CH, weeks), start=1))
    outcomes = "".join(f"<li>{e(o)}</li>" for o in DRONE["page"]["outcomes"])
    total_tasks = sum(len(w["tasks"]) for w in weeks)
    total_points = sum(t["points"] for w in weeks for t in w["tasks"])

    body = f'''
<section class="cover">
  <div class="brand"><svg viewBox="3 0 58 62" width="34" height="36"><rect x="9.5" y="24.5" width="45" height="33" rx="11" fill="none" stroke="#fff" stroke-width="5"/><line x1="32" y1="24" x2="32" y2="17.5" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle fill="#fff" cx="24" cy="41" r="4.5"/><circle fill="#fff" cx="40" cy="41" r="4.5"/><path d="M32 1C32.9 7.3 34.7 9.1 41 10C34.7 10.9 32.9 12.7 32 19C31.1 12.7 29.3 10.9 23 10C29.3 9.1 31.1 7.3 32 1Z" fill="#FF6B2B"/></svg><span>IGNITE <b>LAB</b></span></div>
  <div class="cover-art">{svg(400, 330, f'<circle cx="200" cy="165" r="150" fill="#0284C7" fill-opacity=".18"/><circle cx="200" cy="165" r="105" fill="none" stroke="#0284C7" stroke-opacity=".5" stroke-width="2" stroke-dasharray="6 8"/>{drone_top(230, 200, 165, -20)}', "art")}</div>
  <p class="kicker">Course 4 &nbsp;·&nbsp; Beginner &nbsp;·&nbsp; Class 6 to 8</p>
  <h1>Drone Coding</h1>
  <p class="sub">Program a drone in Python, from first takeoff to an obstacle course.</p>
  <p class="meta">Guide book &nbsp;·&nbsp; 8 weeks &nbsp;·&nbsp; {total_tasks} graded tasks &nbsp;·&nbsp; 10 lab missions</p>
</section>

<section class="page-section">
  <h2 class="plain">Contents</h2>
  <ol class="toc">
    <li><a href="#how"><span>Start</span>How this course works</a></li>
    <li><a href="#lab"><span>Start</span>The drone lab</a></li>
    <li><a href="#commands"><span>Start</span>Command card</a></li>
    {toc}
    <li><a href="#glossary"><span>End</span>Words in English and Bangla</a></li>
    <li><a href="#teachers"><span>End</span>For teachers and parents</a></li>
  </ol>
  <div class="box welcome"><h3>Welcome, pilot</h3><p>In eight weeks you will write the programs that fly a drone: take off,
  fly shapes, climb through hoops, stop before walls, deliver a parcel, pick up and sort boxes, search for a landing pad and finish an
  obstacle course. You don't need to buy a drone or install anything. Every flight happens in the Ignite Lab drone lab, in your
  browser, where a crash costs nothing. The Python you learn is real Python, the same language used to program real
  classroom drones.</p></div>
</section>

<section class="page-section" id="how">
  <h2 class="plain">How this course works</h2>
  <div class="three">
    <div class="box"><div class="big">1</div><h3>Live class</h3><p>Once a week, 60 minutes online with your teacher. You learn the week's idea and fly the mission together.</p></div>
    <div class="box"><div class="big">2</div><h3>Lab mission</h3><p>Fly the week's mission yourself in the drone lab. It counts when your program flies it.</p></div>
    <div class="box"><div class="big">3</div><h3>Graded tasks</h3><p>Three short Python tasks each week. The grader checks your answer when you press Submit.</p></div>
  </div>
  <h3>What you'll be able to do</h3><ul class="outcomes">{outcomes}</ul>
  <h3>Good to know</h3>
  <ul>
    <li>Weeks 1 and 2 are free. The rest of the course comes with your plan.</li>
    <li>The graded tasks can't fly the drone: they run on Ignite Lab's server. So they ask you to print a flight
    plan or work out a number. The lab missions are where you fly.</li>
    <li>There are {total_tasks} graded tasks worth {total_points} points in all. Week 8 is the boss week.</li>
    <li>Stuck? Read the error message: it tells you the line. Then ask in the live class.</li>
  </ul>
</section>

<section class="page-section" id="lab">
  <h2 class="plain">The drone lab</h2>
  {para("Open it from your dashboard: Robot Lab, then Drone at the top. It has a 3D room on the left and three tabs on the right.")}
  <table class="grid"><tr><th>Missions</th><td>Read the week's mission, open its example program and see if you have finished it.</td></tr>
  <tr><th>Code</th><td>Write your Python program. Press Run (top right) to fly it. The Output box shows your commands, anything you print, and errors with their line number.</td></tr>
  <tr><th>Fly</th><td>Fly by hand with buttons. Every button is one command, listed so you can copy them into Code. Flying by hand doesn't count for missions.</td></tr></table>
  <h3>The room and its directions</h3>
  {para("The drone starts on the H pad, facing forward. The room has three directions, and every distance is in centimetres.")}
  <div class="figure">{FIG["axes"]}</div>
  <ul>
    <li><b>Run</b> puts the drone back on the H pad, rebuilds the room and flies your program.</li>
    <li><b>Stop</b> ends the program; the drone hovers where it is. <b>Reset room</b> starts again.</li>
    <li>Hitting a wall, a hoop or the ceiling is a crash. The program stops and tells you what you hit.</li>
    <li>The readout shows x, y, height, heading, speed and battery while you fly. Drag the room to look around.</li>
  </ul>
</section>

<section class="page-section" id="commands">
  <h2 class="plain">Command card</h2>
  {para("Keep this page open while you code. Commands in the first part move the drone and wait until the move is done. Sensors in the second part only read a number.")}
  <table class="cmds"><thead><tr><th>Command</th><th>What it does</th></tr></thead><tbody>{cmd_rows}</tbody></table>
  <p class="small">All distances are in cm, turns in degrees, time in seconds. Moves must be positive: to go the other way, use back(), right() or down().</p>
</section>

{chapters}

<section class="page-section" id="glossary">
  <h2 class="plain">Words in English and Bangla</h2>
  <table class="cmds"><thead><tr><th>English</th><th>বাংলা</th><th>Meaning</th></tr></thead><tbody>{glossary}</tbody></table>
  <div class="box welcome"><h3>You finished the course</h3><p>Fly all eight missions (and the two extra challenges, if you like) and pass the graded tasks to earn the
  course certificate. Then design your own course: pick a shape, a delivery route or a search, plan it on paper, and
  show it to your class.</p></div>
</section>

<section class="page-section" id="teachers">
  <h2 class="plain">For teachers and parents</h2>
  {para("Each week has one 60-minute live online class. Schedule all eight at once in Live classes: open the week 1 live module, then Schedule a class with Repeat every week. This plan works for every week.")}
  <table class="cmds"><thead><tr><th>Minutes</th><th>Part</th><th>What happens</th></tr></thead><tbody>{plan}</tbody></table>
  <h3>One idea for each week</h3>
  <table class="cmds"><thead><tr><th>Week</th><th>Topic</th><th>In the live class</th></tr></thead><tbody>{notes}</tbody></table>
  <h3>Parents: how to help</h3>
  <ul><li>Ask your child to show you the week's mission flying. Explaining it is the best practice.</li>
  <li>Praise the fix, not only the result: most of programming is finding and fixing small mistakes.</li>
  <li>Twenty minutes, four days a week, beats one long session.</li></ul>
  <h3>Mission answers</h3>
  {para("One working answer for each lab mission. Every one was flown in the drone lab and completed its mission. Students' answers can be different and still be right.")}
  <div class="answers">{answers}</div>
  <h3>Check yourself: answers</h3><ul class="checkans">{check_ans}</ul>
</section>'''
    return body


CSS = r"""
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Noto+Sans+Bengali:wght@400;600&family=JetBrains+Mono:wght@400;600&display=block');
@page { size: A4; margin: 16mm 15mm 18mm; @bottom-right { content: counter(page); font: 9pt Poppins, sans-serif; color: #71717A; } @bottom-left { content: "Ignite Lab · Drone Coding guide book"; font: 8pt Poppins, sans-serif; color: #A1A1AA; } }
@page :first { margin: 0; @bottom-right { content: none; } @bottom-left { content: none; } }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { font-family: Poppins, "Noto Sans Bengali", sans-serif; color: #18181B; font-size: 10.5pt; line-height: 1.55; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
a { color: inherit; text-decoration: none; }
p { margin: 0 0 8px; }
code { font-family: "JetBrains Mono", Consolas, monospace; font-size: 0.92em; background: #F4F4F5; padding: 0 3px; border-radius: 3px; }
pre.code { background: #18181B; color: #F4F4F5; border-radius: 8px; padding: 10px 14px; font-size: 9.2pt; line-height: 1.5; margin: 4px 0 12px; break-inside: avoid; white-space: pre-wrap; }
pre.code code { background: none; padding: 0; color: inherit; }
h2 { font-size: 22pt; line-height: 1.15; margin: 0 0 4px; letter-spacing: -0.3px; }
h2.plain { margin-bottom: 14px; }
h3 { font-size: 12.5pt; margin: 14px 0 6px; }
h4 { margin: 0 0 2px; font-size: 10.5pt; }
ul, ol { margin: 0 0 8px; padding-left: 20px; }
li { margin-bottom: 3px; }
.small { font-size: 9pt; color: #52525B; }
.page-section, .chapter { break-before: page; }
.cover { height: 297mm; background: #18181B; color: #fff; padding: 22mm 20mm; display: flex; flex-direction: column; position: relative; overflow: hidden; }
.brand { display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 17pt; letter-spacing: 1px; }
.brand b { color: #FF6B2B; }
.cover-art { margin: 18mm auto 6mm; width: 120mm; }
.cover-art svg { width: 100%; }
.cover .kicker { color: #FF6B2B; font-weight: 600; margin-top: auto; font-size: 11pt; }
.cover h1 { font-size: 46pt; margin: 2mm 0 3mm; line-height: 1; letter-spacing: -1px; }
.cover .sub { font-size: 14pt; color: #D4D4D8; max-width: 140mm; }
.cover .meta { color: #A1A1AA; font-size: 10pt; margin-top: 6mm; }
.toc { list-style: none; padding: 0; columns: 1; }
.toc li { border-bottom: 1px solid #E4E4E7; padding: 7px 0; margin: 0; }
.toc a { display: flex; gap: 14px; font-weight: 500; }
.toc span { width: 60px; color: #FF6B2B; font-weight: 600; font-size: 9pt; padding-top: 2px; }
.box { border: 1px solid #E4E4E7; border-radius: 10px; padding: 10px 14px; margin: 10px 0; break-inside: avoid; }
.box h3 { margin-top: 0; }
.box p:last-child, .box ul:last-child, .box ol:last-child { margin-bottom: 0; }
.welcome { background: #FFF4EC; border-color: #FFD9C2; }
.three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.three .box { margin: 0; }
.big { font-size: 26pt; font-weight: 800; color: #FF6B2B; line-height: 1; }
.outcomes li::marker { color: #0284C7; }
table { width: 100%; border-collapse: collapse; margin: 6px 0 12px; font-size: 9.6pt; break-inside: auto; }
th, td { text-align: left; vertical-align: top; padding: 6px 9px; border-bottom: 1px solid #E4E4E7; }
thead th { background: #18181B; color: #fff; font-weight: 500; }
table.grid th { width: 22%; color: #0284C7; }
table.cmds td:first-child { white-space: nowrap; }
tr { break-inside: avoid; }
td.bn { font-family: "Noto Sans Bengali", sans-serif; }
.figure { margin: 8px 0 12px; text-align: center; break-inside: avoid; }
.figure svg { width: 70%; max-height: 62mm; }
.ch-head { background: #0284C7; color: #fff; border-radius: 12px; padding: 14px 18px; margin-bottom: 12px; }
.ch-num { font-weight: 600; font-size: 10pt; opacity: 0.85; }
.ch-head h2 { color: #fff; }
.tagline { margin: 2px 0 0; font-size: 11pt; opacity: 0.95; }
.boss { background: #FF6B2B; font-size: 9pt; padding: 2px 8px; border-radius: 99px; vertical-align: 5px; margin-left: 6px; }
.learn { background: #F0F9FF; border-left: 4px solid #0284C7; padding: 8px 14px; border-radius: 6px; margin-bottom: 10px; break-inside: avoid; }
.learn ul { margin: 4px 0 0; }
.mission { background: #FFF4EC; border-left: 4px solid #FF6B2B; border-radius: 6px; padding: 10px 14px; margin: 12px 0; break-inside: avoid; }
.mission h3 { margin: 0 0 6px; }
.mission.extra { background: #F0F9FF; border-left-color: #0284C7; }
.mission.extra .m-tag { color: #0369A1; }
.m-tag { color: #C2410C; font-weight: 600; font-size: 9pt; }
.tasks { }
.task { display: flex; gap: 10px; border: 1px solid #E4E4E7; border-radius: 8px; padding: 8px 12px; margin-bottom: 6px; break-inside: avoid; }
.task p { margin: 0; font-size: 9.6pt; }
.tn { width: 24px; height: 24px; border-radius: 50%; background: #18181B; color: #fff; font-weight: 700; font-size: 10pt; display: grid; place-items: center; flex-shrink: 0; }
.task h4 span { color: #0284C7; font-weight: 500; font-size: 9pt; margin-left: 6px; }
.two { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; break-inside: avoid; }
.two .box { margin: 6px 0; }
.try { background: #F0FDF4; border-color: #BBF7D0; }
.check { background: #F0F9FF; border-color: #BAE6FD; }
.oops { background: #FEF2F2; border-color: #FECACA; }
.answers { columns: 2; column-gap: 12px; }
.ans { break-inside: avoid; }
.checkans li { margin-bottom: 6px; }
.checkans i { color: #0F766E; font-style: normal; font-weight: 500; }
"""


def main():
    doc = (f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Drone Coding: guide book</title>'
           f'<style>{CSS}</style></head><body>{build()}</body></html>')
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
