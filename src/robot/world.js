// Physics of the work cell (Rapier, fixed time step) and the gripper.
//
// Grasping is decided by forces, not by distance: the jaws close until they
// touch the part; the part is held only if friction from the grip force can
// carry its weight (2 jaws x friction x force >= mass x (g + tool accel)).
// Otherwise it slips out. A held part adds its mass to the arm's payload.
import * as THREE from "three";
import { r2w, w2r, rotToQuat } from "./view.js";
import { col, forward } from "./kinematics.js";

export const PHYS_DT = 1 / 250;
const G = 9.81;

// Parts on the bench, scaled to each arm. Positions in the robot frame (m).
export function partsFor(spec) {
  if (spec.kind === "servo") {
    return [
      { id: "red", label: "Red foam cube", color: "#ef4444", shape: "box", size: 0.022, mass: 0.006, pos: [0.15, -0.06] },
      { id: "blue", label: "Blue wood cube", color: "#3b82f6", shape: "box", size: 0.022, mass: 0.012, pos: [0.14, 0.0], yaw: 0.4 },
      { id: "green", label: "Green wood cube", color: "#22c55e", shape: "box", size: 0.022, mass: 0.012, pos: [0.13, 0.06] },
      { id: "yellow", label: "Yellow cylinder", color: "#facc15", shape: "cyl", size: 0.02, height: 0.03, mass: 0.01, pos: [0.11, -0.11] },
      { id: "steel", label: "Steel cube (heavy)", color: "#9aa3ad", shape: "box", size: 0.026, mass: 0.14, pos: [0.08, -0.06], metal: true },
    ];
  }
  return [
    { id: "red", label: "Red block", color: "#ef4444", shape: "box", size: 0.045, mass: 0.12, pos: [0.38, -0.16] },
    { id: "blue", label: "Blue block", color: "#3b82f6", shape: "box", size: 0.045, mass: 0.12, pos: [0.42, 0.0], yaw: 0.5 },
    { id: "green", label: "Green block", color: "#22c55e", shape: "box", size: 0.045, mass: 0.12, pos: [0.36, 0.15] },
    { id: "yellow", label: "Yellow cylinder", color: "#facc15", shape: "cyl", size: 0.04, height: 0.06, mass: 0.15, pos: [0.3, -0.28] },
    { id: "steel", label: "Steel block 2.5 kg", color: "#9aa3ad", shape: "box", size: 0.06, mass: 2.5, pos: [0.47, 0.22], metal: true },
    { id: "casting", label: "Casting 6 kg (over the 3 kg rating)", color: "#6b4f3a", shape: "box", size: 0.07, mass: 6, pos: [0.25, 0.32], metal: true },
  ];
}

/** Drop-off tray and target pads, robot frame. */
export function fixturesFor(spec) {
  if (spec.kind === "servo") {
    return { tray: { pos: [0.03, -0.17], size: [0.07, 0.07], wall: 0.018 }, pads: [[0.05, 0.12], [0.09, 0.11], [0.13, 0.1]] };
  }
  return { tray: { pos: [0.05, -0.42], size: [0.18, 0.16], wall: 0.05 }, pads: [[0.2, 0.42], [0.3, 0.42], [0.4, 0.42]] };
}

export class World {
  constructor(RAPIER, view, spec) {
    this.R = RAPIER;
    this.view = view;
    this.spec = spec;
    this.world = new RAPIER.World({ x: 0, y: -G, z: 0 });
    this.world.timestep = PHYS_DT;
    // Rapier's defaults allow 5 mm of contact overlap (tuned for metre-sized
    // scenes). Parts here are 20-70 mm, so allow 0.3 mm and solve harder,
    // or stacked parts sink into each other.
    const ip = this.world.integrationParameters;
    ip.normalizedAllowedLinearError = 0.0003;
    ip.numSolverIterations = 8;
    this.parts = [];
    this.stepCount = 0;
    this.grip = { width: spec.gripper.maxOpen, cmd: spec.gripper.maxOpen, force: 0, contact: null, held: null, note: "" };
    this.prevTool = null;
    this.prevVel = [0, 0, 0];
    this.toolAcc = 0;
    this.build();
  }

  build() {
    const R = this.R, w = this.world, spec = this.spec;
    // bench top (y = 0 is the table surface)
    w.createCollider(R.ColliderDesc.cuboid(5, 0.05, 5).setTranslation(0, -0.05, 0).setFriction(0.7));
    // pedestal
    const pr = spec.linkRadius[0] * 1.4;
    w.createCollider(R.ColliderDesc.cylinder(spec.dh[0].d * 0.3, pr).setTranslation(0, spec.dh[0].d * 0.3, 0));
    // tray with walls
    const fx = (this.fixtures = fixturesFor(spec));
    const t = fx.tray, h = t.wall, th = 0.006;
    const trayMat = new THREE.MeshStandardMaterial({ color: "#2f3a4a", roughness: 0.7 });
    const addWall = (cx, cy, sx, sy) => {
      const c = r2w([cx, cy, h / 2]);
      w.createCollider(R.ColliderDesc.cuboid(sx / 2, h / 2, sy / 2).setTranslation(c.x, c.y, c.z));
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sy), trayMat);
      m.position.copy(c);
      m.castShadow = m.receiveShadow = true;
      this.view.objectLayer.add(m);
    };
    const [tx, ty] = t.pos, [sx, sy] = t.size;
    addWall(tx - sx / 2, ty, th, sy);
    addWall(tx + sx / 2, ty, th, sy);
    // robot Y maps to -Z in three; walls along X at ty +- sy/2
    const wallX = (cy) => {
      const c = r2w([tx, cy, h / 2]);
      w.createCollider(R.ColliderDesc.cuboid(sx / 2, h / 2, th / 2).setTranslation(c.x, c.y, c.z));
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, h, th), trayMat);
      m.position.copy(c);
      m.castShadow = true;
      this.view.objectLayer.add(m);
    };
    wallX(ty - sy / 2);
    wallX(ty + sy / 2);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.002, sy), new THREE.MeshStandardMaterial({ color: "#3d4a5c" }));
    floor.position.copy(r2w([tx, ty, 0.001]));
    this.view.objectLayer.add(floor);
    // target pads (painted squares)
    const padSize = spec.kind === "servo" ? 0.03 : 0.06;
    this.padMeshes = fx.pads.map(([x, y], i) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(padSize, padSize),
        new THREE.MeshBasicMaterial({ color: ["#ff6b2b", "#a78bfa", "#22d3ee"][i % 3], transparent: true, opacity: 0.55 })
      );
      m.rotation.x = -Math.PI / 2;
      m.position.copy(r2w([x, y, 0.0012]));
      this.view.objectLayer.add(m);
      return m;
    });
    // arm link colliders (kinematic capsules) + jaws (kinematic boxes)
    this.linkBodies = spec.dh.map((_, i) => {
      const b = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -1, 0));
      const r = spec.linkRadius[i] * 0.9;
      const c = w.createCollider(R.ColliderDesc.capsule(0.05, r), b);
      return { b, c, r, len: 0.1 };
    });
    const g = spec.gripper;
    const th2 = Math.max(0.006, g.maxOpen * 0.12);
    this.jaws = [0, 1].map(() => {
      const b = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
      // rotToQuat maps the box's Y to tool Z (jaw depth) and Z to tool Y (closing)
      w.createCollider(R.ColliderDesc.cuboid(th2 * 1.1, g.jawDepth / 2, th2 / 2).setFriction(1.0), b);
      return b;
    });
    this.resetParts();
  }

  resetParts() {
    const R = this.R, w = this.world;
    for (const p of this.parts) {
      w.removeRigidBody(p.body);
      this.view.objectLayer.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
    }
    this.parts = [];
    this.grip.held = null;
    this.grip.contact = null;
    // Park the arm's colliders below the bench first: they still sit at the
    // old pose, and a part created inside one would be thrown off the bench.
    for (const lb of this.linkBodies || []) lb.b.setTranslation({ x: 0, y: -1, z: 0 }, true);
    for (const j of this.jaws || []) j.setTranslation({ x: 0, y: -1, z: 0 }, true);
    for (const def of partsFor(this.spec)) {
      const s = def.size;
      const h = def.shape === "cyl" ? def.height : s;
      const c = r2w([def.pos[0], def.pos[1], h / 2 + 0.0005]);
      const body = w.createRigidBody(
        R.RigidBodyDesc.dynamic().setTranslation(c.x, c.y, c.z).setRotation(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), def.yaw || 0)).setCcdEnabled(true)
      );
      const vol = def.shape === "cyl" ? Math.PI * (s / 2) ** 2 * h : s ** 3;
      const cd = def.shape === "cyl" ? R.ColliderDesc.cylinder(h / 2, s / 2) : R.ColliderDesc.cuboid(s / 2, s / 2, s / 2);
      cd.setDensity(def.mass / vol).setFriction(def.metal ? 0.45 : 0.7).setRestitution(0.05);
      w.createCollider(cd, body);
      const geo = def.shape === "cyl" ? new THREE.CylinderGeometry(s / 2, s / 2, h, 28) : new THREE.BoxGeometry(s, s, s);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ color: def.color, roughness: def.metal ? 0.35 : 0.6, metalness: def.metal ? 0.8 : 0 })
      );
      mesh.castShadow = mesh.receiveShadow = true;
      this.view.objectLayer.add(mesh);
      this.parts.push({ ...def, h, body, mesh, colliderDesc: cd });
    }
  }

  /**
   * Rapier (0.20) can keep a contact between a part and a kinematic body (jaw
   * or arm link) after they have moved apart, typically just after a release.
   * The solver then shoves the part along with the arm. Find such contacts
   * and give the part a fresh collider, which drops them.
   */
  dropStaleContacts() {
    const w = this.world;
    const arm = [...this.jaws, ...this.linkBodies.map((l) => l.b)].map((b) => b.collider(0));
    for (const p of this.parts) {
      if (p === this.grip.held) continue;
      const pc = p.body.collider(0);
      const stale = arm.some((ac) => {
        let touching = false;
        w.contactPair(pc, ac, (m) => { if (m.numContacts() > 0) touching = true; });
        return touching && !pc.contactCollider(ac, 0.003);
      });
      if (stale) {
        w.removeCollider(pc, false);
        w.createCollider(p.colliderDesc, p.body);
      }
    }
  }

  setGripper(open) {
    this.grip.cmd = open ? this.spec.gripper.maxOpen : 0;
    if (open && this.grip.held) this.release();
  }

  release() {
    const p = this.grip.held;
    if (!p) return;
    p.body.setBodyType(this.R.RigidBodyType.Dynamic, true);
    const v = this.toolVel || [0, 0, 0];
    const vw = r2w(v);
    p.body.setLinvel({ x: vw.x, y: vw.y, z: vw.z }, true);
    this.grip.held = null;
    this.grip.force = 0;
  }

  /** Part geometry seen from the tool: centre in tool frame + width across the jaws. */
  partInJaws(p, tool) {
    const t = p.body.translation();
    const c = w2r(new THREE.Vector3(t.x, t.y, t.z));
    const d = [0, 1, 2].map((k) => c[k] - tool.p[k]);
    const x = col(tool.R, 0), y = col(tool.R, 1), z = col(tool.R, 2);
    const local = [x, y, z].map((a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2]);
    // width of the part along the jaw (tool Y) direction
    const rq = p.body.rotation();
    const q = new THREE.Quaternion(rq.x, rq.y, rq.z, rq.w);
    const axes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)].map((v) => w2r(v.applyQuaternion(q)));
    const half = p.shape === "cyl" ? [p.size / 2, p.h / 2, p.size / 2] : [p.size / 2, p.size / 2, p.size / 2];
    let width;
    if (p.shape === "cyl") {
      // across a cylinder: diameter if the jaws squeeze its round side
      const along = Math.abs(axes[1][0] * y[0] + axes[1][1] * y[1] + axes[1][2] * y[2]);
      width = along > 0.7 ? p.h : p.size;
    } else {
      width = 2 * axes.reduce((s, a, k) => s + Math.abs(a[0] * y[0] + a[1] * y[1] + a[2] * y[2]) * half[k], 0);
    }
    const reachZ = this.spec.gripper.jawDepth;
    const inside = Math.abs(local[0]) < Math.max(half[0], half[2]) + 0.004 && local[2] > -reachZ - p.h / 2 && local[2] < p.h / 2 + 0.004;
    return { local, width, inside: inside && Math.abs(local[1]) < this.spec.gripper.maxOpen / 2 };
  }

  /**
   * One physics step. `robot` is the controller (for its pose); returns
   * a collision message if the arm touched the table.
   */
  step(robot, dt = PHYS_DT) {
    const spec = this.spec, g = spec.gripper, grip = this.grip;
    const fk = robot.fk || forward(spec, robot.q);
    const tool = fk.tool;
    // tool velocity / acceleration (for slip and for throwing on release)
    if (this.prevTool) {
      const v = tool.p.map((x, k) => (x - this.prevTool[k]) / dt);
      const a = Math.hypot(...v.map((x, k) => (x - this.prevVel[k]) / dt));
      this.toolAcc = this.toolAcc * 0.8 + a * 0.2; // smoothed
      this.toolVel = v;
      this.prevVel = v;
    }
    this.prevTool = tool.p.slice();

    // jaws move toward the command, stop on contact
    let target = grip.cmd;
    grip.contact = null;
    if (grip.cmd < grip.width || grip.held) {
      for (const p of this.parts) {
        if (grip.held && p !== grip.held) continue;
        const info = this.partInJaws(p, tool);
        if (info.inside && info.width <= g.maxOpen && grip.width >= info.width - 0.002) {
          if (target < info.width) {
            target = info.width;
            if (grip.width <= info.width + 0.0008) grip.contact = { part: p, info };
          }
        }
      }
    }
    const stepW = g.speed * dt;
    grip.width += Math.max(-stepW, Math.min(stepW, target - grip.width));

    // grip force and the hold decision
    if (grip.contact && grip.cmd < grip.contact.info.width) {
      const p = grip.contact.part;
      grip.force = g.force;
      const capacity = 2 * g.friction * grip.force; // N of friction available
      const need = p.mass * (G + this.toolAcc);
      if (!grip.held) {
        if (capacity >= p.mass * G * 1.05) {
          // hold: the part rides with the jaws
          p.body.setBodyType(this.R.RigidBodyType.KinematicPositionBased, true);
          const t = p.body.translation(), rq = p.body.rotation();
          const pr = w2r(new THREE.Vector3(t.x, t.y, t.z));
          const toolQ = rotToQuat(tool.R);
          const inv = toolQ.clone().invert();
          const d = r2w(pr).sub(r2w(tool.p)).applyQuaternion(inv);
          p.grip = { offset: d, rot: inv.multiply(new THREE.Quaternion(rq.x, rq.y, rq.z, rq.w)) };
          grip.held = p;
          grip.note = `Holding ${p.label}: grip ${capacity.toFixed(1)} N of friction for ${(p.mass * G).toFixed(2)} N of weight.`;
          const declared = robot.payloadSetting;
          if (declared > 0 && Math.abs(declared - p.mass) > Math.max(0.25 * p.mass, 0.05 * this.spec.payloadMax)) {
            grip.note += ` Check PAYLOAD: it says ${declared} kg but the part is ${p.mass} kg, so the arm will ${declared > p.mass ? "jump up" : "sag"}.`;
          }
        } else {
          grip.note = `Slipping: ${p.label} weighs ${(p.mass * G).toFixed(1)} N but the jaws give only ${capacity.toFixed(1)} N of friction (2 x ${g.friction} x ${g.force} N).`;
        }
      } else if (need > capacity) {
        grip.note = `Dropped ${p.label}: moving too hard. It needed ${need.toFixed(1)} N of friction, the jaws give ${capacity.toFixed(1)} N.`;
        this.release();
      }
    } else if (grip.held && grip.cmd >= grip.width) {
      this.release();
    } else if (!grip.contact) {
      grip.force = 0;
    }

    // held part follows the tool
    if (grip.held) {
      const p = grip.held;
      const toolQ = rotToQuat(tool.R);
      const pos = r2w(tool.p).add(p.grip.offset.clone().applyQuaternion(toolQ));
      p.body.setNextKinematicTranslation({ x: pos.x, y: pos.y, z: pos.z });
      const q = toolQ.clone().multiply(p.grip.rot);
      p.body.setNextKinematicRotation({ x: q.x, y: q.y, z: q.z, w: q.w });
    }
    robot.payload = grip.held ? grip.held.mass : 0;
    robot.gripLoaded = !!grip.held;

    // arm colliders follow the links
    const F = fk.frames;
    for (let i = 0; i < spec.dh.length; i++) {
      if (i === 0) continue; // the column sits on the pedestal
      const a = r2w(F[i].p), b = r2w(F[i + 1].p);
      const L = a.distanceTo(b);
      const lb = this.linkBodies[i];
      if (L < 1e-3) { lb.b.setNextKinematicTranslation({ x: 0, y: -1, z: 0 }); continue; }
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const qn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      if (Math.abs(lb.len - L) > 0.002) {
        // resize the capsule to the link length
        this.world.removeCollider(lb.c, false);
        lb.c = this.world.createCollider(this.R.ColliderDesc.capsule(Math.max(0.001, L / 2 - lb.r * 0.3), lb.r), lb.b);
        lb.len = L;
      }
      lb.b.setNextKinematicTranslation({ x: mid.x, y: mid.y, z: mid.z });
      lb.b.setNextKinematicRotation({ x: qn.x, y: qn.y, z: qn.z, w: qn.w });
    }
    const yf = col(tool.R, 1), zf = col(tool.R, 2);
    const th = Math.max(0.006, g.maxOpen * 0.12);
    const toolQ = rotToQuat(tool.R);
    [-1, 1].forEach((side, k) => {
      const c = tool.p.map((v, j) => v - zf[j] * g.jawDepth / 2 + yf[j] * side * (grip.width / 2 + th / 2));
      const wv = r2w(c);
      this.jaws[k].setNextKinematicTranslation({ x: wv.x, y: wv.y, z: wv.z });
      this.jaws[k].setNextKinematicRotation({ x: toolQ.x, y: toolQ.y, z: toolQ.z, w: toolQ.w });
    });

    this.world.step();
    if (++this.stepCount % 10 === 0) this.dropStaleContacts();

    // keep parts that fall off the bench from vanishing forever
    for (const p of this.parts) {
      const t = p.body.translation();
      if (t.y < -1) {
        const c = r2w([p.pos[0], p.pos[1], p.h / 2 + 0.01]);
        p.body.setTranslation({ x: c.x, y: c.y, z: c.z }, true);
        p.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      }
    }

    // collision with the bench: fingertips or any joint below the surface
    const tipZ = tool.p[2] - Math.abs(col(tool.R, 2)[2]) * 0.002;
    const low = F.slice(2).some((f) => f.p[2] < 0.004);
    if (tipZ < -0.003 || low) return "Collision: the arm hit the bench. Protective stop.";
    // held part pushed into the bench
    if (grip.held && grip.held.body.translation().y < grip.held.h / 2 - 0.012) return `Collision: ${grip.held.label} was pushed into the bench. Protective stop.`;
    return null;
  }

  syncMeshes() {
    for (const p of this.parts) {
      const t = p.body.translation(), r = p.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }

  /** What the overhead camera reports for a part: its centre and turn (robot frame). */
  locate(id) {
    const p = this.parts.find((x) => x.id === id || x.label.toLowerCase().startsWith(String(id).toLowerCase()));
    if (!p) return null;
    const t = p.body.translation(), r = p.body.rotation();
    const c = w2r(new THREE.Vector3(t.x, t.y, t.z));
    const q = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    const xAxis = w2r(new THREE.Vector3(1, 0, 0).applyQuaternion(q));
    let yaw = Math.atan2(xAxis[1], xAxis[0]);
    if (p.shape === "box") {
      // a cube looks the same every 90 deg: report the smallest turn
      yaw = ((((yaw + Math.PI / 4) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2)) - Math.PI / 4;
    } else yaw = 0;
    const noise = () => (Math.random() - 0.5) * 0.001; // +-0.5 mm camera noise
    // grasp point = centre of the part (fingertips close around its middle)
    return { id: p.id, label: p.label, p: [c[0] + noise(), c[1] + noise(), c[2]], yaw, mass: p.mass, size: p.size, height: p.h };
  }

  partPos(id) {
    const p = this.parts.find((x) => x.id === id);
    if (!p) return null;
    const t = p.body.translation();
    return w2r(new THREE.Vector3(t.x, t.y, t.z));
  }

  dispose() {
    this.world.free();
  }
}
