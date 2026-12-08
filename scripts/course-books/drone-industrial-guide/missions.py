# Model answers for the eight lab missions of Industrial Drone Programming, as printed in the guide book's
# teacher section. Missions 1-2 use the drone lab's Tello mode (send() returns the drone's reply as text);
# missions 3-8 use its Industrial mode (a small MAVSDK-style API, async Python).
#
# The lab's Tello and Industrial modes run these (docs/PRO_TRACK_PLAN.md, section 8.3). Each answer was flown to the
# end in the lab's practice rooms. Fly them again after changing the lab.

TITLES = {
    "tello_first": "First Tello flight",
    "tello_pads": "Mission pad hop",
    "ned_waypoints": "NED waypoints",
    "fly_watch": "Fly and watch",
    "offboard_square": "Offboard square",
    "hold_wind": "Hold against the wind",
    "geofence_delivery": "Geofenced delivery",
    "autonomous": "Autonomous delivery",
}

ORDER = list(TITLES)

SOLUTIONS = {
    "tello_first": """plan = ["command", "takeoff", "forward 100", "cw 180",
        "forward 100", "cw 180", "land"]
for cmd in plan:
    reply = send(cmd)
    print(cmd, "->", reply)
    if reply != "ok":
        send("land")
        break
print("battery:", send("battery?"), "%")
""",
    "tello_pads": """def do(cmd):
    reply = send(cmd)
    print(cmd, "->", reply)
    if reply != "ok":
        send("land")
        raise SystemExit("stopped: " + cmd)

do("command")
do("mon")              # look for mission pads
do("takeoff")
do("go 0 0 80 40 m1")  # centre over pad m1, 80 cm up
do("go 200 100 80 50 m1")  # pad m2 is 200 forward, 100 left of m1
do("go 0 0 60 30 m2")  # centre over m2
do("land")
""",
    "ned_waypoints": """import asyncio
from mavsdk import System
from mavsdk.offboard import PositionNedYaw

WAYPOINTS = [(3, 0), (3, -2), (0, -2), (0, 0)]   # north, east in m
ALT = 1.5

async def reach(drone, n, e):
    async for pv in drone.telemetry.position_velocity_ned():
        p = pv.position
        if abs(p.north_m - n) < 0.15 and abs(p.east_m - e) < 0.15:
            return

async def run():
    drone = System()
    await drone.connect()
    async for h in drone.telemetry.health():
        if h.is_global_position_ok and h.is_home_position_ok:
            break
    await drone.action.arm()
    await drone.action.set_takeoff_altitude(ALT)
    await drone.action.takeoff()
    await asyncio.sleep(4)
    await drone.offboard.set_position_ned(PositionNedYaw(0, 0, -ALT, 0))
    await drone.offboard.start()
    for n, e in WAYPOINTS:
        await drone.offboard.set_position_ned(PositionNedYaw(n, e, -ALT, 0))
        await reach(drone, n, e)
        print("reached", n, e)
    await drone.offboard.stop()
    await drone.action.land()

asyncio.run(run())
""",
    "fly_watch": """import asyncio
from mavsdk import System

async def fly(drone):
    await drone.action.arm()
    await drone.action.takeoff()
    await asyncio.sleep(8)
    await drone.action.land()

async def watch(drone):
    async for b in drone.telemetry.battery():
        print(f"battery {b.remaining_percent:.0f} %")
        await asyncio.sleep(1)

async def run():
    drone = System()
    await drone.connect()
    async for h in drone.telemetry.health():
        if h.is_global_position_ok and h.is_home_position_ok:
            break
    watcher = asyncio.create_task(watch(drone))
    await fly(drone)
    watcher.cancel()

asyncio.run(run())
""",
    "offboard_square": """import asyncio
from mavsdk import System
from mavsdk.offboard import VelocityNedYaw

LEGS = [(1, 0), (0, 1), (-1, 0), (0, -1)]   # 1 m/s for 2 s = 2 m each
STOP = VelocityNedYaw(0, 0, 0, 0)

async def run():
    drone = System()
    await drone.connect()
    async for h in drone.telemetry.health():
        if h.is_global_position_ok and h.is_home_position_ok:
            break
    await drone.action.arm()
    await drone.action.takeoff()
    await asyncio.sleep(4)
    await drone.offboard.set_velocity_ned(STOP)
    await drone.offboard.start()
    for n, e in LEGS:
        await drone.offboard.set_velocity_ned(VelocityNedYaw(n, e, 0, 0))
        await asyncio.sleep(2)
    await drone.offboard.set_velocity_ned(STOP)
    await asyncio.sleep(1)
    await drone.offboard.stop()
    await drone.action.land()

asyncio.run(run())
""",
    "hold_wind": """import asyncio
from mavsdk import System
from mavsdk.offboard import VelocityNedYaw

TARGET_N, TARGET_E, ALT = 2.0, 0.0, 1.5
KP, VMAX = 1.5, 1.5

def limit(v):
    return max(-VMAX, min(VMAX, v))

async def run():
    drone = System()
    await drone.connect()
    async for h in drone.telemetry.health():
        if h.is_global_position_ok and h.is_home_position_ok:
            break
    await drone.action.arm()
    await drone.action.set_takeoff_altitude(ALT)
    await drone.action.takeoff()
    await asyncio.sleep(4)
    await drone.offboard.set_velocity_ned(VelocityNedYaw(0, 0, 0, 0))
    await drone.offboard.start()
    loop = asyncio.get_running_loop()
    start = loop.time()
    async for pv in drone.telemetry.position_velocity_ned():
        p = pv.position
        vn = limit(KP * (TARGET_N - p.north_m))
        ve = limit(KP * (TARGET_E - p.east_m))
        vd = limit(KP * (-ALT - p.down_m))
        await drone.offboard.set_velocity_ned(VelocityNedYaw(vn, ve, vd, 0))
        if loop.time() - start > 20:
            break
    await drone.offboard.stop()
    await drone.action.land()

asyncio.run(run())
""",
    "geofence_delivery": """import asyncio
from mavsdk import System
from mavsdk.offboard import PositionNedYaw

FENCE_N, FENCE_E, MAX_ALT = (0, 6), (-3, 3), 4
PAD = (4, 2)
ALT = 2.0

def inside(n, e, d):
    return FENCE_N[0] <= n <= FENCE_N[1] and FENCE_E[0] <= e <= FENCE_E[1] and -d <= MAX_ALT

async def watchdog(drone, mission):
    async for b in drone.telemetry.battery():
        if b.remaining_percent <= 25:
            print("battery low: return to launch")
            mission.cancel()
            await drone.offboard.stop()
            await drone.action.return_to_launch()
            return

async def deliver(drone):
    goal = (PAD[0], PAD[1], -ALT)
    if not inside(*goal):
        raise SystemExit("pad is outside the fence")
    await drone.offboard.set_position_ned(PositionNedYaw(0, 0, -ALT, 0))
    await drone.offboard.start()
    await drone.offboard.set_position_ned(PositionNedYaw(*goal, 0))
    async for pv in drone.telemetry.position_velocity_ned():
        p = pv.position
        if abs(p.north_m - PAD[0]) < 0.15 and abs(p.east_m - PAD[1]) < 0.15:
            break
    await drone.offboard.stop()
    await drone.action.land()
    print("delivered")

async def run():
    drone = System()
    await drone.connect()
    async for h in drone.telemetry.health():
        if h.is_global_position_ok and h.is_home_position_ok:
            break
    await drone.action.arm()
    await drone.action.set_takeoff_altitude(ALT)
    await drone.action.takeoff()
    await asyncio.sleep(4)
    mission = asyncio.create_task(deliver(drone))
    guard = asyncio.create_task(watchdog(drone, mission))
    try:
        await mission
    except asyncio.CancelledError:
        print("mission aborted")
        await guard   # let the watchdog finish sending the drone home
    guard.cancel()

asyncio.run(run())
""",
    "autonomous": """import asyncio
from mavsdk import System
from mavsdk.offboard import PositionNedYaw

ALT = 2.0
STOPS = [("blue pad", 4, 2), ("green pad", 4, -2)]

async def go_to(drone, n, e):
    await drone.offboard.set_position_ned(PositionNedYaw(n, e, -ALT, 0))
    async for pv in drone.telemetry.position_velocity_ned():
        p = pv.position
        if abs(p.north_m - n) < 0.15 and abs(p.east_m - e) < 0.15:
            return

async def mission(drone):
    await drone.offboard.set_position_ned(PositionNedYaw(0, 0, -ALT, 0))
    await drone.offboard.start()
    for name, n, e in STOPS:
        await go_to(drone, n, e)
        await drone.gripper.release(1)   # drop one parcel
        print("dropped at", name)
    await go_to(drone, 0, 0)
    await drone.offboard.stop()
    await drone.action.land()
    print("home")

async def watchdog(drone, task):
    async for b in drone.telemetry.battery():
        if b.remaining_percent <= 25:
            print(f"watchdog: battery {b.remaining_percent:.0f} %, return to launch")
            task.cancel()
            await drone.offboard.stop()
            await drone.action.return_to_launch()
            return

async def run():
    drone = System()
    await drone.connect()
    async for h in drone.telemetry.health():
        if h.is_global_position_ok and h.is_home_position_ok:
            break
    await drone.action.arm()
    await drone.action.set_takeoff_altitude(ALT)
    await drone.action.takeoff()
    await asyncio.sleep(4)
    m = asyncio.create_task(mission(drone))
    w = asyncio.create_task(watchdog(drone, m))
    try:
        await m
    except asyncio.CancelledError:
        print("mission aborted, going home")
        await w   # let the watchdog finish sending the drone home
    w.cancel()

asyncio.run(run())
""",
}
