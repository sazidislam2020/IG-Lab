// The landing page's 3D robot: the Robot Lab's 6-axis arm on a round base
// plate, picking a block up from one pad and putting it on the other, over
// and over, with the drone lab's drone flying a figure of eight above it.
// Plain three.js (no React) so the OG-image script can use it too.
//
//   const s = createRobotScene(container, { dark, still });
//   s.setPointer(x, y)   x, y in -1..1; the stage turns gently toward it
//   s.setDark(bool)      plate colours for the page theme
//   s.setStill(bool)     prefers-reduced-motion: one still pose, no loop
//   s.dispose()
//
// Joint angles come from the arm's own inverse kinematics (computed once),
// then each move is eased in joint space, like a real controller's PTP move.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { ArmView, r2w } from "../../robot/view.js";
import { INDUSTRIAL_6 as ARM } from "../../robot/specs.js";
import { ik, downR, col } from "../../robot/kinematics.js";
import { makeDrone } from "../../drone/model.js";

const CUBE = 0.046; // block edge, m
const OPEN = 0.074; // jaw gap when open
const SHUT = CUBE - 0.002; // jaws squeeze the block a little
const PAD_A = [0.33, 0.21];
const PAD_B = [0.33, -0.21];
const Z_UP = 0.17; // tool height above the pads while travelling
const Z_GRIP = CUBE / 2 + 0.008; // fingertip centre when gripping

// The drone's flight: a figure of eight above the arm (three.js frame, metres, seconds).
const FLY = { c: [0.12, 0.77, 0.0], rx: 0.27, rz: 0.16, period: 11, scale: 0.95 };
function flyAt(t) {
  const a = (t / FLY.period) * Math.PI * 2;
  return new THREE.Vector3(
    FLY.c[0] + FLY.rx * Math.sin(a),
    FLY.c[1] + 0.03 * Math.sin(2 * a + 0.8) + 0.006 * Math.sin(t * 5.3), // slow climb and sink, small hover wobble
    FLY.c[2] + FLY.rz * Math.sin(2 * a)
  );
}
const headingAt = (t) => {
  const v = flyAt(t + 0.02).sub(flyAt(t - 0.02));
  return Math.atan2(-v.z, v.x);
};

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const lerp = (a, b, t) => a + (b - a) * t;

const PALETTE = {
  dark: { plate: "#16181d", plateEdge: "#24272e", ring: "#ff6b2b", padA: "#ff6b2b", padB: "#22d3ee", shadow: 0.6 },
  light: { plate: "#eceef2", plateEdge: "#d9dce3", ring: "#ff6b2b", padA: "#ff6b2b", padB: "#0891b2", shadow: 0.28 },
};

/** Joint poses for one round trip, solved with the arm's IK. */
function planCycle() {
  let cur = [0, 0.2, -0.3, 0, 1.6, 0];
  const at = (x, y, z) => {
    const s = ik(ARM, { p: [x, y, z], R: downR(0) }, cur);
    if (!s) throw new Error("robot pose out of reach");
    cur = s.q;
    return s.q;
  };
  const rest = at(0.3, 0, 0.36);
  const aUp = at(PAD_A[0], PAD_A[1], Z_UP);
  const aDown = at(PAD_A[0], PAD_A[1], Z_GRIP);
  const bUp = at(PAD_B[0], PAD_B[1], Z_UP);
  const bDown = at(PAD_B[0], PAD_B[1], Z_GRIP);
  // One half: from `from` pad to `to` pad. carry: block follows the tool.
  const half = (fromUp, fromDown, toUp, toDown) => [
    { q: fromUp, g: OPEN, d: 1.1 },
    { q: fromDown, g: OPEN, d: 0.75, hold: 0.08 },
    { q: fromDown, g: SHUT, d: 0.35, grab: true, hold: 0.1 },
    { q: fromUp, g: SHUT, d: 0.7, carry: true },
    { q: toUp, g: SHUT, d: 1.25, carry: true },
    { q: toDown, g: SHUT, d: 0.75, carry: true, hold: 0.08 },
    { q: toDown, g: OPEN, d: 0.35, release: true, hold: 0.1 },
    { q: toUp, g: OPEN, d: 0.6 },
    { q: rest, g: OPEN, d: 1.0, hold: 0.7 },
  ];
  const steps = [...half(aUp, aDown, bUp, bDown), ...half(bUp, bDown, aUp, aDown)];
  // Precompute start times; the loop starts and ends at `rest`.
  let t = 0;
  let prev = { q: rest, g: OPEN };
  const segs = steps.map((s) => {
    const seg = { ...s, from: prev, start: t, hold: s.hold || 0 };
    t += s.d + seg.hold;
    prev = s;
    return seg;
  });
  return { segs, total: t, rest };
}

/** Where things are at time t of the loop. */
function sample(plan, t) {
  const tt = ((t % plan.total) + plan.total) % plan.total;
  let i = plan.segs.findIndex((s) => tt < s.start + s.d + s.hold);
  if (i < 0) i = plan.segs.length - 1;
  const s = plan.segs[i];
  const k = easeInOut(Math.min(1, (tt - s.start) / s.d));
  const q = s.q.map((v, j) => lerp(s.from.q[j], v, k));
  const g = lerp(s.from.g, s.g, k);
  // Block: carried between grab and release; otherwise on pad A for the
  // first half until it is put down on B, and the other way round after.
  const firstHalf = i < plan.segs.length / 2;
  const local = firstHalf ? i : i - plan.segs.length / 2;
  const carried = (local === 2 && k > 0.6) || (local >= 3 && local <= 5) || (local === 6 && k < 0.4);
  const onPad = firstHalf ? (local < 6 ? "A" : "B") : local < 6 ? "B" : "A";
  return { q, g, carried, onPad };
}

/** Soft round shadow texture for under the plate. */
function blobTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  // Dark under the plate, fading out just past its edge.
  g.addColorStop(0, "rgba(0,0,0,0.9)");
  g.addColorStop(0.72, "rgba(0,0,0,0.55)");
  g.addColorStop(0.86, "rgba(0,0,0,0.18)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRobotScene(container, opts = {}) {
  let dark = !!opts.dark;
  let still = !!opts.still;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: "low-power",
    preserveDrawingBuffer: !!opts.preserveDrawingBuffer,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.maxDpr || 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.style.display = "block";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envRT = pmrem.fromScene(room, 0.04);
  room.dispose?.();
  scene.environment = envRT.texture;
  renderer.setClearColor(0x000000, 0); // PMREM leaves its own clear colour behind
  scene.environmentIntensity = 0.55;

  const camera = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
  const target = new THREE.Vector3(0.13, 0.36, 0);

  // Lights: warm key with a soft shadow, cool rim from behind, sky fill.
  scene.add(new THREE.HemisphereLight("#eef3ff", "#3b2f28", 0.55));
  const key = new THREE.DirectionalLight("#fff4e8", 2.6);
  key.position.set(-0.25, 1.75, 1.3);
  key.target.position.set(0.12, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.01;
  Object.assign(key.shadow.camera, { left: -0.7, right: 0.7, top: 0.7, bottom: -0.7, near: 0.5, far: 4 });
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight("#9fd8ff", 2.2);
  rim.position.set(0.9, 0.9, -1.3);
  scene.add(rim);
  const warmRim = new THREE.DirectionalLight("#ff9a5c", 1.2);
  warmRim.position.set(-1.3, 0.6, -0.2);
  scene.add(warmRim);

  // Stage: everything that turns toward the pointer.
  const stage = new THREE.Group();
  scene.add(stage);

  const pal = () => (dark ? PALETTE.dark : PALETTE.light);
  const PLATE_R = 0.5;
  const plateMat = new THREE.MeshStandardMaterial({ color: pal().plate, roughness: 0.85, metalness: 0, envMapIntensity: 0.35 });
  const edgeMat = new THREE.MeshStandardMaterial({ color: pal().plateEdge, roughness: 0.5, metalness: 0.2 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(PLATE_R, PLATE_R, 0.03, 96, 1, false), [edgeMat, plateMat, edgeMat]);
  plate.position.set(0.12, -0.015, 0);
  plate.receiveShadow = true;
  stage.add(plate);
  const ringMat = new THREE.MeshStandardMaterial({ color: pal().ring, emissive: pal().ring, emissiveIntensity: 0.35, roughness: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(PLATE_R - 0.025, 0.004, 8, 128), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0.12, 0.0015, 0);
  stage.add(ring);
  const blobTex = blobTexture();
  const blobMat = new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity: pal().shadow });
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(PLATE_R * 2.7, PLATE_R * 2.7), blobMat);
  blob.rotation.x = -Math.PI / 2;
  blob.position.set(0.12, -0.034, 0);
  stage.add(blob);

  const padMats = [
    new THREE.MeshStandardMaterial({ color: pal().padA, roughness: 0.5, emissive: pal().padA, emissiveIntensity: 0.25, envMapIntensity: 0.3 }),
    new THREE.MeshStandardMaterial({ color: pal().padB, roughness: 0.5, emissive: pal().padB, emissiveIntensity: 0.25, envMapIntensity: 0.3 }),
  ];
  const padGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.004, 48);
  const pads = [PAD_A, PAD_B].map((p, i) => {
    const m = new THREE.Mesh(padGeo, padMats[i]);
    m.position.copy(r2w([p[0], p[1], 0.002]));
    m.receiveShadow = true;
    stage.add(m);
    return m;
  });

  const arm = new ArmView(ARM);
  stage.add(arm.group);

  const cubeMat = new THREE.MeshStandardMaterial({ color: "#ff6b2b", roughness: 0.35, metalness: 0.05 });
  const cube = new THREE.Mesh(new THREE.BoxGeometry(CUBE, CUBE, CUBE), cubeMat);
  cube.castShadow = true;
  cube.receiveShadow = true;
  stage.add(cube);

  const drone = makeDrone();
  drone.g.scale.setScalar(FLY.scale);
  drone.g.traverse((o) => o.isMesh && (o.castShadow = true));
  stage.add(drone.g);
  let yawPrev = null;
  function fly(t, dt) {
    drone.g.position.copy(flyAt(t));
    let yaw = headingAt(t);
    if (yawPrev !== null) {
      // keep the heading continuous so it never spins the long way round
      while (yaw - yawPrev > Math.PI) yaw -= Math.PI * 2;
      while (yaw - yawPrev < -Math.PI) yaw += Math.PI * 2;
    }
    yawPrev = yaw;
    drone.g.rotation.set(0, yaw, 0);
    // lean into the turn and dip the nose a little, like a real quadcopter flying forward
    let turn = headingAt(t + 0.05) - headingAt(t - 0.05);
    turn = Math.atan2(Math.sin(turn), Math.cos(turn)) / 0.1; // rad/s
    drone.tiltG.rotation.set(-Math.max(-0.35, Math.min(0.35, turn * 0.09)), 0, -0.1);
    drone.spin(1, dt);
  }

  const plan = planCycle();
  const padPos = {
    A: r2w([PAD_A[0], PAD_A[1], CUBE / 2 + 0.004]),
    B: r2w([PAD_B[0], PAD_B[1], CUBE / 2 + 0.004]),
  };

  function pose(t) {
    const s = sample(plan, t);
    const fk = arm.update(s.q, s.g);
    if (s.carried) {
      const z = col(fk.tool.R, 2);
      // Block centre sits this far past the fingertip centre, along the tool axis.
      const off = Z_GRIP - CUBE / 2 - 0.004;
      const p = fk.tool.p.map((v, k) => v + z[k] * off);
      cube.position.copy(r2w(p));
    } else {
      cube.position.copy(padPos[s.onPad]);
    }
  }

  // Camera framing: fit a sphere around the arm whatever the aspect.
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  function placeCamera() {
    const R = 0.62; // the arm and the drone above it
    const vfov = (camera.fov * Math.PI) / 180;
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
    const dist = R / Math.sin(Math.min(vfov, hfov) / 2);
    const az = 0.72 + pointer.sx * 0.12;
    const el = 0.36 - pointer.sy * 0.06;
    camera.position.set(
      target.x + dist * Math.cos(el) * Math.cos(az),
      target.y + dist * Math.sin(el),
      target.z + dist * Math.cos(el) * Math.sin(az)
    );
    camera.lookAt(target);
  }

  function resize() {
    const w = container.clientWidth || 1;
    const h = container.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    placeCamera();
  }

  // Time runs only while we animate, so the loop resumes where it paused.
  let time = opts.startTime ?? 0.6;
  let last = 0;
  let raf = 0;
  let visible = true;
  let destroyed = false;
  const STILL_T = plan.segs[4].start + 0.55; // mid-carry: block in the air

  function render() {
    renderer.render(scene, camera);
  }

  function frame(now) {
    raf = 0;
    if (destroyed) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    time += dt;
    pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 3);
    pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 3);
    stage.rotation.y = pointer.sx * 0.22;
    placeCamera();
    pose(time);
    fly(time, dt);
    render();
    schedule();
  }

  function running() {
    return !destroyed && !still && visible && !document.hidden;
  }
  function schedule() {
    if (!raf && running()) {
      raf = requestAnimationFrame(frame);
    }
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
  }
  function drawStill() {
    stage.rotation.y = 0;
    pointer.sx = pointer.sy = 0;
    placeCamera();
    pose(STILL_T);
    fly(STILL_T, 0);
    render();
  }
  function refresh() {
    if (running()) schedule();
    else {
      stop();
      if (still) drawStill();
      else render();
    }
  }

  const ro = new ResizeObserver(() => {
    resize();
    if (!running()) (still ? drawStill() : render());
  });
  ro.observe(container);
  const io = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    refresh();
  });
  io.observe(container);
  const onVis = () => refresh();
  document.addEventListener("visibilitychange", onVis);

  resize();
  if (still) drawStill();
  else {
    pose(time);
    fly(time, 0);
    render();
    schedule();
  }

  return {
    canvas,
    setPointer(x, y) {
      pointer.x = Math.max(-1, Math.min(1, x));
      pointer.y = Math.max(-1, Math.min(1, y));
    },
    setDark(v) {
      dark = !!v;
      const p = pal();
      plateMat.color.set(p.plate);
      edgeMat.color.set(p.plateEdge);
      padMats[1].color.set(p.padB);
      padMats[1].emissive.set(p.padB);
      blobMat.opacity = p.shadow;
      if (!running()) (still ? drawStill() : render());
    },
    setStill(v) {
      still = !!v;
      refresh();
    },
    /** Render one pose at loop time t (used for screenshots). */
    renderAt(t) {
      pose(t);
      fly(t, 0);
      placeCamera();
      render();
    },
    pads,
    dispose() {
      destroyed = true;
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      arm.dispose();
      drone.dispose();
      scene.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
      });
      blobTex.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
      canvas.remove();
    },
  };
}
