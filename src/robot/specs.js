// Arm specifications. Everything inside the engine is SI (metres, kg,
// seconds, newton-metres) and radians; the UI converts to mm and degrees.
//
// Geometry uses standard Denavit-Hartenberg parameters, one row per joint:
//   T(i-1 -> i) = Rz(theta_i + offset) * Tz(d) * Tx(a) * Rx(alpha)
// The robot base frame is Z-up, X forward, like a real controller.

const deg = (d) => (d * Math.PI) / 180;

// A compact 6-axis industrial arm with a spherical wrist. Proportions,
// joint limits and speeds follow a 3 kg-payload desktop industrial robot
// (the ABB IRB 120 class), so the numbers students read here are realistic.
export const INDUSTRIAL_6 = {
  id: "ir6",
  name: "6-axis industrial arm",
  short: "Industrial 6-axis",
  kind: "industrial",
  description:
    "Six revolute joints with a spherical wrist: any reachable position can be reached with any tool orientation. Servo motors with encoders, gearboxes and a PID controller per joint.",
  dh: [
    { a: 0, alpha: -Math.PI / 2, d: 0.29, offset: 0 },
    { a: 0.27, alpha: 0, d: 0, offset: -Math.PI / 2 },
    { a: 0.07, alpha: -Math.PI / 2, d: 0, offset: 0 },
    { a: 0, alpha: Math.PI / 2, d: 0.302, offset: 0 },
    { a: 0, alpha: -Math.PI / 2, d: 0, offset: 0 },
    { a: 0, alpha: 0, d: 0.072, offset: 0 },
  ],
  joints: [
    { name: "J1 base", min: deg(-165), max: deg(165), vmax: deg(250), amax: deg(800) },
    { name: "J2 shoulder", min: deg(-110), max: deg(110), vmax: deg(250), amax: deg(800) },
    { name: "J3 elbow", min: deg(-110), max: deg(70), vmax: deg(250), amax: deg(800) },
    { name: "J4 forearm roll", min: deg(-160), max: deg(160), vmax: deg(320), amax: deg(1200) },
    { name: "J5 wrist bend", min: deg(-120), max: deg(120), vmax: deg(320), amax: deg(1200) },
    { name: "J6 flange roll", min: deg(-360), max: deg(360), vmax: deg(420), amax: deg(1500) },
  ],
  // Mass of each moving link (kg), carried at the middle of the link.
  linkMass: [3.2, 3.0, 2.4, 1.3, 0.6, 0.25],
  // Joint-side motor torque limit (after the gearbox) and the speed at
  // which the motor's torque falls to zero (DC motor torque-speed line).
  torqueMax: [60, 70, 35, 9, 9, 5],
  noLoadSpeed: [deg(420), deg(420), deg(420), deg(540), deg(540), deg(700)],
  // Inertia felt at each joint (motor rotor through the gearbox + link).
  inertia: [0.9, 1.1, 0.35, 0.03, 0.03, 0.01],
  friction: [4, 4, 2, 0.3, 0.3, 0.1], // viscous, N*m per rad/s
  controller: {
    type: "pid",
    gravityFeedForward: true,
    kp: [900, 1100, 420, 40, 40, 14],
    ki: [400, 500, 200, 20, 20, 8],
    kd: [55, 65, 26, 2.2, 2.2, 0.7],
  },
  encoderCounts: 2 ** 17, // counts per joint revolution (17-bit absolute encoder)
  linear: { vmax: 1.0, amax: 3.0, wmax: deg(180), wamax: deg(600) },
  ikMode: "full", // position + full orientation
  homeDeg: [0, 0, 0, 0, 30, 0],
  readyDeg: [0, 10, -20, 0, 100, 0],
  payloadMax: 3,
  linkRadius: [0.075, 0.06, 0.055, 0.045, 0.04, 0.035],
  gripper: {
    // Parallel-jaw electric gripper.
    length: 0.1, // flange to fingertip centre
    mass: 0.9,
    maxOpen: 0.08, // jaw gap, m
    speed: 0.1, // m/s jaw closing speed
    force: 40, // N max grip force
    friction: 0.6, // finger pad friction coefficient
    jawDepth: 0.035,
  },
  reach: 0.58,
  colors: { body: "#e9e6df", joint: "#3a3d44", accent: "#ff6b2b" },
};

// A 5-axis hobby arm built from RC servos (MG996R for the big joints,
// MG90S for the wrist), like classroom Arduino kits. No encoders: hobby
// servos have an internal pot and a simple proportional loop.
export const SERVO_5 = {
  id: "servo5",
  name: "5-axis servo arm",
  short: "Hobby servo arm",
  kind: "servo",
  description:
    "Five RC servos (MG996R, MG90S at the wrist) on aluminium brackets, driven by PWM. Only 5 joints, so the tool can point where you want but cannot take every orientation. Small torque: watch the payload.",
  dh: [
    { a: 0, alpha: Math.PI / 2, d: 0.075, offset: 0 },
    { a: 0.105, alpha: 0, d: 0, offset: Math.PI / 2 },
    { a: 0.1, alpha: 0, d: 0, offset: 0 },
    { a: 0, alpha: Math.PI / 2, d: 0, offset: Math.PI / 2 },
    { a: 0, alpha: 0, d: 0.06, offset: 0 },
  ],
  // RC servos turn 0..180 degrees; servo 90 is the joint's zero here.
  joints: [
    { name: "J1 base", min: deg(-90), max: deg(90), vmax: deg(300), amax: deg(1500) },
    { name: "J2 shoulder", min: deg(-90), max: deg(90), vmax: deg(300), amax: deg(1500) },
    { name: "J3 elbow", min: deg(-135), max: deg(45), vmax: deg(300), amax: deg(1500) },
    // The wrist servo is mounted 30 deg turned so the tool can point down:
    // its 180 deg sweep covers -120..+60 (servo centre at -30).
    { name: "J4 wrist pitch", min: deg(-120), max: deg(60), servoCentre: deg(-30), vmax: deg(450), amax: deg(2500) },
    { name: "J5 wrist roll", min: deg(-90), max: deg(90), vmax: deg(450), amax: deg(2500) },
  ],
  linkMass: [0.09, 0.08, 0.07, 0.03, 0.03],
  // MG996R stall torque ~1.1 N*m at 6 V; MG90S (wrist) ~0.22 N*m. No-load
  // speed 0.17 s/60 deg (MG996R) and 0.1 s/60 deg (MG90S).
  torqueMax: [1.1, 1.1, 1.1, 0.22, 0.22],
  noLoadSpeed: [deg(352), deg(352), deg(352), deg(600), deg(600)],
  inertia: [0.0009, 0.0011, 0.0006, 0.00008, 0.00005],
  friction: [0.004, 0.004, 0.003, 0.0006, 0.0004],
  controller: {
    type: "servo",
    // The servo's internal loop: torque = kp * error past a dead band
    // (~5 us of pulse = 0.5 deg). Full torque at about 3 deg of error.
    kp: [21, 21, 21, 4.2, 4.2],
    kd: [0.12, 0.12, 0.1, 0.02, 0.015],
    deadband: deg(0.5),
  },
  pwm: { minUs: 500, maxUs: 2500 }, // pulse width for 0..180 deg
  linear: { vmax: 0.25, amax: 1.0, wmax: deg(180), wamax: deg(720) },
  ikMode: "approach", // position + tool pointing direction (5 joints)
  homeDeg: [0, 0, 0, 0, 0],
  readyDeg: [0, 20, -70, -40, 0],
  payloadMax: 0.05,
  linkRadius: [0.03, 0.02, 0.018, 0.015, 0.014],
  gripper: {
    length: 0.06,
    mass: 0.04,
    maxOpen: 0.05,
    speed: 0.08,
    force: 6, // a small servo squeezing two fingers
    friction: 0.8, // rubber pads
    jawDepth: 0.03,
  },
  reach: 0.27,
  colors: { body: "#2f6fd6", joint: "#151515", accent: "#ff6b2b" },
};

export const ARMS = [INDUSTRIAL_6, SERVO_5];
export const armById = (id) => ARMS.find((a) => a.id === id) || INDUSTRIAL_6;
export const DEG = 180 / Math.PI;
export const RAD = Math.PI / 180;
