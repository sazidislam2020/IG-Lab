"""The eight chapters of the Industrial Drone Programming guide book.

Each chapter: intro paragraphs, concept sections (heading, paragraphs, optional code, optional figure),
a worked example, an "In industry" box, the lab mission walkthrough, try-this ideas, check-yourself questions
(answers go to the back), common mistakes and one hint per graded task. Text uses `backticks` for code.
"""

CH = [
    # ------------------------------------------------------------------ 1
    dict(
        mission="tello_first",
        intro=[
            "In the Drone Coding course you wrote `forward(100)` and the drone flew 100 cm. That is a real way to "
            "program a drone: classroom drones such as the Tello work almost exactly like that. But a delivery "
            "drone, a farm-spraying drone or a survey drone is programmed in a different way. This course takes "
            "you from one to the other, step by step.",
            "This week we look at who really flies a drone, and we send our first commands in the Tello SDK: the "
            "plain text language of the Tello drone.",
        ],
        sections=[
            ("Who flies the drone?",
             ["A drone has layers, like a company. At the bottom, the motors spin the propellers. Just above them, "
              "the flight controller runs fast control loops: it reads the gyroscope and accelerometer hundreds of "
              "times a second and changes each motor's speed so the drone stays level. Without this layer a "
              "quadcopter would flip over in less than a second.",
              "Above that sits the autopilot software, such as PX4 or ArduPilot. It knows flight modes (hold, "
              "position, mission, return to launch) and safety rules (geofence, low battery). It turns \"fly north "
              "at 1 m/s\" into the tilt the flight controller must hold.",
              "Your program is the top layer. It decides the mission: where to go, when to drop a parcel, when to "
              "come home. It talks to the autopilot through an SDK (software development kit), and it sends "
              "commands only a few times a second. You never set motor speeds yourself."],
             None, "stack"),
            ("Why forward(100) waits",
             ["In the kids' lab, `forward(100)` waits until the drone arrives, then the next line runs. This is "
              "called blocking code. It is easy to read, and it is fine for a classroom drone.",
              "A real autopilot program cannot just wait. While the drone flies, the program must also read the "
              "battery, listen for errors, watch a camera and keep sending setpoints. In weeks 4 to 8 you will learn "
              "async Python, which does all of this at once. This week and next, we stay with simple commands, but "
              "real ones."], None, None),
            ("The Tello SDK: text over Wi-Fi",
             ["The Tello drone makes its own Wi-Fi network. A laptop joins it, then sends short text messages to the "
              "drone's address, `192.168.10.1`, on port `8889`. The messages travel by UDP: a simple way to send a "
              "packet without setting up a connection first. For each command the drone sends back a reply: `ok` "
              "or `error`, or a number for questions such as `battery?`.",
              "The first command must be `command`. It switches the drone into SDK mode. Then `takeoff`, "
              "`forward 100`, `cw 90` (turn clockwise 90 degrees), `land` and so on. The drone also streams its state "
              "(height, battery, speed) ten times a second to port `8890`."],
             None, "udp"),
            ("The lab's Tello mode",
             ["In the virtual drone lab, Tello mode gives you one function: `send(text)`. It sends the command to the "
              "simulated Tello and returns its reply as text. The drone in the lab follows the real Tello rules: the "
              "same commands, the same limits and the same replies. So a program that works in the lab will work on "
              "a real Tello later, if your school ever buys one. That step is optional: this course needs no "
              "hardware."],
             'reply = send("command")\nprint(reply)          # ok\nprint(send("takeoff"))  # ok\n'
             'print(send("forward 600"))  # error: more than 500 cm\nprint(send("battery?"))  # for example 87\n'
             'print(send("land"))', None),
            ("Units and limits",
             ["The Tello SDK uses centimetres and degrees. A move (`up`, `down`, `left`, `right`, `forward`, `back`) "
              "must be from 20 to 500 cm. A turn (`cw`, `ccw`) is from 1 to 360 degrees. `speed x` sets the flying "
              "speed from 10 to 100 cm/s. A command outside its range gets the reply `error`, and the drone does not "
              "move.",
              "One more rule: if a Tello hears no command for 15 seconds, it lands by itself. This is a simple "
              "safety feature. Real autopilots have many more, and you will program some of them in week 7."],
             None, None),
        ],
        worked=("Worked example: kids' program to Tello commands",
                ["Take the kids' program `takeoff()`, `forward(100)`, `turn_right(90)`, `up(50)`, `land()`.",
                 "`takeoff()` and `land()` keep their names: `takeoff`, `land`.",
                 "`forward(100)` becomes `forward 100`: the name, a space, the number. Same for `up 50`.",
                 "`turn_right(90)` becomes `cw 90`, clockwise. `turn_left` would become `ccw`.",
                 "Add `command` at the very start, or the real drone ignores everything.",
                 "Check every number: 100 and 50 are between 20 and 500, and 90 is between 1 and 360. All good."],
                "command\ntakeoff\nforward 100\ncw 90\nup 50\nland"),
        industry=["The Tello is made by Ryze Tech with flight technology from DJI. Its SDK is used in schools "
                  "around the world because it is so simple. Larger DJI drones are programmed with DJI's own SDKs "
                  "(Mobile SDK, Onboard SDK). Open drones in research, delivery and farming usually run PX4 or "
                  "ArduPilot, programmed with MAVLink, MAVSDK or ROS 2. You meet those from week 3."],
        walk=["Open Robot Lab, then Drone. At the top, switch the mode to Tello.",
              "Open Missions and choose Mission 1: First Tello flight.",
              "Write a list of commands: `command`, `takeoff`, `forward 100`, `cw 180`, `forward 100`, `cw 180`, `land`.",
              "Send them in a loop with `send()`, and print each command and its reply.",
              "If a reply is not `ok`, send `land` and stop the loop.",
              "At the end, print the battery with `send(\"battery?\")`. The mission is done when the drone is back on H."],
        tryit=["Send `forward 10`. What is the reply, and why?",
               "Remove `command` from the start. What happens in the lab?",
               "Send `speed 20`, then fly the same route. How much longer does it take?"],
        check=[("What is the first command a Tello needs?", "`command`, to switch it into SDK mode."),
               ("Which layer keeps the drone level?", "The flight controller, with its fast control loops."),
               ("What does a Tello reply to `up 600`?", "`error`: moves must be 20 to 500 cm."),
               ("What does `cw 90` mean?", "Turn clockwise 90 degrees, seen from above.")],
        mistakes=["Writing `forward(100)` in Tello mode. Tello commands are plain text: `forward 100`.",
                  "Ignoring the reply. An `error` means the drone did not move, so your plan is now wrong.",
                  "Using metres. The Tello SDK uses centimetres."],
        hints=["Loop over the list with `for name, value in program:`. Use `names.get(name, name)`: it gives the "
               "new name if there is one, or keeps the old one.",
               "One `if` with `20 <= cm <= 500` decides ok or error. Print with an f-string.",
               "`sum(route)` adds the list. Time is distance divided by speed."],
    ),
    # ------------------------------------------------------------------ 2
    dict(
        mission="tello_pads",
        intro=[
            "Last week each command moved the drone in one direction. Real missions are made of points: fly to "
            "here, then there. This week you use the Tello's `go` command, pick the shorter way to turn, use "
            "mission pads as landmarks, and write code that stops safely when something goes wrong.",
        ],
        sections=[
            ("go x y z speed: straight to a point",
             ["`go 100 50 80 60` flies in a straight line to a point 100 cm forward, 50 cm left and 80 cm up from "
              "where the drone is now, at 60 cm/s. x is forward, y is left and z is up, just like the kids' lab. "
              "Negative numbers go the other way: `go -100 0 0 50` flies 100 cm back.",
              "Each of x, y and z must be from -500 to 500. And x, y and z can't all be between -20 and 20 at the "
              "same time: the move would be too small. Speed is 10 to 100 cm/s.",
              "Why is `go` better than three separate moves? One straight line is shorter, and the drone does not "
              "stop at the corners. A plan is now a list of points, which is how real missions are written."],
             "plan = [(100, 0, 50), (0, 100, 0), (-100, -100, -50)]\nfor x, y, z in plan:\n"
             '    print(send(f"go {x} {y} {z} 60"))', None),
            ("cw and ccw: the shorter way round",
             ["Compass headings grow clockwise: north is 0, east 90, south 180, west 270. If the drone faces 30 and "
              "must face 300, it could turn clockwise 270 degrees, or anticlockwise 90. The short turn saves time "
              "and battery.",
              "The clockwise turn is `(target - now) % 360`. If that is 180 or less, turn `cw`. If it is more, turn "
              "`ccw` by `360 - cw` instead. When both ways are 180, either is fine; we pick `cw`."],
             None, "turns"),
            ("Mission pads: landmarks on the floor",
             ["The Tello EDU can see special mats called mission pads, numbered `m1` to `m8`, with its downward "
              "camera. After `mon` (mission pad detection on), you can give a `go` command measured from a pad: "
              "`go 0 0 80 40 m1` means \"fly to 80 cm above the centre of pad m1\". This corrects drift: the drone "
              "uses the pad to know exactly where it is.",
              "The lab has mission pads too. In Mission 2 you hop from pad m1 to pad m2."],
             None, "go"),
            ("Check every reply",
             ["A real program must never send the next command after an error. If `forward 600` fails, the drone is "
              "not where your plan thinks it is, and every later command will be wrong. So we wrap `send()` in a "
              "small function that checks the reply and stops the program safely."],
             'def do(cmd):\n    reply = send(cmd)\n    print(cmd, "->", reply)\n    if reply != "ok":\n'
             '        send("land")\n        raise SystemExit("stopped at: " + cmd)\n\ndo("command")\ndo("takeoff")\n'
             'do("go 100 0 50 60")\ndo("land")', None),
            ("Timeouts",
             ["Sometimes a reply never comes: a UDP packet can be lost. A real program waits a few seconds, then "
              "treats a missing reply as an error. The lab's `send()` does this for you and returns `timeout`. Treat "
              "it like `error`."], None, None),
        ],
        worked=("Worked example: the short way from 350 to 20",
                ["The drone faces 350 (just west of north). The target is 20 (just east of north).",
                 "Clockwise turn: `(20 - 350) % 360`. 20 - 350 is -330, and -330 % 360 is 30.",
                 "30 is 180 or less, so turn clockwise: `cw 30`.",
                 "Check: from 350, turning 10 degrees clockwise reaches 0 (north), and 20 more reaches 20. Total 30. Right.",
                 "The other way, anticlockwise, would be 360 - 30 = 330 degrees: much longer."],
                "now, target = 350, 20\ncw = (target - now) % 360   # 30\n"
                'print(f"cw {cw}" if cw <= 180 else f"ccw {360 - cw}")'),
        industry=["Real missions are lists of waypoints. A farm-spraying drone may fly hundreds of waypoints in "
                  "rows across a field; a survey drone flies a \"lawnmower\" pattern so its photos overlap. Ground "
                  "control software such as QGroundControl or Mission Planner creates these lists, and the autopilot "
                  "flies them. Landmarks like mission pads are used indoors, where GPS does not work: warehouses use "
                  "markers on the floor or ceiling, or cameras that track the drone."],
        walk=["Switch the lab to Tello mode and open Mission 2: Mission pad hop.",
              "Pad m1 is under the drone. Pad m2 is 200 cm forward and 100 cm left of m1.",
              "Write the `do()` function from this chapter, so every reply is checked.",
              "Send `command`, `mon` and `takeoff`.",
              "Fly to 80 cm above m1 with a `go ... m1` command, then to m2 using m1's coordinates.",
              "Centre over m2 with `go 0 0 60 30 m2`, then `land`. The mission is done when the drone lands on m2."],
        tryit=["Fly the same hop without mission pads, with a plain `go 200 100 0 50`. Does it land as well centred?",
               "Plan a triangle with three `go` commands that ends where it started.",
               "Write a function `short_turn(now, target)` that returns the Tello command text."],
        check=[("In `go 100 -50 30 40`, where does the drone go?", "100 cm forward, 50 cm right, 30 cm up, at 40 cm/s."),
               ("Why check each reply?", "After an error the drone is not where the plan expects, so later commands are wrong."),
               ("Shorter turn from 90 to 270?", "Both ways are 180; we use `cw 180`."),
               ("What does `mon` do?", "Turns on mission pad detection.")],
        mistakes=["Mixing up y: in the Tello `go` command, positive y is left, not right.",
                  "Forgetting the speed at the end of `go`: the command needs four numbers.",
                  "Writing `-30 % 360` and expecting -30. In Python it is 330, which is what we want."],
        hints=["`for x, y, z in waypoints:` unpacks each point. Then one f-string prints the command.",
               "Loop with `range(len(commands))` so you have the number `i`. Print `i + 1`, because people count from 1. "
               "Use `break` at the first error.",
               "Work out `cw = (target - now) % 360` first. Then one `if` chooses `cw` or `ccw`."],
    ),
    # ------------------------------------------------------------------ 3
    dict(
        mission="ned_waypoints",
        intro=[
            "\"Fly 3 m forward\" and \"fly 3 m north\" are different orders, unless the drone faces north. Every "
            "position, speed and angle on a drone belongs to a frame: a starting point and three directions. Most "
            "bugs in real drone code are frame bugs. This week you learn the three frames you need and how to "
            "convert between them. From this week on, the lab runs in Industrial mode.",
        ],
        sections=[
            ("The lab frame: x forward, y left, z up",
             ["The kids' lab and the Tello use the same frame: x forward from the start, y to the left, z up. "
              "Distances are in centimetres. This is a right-handed frame: point your right hand's fingers along x, "
              "curl them towards y, and your thumb points along z.",
              "Robots that use ROS 2 use the same idea for the robot's body (FLU: forward, left, up) and ENU for the "
              "world (east, north, up)."], None, "frames"),
            ("The NED frame: north, east, down",
             ["Aircraft and autopilots such as PX4 and ArduPilot use NED: x points north, y points east, z points "
              "down. Distances are in metres. Down? Yes: in aviation, height is often a negative \"down\" number. A "
              "drone 2 m above home is at D = -2.",
              "Why down? With x north and y east, z must point down for the frame to stay right-handed. And then a "
              "positive turn about z is clockwise, seen from above, just like a compass. So yaw and compass heading "
              "agree."],
             None, None),
            ("Converting lab points to NED",
             ["In the lab the drone starts facing north. So lab forward (x) is north, lab left (y) is west, which is "
              "minus east, and lab up (z) is minus down. Also divide by 100 to turn centimetres into metres.",
              "N = x / 100,  E = -y / 100,  D = -z / 100."],
             "x, y, z = 300, 150, 100      # lab, cm\nn, e, d = x / 100, -y / 100, -z / 100\n"
             'print(f"NED: {n:.1f}, {e:.1f}, {d:.1f}")   # NED: 3.0, -1.5, -1.0', None),
            ("The body frame and yaw",
             ["The body frame moves and turns with the drone: x forward out of the nose, y to the right, z down "
              "(FRD, the PX4 body frame). Yaw is the angle between north and the nose, in compass degrees.",
              "A camera or a person thinks in the body frame (\"go forward, a bit right\"). The autopilot wants NED. "
              "To convert a body velocity (forward f, right r) to NED, rotate it by the yaw:",
              "vN = f cos(yaw) - r sin(yaw),  vE = f sin(yaw) + r cos(yaw).",
              "Check with yaw 0: vN = f and vE = r. Facing north, forward is north and right is east. Right. With "
              "yaw 90 (facing east): vN = -r and vE = f. Forward is east, and right is south (minus north). Right."],
             None, "yaw"),
            ("Heading and distance to a target",
             ["To fly to a target, you need the direction and the distance. The distance is Pythagoras: "
              "`math.hypot(n, e)`. The direction is `math.atan2(e, n)`: it gives the angle from north towards east, "
              "and it handles all four quarters correctly, which a plain `atan(e / n)` does not.",
              "`atan2` returns -180 to 180 degrees. Add `% 360` to get a compass heading from 0 to 359."],
             None, "atan2"),
        ],
        worked=("Worked example: body to NED with yaw 30",
                ["The drone faces 30 (north-north-east). It must fly 2 m/s forward and 1 m/s right.",
                 "cos 30 = 0.866 and sin 30 = 0.5.",
                 "vN = 2 x 0.866 - 1 x 0.5 = 1.732 - 0.5 = 1.232 m/s.",
                 "vE = 2 x 0.5 + 1 x 0.866 = 1 + 0.866 = 1.866 m/s.",
                 "Sense check: facing a bit east of north and going right too, we expect a big east part and a "
                 "positive north part. We got both.",
                 "Speed check: the total must still be the same. hypot(1.232, 1.866) = 2.236, and hypot(2, 1) = 2.236. "
                 "Turning a vector never changes its length."],
                "import math\nyaw, f, r = 30, 2, 1\na = math.radians(yaw)\n"
                "vn = f * math.cos(a) - r * math.sin(a)\nve = f * math.sin(a) + r * math.cos(a)\n"
                'print(f"vN={vn:.2f} vE={ve:.2f}")   # vN=1.23 vE=1.87'),
        industry=["PX4 and ArduPilot use NED for the world and FRD for the body. ROS 2 uses ENU for the world and "
                  "FLU for the body (a rule called REP 103). So every PX4 + ROS 2 project needs a conversion layer, "
                  "and a sign mistake there can send a drone the wrong way. Outdoors, NED is measured from the home "
                  "point; GPS gives latitude and longitude, which the autopilot turns into metres north and east."],
        walk=["Switch the lab to Industrial mode and open Mission 3: NED waypoints.",
              "The NED panel shows the drone's N, E, D next to the lab's x, y, z. Fly by hand for a moment and watch "
              "both change.",
              "Three markers are at N=3, E=0; N=3, E=-2; and N=0, E=-2, at 1.5 m height. Write them down as NED: D = -1.5.",
              "Use the example program: connect, wait for health, arm, take off.",
              "Send each marker with `set_position_ned(PositionNedYaw(n, e, -1.5, 0))` and wait until the position "
              "stream says you are within 15 cm.",
              "Go back to N=0, E=0 and land. The mission is done when all three markers were visited in order."],
        tryit=["Turn the drone to yaw 90 first. Do the markers stay in the same place? (They should: NED does not turn.)",
               "Print `atan2` heading and distance to each marker before you fly to it.",
               "Convert the marker positions back to lab cm. Do you get the numbers you started with?"],
        check=[("A drone 5 m above home: what is D?", "-5. Down is positive, so up is negative."),
               ("Lab point x=200, y=-100, z=150 in NED?", "N=2.0, E=1.0, D=-1.5."),
               ("With yaw 90, which way is body forward?", "East."),
               ("Why use atan2 and not atan?", "atan2 knows the signs of both parts, so it gets all four quarters right.")],
        mistakes=["Forgetting the minus on D: setting D = 1.5 sends the drone into the floor.",
                  "Mixing degrees and radians: `math.cos` needs radians, so use `math.radians` first.",
                  "Writing `atan2(n, e)`: for compass headings it is `atan2(east, north)`."],
        hints=["Three short lines inside the loop: north, east and down. Watch the two minus signs.",
               "Turn the yaw into radians once, then use the two formulas. Format with `:.2f`.",
               "`math.degrees(math.atan2(e, n)) % 360`, then `round`. Distance is `math.hypot(n, e)`."],
    ),
    # ------------------------------------------------------------------ 4
    dict(
        mission="fly_watch",
        intro=[
            "A real drone program does many jobs at the same time: fly the mission, read the battery, check the "
            "geofence, send a heartbeat, listen for a stop button. Blocking code can do only one at a time. Python's "
            "answer is async: `async`, `await` and the `asyncio` library. MAVSDK, the drone library you use from next "
            "week, is built on it. So this week is pure Python, and it is the most important week of the course.",
        ],
        sections=[
            ("A kitchen example",
             ["You are cooking rice and making a salad. You don't stand and stare at the pot for 15 minutes. You put "
              "the rice on, and while it boils you cut vegetables. You check the rice now and then. One cook, two "
              "jobs, no wasted waiting.",
              "Async code works the same way. One program (one cook) runs several jobs. When a job has to wait "
              "(for the drone to arrive, for a sensor reading), it says so with `await`, and the program runs another "
              "job in the meantime."], None, None),
            ("async def and await",
             ["`async def` makes a coroutine: a function that can pause. Inside it, `await` marks the places where it "
              "may pause. `await asyncio.sleep(0.5)` means \"pause me for half a second, and let other jobs run\".",
              "Calling a coroutine does not run it yet. You must `await` it, or hand it to asyncio. The program "
              "starts with `asyncio.run(main())`: it creates the event loop (the cook) and runs `main()` until it "
              "finishes."],
             "import asyncio\n\nasync def main():\n    print(\"arm\")\n    await asyncio.sleep(1)\n"
             "    print(\"takeoff\")\n\nasyncio.run(main())", None),
            ("Never use time.sleep in async code",
             ["`time.sleep(1)` stops the whole program, the cook included: no other job can run. In async code, "
              "always use `await asyncio.sleep(1)`. This is the most common async mistake. In a real drone it means "
              "your battery watcher goes blind while you wait."], None, None),
            ("Running jobs together: asyncio.gather",
             ["`await asyncio.gather(fly(), watch())` starts both coroutines and waits until both are finished. "
              "While `fly()` sleeps, `watch()` runs, and the other way round. The timeline below shows it: two jobs "
              "share one program."],
             None, "async"),
            ("Background jobs: create_task and cancel",
             ["Sometimes a job should run in the background for as long as the mission lasts, like a heartbeat or a "
              "battery watcher. `task = asyncio.create_task(heartbeat())` starts it and gives you a handle. Your "
              "code carries on. When you no longer need it, `task.cancel()` stops it.",
              "Cancelling raises `asyncio.CancelledError` inside the task at its current `await`. If someone awaits "
              "a cancelled task, they get the same error, and can catch it with `try`/`except`. You use this in "
              "week 8 to abort a mission."],
             "hb = asyncio.create_task(heartbeat())\n# ... fly the mission ...\nhb.cancel()", None),
        ],
        worked=("Worked example: the order of the output",
                ["`fly()` prints takeoff, sleeps 0.7 s, prints at target. `watch()` prints a battery level, then "
                 "sleeps 0.2 s, three times. We run `gather(fly(), watch())`.",
                 "At 0.0 s: fly runs first and prints takeoff, then awaits. Now watch runs: battery 100, then awaits.",
                 "At 0.2 s: watch wakes up: battery 98. At 0.4 s: battery 96. Then watch is done.",
                 "At 0.7 s: fly wakes up: at target. Both are done, so gather returns.",
                 "Total time: 0.7 s, not 0.7 + 0.6 = 1.3 s. Together is faster, because the waits overlap."],
                "fly: takeoff\nwatch: battery 100\nwatch: battery 98\nwatch: battery 96\nfly: at target"),
        industry=["MAVSDK-Python is fully async: every command is awaited and every telemetry value is a stream. ROS 2 "
                  "uses a similar idea with callbacks and executors. A MAVLink system also expects a heartbeat "
                  "message about once a second from every connected program; if the autopilot stops hearing it, it "
                  "knows the ground station is gone. That background heartbeat is exactly a `create_task` job."],
        walk=["Industrial mode, Mission 4: Fly and watch.",
              "Write `watch(drone)`: an `async for` over `drone.telemetry.battery()` that prints the level once a second.",
              "Write `fly(drone)`: arm, take off, wait 8 s with `asyncio.sleep`, land.",
              "In `run()`: connect, wait for health, start `watch` with `create_task`, await `fly`, then cancel the watcher.",
              "The mission is done when the battery lines appear while the drone flies, and it lands on H.",
              "Now swap `asyncio.sleep(8)` for `time.sleep(8)` and run again. What happens to the battery lines?"],
        tryit=["Add a third job that prints the height every half second.",
               "Time `gather` with three uploads of 1 s each. Is it close to 1 s or 3 s?",
               "Cancel a task and catch `asyncio.CancelledError` inside it to print \"watcher stopped\"."],
        check=[("What does `await` mean?", "Pause this job here and let other jobs run until it can carry on."),
               ("What starts the event loop?", "`asyncio.run(main())`."),
               ("Why not `time.sleep()`?", "It blocks the whole program, so no other job runs."),
               ("gather or create_task for a battery watcher?", "create_task: it runs in the background while the mission goes on.")],
        mistakes=["Calling `fly()` without `await`: Python warns \"coroutine was never awaited\" and nothing happens.",
                  "Calling `asyncio.run` twice, or inside an async function. Call it once, at the bottom.",
                  "Forgetting to cancel a background task: the program never ends."],
        hints=["`main()` needs only one line: `await asyncio.gather(fly(), watch())`. Then `asyncio.run(main())` at the bottom.",
               "Take `time.perf_counter()` before and after each part. One loop with `await upload(s)`, then one `gather`.",
               "Create the task first, so it starts at the first `await`. Cancel it right after printing land."],
    ),
    # ------------------------------------------------------------------ 5
    dict(
        mission="offboard_square",
        intro=[
            "Now you fly in the style of MAVSDK, the library used to program PX4 drones from Python. You connect to "
            "the drone, wait until it is healthy, arm it, take off, and then steer it yourself with velocity "
            "setpoints in offboard mode. The lab's Industrial mode copies a small part of MAVSDK-Python, with the "
            "same names and argument order, so this code would need almost no change on a real PX4 drone.",
        ],
        sections=[
            ("MAVLink and MAVSDK",
             ["PX4 and ArduPilot talk a protocol called MAVLink: small binary messages such as HEARTBEAT, "
              "COMMAND_LONG (do this command) and SET_POSITION_TARGET_LOCAL_NED (go here, or fly at this speed). "
              "Writing these messages by hand is hard. MAVSDK wraps them in friendly Python: "
              "`await drone.action.takeoff()` sends the right MAVLink message and waits for the answer.",
              "A `System` object is your drone. It has plugins: `drone.action` (arm, takeoff, land, return to "
              "launch), `drone.offboard` (your own setpoints) and `drone.telemetry` (streams of data)."],
             "import asyncio\nfrom mavsdk import System\n\nasync def run():\n    drone = System()\n"
             "    await drone.connect(system_address=\"udp://:14540\")\n    # ... fly ...\n\nasyncio.run(run())", None),
            ("Wait for good health",
             ["A drone must know where it is and where home is before it may fly. `drone.telemetry.health()` is a "
              "stream: it keeps sending health reports. Loop over it with `async for`, and stop when both "
              "`is_global_position_ok` and `is_home_position_ok` are true. Arming before that is refused with "
              "COMMAND_DENIED."],
             "async for health in drone.telemetry.health():\n    if health.is_global_position_ok and health.is_home_position_ok:\n"
             "        print(\"health ok\")\n        break", None),
            ("Arm, take off, land",
             ["`await drone.action.arm()` starts the motors at idle: the drone is now dangerous. "
              "`set_takeoff_altitude(2.5)` sets the height, `takeoff()` climbs there and holds. `land()` comes down "
              "and disarms on the ground. Each one can fail and raise an error, which you can catch."],
             None, "states"),
            ("Offboard mode: you send the setpoints",
             ["In offboard mode, the autopilot follows setpoints from your program: a speed, or a position. "
              "`VelocityNedYaw(north, east, down, yaw)` means \"fly at these speeds in m/s, and face this yaw\". "
              "Remember: down is positive, so `VelocityNedYaw(0, 0, -0.5, 0)` climbs.",
              "Two rules come from PX4. First, you must send a setpoint before `offboard.start()`, or it fails with "
              "NO_SETPOINT_SET: the autopilot needs to know what to do the moment it switches. Second, setpoints must "
              "keep coming. If they stop for about half a second, the autopilot assumes your program has crashed and "
              "triggers a failsafe: usually hold, then return or land. (MAVSDK repeats your last setpoint for you, "
              "but if your whole program stops, so does that.)"],
             None, "offboard"),
            ("Flying by time",
             ["With velocity setpoints, distance = speed x time. 1 m/s for 2 s gives 2 m. A square with 2 m sides at "
              "1 m/s is four legs of 2 s. Real drones accelerate and drift a little, so flying by time is never "
              "exact. Next week you use telemetry to correct it."],
             "await drone.offboard.set_velocity_ned(VelocityNedYaw(0, 0, 0, 0))\nawait drone.offboard.start()\n"
             "await drone.offboard.set_velocity_ned(VelocityNedYaw(1, 0, 0, 0))   # north 1 m/s\n"
             "await asyncio.sleep(2)\nawait drone.offboard.set_velocity_ned(VelocityNedYaw(0, 0, 0, 0))\n"
             "await drone.offboard.stop()", None),
        ],
        worked=("Worked example: catching a refused command",
                ["We call `await drone.offboard.start()` too early, before any setpoint.",
                 "The fake drone (and real PX4) refuses: it raises an error with the text NO_SETPOINT_SET.",
                 "We catch it: `try:` the start, `except RuntimeError as err:` print it. The program does not crash.",
                 "Then we do it right: send a zero setpoint, start, and the reply is `offboard: started`.",
                 "Lesson: in a real drone, a refused command is normal. Good code expects it, reports it and "
                 "recovers."],
                "try:\n    await drone.offboard.start()\nexcept RuntimeError as err:\n    print(f\"start failed: {err}\")\n"
                "await drone.offboard.set_velocity_ned(VelocityNedYaw(0.0, 0.0, 0.0, 0.0))\nawait drone.offboard.start()"),
        industry=["Teams test MAVSDK code first in SITL (software in the loop): PX4 runs on a laptop with a simulator "
                  "such as Gazebo, and MAVSDK connects to it at `udp://:14540`, the same address used in this "
                  "chapter. Only after it works there does the code go onto a real drone. Our virtual lab plays the "
                  "same role. The graded tasks this week use a 50-line fake drone instead: it prints what a real "
                  "drone would do, so the grader can check your async code."],
        walk=["Industrial mode, Mission 5: Offboard square.",
              "Start from the example: connect, wait for health, arm, take off, wait 4 s.",
              "Send a zero setpoint, then `offboard.start()`.",
              "Fly four legs: north, east, south, west, each at 1 m/s for 2 s, with `VelocityNedYaw`.",
              "Send a zero setpoint, wait 1 s to settle, stop offboard and land.",
              "The mission is done when the drone passes the four corner markers and lands within 30 cm of H."],
        tryit=["Fly the square at 0.5 m/s. How long must each leg be now?",
               "Add yaw: make the nose point along each leg (0, 90, 180, 270).",
               "Climb to 3 m during the first leg with a negative down speed."],
        check=[("What must you send before `offboard.start()`?", "A setpoint, for example a zero velocity."),
               ("What does `VelocityNedYaw(0, 0, 1, 0)` do?", "Flies down at 1 m/s."),
               ("What happens if setpoints stop?", "After about 0.5 s the autopilot triggers a failsafe: hold, return or land."),
               ("Why wait for health before arming?", "The drone must know its position and home, or arming is refused.")],
        mistakes=["Forgetting `await` before a drone command: nothing is sent.",
                  "A positive down speed to climb: it descends instead.",
                  "Stopping offboard while still moving: always send a zero setpoint first."],
        hints=["Follow the order in the prompt exactly: connect, the `async for` health loop with `break`, then arm, "
               "set_takeoff_altitude, takeoff, sleep, land.",
               "Put only `await drone.offboard.start()` inside `try`. After the `except`, send the zero setpoint and start again.",
               "Make one zero setpoint and reuse it. The four legs are one `for north, east in legs:` loop."],
    ),
    # ------------------------------------------------------------------ 6
    dict(
        mission="hold_wind",
        intro=[
            "Flying by time is like walking with your eyes shut: you count steps and hope. This week the drone opens "
            "its eyes. You read telemetry streams, compare where the drone is with where it should be, and steer by "
            "the difference. That is a control loop, and the simplest one, the P controller, is the start of all "
            "drone control.",
        ],
        sections=[
            ("Telemetry streams",
             ["In MAVSDK every piece of telemetry is a stream you read with `async for`: "
              "`position_velocity_ned()` (where am I, how fast), `battery()`, `in_air()`, `flight_mode()`, "
              "`attitude_euler()` (roll, pitch, yaw). A stream keeps giving new values, often 10 to 50 times a "
              "second, until you `break`.",
              "Each loop runs as long as you stay inside it. So you either do one job per stream in its own task, or "
              "you `break` when you have what you need."],
             "async for pv in drone.telemetry.position_velocity_ned():\n    p = pv.position\n"
             "    print(p.north_m, p.east_m, p.down_m)\n    if -p.down_m >= 2:\n        break", None),
            ("Error, gain and the P controller",
             ["The error is target minus measured: if the target is 5 m north and you are at 1 m, the error is 4 m. "
              "A P (proportional) controller sets the speed in proportion to the error: `v = kp * error`. Far away, "
              "fly fast. Close, fly slowly. At the target, stop. kp is the gain: how strongly it reacts.",
              "The loop runs again and again: measure, work out the error, set the speed, wait a moment, repeat."],
             None, "ploop"),
            ("Limits: saturation",
             ["With kp = 0.8 and an error of 5 m, the controller asks for 4 m/s. A small drone indoors should not fly "
              "that fast. So we clamp the speed: `v = max(-vmax, min(vmax, v))`. While the error is large, the drone "
              "flies at the limit. Once close, the P part takes over and it slows down smoothly."], None, None),
            ("Choosing the gain",
             ["Too small a gain and the drone crawls towards the target. Too big and it overshoots, turns back, "
              "overshoots again: it oscillates. In our loop the position changes by `kp * dt` of the error each step. "
              "With kp = 0.8 and dt = 0.5 s that is 0.4: it closes 40 % of the gap each step, smoothly. If kp x dt "
              "were more than 1 it would overshoot; more than 2 and it would grow wilder every step."], None, None),
            ("Wind and steady-state error",
             ["Now add a wind that pushes the drone back at 0.4 m/s. The drone only stops moving when its own speed "
              "cancels the wind: kp x error = 0.4, so error = 0.4 / 0.8 = 0.5 m. A P controller alone always stays "
              "a little short in a steady wind. Real controllers add an I (integral) part that slowly adds up the "
              "error and removes this gap: that is the PI and PID controller."],
             None, "presp"),
        ],
        worked=("Worked example: six steps of the P controller",
                ["Target 5 m, start 0 m, kp 0.8, dt 0.5 s, limit 2 m/s.",
                 "Step 1: error 5, kp x error = 4, limited to 2. Position 0 + 2 x 0.5 = 1.00.",
                 "Step 2: error 4, 3.2, limited to 2. Position 2.00. Step 3: error 3, 2.4, limited to 2. Position 3.00.",
                 "Step 4: error 2, v = 1.6 (no limit now). Position 3.00 + 0.8 = 3.80.",
                 "Step 5: error 1.2, v = 0.96. Position 4.28. Step 6: error 0.72, v = 0.576. Position 4.568.",
                 "The drone slows down as it gets close, and never overshoots."],
                "step 1: v=2.00 pos=1.00\nstep 2: v=2.00 pos=2.00\nstep 3: v=2.00 pos=3.00\n"
                "step 4: v=1.60 pos=3.80\nstep 5: v=0.96 pos=4.28\nstep 6: v=0.58 pos=4.57"),
        industry=["Inside PX4 there is a chain of controllers: a P controller on position gives a velocity, a PID on "
                  "velocity gives a tilt, a P on attitude gives a turn rate, and a PID on rate gives the motor "
                  "commands. The fastest loop runs hundreds to thousands of times a second. Tuning these gains is "
                  "real engineering work, and every new airframe needs it. Your loop in this chapter runs on top of "
                  "all of them."],
        walk=["Industrial mode, Mission 6: Hold against the wind. The lab adds a steady wind.",
              "Take off to 1.5 m, send a zero setpoint and start offboard.",
              "In an `async for` over `position_velocity_ned()`, work out the north, east and down errors to the "
              "target N=2, E=0, D=-1.5.",
              "Send `VelocityNedYaw(kp*eN, kp*eE, kp*eD, 0)`, each limited to 1.5 m/s.",
              "Stay in the loop for 20 s, then stop offboard and land.",
              "The mission is done when the drone stays within 30 cm of the target for 10 s in a row. Try kp = 0.5, "
              "1.5 and 4. Which one holds best?"],
        tryit=["Print the error each second. How big is it at the end, and does it match wind / kp?",
               "Add an I part: keep a running sum of the error and add `ki * sum` to the speed.",
               "Make the target move: a new target every 5 s, so the drone follows a path."],
        check=[("What is the error?", "Target minus measured position."),
               ("What does a bigger kp do?", "Reacts harder: faster, but too big makes it overshoot and oscillate."),
               ("Why clamp the speed?", "So a big error doesn't ask for a dangerous speed."),
               ("Why does a P controller stop short in wind?", "It only pushes back when there is an error, so some error must remain.")],
        mistakes=["Error the wrong way round (measured minus target): the drone flies away from the target.",
                  "Forgetting that down is negative when you work out the height error.",
                  "Printing inside a 50-per-second stream: the output floods. Print every tenth reading."],
        hints=["Keep a counter. Altitude is `-down`. Print, then check `alt >= 2` and `break`.",
               "Each step: v from kp and the error, clamp it, then move the position. Print after moving.",
               "The same loop as task 2, but the wind is taken away from v when you move: `(v - wind) * dt`. Print once, after the loop."],
    ),
    # ------------------------------------------------------------------ 7
    dict(
        mission="geofence_delivery",
        intro=[
            "A real drone flies over people, roads and buildings. If anything goes wrong (a bug, a flat battery, a "
            "lost link) it must protect itself and everyone below. This week you program the three most important "
            "safety features: the geofence, battery failsafes and return to launch (RTL).",
        ],
        sections=[
            ("The geofence",
             ["A geofence is an invisible box (or circle, or polygon) the drone may not leave. Before sending a "
              "setpoint, a careful program checks it is inside. And the autopilot checks too: if the drone reaches "
              "the fence anyway, it takes over with a failsafe action, usually hold and then return to launch.",
              "Check one rule at a time, and report the first rule that is broken: it makes the log easy to read. "
              "Remember NED: \"no higher than 15 m\" means D must be -15 or more."],
             "def inside(n, e, d):\n    return 0 <= n <= 20 and -10 <= e <= 10 and d >= -15", "geofence"),
            ("Failsafe actions",
             ["A failsafe is what the drone does by itself when something is wrong. From mild to strong: warn the "
              "pilot; hold (hover in place); return to launch (climb to a safe height, fly home, land); land now "
              "(right where it is). The stronger the problem, the stronger the action.",
              "Common triggers: low battery, geofence reached, lost radio link, lost data link to the ground station, "
              "and offboard loss (your program stopped sending setpoints)."], None, None),
            ("Battery thresholds",
             ["In the lab: at 25 % or less, warn. At 15 % or less, return to launch. At 8 % or less, land now, "
              "wherever you are. A good failsafe acts only when the state changes, so the log shows each step once. "
              "Batteries also drop faster near the end, and cold or heavy loads drain them quicker: real numbers are "
              "set with a safety margin."],
             None, "battery"),
            ("Return to launch",
             ["RTL is a small mission of its own: climb to the RTL altitude (so the drone clears trees and "
              "buildings), fly straight home, then descend and land. Each part takes time, and time is battery. "
              "So the smart question is not \"is the battery low?\" but \"is there enough left to get home, plus a "
              "spare?\""], None, None),
            ("Offboard loss",
             ["If your program crashes, setpoints stop. After about half a second, PX4 switches out of offboard mode "
              "into a failsafe. This is why you never need to fear a Python error mid-flight on a well set-up drone: "
              "the autopilot is the safety net under your code."], None, None),
        ],
        worked=("Worked example: is there enough battery to get home?",
                ["The drone is 120 m north and 90 m west of home (E = -90), at 10 m height, with 20 % battery.",
                 "Distance home: hypot(120, 90) = 150 m.",
                 "Climb from 10 m to the RTL height of 30 m at 2 m/s: 20 / 2 = 10 s.",
                 "Fly home at 10 m/s: 150 / 10 = 15 s. Come down 30 m at 1 m/s: 30 s. Total: 55 s.",
                 "Battery: 55 s x 0.3 % per second = 16.5 %, plus 5 % spare = 21.5 %.",
                 "We have 20 %, which is less than 21.5 %: go home now. Waiting even a few seconds makes it worse."],
                "Distance home: 150 m\nRTL time: 55 s\nBattery needed: 21.5 %\nBattery 20 %: go home now"),
        industry=["PX4 has settings (parameters) for every failsafe: GF_ACTION and GF_MAX_HOR_DIST for the geofence, "
                  "BAT_LOW_THR and BAT_CRIT_THR for the battery, COM_OBL_RC_ACT for offboard loss, RTL_RETURN_ALT for "
                  "the RTL height. Delivery companies add more: no-fly zones around airports, a ground risk map, and "
                  "a parachute for the worst case. Regulators look closely at these features before they allow "
                  "flights over people."],
        walk=["Industrial mode, Mission 7: Geofenced delivery. The fence is drawn in green: N 0 to 6 m, E -3 to 3 m, "
              "and up to 4 m high.",
              "The battery starts at 40 % and drains faster than usual.",
              "Write `inside(n, e, d)` and check the delivery pad (N=4, E=2) before you fly.",
              "Start two tasks: `deliver()` flies to the pad with `set_position_ned` and lands; `watchdog()` reads the "
              "battery stream and, at 25 % or less, cancels the delivery and calls `return_to_launch()`.",
              "The mission is done when the drone lands on the pad without touching the fence, or returns home "
              "safely when the battery runs low."],
        tryit=["Move the pad outside the fence. Does your code refuse to fly?",
               "Fly towards the fence on purpose with velocity setpoints. What does the lab's autopilot do?",
               "Change your watchdog to use the \"enough to get home\" rule instead of a fixed 25 %."],
        check=[("What is a geofence?", "An invisible boundary the drone may not leave."),
               ("Name the three parts of RTL.", "Climb to the RTL altitude, fly home, descend and land."),
               ("At 12 % in the lab, what happens?", "Return to launch (15 % or less, but above 8 %)."),
               ("What happens if your program stops sending setpoints?", "Offboard loss: after about 0.5 s the autopilot takes over with a failsafe.")],
        mistakes=["Checking height with D the wrong way: \"too high\" is D less than -15, not more than 15.",
                  "Printing the battery state every reading instead of only on a change.",
                  "Comparing the battery with the trip home only, with no spare."],
        hints=["Use `if` / `elif` / `elif` / `else` in the order the prompt gives, so only the first broken rule is printed.",
               "Keep the last state in a variable. Work out the new state with `if`/`elif`, and print only when it differs.",
               "Work out the three parts of the time and add them. `:.0f` prints whole numbers, `:.1f` one decimal."],
    ),
    # ------------------------------------------------------------------ 8
    dict(
        mission="autonomous",
        intro=[
            "This is the boss week. You build an autonomous delivery: the drone flies a route, drops parcels and "
            "comes home, while a watchdog guards the battery and can abort the mission safely. Then you look at "
            "how bigger teams build the same thing with ROS 2: many small programs talking over topics, and a tree "
            "of frames that connects the camera to the map.",
        ],
        sections=[
            ("A mission and a watchdog",
             ["Split the program into tasks, each with one job. The mission task flies the route. The watchdog task "
              "reads the battery and decides if the mission may go on. `main()` starts both and waits for the "
              "mission.",
              "When the watchdog sees trouble, it calls `mission.cancel()`. The mission stops at its current "
              "`await`, and `main()` catches `asyncio.CancelledError`. Then the watchdog sends the drone home. The "
              "mission code itself never has to think about batteries. This split makes code easier to test and "
              "harder to break."],
             "m = asyncio.create_task(mission())\nw = asyncio.create_task(watchdog(m))\ntry:\n    await m\n"
             "except asyncio.CancelledError:\n    print(\"mission aborted\")\nawait w", None),
            ("Cancelling safely",
             ["A cancelled mission may stop in the middle of a leg, still in offboard mode. So after cancelling, the "
              "watchdog must give the drone a clear order: stop offboard, then return to launch. Never leave a "
              "drone without a plan.",
              "In the timeline of the graded task: legs start every 0.5 s, battery readings come every 0.2 s. "
              "Reading 5 (at 0.8 s) is 24 %, so the watchdog cancels the mission after leg 2 has started and before "
              "leg 3."], None, None),
            ("ROS 2: nodes, topics and messages",
             ["Big robot projects are not one program. ROS 2 (Robot Operating System 2) splits them into nodes: "
              "small programs that each do one job, such as reading the camera, planning a path or watching the "
              "battery. Nodes talk over topics: named streams of messages, like `/battery` or `/cmd_vel`. A node "
              "publishes messages to a topic; any node that subscribes to it receives them.",
              "Nodes don't need to know about each other, only the topic names. You can swap the camera node for a "
              "better one, or run the same mission node in simulation and on the real drone."],
             None, "ros"),
            ("PX4 and ROS 2",
             ["PX4 connects to ROS 2 through a bridge called uXRCE-DDS. PX4's internal messages appear as ROS 2 "
              "topics, with names like `/fmu/out/vehicle_status` (from the drone) and `/fmu/in/trajectory_setpoint` "
              "(to the drone). A ROS 2 offboard node publishes setpoints on the `in` topics, just as your MAVSDK "
              "code called `set_velocity_ned`. Remember the frames: PX4 speaks NED, ROS speaks ENU, so the bridge "
              "code converts."], None, None),
            ("TF: a tree of frames",
             ["A drone has many frames: the map, the drone's body (`base_link`), the camera, the GPS antenna. ROS 2 "
              "keeps them in a tree called TF. Each link in the tree is a transform: a shift and a turn from the "
              "parent frame to the child frame.",
              "To find a box seen by the camera on the map, chain the transforms: camera to body (add the camera's "
              "offset), then body to map (turn by the yaw, add the drone's position). TF does this chain for you in "
              "ROS 2; this week you do it by hand once, so you know what it means."],
             None, "tf"),
        ],
        worked=("Worked example: from the camera to the map",
                ["The drone is at N=10, E=5, D=-12 and faces east (yaw 90). The camera is 0.2 m forward and 0.1 m "
                 "down from the drone's centre. It sees a box 3 m forward and 1 m right.",
                 "Camera to body: forward 0.2 + 3 = 3.2, right 0 + 1 = 1, down 0.1 + 0 = 0.1.",
                 "Body to NED with yaw 90: cos 90 = 0 and sin 90 = 1. North = 3.2 x 0 - 1 x 1 = -1. East = 3.2 x 1 + 1 x 0 = 3.2.",
                 "Add the drone's position: N = 10 - 1 = 9, E = 5 + 3.2 = 8.2, D = -12 + 0.1 = -11.9.",
                 "Sense check: facing east, forward is east (so E grows by 3.2) and right is south (so N shrinks by 1)."],
                "Box in map: N=9.00 E=8.20 D=-11.90"),
        industry=["Delivery drones (for medicine in Rwanda and Ghana, or parcels in the USA and Europe) run exactly "
                  "this pattern: a mission planner, independent safety monitors and a ground station that can take "
                  "over at any moment. Survey and inspection drones add a camera pipeline whose detections are moved "
                  "into the map frame with TF. Many of these systems are built on PX4 or ArduPilot, with ROS 2 on a "
                  "companion computer such as a Raspberry Pi or a Jetson."],
        walk=["Industrial mode, Mission 8: Autonomous delivery. Two parcels go to the blue pad (N=4, E=2) and the "
              "green pad (N=4, E=-2).",
              "Write `go_to(drone, n, e)`: send a position setpoint and wait on the position stream until within 15 cm.",
              "Write `mission(drone)`: start offboard, go to each pad, drop a parcel with "
              "`await drone.gripper.release(1)`, then go home and land.",
              "Write `watchdog(drone, task)`: at 25 % battery or less, cancel the mission, stop offboard and return to launch.",
              "In some runs the lab drains the battery fast on purpose. The mission counts when both parcels are "
              "delivered and the drone lands on H, or when the watchdog brings it home safely.",
              "Open the ROS view panel: find the nodes, the topics and the TF tree of your drone."],
        tryit=["Add a third task that logs position and battery to a list, and print a summary at the end.",
               "Give the watchdog a second rule: abort if the drone gets within 0.5 m of the fence.",
               "In the ROS view, which topic would a camera node publish on, and who would subscribe?"],
        check=[("Why split the mission and the watchdog into two tasks?", "Each has one job; the watchdog can stop the mission without the mission knowing about batteries."),
               ("What must happen right after cancelling a mission?", "Give the drone a clear order: stop offboard and return to launch."),
               ("What is a ROS 2 topic?", "A named stream of messages; nodes publish to it and subscribe to it."),
               ("What does a TF transform hold?", "A shift and a turn from a parent frame to a child frame.")],
        mistakes=["Cancelling the mission but sending no new command, so the drone just hovers.",
                  "Awaiting the watchdog before the mission: the program waits for the wrong task.",
                  "Adding the camera offset after the yaw turn: offsets in the body frame must be turned too."],
        hints=["In `watchdog`, loop over the readings: check first, then print and sleep. On a low reading, print, "
               "`task.cancel()` and `return`. In `main`, create the mission task before the watchdog.",
               "A callback gets `(topic, msg)`. The failsafe callback publishes on `/cmd` with `bus.publish`. "
               "Subscribe both before you publish 23.",
               "Add the camera and box tuples part by part with `zip`, then use the week 3 rotation and add the drone's position."],
    ),
]
