# Robot lab and Learning Engine review (2026-12-05)

Decisions (owner, 2026-12-05): build the robot lab first; two switchable arms (6-axis industrial + 4-5 axis hobby
servo) on one engine; Excel lab uses Formula.js (MIT), not HyperFormula (GPLv3); Python lab loads numpy, pandas and
matplotlib on first use.

Fixed already: admins and super admins had no Robot lab link in their sidebar (LabGate let them in, but the page was
unreachable). Added to the admin and teacher sidebars.

## Robot lab (`/simulation`)

Files: `src/pages/Simulation.jsx` (934 lines, one component), `src/lib/robotArm.js` (visual meshes),
`src/lib/armKinematics.js` (planar IK in degrees), `src/lib/physics.js` (unused).

What's wrong today
- Joints teleport: `joint.rotation[axis] = angle`; no speed, acceleration or torque limits. Scripted moves are eased
  timers, not motors.
- J5 and J6 both roll about the same axis, so it is a 5-axis arm, not 6. No wrist yaw, no orientation in FK/IK.
- Joint limits disagree between three files and are never enforced; the claw goes through the table.
- IK clamps joints without re-checking, so it reports success while the tip ends up elsewhere. One elbow solution only.
- "moveTo" interpolates joint angles, so the tip draws a curve, not a straight line.
- Physics steps once per frame: on a 120 Hz screen everything runs twice as fast.
- Gripping is a magnet: within 0.18 m the object's collider is switched off and it is glued to the claw.
- The arm has no colliders; objects are kept on the table by clamping.
- The whole page re-renders 60 times a second; about 10 `window.__*` globals; listeners and the physics world leak;
  StrictMode had to be switched off for this page. User scripts run on the main thread with no stop button.

Missing compared with studying a real arm: DH table and coordinate frames, FK vs IK side by side, multiple IK
solutions, workspace, joint vs linear moves (MoveJ/MoveL), velocity profiles, servo/PID control, payload and torque,
teach pendant (jog in joint/world/tool frames, record and replay points), a robot program language with step/stop,
sensors (encoders, limit switches, homing, gripper force, camera), safety (E-stop, soft limits, speed override,
collisions), graded lessons.

Rebuild plan
- `src/robot/` engine, plain JS, no React: arm specs (DH, limits, max speed/acceleration, masses, motors) for both
  presets; DH forward kinematics with full pose; analytic IK with all branches plus a numeric fallback; Jacobian and
  singularity check; trapezoidal trajectories for MoveJ and MoveL; per-joint servo (PID, torque limit, gravity load)
  at a fixed rate.
- Simulation: Rapier with a fixed time step; arm links as kinematic colliders; grasp only when both jaws touch, held
  by friction/contact force and able to slip when the payload is too heavy.
- Teach pendant UI: jog, frames, speed override, E-stop, waypoints, live joint plots.
- Program: a small robot language (MoveJ, MoveL, Grip, Wait, ...) run step by step, with a program pointer and stop.
- Lessons: frames and DH, FK, IK, trajectories, PID tuning, pick and place, stacking, each with a checked goal.
- Keep: robotArm.js meshes/materials (driven by the spec), camera pointer/pinch controls, mobile CSS, theme.
  Delete: physics.js, magnet grab, eased animation, IK clamping.

## Learning Engine (`/learn`)

Source is the sibling app `C:\Abir\Ignite Lab\learning-engine\src`; `npm run build:engine` copies its build into
`public/learning-engine/`. Edit the source, never the build.

- SQL lab: real (sql.js / SQLite). Three generated sample databases; resets when switching.
- Python lab: real (Pyodide in a worker, timeout). No numpy/pandas/matplotlib, no `input()`, no files, no plots.
- Excel lab: half real (hot-formula-parser, unmaintained, rebuilt per formula; one sheet; no .xlsx).
- Power BI lab: simulated. Field wells become one SQL SELECT with joins hard-coded to the sample data; no DAX, no
  relationships, no slicers or cross-filtering.
- Book to lab: only Markdown ```` ```sql ```` blocks get "Run in Lab". EPUB code blocks are untagged, PDFs get nothing.
  No Python/Excel/BI handoff. Books carry no datasets. No books ship with the app.
- Design: dark only, each lab copies another product's colours (Sheets grey/blue, Excel green, Power BI yellow), book
  in sepia Georgia, emoji icons, ~65 hard-coded colours, ignores the host theme.
- Other: `Learn.jsx` puts the user's email in the iframe URL (unused); all users on one browser share localStorage
  books; quota errors are swallowed so books silently vanish; 2.1 MB single JS chunk.

Upgrade plan
- Per-lab lazy loading; theme and user passed from the host by postMessage; no email in the URL; per-user storage in
  IndexedDB.
- SQL: .sqlite import/export, a saved database per book, schema/ER panel, query plans.
- Python: numpy/pandas/matplotlib on first use (self-hosted, cached), datasets mounted as files, plots as images.
- Excel: Formula.js + own dependency graph, multiple sheets, named ranges, .xlsx import/export, pivot.
- Power BI: real model (relationships UI), a DAX subset compiled to SQL, slicers, cross-filtering.
- One "Try in lab" channel for all four labs, code language detected per block, a "Practice" action on selected PDF
  text, split view book + lab, books that carry their own datasets, and 2-3 starter books.
- One design system in light and dark following the host theme; icons instead of emoji; real book covers.
