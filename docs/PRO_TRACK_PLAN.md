# Industrial track plan: programming robots and drones the real way

A plan for the **Industrial** track in Robot Lab, for class 9–12 and university students: two paid courses,
**Industrial Robot Programming** and **Industrial Drone Programming**, and the lab modes they use.
Written 8 December 2026, updated the same day with the owner's decisions.

## Owner's decisions (8 December 2026)

1. The track is called **Industrial**.
2. It's priced **higher than, and separate from**, the existing plans. Section 6 has the market prices and a
   proposal.
3. **No physical machines for now.** Everything runs on the virtual arm and the virtual drone in Robot Lab. We
   buy hardware only after the courses earn money (section 7).
4. **Two courses**, one for the robot arm and one for the drone (section 4).
5. Every course element is built, and each course has a **detailed guide book** (section 5).

## 0. The short answer to the owner's question

**Is our lab how real robots are programmed?** Partly.

- **Arm lab: close.** `src/robot/program.js` already reads like a teach-pendant language: `MOVEJ`, `MOVEL`, `SPEED`,
  `PAYLOAD`, `OPEN`/`CLOSE`, points in mm, a camera `FIND`. The arm itself (`specs.js`, `robot.js`) has real joint
  limits, PID loops, torque limits, faults and an emergency stop. What's missing is the vocabulary a factory uses
  every day: points saved from the pendant, tool and work-object frames, speed and zone data, I/O signals and
  safety zones.
- **Drone lab: a kids' layer.** `forward(100)` that waits until the drone arrives is how toy and classroom drones
  are coded (the Tello SDK is almost exactly this). Real autopilots (PX4, ArduPilot) are coded through MAVLink,
  usually with MAVSDK or ROS 2: async code that sends velocity or position setpoints, reads telemetry streams and
  handles failsafes.

**What to do:** keep the kids' commands as the start, and add an Industrial mode to each lab that looks like the
real thing, then a short bridge to ROS 2. Grade it the way we already grade: printed output through Judge0.

## 1. Arm: Industrial mode (RAPID / URScript style)

A second language mode in the arm lab's Code tab: **Kids** (today's language, unchanged) and **Industrial**. Pro is
close to ABB RAPID, with URScript names shown as hints, because RAPID is the most readable and the most taught.
Same parser style as `program.js` (one statement per line, clear error per line), same executor and robot.

### 1.1 What Industrial mode adds

| Feature | In Industrial mode | What exists now |
|---|---|---|
| **MoveJ / MoveL** | `MoveJ p10, v500, z10, tool1;` and `MoveL p20, v200, fine, tool1 \WObj:=table;` | `MOVEJ p`, `MOVEL p` |
| **Taught points (teach pendant)** | Jog the arm, press **Teach**: the lab writes `CONST robtarget p10 := [[x,y,z],[q1,q2,q3,q4]];` into the code at the cursor. A **Points** list shows them; **Go to** and **Modify position** like a real pendant | `p = HERE` by hand |
| **Tool frame (tooldata)** | `tool0` is the flange. `tool1` = gripper TCP, e.g. 110 mm out. Students see the TCP move when they swap tools. A 4-point TCP calibration exercise later | Fixed gripper TCP |
| **Work-object frame (wobjdata)** | `table`, `fixture2`: a frame on the bench. Points taught in a work object stay right when the fixture moves. Lesson: move the fixture, change one frame, the whole program still works | All points in base frame |
| **Speed data** | `v100`, `v500`, `v1000` = TCP speed in mm/s (plus `vmax`). Override slider stays (the `SPEED` %) | `SPEED` % only |
| **Zone data (blending)** | `fine` = stop exactly. `z10`, `z50` = pass within 10/50 mm and round the corner without stopping. Show the rounded path and the cycle time saved | Every move stops |
| **I/O** | `SetDO doGripClose, 1;`, `WaitDI diPartPresent, 1;`, `WaitTime 0.5;`. The gripper and a part sensor are wired to signals; an I/O panel shows them live | `OPEN` / `CLOSE` |
| **Safety** | Protective stop on collision (exists), plus: a safety zone box the TCP may not leave, a reduced-speed zone near a "person" area, a speed limit in manual (250 mm/s, the real T1 rule), and a **stop category** shown in the fault text | Soft limits, faults, e-stop, collisions |
| **Structure** | `PROC main() ... ENDPROC`, `PROC pick() ...`, `FOR i FROM 1 TO 3 DO ... ENDFOR`, `IF ... ENDIF`, `TPWrite "text";` | `REPEAT`, `PRINT` |

Kept out on purpose: full RAPID data types, interrupts, multitasking, `MoveC` (maybe later), offline-program
upload to a real controller.

An Industrial program the lab should run:

```
MODULE PickPlace
  CONST robtarget pPick  := [[0, 0, 0],    [0, 1, 0, 0]];
  CONST robtarget pPlace := [[200, 120, 0], [0, 1, 0, 0]];
  PERS tooldata gripper  := [TRUE, [[0, 0, 110], [1, 0, 0, 0]], [0.2, [0, 0, 50], [1, 0, 0, 0], 0, 0, 0]];
  PERS wobjdata table    := [FALSE, TRUE, "", [[350, -100, 0], [1, 0, 0, 0]], [[0, 0, 0], [1, 0, 0, 0]]];

  PROC main()
    MoveJ Offs(pPick, 0, 0, 80), v500, z20, gripper \WObj:=table;
    MoveL pPick, v100, fine, gripper \WObj:=table;
    SetDO doGrip, 1;
    WaitTime 0.3;
    MoveL Offs(pPick, 0, 0, 80), v200, z10, gripper \WObj:=table;
    MoveJ Offs(pPlace, 0, 0, 80), v500, z20, gripper \WObj:=table;
    MoveL pPlace, v100, fine, gripper \WObj:=table;
    SetDO doGrip, 0;
  ENDPROC
ENDMODULE
```

For beginners the editor accepts a shorter form too (`MoveL pPick, v100, fine;` uses the active tool and work
object), and the error messages say what the full form is.

### 1.2 The same move in five real languages

A table students see in the lab's Help and in week 2 of the course.

| | ABB RAPID | KUKA KRL | FANUC TP | Universal Robots URScript | ROS 2 + MoveIt |
|---|---|---|---|---|---|
| Joint move | `MoveJ p1, v500, z10, tool1;` | `PTP P1 C_PTP` | `J P[1] 50% CNT10` | `movej(q, a=1.4, v=1.0)` | `move_group.set_joint_value_target(q)` then `plan()` / `execute()` |
| Straight move | `MoveL p2, v200, fine, tool1;` | `LIN P2 C_DIS` | `L P[2] 200mm/sec FINE` | `movel(p, a=1.2, v=0.25)` | Cartesian path: `compute_cartesian_path(waypoints)` |
| Point | `robtarget` (pos + quaternion) | `E6POS` (X Y Z A B C) | `P[n]` taught on pendant | `p[x, y, z, rx, ry, rz]` (rotation vector, metres) | `geometry_msgs/Pose` |
| Speed | speeddata `v200` (mm/s) | `$VEL.CP = 0.2` (m/s) | `200mm/sec` or `50%` | `v=` (m/s) | velocity scaling factor |
| Blend | zonedata `z10` / `fine` | `C_DIS`, `$APO.CDIS` | `CNT0..100` / `FINE` | `r=` blend radius | time-parameterised trajectory |
| Tool frame | `tooldata` | `$TOOL`, `TOOL_DATA[n]` | `UTOOL[n]` | `set_tcp(p)` | a link in the URDF + TF |
| Work frame | `wobjdata` | `$BASE`, `BASE_DATA[n]` | `UFRAME[n]` | features (plane, point) | a TF frame |
| I/O | `SetDO do1, 1;` | `$OUT[1] = TRUE` | `DO[1]=ON` | `set_digital_out(1, True)` | a topic or service |
| Where you write it | FlexPendant or RobotStudio | smartPAD or WorkVisual | iPendant (menus, not typed) | PolyScope or a script over TCP | Python / C++ on Linux |

The lesson: **the ideas are the same everywhere** (joint vs straight moves, a taught point, a tool frame, a work
frame, speed, blending, I/O). Learn them once here, and any brand's manual becomes readable.

## 2. Drone: Industrial mode (MAVSDK style) and Tello mode

The drone lab gets a mode switch: **Kids** (today), **Tello** and **Industrial**. The simulator in `sim.js` stays
the same; each mode is a different API over it.

### 2.1 Industrial mode, modelled on MAVSDK-Python

```python
import asyncio
from mavsdk import System
from mavsdk.offboard import VelocityNedYaw

async def run():
    drone = System()
    await drone.connect(system_address="udp://:14540")   # in the lab this connects to the simulator

    async for health in drone.telemetry.health():
        if health.is_global_position_ok and health.is_home_position_ok:
            break

    await drone.action.arm()
    await drone.action.set_takeoff_altitude(2.0)
    await drone.action.takeoff()
    await asyncio.sleep(5)

    await drone.offboard.set_velocity_ned(VelocityNedYaw(0.0, 0.0, 0.0, 0.0))
    await drone.offboard.start()
    await drone.offboard.set_velocity_ned(VelocityNedYaw(1.0, 0.0, 0.0, 0.0))   # 1 m/s north
    await asyncio.sleep(3)
    await drone.offboard.stop()

    await drone.action.return_to_launch()

asyncio.run(run())
```

What students learn, one idea per lesson:

| Idea | In the lab |
|---|---|
| **async / await** | Commands don't block; you `await` them. Two tasks at once: fly, and watch the battery. |
| **Arm, takeoff, land** | Can't arm if "not ready" (no home position yet). Disarm only on the ground. |
| **Offboard velocity setpoints** | `set_velocity_ned(north, east, down, yaw)`. Must send a setpoint *before* `offboard.start()`, or it refuses (as PX4 does). If setpoints stop coming for 0.5 s, the drone falls back to hold (offboard loss failsafe). |
| **NED frame** | North, East, **Down**: climbing is a *negative* down speed. A panel shows the drone's NED axes next to the kids' x/y/z (forward, left, up), so students convert between them. |
| **Telemetry streams** | `async for pos in drone.telemetry.position_velocity_ned()`, `battery()`, `flight_mode()`, `in_air()`. |
| **Geofence** | A box (or circle) round the room. Leaving it triggers the failsafe: hold, then return to launch. Students also check it themselves before sending a setpoint. |
| **Return to launch and failsafes** | Battery under 25 % → warning; under 15 % → automatic RTL; under 8 % → land where it is (the sim already lands at 10 %). Students write their own "watchdog" task that does RTL earlier. |

Only a small part of MAVSDK is copied (names and argument order match the real library, so code moves over
with almost no change). A note in the lab says so, and links the real docs.

**Risk: async in the browser.** The drone lab runs Python with Skulpt. Skulpt parses `async def` but has no
`asyncio`. Options, cheapest first:
1. A small fake `asyncio` (`run`, `sleep`, `gather`, `create_task`) on top of Skulpt's suspensions. Needs a 1–2
   day spike to prove `await` and `async for` work.
2. Load Pyodide (real CPython, ~10 MB) only in the drone's Industrial mode. Heavy on slow mobile data; last resort.

Graded course tasks don't have this problem: Judge0 runs real CPython, so `asyncio` works there (see section 4).

### 2.2 Tello mode: the bridge to a real drone

The Tello SDK is plain text sent over UDP to port 8889: `command`, `takeoff`, `forward 50`, `cw 90`,
`go 100 50 80 30`, `land`, `battery?`. Each reply is `ok`, `error` or a number. Tello EDU adds mission pads
(`mon`, `go x y z speed m1`).

In the lab:
- students type Tello commands (or Python that calls `send("forward 50")`); the sim flies them and shows the
  replies, including the real limits (moves 20–500 cm, speed 10–100 cm/s, `error` when out of range);
- an **Export** button gives a ready Python script (plain `socket`, no extra library) that flies the same program
  on a real Tello from a laptop on the drone's Wi-Fi. A browser can't send UDP, so the real flight is always
  run by a script on the laptop.

The kids' API maps almost one to one: `forward(100)` → `forward 100`, `turn_right(90)` → `cw 90`. Week 1 of the
Industrial Drone course shows exactly this mapping.

## 3. Learning path

| Stage | Who | Arm | Drone | Big idea |
|---|---|---|---|---|
| 1. Kids | Class 6–8 | Kids language, jog, lessons in `lessons.js` | `takeoff()`, `forward()`, sensors, Drone Coding course | Sequence, loops, sensors |
| 2. Bridge | Class 8–9 | Teach points on the pendant, `MoveJ` vs `MoveL` | Tello mode, real text commands | Same moves, real syntax |
| 3. Industrial | Class 9–12, university | Industrial mode: frames, speed and zone data, I/O, safety | Industrial mode: async, NED, offboard, failsafes | How factories and autopilots really work |
| 4. ROS 2 ideas | Class 11–12, university | The arm as a set of nodes | The drone as a set of nodes | Nodes, topics, frames |

Stages 2 to 4 are what the two Industrial courses teach. Stage 4 is taught in week 8 of each course, in the
book and in print-only tasks (a tiny publish/subscribe class, chaining two frames). A "ROS view" panel in the labs
(nodes, live topics, the TF tree `world → base_link → … → tool0`) is used by the week 8 missions (phase F). Real ROS 2
runs on Ubuntu; the books say so and point to the install guide for students who have a PC for it.

## 4. The two courses

Both follow the shape of `scripts/course-books/drone.py`: 8 weeks, one 75-minute live class a week where the
class does that week's lab mission together, graded tasks the server checks by printed output (Judge0), and a lab
mission to finish after class. Week 8 is the boss week. Plain Python (stdlib only), so they run on the normal
runner. `build.py` runs every answer and checks it prints the expected output, and that no starter code passes.

| | Industrial Robot Programming | Industrial Drone Programming |
|---|---|---|
| Course data | `scripts/course-books/robot_industrial.py` | `scripts/course-books/drone_industrial.py` |
| Lab missions and model answers | `scripts/course-books/robot-guide/missions.py` | `scripts/course-books/drone-industrial-guide/missions.py` |
| Guide book | `public/course-books/IgniteLab_5_Industrial_Robot_Programming_Guide.pdf` | `public/course-books/IgniteLab_6_Industrial_Drone_Programming_Guide.pdf` |
| Landing order | 5 | 6 |
| Lab it needs | Arm lab, Industrial mode (section 1) | Drone lab, Tello and Industrial modes (section 2) |

### 4.1 Industrial Robot Programming (weeks)

| Week | Title | Graded tasks | Points |
|---|---|---|---|
| 1 | Industrial robots and the teach pendant | The 250 mm/s rule, Speed override, Can it run? | 90 |
| 2 | Joints and forward kinematics | Degrees and radians, Joint limits, Two-link arm, Turn the base | 140 |
| 3 | Inverse kinematics and reach | In reach?, The elbow angle, Two answers | 120 |
| 4 | MoveJ, MoveL and speed | Move time, Short moves, The slowest joint, Three languages | 150 |
| 5 | Tool and work-object frames | Where is the TCP?, Work object to base, The fixture moved | 120 |
| 6 | Zones, I/O and program structure | Blending saves time, Zone too big, I/O log, A stacking routine | 160 |
| 7 | Safety and cycle time | Inside the safe box, Stopping distance, Slow down near people, Parts per hour | 160 |
| 8 | The full cell, and ROS 2 ideas (boss) | Pick-and-place plan, Cell cycle check, Topics and messages, The TF tree | 200 |

29 tasks, 1140 points. Lab missions: one a week, in the virtual lab, with model answers in the book's teacher section.

### 4.2 Industrial Drone Programming (weeks)

| Week | Title | Graded tasks | Points |
|---|---|---|---|
| 1 | From toy commands to real ones | Kids to Tello, In range?, Route time | 90 |
| 2 | The Tello SDK in depth | Plan to go commands, Read the replies, The short way round | 110 |
| 3 | Frames: body, NED and the lab | Lab to NED, Body to NED, Heading to the target | 110 |
| 4 | Async Python | Fly and watch, Together is faster, Heartbeat in the background | 110 |
| 5 | Flying in the MAVSDK style | First armed flight, Setpoint before start, Offboard square | 130 |
| 6 | Telemetry and control loops | Read a stream, P controller, Wind pushes back | 130 |
| 7 | Safety: geofence and failsafes | Geofence check, Battery failsafe, Enough to get home? | 120 |
| 8 | Autonomous delivery and ROS 2 (boss) | Delivery with a watchdog, Nodes and topics, Chain the frames | 150 |

24 tasks, 950 points. Lab missions: one a week, in the virtual lab, with model answers in the book's teacher section.

## 5. The guide books

Each course has its own book, much longer and more explained than the Drone Coding guide. Made by
`robot-guide/build_guide.py` and `drone-industrial-guide/build_guide.py` (HTML printed to A4 PDF with Chrome), and
they read the course files, so the tasks in the book always match the course. Each book has:

- how the course works, and a tour of the virtual lab and its modes (no machine to buy);
- one chapter per week: what you'll learn, concepts explained step by step with worked examples and real numbers,
  diagrams, an "In industry" box (how ABB, KUKA, FANUC and UR, or PX4, ArduPilot and DJI do it), the lab mission
  with a walkthrough, things to try, check-yourself questions, common mistakes, and a hint for every graded task;
- at the back: command cards, the language comparison table, a glossary in English and Bangla, a safety page,
  and a teacher section (class plan, mission model answers, task answer keys, check-yourself answers).

| | Robot book | Drone book |
|---|---|---|
| Pages (A4) | 63 | 55 |
| Diagrams | 19 | 17 |
| Made from | `robot-guide/build_guide.py`, `chapters.py`, `missions.py` | `drone-industrial-guide/build_guide.py`, `chapters.py`, `figures.py`, `missions.py` |

The robot book's missions use the RAPID-style language of section 1; the drone book's use Tello mode and the
MAVSDK-style Industrial mode of section 2, and says plainly that this copies only a small part of the real library.
The drone book's safety page notes that flying a real drone in Bangladesh needs CAAB permission.

## 6. Price

### 6.1 What similar courses cost (searched 8 December 2026)

| Course | Where | Price | Notes |
|---|---|---|---|
| Robotics Basic to Advance (online, recorded) | Robo Tech Valley | ৳1,799 (list ৳10,000) | Sale price |
| Robotics Course 102 | Robo Tech Valley | ৳2,500 (list ৳5,000) | |
| ROS 2 deep dive, ESP32 IoT | TechtopiaBD | ৳990–৳1,490 | Short recorded courses |
| Mastering Python & AI (36 live classes) | Ostad | ৳3,400 | Live, mass market |
| Full-stack bootcamp | Programming Hero | ৳5,500–৳6,500 | Live bootcamp |
| AI & ML bootcamp | Ostad | ৳5,720–৳8,800 | Live bootcamp |
| Hands-on UAV program (4 weeks, offline) | CUET IT Business Incubator | ৳8,000 | Build and fly |
| Online robotics development (3 months, 30 classes) | Allthezero | from ৳10,000 | Private batch |
| Introduction to Robotics | Coderstrust | ৳12,500 (list ৳15,000) | |
| Drone pilot course, basic / advanced (4 / 7 days) | Avion Aerospace, Dhaka | ৳12,500 / ৳19,500 | In person, with drones |
| Robotics for kids, class 6–8 | Cybernetics Robo | ৳3,200 a month × 4 | In person |
| ROS 2 for Beginners | Udemy | US$120 list, often US$10–15 on sale | Recorded, global |
| ROS 2 Industrial Ready (live) | The Construct | about €2,400 | Global, professional |

Prices come from the providers' pages and listings, may be sale prices, and change by batch. Check again before
launch.

What this tells us:
- Recorded robotics courses in Bangladesh sell cheap (৳1,000–৳2,500) and compete on discounts.
- Live, structured courses with a clear outcome sell for ৳3,400–৳8,800.
- Hands-on robotics and drone training sells for ৳8,000–৳19,500, but needs a room and machines.
- Ours sits between: live classes, graded work and a lab no one else has, but no machine in the student's hands.

### 6.2 Proposal

| Item | Price | What's included |
|---|---|---|
| **One Industrial course** | **৳4,900** (launch batch: ৳3,900) | 8 live classes, all graded tasks, the lab's Industrial mode for that machine for 6 months, the guide book, the certificate |
| **Both courses** | **৳7,900** (launch: ৳6,500) | Both of the above |
| Members on any paid plan | ৳500 off a course | Rewards members without putting the course inside a plan |
| **School / club batch** | ৳2,900 per student per course, min 15 | Teacher dashboard, the school's own live class time |
| Abroad (USD) | US$45 a course, US$75 both | Same as above |

- **Not part of any plan.** All Access does not include it. It's a one-time purchase per course.
- **Week 1 free** for everyone signed in (the other courses give weeks 1–2), so students see the lab mode before
  paying.
- Paid the same way as today: manual bKash/Nagad, confirmed by an admin.
- One batch of 30 students at ৳4,900 is about **৳147,000**; one school batch of 20 is about ৳58,000.
- Why ৳4,900: above mass-market live courses (৳3,400) because it's specialist and university-level, well below
  in-person training (৳8,000–৳19,500) because there's no hardware, and easy to discount to ৳3,900 for the first
  batch without looking cheap.

### 6.3 What the app needs for this

Today a course has no price of its own (only `certificate_price`), and access comes from plans. To sell a course
on its own:
- a migration: `courses.price_bdt`, `courses.price_usd`, `courses.sold_separately` and a `course_purchases` table
  (who, which course, paid, confirmed by, until when);
- the payment page takes "this course" as well as "this plan", and Admin → Payments confirms it the same way;
- the server checks the purchase in module access and in `submit-task`, and plans never unlock these courses;
- the lab's Industrial modes check that the student owns that course (week 1 lessons stay open);
- every new string in English and Bangla.

About 3–4 days of work, tested on PGlite as usual.

## 7. Virtual only, for now

No machines to buy. Everything in both courses runs in the browser:
- the **virtual arm** (the 6-axis industrial arm in `specs.js`) in Industrial mode;
- the **virtual drone** (`sim.js`) in Tello and Industrial modes.

The books say plainly that no robot is needed, and that real hardware is the same ideas with a different
cable. Later, once the courses earn money, a starter kit per class (one Tello or ESP32 drone, one hobby 6-axis
arm with a servo board) costs about ৳35,000–৳55,000; the Tello mode's Export and an Arduino/ESP32 sketch for the
arm are the bridge then. Not planned now.

## 8. Effort, order and what to build first

The course content (tasks, missions, books) is done. What's left is the lab modes the missions use, and the
course purchase.

| Phase | What | Effort | Needed for |
|---|---|---|---|
| **A. Arm Industrial, core** | Parser (MoveJ/MoveL, speed data, `fine`, `Offs`, `PROC main`), Teach and Points list, work objects, `SetDO`/`WaitDI`/`WaitTime`, I/O panel, mode switch, EN/BN strings | **1 week** (first slice) | Robot weeks 1–4 |
| B. Course purchase | Section 6.3 | 3–4 days | Selling either course |
| C. Arm Industrial, the rest | Tool data, zone blending in `trajectory.js`, safety zones and the T1 limit, comparison table in Help | 1.5 weeks | Robot weeks 5–8 |
| — | **Launch Industrial Robot Programming** (run its migration, publish) | | |
| D. Tello mode | Command parser over `sim.js`, real limits and replies | 4–5 days | Drone weeks 1–2 |
| E. Drone Industrial mode | Async spike (Skulpt or Pyodide), MAVSDK-shaped API, NED panel, offboard, telemetry, geofence, failsafes | 2–3 weeks | Drone weeks 3–8 |
| — | **Launch Industrial Drone Programming** | | |
| F. ROS view | Nodes/topics panel, TF tree, in both labs | 1–1.5 weeks | Week 8 mission of both courses |

About **7–8 weeks** to launch both courses; the robot course can be on sale after about 4.5 weeks (A, B, C, F).

**Update 9 December 2026:** `0037` is run. Industrial Drone Programming is published and, until phase B, comes with the plans (the owner chose this over waiting). Industrial Robot Programming is published as a **Beta** (0039): weeks 4 to 8 lab missions arrive with phase C; switch Beta off then.

The courses' migration (`0037`) is written by `build.py` but **not run**. Run it on the live database only after
the lab mode it needs is built, and with the owner's OK.

### 8.1 What the lab must support (from the books' missions)

The mission answers in the books were written for lab modes that don't exist yet, so they are untested. Run
and adjust each one as its lab mode is built.

- **Arm, Industrial mode:** `MODULE`, `CONST`/`PERS` data, `robtarget` (quaternion), `jointtarget`, `tooldata`,
  `wobjdata`; `MoveJ`, `MoveL`, `MoveAbsJ` with `vNNN`, `fine`/`zNN`, `\WObj:=`, `Offs`; `SetDO`/`WaitDI`
  (`doGrip`, `doConveyor`, `diPart`, `diReject`), `WaitTime`, `TPWrite` (with `\Pos:=CRobT()`); `PROC` calls
  with a `num` parameter; `FOR`, `IF`, `WHILE`. Lab: T1/Auto with an enable button and the 250 mm/s cap; Teach and
  a Points list; tools `tool0`, `gripper` (110 mm) and `pen` (145 mm); 3-point work-object and 4-point TCP
  methods; a Move fixture button; blending with Trace and a cycle timer; a Safety tab (allowed box, reduced-speed
  zone, a walking person with scanner fields); Show reach and Show IK solutions; fixtures (pads, reach markers,
  paper, a conveyor with a sensor, a box, a stack plate).
- **Drone, Tello mode:** `send(text)` returning `ok`, `error`, `timeout` or a number; real limits and the
  15-second auto-land; `go x y z speed`, mission pads (`mon`, `go ... m1`), pads m1 and m2 in the room.
- **Drone, Industrial mode:** async Python in the browser (the spike in section 2.1); `System().connect()`,
  `telemetry.health()`, `action.arm` / `set_takeoff_altitude` / `takeoff` / `land` / `hold` /
  `return_to_launch`; `offboard.set_velocity_ned`, `set_position_ned`, `start` (refused until a setpoint is sent),
  `stop`; streams `position_velocity_ned()`, `battery()`, `in_air()`, `flight_mode()`; `gripper.release(1)`;
  failsafes (offboard loss, battery 25 / 15 / 8 %); a NED panel, wind, a drawn geofence, faster battery drain for
  missions 7 and 8.
- **Graded tasks need none of this.** They run on Judge0 today. One thing to check before launch: drone weeks 4
  and 8 time async events about 0.1 s apart; run their answers once on our Judge0 to be sure a slow server
  doesn't change the printed order.

### 8.2 First slice (about one week): Arm Industrial mode, core

Done means a student can open the arm lab, pick **Industrial**, teach three points by jogging, and run a pick and
place written in RAPID style, with I/O for the gripper.

1. **Mode switch** in the arm Code tab: Kids / Industrial. Kids is untouched. (half a day)
2. **Industrial parser**, new file `src/robot/program_industrial.js`, compiling to the same instructions
   `execute()` already runs: `MoveJ`, `MoveL` with `vNNN` (mm/s) and `fine` (zones other than `fine` parse and run
   as `fine`, with a note "blending comes later"); `Offs(p, x, y, z)`; `PROC main() ... ENDPROC`;
   `FOR ... ENDFOR`; `WaitTime`; `TPWrite`. Clear one-line errors, like today. (2 days)
3. **Teach pendant**: a **Teach** button in Jog that inserts a `CONST robtarget pN := ...;` line, a **Points**
   list with Go to and Modify. (1 day)
4. **Work object**: one `wobjdata table` with a frame on the bench, drawn in the 3D view. (1 day)
5. **I/O**: `SetDO doGrip, 0/1` drives the gripper; `WaitDI diPart, 1` reads a part sensor; a small I/O panel.
   (half a day)
6. **Strings and checks**: every new label, button, error and hint in English and Bangla; `npm run lint` and
   `npm run build` pass. (1 day)

Phase B (course purchase) comes next, so the robot course can be sold as soon as phases C and F are done.

**Status (8 December 2026): built, not committed.**
- Files: `src/robot/program_industrial.js` (parser and runner), `src/pages/robotlab/IndustrialPanel.jsx` and
  `ProgramParts.jsx`, and `src/i18n/strings/robot.js` (English and Bangla), plus small additions to
  `src/robot/lab.js` and `ProgramPanel.jsx`.
- Checked in the browser:
  - the pick-and-place example puts the red block on pad 1;
  - the work-object square runs in `wobjTable`;
  - Teach, Go to and Modify work;
  - errors show in Bangla.

How it differs from the list above:
- Also built: `MoveAbsJ`, `IF`/`ELSEIF`/`ELSE`, `WHILE`, `VAR num` with `:=`, calls to other PROCs, `RETURN`,
  `Stop`, `TPWrite \Num` and `\Pos:=CRobT()`, and `WaitDI \MaxTime`.
- Signals are `doGrip` (out), `diGripped` and `diTray` (in). The books' `diPart`, `diReject` and `doConveyor` need
  the conveyor (phase C).
- Work objects come from the program's own `wobjdata` (drawn as axes in the 3D view), not a fixed one.
- `tool0` and `tGripper` both move the gripper's tip until tool data is built (phase C). The Help says so.
- The rest of the arm lab's screens (Jog, Lessons, Data, the Kids program buttons) are still English only, as
  before. Translating them is separate work.

### 8.3 Drone lab: Tello and Industrial modes

**Status (8 December 2026): built, not committed.** The drone lab has a Kids / Tello / Industrial switch. Tello and
Industrial each fly in their own practice room.

- **Tello:**
  - `send("forward 100")` returns the drone's reply. You must send `command` first, or the reply is "timeout".
  - The real limits apply.
  - Supported: `go x y z speed`, mission pads (`mon`, `go ... m1`, `mid?`) and the read commands.
  - The drone lands by itself after 15 s with no command.
  - **Download for a real Tello** gives a plain-`socket` Python script.
  - Files: `src/drone/tello.js`.
- **Industrial:**
  - async Python on Skulpt. `src/drone/pyasync.js` rewrites `async def`, `await` and `async for`, and keeps a line
    map so errors point at the student's own line.
  - Adds a small `asyncio`: `run`, `sleep`, `create_task`, `gather`, `wait_for`, `CancelledError` and `loop.time()`.
    Tasks really take turns. Sleep uses the sim's clock.
  - `src/drone/autopilot.js` is a PX4-like autopilot. It comes with a copy of the needed part of MAVSDK-Python:
    - `System`, `connect`, `health`;
    - `arm`, `takeoff`, `land`, `hold`, `return_to_launch`;
    - offboard velocity, position and body setpoints (`NO_SETPOINT_SET` before a setpoint);
    - telemetry streams and the gripper.
  - Failsafes: 25 / 15 / 8 % battery, and a geofence with breach prediction.
  - The room has the NED axes, the geofence, blue and green pads, two parcels and a NED readout.
  - Buttons inject low battery and wind.
- **Checked:**
  - All eight lab-mission answers in `drone-industrial-guide/missions.py` fly to the end in a node harness with the
    same code. The low-battery watchdog was tested too.
  - In the browser: both modes and the failsafe buttons, in English and Bangla, at desktop and phone width, with no
    console errors.
- **Fixed in the guide book:** in the `geofence_delivery` and `autonomous` answers, `main()` cancelled the watchdog
  while the watchdog was still sending the drone home. So `return_to_launch()` never went out, and real asyncio does
  the same. Both answers now `await` the watchdog after the mission is aborted. The PDF is rebuilt.
- **Not done yet:**
  - The eight course missions are not yet lab missions with goals and checks. The rooms are practice rooms.
  - The lab's modes are not limited by plan. Like the arm's Industrial mode, any user of the lab can open them,
    including the free taste.
  - `flip`, `curve` and `rc` reply "error".

## 9. Open questions for the owner

1. Prices in section 6.2: accept ৳4,900 a course (launch ৳3,900) and ৳7,900 for both, or set your own?
2. Week 1 free, or weeks 1 and 2 like the other courses?
3. Who teaches the live classes: you, or a hired teacher? (The books' teacher section is written for either.)
