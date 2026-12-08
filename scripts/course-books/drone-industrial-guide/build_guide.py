"""Make the Industrial Drone Programming guide book (A4 PDF) for course 6.

    python scripts/course-books/drone-industrial-guide/build_guide.py          # HTML and PDF
    python scripts/course-books/drone-industrial-guide/build_guide.py --html   # HTML only

Writes guide.html next to this file, then prints it with Chrome to
public/course-books/IgniteLab_6_Industrial_Drone_Programming_Guide.pdf (and a copy in ../Courses for review).
The weekly tasks come from ../drone_industrial.py, the chapters from chapters.py, the pictures from figures.py and
the mission answers from missions.py, so the book always matches the course.
"""
import html
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(HERE))
sys.path.insert(0, HERE)
from drone_industrial import DRONE_IND, FAKE, IN_AIR  # noqa: E402
from chapters import CH  # noqa: E402
from figures import FIG, svg, drone_top, TEAL  # noqa: E402
from missions import SOLUTIONS, TITLES  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
NAME = DRONE_IND["page"]["guide"]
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


def short(src):
    """A task's code without the fake drone and helper the starter already gives."""
    return src.replace(FAKE, "# (the fake drone from the starter code)\n").replace(
        IN_AIR, "\n# (get_flying() from the starter code)\n")


# ------------------------------------------------------------------------- back matter data
TELLO_CMDS = [
    ("command", "Enter SDK mode. Always first.", "ok"),
    ("takeoff / land", "Take off to about 1 m / land.", "ok"),
    ("emergency", "Stop the motors at once. The drone falls: last resort only.", "ok"),
    ("up / down x", "Climb or sink x cm (20 to 500).", "ok / error"),
    ("forward / back / left / right x", "Move x cm (20 to 500).", "ok / error"),
    ("cw / ccw x", "Turn clockwise / anticlockwise x degrees (1 to 360).", "ok / error"),
    ("go x y z speed", "Fly straight to (x fwd, y left, z up) cm at speed cm/s. x, y, z from -500 to 500.", "ok / error"),
    ("go x y z speed mid", "The same, measured from mission pad mid (m1 to m8).", "ok / error"),
    ("speed x", "Set speed, 10 to 100 cm/s.", "ok / error"),
    ("mon / moff", "Mission pad detection on / off.", "ok"),
    ("battery?", "Battery left, in %.", "a number"),
    ("speed? / time? / height?", "Speed, flight time, height.", "a number"),
]

IND_CMDS = [
    ("drone = System()", "Your drone. Then `await drone.connect()`."),
    ("drone.telemetry.health()", "Stream: `is_global_position_ok`, `is_home_position_ok`."),
    ("drone.action.arm() / disarm()", "Start / stop the motors (on the ground)."),
    ("drone.action.set_takeoff_altitude(m)", "Height for takeoff, in metres."),
    ("drone.action.takeoff() / land()", "Take off and hold / land and disarm."),
    ("drone.action.hold()", "Stop and hover here."),
    ("drone.action.return_to_launch()", "Climb, fly home, land."),
    ("drone.offboard.set_velocity_ned(VelocityNedYaw(n, e, d, yaw))", "Speeds in m/s (down positive), yaw in degrees."),
    ("drone.offboard.set_position_ned(PositionNedYaw(n, e, d, yaw))", "Go to a point, metres from home."),
    ("drone.offboard.start() / stop()", "Enter / leave offboard mode. Send a setpoint first."),
    ("drone.telemetry.position_velocity_ned()", "Stream: `.position.north_m`, `.east_m`, `.down_m`, and `.velocity`."),
    ("drone.telemetry.battery()", "Stream: `.remaining_percent` (0 to 100 in the lab)."),
    ("drone.telemetry.in_air() / flight_mode()", "Streams: True/False, and the current mode."),
    ("drone.gripper.release(1)", "Drop a parcel (missions 7 and 8)."),
]

COMPARE = [
    ("Language", "Python", "Plain text", "Python (also C++, Swift, ...)", "Binary messages", "Python or C++"),
    ("How it talks", "Function calls in the lab", "UDP text to port 8889", "MAVLink, through the library", "Serial or UDP packets", "DDS topics through the uXRCE-DDS bridge"),
    ("Style", "Blocking: waits for each move", "Blocking: send and wait for the reply", "Async: await, streams", "You build every message", "Nodes, topics, callbacks"),
    ("Frame", "Lab: x fwd, y left, z up (cm)", "x fwd, y left, z up (cm)", "NED (m)", "NED (m)", "ENU in ROS, NED in PX4"),
    ("Take off", "`takeoff()`", "`takeoff`", "`await drone.action.takeoff()`", "COMMAND_LONG, MAV_CMD_NAV_TAKEOFF", "a vehicle command message on `/fmu/in/vehicle_command`"),
    ("Who uses it", "Beginners (our Drone Coding course)", "Schools, Tello drones", "PX4 developers, apps, research", "Autopilot and tool makers", "Research labs, companies, complex robots"),
]

GLOSSARY = [
    ("autopilot", "অটোপাইলট", "software that flies the drone: modes, safety rules"),
    ("flight controller", "ফ্লাইট কন্ট্রোলার", "the board and fast loops that keep the drone level"),
    ("SDK", "এসডিকে (সফটওয়্যার ডেভেলপমেন্ট কিট)", "a library for programming a device"),
    ("command", "কমান্ড (নির্দেশ)", "one instruction to the drone"),
    ("reply", "উত্তর", "what the drone answers: ok, error or a number"),
    ("frame", "স্থানাঙ্ক কাঠামো (ফ্রেম)", "a starting point and three directions"),
    ("north / east / down", "উত্তর / পূর্ব / নিচ", "the three axes of NED"),
    ("yaw", "ইয় (নাকের দিক)", "the angle from north to the drone's nose"),
    ("heading", "দিক (হেডিং)", "compass direction, 0 to 359 degrees"),
    ("velocity", "বেগ", "speed with a direction"),
    ("waypoint", "ওয়েপয়েন্ট (পথের বিন্দু)", "a point the drone must fly to"),
    ("arm / disarm", "আর্ম / ডিসআর্ম", "allow / stop the motors"),
    ("setpoint", "সেটপয়েন্ট (লক্ষ্য মান)", "the speed or position you ask for"),
    ("offboard mode", "অফবোর্ড মোড", "the autopilot follows setpoints from your program"),
    ("telemetry", "টেলিমেট্রি", "data the drone sends: position, battery, mode"),
    ("stream", "স্ট্রিম (ধারাবাহিক তথ্য)", "values that keep coming, read with async for"),
    ("asynchronous (async)", "অ্যাসিঙ্ক্রোনাস", "several jobs share one program by taking turns"),
    ("task", "টাস্ক (কাজ)", "a job running in the background"),
    ("controller", "নিয়ন্ত্রক (কন্ট্রোলার)", "turns an error into a command"),
    ("error", "ত্রুটি (পার্থক্য)", "target minus measured value"),
    ("gain", "গেইন", "how strongly a controller reacts"),
    ("geofence", "জিওফেন্স (ভার্চুয়াল সীমানা)", "a boundary the drone may not leave"),
    ("failsafe", "ফেইলসেফ (নিরাপত্তা ব্যবস্থা)", "what the drone does by itself when something is wrong"),
    ("return to launch (RTL)", "উড্ডয়নের স্থানে ফেরা", "climb, fly home, land"),
    ("watchdog", "ওয়াচডগ (পাহারাদার)", "a task that watches for trouble and can stop the mission"),
    ("node", "নোড", "a ROS 2 program with one job"),
    ("topic", "টপিক", "a named stream of messages in ROS 2"),
    ("message", "বার্তা", "one packet of data on a topic"),
    ("transform", "রূপান্তর (ট্রান্সফর্ম)", "a shift and a turn between two frames"),
    ("protocol", "প্রোটোকল", "the agreed rules for messages"),
]

CLASS_PLAN = [
    ("0-10", "Warm-up", "Show one or two good programs from last week. One question on the board."),
    ("10-30", "New idea", "Teach the chapter's main idea with a live demo in the drone lab, and work the worked example together."),
    ("30-50", "Fly the mission", "Students fly the week's mission. Early finishers try a Try this or help a classmate."),
    ("50-65", "First task", "Start the first graded task together; students carry on with the next ones."),
    ("65-75", "Wrap up", "Three Check yourself questions. Homework: finish the graded tasks."),
]

TEACHER_NOTES = [
    "Draw the four layers on the board. Ask: which layer would notice a gust of wind first? (The flight controller.)",
    "Play \"robot pilot\": a student is the drone, the class sends go commands. Send one out of range and reply error.",
    "Take the class outside or to a window with a phone compass. Point north, east and down. Then set up the NED panel.",
    "Act out async: one student \"cooks\" two jobs with a timer. Then show `time.sleep` freezing the battery watcher.",
    "Run the square once with setpoints that stop halfway, so the class sees the offboard-loss failsafe.",
    "Run the P controller with kp 0.5, 1.5 and 4 on the projector. Let students predict before each run.",
    "Ask groups to write a failsafe table for a delivery drone in their own area: what can go wrong, and what to do.",
    "Groups present their delivery program and its watchdog. Then open the ROS view and trace one message.",
]


# ------------------------------------------------------------------------- page building
def section_html(sec):
    head, paras, src, fig = sec
    s = f"<h3>{e(head)}</h3>" + "".join(para(p) for p in paras)
    if src:
        s += code(src)
    if fig:
        s += f'<div class="figure">{FIG[fig]}</div>'
    return s


def chapter(n, ch, week):
    learn = "".join(f"<li>{ic(t)}</li>" for t in week["topics"])
    intro = "".join(para(p) for p in ch["intro"])
    secs = "".join(section_html(s) for s in ch["sections"])
    wt, steps, wcode = ch["worked"]
    worked = (f'<div class="box worked"><h3>{e(wt)}</h3><ol>' + "".join(f"<li>{ic(s)}</li>" for s in steps) + "</ol>"
              + (code(wcode) if wcode else "") + "</div>")
    industry = '<div class="box industry"><h3>In industry</h3>' + "".join(para(p) for p in ch["industry"]) + "</div>"
    walk = "".join(f"<li>{ic(s)}</li>" for s in ch["walk"])
    tryit = "".join(f"<li>{ic(s)}</li>" for s in ch["tryit"])
    check = "".join(f"<li>{ic(q)}</li>" for q, _ in ch["check"])
    mistakes = "".join(f"<li>{ic(s)}</li>" for s in ch["mistakes"])
    tasks = ""
    for i, (t, hint) in enumerate(zip(week["tasks"], ch["hints"]), start=1):
        tasks += (f'<div class="task"><div class="tn">{i}</div><div><h4>{e(t["title"])} <span>{t["points"]} points</span></h4>'
                  f'<p>{ic(t["prompt"])}</p><p class="hint"><b>Hint:</b> {ic(hint)}</p>'
                  f'<p class="exp"><b>Your output must contain:</b></p>{code(t["expected"])}</div></div>')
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
  {secs}
  {worked}
  {industry}
  <div class="mission"><div class="m-tag">Fly it in the virtual lab</div><h3>Mission {n}: {e(TITLES[ch["mission"]])}</h3><ol>{walk}</ol></div>
  <div class="two">
    <div class="box try"><h3>Try this</h3><ul>{tryit}</ul></div>
    <div class="box check"><h3>Check yourself</h3><ol>{check}</ol></div>
    <div class="box oops"><h3>Common mistakes</h3><ul>{mistakes}</ul></div>
  </div>
  <div class="tasks"><h3>This week's graded tasks</h3><p class="small">Write them on the course's task page and press
  Submit. The grader runs your program on Ignite Lab's server and checks what it prints, so match the text exactly.
  The starter code gives you the data (and, in week 5, the fake drone).</p>{tasks}</div>
</section>'''


def build():
    weeks = DRONE_IND["weeks"]
    toc = "".join(f'<li><a href="#ch{i}"><span>Week {i}</span>{e(w["title"])}</a></li>' for i, w in enumerate(weeks, start=1))
    tello = "".join(f"<tr><td><code>{e(c)}</code></td><td>{e(d)}</td><td>{e(r)}</td></tr>" for c, d, r in TELLO_CMDS)
    ind = "".join(f"<tr><td><code>{e(c)}</code></td><td>{ic(d)}</td></tr>" for c, d in IND_CMDS)
    compare = "".join(f"<tr><th>{e(r[0])}</th>" + "".join(f"<td>{ic(c)}</td>" for c in r[1:]) + "</tr>" for r in COMPARE)
    glossary = "".join(f'<tr><td>{e(a)}</td><td class="bn">{e(b)}</td><td>{e(c)}</td></tr>' for a, b, c in GLOSSARY)
    plan = "".join(f"<tr><td>{a}</td><td><b>{b}</b></td><td>{c}</td></tr>" for a, b, c in CLASS_PLAN)
    notes = "".join(f'<tr><td>Week {i}</td><td>{e(w["title"])}</td><td>{ic(nn)}</td></tr>'
                    for i, (w, nn) in enumerate(zip(weeks, TEACHER_NOTES), start=1))
    answers = "".join(f'<div class="ans"><h4>Mission {i}: {e(TITLES[ch["mission"]])}</h4>{code(SOLUTIONS[ch["mission"]])}</div>'
                      for i, ch in enumerate(CH, start=1))
    keys = ""
    for i, w in enumerate(weeks, start=1):
        keys += f'<h4 class="keyw">Week {i}: {e(w["title"])}</h4>'
        for t in w["tasks"]:
            keys += f'<div class="ans"><p class="small"><b>{e(t["title"])}</b> ({t["points"]} points)</p>{code(short(t["solution"]))}</div>'
    check_ans = "".join(f'<li><b>Week {i}.</b> ' + " ".join(f"{ic(q)} <i>{ic(a)}</i>" for q, a in ch["check"]) + "</li>"
                        for i, ch in enumerate(CH, start=1))
    chapters = "".join(chapter(i, ch, w) for i, (ch, w) in enumerate(zip(CH, weeks), start=1))
    outcomes = "".join(f"<li>{e(o)}</li>" for o in DRONE_IND["page"]["outcomes"])
    total_tasks = sum(len(w["tasks"]) for w in weeks)
    total_points = sum(t["points"] for w in weeks for t in w["tasks"])
    cover_art = svg(400, 330, '<circle cx="200" cy="165" r="150" fill="#0F766E" fill-opacity=".25"/>'
                    '<circle cx="200" cy="165" r="105" fill="none" stroke="#2DD4BF" stroke-opacity=".6" stroke-width="2" stroke-dasharray="6 8"/>'
                    '<g stroke="#2DD4BF" stroke-width="2" opacity=".7"><line x1="60" y1="165" x2="340" y2="165"/><line x1="200" y1="25" x2="200" y2="305"/></g>'
                    '<text x="200" y="20" text-anchor="middle" font-size="16" fill="#2DD4BF" font-weight="700">N</text>'
                    '<text x="352" y="170" text-anchor="start" font-size="16" fill="#2DD4BF" font-weight="700">E</text>'
                    + drone_top(200, 200, 165, -60), "art")

    return f'''
<section class="cover">
  <div class="brand"><svg viewBox="3 0 58 62" width="34" height="36"><rect x="9.5" y="24.5" width="45" height="33" rx="11" fill="none" stroke="#fff" stroke-width="5"/><line x1="32" y1="24" x2="32" y2="17.5" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle fill="#fff" cx="24" cy="41" r="4.5"/><circle fill="#fff" cx="40" cy="41" r="4.5"/><path d="M32 1C32.9 7.3 34.7 9.1 41 10C34.7 10.9 32.9 12.7 32 19C31.1 12.7 29.3 10.9 23 10C29.3 9.1 31.1 7.3 32 1Z" fill="#FF6B2B"/></svg><span>IGNITE <b>LAB</b></span></div>
  <div class="cover-art">{cover_art}</div>
  <p class="kicker">Course 6 &nbsp;·&nbsp; Industrial &nbsp;·&nbsp; Class 9 to 12 and university</p>
  <h1>Industrial Drone Programming</h1>
  <p class="sub">{e(DRONE_IND["page"]["tagline"])}</p>
  <p class="meta">Guide book &nbsp;·&nbsp; 8 weeks &nbsp;·&nbsp; {total_tasks} graded tasks &nbsp;·&nbsp; 8 virtual lab missions</p>
</section>

<section class="page-section">
  <h2 class="plain">Contents</h2>
  <ol class="toc">
    <li><a href="#how"><span>Start</span>How this course works</a></li>
    <li><a href="#lab"><span>Start</span>The virtual drone lab</a></li>
    {toc}
    <li><a href="#cards"><span>End</span>Command cards</a></li>
    <li><a href="#compare"><span>End</span>Five ways to program a drone</a></li>
    <li><a href="#glossary"><span>End</span>Words in English and Bangla</a></li>
    <li><a href="#safety"><span>End</span>Real drones: safety and the law</a></li>
    <li><a href="#teachers"><span>End</span>For teachers</a></li>
  </ol>
  <div class="box welcome"><h3>Welcome, engineer</h3><p>Real drones that deliver medicine, map farms and inspect bridges
  are not flown with <code>forward(100)</code>. They run an autopilot such as PX4 or ArduPilot, and engineers program the
  mission on top of it: async code that sends setpoints, reads telemetry, keeps the drone inside a geofence and brings
  it home when the battery runs low. In eight weeks you will write that kind of code.</p>
  <p>You don't need to buy a drone or install anything. <b>Every flight in this course happens in the virtual drone lab,
  in your browser</b>, where a crash costs nothing. Flying a real Tello is an optional step for later, and the code
  you write here is ready for it.</p></div>
</section>

<section class="page-section" id="how">
  <h2 class="plain">How this course works</h2>
  <div class="three">
    <div class="box"><div class="big">1</div><h3>Live class</h3><p>Once a week, 75 minutes online with your teacher. You learn the week's idea, work an example and fly the mission together.</p></div>
    <div class="box"><div class="big">2</div><h3>Lab mission</h3><p>Fly the week's mission yourself in the virtual drone lab. It counts when your program flies it.</p></div>
    <div class="box"><div class="big">3</div><h3>Graded tasks</h3><p>Three Python tasks each week. The grader checks what your program prints when you press Submit.</p></div>
  </div>
  <h3>Who it is for</h3>
  {para(DRONE_IND["page"]["audience"])}
  <h3>What you'll be able to do</h3><ul class="outcomes">{outcomes}</ul>
  <h3>How to use this book</h3>
  <ul>
    <li>Each week is one chapter. Read it before the live class, or right after it. It has explained ideas, a worked
    example with real numbers, a picture or two, and a box on how industry does the same thing.</li>
    <li>The mission box tells you, step by step, what to fly in the lab. The graded-task cards give a hint for each task,
    not the answer. Answers are in the teacher section at the back.</li>
    <li>Do the Check yourself questions without looking. Answers are at the back too.</li>
  </ul>
  <h3>Good to know</h3>
  <ul>
    <li>The graded tasks can't fly the drone: they run on Ignite Lab's server. So they print a plan, work out numbers, or
    run your async code against a small fake drone that prints what it does. The lab missions are where you fly.</li>
    <li>There are {total_tasks} graded tasks worth {total_points} points in all. Week 8 is the boss week.</li>
    <li>You need Python basics: variables, if, loops, lists and functions. School trigonometry (sin, cos) helps in weeks 3 and 8; the book explains what you need.</li>
    <li>Stuck? Read the error message: it tells you the line. Then ask in the live class.</li>
  </ul>
</section>

<section class="page-section" id="lab">
  <h2 class="plain">The virtual drone lab</h2>
  {para("Open it from your dashboard: Robot Lab, then Drone at the top. It has a 3D room on the left and the tabs Missions, Code and Fly on the right. A mode switch at the top chooses how you program the drone.")}
  <div class="figure">{FIG["modes"]}</div>
  <table class="grid">
  <tr><th>Kids mode</th><td>The commands of the Drone Coding course: <code>takeoff()</code>, <code>forward(100)</code>. Each one waits until the move is done. Good for warming up.</td></tr>
  <tr><th>Tello mode</th><td>Weeks 1 and 2. <code>send("forward 100")</code> sends a real Tello SDK text command and returns the drone's reply: <code>ok</code>, <code>error</code>, <code>timeout</code> or a number. Same commands, limits and replies as a real Tello.</td></tr>
  <tr><th>Industrial mode</th><td>Weeks 3 to 8. Async Python in the style of MAVSDK-Python, the library used with PX4 drones: <code>System</code>, <code>action</code>, <code>offboard</code>, <code>telemetry</code>. It copies only a small part of the real library (see the command card), with the same names and argument order, so your code reads like the real thing.</td></tr>
  </table>
  <h3>Panels you will use</h3>
  <ul>
    <li><b>Readout:</b> position, height, speed, heading, battery and flight mode while you fly.</li>
    <li><b>NED panel</b> (Industrial mode): the drone's north, east and down next to the lab's x, y and z.</li>
    <li><b>Fence and wind</b> (missions 6 to 8): the geofence drawn in green, and the wind arrow.</li>
    <li><b>ROS view</b> (week 8): the same drone shown as ROS 2 nodes, topics and a TF tree.</li>
  </ul>
  <h3>Run, Stop and crashes</h3>
  <ul>
    <li><b>Run</b> puts the drone back on the H pad, rebuilds the room and runs your program.</li>
    <li><b>Stop</b> ends your program. In Industrial mode the lab's autopilot then does what a real one does when setpoints stop: it holds, then lands.</li>
    <li>Hitting a wall or the ceiling is a crash. The lab tells you what you hit and stops the program.</li>
    <li>The lab's battery drains faster than a real one, so the safety missions don't take all day.</li>
  </ul>
</section>

{chapters}

<section class="page-section" id="cards">
  <h2 class="plain">Command cards</h2>
  <h3>Tello SDK (Tello mode)</h3>
  <table class="cmds"><thead><tr><th>Command</th><th>What it does</th><th>Reply</th></tr></thead><tbody>{tello}</tbody></table>
  <p class="small">In the lab, send each command with <code>send(text)</code>. On a real Tello, the same text goes by UDP to 192.168.10.1, port 8889. A Tello with no command for 15 seconds lands by itself.</p>
  <h3>Industrial mode (MAVSDK style)</h3>
  <table class="cmds wrap"><thead><tr><th>Call (each one is awaited)</th><th>What it does</th></tr></thead><tbody>{ind}</tbody></table>
  <p class="small">Imports: <code>import asyncio</code>, <code>from mavsdk import System</code>,
  <code>from mavsdk.offboard import VelocityNedYaw, PositionNedYaw</code>. Start with <code>asyncio.run(run())</code>.
  The real MAVSDK-Python has many more plugins (mission, camera, geofence, param and others) and more options for each call.</p>
</section>

<section class="page-section" id="compare">
  <h2 class="plain">Five ways to program a drone</h2>
  {para("The same ideas (take off, move, read data, stay safe) appear at every level. What changes is how much the layer below does for you.")}
  <table class="compare"><thead><tr><th></th><th>Kids API</th><th>Tello SDK</th><th>MAVSDK</th><th>Raw MAVLink</th><th>ROS 2 + PX4</th></tr></thead><tbody>{compare}</tbody></table>
  <h3>Which one to learn next?</h3>
  <ul>
    <li><b>You want to fly a cheap real drone:</b> the Tello SDK, from a laptop with Python's <code>socket</code> module or the <code>djitellopy</code> library.</li>
    <li><b>You want to work on real autopilots:</b> install PX4 SITL with Gazebo on Ubuntu, and run your MAVSDK code from this course against it.</li>
    <li><b>You want to build bigger robots:</b> learn ROS 2 (start with its tutorials on nodes and topics), then the PX4 ROS 2 guide.</li>
  </ul>
</section>

<section class="page-section" id="glossary">
  <h2 class="plain">Words in English and Bangla</h2>
  <table class="cmds gloss"><thead><tr><th>English</th><th>বাংলা</th><th>Meaning</th></tr></thead><tbody>{glossary}</tbody></table>
</section>

<section class="page-section" id="safety">
  <h2 class="plain">Real drones: safety and the law</h2>
  {para("This course is fully virtual. If you fly a real drone one day, these rules matter more than any code.")}
  <div class="box oops"><h3>The law in Bangladesh</h3><ul>
  <li>Flying a drone in Bangladesh needs permission from the Civil Aviation Authority of Bangladesh (CAAB), and often from other authorities too. Bringing a drone into the country also needs permission.</li>
  <li>Never fly near airports, military areas, government buildings or crowds.</li>
  <li>Rules change. Before any real flight, an adult must check CAAB's current rules and get the permissions needed.</li></ul></div>
  <div class="box"><h3>Safe-flying habits</h3><ul>
  <li>Fly indoors only in a large, empty room, with prop guards, and with everyone behind the pilot.</li>
  <li>Check the battery, the props and the space before every flight. Keep the drone in sight.</li>
  <li>Test new code in the virtual lab first. Then fly it slowly and low, with a hand ready on land or emergency stop.</li>
  <li>Never fly over people. Never fly in rain or strong wind.</li>
  <li>Program the failsafes first (week 7), and test them.</li></ul></div>
  <div class="box welcome"><h3>You finished the course</h3><p>Fly all eight missions and pass the graded tasks to earn the
  course certificate. Then plan your own project: a survey pattern over a field, a search for a lost object, or a
  two-drone delivery. Write the failsafe table first, then the code.</p></div>
</section>

<section class="page-section" id="teachers">
  <h2 class="plain">For teachers</h2>
  {para("Each week has one 75-minute live online class. Schedule all eight at once in Live classes: open the week 1 live module, then Schedule a class with Repeat every week. This plan works for every week.")}
  <table class="cmds"><thead><tr><th>Minutes</th><th>Part</th><th>What happens</th></tr></thead><tbody>{plan}</tbody></table>
  <h3>One idea for each week</h3>
  <table class="cmds wrap"><thead><tr><th>Week</th><th>Topic</th><th>In the live class</th></tr></thead><tbody>{notes}</tbody></table>
  <h3>Mission answers</h3>
  {para("One working answer for each lab mission. Students' answers can be different and still be right: the lab checks what the drone does, not the code.")}
  <div class="answers">{answers}</div>
  <h3>Graded task answer keys</h3>
  {para("One answer for each task. Each was run and prints the expected output. In week 5 the fake drone and get_flying() from the starter code are left out to save space.")}
  <div class="answers">{keys}</div>
  <h3>Check yourself: answers</h3><ul class="checkans">{check_ans}</ul>
</section>'''


CSS = r"""
@import url('https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&family=Noto+Sans+Bengali:wght@400;600&family=JetBrains+Mono:wght@400;600&display=block');
@page { size: A4; margin: 16mm 15mm 18mm; @bottom-right { content: counter(page); font: 9pt Poppins, sans-serif; color: #71717A; } @bottom-left { content: "Ignite Lab · Industrial Drone Programming guide book"; font: 8pt Poppins, sans-serif; color: #A1A1AA; } }
@page :first { margin: 0; @bottom-right { content: none; } @bottom-left { content: none; } }
* { box-sizing: border-box; }
html, body { margin: 0; }
body { font-family: Poppins, "Noto Sans Bengali", sans-serif; color: #18181B; font-size: 10.5pt; line-height: 1.55; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
a { color: inherit; text-decoration: none; }
p { margin: 0 0 8px; }
code { font-family: "JetBrains Mono", Consolas, monospace; font-size: 0.9em; background: #F4F4F5; padding: 0 3px; border-radius: 3px; }
pre.code { background: #18181B; color: #F4F4F5; border-radius: 8px; padding: 9px 13px; font-size: 8.8pt; line-height: 1.45; margin: 4px 0 12px; break-inside: avoid; white-space: pre-wrap; overflow-wrap: anywhere; }
pre.code code { background: none; padding: 0; color: inherit; }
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
.cover-art { margin: 16mm auto 6mm; width: 115mm; }
.cover-art svg { width: 100%; }
.cover .kicker { color: #2DD4BF; font-weight: 600; margin-top: auto; font-size: 11pt; }
.cover h1 { font-size: 40pt; margin: 2mm 0 3mm; line-height: 1.05; letter-spacing: -1px; }
.cover .sub { font-size: 13pt; color: #D4D4D8; max-width: 150mm; }
.cover .meta { color: #A1A1AA; font-size: 10pt; margin-top: 6mm; }
.toc { list-style: none; padding: 0; }
.toc li { border-bottom: 1px solid #E4E4E7; padding: 7px 0; margin: 0; }
.toc a { display: flex; gap: 14px; font-weight: 500; }
.toc span { width: 60px; color: #0F766E; font-weight: 600; font-size: 9pt; padding-top: 2px; }
.box { border: 1px solid #E4E4E7; border-radius: 10px; padding: 10px 14px; margin: 10px 0; break-inside: avoid; }
.box h3 { margin-top: 0; }
.box p:last-child, .box ul:last-child, .box ol:last-child { margin-bottom: 0; }
.welcome { background: #F0FDFA; border-color: #99F6E4; }
.worked { background: #FFFBEB; border-color: #FDE68A; }
.industry { background: #F5F3FF; border-color: #DDD6FE; }
.industry h3 { color: #5B21B6; }
.three { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.three .box { margin: 0; }
.big { font-size: 26pt; font-weight: 800; color: #0F766E; line-height: 1; }
.outcomes li::marker { color: #0F766E; }
table { width: 100%; border-collapse: collapse; margin: 6px 0 12px; font-size: 9.4pt; break-inside: auto; }
th, td { text-align: left; vertical-align: top; padding: 6px 8px; border-bottom: 1px solid #E4E4E7; }
thead th { background: #18181B; color: #fff; font-weight: 500; }
table.grid th { width: 22%; color: #0F766E; }
table.cmds td:first-child { white-space: nowrap; }
table.cmds.wrap td:first-child { white-space: normal; width: 42%; }
table.compare { font-size: 8.6pt; }
table.compare tbody th { color: #0F766E; width: 12%; }
tr { break-inside: avoid; }
td.bn { font-family: "Noto Sans Bengali", sans-serif; }
.figure { margin: 8px 0 12px; text-align: center; break-inside: avoid; }
.figure svg { width: 82%; max-height: 70mm; }
.ch-head { background: #0F766E; color: #fff; border-radius: 12px; padding: 14px 18px; margin-bottom: 12px; }
.ch-num { font-weight: 600; font-size: 10pt; opacity: 0.85; }
.ch-head h2 { color: #fff; }
.tagline { margin: 2px 0 0; font-size: 11pt; opacity: 0.95; }
.boss { background: #FF6B2B; font-size: 9pt; padding: 2px 8px; border-radius: 99px; vertical-align: 5px; margin-left: 6px; }
.learn { background: #F0FDFA; border-left: 4px solid #0F766E; padding: 8px 14px; border-radius: 6px; margin-bottom: 10px; break-inside: avoid; }
.learn ul { margin: 4px 0 0; }
.mission { background: #FFF4EC; border-left: 4px solid #FF6B2B; border-radius: 6px; padding: 10px 14px; margin: 12px 0; break-inside: avoid; }
.mission h3 { margin: 0 0 6px; }
.m-tag { color: #C2410C; font-weight: 600; font-size: 9pt; }
.task { display: flex; gap: 10px; border: 1px solid #E4E4E7; border-radius: 8px; padding: 8px 12px; margin-bottom: 8px; break-inside: avoid; }
.task > div:last-child { min-width: 0; flex: 1; }
.task p { margin: 0 0 4px; font-size: 9.6pt; }
.task p.hint { color: #0F766E; }
.task p.exp { font-size: 8.8pt; color: #52525B; }
.task pre.code { margin-bottom: 2px; }
.tn { width: 24px; height: 24px; border-radius: 50%; background: #18181B; color: #fff; font-weight: 700; font-size: 10pt; display: grid; place-items: center; flex-shrink: 0; }
.task h4 span { color: #0F766E; font-weight: 500; font-size: 9pt; margin-left: 6px; }
.two { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; break-inside: avoid; }
.two .box { margin: 6px 0; font-size: 9.6pt; }
.try { background: #F0FDF4; border-color: #BBF7D0; }
.check { background: #F0F9FF; border-color: #BAE6FD; }
.oops { background: #FEF2F2; border-color: #FECACA; }
.answers { columns: 2; column-gap: 12px; }
.answers pre.code { font-size: 7.6pt; }
.ans { break-inside: avoid; }
table.gloss td { padding: 4px 8px; }
h4.keyw { column-span: all; margin-top: 8px; color: #0F766E; }
.checkans li { margin-bottom: 6px; }
.checkans i { color: #0F766E; font-style: normal; font-weight: 500; }
"""


def main():
    doc = (f'<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Industrial Drone Programming: guide book</title>'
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
