// Example programs for the drone lab's Tello and Industrial modes. Titles are i18n keys (drone.ex_*).

export const TELLO_EXAMPLES = [
  {
    id: "tello_first",
    code: `# First Tello flight: send each command, check each reply
plan = ["command", "takeoff", "forward 100", "cw 180", "forward 100", "cw 180", "land"]

for cmd in plan:
    reply = send(cmd)
    print(cmd, "->", reply)
    if reply != "ok":
        send("land")
        break

print("battery:", send("battery?"), "%")
`,
  },
  {
    id: "tello_pads",
    code: `# Mission pads (Tello EDU): the drone starts on m1; m2 is 200 cm forward, 100 cm left
def do(cmd):
    reply = send(cmd)
    print(cmd, "->", reply)
    if reply != "ok":
        send("land")
        raise SystemExit("stopped: " + cmd)

do("command")
do("mon")                  # look for mission pads
do("takeoff")
print("pad below: m" + send("mid?"))
do("go 0 0 80 40 m1")      # centre over m1, 80 cm up
do("go 200 100 80 50 m1")  # fly to where m2 is
do("go 0 0 60 30 m2")      # centre over m2
do("land")
`,
  },
  {
    id: "tello_reads",
    code: `# Read the drone: battery?, height?, time? and speed?
send("command")
send("takeoff")
send("speed 40")
for i in range(4):
    send("go 60 0 20 40")     # 60 cm forward, 20 cm up, in the drone's own frame
    send("cw 90")
    print("height", send("height?"), "| time", send("time?"), "| battery", send("battery?"))
send("land")
`,
  },
];

export const INDUSTRIAL_EXAMPLES = [
  {
    id: "ind_takeoff",
    code: `# Connect, wait for health, arm, take off, read the position, land
import asyncio
from mavsdk import System

async def run():
    drone = System()
    await drone.connect(system_address="udp://:14540")

    print("waiting for the drone to be ready...")
    async for health in drone.telemetry.health():
        if health.is_global_position_ok and health.is_home_position_ok:
            break

    await drone.action.arm()
    await drone.action.set_takeoff_altitude(2.0)
    await drone.action.takeoff()

    # takeoff() returns at once: read telemetry to see the drone climb
    async for pv in drone.telemetry.position_velocity_ned():
        down = pv.position.down_m
        print(f"height {-down:.2f} m")
        if down < -1.9:
            break

    await asyncio.sleep(2)
    await drone.action.land()
    print("landing")

asyncio.run(run())
`,
  },
  {
    id: "ind_offboard",
    code: `# Offboard velocity: a 2 m square at 1 m/s (north, east, down)
import asyncio
from mavsdk import System
from mavsdk.offboard import VelocityNedYaw, OffboardError

STOP = VelocityNedYaw(0.0, 0.0, 0.0, 0.0)
LEGS = [(1, 0), (0, 1), (-1, 0), (0, -1)]

async def run():
    drone = System()
    await drone.connect()
    async for health in drone.telemetry.health():
        if health.is_global_position_ok and health.is_home_position_ok:
            break
    await drone.action.arm()
    await drone.action.takeoff()
    await asyncio.sleep(5)

    await drone.offboard.set_velocity_ned(STOP)   # a setpoint first, or start() fails
    try:
        await drone.offboard.start()
    except OffboardError as err:
        print("offboard failed:", err)
        await drone.action.land()
        return

    for north, east in LEGS:
        print(f"fly north {north} m/s, east {east} m/s")
        await drone.offboard.set_velocity_ned(VelocityNedYaw(north, east, 0.0, 0.0))
        await asyncio.sleep(2)

    await drone.offboard.set_velocity_ned(STOP)
    await asyncio.sleep(1)
    await drone.offboard.stop()
    await drone.action.land()

asyncio.run(run())
`,
  },
  {
    id: "ind_delivery",
    code: `# Position setpoints: drop a parcel on each pad, then come home
import asyncio
from mavsdk import System
from mavsdk.offboard import PositionNedYaw

ALT = 2.0
STOPS = [("blue pad", 4, 2), ("green pad", 4, -2)]   # north, east in m

async def go_to(drone, north, east):
    await drone.offboard.set_position_ned(PositionNedYaw(north, east, -ALT, 0))
    async for pv in drone.telemetry.position_velocity_ned():
        p = pv.position
        if abs(p.north_m - north) < 0.15 and abs(p.east_m - east) < 0.15:
            return

async def run():
    drone = System()
    await drone.connect()
    async for health in drone.telemetry.health():
        if health.is_global_position_ok and health.is_home_position_ok:
            break
    await drone.action.arm()
    await drone.action.set_takeoff_altitude(ALT)
    await drone.action.takeoff()
    await asyncio.sleep(4)

    await drone.offboard.set_position_ned(PositionNedYaw(0, 0, -ALT, 0))
    await drone.offboard.start()
    for name, north, east in STOPS:
        await go_to(drone, north, east)
        await drone.gripper.release(1)
        print("dropped at", name)
    await go_to(drone, 0, 0)
    await drone.offboard.stop()
    await drone.action.land()

asyncio.run(run())
`,
  },
  {
    id: "ind_watchdog",
    code: `# Two tasks at once: fly a long route, and watch the battery.
# While it flies, press "Battery 20%" under Test the failsafes.
import asyncio
from mavsdk import System
from mavsdk.offboard import PositionNedYaw

ALT = 2.0
ROUTE = [(5, 3), (5, -3), (1, -3), (1, 3)] * 3

async def mission(drone):
    await drone.offboard.set_position_ned(PositionNedYaw(0, 0, -ALT, 0))
    await drone.offboard.start()
    for north, east in ROUTE:
        print("leg to", north, east)
        await drone.offboard.set_position_ned(PositionNedYaw(north, east, -ALT, 0))
        await asyncio.sleep(4)
    await drone.offboard.stop()
    await drone.action.return_to_launch()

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
    async for health in drone.telemetry.health():
        if health.is_global_position_ok and health.is_home_position_ok:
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
        print("mission aborted")
        await w       # let the watchdog finish sending the drone home
    w.cancel()

asyncio.run(run())
`,
  },
];
