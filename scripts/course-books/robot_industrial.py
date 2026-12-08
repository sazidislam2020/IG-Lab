# Course 5: Industrial Robot Programming, as course data for build.py.
#
# 8 weeks, for class 9 to 12 and university students. Each week:
#   - a live online class (75 minutes), where the class runs that week's mission together in the virtual arm lab
#     (Robot Lab -> Arm, Industrial mode);
#   - classwork: three or four graded Python tasks on the same idea. The server grades printed output only, so the
#     tasks work out kinematics, move times, frames, I/O logs, safety checks and cycle times, or print robot code.
# Week 8 is the boss week: a full pick-and-place cell, and how ROS 2 sees the same robot.
#
# No robot to buy: everything runs in the browser. The guide book (scripts/course-books/robot-guide/build_guide.py)
# follows the same weeks, and robot-guide/missions.py holds the lab missions and their model answers.
from books import T

MISSION = {
    1: "Mission 1, Jog and teach", 2: "Mission 2, Joint positions", 3: "Mission 3, Edge of reach",
    4: "Mission 4, MoveJ or MoveL", 5: "Mission 5, The fixture moved", 6: "Mission 6, Pick with I/O",
    7: "Mission 7, Stay in the safe zone", 8: "Mission 8, The full cell",
}


def lab(n):
    return (f"In class we run {MISSION[n]} together in the virtual arm lab (Industrial mode). After class, run it "
            f"yourself: Robot Lab, then Arm, then Industrial.")


ROBOT_IND = dict(
    key="robot_industrial",
    page=dict(
        tagline="Program a factory robot arm the way industry does: jog, teach, move, frames, I/O and safety.",
        level="Industrial",
        audience=("Class 9 to 12 and university students. You need basic Python (variables, if, loops, functions) "
                  "and school trigonometry. No robot to buy: you program a virtual industrial arm in the browser."),
        accent="#EA580C",
        guide="IgniteLab_5_Industrial_Robot_Programming_Guide.pdf",
        order=5,
        outcomes=[
            "Jog a 6-axis arm on a virtual teach pendant and teach points, in safe manual mode",
            "Work out where the tool is from the joint angles (forward kinematics), and the angles from a point "
            "(inverse kinematics)",
            "Choose between MoveJ and MoveL, and set speed and blending (fine, z10) like a robot programmer",
            "Use tool and work-object frames so a program survives a moved fixture",
            "Drive a gripper and read sensors with I/O signals, and structure a program with PROC, FOR and IF",
            "Keep people safe with safety zones, reduced speed and stopping distance, and measure cycle time",
            "Read the same move in ABB RAPID, KUKA KRL, FANUC TP, URScript and ROS 2",
        ],
    ),
    title="Industrial Robot Programming",
    description=(
        "Program a factory robot arm the way industry does. For class 9 to 12 and university students who know "
        "basic Python. You use a virtual 6-axis industrial arm in the browser: jog it on a teach pendant, teach "
        "points, write MoveJ and MoveL programs with speed and zone data, use tool and work-object frames, drive "
        "a gripper with I/O and keep people safe. 8 weeks: one live online class, graded tasks and one lab "
        "mission each week, and a detailed guide book."
    ),
    live_minutes=75,
    # Sold on its own, not in any plan; only week 1 is free. Unpublished until the lab's Industrial mode exists
    # (docs/PRO_TRACK_PLAN.md, section 8).
    free_weeks=1,
    published=False,
    weeks=[
        # ------------------------------------------------------------------------------------------- week 1
        dict(
            title="Industrial robots and the teach pendant",
            tagline="Meet the arm, the controller and the pendant, and move the robot safely by hand.",
            topics=["What an industrial robot is: arm, controller, teach pendant", "Operating modes: T1, T2 and Auto",
                    "Jogging in joint, world and tool mode", "The enabling device and the 250 mm/s rule",
                    "Speed override"],
            live_note=lab(1),
            tasks=[
                T("The 250 mm/s rule", 20,
                  "In T1 (manual reduced speed) the tool may never go faster than 250 mm/s, whatever you ask for. "
                  "For each asked speed in the list, print it and the speed the robot really uses, like "
                  "100 -> 100 mm/s. Use min().",
                  "speeds = [100, 300, 250, 500]\n# For each speed print: asked -> allowed mm/s\n",
                  "speeds = [100, 300, 250, 500]\nfor v in speeds:\n    print(f\"{v} -> {min(v, 250)} mm/s\")\n",
                  "100 -> 100 mm/s\n300 -> 250 mm/s\n250 -> 250 mm/s\n500 -> 250 mm/s"),
                T("Speed override", 30,
                  "The program asks for v500 (500 mm/s). The operator turns the speed override to 40%. Work out the "
                  "real speed and the time for a 600 mm straight move at that speed. Print Real speed: 200 mm/s, "
                  "then Time: 3.0 s.",
                  "program_speed = 500\noverride = 40\ndistance = 600\n# Print the real speed, then the time\n",
                  "program_speed = 500\noverride = 40\ndistance = 600\nspeed = program_speed * override / 100\n"
                  "print(f\"Real speed: {speed:.0f} mm/s\")\nprint(f\"Time: {distance / speed:.1f} s\")\n",
                  "Real speed: 200 mm/s\nTime: 3.0 s"),
                T("Can it run?", 40,
                  "Each state is (mode, e-stop pressed, door closed, enabling device held). Rules, in this order: "
                  "e-stop pressed -> Blocked: emergency stop. Mode AUTO: door closed -> Run (auto), else Blocked: "
                  "door open. Mode T1: enabling device held -> Run (T1, max 250 mm/s), else Blocked: hold the "
                  "enabling device. Print State 1: and the answer for each state.",
                  "states = [\n    (\"AUTO\", False, True, False),\n    (\"AUTO\", False, False, False),\n"
                  "    (\"T1\", False, False, True),\n    (\"T1\", True, False, True),\n"
                  "    (\"T1\", False, False, False),\n]\n# Print State 1: ..., State 2: ... and so on\n",
                  "states = [\n    (\"AUTO\", False, True, False),\n    (\"AUTO\", False, False, False),\n"
                  "    (\"T1\", False, False, True),\n    (\"T1\", True, False, True),\n"
                  "    (\"T1\", False, False, False),\n]\n"
                  "for i, (mode, estop, door_closed, enable_held) in enumerate(states, start=1):\n"
                  "    if estop:\n        answer = \"Blocked: emergency stop\"\n"
                  "    elif mode == \"AUTO\":\n"
                  "        answer = \"Run (auto)\" if door_closed else \"Blocked: door open\"\n"
                  "    else:\n"
                  "        answer = \"Run (T1, max 250 mm/s)\" if enable_held else \"Blocked: hold the enabling device\"\n"
                  "    print(f\"State {i}: {answer}\")\n",
                  "State 1: Run (auto)\nState 2: Blocked: door open\nState 3: Run (T1, max 250 mm/s)\n"
                  "State 4: Blocked: emergency stop\nState 5: Blocked: hold the enabling device"),
            ],
        ),
        # ------------------------------------------------------------------------------------------- week 2
        dict(
            title="Joints and forward kinematics",
            tagline="From joint angles to where the tool is.",
            topics=["Six joints: base, shoulder, elbow and a three-joint wrist", "Joint limits",
                    "Degrees and radians", "Forward kinematics of a two-link arm",
                    "Adding the base turn: from a flat arm to 3D"],
            live_note=lab(2),
            tasks=[
                T("Degrees and radians", 20,
                  "Robot maths works in radians: 180 degrees is pi radians. Print each angle in the list in radians "
                  "with 3 decimals, like 30 deg = 0.524 rad. Use math.radians().",
                  "import math\nangles = [30, 45, -90]\n# Print each angle in radians, 3 decimals\n",
                  "import math\nangles = [30, 45, -90]\nfor a in angles:\n"
                  "    print(f\"{a} deg = {math.radians(a):.3f} rad\")\n",
                  "30 deg = 0.524 rad\n45 deg = 0.785 rad\n-90 deg = -1.571 rad"),
                T("Joint limits", 30,
                  "The arm's joint limits are in the list (min, max) in degrees. For each joint outside its limits, "
                  "print like J1 170 is outside -165 to 165. Then print how many joints are outside: "
                  "2 joints outside.",
                  "limits = [(-165, 165), (-110, 110), (-110, 70), (-160, 160), (-120, 120), (-360, 360)]\n"
                  "q = [170, -50, 60, 0, 125, 0]\n# Check each joint\n",
                  "limits = [(-165, 165), (-110, 110), (-110, 70), (-160, 160), (-120, 120), (-360, 360)]\n"
                  "q = [170, -50, 60, 0, 125, 0]\nbad = 0\n"
                  "for i, (angle, (lo, hi)) in enumerate(zip(q, limits), start=1):\n"
                  "    if angle < lo or angle > hi:\n        print(f\"J{i} {angle} is outside {lo} to {hi}\")\n"
                  "        bad += 1\nprint(f\"{bad} joints outside\")\n",
                  "J1 170 is outside -165 to 165\nJ5 125 is outside -120 to 120\n2 joints outside"),
                T("Two-link arm", 40,
                  "A flat arm has link L1 = 200 mm and link L2 = 150 mm. Joint 1 is at 30 degrees and joint 2 at "
                  "45 degrees (measured from link 1). The tool is at x = L1 cos(a1) + L2 cos(a1 + a2) and "
                  "y = L1 sin(a1) + L2 sin(a1 + a2). Print Tool at x=212.0 y=244.9 mm (1 decimal).",
                  "import math\nL1 = 200\nL2 = 150\na1 = 30\na2 = 45\n# Work out x and y, then print them\n",
                  "import math\nL1 = 200\nL2 = 150\na1 = math.radians(30)\na2 = math.radians(45)\n"
                  "x = L1 * math.cos(a1) + L2 * math.cos(a1 + a2)\ny = L1 * math.sin(a1) + L2 * math.sin(a1 + a2)\n"
                  "print(f\"Tool at x={x:.1f} y={y:.1f} mm\")\n",
                  "Tool at x=212.0 y=244.9 mm"),
                T("Turn the base", 50,
                  "A 3D arm: J1 turns the base, then shoulder and elbow work like the flat arm, seen from the side. "
                  "The shoulder is 290 mm above the floor. L1 = 270, L2 = 300. Shoulder at 40 degrees above level, "
                  "elbow at -30 degrees (from link 1), base J1 at 60 degrees. First find the reach r (side view x) "
                  "and the height z = 290 + side view y. Then x = r cos(J1), y = r sin(J1). Print "
                  "Reach: 502.3 mm, then Tool at x=251.1 y=435.0 z=515.6 mm.",
                  "import math\nbase_height = 290\nL1 = 270\nL2 = 300\nj1 = 60\nshoulder = 40\nelbow = -30\n"
                  "# Side view first, then turn by J1\n",
                  "import math\nbase_height = 290\nL1 = 270\nL2 = 300\nj1 = math.radians(60)\n"
                  "a1 = math.radians(40)\na2 = math.radians(-30)\n"
                  "r = L1 * math.cos(a1) + L2 * math.cos(a1 + a2)\n"
                  "z = base_height + L1 * math.sin(a1) + L2 * math.sin(a1 + a2)\n"
                  "print(f\"Reach: {r:.1f} mm\")\n"
                  "print(f\"Tool at x={r * math.cos(j1):.1f} y={r * math.sin(j1):.1f} z={z:.1f} mm\")\n",
                  "Reach: 502.3 mm\nTool at x=251.1 y=435.0 z=515.6 mm"),
            ],
        ),
        # ------------------------------------------------------------------------------------------- week 3
        dict(
            title="Inverse kinematics and reach",
            tagline="From a point to the joint angles, and why there is often more than one answer.",
            topics=["The reach ring: too far, too close, just right", "The cosine rule for the elbow",
                    "Elbow up and elbow down", "Checking an answer with forward kinematics",
                    "Singularities and joint limits"],
            live_note=lab(3),
            tasks=[
                T("In reach?", 30,
                  "The flat arm has L1 = 200 and L2 = 150, so it reaches from 50 mm (L1 - L2) to 350 mm (L1 + L2) "
                  "from its base. For each point print its distance (1 decimal) and in reach, too far or too close, "
                  "like (300, 100): 316.2 mm, in reach. Use math.hypot.",
                  "import math\nL1 = 200\nL2 = 150\npoints = [(300, 100), (400, 0), (30, 20), (0, 350)]\n"
                  "# Check each point\n",
                  "import math\nL1 = 200\nL2 = 150\npoints = [(300, 100), (400, 0), (30, 20), (0, 350)]\n"
                  "for x, y in points:\n    d = math.hypot(x, y)\n    if d > L1 + L2:\n        verdict = \"too far\"\n"
                  "    elif d < abs(L1 - L2):\n        verdict = \"too close\"\n    else:\n        verdict = \"in reach\"\n"
                  "    print(f\"({x}, {y}): {d:.1f} mm, {verdict}\")\n",
                  "(300, 100): 316.2 mm, in reach\n(400, 0): 400.0 mm, too far\n(30, 20): 36.1 mm, too close\n"
                  "(0, 350): 350.0 mm, in reach"),
                T("The elbow angle", 40,
                  "To reach (250, 150) with L1 = 200 and L2 = 150, the cosine rule gives the elbow: "
                  "cos(a2) = (x*x + y*y - L1*L1 - L2*L2) / (2 * L1 * L2). Print cos(a2) with 3 decimals, then the "
                  "elbow in degrees with 1 decimal: cos(a2) = 0.375, then Elbow: 68.0 deg.",
                  "import math\nL1 = 200\nL2 = 150\nx = 250\ny = 150\n# Cosine rule, then math.acos\n",
                  "import math\nL1 = 200\nL2 = 150\nx = 250\ny = 150\n"
                  "c = (x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2)\nprint(f\"cos(a2) = {c:.3f}\")\n"
                  "print(f\"Elbow: {math.degrees(math.acos(c)):.1f} deg\")\n",
                  "cos(a2) = 0.375\nElbow: 68.0 deg"),
                T("Two answers", 50,
                  "The same point (250, 150) has two solutions. Elbow down: a2 = +acos(c). Elbow up: a2 = -acos(c). "
                  "For each, a1 = atan2(y, x) - atan2(L2 sin(a2), L1 + L2 cos(a2)). Print both, then check each with "
                  "forward kinematics: Elbow down: a1=2.5 a2=68.0 -> (250.0, 150.0), and the same for Elbow up.",
                  "import math\nL1 = 200\nL2 = 150\nx = 250\ny = 150\n"
                  "# Solve both, check each with forward kinematics\n",
                  "import math\nL1 = 200\nL2 = 150\nx = 250\ny = 150\n"
                  "c = (x * x + y * y - L1 * L1 - L2 * L2) / (2 * L1 * L2)\n"
                  "for name, a2 in [(\"Elbow down\", math.acos(c)), (\"Elbow up\", -math.acos(c))]:\n"
                  "    a1 = math.atan2(y, x) - math.atan2(L2 * math.sin(a2), L1 + L2 * math.cos(a2))\n"
                  "    fx = L1 * math.cos(a1) + L2 * math.cos(a1 + a2)\n"
                  "    fy = L1 * math.sin(a1) + L2 * math.sin(a1 + a2)\n"
                  "    print(f\"{name}: a1={math.degrees(a1):.1f} a2={math.degrees(a2):.1f} -> ({fx:.1f}, {fy:.1f})\")\n",
                  "Elbow down: a1=2.5 a2=68.0 -> (250.0, 150.0)\nElbow up: a1=59.5 a2=-68.0 -> (250.0, 150.0)"),
            ],
        ),
        # ------------------------------------------------------------------------------------------- week 4
        dict(
            title="MoveJ, MoveL and speed",
            tagline="Two ways to move, and how long a move really takes.",
            topics=["MoveJ: the fastest way, curved path", "MoveL: a straight line for the tool",
                    "Speed data: v100, v500, v1000", "Accelerate, cruise, brake: the trapezoid profile",
                    "The same move in RAPID, KRL and URScript"],
            live_note=lab(4),
            tasks=[
                T("Move time", 30,
                  "A MoveL of 400 mm at v200 (200 mm/s), with acceleration 1000 mm/s2. When the move is long enough "
                  "to reach full speed, time = distance / speed + speed / acceleration. Print Move time: 2.2 s.",
                  "distance = 400\nspeed = 200\naccel = 1000\n# Work out the time\n",
                  "distance = 400\nspeed = 200\naccel = 1000\nt = distance / speed + speed / accel\n"
                  "print(f\"Move time: {t:.1f} s\")\n",
                  "Move time: 2.2 s"),
                T("Short moves", 40,
                  "A move reaches full speed only if distance >= speed * speed / accel (here 40 mm). Shorter moves "
                  "are a triangle: time = 2 * sqrt(distance / accel). Longer ones are a trapezoid: time = "
                  "distance / speed + speed / accel. For each distance print like 30 mm: 0.35 s, triangle "
                  "(2 decimals).",
                  "import math\nspeed = 200\naccel = 1000\ndistances = [30, 40, 400]\n# Check each distance\n",
                  "import math\nspeed = 200\naccel = 1000\ndistances = [30, 40, 400]\nfor d in distances:\n"
                  "    if d >= speed * speed / accel:\n        t = d / speed + speed / accel\n        shape = \"trapezoid\"\n"
                  "    else:\n        t = 2 * math.sqrt(d / accel)\n        shape = \"triangle\"\n"
                  "    print(f\"{d} mm: {t:.2f} s, {shape}\")\n",
                  "30 mm: 0.35 s, triangle\n40 mm: 0.40 s, trapezoid\n400 mm: 2.20 s, trapezoid"),
                T("The slowest joint", 40,
                  "In a MoveJ every joint starts and stops together, so the slowest joint sets the time. Each joint "
                  "turns the angle in moves at its top speed in speeds (degrees per second). Print each joint's time "
                  "with 2 decimals on one line, J1 0.36 s, J2 0.12 s, J3 0.14 s, then All joints take 0.36 s; J1 "
                  "sets the pace.",
                  "moves = [90, 30, 45]\nspeeds = [250, 250, 320]\n# Time for each joint, then the slowest\n",
                  "moves = [90, 30, 45]\nspeeds = [250, 250, 320]\ntimes = [m / s for m, s in zip(moves, speeds)]\n"
                  "print(\", \".join(f\"J{i} {t:.2f} s\" for i, t in enumerate(times, start=1)))\n"
                  "slow = times.index(max(times)) + 1\n"
                  "print(f\"All joints take {max(times):.2f} s; J{slow} sets the pace\")\n",
                  "J1 0.36 s, J2 0.12 s, J3 0.14 s\nAll joints take 0.36 s; J1 sets the pace"),
                T("Three languages", 40,
                  "Print the same straight move to point p20 at 250 mm/s in three robot languages, on four lines: "
                  "RAPID: MoveL p20, v250, fine, tool1; then KRL: $VEL.CP = 0.25 then KRL: LIN P20 then URScript: "
                  "movel(p20, a=1.2, v=0.25). KRL and URScript use metres per second, so divide by 1000.",
                  "point = \"p20\"\nspeed = 250\n# Print the four lines\n",
                  "point = \"p20\"\nspeed = 250\nms = speed / 1000\nprint(f\"RAPID: MoveL {point}, v{speed}, fine, tool1;\")\n"
                  "print(f\"KRL: $VEL.CP = {ms}\")\nprint(f\"KRL: LIN {point.upper()}\")\n"
                  "print(f\"URScript: movel({point}, a=1.2, v={ms})\")\n",
                  "RAPID: MoveL p20, v250, fine, tool1;\nKRL: $VEL.CP = 0.25\nKRL: LIN P20\n"
                  "URScript: movel(p20, a=1.2, v=0.25)"),
            ],
        ),
        # ------------------------------------------------------------------------------------------- week 5
        dict(
            title="Tool and work-object frames",
            tagline="Tell the robot what it holds and where the work is, so programs survive change.",
            topics=["Frames: base, world, tool, work object", "The TCP (tool centre point)",
                    "tooldata: a new tool, a new TCP", "wobjdata: points that move with the fixture",
                    "Turning a point from one frame into another"],
            live_note=lab(5),
            tasks=[
                T("Where is the TCP?", 30,
                  "The flange is at (400, 0, 300) mm, pointing straight down. A tool sticks out along the flange by "
                  "its length, so the TCP is length mm lower. For each tool print like gripper: TCP at "
                  "(400, 0, 190).",
                  "flange = (400, 0, 300)\ntools = [(\"tool0\", 0), (\"gripper\", 110), (\"pen\", 145)]\n"
                  "# Print the TCP of each tool\n",
                  "flange = (400, 0, 300)\ntools = [(\"tool0\", 0), (\"gripper\", 110), (\"pen\", 145)]\n"
                  "x, y, z = flange\nfor name, length in tools:\n    print(f\"{name}: TCP at ({x}, {y}, {z - length})\")\n",
                  "tool0: TCP at (400, 0, 300)\ngripper: TCP at (400, 0, 190)\npen: TCP at (400, 0, 155)"),
                T("Work object to base", 50,
                  "The work object table has its origin at (350, -100) in the robot's base frame and is turned "
                  "30 degrees about Z. A point (px, py) in the table frame is, in the base frame: "
                  "x = ox + px cos(a) - py sin(a), y = oy + px sin(a) + py cos(a). Print each point in the base "
                  "frame with 1 decimal, like pPick: (350.0, -100.0).",
                  "import math\norigin = (350, -100)\nangle = 30\npoints = [(\"pPick\", 0, 0), (\"pPlace\", 200, 120)]\n"
                  "# Turn each point into the base frame\n",
                  "import math\norigin = (350, -100)\nangle = 30\npoints = [(\"pPick\", 0, 0), (\"pPlace\", 200, 120)]\n"
                  "a = math.radians(angle)\nfor name, px, py in points:\n"
                  "    x = origin[0] + px * math.cos(a) - py * math.sin(a)\n"
                  "    y = origin[1] + px * math.sin(a) + py * math.cos(a)\n    print(f\"{name}: ({x:.1f}, {y:.1f})\")\n",
                  "pPick: (350.0, -100.0)\npPlace: (463.2, 103.9)"),
                T("The fixture moved", 40,
                  "Someone bolted the fixture 20 mm further in x and 15 mm back in y. The points are taught in the "
                  "work object, so only the work object's origin changes. Print the new origin, New origin: "
                  "(370, -115), then each target in the base frame (no turn), like p1: (370, -115), and last "
                  "Program lines changed: 0.",
                  "origin = (350, -100)\nshift = (20, -15)\ntargets = [(\"p1\", 0, 0), (\"p2\", 100, 0), (\"p3\", 100, 50)]\n"
                  "# Move the origin, then print each target in the base frame\n",
                  "origin = (350, -100)\nshift = (20, -15)\ntargets = [(\"p1\", 0, 0), (\"p2\", 100, 0), (\"p3\", 100, 50)]\n"
                  "ox, oy = origin[0] + shift[0], origin[1] + shift[1]\nprint(f\"New origin: ({ox}, {oy})\")\n"
                  "for name, px, py in targets:\n    print(f\"{name}: ({ox + px}, {oy + py})\")\n"
                  "print(\"Program lines changed: 0\")\n",
                  "New origin: (370, -115)\np1: (370, -115)\np2: (470, -115)\np3: (470, -65)\nProgram lines changed: 0"),
            ],
        ),
        # ------------------------------------------------------------------------------------------- week 6
        dict(
            title="Zones, I/O and program structure",
            tagline="Round the corners, talk to the gripper, and build a real program.",
            topics=["fine and zone data: stop or round the corner", "Digital outputs and inputs: SetDO, WaitDI",
                    "WaitTime and why the gripper needs it", "PROC main and your own routines",
                    "FOR loops, IF and Offs for repeated work"],
            live_note=lab(6),
            tasks=[
                T("Blending saves time", 30,
                  "A path takes 5.4 s if the robot never stops. With fine, each of the 4 corners costs 0.15 s more "
                  "(brake to zero and settle). With z10 the corners cost nothing. Print fine: 6.0 s, z10: 5.4 s, "
                  "then Saved: 0.6 s (10%).",
                  "path_time = 5.4\ncorners = 4\nfine_cost = 0.15\n# Print both times and the saving\n",
                  "path_time = 5.4\ncorners = 4\nfine_cost = 0.15\nfine = path_time + corners * fine_cost\n"
                  "saved = fine - path_time\nprint(f\"fine: {fine:.1f} s\")\nprint(f\"z10: {path_time:.1f} s\")\n"
                  "print(f\"Saved: {saved:.1f} s ({saved / fine * 100:.0f}%)\")\n",
                  "fine: 6.0 s\nz10: 5.4 s\nSaved: 0.6 s (10%)"),
                T("Zone too big", 40,
                  "A zone can't be bigger than half of the shorter move on either side of the corner, so the "
                  "controller shrinks it. Moves are 100, 30 and 200 mm long. Corner 1 (between moves 1 and 2) asks "
                  "z50, corner 2 asks z10. Print Corner 1: z50 shrinks to 15 mm and Corner 2: z10 OK.",
                  "moves = [100, 30, 200]\nzones = [50, 10]\n# Check each corner\n",
                  "moves = [100, 30, 200]\nzones = [50, 10]\nfor i, z in enumerate(zones):\n"
                  "    allowed = min(moves[i], moves[i + 1]) / 2\n    if z > allowed:\n"
                  "        print(f\"Corner {i + 1}: z{z} shrinks to {allowed:.0f} mm\")\n    else:\n"
                  "        print(f\"Corner {i + 1}: z{z} OK\")\n",
                  "Corner 1: z50 shrinks to 15 mm\nCorner 2: z10 OK"),
                T("I/O log", 50,
                  "Run the program in steps by hand. The clock starts at 0. The part sensor diPart turns on at "
                  "1.5 s. WaitDI waits for it, SetDO takes no time, WaitTime adds its seconds. Print a log line for "
                  "WaitDI and each SetDO with the time (1 decimal) and two spaces, like 1.5 s  diPart = 1, go on, "
                  "then 1.5 s  doGrip = 1.",
                  "part_arrives = 1.5\nprogram = [\n    (\"WaitDI\", \"diPart\", 1),\n    (\"SetDO\", \"doGrip\", 1),\n"
                  "    (\"WaitTime\", 0.3),\n    (\"SetDO\", \"doConveyor\", 1),\n    (\"WaitTime\", 2.0),\n"
                  "    (\"SetDO\", \"doGrip\", 0),\n]\nt = 0.0\n# Step through the program and print the log\n",
                  "part_arrives = 1.5\nprogram = [\n    (\"WaitDI\", \"diPart\", 1),\n    (\"SetDO\", \"doGrip\", 1),\n"
                  "    (\"WaitTime\", 0.3),\n    (\"SetDO\", \"doConveyor\", 1),\n    (\"WaitTime\", 2.0),\n"
                  "    (\"SetDO\", \"doGrip\", 0),\n]\nt = 0.0\nfor step in program:\n    if step[0] == \"WaitDI\":\n"
                  "        t = max(t, part_arrives)\n        print(f\"{t:.1f} s  {step[1]} = {step[2]}, go on\")\n"
                  "    elif step[0] == \"SetDO\":\n        print(f\"{t:.1f} s  {step[1]} = {step[2]}\")\n"
                  "    elif step[0] == \"WaitTime\":\n        t += step[1]\n",
                  "1.5 s  diPart = 1, go on\n1.5 s  doGrip = 1\n1.8 s  doConveyor = 1\n3.8 s  doGrip = 0"),
                T("A stacking routine", 40,
                  "Each part is 25 mm high. Write a loop that prints a RAPID routine stacking 3 parts on pStack: "
                  "PROC stack() on the first line, then one line per part with two spaces in front, like "
                  "  MoveL Offs(pStack, 0, 0, 25), v100, fine, gripper; (heights 0, 25, 50), and ENDPROC last.",
                  "parts = 3\nheight = 25\n# Print the routine with a loop\n",
                  "parts = 3\nheight = 25\nprint(\"PROC stack()\")\nfor i in range(parts):\n"
                  "    print(f\"  MoveL Offs(pStack, 0, 0, {i * height}), v100, fine, gripper;\")\nprint(\"ENDPROC\")\n",
                  "PROC stack()\n  MoveL Offs(pStack, 0, 0, 0), v100, fine, gripper;\n"
                  "  MoveL Offs(pStack, 0, 0, 25), v100, fine, gripper;\n"
                  "  MoveL Offs(pStack, 0, 0, 50), v100, fine, gripper;\nENDPROC"),
            ],
        ),
        # ------------------------------------------------------------------------------------------- week 7
        dict(
            title="Safety and cycle time",
            tagline="Keep people safe and the cell fast.",
            topics=["Stop categories: protective stop and emergency stop", "Safety zones: where the tool may go",
                    "Reduced speed near people", "Stopping distance", "Cycle time and parts per hour"],
            live_note=lab(7),
            tasks=[
                T("Inside the safe box", 30,
                  "The tool must stay inside the box x 100 to 600, y -300 to 300, z 0 to 500 (mm). For each target "
                  "print OK or Outside, like p1 (300, 0, 200): OK.",
                  "box = {\"x\": (100, 600), \"y\": (-300, 300), \"z\": (0, 500)}\n"
                  "targets = [(\"p1\", 300, 0, 200), (\"p2\", 650, 0, 200), (\"p3\", 400, -320, 100), (\"p4\", 500, 250, 480)]\n"
                  "# Check each target\n",
                  "box = {\"x\": (100, 600), \"y\": (-300, 300), \"z\": (0, 500)}\n"
                  "targets = [(\"p1\", 300, 0, 200), (\"p2\", 650, 0, 200), (\"p3\", 400, -320, 100), (\"p4\", 500, 250, 480)]\n"
                  "for name, x, y, z in targets:\n    inside = all(lo <= v <= hi for v, (lo, hi) in\n"
                  "                 zip((x, y, z), (box[\"x\"], box[\"y\"], box[\"z\"])))\n"
                  "    print(f\"{name} ({x}, {y}, {z}): {'OK' if inside else 'Outside'}\")\n",
                  "p1 (300, 0, 200): OK\np2 (650, 0, 200): Outside\np3 (400, -320, 100): Outside\n"
                  "p4 (500, 250, 480): OK"),
                T("Stopping distance", 40,
                  "A robot does not stop at once. First it reacts (0.05 s at full speed), then it brakes at "
                  "4000 mm/s2: distance = speed * 0.05 + speed * speed / (2 * 4000). Print each speed's stopping "
                  "distance with 1 decimal, like 250 mm/s: stops in 20.3 mm.",
                  "reaction = 0.05\ndecel = 4000\nspeeds = [250, 1000]\n# Work out each stopping distance\n",
                  "reaction = 0.05\ndecel = 4000\nspeeds = [250, 1000]\nfor v in speeds:\n"
                  "    d = v * reaction + v * v / (2 * decel)\n    print(f\"{v} mm/s: stops in {d:.1f} mm\")\n",
                  "250 mm/s: stops in 20.3 mm\n1000 mm/s: stops in 175.0 mm"),
                T("Slow down near people", 40,
                  "A scanner measures how far a person is from the robot. Over 1000 mm: full speed, 1000 mm/s. "
                  "From 500 to 1000 mm: reduced, 250 mm/s. Under 500 mm: protective stop, 0 mm/s. Print each "
                  "reading like 1500 mm: full speed (1000 mm/s).",
                  "readings = [1500, 800, 300, 1000]\n# Print the speed for each reading\n",
                  "readings = [1500, 800, 300, 1000]\nfor d in readings:\n    if d > 1000:\n"
                  "        print(f\"{d} mm: full speed (1000 mm/s)\")\n    elif d >= 500:\n"
                  "        print(f\"{d} mm: reduced (250 mm/s)\")\n    else:\n"
                  "        print(f\"{d} mm: protective stop (0 mm/s)\")\n",
                  "1500 mm: full speed (1000 mm/s)\n800 mm: reduced (250 mm/s)\n300 mm: protective stop (0 mm/s)\n"
                  "1000 mm: reduced (250 mm/s)"),
                T("Parts per hour", 50,
                  "One cycle is the move times plus the waits (seconds). Print Cycle time: 5.3 s, then how many "
                  "whole cycles fit in an hour, Parts per hour: 679, then Target 600: met (or not met).",
                  "moves = [0.8, 0.6, 0.3, 0.6, 0.9, 0.6, 0.3, 0.6]\nwaits = [0.3, 0.3]\ntarget = 600\n"
                  "# Cycle time, parts per hour, target\n",
                  "moves = [0.8, 0.6, 0.3, 0.6, 0.9, 0.6, 0.3, 0.6]\nwaits = [0.3, 0.3]\ntarget = 600\n"
                  "cycle = round(sum(moves) + sum(waits), 2)\nparts = int(3600 // cycle)\n"
                  "print(f\"Cycle time: {cycle:.1f} s\")\nprint(f\"Parts per hour: {parts}\")\n"
                  "print(f\"Target {target}: {'met' if parts >= target else 'not met'}\")\n",
                  "Cycle time: 5.3 s\nParts per hour: 679\nTarget 600: met"),
            ],
        ),
        # ------------------------------------------------------------------------------------------- week 8
        dict(
            title="The full cell, and ROS 2 ideas",
            tagline="Put it all together, then see the same robot the way ROS 2 does.",
            topics=["Planning a pick-and-place cell", "Approach, pick, retract, place", "Checking a whole cycle",
                    "ROS 2: nodes and topics", "The TF tree: frames linked together"],
            live_note=lab(8),
            boss=True,
            tasks=[
                T("Pick-and-place plan", 50,
                  "For each part print the lines of one pick and place, using approach height 80 mm: "
                  "MoveJ Offs(part, 0, 0, 80), v500, z20, gripper; then MoveL part, v100, fine, gripper; then "
                  "SetDO doGrip, 1; then MoveL Offs(part, 0, 0, 80), v200, z10, gripper; then MoveJ "
                  "Offs(pPlace, 0, 0, 80), v500, z20, gripper; then MoveL pPlace, v100, fine, gripper; then "
                  "SetDO doGrip, 0; (seven lines per part). Start each part with a comment line, ! part pA, and so on.",
                  "parts = [\"pA\", \"pB\"]\nup = 80\n# Print the lines for each part\n",
                  "parts = [\"pA\", \"pB\"]\nup = 80\nfor p in parts:\n    print(f\"! part {p}\")\n"
                  "    print(f\"MoveJ Offs({p}, 0, 0, {up}), v500, z20, gripper;\")\n"
                  "    print(f\"MoveL {p}, v100, fine, gripper;\")\n    print(\"SetDO doGrip, 1;\")\n"
                  "    print(f\"MoveL Offs({p}, 0, 0, {up}), v200, z10, gripper;\")\n"
                  "    print(f\"MoveJ Offs(pPlace, 0, 0, {up}), v500, z20, gripper;\")\n"
                  "    print(\"MoveL pPlace, v100, fine, gripper;\")\n    print(\"SetDO doGrip, 0;\")\n",
                  "! part pA\nMoveJ Offs(pA, 0, 0, 80), v500, z20, gripper;\nMoveL pA, v100, fine, gripper;\n"
                  "SetDO doGrip, 1;\nMoveL Offs(pA, 0, 0, 80), v200, z10, gripper;\n"
                  "MoveJ Offs(pPlace, 0, 0, 80), v500, z20, gripper;\nMoveL pPlace, v100, fine, gripper;\n"
                  "SetDO doGrip, 0;\n! part pB\nMoveJ Offs(pB, 0, 0, 80), v500, z20, gripper;\n"
                  "MoveL pB, v100, fine, gripper;\nSetDO doGrip, 1;\nMoveL Offs(pB, 0, 0, 80), v200, z10, gripper;\n"
                  "MoveJ Offs(pPlace, 0, 0, 80), v500, z20, gripper;\nMoveL pPlace, v100, fine, gripper;\n"
                  "SetDO doGrip, 0;"),
                T("Cell cycle check", 60,
                  "Each move in one pick and place is (distance mm, speed mm/s). Use the trapezoid rule from week 4 "
                  "with accel 1000: if distance >= speed * speed / 1000 the time is distance / speed + speed / 1000, "
                  "else 2 * sqrt(distance / 1000). Add 0.3 s for each of the 2 gripper waits. Print Cycle time: "
                  "5.94 s, then Parts per hour: 606, then Target 600: met.",
                  "import math\naccel = 1000\nmoves = [(450, 500), (80, 100), (80, 200), (520, 500), (80, 100)]\n"
                  "gripper_waits = 2\nwait = 0.3\ntarget = 600\n# Time each move, add the waits\n",
                  "import math\naccel = 1000\nmoves = [(450, 500), (80, 100), (80, 200), (520, 500), (80, 100)]\n"
                  "gripper_waits = 2\nwait = 0.3\ntarget = 600\n\n\ndef move_time(d, v):\n"
                  "    if d >= v * v / accel:\n        return d / v + v / accel\n    return 2 * math.sqrt(d / accel)\n\n\n"
                  "cycle = sum(move_time(d, v) for d, v in moves) + gripper_waits * wait\n"
                  "parts = int(3600 // cycle)\nprint(f\"Cycle time: {cycle:.2f} s\")\nprint(f\"Parts per hour: {parts}\")\n"
                  "print(f\"Target {target}: {'met' if parts >= target else 'not met'}\")\n",
                  "Cycle time: 5.94 s\nParts per hour: 606\nTarget 600: met"),
                T("Topics and messages", 40,
                  "In ROS 2, nodes talk by publishing messages on topics. Finish the Bus class: subscribe(topic, fn) "
                  "keeps fn in a list for that topic, publish(topic, msg) calls every fn for that topic with msg. "
                  "Then the three nodes print [camera] /part_pose: red at (420, 35), [planner] /target: (420, 35, 80) "
                  "and [arm_controller] moving to (420, 35, 80).",
                  "class Bus:\n    def __init__(self):\n        self.subs = {}\n\n    def subscribe(self, topic, fn):\n"
                  "        pass  # keep fn for this topic\n\n    def publish(self, topic, msg):\n"
                  "        pass  # call every fn for this topic\n\n\nbus = Bus()\n\n\ndef planner(msg):\n"
                  "    target = (msg[1], msg[2], 80)\n    print(f\"[planner] /target: {target}\")\n"
                  "    bus.publish(\"/target\", target)\n\n\ndef arm_controller(target):\n"
                  "    print(f\"[arm_controller] moving to {target}\")\n\n\n"
                  "bus.subscribe(\"/part_pose\", planner)\nbus.subscribe(\"/target\", arm_controller)\n"
                  "pose = (\"red\", 420, 35)\nprint(f\"[camera] /part_pose: {pose[0]} at ({pose[1]}, {pose[2]})\")\n"
                  "bus.publish(\"/part_pose\", pose)\n",
                  "class Bus:\n    def __init__(self):\n        self.subs = {}\n\n    def subscribe(self, topic, fn):\n"
                  "        self.subs.setdefault(topic, []).append(fn)\n\n    def publish(self, topic, msg):\n"
                  "        for fn in self.subs.get(topic, []):\n            fn(msg)\n\n\nbus = Bus()\n\n\ndef planner(msg):\n"
                  "    target = (msg[1], msg[2], 80)\n    print(f\"[planner] /target: {target}\")\n"
                  "    bus.publish(\"/target\", target)\n\n\ndef arm_controller(target):\n"
                  "    print(f\"[arm_controller] moving to {target}\")\n\n\n"
                  "bus.subscribe(\"/part_pose\", planner)\nbus.subscribe(\"/target\", arm_controller)\n"
                  "pose = (\"red\", 420, 35)\nprint(f\"[camera] /part_pose: {pose[0]} at ({pose[1]}, {pose[2]})\")\n"
                  "bus.publish(\"/part_pose\", pose)\n",
                  "[camera] /part_pose: red at (420, 35)\n[planner] /target: (420, 35, 80)\n"
                  "[arm_controller] moving to (420, 35, 80)"),
                T("The TF tree", 50,
                  "Frames are linked: world -> base_link -> table -> part. Each link is (x, y, turn in degrees) of "
                  "the child in its parent. To find the part in world, start at the part and go up: turn the point "
                  "by the link's angle, then add its x and y. Print the path world -> base_link -> table -> part, "
                  "then part in world: (980.0, 1050.0).",
                  "import math\n# child: (parent, x, y, angle)\ntf = {\n    \"base_link\": (\"world\", 1000, 500, 90),\n"
                  "    \"table\": (\"base_link\", 350, -100, 0),\n    \"part\": (\"table\", 200, 120, 0),\n}\n"
                  "# Print the path, then the part's position in world\n",
                  "import math\n# child: (parent, x, y, angle)\ntf = {\n    \"base_link\": (\"world\", 1000, 500, 90),\n"
                  "    \"table\": (\"base_link\", 350, -100, 0),\n    \"part\": (\"table\", 200, 120, 0),\n}\n"
                  "frame = \"part\"\npath = [frame]\nx, y = 0.0, 0.0\nwhile frame in tf:\n"
                  "    parent, tx, ty, deg = tf[frame]\n    a = math.radians(deg)\n"
                  "    x, y = tx + x * math.cos(a) - y * math.sin(a), ty + x * math.sin(a) + y * math.cos(a)\n"
                  "    frame = parent\n    path.append(frame)\nprint(\" -> \".join(reversed(path)))\n"
                  "print(f\"part in world: ({x:.1f}, {y:.1f})\")\n",
                  "world -> base_link -> table -> part\npart in world: (980.0, 1050.0)"),
            ],
        ),
    ],
)
