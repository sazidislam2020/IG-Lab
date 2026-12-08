// three.js picture of the drone room. Sim frame (x forward, y left, z up) maps to three.js
// (x, z, -y), the same turn the robot arm view uses.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { hoopPosts, ITEM } from "./sim.js";
import { makeDrone } from "./model.js";

const w = (p) => new THREE.Vector3(p[0], p[2] ?? 0, -p[1]);
const PAD_COLORS = { white: "#e5e7eb", red: "#ef4444", green: "#22c55e", blue: "#3b82f6", yellow: "#fbbf24" };

function textSprite(text, color = "#ffffff", bg = null, size = 0.35) {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 128;
  const x = c.getContext("2d");
  if (bg) {
    x.fillStyle = bg;
    x.beginPath();
    x.arc(64, 64, 60, 0, Math.PI * 2);
    x.fill();
  }
  x.font = "bold 72px Inter, system-ui, sans-serif";
  x.fillStyle = color;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(text, 64, 70);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
  s.scale.setScalar(size);
  s.renderOrder = 12;
  return s;
}

function floorDisc(color, r, label) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.004;
  disc.receiveShadow = true;
  g.add(disc);
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.62, r * 0.7, 48), new THREE.MeshBasicMaterial({ color: "#111827" }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.006;
  g.add(ring);
  if (label) {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const x = c.getContext("2d");
    x.font = "bold 80px Inter, system-ui, sans-serif";
    x.fillStyle = "#111827";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(label, 64, 70);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r, r), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -Math.PI / 2; // letters read from the home pad, looking forward
    m.position.y = 0.008;
    g.add(m);
  }
  return g;
}

const ITEM_COLORS = { brown: "#c8935a", red: "#ef4444", blue: "#3b82f6", green: "#22c55e", yellow: "#facc15" };

export class DroneView {
  constructor(container) {
    this.container = container;
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(r.domElement);
    r.domElement.style.display = "block";
    r.domElement.style.touchAction = "none";

    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color("#1d2430");
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.02, 60);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 0.4;
    this.controls.maxDistance = 14;
    scene.add(new THREE.HemisphereLight("#e6eeff", "#40382c", 0.9));
    const sun = new THREE.DirectionalLight("#ffffff", 2.0);
    sun.position.set(-2, 7, 3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 20 });
    sun.shadow.bias = -0.0005;
    sun.target.position.set(2, 0, 0);
    scene.add(sun, sun.target);

    this.room = new THREE.Group();
    scene.add(this.room);
    this.things = new THREE.Group();
    scene.add(this.things);

    const d = (this.drone = makeDrone());
    scene.add(d.g);
    // boxes and the parcel (made as the sim lists them) and the winch line to a carried one
    this.items = new Map();
    this.itemGeo = new THREE.BoxGeometry(ITEM, ITEM, ITEM);
    const lg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    this.rope = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: "#111827" }));
    this.rope.frustumCulled = false;
    this.rope.visible = false;
    scene.add(this.rope);
    this.shadowDot = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.25, depthWrite: false }));
    this.shadowDot.rotation.x = -Math.PI / 2;
    scene.add(this.shadowDot);

    const tg = new THREE.BufferGeometry();
    tg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(1200 * 3), 3));
    tg.setDrawRange(0, 0);
    this.trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: "#ffb020" }));
    this.trail.frustumCulled = false;
    scene.add(this.trail);
    this.showTrail = true;
    this.follow = false;

    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
  }

  /** Room shell and the mission's pads, markers, hoops and walls. */
  build(world) {
    this.room.clear();
    this.things.clear();
    const R = world.room;
    this.bigRoom = R.x[1] - R.x[0] > 8;
    const W = R.x[1] - R.x[0], D = R.y[1] - R.y[0];
    const cx = (R.x[0] + R.x[1]) / 2, cy = (R.y[0] + R.y[1]) / 2;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ color: "#4b5563", roughness: 0.95 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.copy(w([cx, cy, 0]));
    floor.receiveShadow = true;
    this.room.add(floor);
    // 50 cm grid
    const grid = new THREE.GridHelper(Math.max(W, D), Math.max(W, D) * 2, "#9ca3af", "#6b7280");
    grid.position.copy(w([cx, cy, 0.002]));
    grid.material.transparent = true;
    grid.material.opacity = 0.3;
    this.room.add(grid);
    // see-through walls with an edge
    const wallMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false });
    const box = new THREE.Mesh(new THREE.BoxGeometry(W, R.z, D), wallMat);
    box.position.copy(w([cx, cy, R.z / 2]));
    this.room.add(box);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(W, R.z, D)), new THREE.LineBasicMaterial({ color: "#94a3b8", transparent: true, opacity: 0.5 }));
    edges.position.copy(box.position);
    this.room.add(edges);
    // axis arrows at home: x forward (red), y left (green)
    if (!world.ned) {
      const o = w([0, 0, 0.01]);
      this.room.add(new THREE.ArrowHelper(w([1, 0, 0]).normalize(), o, 0.6, "#ef4444", 0.1, 0.05));
      this.room.add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, -1), o, 0.6, "#22c55e", 0.1, 0.05));
      const xs = textSprite("x", "#ef4444", null, 0.22); xs.position.copy(w([0.72, 0, 0.05])); this.room.add(xs);
      const ys = textSprite("y", "#22c55e", null, 0.22); ys.position.copy(w([0, 0.72, 0.05])); this.room.add(ys);
    }

    for (const p of world.pads || []) {
      const g = floorDisc(PAD_COLORS[p.color] || "#e5e7eb", p.r, p.label || (p.id === "home" ? "H" : ""));
      g.position.copy(w([p.p[0], p.p[1], 0]));
      this.things.add(g);
    }
    (world.markers || []).forEach((m, i) => {
      const g = floorDisc("#fbbf24", 0.13, "");
      g.position.copy(w([m[0], m[1], 0]));
      this.things.add(g);
      const s = textSprite(String(i + 1), "#111827", "#fbbf24", 0.22);
      s.position.copy(w([m[0], m[1], 0.25]));
      this.things.add(s);
    });
    const ringMat = new THREE.MeshStandardMaterial({ color: "#ff6b2b", roughness: 0.4 });
    const postMat = new THREE.MeshStandardMaterial({ color: "#9ca3af", roughness: 0.6, metalness: 0.3 });
    (world.hoops || []).forEach((h, i) => {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(h.r, 0.035, 12, 48), ringMat);
      ring.position.copy(w(h.p));
      if (h.axis === 0) ring.rotation.y = Math.PI / 2;
      ring.castShadow = true;
      this.things.add(ring);
      for (const b of hoopPosts(h)) this.things.add(this.boxMesh(b, postMat));
      const s = textSprite(String(i + 1), "#ffffff", "#ff6b2b", 0.2);
      s.position.copy(w([h.p[0], h.p[1], h.p[2] + h.r + 0.18]));
      this.things.add(s);
    });
    // Industrial mode: the geofence, and the NED axes (north, east; down points into the floor)
    if (world.fence) {
      const f = world.fence;
      const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(f.x[1] - f.x[0], f.z, f.y[1] - f.y[0]));
      const fence = new THREE.LineSegments(geo, new THREE.LineDashedMaterial({ color: "#f97316", dashSize: 0.25, gapSize: 0.15 }));
      fence.computeLineDistances();
      fence.position.copy(w([(f.x[0] + f.x[1]) / 2, (f.y[0] + f.y[1]) / 2, f.z / 2]));
      this.things.add(fence);
    }
    if (world.ned) {
      const o = w([0, 0, 0.02]);
      this.things.add(new THREE.ArrowHelper(w([1, 0, 0]).normalize(), o, 1.2, "#f97316", 0.16, 0.08));
      this.things.add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), o, 1.2, "#38bdf8", 0.16, 0.08));
      const ns = textSprite("N", "#ffffff", "#f97316", 0.24); ns.position.copy(w([1.4, 0, 0.1])); this.things.add(ns);
      const es = textSprite("E", "#ffffff", "#38bdf8", 0.24); es.position.copy(w([0, -1.4, 0.1])); this.things.add(es);
    }
    const brick = new THREE.MeshStandardMaterial({ color: "#a16207", roughness: 0.9 });
    for (const b of world.boxes || []) this.things.add(this.boxMesh(b, brick));
    this.resetCamera();
  }

  boxMesh(b, mat) {
    const s = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
    const m = new THREE.Mesh(new THREE.BoxGeometry(s[0], s[2], s[1]), mat);
    m.position.copy(w([(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2]));
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  /** Behind and to the right of the home pad, looking forward along the course. */
  updateItems(sim) {
    const seen = new Set();
    for (const it of sim.items) {
      seen.add(it.id);
      let m = this.items.get(it.id);
      if (!m) {
        m = new THREE.Mesh(this.itemGeo, new THREE.MeshStandardMaterial({ roughness: 0.75 }));
        m.castShadow = true;
        this.scene.add(m);
        this.items.set(it.id, m);
      }
      m.visible = it.p[2] > -0.01;
      m.position.copy(w(it.p));
      const c = new THREE.Color(ITEM_COLORS[it.color] || "#c8935a");
      if (it.broke) c.multiplyScalar(0.55);
      m.material.color.copy(c);
      m.rotation.z = it.broke ? 0.35 : 0;
    }
    for (const [id, m] of this.items) {
      if (!seen.has(id)) {
        this.scene.remove(m);
        m.material.dispose();
        this.items.delete(id);
      }
    }
    const held = sim.held;
    this.rope.visible = !!held && held.p[2] > 0;
    if (this.rope.visible) {
      const a = this.rope.geometry.attributes.position;
      a.setXYZ(0, sim.p[0], sim.p[2] + 0.02, -sim.p[1]);
      a.setXYZ(1, held.p[0], held.p[2] + 0.05, -held.p[1]);
      a.needsUpdate = true;
    }
  }

  resetCamera() {
    const narrow = this.camera.aspect < 1; // phones: closer in, more from behind
    if (this.bigRoom) {
      // the Industrial room is bigger: stand further back and higher
      this.camera.position.copy(w(narrow ? [-4.6, -1.2, 7.4] : [-3.2, -6.0, 4.6]));
      this.controls.target.copy(w(narrow ? [1.6, 0, -0.4] : [3.0, 0, 0.8]));
    } else {
      this.camera.position.copy(w(narrow ? [-2.4, -1.6, 2.6] : [-1.6, -3.2, 2.6]));
      this.controls.target.copy(w(narrow ? [1.2, 0, 0.4] : [1.8, 0, 0.5]));
    }
    this.controls.update();
  }

  update(sim, dt) {
    const d = this.drone;
    d.g.position.copy(w(sim.p));
    d.g.position.y += 0.05; // legs touch the floor at z = 0
    d.g.rotation.set(0, sim.yaw, 0);
    // pitch: nose down when speeding up forward; roll: lean into a left move
    d.tiltG.rotation.set(-sim.tilt[1], 0, -sim.tilt[0]);
    d.spin(sim.spin, dt);
    d.led.material.color.set(sim.state === "crashed" ? "#ef4444" : sim.battery < 15 ? "#f59e0b" : "#22c55e");
    this.shadowDot.position.copy(w([sim.p[0], sim.p[1], 0.003]));
    this.shadowDot.material.opacity = Math.max(0.06, 0.3 - sim.p[2] * 0.08);
    this.updateItems(sim);
    // trail
    this.trail.visible = this.showTrail;
    const arr = this.trail.geometry.attributes.position.array;
    const pts = sim.trail;
    for (let i = 0; i < pts.length; i++) {
      arr[i * 3] = pts[i][0]; arr[i * 3 + 1] = pts[i][2] + 0.05; arr[i * 3 + 2] = -pts[i][1];
    }
    this.trail.geometry.attributes.position.needsUpdate = true;
    this.trail.geometry.setDrawRange(0, pts.length);
    if (this.follow) {
      const target = w(sim.p);
      const delta = target.clone().sub(this.controls.target);
      this.controls.target.add(delta);
      this.camera.position.add(delta);
    }
  }

  resize() {
    const cw = this.container.clientWidth || 1, ch = this.container.clientHeight || 1;
    this.renderer.setSize(cw, ch, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    const wasNarrow = this.camera.aspect < 1;
    this.camera.aspect = cw / ch;
    this.camera.updateProjectionMatrix();
    if (wasNarrow !== this.camera.aspect < 1 && !this.follow) this.resetCamera();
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
