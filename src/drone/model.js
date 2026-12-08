// The drone's 3D model, shared by the drone lab and the landing page.
// three.js frame: x is the nose, y is up, z is the drone's right side (sim -y).
// Size: 35 cm nose to tail over the propeller guards, 29 cm across; the lab's collisions
// (DRONE_R = 17 cm in sim.js) match the nose and tail and are a little wider than the sides.
import * as THREE from "three";
import { logoCanvas, logoAspect } from "../components/brand/logoTexture.js";

const HUB_X = 0.115; // propeller centres, forward and back
const HUB_Z = 0.085; // and to the sides

function logoTexture(ink) {
  const t = new THREE.CanvasTexture(logoCanvas({ ink, height: 96 }));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A flat logo, `w` wide, facing +z of its own frame. */
function logoPlane(tex, w) {
  const h = w / logoAspect();
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  return m;
}

export function makeDrone() {
  const g = new THREE.Group(); // yaw
  const tiltG = new THREE.Group(); // pitch and roll
  g.add(tiltG);
  const body = new THREE.MeshStandardMaterial({ color: "#2b2f36", roughness: 0.45, metalness: 0.3 });
  const deck = new THREE.MeshStandardMaterial({ color: "#3a404a", roughness: 0.4, metalness: 0.25 });
  const accent = new THREE.MeshStandardMaterial({ color: "#ff6b2b", roughness: 0.5 });

  // long body: shell, top deck with the logo, orange nose stripe
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.1), body);
  shell.castShadow = true;
  tiltG.add(shell);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.02, 0.075), deck);
  top.position.set(-0.01, 0.035, 0);
  top.castShadow = true;
  tiltG.add(top);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.022, 0.077), accent);
  stripe.position.set(0.085, 0.035, 0);
  tiltG.add(stripe);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.03, 0.06), accent);
  tail.position.set(-0.125, 0.005, 0);
  tiltG.add(tail);

  // the logo: on the top deck (reads nose-first) and on both sides
  const tex = logoTexture("#FAFAFA");
  const onTop = logoPlane(tex, 0.13);
  onTop.rotation.x = -Math.PI / 2;
  onTop.position.set(-0.012, 0.0455, 0);
  tiltG.add(onTop);
  for (const s of [1, -1]) {
    const side = logoPlane(tex, 0.15);
    side.position.set(-0.005, 0, s * 0.0505);
    if (s < 0) side.rotation.y = Math.PI;
    tiltG.add(side);
  }

  // nose camera and status light, so the front is easy to see
  const cam = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), new THREE.MeshStandardMaterial({ color: "#111", roughness: 0.2, metalness: 0.6 }));
  cam.position.set(0.125, -0.005, 0);
  tiltG.add(cam);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), new THREE.MeshBasicMaterial({ color: "#22c55e" }));
  led.position.set(0.12, 0.018, 0);
  tiltG.add(led);

  // arms out to the four propellers
  const props = [];
  const propMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", transparent: true, opacity: 0.85 });
  const blurMat = new THREE.MeshBasicMaterial({ color: "#cbd5e1", transparent: true, opacity: 0.18, side: THREE.DoubleSide });
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  corners.forEach(([sx, sz], i) => {
    const from = new THREE.Vector3(sx * 0.07, 0, sz * 0.03);
    const to = new THREE.Vector3(sx * HUB_X, 0, sz * HUB_Z);
    const d = to.clone().sub(from);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(d.length() + 0.01, 0.014, 0.018), body);
    arm.position.copy(from).addScaledVector(d, 0.5);
    arm.rotation.y = -Math.atan2(d.z, d.x);
    arm.castShadow = true;
    tiltG.add(arm);
    const hub = new THREE.Group();
    hub.position.set(to.x, 0.02, to.z);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 12), body);
    motor.position.y = -0.012;
    hub.add(motor);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.003, 0.012), propMat);
    hub.add(blade);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.055, 24), blurMat);
    disc.rotation.x = -Math.PI / 2;
    disc.visible = false;
    hub.add(disc);
    const guard = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.004, 6, 28), accent);
    guard.rotation.x = Math.PI / 2;
    hub.add(guard);
    tiltG.add(hub);
    props.push({ blade, disc, dir: i % 2 ? 1 : -1 });
  });

  // skids
  for (const s of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.008, 0.008), body);
    leg.position.set(-0.005, -0.045, s * 0.04);
    tiltG.add(leg);
    for (const t of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.03, 0.006), body);
      post.position.set(t * 0.055, -0.03, s * 0.04);
      tiltG.add(post);
    }
  }
  return {
    g, tiltG, props, led,
    /** Turn the propellers; fast ones show as a blurred disc. spin: 0..1 */
    spin(spin, dt) {
      const fast = spin > 0.6;
      for (const p of props) {
        p.blade.rotation.y += p.dir * spin * 60 * dt;
        p.disc.visible = fast;
        p.blade.visible = !fast;
      }
    },
    dispose() {
      tex.dispose();
      g.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    },
  };
}
