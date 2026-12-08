# The text of the Industrial Robot Programming guide book: one chapter per week, plus the back matter.
# build_guide.py turns it into the book. Keep it plain and short; `x` marks inline code.
#
# A section is (heading, [paragraphs], extra). extra is None, a code string, or ("table", header, rows).
# Each chapter also has worked examples (title, steps, result), figure keys (FIG in build_guide.py), an
# "In industry" box, try-it ideas, check-yourself questions with answers, common mistakes, and one hint per graded
# task (same order as the tasks in robot_industrial.py).

CH = [
    # ================================================================================================ week 1
    dict(
        intro=[
            "An industrial robot is a machine that moves a tool through space, again and again, exactly the same way. "
            "Car factories use thousands of them for welding and painting. In Bangladesh you find them in "
            "electronics, garment, packaging, food and medicine factories, and more arrive every year.",
            "A robot cell has three parts you must know. The arm moves. The controller is a cabinet with the "
            "computer and the motor drives. The teach pendant is a hand-held tablet with an emergency stop, which "
            "the programmer uses standing next to the robot. In this course all three are virtual: the Ignite Lab "
            "arm lab gives you an industrial 6-axis arm, its controller and a pendant in your browser. There is no "
            "robot to buy, and a crash costs nothing.",
        ],
        sections=[
            ("The arm",
             ["The arm in the lab is a compact 6-axis arm with a 3 kg payload, the size of the small arms used to "
              "assemble phones and circuit boards. Six motors turn six joints. Each motor has an encoder that tells "
              "the controller its exact angle, thousands of times a second.",
              "The end of the arm is a flat plate called the flange. Tools are bolted to it: a gripper, a suction "
              "cup, a welding torch, a glue gun, a pen. The point of the tool that does the work is the TCP (tool "
              "centre point). Most robot programs say where the TCP should go, not where the joints should be."],
             None),
            ("The controller",
             ["The controller turns your program into motor commands. When you write `MoveL p20, v200, fine, "
              "tool1;` it works out a straight line from where the TCP is to p20, cuts it into tiny steps (one "
              "every few milliseconds), solves the joint angles for each step, and drives the motors to follow them.",
              "It also watches everything: joint limits, speeds, motor currents, collisions and the safety signals. "
              "If anything is wrong, it stops the robot. You will see many of these stops in this course. They are "
              "not failures. They are the controller doing its job, and the message tells you exactly what happened."],
             None),
            ("Operating modes",
             ["Every industrial robot has a key switch for its operating mode. In the lab it is the mode badge at "
              "the top of the arm view.",
              "T1, manual reduced speed, is for teaching and testing. The TCP can never go faster than 250 mm/s, "
              "whatever the program says, and you must hold the enabling device to move. It is the only mode in "
              "which a person may stand inside the robot's fence.",
              "Auto is for production. The robot runs at full programmed speed and nobody may be inside the cell. "
              "Doors and light curtains are watched: open a door and the robot stops at once.",
              "Some robots also have T2, manual full speed, for checking a program at real speed. Most factories "
              "lock it away, and the lab doesn't use it."],
             ("table", ["Mode", "Top speed", "Who may be in the cell", "Used for"],
              [["T1", "250 mm/s", "The programmer, holding the enabling device", "Jogging, teaching, first runs"],
               ["T2", "Full speed", "The programmer (special training)", "Testing at real speed (rare)"],
               ["Auto", "Full speed", "Nobody", "Production"]])),
            ("The enabling device",
             ["On the back of a real pendant is a three-position switch. Not pressed: the robot can't move. "
              "Pressed halfway: the robot may move. Squeezed hard: stop again.",
              "Why the third position? In a fright, people either let go or squeeze as hard as they can. Both stop "
              "the robot. In the lab, hold the on-screen Enable button (or the Shift key) while you jog in T1."],
             None),
            ("Jogging: three ways",
             ["Jogging means moving the robot by hand with the pendant's buttons or joystick. There are three ways "
              "to jog, and you must know which one you are in before you press anything.",
              "Joint mode: each button turns one joint. Use it to get out of awkward poses and away from joint "
              "limits.",
              "World (base) mode: the TCP moves along the robot's X, Y and Z axes. X points forward from the base, "
              "Z points up. The controller turns the joints for you so the TCP goes in a straight line.",
              "Tool mode: the TCP moves along the tool's own axes. Tool Z is the way the tool points. Use it to go "
              "straight into or out of a part, whichever way the tool is tilted."],
             None),
            ("Speed override",
             ["The pendant has a speed override slider from 0 to 100%. It scales every speed in the program: a "
              "program that asks v500 runs at 200 mm/s with the override at 40%. In T1 the 250 mm/s cap still applies "
              "on top of that.",
              "Good programmers run a new program first at 10 to 25%, in T1, with one hand near the emergency stop. "
              "They turn the override up only when every move looks right."],
             None),
        ],
        worked=[
            ("The real speed in T1",
             ["The program asks v1000 (1000 mm/s). The override is at 50%.",
              "Override first: 1000 x 50 / 100 = 500 mm/s.",
              "Then the T1 cap: the smaller of 500 and 250 is 250 mm/s.",
              "A 500 mm move takes about 500 / 250 = 2 s, plus a little to speed up and slow down (week 4)."],
             "The robot moves at 250 mm/s."),
            ("Can it run?",
             ["Mode Auto, door open, no e-stop.", "The e-stop is not pressed, so check the mode.",
              "Auto needs the door closed. It is open."],
             "Blocked: door open. Close the door, then press Start."),
        ],
        figs=["cell", "jog"],
        industry=[
            "ABB calls its pendant the FlexPendant, KUKA the smartPAD, FANUC the iPendant, and Universal Robots the "
            "Teach Pendant running PolyScope. They all have an emergency stop, an enabling device and the same three "
            "jog modes with different names: KUKA says axis, world and tool; FANUC says JOINT, WORLD (or USER) and "
            "TOOL.",
            "The 250 mm/s limit for manual mode comes from the international safety standard for industrial robots, "
            "ISO 10218. Every maker follows it.",
        ],
        tryit=["Jog J1 to its limit in Joint mode. What does the lab say just before the arm stops?",
               "Tilt the tool 30 degrees, then jog Z- in World mode and in Tool mode. Which one goes straight into "
               "the part?",
               "Run Mission 1 at 10% override, then at 100%. Time both. Is the second one ten times faster?"],
        check=[("What is the TCP?", "The tool centre point: the point of the tool that does the work. Most moves "
                                    "say where it should go."),
               ("What is the top TCP speed in T1?", "250 mm/s, whatever the program asks for."),
               ("What are the three positions of the enabling device?",
                "Released: stop. Middle: may move. Squeezed hard: stop."),
               ("In which jog mode does each button turn one joint?", "Joint mode.")],
        mistakes=["Jogging in World mode when you meant Tool mode: the gripper slides sideways instead of going in.",
                  "Running a new program at 100% override. Start at 10 to 25%.",
                  "Thinking a stop is a bug in the lab. Read the message: it tells you which limit was hit."],
        hints=["`min(v, 250)` gives the smaller of the two. Use an f-string: `f\"{v} -> {min(v, 250)} mm/s\"`.",
               "Real speed = program speed x override / 100, and time = distance / speed. Print the speed with "
               "`:.0f` and the time with `:.1f`.",
               "Unpack each state in the for line: `for i, (mode, estop, door, enable) in enumerate(states, "
               "start=1):`. Check the e-stop first, then the mode."],
    ),
    # ================================================================================================ week 2
    dict(
        intro=[
            "Every pose of the arm comes from six numbers: the joint angles. Forward kinematics answers one "
            "question: if the joints are at these angles, where is the tool? The controller does it hundreds of "
            "times a second to show the TCP's position on the pendant. This week you do it by hand, first for a flat "
            "arm with two links, then in 3D.",
        ],
        sections=[
            ("Six joints, three jobs each",
             ["J1 turns the whole arm around the base, like turning your body at the waist. J2 (the shoulder) and "
              "J3 (the elbow) lift and stretch the arm. Together these three decide where the wrist is.",
              "J4, J5 and J6 are the wrist. They decide which way the tool points. On most 6-axis arms the three "
              "wrist axes cross at one point, the wrist centre. That makes the maths much simpler: the position "
              "comes from J1 to J3, the direction of the tool from J4 to J6."],
             None),
            ("Joint limits",
             ["Every joint has a soft limit set in the controller, and a hard mechanical stop a few degrees further "
              "on. The controller won't let a joint go past its soft limit. Here are the limits and top speeds of "
              "the lab's industrial arm (also in the Data tab):"],
             ("table", ["Joint", "Job", "Limits (degrees)", "Top speed (degrees/s)"],
              [["J1", "Base turn", "-165 to 165", "250"], ["J2", "Shoulder", "-110 to 110", "250"],
               ["J3", "Elbow", "-110 to 70", "250"], ["J4", "Forearm roll", "-160 to 160", "320"],
               ["J5", "Wrist bend", "-120 to 120", "320"], ["J6", "Flange roll", "-360 to 360", "420"]])),
            ("Degrees and radians",
             ["People talk in degrees. Maths in Python works in radians: a full turn is 2 pi radians, so 180 degrees "
              "is pi (3.14159) and 1 degree is about 0.01745 radians. `math.sin`, `math.cos` and `math.atan2` all "
              "use radians.",
              "Use `math.radians(d)` to go from degrees to radians, and `math.degrees(r)` to come back."],
             "import math\nprint(math.radians(90))       # 1.5707963267948966\nprint(math.degrees(math.pi))  # 180.0"),
            ("The flat two-link arm",
             ["Look at the arm from the side and forget the wrist for now. You see two links: L1 from the shoulder "
              "to the elbow, and L2 from the elbow to the wrist. a1 is the shoulder angle, measured from the level. "
              "a2 is the elbow angle, measured from link 1's direction, not from the level.",
              "The elbow is at (L1 cos a1, L1 sin a1). From the elbow, link 2 points at angle a1 + a2 from the "
              "level. Add its piece and you have the tool:"],
             "x = L1 * cos(a1) + L2 * cos(a1 + a2)\ny = L1 * sin(a1) + L2 * sin(a1 + a2)"),
            ("From flat to 3D",
             ["Now add J1. Seen from above, J1 just turns the flat arm around the base. So work in two steps.",
              "Side view first: the flat formula gives the reach r (how far out the tool is) and the height. Add the "
              "shoulder's height above the floor to the height.",
              "Then the top view: x = r cos(J1) and y = r sin(J1).",
              "Real controllers use a table of four numbers per joint, the Denavit-Hartenberg (DH) parameters, and "
              "multiply one 4 x 4 matrix per joint. The lab's Data tab shows that table. The idea is the same as "
              "yours: one small step per joint, chained from the base to the tool."],
             None),
        ],
        worked=[
            ("Two-link arm, step by step",
             ["L1 = 200 mm, L2 = 150 mm, a1 = 30 degrees, a2 = 45 degrees.",
              "Elbow: x = 200 cos 30 = 200 x 0.866 = 173.2; y = 200 sin 30 = 200 x 0.5 = 100.0.",
              "Link 2 points at 30 + 45 = 75 degrees. It adds 150 cos 75 = 38.8 in x and 150 sin 75 = 144.9 in y.",
              "Tool: x = 173.2 + 38.8 = 212.0 mm; y = 100.0 + 144.9 = 244.9 mm."],
             "The tool is at (212.0, 244.9) mm."),
            ("A 3D arm, step by step",
             ["Shoulder 290 mm above the floor, L1 = 270, L2 = 300. Shoulder 40 degrees, elbow -30 degrees, J1 "
              "60 degrees.",
              "Side view: link 2 points at 40 - 30 = 10 degrees. r = 270 cos 40 + 300 cos 10 = 206.8 + 295.4 = "
              "502.3 mm.",
              "Height: 290 + 270 sin 40 + 300 sin 10 = 290 + 173.6 + 52.1 = 515.6 mm.",
              "Top view: x = 502.3 cos 60 = 251.1; y = 502.3 sin 60 = 435.0."],
             "The tool is at (251.1, 435.0, 515.6) mm."),
        ],
        figs=["arm6", "twolink", "topside"],
        industry=[
            "Every controller shows the TCP position next to the joint angles, live. On an ABB FlexPendant it is the "
            "Jogging window; on a KUKA smartPAD, Actual position; on a UR pendant, the Move tab. All of them are "
            "forward kinematics.",
            "Joint values have their own data type: ABB jointtarget, KUKA E6AXIS, FANUC joint points, and URScript a "
            "list of six numbers in radians. A move to joint values never needs inverse kinematics, which makes it "
            "the safest way to send a robot home.",
        ],
        tryit=["Set a2 = 0 in the two-link task. Where is the tool? (The arm is straight: 350 cos 30.)",
               "In the lab, jog only J1 and watch x and y. Does the distance from the base, sqrt(x*x + y*y), change?",
               "Turn on Frames and jog J2. Which coloured axis does it turn about?"],
        check=[("Which joints decide where the wrist is?", "J1, J2 and J3."),
               ("How many radians is 90 degrees?", "pi / 2, about 1.571."),
               ("In the flat arm, at what angle from the level does link 2 point?", "a1 + a2."),
               ("Does a move to joint values need inverse kinematics?",
                "No. The joints are given, so the controller just turns them.")],
        mistakes=["Passing degrees to `math.cos`. Always use `math.radians` first.",
                  "Measuring a2 from the level instead of from link 1.",
                  "Forgetting the shoulder's height above the floor in 3D."],
        hints=["Loop over the list, use `math.radians(a)` and format with `:.3f`.",
               "`zip(q, limits)` pairs each angle with its (min, max). Count the joints outside in a variable.",
               "Turn both angles into radians first, and use `a1 + a2` for the second link.",
               "The side view gives r and the height; add 290 to the height. Then x = r cos(J1) and y = r sin(J1)."],
    ),
    # ================================================================================================ week 3
    dict(
        intro=[
            "Most of the time you know where the tool must go, not the joint angles. Inverse kinematics (IK) works "
            "backwards: from a point to the angles. It is harder than forward kinematics, and it brings three "
            "surprises. Some points can't be reached. Some can be reached in more than one way. And near some poses "
            "the maths breaks down.",
        ],
        sections=[
            ("The reach ring",
             ["Take the flat arm with L1 = 200 and L2 = 150. Stretch it out straight: the tool is 350 mm (L1 + L2) "
              "from the shoulder. Fold it back on itself: 50 mm (L1 - L2). Every point the tool can reach lies "
              "between those two circles: a ring.",
              "So the first check is just the distance, d = sqrt(x*x + y*y), which is `math.hypot(x, y)` in Python. "
              "Over 350: too far. Under 50: too close. Anything else can be reached, if the joint limits allow it."],
             None),
            ("The cosine rule finds the elbow",
             ["Draw the triangle shoulder, elbow, tool. Its sides are L1, L2 and d. The cosine rule from school links "
              "them, and gives the elbow angle a2 straight away:"],
             "cos_a2 = (x*x + y*y - L1*L1 - L2*L2) / (2 * L1 * L2)\na2 = acos(cos_a2)"),
            ("Then the shoulder",
             ["The direction from the shoulder to the point is atan2(y, x). But link 1 doesn't point straight at "
              "the point: the bent elbow takes link 2 away from that line. The extra angle is atan2(L2 sin a2, "
              "L1 + L2 cos a2). Take it away:",
              "Use `math.atan2(y, x)`, never `math.atan(y / x)`. atan2 picks the right quarter of the circle and "
              "doesn't divide by zero when x is 0."],
             "a1 = atan2(y, x) - atan2(L2 * sin(a2), L1 + L2 * cos(a2))"),
            ("Two answers: elbow up and elbow down",
             ["acos gives one angle, but cos(a2) is the same as cos(-a2). So -a2 is an answer too, with its own a1. "
              "One solution has the elbow below the line from shoulder to tool (elbow down), the other has it above "
              "(elbow up). Both put the tool in exactly the same place.",
              "A 6-axis arm has more choices: shoulder front or back, elbow up or down, wrist flipped or not. That is "
              "up to 8 solutions for one pose, before joint limits rule some out. The controller must pick one, so "
              "real robot points also store a configuration (ABB confdata; FANUC config like N U T; KUKA Status and "
              "Turn). That way the arm arrives the same way every time."],
             None),
            ("Always check your answer",
             ["A good habit from industry: after IK, run forward kinematics on the answer. If it doesn't come back to "
              "the point you asked for, something is wrong. This week's third task does exactly that."],
             None),
            ("Singularities",
             ["Near some poses, the arm loses a direction it can move in. Fully stretched is one: it can't go further "
              "out, whatever the joints do. Another is the wrist singularity: with J5 at 0 degrees, J4 and J6 line "
              "up and fight over the same turn.",
              "Near a singularity, a small straight-line move needs huge joint speeds. The controller stops with a "
              "message like 'close to singularity'. The fix: move the point a little, tilt the tool a few degrees, "
              "or use MoveJ for that move."],
             None),
        ],
        worked=[
            ("IK for (250, 150), step by step",
             ["d = hypot(250, 150) = 291.5 mm. It is between 50 and 350, so the point can be reached.",
              "cos(a2) = (62500 + 22500 - 40000 - 22500) / (2 x 200 x 150) = 22500 / 60000 = 0.375.",
              "a2 = acos(0.375) = 68.0 degrees (elbow down), or -68.0 degrees (elbow up).",
              "Direction to the point: atan2(150, 250) = 31.0 degrees.",
              "Elbow down: the extra angle is atan2(150 sin 68, 200 + 150 cos 68) = atan2(139.1, 256.3) = 28.5. "
              "So a1 = 31.0 - 28.5 = 2.5 degrees.",
              "Elbow up: the extra angle is -28.5, so a1 = 31.0 + 28.5 = 59.5 degrees.",
              "Check elbow down: 200 cos 2.5 + 150 cos 70.5 = 199.8 + 50.2, about 250. With all the decimals kept, "
              "it is 250.0."],
             "Two answers: (a1, a2) = (2.5, 68.0) and (59.5, -68.0)."),
        ],
        figs=["reach", "elbows"],
        industry=[
            "You never write IK yourself on a factory robot: the controller does it. But you meet its results every "
            "day: 'position out of reach', 'joint out of range', 'close to singularity', or an arm that suddenly "
            "swings its wrist half a turn round. Knowing IK tells you why.",
            "In ROS 2, IK is a plug-in to MoveIt (KDL, TRAC-IK, or the robot maker's own). MoveIt also checks the "
            "answer for collisions, which the simple formula here doesn't.",
        ],
        tryit=["Find a point exactly 50 mm from the shoulder. How many solutions does it have?",
               "Make L1 = L2 = 200. What is the smallest reach now?",
               "In the lab, press Show IK solutions at a few points. Where do you get the most solutions?"],
        check=[("What is the reach ring of an arm with L1 = 300 and L2 = 200?", "From 100 mm to 500 mm."),
               ("Why use atan2 instead of atan?",
                "It finds the right quarter of the circle and still works when x is 0."),
               ("How many solutions does the flat arm usually have?", "Two: elbow up and elbow down."),
               ("What is a singularity?",
                "A pose where the arm loses a direction of motion, so small moves need huge joint speeds.")],
        mistakes=["Using `math.atan(y / x)`: the wrong quarter when x is negative, and a crash when x is 0.",
                  "Taking acos of a number above 1, which means the point is out of reach. Python stops with 'math "
                  "domain error'. Check the reach first.",
                  "Mixing up which solution is elbow up. Draw it."],
        hints=["`d = math.hypot(x, y)`. Check too far first, then too close, else in reach.",
               "Put the numbers in the formula and print it with `:.3f`, then `math.degrees(math.acos(c))`.",
               "Loop over two (name, a2) pairs. Inside the loop, find a1, then run forward kinematics on a1 and a2."],
    ),
    # ================================================================================================ week 4
    dict(
        intro=[
            "A robot program is mostly moves. Industrial languages give you two main kinds, and choosing between "
            "them is the first real skill of a robot programmer. The second is knowing how long a move takes.",
        ],
        sections=[
            ("MoveJ: the joint move",
             ["MoveJ turns every joint from its start angle to its end angle, so that all joints start and stop "
              "together. It is the fastest way between two points, and it can't fail half way because of a "
              "singularity. But the TCP's path is a curve, and it isn't easy to tell where it goes.",
              "Use MoveJ for big moves in free air: from home to above the part, from one machine to another."],
             None),
            ("MoveL: the linear move",
             ["MoveL moves the TCP in a straight line, and turns the tool smoothly from its start direction to its end "
              "direction. The controller solves IK for every small step on the line. It is slower, and it can fail "
              "half way (out of reach, singularity) even if both ends are fine.",
              "Use MoveL whenever the tool is near the work: going down to pick a part, inserting, welding, drawing, "
              "gluing."],
             None),
            ("The parts of a move line",
             ["Every move line in RAPID has the same parts. Learn them once and you can read any program:"],
             ("table", ["Part", "Example", "Meaning"],
              [["Instruction", "MoveL", "Linear move (MoveJ for a joint move)"],
               ["Target", "p20", "Where the TCP should go"],
               ["Speed data", "v200", "TCP speed: 200 mm/s"],
               ["Zone data", "fine", "Stop exactly at the point (zones come in week 6)"],
               ["Tool", "tool1", "Which tool's TCP is moved (week 5)"],
               ["Work object", "\\WObj:=table", "Optional: the frame the point is in (week 5)"]])),
            ("Speed data and the slowest joint",
             ["v100 means the TCP moves at 100 mm/s. RAPID has v5 up to v7000, and vmax for as fast as possible.",
              "In a MoveJ the joints' own top speeds usually set the time. The controller finds the joint that needs "
              "the longest at its top speed, then slows all the others so they arrive together. The slowest joint "
              "sets the pace. A MoveJ that turns the base 90 degrees takes longer than one that bends the wrist 90 "
              "degrees, because J1's top speed is lower."],
             None),
            ("Speed up, cruise, slow down",
             ["No motor goes from 0 to full speed at once. The controller plans every move in three parts: speed up "
              "at a set acceleration, cruise at the set speed, slow down. Draw speed against time and you get a "
              "trapezoid.",
              "Time to reach speed v at acceleration a: v / a. Distance used to speed up: v x v / (2a), and the same "
              "again to slow down. If the move is long enough (at least v x v / a), the time is:"],
             "time = distance / speed + speed / accel"),
            ("Short moves never reach full speed",
             ["If the move is shorter than v x v / a, the robot starts slowing down before it reaches full speed. The "
              "trapezoid loses its flat top and becomes a triangle, and the time is 2 x sqrt(distance / accel).",
              "That is why short moves are slow, and why doubling the speed never halves the cycle time."],
             "time = 2 * sqrt(distance / accel)"),
        ],
        worked=[
            ("A 400 mm move at v200",
             ["Speed v = 200 mm/s, acceleration a = 1000 mm/s2.",
              "Time to reach speed: 200 / 1000 = 0.2 s. Distance used: 200 x 200 / (2 x 1000) = 20 mm. Slowing "
              "down is the same.",
              "Long enough? It needs 200 x 200 / 1000 = 40 mm, and 400 is more. Yes.",
              "Cruise: 400 - 20 - 20 = 360 mm at 200 mm/s = 1.8 s.",
              "Total: 0.2 + 1.8 + 0.2 = 2.2 s. The formula gives the same: 400 / 200 + 200 / 1000 = 2.2 s."],
             "2.2 s."),
            ("A 30 mm move at v200",
             ["30 mm is less than 40 mm, so the move is a triangle.",
              "Time = 2 x sqrt(30 / 1000) = 2 x 0.173 = 0.35 s.",
              "Top speed reached: only sqrt(30 x 1000) = 173 mm/s."],
             "0.35 s, and it never reaches 200 mm/s."),
        ],
        figs=["paths", "trapezoid"],
        industry=[
            "Same ideas, different words: KUKA's PTP is MoveJ and LIN is MoveL; FANUC has J and L; UR has movej and "
            "movel. ABB and FANUC give the speed in mm/s; KUKA and UR use m/s, so 0.25 means 250 mm/s.",
            "Real controllers use smoother profiles than a trapezoid: they also limit jerk, the change of "
            "acceleration, so the arm doesn't shake. The trapezoid is still a good first estimate, and robot "
            "simulators agree with it within a few percent.",
        ],
        tryit=["Run Mission 4's square at v100 and at v1000. Is the second one ten times faster? Why not?",
               "Use MoveJ for the move down onto the paper. What does the trace show?",
               "Work out the shortest move that reaches v1000 with an acceleration of 3000 mm/s2."],
        check=[("When should you use MoveL?", "Whenever the tool is near the work: picking, inserting, drawing."),
               ("What does v300 mean?", "TCP speed 300 mm/s."),
               ("Why are short moves slow?",
                "They never reach full speed: they spend all their time speeding up and slowing down."),
               ("In a MoveJ, which joint sets the time?", "The one that needs the longest at its own top speed.")],
        mistakes=["Using MoveJ for the last few cm down to a part: the TCP swings in on a curve and hits it.",
                  "Expecting twice the speed to halve the cycle time.",
                  "Mixing mm/s (ABB, FANUC) with m/s (KUKA, UR)."],
        hints=["One line: `t = distance / speed + speed / accel`, printed with `:.1f`.",
               "Compare `d >= speed * speed / accel` to choose the formula, and print with `:.2f`.",
               "Make a list of times with zip, then use `max(times)`, and `times.index(max(times)) + 1` for the "
               "joint number. `\", \".join(...)` puts them on one line.",
               "The speed in m/s is `speed / 1000`. `point.upper()` gives P20."],
    ),
    # ================================================================================================ week 5
    dict(
        intro=[
            "A point like [400, 0, 120] means nothing on its own. 400 mm from what? In which direction? Which part of "
            "the tool goes there? Frames answer those questions. Getting frames right is what makes a robot program "
            "easy to fix when the real world changes, and in a factory it changes all the time.",
        ],
        sections=[
            ("A frame is a place and three directions",
             ["A frame (coordinate system) is an origin point plus three axes, X, Y and Z, at right angles to each "
              "other. They follow the right-hand rule: point your right thumb along X and your first finger along "
              "Y; your middle finger shows Z.",
              "Every robot has a few frames you must know:"],
             ("table", ["Frame", "Where it is", "Used for"],
              [["World", "On the floor of the cell", "Placing several robots and machines in one cell"],
               ["Base", "At the robot's foot: Z up, X forward", "The robot's own maths"],
               ["Tool (tooldata)", "At the TCP, Z pointing out of the tool", "Tool jogging, and what every move moves"],
               ["Work object (wobjdata)", "On the table or fixture", "Points that stay right when the fixture moves"]])),
            ("The tool frame and the TCP",
             ["With no tool, the robot moves tool0: the centre of the flange. Bolt on a gripper 110 mm long, and the "
              "useful point is 110 mm further out along the flange's Z axis. Tell the controller with tooldata, and "
              "every move, every jog and every position on the pendant now means the gripper's fingertips.",
              "Tool data also holds the tool's mass and centre of gravity. The controller needs them to use the "
              "right motor torque. The arm lab's Payload lesson shows what happens when they are wrong."],
             "PERS tooldata gripper := [TRUE, [[0, 0, 110], [1, 0, 0, 0]], [0.2, [0, 0, 50], [1, 0, 0, 0], 0, 0, 0]];\n"
             "!   TCP 110 mm out along Z, not turned;  mass 0.2 kg, centre of gravity 50 mm out"),
            ("Measuring a TCP",
             ["You don't always know a tool's exact length, especially a bent welding torch. Programmers use the "
              "4-point method: touch one fixed sharp tip with the TCP from four very different angles. Only one "
              "point on the tool stays in the same place in all four, and the controller solves for it. The lab's "
              "Frames tab has this as an exercise."],
             None),
            ("The work-object frame",
             ["Teach your points in a work object on the fixture, not in the base frame. If someone moves the "
              "fixture, you re-measure the work object (three points: its origin, a point on its X axis, a point "
              "towards Y), and every point in the program follows. One change instead of fifty.",
              "It also lets one program run on two identical fixtures: the same points, two work objects."],
             "PERS wobjdata table := [FALSE, TRUE, \"\", [[350, -100, 0], [1, 0, 0, 0]], [[0, 0, 0], [1, 0, 0, 0]]];\n"
             "MoveL pPick, v100, fine, gripper \\WObj:=table;   ! pPick is read in table's frame"),
            ("Turning a point from one frame into another",
             ["A work object has its origin at (ox, oy) and is turned by angle a about Z. A point (px, py) in the "
              "work object is, in the base frame:",
              "First turn the point by a, then shift it by the origin. That is all a frame change is. In 3D it's the "
              "same idea with a 3 x 3 turn and a shift, usually written as one 4 x 4 matrix."],
             "x = ox + px * cos(a) - py * sin(a)\ny = oy + px * sin(a) + py * cos(a)"),
            ("Orientation in four numbers",
             ["The second part of a robtarget, like [0, 1, 0, 0], is the tool's direction written as a quaternion "
              "(four numbers). You don't need the maths for this course. Remember two: [1, 0, 0, 0] means not "
              "turned (the tool points up, like the base's Z), and [0, 1, 0, 0] means half a turn about X: the tool "
              "points straight down. When you press Teach, the lab writes the numbers for you."],
             None),
        ],
        worked=[
            ("From work object to base, step by step",
             ["The work object's origin is (350, -100) and it is turned 30 degrees. pPlace = (200, 120) in it.",
              "cos 30 = 0.866 and sin 30 = 0.5.",
              "x = 350 + 200 x 0.866 - 120 x 0.5 = 350 + 173.2 - 60 = 463.2.",
              "y = -100 + 200 x 0.5 + 120 x 0.866 = -100 + 100 + 103.9 = 103.9."],
             "pPlace is at (463.2, 103.9) in the base frame."),
            ("The TCP of a pen",
             ["The flange is at (400, 0, 300), pointing straight down. The pen is 145 mm long.",
              "Straight down means the tool's Z is the base's -Z. So the TCP is 145 mm lower.",
              "z = 300 - 145 = 155."],
             "The pen tip is at (400, 0, 155)."),
        ],
        figs=["frames", "tcp"],
        industry=[
            "ABB: tooldata and wobjdata. KUKA: TOOL_DATA[n] and BASE_DATA[n], chosen with $TOOL and $BASE. FANUC: "
            "UTOOL[n] and UFRAME[n], chosen with UTOOL_NUM and UFRAME_NUM. UR: set_tcp() and features (plane, point, "
            "line). ROS 2: just more named frames in the TF tree (week 8).",
            "Factories re-measure work objects after every fixture change, every crash and every new pallet type. It "
            "takes five minutes, instead of re-teaching a hundred points.",
        ],
        tryit=["Teach a point with the gripper, then change the tool to tool0 and run. Where does the flange go now?",
               "Turn the work object 90 degrees. Where does the point (100, 0) end up in the base frame?",
               "Do the 4-point TCP calibration in the Frames tab with a tool whose length you don't know."],
        check=[("What is tool0?", "The centre of the flange, with no tool."),
               ("Why teach points in a work object?",
                "If the fixture moves, you re-measure one frame and every point follows."),
               ("What does the orientation [0, 1, 0, 0] mean?", "Half a turn about X: the tool points straight down."),
               ("A work object is at (100, 50), not turned. Where is its point (20, 30) in the base frame?",
                "(120, 80).")],
        mistakes=["Teaching points with one tool and running with another: every point is off by the tool's length.",
                  "Forgetting `\\WObj:=` on a move: the point is read in the base frame instead.",
                  "Shifting the point before turning it. Turn first, then shift."],
        hints=["Unpack the flange into x, y and z; the TCP's height is `z - length`.",
               "Turn the angle into radians, then use the two formulas for each point. Print with `:.1f`.",
               "Add the shift to the origin once. Then each target is the new origin plus the point: no turn, so no "
               "sin or cos."],
    ),
    # ================================================================================================ week 6
    dict(
        intro=[
            "This week your programs start to look like real ones. They round corners to save time, talk to the "
            "gripper and the sensors, and are split into routines you can call again and again.",
        ],
        sections=[
            ("fine or a zone",
             ["With `fine` the robot brakes to zero at the point, settles, and only then starts the next move. You "
              "need that when the tool touches the work: picking, placing, spot welding.",
              "With a zone like z10 the robot doesn't stop. When the TCP comes within 10 mm of the point, it starts "
              "turning towards the next one and rounds the corner. The path no longer passes through the point "
              "itself, but the robot keeps moving, and the cycle gets shorter.",
              "The rule: zones in the air, fine at the work. A bigger zone is faster but cuts the corner more."],
             ("table", ["Zone data", "Corner radius", "Use it for"],
              [["fine", "0: stops at the point", "Pick, place, touch, measure"],
               ["z1, z5", "1 or 5 mm", "Accurate paths that must not stop (gluing)"],
               ["z10, z20", "10 or 20 mm", "Approach and retract points"],
               ["z50 to z200", "50 to 200 mm", "Big moves in free air"]])),
            ("How big can a zone be?",
             ["A zone can't be bigger than about half the move on either side of the corner, because the rounding "
              "has to start and end on those moves. Ask for z50 between two 30 mm moves and the controller shrinks "
              "it to 15 mm. Remember this when the robot does something slightly different from what you wrote."],
             None),
            ("Digital inputs and outputs",
             ["The robot talks to the world through signals. A digital output (DO) is a switch the robot sets: 1 is "
              "on, 0 is off. A digital input (DI) is a switch the robot reads: a sensor, a button, another machine "
              "saying 'ready'.",
              "In the lab, doGrip closes the gripper (1) and opens it (0). diPart is a sensor that is 1 when a part "
              "is waiting on the conveyor. The I/O panel shows them all, live."],
             "SetDO doGrip, 1;     ! close the gripper\nWaitDI diPart, 1;    ! wait here until a part is there\n"
             "WaitTime 0.3;        ! give the fingers time to close"),
            ("Why WaitTime after SetDO",
             ["SetDO takes a millisecond, but a gripper takes 0.2 to 0.5 s to close. If the robot lifts at once, the "
              "part falls out. Real cells either wait a fixed time, or better, wait for a 'gripper closed' sensor "
              "with WaitDI."],
             None),
            ("How a program is built",
             ["A RAPID program is a MODULE. Data (points, tools, work objects) goes at the top, routines (PROC) "
              "below. The routine `main` runs first. Put repeated work in your own routines and call them by name.",
              "FOR, IF and WHILE work like in Python, but with words instead of indents. A line starting with ! is "
              "a comment, and every instruction ends with a semicolon."],
             "PROC main()\n  FOR i FROM 1 TO 3 DO\n    pick_one;\n    IF diReject = 1 THEN\n      drop_reject;\n"
             "    ELSE\n      drop_good;\n    ENDIF\n  ENDFOR\nENDPROC"),
            ("Offs: points from points",
             ["`Offs(p, x, y, z)` is the point p moved by x, y and z mm. Teach one point and work out the rest: the "
              "approach point 80 mm above a part is `Offs(pPick, 0, 0, 80)`, and the third part in a stack of 25 mm "
              "parts goes to `Offs(pStack, 0, 0, 2 * 25)`. Fewer taught points means fewer to fix."],
             None),
        ],
        worked=[
            ("The I/O log, step by step",
             ["The clock starts at 0. WaitDI diPart: the part arrives at 1.5 s, so the clock jumps to 1.5.",
              "SetDO doGrip, 1 takes no time: log '1.5 s doGrip = 1'.",
              "WaitTime 0.3: the clock is now 1.8. SetDO doConveyor, 1: log at 1.8 s.",
              "WaitTime 2.0: the clock is 3.8. SetDO doGrip, 0: log at 3.8 s."],
             "Four log lines, at 1.5, 1.5, 1.8 and 3.8 s."),
            ("How much a zone saves",
             ["A path takes 5.4 s if it never stops. It has 4 corners.",
              "With fine, each corner costs 0.15 s more: 5.4 + 4 x 0.15 = 6.0 s.",
              "With z10 the corners cost nothing: 5.4 s.",
              "Saved: 0.6 s, which is 0.6 / 6.0 = 10%."],
             "10% faster, just by changing fine to z10 in the air."),
        ],
        figs=["zone", "io"],
        industry=[
            "KUKA: zones are C_DIS, C_VEL or C_ORI with $APO; I/O is `$OUT[1] = TRUE` and `WAIT FOR $IN[3]`. FANUC: "
            "CNT0 to CNT100 instead of zones (a percentage, not mm) and FINE to stop; `DO[1]=ON` and `WAIT DI[1]=ON`. "
            "UR: the r= blend radius in metres, and `set_digital_out(0, True)`.",
            "Real cells carry hundreds of signals between the robot, the PLC and the machines over a fieldbus "
            "(PROFINET, EtherNet/IP, EtherCAT). To your program they are still just DIs and DOs.",
        ],
        tryit=["Run the pick routine with z50 on the pick point. What happens to the part?",
               "Make the gripper wait 0.1 s instead of 0.3 s. Does the part stay in?",
               "Add an IF that drops a part in a reject bin when diReject is 1."],
        check=[("Where do you use fine?", "At the work: picking, placing, touching."),
               ("What does `WaitDI diPart, 1;` do?", "Waits until the input diPart is 1."),
               ("Why wait after closing the gripper?", "The fingers need time to close before the robot lifts."),
               ("What is `Offs(p, 0, 0, 80)`?", "The point p, 80 mm higher.")],
        mistakes=["A zone on the pick point: the gripper closes while the robot is still moving.",
                  "Not opening the gripper at the start of the program: the first pick fails.",
                  "WaitDI on a signal that never comes: the program waits forever. Watch the I/O panel."],
        hints=["fine time = path + corners x cost. Saving = fine - path. Percent = saving / fine x 100, with `:.0f`.",
               "For corner i the moves are `moves[i]` and `moves[i + 1]`. Allowed is half the smaller one.",
               "Keep the clock in t. WaitDI sets `t = max(t, part_arrives)`, WaitTime adds, SetDO only prints.",
               "Print the first and last lines outside the loop. Inside, the height is `i * height`."],
    ),
    # ================================================================================================ week 7
    dict(
        intro=[
            "A robot can kill. Its arm moves faster than you can react, and even a small 3 kg robot carries enough "
            "energy to break bones. Every robot programmer shares the responsibility for the people who work near "
            "the cell. This week is about the tools you have: stops, safety zones, speed limits, and knowing how far "
            "a robot travels before it stops. Then we make the cell fast, too.",
        ],
        sections=[
            ("Three kinds of stop",
             ["Emergency stop: the big red button. It brakes the robot and cuts power to the motors. Press it when "
              "something is going wrong. Afterwards you must release the button, reset it and switch the motors on "
              "again.",
              "Protective stop: the controller stops the robot because a safety signal said so: a door opened, a "
              "light curtain was broken, a safety limit was reached. Once the cause is gone, the program can go on.",
              "Fault: the controller found something wrong itself, like a collision or a joint that can't follow. "
              "Read the message, fix the cause, reset.",
              "Safety standards also name stops by category: category 0 cuts power at once; category 1 brakes "
              "under control, then cuts power; category 2 brakes and keeps the power on."],
             ("table", ["Stop", "Who starts it", "What you do after"],
              [["Emergency stop", "A person, with the red button", "Release, reset, motors on, restart"],
               ["Protective stop", "A door, light curtain, scanner or safety limit", "Remove the cause, go on"],
               ["Fault", "The controller: collision, following error", "Read the message, fix, reset"]])),
            ("Safety zones",
             ["Modern controllers have a separate safety computer. It checks the TCP, the tool and every joint against "
              "zones you set: a box the TCP must stay in, a joint range smaller than the normal limit, a no-go box "
              "around a pillar. If the robot would leave the zone, it stops. ABB calls this SafeMove, KUKA "
              "SafeOperation, and FANUC DCS (Dual Check Safety).",
              "These checks work even if your program is wrong. That is the whole point: your program is not a "
              "safety system."],
             None),
            ("Slow down near people",
             ["A safety laser scanner on the floor measures how close a person is. Typical rules: far away, full "
              "speed; in the warning field, reduced speed (250 mm/s is common); in the protective field, stop.",
              "Collaborative robots (cobots) go further: they also limit their own force and power, so a touch "
              "doesn't hurt. Even then, a cobot holding a knife is not safe."],
             None),
            ("Stopping distance",
             ["When the stop signal comes, the robot first takes a moment to react, still moving at full speed. Then "
              "it brakes. The distance it travels is the reaction part plus the braking part:",
              "Look at the braking part: speed x speed. Twice the speed means four times the braking distance. This "
              "distance, plus the time a person takes to walk in, decides how far from the robot the scanner's field "
              "must start."],
             "distance = speed * reaction_time + speed * speed / (2 * deceleration)"),
            ("Cycle time",
             ["Cycle time is the time for one full loop of the program, usually one part. Factories live by it: 5.3 s "
              "per part is 679 parts an hour; 5.0 s is 720.",
              "To cut cycle time: zones in the air, MoveJ where you can, higher speed far from the work, fewer moves, "
              "and do things at the same time (open the gripper while moving away). Measure, don't guess: the lab's "
              "cycle timer shows every cycle."],
             None),
        ],
        worked=[
            ("Stopping from 1000 mm/s",
             ["Reaction: 1000 x 0.05 = 50 mm.", "Braking at 4000 mm/s2: 1000 x 1000 / (2 x 4000) = 125 mm.",
              "Total: 50 + 125 = 175 mm.", "At 250 mm/s: 12.5 + 7.8 = 20.3 mm."],
             "175 mm at full speed, only 20 mm at reduced speed."),
            ("Parts per hour",
             ["The moves add up to 4.7 s and the waits to 0.6 s, so the cycle is 5.3 s.",
              "3600 / 5.3 = 679.2. Only whole parts count."],
             "679 parts per hour."),
        ],
        figs=["safety", "stopping"],
        industry=[
            "The rules come from standards: ISO 10218 for industrial robots and cells, ISO/TS 15066 for collaborative "
            "robots, and ISO 13855 for how far safety devices must be from the danger. A real cell gets a written "
            "risk assessment before it runs.",
            "In a factory, the person who programs the robot is often the one who stands closest to it. Good habits: "
            "T1 for every new program, low override, a hand always near the e-stop, and never trust a program you "
            "haven't run slowly first.",
        ],
        tryit=["Halve the deceleration in the stopping-distance task. How far does the robot go from 1000 mm/s now?",
               "Take 0.5 s off Mission 6's cycle time. What did you change?",
               "In the Safety tab, set J1's range smaller than its normal limit, and jog into it."],
        check=[("What is the difference between an emergency stop and a protective stop?",
                "An e-stop is a person pressing the red button, and power is cut. A protective stop comes from a "
                "safety device or limit, and the robot can go on once the cause is gone."),
               ("Twice the speed gives how much braking distance?", "Four times as much."),
               ("Is your program a safety system?", "No. Safety zones and stops work even if the program is wrong."),
               ("A cycle is 6 s. How many parts per hour?", "600.")],
        mistakes=["Raising the speed to fix the cycle time, when the real time goes in fine points and waits.",
                  "Putting a target right at the edge of a safety zone: the rounded path of a zone can poke outside.",
                  "Testing a new program in Auto."],
        hints=["Use `all()` over the three (value, (lo, hi)) pairs to check every axis at once.",
               "The reaction part plus the braking part, printed with `:.1f`.",
               "Check `> 1000` first, then `>= 500`, else stop.",
               "Round the sum first, then `int(3600 // cycle)` for whole parts."],
    ),
    # ================================================================================================ week 8
    dict(
        intro=[
            "Your last week brings everything together in one cell: a conveyor, a gripper, a stack, I/O, zones, "
            "safety and a cycle-time target. Then you look at the same robot from a very different side: ROS 2, the "
            "open-source robot software used in research labs, startups and more and more factories.",
        ],
        sections=[
            ("Plan before you code",
             ["Real robot programmers draw before they type. For one cycle, write down each point, how you reach it "
              "(MoveJ or MoveL), how fast, fine or zone, and what the gripper does. Then add up the time. Here is "
              "one pick and place:"],
             ("table", ["Step", "Move", "Why"],
              [["Above the part", "MoveJ, v500, z20", "Free air: fast, round the corner"],
               ["Down to the part", "MoveL, v100, fine", "Near the work: straight and exact"],
               ["Close the gripper", "SetDO doGrip, 1; WaitTime 0.3", "Give the fingers time"],
               ["Back up", "MoveL, v200, z10", "Straight out, then blend"],
               ["Above the place", "MoveJ, v500, z20", "Free air again"],
               ["Down to the place", "MoveL, v100, fine", "Exact"],
               ["Open the gripper", "SetDO doGrip, 0; WaitTime 0.3", "Let go"]])),
            ("Approach, work, retract",
             ["Almost every robot task has the same three steps. Approach: a point just above or in front of the "
              "work. Work: the slow, exact moves. Retract: straight back out. Use Offs from the work point for the "
              "approach and the retract, so you only teach one point."],
             None),
            ("Checking a whole cycle",
             ["Add up the move times with the trapezoid rule from week 4, add the waits, and compare with the target. "
              "If it's too slow, look for the biggest piece first. This week's boss task does that for one cycle."],
             None),
            ("ROS 2: nodes and topics",
             ["ROS 2 (Robot Operating System 2) isn't one program. It is many small programs called nodes, each "
              "with one job. A camera node finds parts. A planner node decides where to go. A controller node "
              "drives the motors.",
              "Nodes talk by publishing messages on named topics, like /part_pose or /joint_states. Any node can "
              "subscribe to a topic and get every message on it, without knowing who sent it. That makes ROS systems "
              "easy to grow: add a new node that listens, and nothing else has to change.",
              "This week's third task builds a tiny message bus in Python that works the same way."],
             "bus.subscribe(\"/part_pose\", planner)         # planner gets every part pose\n"
             "bus.publish(\"/part_pose\", (\"red\", 420, 35))   # the camera sends one"),
            ("The TF tree",
             ["In ROS 2 every frame has a name and a parent: world, base_link, link_1 to link_6, tool0, gripper_tcp, "
              "table, part. The TF library keeps the transform from each frame to its parent, and can give you any "
              "frame in any other frame by walking the tree. It is exactly what you did in week 5, chained.",
              "To find the part in world: start at part, turn and shift it into table, then into base_link, then "
              "into world."],
             None),
            ("MoveIt",
             ["MoveIt is the ROS 2 toolbox for arms. You give it a goal (a pose or joint values); it solves IK, plans "
              "a path that avoids collisions, and times it. It is how research robots and many new cobots are "
              "programmed. All its ideas are ones you now know: joint goals, Cartesian (straight-line) paths, speed "
              "scaling, and frames."],
             None),
        ],
        worked=[
            ("A part through the TF tree",
             ["part in table: (200, 120). table in base_link: (350, -100), not turned. So part in base_link: "
              "(550, 20).",
              "base_link in world: (1000, 500), turned 90 degrees. Turning (550, 20) by 90 degrees gives (-20, 550).",
              "Shift by (1000, 500): (980, 1050)."],
             "The part is at (980, 1050) in world."),
            ("One move of the boss task",
             ["The first move is 450 mm at v500, with an acceleration of 1000 mm/s2.",
              "It needs 500 x 500 / 1000 = 250 mm to reach full speed, and 450 is more: a trapezoid.",
              "Time = 450 / 500 + 500 / 1000 = 0.9 + 0.5 = 1.4 s."],
             "1.4 s. Do the same for every move, then add the two gripper waits."),
        ],
        figs=["cell_plan", "nodes", "tf"],
        industry=[
            "Most factory robots today run their maker's language (RAPID, KRL, TP, URScript), often started by a PLC. "
            "ROS 2 is common in research, warehouse robots, mobile arms and new startups, and the big makers now "
            "ship ROS 2 drivers. Knowing both is a real advantage in a job interview.",
            "Where to go next: the ROS 2 tutorials at docs.ros.org, the MoveIt tutorials, and your robot maker's "
            "simulator: ABB RobotStudio, KUKA.Sim, FANUC ROBOGUIDE, or URSim from Universal Robots, which is free.",
        ],
        tryit=["Make the stack 5 parts high. What else must change in the program?",
               "Add a reject chute: if diReject is 1, drop the part there instead.",
               "In the ROS view, stop the camera node. Which nodes stop getting messages?"],
        check=[("What are the three steps of most robot tasks?", "Approach, work, retract."),
               ("What is a ROS 2 topic?", "A named channel that nodes publish messages on and subscribe to."),
               ("What does the TF tree keep?", "Each frame's transform to its parent, so any frame can be found in "
                                               "any other."),
               ("What does MoveIt do?", "Solves IK, plans collision-free paths and times them, for an arm.")],
        mistakes=["Coding before planning: you end up with twice the moves.",
                  "A zone on the place point: the part lands in the wrong spot.",
                  "In the TF task, shifting before turning."],
        hints=["One loop over the parts; inside it, the comment line and seven move or I/O lines. Copy the format "
               "exactly, spaces and semicolons included.",
               "Write `move_time(d, v)` with the rule from week 4, add it up over the moves, then add 2 x 0.3.",
               "subscribe: `self.subs.setdefault(topic, []).append(fn)`. publish: loop over "
               "`self.subs.get(topic, [])` and call each fn.",
               "Start at part with x = y = 0. At each step turn (x, y) by the link's angle, add the link's x and y, "
               "and move to the parent."],
    ),
]


# ==================================================================================================== back matter
COMMANDS = [
    ("MoveJ p, v500, z20, tool;", "Joint move: fastest, curved path. For free air."),
    ("MoveL p, v200, fine, tool;", "Linear move: the TCP goes in a straight line. Near the work."),
    ("MoveAbsJ j, v500, fine, tool;", "Move to joint angles (a jointtarget). No IK needed."),
    ("... \\WObj:=table", "Add to a move: the point is in the work object table."),
    ("Offs(p, x, y, z)", "The point p moved by x, y and z mm."),
    ("CONST robtarget p := [[x, y, z], [q1, q2, q3, q4]];", "A point: position in mm and orientation. Teach writes it."),
    ("CONST jointtarget j := [[j1, ..., j6], [9E9, ...]];", "Six joint angles in degrees."),
    ("PERS tooldata t := [...];", "A tool: its TCP, mass and centre of gravity."),
    ("PERS wobjdata w := [...];", "A work object: a frame on the fixture."),
    ("SetDO doGrip, 1;", "Set a digital output (1 on, 0 off)."),
    ("WaitDI diPart, 1;", "Wait until a digital input is 1."),
    ("WaitTime 0.3;", "Wait 0.3 seconds."),
    ("TPWrite \"text\";", "Print on the pendant (the Output box)."),
    ("CRobT()", "Where the TCP is now, as a robtarget."),
    ("PROC name() ... ENDPROC", "A routine. main runs first. Call others by name: pick_one;"),
    ("FOR i FROM 1 TO 3 DO ... ENDFOR", "Repeat with a counter."),
    ("IF a = 1 THEN ... ELSE ... ENDIF", "Choose."),
    ("WHILE a < 3 DO ... ENDWHILE", "Repeat while something is true."),
    ("! comment", "Not run. Explain your program."),
]

SPEED_ZONE = [
    ("Speed data", "v5, v10, v50, v100, v200, v300, v500, v1000, v2000, vmax: TCP speed in mm/s"),
    ("Zone data", "fine (stop at the point), z1, z5, z10, z20, z50, z100, z200: corner radius in mm"),
    ("Tools", "tool0 (the flange), gripper (110 mm), pen (145 mm)"),
    ("Signals", "doGrip, doConveyor (outputs); diPart, diReject (inputs)"),
]

LANG = [
    ("Joint move", "MoveJ p1, v500, z10, tool1;", "PTP P1 C_PTP", "J P[1] 50% CNT10", "movej(q, a=1.4, v=1.05)",
     "set joint goal, then plan() and execute()"),
    ("Straight move", "MoveL p2, v200, fine, tool1;", "LIN P2", "L P[2] 200mm/sec FINE", "movel(p, a=1.2, v=0.25)",
     "compute_cartesian_path(waypoints)"),
    ("A point", "robtarget: mm + quaternion", "E6POS: X Y Z A B C", "P[n], taught", "p[x, y, z, rx, ry, rz] (m, rad)",
     "geometry_msgs/Pose"),
    ("Speed", "v200 (mm/s)", "$VEL.CP = 0.2 (m/s)", "200mm/sec or 50%", "v=0.2 (m/s)", "velocity scaling factor"),
    ("Blend", "z10 or fine", "C_DIS with $APO.CDIS", "CNT0 to CNT100, FINE", "r=0.01 (m)", "trajectory timing"),
    ("Tool frame", "tooldata", "$TOOL, TOOL_DATA[n]", "UTOOL[n]", "set_tcp(p)", "a link in the URDF, in TF"),
    ("Work frame", "wobjdata", "$BASE, BASE_DATA[n]", "UFRAME[n]", "features", "a TF frame"),
    ("Output on", "SetDO do1, 1;", "$OUT[1] = TRUE", "DO[1]=ON", "set_digital_out(1, True)", "a topic or service"),
    ("Wait for input", "WaitDI di1, 1;", "WAIT FOR $IN[1]", "WAIT DI[1]=ON", "while not get_digital_in(1): sync()",
     "subscribe to a topic"),
    ("Where you write it", "FlexPendant, RobotStudio", "smartPAD, WorkVisual", "iPendant (menus)",
     "PolyScope, or a script", "Python or C++ on Linux"),
]

GLOSSARY = [
    ("industrial robot", "শিল্প রোবট", "a programmable arm that does factory work"),
    ("joint", "জয়েন্ট", "a part of the arm that turns; the arm has six"),
    ("link", "লিংক", "the solid piece between two joints"),
    ("controller", "কন্ট্রোলার", "the robot's computer and motor drives"),
    ("teach pendant", "টিচ পেনড্যান্ট", "the hand-held tablet used to jog and teach"),
    ("jog", "জগ করা", "move the robot by hand with buttons"),
    ("enabling device", "এনেবলিং ডিভাইস", "the 3-position switch you hold to move in T1"),
    ("tool centre point (TCP)", "টুল সেন্টার পয়েন্ট", "the point of the tool that does the work"),
    ("flange", "ফ্ল্যাঞ্জ", "the plate at the end of the arm where tools are bolted"),
    ("frame", "ফ্রেম (স্থানাঙ্ক ব্যবস্থা)", "an origin and three axes"),
    ("work object", "ওয়ার্ক অবজেক্ট", "a frame on the fixture"),
    ("forward kinematics", "ফরওয়ার্ড কাইনেমেটিক্স", "from joint angles to the tool's position"),
    ("inverse kinematics", "ইনভার্স কাইনেমেটিক্স", "from a position to the joint angles"),
    ("reach", "নাগাল", "how far the arm can get"),
    ("joint limit", "জয়েন্টের সীমা", "the furthest a joint may turn"),
    ("singularity", "সিঙ্গুলারিটি", "a pose where the arm loses a direction of motion"),
    ("speed", "গতি", "how fast, in mm/s"),
    ("acceleration", "ত্বরণ", "how fast the speed changes, in mm/s2"),
    ("path", "গতিপথ", "the line the TCP follows"),
    ("zone (blending)", "জোন (কোণ মসৃণ করা)", "rounding a corner instead of stopping"),
    ("input / output (I/O)", "ইনপুট / আউটপুট", "signals the robot reads and sets"),
    ("signal", "সিগন্যাল", "an on/off message between machines"),
    ("gripper", "গ্রিপার", "the tool that holds parts"),
    ("sensor", "সেন্সর", "measures something, like a part being there"),
    ("emergency stop", "জরুরি থামার বোতাম", "the red button that stops the robot"),
    ("protective stop", "সুরক্ষা থামা", "a stop made by a safety device or limit"),
    ("safety zone", "নিরাপত্তা এলাকা", "where the robot is allowed to go"),
    ("cycle time", "সাইকেল টাইম (এক চক্রের সময়)", "time for one full loop of the program"),
    ("payload", "পে-লোড (বহন করা ভার)", "the mass the robot carries"),
    ("degree / radian", "ডিগ্রি / রেডিয়ান", "two units for angles; 180 degrees = pi radians"),
    ("routine", "রুটিন", "a named part of a program (PROC)"),
    ("node / topic", "নোড / টপিক", "a ROS 2 program / the channel nodes talk on"),
]

SAFETY_RULES = [
    "In the lab, a crash costs nothing. Use that: try things, break things, read the messages.",
    "With a real robot, never stand inside the fence unless the robot is in T1 and you hold the enabling device.",
    "Run every new or changed program in T1 first, at 10 to 25% override, and watch every move.",
    "Keep one hand near the emergency stop while the robot moves near you.",
    "Never reach into a cell because the robot 'is waiting'. A waiting robot may be waiting for you.",
    "Never switch off or bypass a safety device, a door switch or a light curtain, even 'just for a minute'.",
    "Know your stopping distance. Stay further away than that, plus a margin.",
    "Tell someone before you start the robot, and switch it off when you leave.",
]

CLASS_PLAN = [
    ("0-10", "Warm-up", "Two students show last week's mission. One question on the board from last week's tasks."),
    ("10-30", "New idea", "Teach the chapter's idea with a live demo in the arm lab (share your screen). Work one "
                          "worked example on the board."),
    ("30-55", "Run the mission", "Students run the week's mission. Early finishers help others or try a Try this."),
    ("55-70", "First task", "Do the first graded task together; students start the second."),
    ("70-75", "Wrap up", "Three Check yourself questions. Homework: finish the week's graded tasks."),
]

TEACHER_NOTES = [
    "Show the stop messages on purpose: jog into a limit, open the door in Auto. Make students read each one aloud.",
    "Have students hold their own arm out: shoulder, elbow, wrist. Then draw the two-link arm over a photo of it.",
    "Show both elbow solutions on the board with a compass and ruler, then in the lab with Show IK solutions.",
    "Draw the trapezoid on the board and ask: how long for half the distance? (Not half the time.)",
    "Move the fixture in the lab without telling the class, then ask why the program missed.",
    "Act out the I/O sequence: one student is the gripper, one the sensor, one the robot reading the program.",
    "Measure the stopping distance in the lab with E-stop at two speeds. Compare with the formula.",
    "Let groups present their cell plan (the table) before they code. Time the best cycle in class.",
]
