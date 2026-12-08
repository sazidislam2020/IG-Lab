# Course 6: Industrial Drone Programming, as course data for build.py.
#
# 8 weeks, for class 9 to 12 and university students. Each week:
#   - a live online class, where the class flies that week's mission together in the virtual drone lab
#     (Robot Lab -> Drone, in Tello mode or Industrial mode);
#   - classwork: three graded Python tasks on the same idea. The server grades them on printed output, so they
#     print a command list, work out numbers, or run async code against a small fake drone (FAKE below) that
#     prints what it does. Judge0 runs real CPython, so asyncio works there.
# Week 8 is the boss week: an autonomous delivery with a watchdog, plus ROS 2 ideas.
#
# Everything runs in the virtual lab. No drone to buy. The guide book is made by
# drone-industrial-guide/build_guide.py and follows the same weeks.
from books import T

MISSION = {
    1: "Mission 1, First Tello flight", 2: "Mission 2, Mission pad hop", 3: "Mission 3, NED waypoints",
    4: "Mission 4, Fly and watch", 5: "Mission 5, Offboard square", 6: "Mission 6, Hold against the wind",
    7: "Mission 7, Geofenced delivery", 8: "Mission 8, Autonomous delivery",
}


def lab(n, mode):
    return (f"In class we fly {MISSION[n]} together in the drone lab's {mode} mode. After class, fly it yourself: "
            f"Robot Lab, then Drone, then Missions.")


# A tiny stand-in for MAVSDK-Python's System, put at the top of the week 5 starters. It keeps the real method
# names and argument order, and prints what a real drone would do.
FAKE = '''import asyncio

class VelocityNedYaw:
    def __init__(self, north_m_s, east_m_s, down_m_s, yaw_deg):
        self.north_m_s, self.east_m_s = north_m_s, east_m_s
        self.down_m_s, self.yaw_deg = down_m_s, yaw_deg

class Health:
    def __init__(self, ok):
        self.is_global_position_ok = ok
        self.is_home_position_ok = ok

class Action:
    def __init__(self, d): self.d = d
    async def arm(self):
        if not self.d.ready: raise RuntimeError("COMMAND_DENIED: not ready to arm")
        self.d.armed = True; print("action: armed")
    async def set_takeoff_altitude(self, m): self.d.alt = m; print(f"action: takeoff altitude {m} m")
    async def takeoff(self):
        if not self.d.armed: raise RuntimeError("COMMAND_DENIED: not armed")
        print(f"action: takeoff to {self.d.alt} m")
    async def land(self): print("action: land")
    async def hold(self): print("action: hold")

class Offboard:
    def __init__(self): self.sp = None
    async def set_velocity_ned(self, v):
        self.sp = v
        print(f"offboard: setpoint N={v.north_m_s:.1f} E={v.east_m_s:.1f} D={v.down_m_s:.1f} yaw={v.yaw_deg:.1f}")
    async def start(self):
        if self.sp is None: raise RuntimeError("NO_SETPOINT_SET: send a setpoint before start()")
        print("offboard: started")
    async def stop(self): print("offboard: stopped")

class Telemetry:
    def __init__(self, d): self.d = d
    async def health(self):
        for ok in (False, False, True):
            await asyncio.sleep(0.01)
            self.d.ready = ok
            yield Health(ok)

class System:
    def __init__(self):
        self.ready, self.armed, self.alt = False, False, 2.5
        self.action, self.offboard, self.telemetry = Action(self), Offboard(), Telemetry(self)
    async def connect(self, system_address="udp://:14540"):
        print(f"connected to {system_address}")
'''

IN_AIR = '''
async def get_flying(drone):
    """Already written for you: connect, wait for health, arm and take off."""
    await drone.connect()
    async for h in drone.telemetry.health():
        if h.is_global_position_ok and h.is_home_position_ok:
            break
    await drone.action.arm()
    await drone.action.takeoff()
'''

DRONE_IND = dict(
    key="drone_industrial",
    page=dict(
        tagline="Program drones the way real autopilots are programmed: Tello SDK, async Python, NED frames and failsafes.",
        level="Industrial",
        audience=("Class 9 to 12 and university students. You need Python basics (variables, loops, functions); "
                  "the Drone Coding course is a good start. No drone to buy: every flight happens in the virtual "
                  "drone lab."),
        accent="#0F766E",
        guide="IgniteLab_6_Industrial_Drone_Programming_Guide.pdf",
        order=6,
        outcomes=[
            "Fly a drone with real Tello SDK text commands, and check every reply",
            "Plan flights in the body, NED and lab frames, and convert between them",
            "Write async Python with async, await, asyncio.gather and tasks",
            "Fly in the MAVSDK style: health checks, arm, takeoff and offboard velocity setpoints",
            "Read telemetry streams and hold a position with a P controller",
            "Add a geofence, battery failsafes and return to launch",
            "Build an autonomous delivery with a watchdog, and explain ROS 2 nodes, topics and frames",
        ],
    ),
    title="Industrial Drone Programming",
    description=(
        "Program drones the way real autopilots are programmed. For class 9 to 12 and university students. "
        "Start with Tello SDK text commands, then fly in the style of MAVSDK, the library used with PX4 drones: "
        "async Python, the NED frame, offboard velocity setpoints, telemetry, geofences and failsafes. End with an "
        "autonomous delivery and the ideas behind ROS 2. Every flight happens in the virtual drone lab: no drone to "
        "buy. 8 weeks: one live online class, three graded tasks and one lab mission each week."
    ),
    live_minutes=75,
    # Sold on its own, not in any plan; only week 1 is free. Unpublished until the lab's Industrial mode exists
    # (docs/PRO_TRACK_PLAN.md, section 8).
    free_weeks=1,
    published=False,
    weeks=[
        # ------------------------------------------------------------------ week 1
        dict(
            title="From toy commands to real ones",
            tagline="See how a real drone is told what to do, and send your first Tello SDK commands.",
            topics=["How an autopilot, a flight controller and your program fit together",
                    "The Tello SDK: text commands over Wi-Fi", "Replies: ok and error",
                    "Limits: 20 to 500 cm, speed 10 to 100 cm/s", "Turning a kids' program into Tello commands"],
            live_note=lab(1, "Tello"),
            tasks=[
                T("Kids to Tello", 20,
                  "Turn the kids' program in the list into Tello SDK commands and print one per line. "
                  "turn_right becomes cw, turn_left becomes ccw, and the other names stay the same. A command with a "
                  "number gets a space and the number: forward 100.",
                  'program = [("takeoff", None), ("forward", 100), ("turn_right", 90), ("up", 50), ("land", None)]\n'
                  'names = {"turn_right": "cw", "turn_left": "ccw"}\n'
                  "# Print each Tello command on its own line\n",
                  'program = [("takeoff", None), ("forward", 100), ("turn_right", 90), ("up", 50), ("land", None)]\n'
                  'names = {"turn_right": "cw", "turn_left": "ccw"}\n'
                  "for name, value in program:\n"
                  "    word = names.get(name, name)\n"
                  "    if value is None:\n"
                  "        print(word)\n"
                  "    else:\n"
                  '        print(f"{word} {value}")\n',
                  "takeoff\nforward 100\ncw 90\nup 50\nland"),
                T("In range?", 30,
                  "A Tello move must be from 20 to 500 cm, or the drone replies error. For each move print the "
                  "command and ok or error, like forward 100: ok.",
                  'moves = [("forward", 100), ("left", 15), ("up", 600), ("back", 20)]\n'
                  "# Check each move and print ok or error\n",
                  'moves = [("forward", 100), ("left", 15), ("up", 600), ("back", 20)]\n'
                  "for name, cm in moves:\n"
                  '    reply = "ok" if 20 <= cm <= 500 else "error"\n'
                  '    print(f"{name} {cm}: {reply}")\n',
                  "forward 100: ok\nleft 15: error\nup 600: error\nback 20: ok"),
                T("Route time", 40,
                  "After speed 50 the Tello flies at 50 cm/s. Add up the route's moves and work out the flying time. "
                  "Print Total: 430 cm and Time: 8.6 s on two lines.",
                  "route = [100, 250, 80]\nspeed = 50\n# Print the total distance and the time\n",
                  "route = [100, 250, 80]\nspeed = 50\n"
                  "total = sum(route)\n"
                  'print(f"Total: {total} cm")\n'
                  'print(f"Time: {total / speed} s")\n',
                  "Total: 430 cm\nTime: 8.6 s"),
            ],
        ),
        # ------------------------------------------------------------------ week 2
        dict(
            title="The Tello SDK in depth",
            tagline="Fly to points with go, turn the short way round, and stop when a reply says error.",
            topics=["go x y z speed: fly straight to a point", "cw and ccw: picking the shorter turn",
                    "Mission pads and the mon command", "Building a command list from a plan",
                    "Checking every reply before the next command"],
            live_note=lab(2, "Tello"),
            tasks=[
                T("Plan to go commands", 30,
                  "Each waypoint is (x, y, z) in cm from where the drone is now. Print a go command for each, at "
                  "speed 60, like go 100 0 50 60.",
                  "waypoints = [(100, 0, 50), (0, 100, 0), (-100, -100, -50)]\nspeed = 60\n"
                  "# Print one go command per waypoint\n",
                  "waypoints = [(100, 0, 50), (0, 100, 0), (-100, -100, -50)]\nspeed = 60\n"
                  "for x, y, z in waypoints:\n"
                  '    print(f"go {x} {y} {z} {speed}")\n',
                  "go 100 0 50 60\ngo 0 100 0 60\ngo -100 -100 -50 60"),
                T("Read the replies", 40,
                  "The drone answered each command in order. Print Command 1 ok, Command 2 ok, and so on. At the "
                  "first error print Failed at command 3: up 600 (its number and text) and stop: a real program "
                  "must not send more commands after an error.",
                  'commands = ["takeoff", "forward 100", "up 600", "land"]\n'
                  'replies = ["ok", "ok", "error", "ok"]\n'
                  "# Go through the replies; stop at the first error\n",
                  'commands = ["takeoff", "forward 100", "up 600", "land"]\n'
                  'replies = ["ok", "ok", "error", "ok"]\n'
                  "for i in range(len(commands)):\n"
                  '    if replies[i] == "ok":\n'
                  '        print(f"Command {i + 1} ok")\n'
                  "    else:\n"
                  '        print(f"Failed at command {i + 1}: {commands[i]}")\n'
                  "        break\n",
                  "Command 1 ok\nCommand 2 ok\nFailed at command 3: up 600"),
                T("The short way round", 40,
                  "Headings are compass degrees: they grow clockwise. For each (now, target) pair, print the shorter "
                  "Tello turn: cw or ccw and the degrees. If both ways are 180, use cw. Hint: (target - now) % 360 "
                  "is the clockwise turn.",
                  "pairs = [(30, 300), (350, 20), (90, 270)]\n# Print the shorter turn for each pair\n",
                  "pairs = [(30, 300), (350, 20), (90, 270)]\n"
                  "for now, target in pairs:\n"
                  "    cw = (target - now) % 360\n"
                  "    if cw <= 180:\n"
                  '        print(f"cw {cw}")\n'
                  "    else:\n"
                  '        print(f"ccw {360 - cw}")\n',
                  "ccw 90\ncw 30\ncw 180"),
            ],
        ),
        # ------------------------------------------------------------------ week 3
        dict(
            title="Frames: body, NED and the lab",
            tagline="Every number on a drone belongs to a frame. Learn the three you need and how to convert.",
            topics=["The lab frame: x forward, y left, z up", "The NED frame: north, east, down",
                    "The body frame and yaw", "Rotating a body velocity into NED",
                    "Heading and distance to a target with atan2"],
            live_note=lab(3, "Industrial"),
            tasks=[
                T("Lab to NED", 30,
                  "In the lab the drone starts facing north. Lab x (forward) is north, lab y (left) is west and lab "
                  "z (up) is up, all in cm. Convert each point to NED in metres and print it with one decimal, like "
                  "NED: 3.0, -1.5, -1.0.",
                  "points = [(300, 150, 100), (120, -80, 250)]\n# Convert each lab point (cm) to NED (m)\n",
                  "points = [(300, 150, 100), (120, -80, 250)]\n"
                  "for x, y, z in points:\n"
                  "    north = x / 100\n"
                  "    east = -y / 100\n"
                  "    down = -z / 100\n"
                  '    print(f"NED: {north:.1f}, {east:.1f}, {down:.1f}")\n',
                  "NED: 3.0, -1.5, -1.0\nNED: 1.2, 0.8, -2.5"),
                T("Body to NED", 40,
                  "The drone wants to fly forward and right in its own body frame. Turn that into north and east "
                  "speeds with its yaw: vN = f*cos(yaw) - r*sin(yaw), vE = f*sin(yaw) + r*cos(yaw). Print each with "
                  "two decimals, like vN=1.23 vE=1.87.",
                  "import math\ncases = [(30, 2, 1), (90, 2, 0)]  # (yaw degrees, forward m/s, right m/s)\n"
                  "# Print vN and vE for each case\n",
                  "import math\ncases = [(30, 2, 1), (90, 2, 0)]  # (yaw degrees, forward m/s, right m/s)\n"
                  "for yaw, f, r in cases:\n"
                  "    a = math.radians(yaw)\n"
                  "    vn = f * math.cos(a) - r * math.sin(a)\n"
                  "    ve = f * math.sin(a) + r * math.cos(a)\n"
                  '    print(f"vN={vn:.2f} vE={ve:.2f}")\n',
                  "vN=1.23 vE=1.87\nvN=0.00 vE=2.00"),
                T("Heading to the target", 40,
                  "The drone is at north 0, east 0. For each target (north, east) in metres, print the compass "
                  "heading (0 to 359, rounded) and the distance with two decimals: Heading: 135 deg, distance: "
                  "2.83 m. Hint: math.atan2(east, north), then % 360.",
                  "import math\ntargets = [(-2, 2), (3, -4)]\n# Print heading and distance for each target\n",
                  "import math\ntargets = [(-2, 2), (3, -4)]\n"
                  "for n, e in targets:\n"
                  "    heading = round(math.degrees(math.atan2(e, n)) % 360)\n"
                  "    dist = math.hypot(n, e)\n"
                  '    print(f"Heading: {heading} deg, distance: {dist:.2f} m")\n',
                  "Heading: 135 deg, distance: 2.83 m\nHeading: 307 deg, distance: 5.00 m"),
            ],
        ),
        # ------------------------------------------------------------------ week 4
        dict(
            title="Async Python",
            tagline="Real drone code does several things at once. Learn async, await, gather and tasks.",
            topics=["Why blocking code is not enough for a real drone", "async def and await",
                    "asyncio.run and asyncio.sleep", "Running jobs together with asyncio.gather",
                    "Background jobs with asyncio.create_task, and cancelling them"],
            live_note=lab(4, "Industrial"),
            tasks=[
                T("Fly and watch", 30,
                  "fly() and watch() are written for you. Write main() so they run together with asyncio.gather "
                  "(fly first), then run it with asyncio.run(main()). The battery lines should appear while the "
                  "drone flies.",
                  "import asyncio\n\n"
                  "async def fly():\n    print(\"fly: takeoff\")\n    await asyncio.sleep(0.7)\n"
                  "    print(\"fly: at target\")\n\n"
                  "async def watch():\n    for level in (100, 98, 96):\n        print(f\"watch: battery {level}\")\n"
                  "        await asyncio.sleep(0.2)\n\n"
                  "# Write main() and run it\n",
                  "import asyncio\n\n"
                  "async def fly():\n    print(\"fly: takeoff\")\n    await asyncio.sleep(0.7)\n"
                  "    print(\"fly: at target\")\n\n"
                  "async def watch():\n    for level in (100, 98, 96):\n        print(f\"watch: battery {level}\")\n"
                  "        await asyncio.sleep(0.2)\n\n"
                  "async def main():\n    await asyncio.gather(fly(), watch())\n\n"
                  "asyncio.run(main())\n",
                  "fly: takeoff\nwatch: battery 100\nwatch: battery 98\nwatch: battery 96\nfly: at target"),
                T("Together is faster", 40,
                  "Three photo uploads take 0.6, 0.4 and 0.2 seconds. Time them one after another, then together "
                  "with asyncio.gather. Print both times rounded to one decimal: Sequential: 1.2 s and Together: "
                  "0.6 s. Use time.perf_counter().",
                  "import asyncio\nimport time\n\n"
                  "async def upload(seconds):\n    await asyncio.sleep(seconds)\n\n"
                  "async def main():\n    # time the uploads one by one, then together\n    pass\n\n"
                  "asyncio.run(main())\n",
                  "import asyncio\nimport time\n\n"
                  "async def upload(seconds):\n    await asyncio.sleep(seconds)\n\n"
                  "async def main():\n"
                  "    start = time.perf_counter()\n"
                  "    for s in (0.6, 0.4, 0.2):\n        await upload(s)\n"
                  '    print(f"Sequential: {time.perf_counter() - start:.1f} s")\n'
                  "    start = time.perf_counter()\n"
                  "    await asyncio.gather(upload(0.6), upload(0.4), upload(0.2))\n"
                  '    print(f"Together: {time.perf_counter() - start:.1f} s")\n\n'
                  "asyncio.run(main())\n",
                  "Sequential: 1.2 s\nTogether: 0.6 s"),
                T("Heartbeat in the background", 40,
                  "Real drones send a heartbeat message all the time. Start heartbeat() as a background task with "
                  "asyncio.create_task, then do the mission: print arm, wait 0.3 s, print takeoff, wait 0.2 s, "
                  "print land, and cancel the heartbeat task.",
                  "import asyncio\n\n"
                  "async def heartbeat():\n    n = 1\n    while True:\n        print(f\"heartbeat {n}\")\n"
                  "        n += 1\n        await asyncio.sleep(0.2)\n\n"
                  "async def main():\n    # start the heartbeat task, fly the mission, then cancel it\n    pass\n\n"
                  "asyncio.run(main())\n",
                  "import asyncio\n\n"
                  "async def heartbeat():\n    n = 1\n    while True:\n        print(f\"heartbeat {n}\")\n"
                  "        n += 1\n        await asyncio.sleep(0.2)\n\n"
                  "async def main():\n"
                  "    hb = asyncio.create_task(heartbeat())\n"
                  '    print("arm")\n    await asyncio.sleep(0.3)\n'
                  '    print("takeoff")\n    await asyncio.sleep(0.2)\n'
                  '    print("land")\n    hb.cancel()\n\n'
                  "asyncio.run(main())\n",
                  "arm\nheartbeat 1\nheartbeat 2\ntakeoff\nheartbeat 3\nland"),
            ],
        ),
        # ------------------------------------------------------------------ week 5
        dict(
            title="Flying in the MAVSDK style",
            tagline="Connect, wait for good health, arm, take off and steer with offboard velocity setpoints.",
            topics=["The System object: action, offboard and telemetry", "Waiting for health before arming",
                    "arm, set_takeoff_altitude and takeoff", "Offboard mode: send a setpoint before start()",
                    "VelocityNedYaw and flying by time", "Catching an error and trying again"],
            live_note=lab(5, "Industrial"),
            tasks=[
                T("First armed flight", 40,
                  "The fake drone at the top prints what it does. In run(): connect, wait in an async for loop until "
                  "health shows global and home position ok, then print health ok. Then arm, set the takeoff "
                  "altitude to 2.5 m, take off, wait 0.1 s and land.",
                  FAKE + "\nasync def run():\n    drone = System()\n    # connect, wait for health, arm, take off, land\n\n"
                  "asyncio.run(run())\n",
                  FAKE + "\nasync def run():\n    drone = System()\n"
                  "    await drone.connect(system_address=\"udp://:14540\")\n"
                  "    async for h in drone.telemetry.health():\n"
                  "        if h.is_global_position_ok and h.is_home_position_ok:\n"
                  '            print("health ok")\n            break\n'
                  "    await drone.action.arm()\n"
                  "    await drone.action.set_takeoff_altitude(2.5)\n"
                  "    await drone.action.takeoff()\n"
                  "    await asyncio.sleep(0.1)\n"
                  "    await drone.action.land()\n\n"
                  "asyncio.run(run())\n",
                  "connected to udp://:14540\nhealth ok\naction: armed\naction: takeoff altitude 2.5 m\n"
                  "action: takeoff to 2.5 m\naction: land"),
                T("Setpoint before start", 40,
                  "get_flying() is written for you. After it, try drone.offboard.start() with try/except "
                  "RuntimeError and print start failed: and the error. Then do it properly: send a zero setpoint "
                  "VelocityNedYaw(0.0, 0.0, 0.0, 0.0), start offboard, and stop it.",
                  FAKE + IN_AIR + "\nasync def run():\n    drone = System()\n    await get_flying(drone)\n"
                  "    # try start() too early, then do it properly\n\nasyncio.run(run())\n",
                  FAKE + IN_AIR + "\nasync def run():\n    drone = System()\n    await get_flying(drone)\n"
                  "    try:\n        await drone.offboard.start()\n"
                  "    except RuntimeError as err:\n        print(f\"start failed: {err}\")\n"
                  "    await drone.offboard.set_velocity_ned(VelocityNedYaw(0.0, 0.0, 0.0, 0.0))\n"
                  "    await drone.offboard.start()\n"
                  "    await drone.offboard.stop()\n\nasyncio.run(run())\n",
                  "start failed: NO_SETPOINT_SET: send a setpoint before start()\n"
                  "offboard: setpoint N=0.0 E=0.0 D=0.0 yaw=0.0\noffboard: started\noffboard: stopped"),
                T("Offboard square", 50,
                  "Fly a 2 m square at 1 m/s with velocity setpoints. After get_flying(): send a zero setpoint, "
                  "start offboard, then for each leg in legs send VelocityNedYaw(north, east, 0.0, 0.0) and wait "
                  "0.2 s (in the lab this would be 2 s). Finish with a zero setpoint, stop offboard and land.",
                  FAKE + IN_AIR + "\nlegs = [(1.0, 0.0), (0.0, 1.0), (-1.0, 0.0), (0.0, -1.0)]\n\n"
                  "async def run():\n    drone = System()\n    await get_flying(drone)\n"
                  "    # zero setpoint, start, four legs, zero setpoint, stop, land\n\nasyncio.run(run())\n",
                  FAKE + IN_AIR + "\nlegs = [(1.0, 0.0), (0.0, 1.0), (-1.0, 0.0), (0.0, -1.0)]\n\n"
                  "async def run():\n    drone = System()\n    await get_flying(drone)\n"
                  "    stop = VelocityNedYaw(0.0, 0.0, 0.0, 0.0)\n"
                  "    await drone.offboard.set_velocity_ned(stop)\n"
                  "    await drone.offboard.start()\n"
                  "    for north, east in legs:\n"
                  "        await drone.offboard.set_velocity_ned(VelocityNedYaw(north, east, 0.0, 0.0))\n"
                  "        await asyncio.sleep(0.2)\n"
                  "    await drone.offboard.set_velocity_ned(stop)\n"
                  "    await drone.offboard.stop()\n"
                  "    await drone.action.land()\n\nasyncio.run(run())\n",
                  "offboard: setpoint N=0.0 E=0.0 D=0.0 yaw=0.0\noffboard: started\n"
                  "offboard: setpoint N=1.0 E=0.0 D=0.0 yaw=0.0\noffboard: setpoint N=0.0 E=1.0 D=0.0 yaw=0.0\n"
                  "offboard: setpoint N=-1.0 E=0.0 D=0.0 yaw=0.0\noffboard: setpoint N=0.0 E=-1.0 D=0.0 yaw=0.0\n"
                  "offboard: setpoint N=0.0 E=0.0 D=0.0 yaw=0.0\noffboard: stopped\naction: land"),
            ],
        ),
        # ------------------------------------------------------------------ week 6
        dict(
            title="Telemetry and control loops",
            tagline="Read the drone's data as a stream, and use it to steer: the P controller.",
            topics=["Telemetry streams and async for", "Stopping a stream when a goal is met",
                    "Error, gain and the P controller", "Limiting the speed (saturation)",
                    "Wind and steady-state error"],
            live_note=lab(6, "Industrial"),
            tasks=[
                T("Read a stream", 30,
                  "altitude_stream() gives the down position (NED, metres) as the drone climbs. Use async for to "
                  "print altitude 0.5 m and so on (altitude is minus down). Stop when the altitude reaches 2 m or "
                  "more, and print reached 2 m after 4 samples.",
                  "import asyncio\n\n"
                  "async def altitude_stream():\n    for down in (-0.5, -1.0, -1.6, -2.1, -2.5):\n"
                  "        await asyncio.sleep(0.01)\n        yield down\n\n"
                  "async def main():\n    # read the stream and stop at 2 m\n    pass\n\nasyncio.run(main())\n",
                  "import asyncio\n\n"
                  "async def altitude_stream():\n    for down in (-0.5, -1.0, -1.6, -2.1, -2.5):\n"
                  "        await asyncio.sleep(0.01)\n        yield down\n\n"
                  "async def main():\n    count = 0\n    async for down in altitude_stream():\n"
                  "        count += 1\n        alt = -down\n        print(f\"altitude {alt:.1f} m\")\n"
                  "        if alt >= 2:\n            print(f\"reached 2 m after {count} samples\")\n            break\n\n"
                  "asyncio.run(main())\n",
                  "altitude 0.5 m\naltitude 1.0 m\naltitude 1.6 m\naltitude 2.1 m\nreached 2 m after 4 samples"),
                T("P controller", 50,
                  "Move from north 0 to north 5 m with a P controller: every 0.5 s, speed = kp * (target - "
                  "position), limited to -2..2 m/s, then position += speed * 0.5. Run 6 steps and print each like "
                  "step 1: v=2.00 pos=1.00.",
                  "target, pos, kp, dt, vmax = 5.0, 0.0, 0.8, 0.5, 2.0\n# Run 6 control steps\n",
                  "target, pos, kp, dt, vmax = 5.0, 0.0, 0.8, 0.5, 2.0\n"
                  "for step in range(1, 7):\n"
                  "    v = kp * (target - pos)\n"
                  "    v = max(-vmax, min(vmax, v))\n"
                  "    pos += v * dt\n"
                  '    print(f"step {step}: v={v:.2f} pos={pos:.2f}")\n',
                  "step 1: v=2.00 pos=1.00\nstep 2: v=2.00 pos=2.00\nstep 3: v=2.00 pos=3.00\n"
                  "step 4: v=1.60 pos=3.80\nstep 5: v=0.96 pos=4.28\nstep 6: v=0.58 pos=4.57"),
                T("Wind pushes back", 50,
                  "Same controller, but a wind pushes the drone back at 0.4 m/s: position += (v - 0.4) * dt. Run "
                  "40 steps and print Final: 4.50 m, error 0.50 m. A P controller alone never quite reaches the "
                  "target in a steady wind.",
                  "target, pos, kp, dt, vmax, wind = 5.0, 0.0, 0.8, 0.5, 2.0, 0.4\n# Run 40 steps with wind\n",
                  "target, pos, kp, dt, vmax, wind = 5.0, 0.0, 0.8, 0.5, 2.0, 0.4\n"
                  "for step in range(40):\n"
                  "    v = max(-vmax, min(vmax, kp * (target - pos)))\n"
                  "    pos += (v - wind) * dt\n"
                  'print(f"Final: {pos:.2f} m, error {target - pos:.2f} m")\n',
                  "Final: 4.50 m, error 0.50 m"),
            ],
        ),
        # ------------------------------------------------------------------ week 7
        dict(
            title="Safety: geofence and failsafes",
            tagline="A real drone must protect itself and people. Fences, battery rules and return to launch.",
            topics=["Geofence: a box the drone may not leave", "Failsafe actions: warn, return to launch, land",
                    "Battery thresholds 25, 15 and 8 percent", "Offboard loss: when setpoints stop",
                    "Is there enough battery to get home?"],
            live_note=lab(7, "Industrial"),
            tasks=[
                T("Geofence check", 30,
                  "The fence: north 0 to 20 m, east -10 to 10 m, and no higher than 15 m (down must be -15 or "
                  "more). Check each setpoint in this order and print 1: inside, or the first rule it breaks: "
                  "outside (north), outside (east) or outside (too high).",
                  "setpoints = [(5, 2, -10), (25, 0, -5), (10, -12, -5), (10, 0, -18)]\n"
                  "# Check each setpoint against the fence\n",
                  "setpoints = [(5, 2, -10), (25, 0, -5), (10, -12, -5), (10, 0, -18)]\n"
                  "for i, (n, e, d) in enumerate(setpoints, start=1):\n"
                  "    if not 0 <= n <= 20:\n        result = \"outside (north)\"\n"
                  "    elif not -10 <= e <= 10:\n        result = \"outside (east)\"\n"
                  "    elif d < -15:\n        result = \"outside (too high)\"\n"
                  "    else:\n        result = \"inside\"\n"
                  '    print(f"{i}: {result}")\n',
                  "1: inside\n2: outside (north)\n3: outside (east)\n4: outside (too high)"),
                T("Battery failsafe", 40,
                  "Read the battery once a minute. At 25 % or less: warning. At 15 % or less: return to launch. At "
                  "8 % or less: land now. Above 25: normal. Print a line only when the state changes, like "
                  "62%: normal.",
                  "readings = [62, 41, 28, 24, 19, 14, 9, 7]\n# Print the state each time it changes\n",
                  "readings = [62, 41, 28, 24, 19, 14, 9, 7]\n"
                  "state = None\n"
                  "for b in readings:\n"
                  "    if b <= 8:\n        new = \"land now\"\n"
                  "    elif b <= 15:\n        new = \"return to launch\"\n"
                  "    elif b <= 25:\n        new = \"warning\"\n"
                  "    else:\n        new = \"normal\"\n"
                  "    if new != state:\n        print(f\"{b}%: {new}\")\n        state = new\n",
                  "62%: normal\n24%: warning\n14%: return to launch\n7%: land now"),
                T("Enough to get home?", 50,
                  "Return to launch climbs from 10 m to 30 m at 2 m/s, flies home at 10 m/s, then comes down 30 m "
                  "at 1 m/s. It uses 0.3 % battery a second, and we keep 5 % spare. Print the distance home, the "
                  "RTL time, the battery needed, and then Battery 20 %: go home now (or keep flying if there is "
                  "enough).",
                  "import math\nnorth, east = 120, -90   # metres from home\nbattery = 20\n"
                  "# Work out distance, time, battery needed, and decide\n",
                  "import math\nnorth, east = 120, -90   # metres from home\nbattery = 20\n"
                  "dist = math.hypot(north, east)\n"
                  "time = (30 - 10) / 2 + dist / 10 + 30 / 1\n"
                  "need = time * 0.3 + 5\n"
                  'print(f"Distance home: {dist:.0f} m")\n'
                  'print(f"RTL time: {time:.0f} s")\n'
                  'print(f"Battery needed: {need:.1f} %")\n'
                  'decision = "go home now" if battery < need else "keep flying"\n'
                  'print(f"Battery {battery} %: {decision}")\n',
                  "Distance home: 150 m\nRTL time: 55 s\nBattery needed: 21.5 %\nBattery 20 %: go home now"),
            ],
        ),
        # ------------------------------------------------------------------ week 8
        dict(
            title="Autonomous delivery and ROS 2",
            tagline="Put it all together: a delivery with a watchdog. Then meet nodes, topics and frames.",
            topics=["A mission task and a watchdog task", "Cancelling a mission safely",
                    "ROS 2 ideas: nodes, topics and messages", "PX4 and ROS 2: the uXRCE-DDS bridge",
                    "TF: chaining frames from the camera to the map"],
            live_note=lab(8, "Industrial"),
            boss=True,
            tasks=[
                T("Delivery with a watchdog", 60,
                  "mission() flies the legs; watchdog() reads the battery every 0.2 s and prints it. When the "
                  "battery is 25 % or less it prints watchdog: battery 24 %, return to launch and cancels the "
                  "mission. In main(): start both as tasks (mission first), await the mission, catch "
                  "asyncio.CancelledError and print mission aborted.",
                  "import asyncio\n\nlegs = [(20, 0), (20, 15), (0, 15), (0, 0)]\n"
                  "battery = [40, 35, 31, 27, 24, 20]\n\n"
                  "async def mission():\n    for n, e in legs:\n        print(f\"leg: fly to {n}, {e}\")\n"
                  "        await asyncio.sleep(0.5)\n\n"
                  "async def watchdog(task):\n    # print each reading; at 25 % or less, warn and cancel the task\n"
                  "    pass\n\n"
                  "async def main():\n    # start mission and watchdog as tasks, await the mission\n    pass\n\n"
                  "asyncio.run(main())\n",
                  "import asyncio\n\nlegs = [(20, 0), (20, 15), (0, 15), (0, 0)]\n"
                  "battery = [40, 35, 31, 27, 24, 20]\n\n"
                  "async def mission():\n    for n, e in legs:\n        print(f\"leg: fly to {n}, {e}\")\n"
                  "        await asyncio.sleep(0.5)\n\n"
                  "async def watchdog(task):\n"
                  "    for b in battery:\n"
                  "        if b <= 25:\n"
                  "            print(f\"watchdog: battery {b} %, return to launch\")\n"
                  "            task.cancel()\n"
                  "            return\n"
                  "        print(f\"watchdog: battery {b} %\")\n"
                  "        await asyncio.sleep(0.2)\n\n"
                  "async def main():\n"
                  "    m = asyncio.create_task(mission())\n"
                  "    w = asyncio.create_task(watchdog(m))\n"
                  "    try:\n        await m\n"
                  "    except asyncio.CancelledError:\n        print(\"mission aborted\")\n"
                  "    await w\n\n"
                  "asyncio.run(main())\n",
                  "leg: fly to 20, 0\nwatchdog: battery 40 %\nwatchdog: battery 35 %\nwatchdog: battery 31 %\n"
                  "leg: fly to 20, 15\nwatchdog: battery 27 %\nwatchdog: battery 24 %, return to launch\n"
                  "mission aborted"),
                T("Nodes and topics", 40,
                  "Bus is a tiny topic system like ROS 2. Write two nodes. failsafe subscribes to /battery: it prints "
                  "failsafe: /battery = 23 and, when the value is 25 or less, prints failsafe: publish /cmd = RTL "
                  "and publishes RTL on /cmd. autopilot subscribes to /cmd and prints autopilot: /cmd = RTL. Then "
                  "publish 23 on /battery.",
                  "class Bus:\n    def __init__(self):\n        self.subs = {}\n"
                  "    def subscribe(self, topic, callback):\n        self.subs.setdefault(topic, []).append(callback)\n"
                  "    def publish(self, topic, msg):\n        for cb in self.subs.get(topic, []):\n"
                  "            cb(topic, msg)\n\nbus = Bus()\n\n"
                  "# write the failsafe and autopilot callbacks, subscribe them, then publish 23 on /battery\n",
                  "class Bus:\n    def __init__(self):\n        self.subs = {}\n"
                  "    def subscribe(self, topic, callback):\n        self.subs.setdefault(topic, []).append(callback)\n"
                  "    def publish(self, topic, msg):\n        for cb in self.subs.get(topic, []):\n"
                  "            cb(topic, msg)\n\nbus = Bus()\n\n"
                  "def failsafe(topic, msg):\n"
                  '    print(f"failsafe: {topic} = {msg}")\n'
                  "    if msg <= 25:\n"
                  '        print("failsafe: publish /cmd = RTL")\n'
                  '        bus.publish("/cmd", "RTL")\n\n'
                  "def autopilot(topic, msg):\n"
                  '    print(f"autopilot: {topic} = {msg}")\n\n'
                  'bus.subscribe("/battery", failsafe)\n'
                  'bus.subscribe("/cmd", autopilot)\n'
                  'bus.publish("/battery", 23)\n',
                  "failsafe: /battery = 23\nfailsafe: publish /cmd = RTL\nautopilot: /cmd = RTL"),
                T("Chain the frames", 50,
                  "The drone is at N=10, E=5, D=-12 with yaw 90 (facing east). Its camera sits 0.2 m forward and "
                  "0.1 m below the drone's centre, facing the same way. The camera sees a box 3 m forward and 1 m "
                  "right. Find the box in the map (NED) frame and print Box in map: N=9.00 E=8.20 D=-11.90.",
                  "import math\ndrone = (10, 5, -12)      # N, E, D in metres\nyaw = 90\n"
                  "camera_in_body = (0.2, 0, 0.1)   # forward, right, down\n"
                  "box_in_camera = (3, 1, 0)        # forward, right, down\n"
                  "# body point = camera offset + box; then rotate by yaw and add the drone's position\n",
                  "import math\ndrone = (10, 5, -12)      # N, E, D in metres\nyaw = 90\n"
                  "camera_in_body = (0.2, 0, 0.1)   # forward, right, down\n"
                  "box_in_camera = (3, 1, 0)        # forward, right, down\n"
                  "f, r, d = (c + b for c, b in zip(camera_in_body, box_in_camera))\n"
                  "a = math.radians(yaw)\n"
                  "n = drone[0] + f * math.cos(a) - r * math.sin(a)\n"
                  "e = drone[1] + f * math.sin(a) + r * math.cos(a)\n"
                  "dd = drone[2] + d\n"
                  'print(f"Box in map: N={n:.2f} E={e:.2f} D={dd:.2f}")\n',
                  "Box in map: N=9.00 E=8.20 D=-11.90"),
            ],
        ),
    ],
)
