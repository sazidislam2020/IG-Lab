// Lessons: each teaches one idea from real robot-arm practice, with a goal
// the lab checks by itself. Text is kept short; the lab is where you learn.
import { RAD, DEG } from "./specs.js";
import { fixturesFor } from "./world.js";

const near = (a, b, tol) => Math.abs(a - b) <= tol;

export const LESSONS = [
  {
    id: "joints",
    title: "Joints, axes and limits",
    body: [
      "A robot arm is a chain of links joined by motors. Every joint here is revolute: it turns about one axis. J1 turns the whole arm around the base; the next joints lift and bend it; the last ones turn the wrist and the tool.",
      "Each joint has limits. The controller stops a joint at its soft limit before it reaches the mechanical stop. Try jogging past a limit.",
    ],
    tryThis: "Open Jog, choose Joint mode and hold J1 + until the base faces sideways.",
    goal: "Turn J1 to 90 deg (within 3 deg).",
    check: (lab) => near(lab.robot.q[0] * DEG, 90, 3),
  },
  {
    id: "fk",
    title: "Forward kinematics: angles to position",
    body: [
      "Forward kinematics answers: if the joints are at these angles, where is the tool? The controller chains one transform per joint, described by four Denavit-Hartenberg numbers (a, alpha, d, theta). The Data tab shows this arm's DH table.",
      "Turn on Frames to see each joint's coordinate frame: red X, green Y, blue Z. Every joint turns about its own blue Z axis.",
    ],
    tryThis: "Jog joints only (no World mode) and watch X, Y, Z in the tool readout change.",
    goal: (spec) => `Put the tool tip ${spec.kind === "servo" ? 120 : 250} mm above the bench (within 5 mm) using Joint jog.`,
    check: (lab) => near(lab.toolPos()[2] * 1000, lab.spec.kind === "servo" ? 120 : 250, 5),
  },
  {
    id: "ik",
    title: "Inverse kinematics: position to angles",
    body: [
      "Usually you know where the tool must go, not the angles. Inverse kinematics solves the angles for you. In World mode the jog buttons move the tool along X, Y and Z, and the controller solves IK 125 times a second.",
      "Tool mode moves along the tool's own axes instead: Z is the direction the gripper points.",
    ],
    tryThis: "Switch Jog to World. Move above the orange pad, then lower Z carefully. Too low and the arm hits the bench: protective stop.",
    goal: "Touch the centre of the orange pad with the fingertips (within 6 mm, tip below 15 mm, no collision).",
    check: (lab) => {
      const [x, y] = fixturesFor(lab.spec).pads[0];
      const p = lab.toolPos();
      return !lab.robot.fault && Math.hypot(p[0] - x, p[1] - y) < 0.006 && p[2] < 0.015 && p[2] > 0;
    },
  },
  {
    id: "solutions",
    title: "One position, several arm shapes",
    body: [
      "IK often has more than one answer. A 6-axis arm can reach the same tool pose with the elbow up or down, the shoulder facing front or back, and the wrist flipped: up to 8 solutions. Joint limits remove some.",
      "The 5-axis arm has fewer choices, mostly elbow up or down. Turning a joint by a whole 360 deg gives the same shape, so it isn't counted.",
    ],
    tryThis: "In Jog, turn J4 to about 40 deg (on the 5-axis arm, lean J2 forward instead), then press Show IK solutions. Each see-through arm puts the tool in exactly the same place.",
    goal: "Move the arm to one of the other solutions.",
    check: (lab) => lab.events.solutionUsed,
  },
  {
    id: "movel",
    title: "MOVEJ and MOVEL",
    body: [
      "MOVEJ moves every joint from start to end together. It is the fastest way, but the tool follows a curve. MOVEL makes the tool travel a straight line, which you need for inserting, welding, gluing or approaching a part.",
      "For MOVEL the controller solves IK along the whole line first. Near a singularity a joint would have to spin too fast, so the move is refused before it starts.",
    ],
    tryThis: "Load the Square program and run it with Trace on. Then change MOVEL to MOVEJ and compare the paths.",
    goal: "Finish 4 MOVEL moves.",
    check: (lab) => (lab.robot.completed.MOVEL || 0) >= 4,
  },
  {
    id: "speed",
    title: "Speed, acceleration and velocity profiles",
    body: [
      "A motor can't jump to full speed. Every move speeds up, cruises and brakes: a trapezoidal velocity profile. Short or slow moves look different from long fast ones.",
      "The speed override scales velocity, and acceleration with its square, just like the slider on a real teach pendant.",
    ],
    tryThis: "Open Data, watch the velocity plot, and run READY / HOME at 100% and at 20%.",
    goal: "Run a joint move at 100% and another at 25% or less.",
    check: (lab) => lab.events.movejSpeeds.has(100) && [...lab.events.movejSpeeds].some((s) => s <= 25),
  },
  {
    id: "pid",
    title: "Servo control: tuning the loop",
    body: [
      "Each joint has a feedback loop. It compares where the joint should be with what the encoder reads and drives the motor to close the gap. The industrial arm uses PID: P pushes in proportion to the error, I removes the last small error, D damps overshoot.",
      "A hobby RC servo has its own built-in proportional loop with a small dead band, so it never quite reaches the angle under load.",
    ],
    tryThis: "In Data, run a 20 deg step test on J2. Lower Kd and test again: it overshoots. Raise Kp: it gets faster until it rings.",
    goal: (spec) => (spec.kind === "servo" ? "Run a step test on any joint." : "On J2, first lower Kd until a 20 deg step overshoots over 10%. Then tune it back to under 5% overshoot, settling within 0.25 s."),
    check: (lab) => {
      const tests = lab.events.stepTests;
      if (lab.spec.kind === "servo") return tests.length > 0;
      const j2 = tests.filter((t) => t.joint === 1 && Math.abs(t.stepDeg) >= 15);
      const rang = j2.findIndex((t) => t.overshoot > 10);
      return rang >= 0 && j2.slice(rang + 1).some((t) => t.overshoot < 5 && t.settle < 0.25);
    },
  },
  {
    id: "payload",
    title: "Payload and torque",
    body: [
      "Gravity pulls on every link and on whatever the gripper holds. The further out the load, the more torque the shoulder and elbow need. Each motor has a limit, and the gripper can only hold what its friction allows: 2 jaws x friction x grip force must beat the weight.",
      "Real controllers are told the payload, so they can add the right torque before the arm sags. Use PAYLOAD in a program, or the field in Data. The controller applies it while the gripper holds a part, like a grip-load signal.",
    ],
    tryThis: "Pick up the steel part with and without PAYLOAD set. On the industrial arm, then try the 6 kg casting.",
    goal: "Lift the steel part at least 50 mm off the bench.",
    check: (lab) => {
      const held = lab.world.grip.held;
      return !!held && held.id === "steel" && lab.world.partPos("steel")[2] - held.h / 2 > 0.05;
    },
  },
  {
    id: "pick",
    title: "Pick and place",
    body: [
      "A pick-and-place cycle: open, approach above the part with a fast MOVEJ, go straight down with MOVEL, close, straight up, travel, place, release. The camera (FIND) tells you where the part is and how it is turned.",
      "Approaching from above in a straight line stops the fingers from knocking the part over.",
    ],
    tryThis: "Load the Pick program, read it line by line, then Step through it.",
    goal: "Put the red part in the tray and let go of it.",
    check: (lab) => {
      const t = fixturesFor(lab.spec).tray;
      const p = lab.world.partPos("red");
      return !!p && !lab.world.grip.held && Math.abs(p[0] - t.pos[0]) < t.size[0] / 2 && Math.abs(p[1] - t.pos[1]) < t.size[1] / 2 && p[2] < t.wall;
    },
  },
  {
    id: "stack",
    title: "Stacking: precision counts",
    body: [
      "Stacking needs every place to land on top of the last part. Errors add up: the hobby servo arm sags a few millimetres, the industrial arm is within a fraction of a millimetre.",
      "Lower the last few millimetres slowly (SPEED 20) and open only when the part is resting.",
    ],
    tryThis: "Load the Stack program and finish it: blue on red, green on blue.",
    goal: "Stack red, blue and green on the purple pad.",
    check: (lab) => {
      const [x, y] = fixturesFor(lab.spec).pads[1];
      const parts = ["red", "blue", "green"].map((id) => lab.world.partPos(id));
      if (parts.some((p) => !p) || lab.world.grip.held) return false;
      const h = lab.world.parts.find((p) => p.id === "red").h;
      const onPad = parts.every((p) => Math.hypot(p[0] - x, p[1] - y) < h * 0.6);
      const heights = parts.map((p) => p[2]).sort((a, b) => a - b);
      return onPad && heights[0] < h && heights[1] > h * 1.2 && heights[2] > h * 2.2;
    },
  },
];

export const lessonGoal = (lesson, spec) => (typeof lesson.goal === "function" ? lesson.goal(spec) : lesson.goal);
export { RAD };
