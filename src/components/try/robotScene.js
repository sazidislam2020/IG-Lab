// A small three.js scene for the /try robot: the servo arm on a table, one
// block, two target pads and a pen trace. No physics: the block simply
// follows the gripper while it is held. Loaded on demand (three.js is big).
// Renders only when something changes, and plays demos with
// requestAnimationFrame, paused while the page or the scene is hidden.
import * as THREE from "three";
import { ArmView, r2w } from "../../robot/view.js";
import { SPEC, BLOCK, PICK_AT, PLACE_AT, ease } from "./robotDemos.js";
import { forward } from "../../robot/kinematics.js";

const BG = { dark: "#1d2430", light: "#e6ebf2" };
const TABLE = { dark: "#5b6472", light: "#c9d0db" };

export class TasteScene {
  constructor(container, { dark = false } = {}) {
    this.container = container;
    const renderer = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = "block";
    container.appendChild(renderer.domElement);

    const scene = (this.scene = new THREE.Scene());
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.01, 10);
    this.azimuth = 0.75;
    this.target = new THREE.Vector3(0.08, 0.13, 0);

    scene.add(new THREE.HemisphereLight("#eef3ff", "#4a4238", 0.9));
    const sun = new THREE.DirectionalLight("#ffffff", 2.0);
    sun.position.set(0.5, 1.2, 0.6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const sc = sun.shadow.camera;
    sc.left = sc.bottom = -0.4;
    sc.right = sc.top = 0.4;
    sun.shadow.bias = -0.0005;
    scene.add(sun);

    // table with a 20 mm grid
    this.tableMat = new THREE.MeshStandardMaterial({ color: TABLE.light, roughness: 0.9 });
    const table = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.02, 0.6), this.tableMat);
    table.position.set(0.08, -0.01, 0);
    table.receiveShadow = true;
    scene.add(table);
    const grid = new THREE.GridHelper(0.6, 30, "#8892a3", "#8892a3");
    grid.material.opacity = 0.3;
    grid.material.transparent = true;
    grid.position.set(0.08, 0.0005, 0);
    scene.add(grid);

    // world axes at the base: X red, Y green (Z is up, blue)
    const axes = [[[1, 0, 0], "#ef4444"], [[0, 1, 0], "#22c55e"], [[0, 0, 1], "#3b82f6"]];
    for (const [d, c] of axes) {
      scene.add(new THREE.ArrowHelper(r2w(d).normalize(), new THREE.Vector3(0, 0.001, 0), 0.07, c, 0.014, 0.008));
    }

    // pads where the block starts and where it goes
    const pad = (xy, color) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.018, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.55 }));
      m.rotation.x = -Math.PI / 2;
      m.position.copy(r2w([xy[0], xy[1], 0.001]));
      scene.add(m);
    };
    pad(PICK_AT, "#3b82f6");
    pad(PLACE_AT, "#22c55e");

    this.block = new THREE.Mesh(new THREE.BoxGeometry(BLOCK, BLOCK, BLOCK), new THREE.MeshStandardMaterial({ color: "#ff6b2b", roughness: 0.5 }));
    this.block.castShadow = true;
    scene.add(this.block);

    // pen trace for the drawing demo
    this.traceMax = 600;
    this.traceGeo = new THREE.BufferGeometry();
    this.traceGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.traceMax * 3), 3));
    this.traceGeo.setDrawRange(0, 0);
    this.trace = new THREE.Line(this.traceGeo, new THREE.LineBasicMaterial({ color: "#ff6b2b" }));
    this.traceN = 0;
    scene.add(this.trace);

    this.arm = new ArmView(SPEC);
    this.arm.group.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    scene.add(this.arm.group);

    this.q = SPEC.readyDeg.map(() => 0);
    this.grip = SPEC.gripper.maxOpen;
    this.held = false;
    this.pen = false;
    this.resetBlock();
    this.setTheme(dark);

    this.visible = true;
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.io = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      if (this.visible && this.player) this.loop();
    });
    this.io.observe(container);
    this.onVis = () => { if (!document.hidden && this.player) this.loop(); };
    document.addEventListener("visibilitychange", this.onVis);
    this.resize();
  }

  setTheme(dark) {
    const k = dark ? "dark" : "light";
    this.scene.background = new THREE.Color(BG[k]);
    this.tableMat.color.set(TABLE[k]);
    this.render();
  }

  turn(dir) {
    this.azimuth += dir * (Math.PI / 4);
    this.placeCamera();
    this.render();
  }

  placeCamera() {
    const d = this.camera.aspect < 1 ? 0.8 : 0.66, h = 0.36;
    this.camera.position.set(this.target.x + d * Math.cos(this.azimuth), h, this.target.z + d * Math.sin(this.azimuth));
    this.camera.lookAt(this.target);
  }

  resize() {
    const w = this.container.clientWidth || 300, h = this.container.clientHeight || 240;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.camera.aspect = w / h;
    // keep the whole arm in view on tall, narrow phones
    this.camera.fov = w / h < 1 ? 52 : 40;
    this.camera.updateProjectionMatrix();
    this.placeCamera();
    this.render();
  }

  resetBlock() {
    this.held = false;
    this.blockPos = [PICK_AT[0], PICK_AT[1], BLOCK / 2];
    this.block.position.copy(r2w(this.blockPos));
    this.block.rotation.set(0, 0, 0);
  }

  clearTrace() {
    this.traceN = 0;
    this.traceGeo.setDrawRange(0, 0);
  }

  tip() {
    return forward(SPEC, this.q).tool;
  }

  /** Close the jaws near the block to hold it; open to let it go. */
  tryGrab() {
    const p = this.tip().p;
    const d = Math.hypot(p[0] - this.blockPos[0], p[1] - this.blockPos[1], p[2] - this.blockPos[2]);
    if (d < 0.018) this.held = true;
    return this.held;
  }

  drop() {
    if (!this.held) return;
    this.held = false;
    this.blockPos = [this.blockPos[0], this.blockPos[1], BLOCK / 2];
    this.block.position.copy(r2w(this.blockPos));
    this.block.rotation.set(0, this.block.rotation.y, 0);
  }

  setPose(q, grip) {
    this.q = q.slice();
    this.grip = grip;
    this.arm.update(this.q, this.grip);
    const tool = this.tip();
    if (this.held) {
      this.blockPos = tool.p.slice();
      this.block.position.copy(r2w(this.blockPos));
      this.block.rotation.y = Math.atan2(tool.R[3], tool.R[0]);
    }
    if (this.pen && this.traceN < this.traceMax) {
      const v = r2w([tool.p[0], tool.p[1], Math.max(0.0015, tool.p[2] - 0.01)]);
      this.traceGeo.attributes.position.setXYZ(this.traceN++, v.x, v.y, v.z);
      this.traceGeo.attributes.position.needsUpdate = true;
      this.traceGeo.setDrawRange(0, this.traceN);
    }
    this.render();
  }

  render() {
    if (!this.renderer) return;
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Play a list of steps. onFrame(q, grip) is called on every frame;
   * onDone() at the end. reduced: jump between poses instead of gliding.
   */
  play(steps, { onFrame, onDone, reduced = false } = {}) {
    this.stop();
    this.player = { steps, i: 0, t: 0, from: this.q.slice(), fromGrip: this.grip, onFrame, onDone, reduced, last: 0 };
    this.loop();
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.player = null;
    this.pen = false;
  }

  loop() {
    if (this.raf || !this.player) return;
    const tick = (now) => {
      this.raf = 0;
      const pl = this.player;
      if (!pl) return;
      if (!this.visible || document.hidden) { pl.last = 0; return; } // resumes from the observers
      const dt = pl.last ? Math.min(0.05, (now - pl.last) / 1000) : 0;
      pl.last = now;
      pl.t += dt;
      const step = pl.steps[pl.i];
      // reduced motion: hold, then jump (short holds on drawn paths)
      const dur = pl.reduced ? (step.fine ? 0.04 : 0.5) : step.dur;
      const s = pl.reduced ? (pl.t >= dur ? 1 : 0) : Math.min(1, pl.t / dur);
      const e = step.fine ? s : ease(s);
      const q = pl.from.map((v, k) => v + (step.q[k] - v) * e);
      const grip = pl.fromGrip + (step.grip - pl.fromGrip) * e;
      this.setPose(q, grip);
      pl.onFrame?.(q, grip);
      if (pl.t >= dur) {
        if (step.grab) this.tryGrab();
        if (step.drop) this.drop();
        if (step.penUp) this.pen = false;
        if (step.penDown) this.pen = true;
        pl.i += 1;
        pl.t = 0;
        pl.from = step.q.slice();
        pl.fromGrip = step.grip;
        if (pl.i >= pl.steps.length) {
          const done = pl.onDone;
          this.player = null;
          this.pen = false;
          done?.();
          return;
        }
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  dispose() {
    this.stop();
    this.ro.disconnect();
    this.io.disconnect();
    document.removeEventListener("visibilitychange", this.onVis);
    this.arm.dispose();
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    });
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.renderer.domElement.remove();
    this.renderer = null;
  }
}
