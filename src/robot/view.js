// three.js view of the lab. The robot is drawn from its DH table, so the
// picture always matches the kinematics. Robot frame is Z-up; three.js is
// Y-up, so the robot sits in a group turned -90 deg about X.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { forward, col } from "./kinematics.js";
import { logoCanvas, logoAspect } from "../components/brand/logoTexture.js";

export const r2w = (p) => new THREE.Vector3(p[0], p[2], -p[1]);
export const w2r = (v) => [v.x, -v.z, v.y];

const UP = new THREE.Vector3(0, 1, 0);

function segment(mesh, a, b) {
  const d = new THREE.Vector3().subVectors(b, a);
  const len = d.length();
  mesh.visible = len > 1e-4;
  if (!mesh.visible) return;
  mesh.position.copy(a).addScaledVector(d, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, d.normalize());
  mesh.scale.set(1, len, 1);
}

function rotToQuat(R) {
  // robot rotation -> three.js world rotation (conjugated by the base turn)
  const m = new THREE.Matrix4().set(R[0], R[1], R[2], 0, R[3], R[4], R[5], 0, R[6], R[7], R[8], 0, 0, 0, 0, 1);
  const base = new THREE.Matrix4().makeRotationX(-Math.PI / 2);
  const inv = base.clone().invert();
  return new THREE.Quaternion().setFromRotationMatrix(base.multiply(m).multiply(inv));
}
export { rotToQuat };

/** One drawn arm (the real one, or a see-through "ghost" for IK solutions). */
export class ArmView {
  constructor(spec, { ghost = false, color } = {}) {
    this.spec = spec;
    this.group = new THREE.Group();
    const c = spec.colors;
    const mat = (hex, rough = 0.45, metal = 0.15) =>
      ghost
        ? new THREE.MeshStandardMaterial({ color: color || "#22d3ee", transparent: true, opacity: 0.22, depthWrite: false })
        : new THREE.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal });
    this.bodyMat = mat(c.body, 0.4, spec.kind === "servo" ? 0.6 : 0.1);
    this.jointMat = mat(c.joint, 0.6, 0.2);
    this.accentMat = mat(c.accent, 0.4, 0.1);
    const cyl = new THREE.CylinderGeometry(1, 1, 1, 28);
    this.links = [];
    this.housings = [];
    const n = spec.dh.length;
    // pedestal
    const r0 = spec.linkRadius[0] * 1.35;
    this.pedestal = new THREE.Mesh(new THREE.CylinderGeometry(r0, r0 * 1.15, 1, 36), this.jointMat);
    this.group.add(this.pedestal);
    for (let i = 0; i < n; i++) {
      const r = spec.linkRadius[i];
      const a = new THREE.Mesh(cyl, this.bodyMat);
      const b = new THREE.Mesh(cyl, this.bodyMat);
      a.scale.x = a.scale.z = r; // set again each frame (segment resets y only)
      a.userData.r = r; b.userData.r = r * 0.92;
      const h = new THREE.Mesh(cyl, i % 2 ? this.jointMat : this.jointMat);
      h.userData.r = r * 1.12;
      h.userData.len = r * 2.3;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 1.13, r * 0.09, 8, 28), this.accentMat);
      this.links.push([a, b]);
      this.housings.push({ h, ring });
      this.group.add(a, b, h, ring);
      a.castShadow = b.castShadow = h.castShadow = !ghost;
    }
    if (!ghost) this.addLogo(c.body);
    // gripper
    const g = spec.gripper;
    this.palm = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.jointMat);
    this.fingerGeo = new THREE.BoxGeometry(1, 1, 1);
    this.fingers = [new THREE.Mesh(this.fingerGeo, this.bodyMat), new THREE.Mesh(this.fingerGeo, this.bodyMat)];
    this.pads = [new THREE.Mesh(this.fingerGeo, this.accentMat), new THREE.Mesh(this.fingerGeo, this.accentMat)];
    this.group.add(this.palm, ...this.fingers, ...this.pads);
    this.palm.castShadow = !ghost;
    this.fingers.forEach((f) => (f.castShadow = !ghost));
    this.g = g;
    // coordinate frames (axis triads), hidden until asked for
    this.triads = [];
    const tsize = spec.reach * 0.14;
    for (let i = 0; i <= n + 1; i++) {
      const t = new THREE.AxesHelper(i === n + 1 ? tsize * 0.8 : tsize);
      t.visible = false;
      t.material.depthTest = false;
      t.renderOrder = 10;
      this.triads.push(t);
      this.group.add(t);
    }
  }

  /**
   * The Ignite Lab logo along the upper arm, three times round it so one always faces you. It is a thin curved strip that wraps
   * the link, as a child of the link's cylinder, so it moves and scales with it.
   */
  addLogo(bodyColor) {
    const spec = this.spec;
    // the biggest straight part: link i's "a" segment is d long, its "b" segment a long
    let best = null;
    spec.dh.forEach((row, i) => {
      // (not the base column: the pedestal covers part of it)
      for (const [k, len] of [[0, i ? Math.abs(row.d) : 0], [1, Math.abs(row.a)]]) {
        const r = spec.linkRadius[i] * (k ? 0.92 : 1);
        if (!best || len * r > best.len * best.r) best = { i, k, len, r };
      }
    });
    if (!best || best.len < 1e-3) return;
    const light = new THREE.Color(bodyColor).getHSL({}).l > 0.5;
    this.logoTex = new THREE.CanvasTexture(logoCanvas({ ink: light ? "#18181B" : "#FAFAFA", height: 96, turn: true }));
    this.logoTex.colorSpace = THREE.SRGBColorSpace;
    this.logoTex.anisotropy = 4;
    const mat = new THREE.MeshStandardMaterial({ map: this.logoTex, transparent: true, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2 });
    const frac = 0.5; // of the link's length
    const R = 1.02; // just outside the link's surface
    const arc = (frac * best.len) / logoAspect(); // logo width in metres
    const theta = arc / (R * best.r);
    const link = this.links[best.i][best.k];
    for (const c of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
      const strip = new THREE.Mesh(new THREE.CylinderGeometry(R, R, frac, 24, 1, true, c - theta / 2, theta), mat);
      link.add(strip);
    }
  }

  update(q, gripWidth) {
    const spec = this.spec;
    const fk = forward(spec, q);
    const F = fk.frames;
    const n = spec.dh.length;
    const o = F.map((f) => r2w(f.p));
    // pedestal from table to just under joint 2's housing
    const pedTop = Math.max(0.02, spec.dh[0].d * 0.55);
    this.pedestal.position.set(0, pedTop / 2, 0);
    this.pedestal.scale.set(1, pedTop, 1);
    for (let i = 0; i < n; i++) {
      const z = col(F[i].R, 2);
      const m = r2w([F[i].p[0] + z[0] * spec.dh[i].d, F[i].p[1] + z[1] * spec.dh[i].d, F[i].p[2] + z[2] * spec.dh[i].d]);
      const [a, b] = this.links[i];
      const start = i === 0 ? new THREE.Vector3(0, pedTop, 0) : o[i];
      segment(a, start, m);
      a.scale.x = a.scale.z = a.userData.r;
      segment(b, m, o[i + 1]);
      b.scale.x = b.scale.z = b.userData.r;
      // motor housing along the joint axis
      const { h, ring } = this.housings[i];
      const axis = r2w(z).normalize();
      const half = axis.clone().multiplyScalar(h.userData.len / 2);
      segment(h, o[i].clone().sub(half), o[i].clone().add(half));
      h.scale.x = h.scale.z = h.userData.r;
      ring.position.copy(o[i]).addScaledVector(axis, h.userData.len * 0.42);
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axis);
    }
    // gripper on the flange (frame n), jaws open along tool Y
    const T = F[n];
    const q3 = rotToQuat(T.R);
    const g = this.g;
    const zf = col(T.R, 2), yf = col(T.R, 1);
    const flange = T.p;
    const palmLen = g.length - g.jawDepth;
    const palmW = g.maxOpen + 0.02;
    this.palm.position.copy(r2w(flange.map((v, k) => v + zf[k] * palmLen * 0.5)));
    this.palm.quaternion.copy(q3);
    this.palm.scale.set(palmW * 0.5, palmLen, palmW + 0.012); // box Y = tool Z, box Z = tool Y
    const w = Math.max(0, Math.min(g.maxOpen, gripWidth));
    const ft = g.jawDepth, th = Math.max(0.006, g.maxOpen * 0.12);
    [-1, 1].forEach((side, k) => {
      const c = flange.map((v, j) => v + zf[j] * (palmLen + ft / 2) + yf[j] * side * (w / 2 + th / 2));
      this.fingers[k].position.copy(r2w(c));
      this.fingers[k].quaternion.copy(q3);
      this.fingers[k].scale.set(th * 2.2, ft, th);
      const pc = flange.map((v, j) => v + zf[j] * (palmLen + ft * 0.6) + yf[j] * side * (w / 2 + 0.0015));
      this.pads[k].position.copy(r2w(pc));
      this.pads[k].quaternion.copy(q3);
      this.pads[k].scale.set(th * 2.0, ft * 0.7, 0.003);
    });
    // triads
    for (let i = 0; i <= n; i++) {
      this.triads[i].position.copy(o[i]);
      this.triads[i].quaternion.copy(rotToQuat(F[i].R));
    }
    this.triads[n + 1].position.copy(r2w(fk.tool.p));
    this.triads[n + 1].quaternion.copy(rotToQuat(fk.tool.R));
    return fk;
  }

  showFrames(on) {
    this.triads.forEach((t) => (t.visible = on));
  }

  dispose() {
    this.logoTex?.dispose();
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
  }
}

function label(text, color) {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const x = c.getContext("2d");
  x.font = "bold 44px Inter, system-ui, sans-serif";
  x.fillStyle = color;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(text, 32, 34);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.renderOrder = 11;
  return s;
}

/** Renderer, camera, lights, bench, world axes. */
export class LabView {
  constructor(container) {
    this.container = container;
    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";
    renderer.domElement.style.touchAction = "none";

    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color("#1d2430");
    scene.fog = new THREE.Fog("#1d2430", 4, 10);
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.01, 50);
    this.controls = new OrbitControls(this.camera, renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.controls.minDistance = 0.15;
    this.controls.maxDistance = 4;

    scene.add(new THREE.HemisphereLight("#dfe8ff", "#3a3328", 0.75));
    const sun = (this.sun = new THREE.DirectionalLight("#ffffff", 2.2));
    sun.position.set(1.2, 2.4, 1.4);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    scene.add(sun, sun.target);

    this.bench = new THREE.Group();
    scene.add(this.bench);
    this.robotLayer = new THREE.Group();
    scene.add(this.robotLayer);
    this.objectLayer = new THREE.Group();
    scene.add(this.objectLayer);
    this.overlay = new THREE.Group();
    scene.add(this.overlay);

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
  }

  /** Bench sized for the arm: table, millimetre grid, base axes. */
  buildBench(spec) {
    this.bench.clear();
    const reach = spec.reach;
    const W = reach * 3.2, D = reach * 2.6;
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(W, 0.04, D),
      new THREE.MeshStandardMaterial({ color: "#5b6472", roughness: 0.85 })
    );
    top.position.set(reach * 0.45, -0.02, 0);
    top.receiveShadow = true;
    this.bench.add(top);
    const legMat = new THREE.MeshStandardMaterial({ color: "#2c313a", roughness: 0.6, metalness: 0.4 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.75, 0.05), legMat);
      leg.position.set(reach * 0.45 + sx * (W / 2 - 0.06), -0.415, sz * (D / 2 - 0.06));
      this.bench.add(leg);
    }
    // grid: 50 mm squares on the industrial bench, 20 mm on the hobby one
    const step = spec.kind === "servo" ? 0.02 : 0.05;
    const div = Math.round(Math.min(W, D) / step);
    const grid = new THREE.GridHelper(div * step, div, "#8892a3", "#6b7482");
    grid.position.set(reach * 0.45, 0.0005, 0);
    grid.material.opacity = 0.35;
    grid.material.transparent = true;
    this.bench.add(grid);
    // world axes at the robot base: X red, Y green, Z blue
    const L = reach * 0.35;
    const arrows = [
      [[1, 0, 0], "#ef4444", "X"],
      [[0, 1, 0], "#22c55e", "Y"],
      [[0, 0, 1], "#3b82f6", "Z"],
    ];
    for (const [d, c, t] of arrows) {
      const dir = r2w(d).normalize();
      const origin = new THREE.Vector3(0, 0.001, 0);
      const arrow = new THREE.ArrowHelper(dir, origin, L, c, L * 0.12, L * 0.06);
      this.bench.add(arrow);
      const s = label(t, c);
      s.position.copy(dir.clone().multiplyScalar(L * 1.12)).add(new THREE.Vector3(0, 0.01, 0));
      s.scale.setScalar(reach * 0.07);
      this.bench.add(s);
    }
    this.sun.shadow.camera.left = -reach * 2;
    this.sun.shadow.camera.right = reach * 2;
    this.sun.shadow.camera.top = reach * 2;
    this.sun.shadow.camera.bottom = -reach * 2;
    this.sun.shadow.camera.updateProjectionMatrix();
    this.resetCamera(spec);
  }

  resetCamera(spec) {
    const r = spec.reach;
    this.camera.position.set(r * 1.9, r * 1.35, r * 1.7);
    this.controls.target.set(r * 0.35, r * 0.35, 0);
    this.controls.update();
  }

  resize() {
    const w = this.container.clientWidth || 1, h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  render() {
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.ro.disconnect();
    this.controls.dispose();
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
