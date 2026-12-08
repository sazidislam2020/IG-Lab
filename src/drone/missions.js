// The drone lab's missions: each builds its room (pads, markers, hoops, walls) and checks the flight.
// Positions are metres from the home pad (x forward, y left, z up). Titles and texts are in
// i18n/strings/drone.js under m_<id>_*. A mission counts only when a program flew it (Run in Code).
import { DRONE_R, ITEM } from "./sim.js";

const ROOM = { x: [-1.5, 5.5], y: [-2.5, 2.5], z: 3 };
const HOME = { id: "home", p: [0, 0], r: 0.3, color: "white" };

const landedOn = (sim, id) => {
  const l = sim.events.landings[sim.events.landings.length - 1];
  return !!l && l.pad === id && sim.state === "landed";
};
const inOrder = (got, n) => got.length >= n && got.slice(0, n).every((v, i) => v === i);
const uses = (code, re) => re.test(code.replace(/#.*$/gm, ""));

// Each check returns null when done, or the i18n key of what is still missing (shown as a hint).
export const MISSIONS = [
  {
    id: "takeoff",
    concept: "sequence",
    build: () => ({ room: ROOM, pads: [HOME] }),
    check: (sim) => (sim.events.maxZ < 0.8 ? "need_takeoff" : !landedOn(sim, "home") ? "need_land_home" : null),
    starter: "# Mission 1: take off, wait, land\ntakeoff()\nhover(2)\nland()\n",
  },
  {
    id: "square",
    concept: "sequence",
    build: () => ({ room: ROOM, pads: [HOME], markers: [[1, 0], [1, -1], [0, -1]] }),
    check: (sim) => (!inOrder(sim.events.markers, 3) ? "need_markers" : !landedOn(sim, "home") ? "need_land_home" : null),
    starter: "# Mission 2: fly over markers 1, 2 and 3, then land at home\ntakeoff()\nforward(100)\nturn_right(90)\n# ...carry on here\n\nland()\n",
  },
  {
    id: "hexagon",
    concept: "loops",
    build: () => {
      const m = [];
      let x = 0, y = 0;
      for (let i = 0; i < 5; i++) {
        x += Math.cos((i * Math.PI) / 3);
        y += Math.sin((i * Math.PI) / 3);
        m.push([Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]);
      }
      return { room: ROOM, pads: [HOME], markers: m };
    },
    check: (sim, code) =>
      !uses(code, /\b(for|while)\b/) ? "need_loop" : !inOrder(sim.events.markers, 5) ? "need_markers" : !landedOn(sim, "home") ? "need_land_home" : null,
    starter: "# Mission 3: a hexagon has 6 sides of 100 cm and 6 turns of 60 degrees\ntakeoff()\nfor side in range(6):\n    forward(100)\n    # turn here\n\nland()\n",
  },
  {
    id: "hoops",
    concept: "variables",
    build: () => ({
      room: ROOM,
      pads: [HOME, { id: "finish", p: [4, 0], r: 0.3, color: "green" }],
      hoops: [
        { p: [1, 0, 0.8], r: 0.35, axis: 0 },
        { p: [2, 0, 1.4], r: 0.35, axis: 0 },
        { p: [3, 0, 1.0], r: 0.35, axis: 0 },
      ],
    }),
    check: (sim) => (!inOrder(sim.events.hoops, 3) ? "need_hoops" : !landedOn(sim, "finish") ? "need_land_finish" : null),
    starter:
      "# Mission 4: fly through the three hoops, then land on the green pad.\n# Hoop centres: 80, 140 and 100 cm high. takeoff() goes to 100 cm.\n# Change height between the hoops, never inside one.\nhalf = 50\ntakeoff()\ndown(20)\nforward(half)\nforward(half)   # through hoop 1\nforward(half)   # halfway to hoop 2\n# ...carry on here\n\nland()\n",
  },
  {
    id: "wall",
    concept: "conditions",
    build: (rand) => {
      const x = 2 + Math.round(rand() * 15) / 10; // 2.0 to 3.5 m, new each run
      return { room: ROOM, pads: [HOME], boxes: [{ min: [x, ROOM.y[0], 0], max: [x + 0.12, ROOM.y[1], ROOM.z], what: "wall", look: "wall" }], wallX: x };
    },
    check: (sim, code) => {
      if (!uses(code, /distance_ahead\s*\(/)) return "need_sensor";
      const l = sim.events.landings[sim.events.landings.length - 1];
      if (!l || sim.state !== "landed") return "need_land";
      const gap = sim.world.wallX - l.x - DRONE_R;
      return gap < 0.2 || gap > 0.8 ? "need_gap" : null;
    },
    starter:
      "# Mission 5: the wall moves every run. Stop 20 to 80 cm before it, then land.\ntakeoff()\nprint(distance_ahead())\nwhile distance_ahead() > 50:\n    # move a little closer\n    pass\nland()\n",
  },
  {
    id: "parcel",
    concept: "coordinates",
    build: () => ({ room: ROOM, pads: [HOME, { id: "target", p: [3, 1.5], r: 0.3, color: "blue" }], parcel: true }),
    check: (sim) => {
      const pc = sim.parcel;
      if (!pc || pc.held || pc.p[2] > 0.06) return "need_drop";
      if (pc.broke) return "need_drop_low";
      if (pc.onPad !== "target") return "need_drop_target";
      return landedOn(sim, "home") ? null : "need_land_home";
    },
    starter:
      "# Mission 6: the blue pad is 300 cm forward and 150 cm to the left.\n# Drop the parcel from 70 cm high or lower, then come home.\ntakeoff()\nfly_to(300, 150, 100)\n# ...carry on here\n\nland()\n",
  },
  {
    id: "colors",
    concept: "conditions",
    build: (rand) => {
      const colors = ["red", "green", "blue"];
      for (let i = colors.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [colors[i], colors[j]] = [colors[j], colors[i]];
      }
      return { room: ROOM, pads: [HOME, ...colors.map((c, i) => ({ id: c, p: [1 + i, 0], r: 0.3, color: c }))] };
    },
    check: (sim, code) => (!uses(code, /color_below\s*\(/) ? "need_color_sensor" : !landedOn(sim, "red") ? "need_land_red" : null),
    starter:
      "# Mission 7: the three pads change places every run. Land on the red one.\ntakeoff()\ndown(50)\nprint(color_below())\n# ...look for red here\n\nland()\n",
  },
  {
    id: "course",
    concept: "functions",
    build: () => ({
      room: ROOM,
      pads: [HOME, { id: "finish", p: [4.9, 0], r: 0.3, color: "green" }],
      hoops: [
        { p: [1.4, 0, 1.0], r: 0.35, axis: 0 },
        { p: [4.0, 0, 0.8], r: 0.35, axis: 0 },
      ],
      boxes: [{ min: [2.6, -1.2, 0], max: [2.8, 1.2, 1.6], what: "wall", look: "wall" }],
    }),
    check: (sim, code) =>
      !uses(code, /\bdef\s+\w+\s*\(/) ? "need_function" : !inOrder(sim.events.hoops, 2) ? "need_hoops" : !landedOn(sim, "finish") ? "need_land_finish" : null,
    starter:
      "# Mission 8: hoop, wall (160 cm high), hoop, then land on the green pad.\n# Write at least one function of your own.\ndef hop_over(height):\n    up(height)\n    forward(60)\n    down(height)\n\ntakeoff()\n# ...plan your route here\n\nland()\n",
  },
  // ---- extra challenges: pick() and drop()
  {
    id: "pickup",
    concept: "coordinates",
    build: () => ({
      room: ROOM,
      pads: [HOME, { id: "target", p: [3, 1], r: 0.3, color: "green" }],
      items: [{ id: "box", p: [1.5, 0], color: "yellow" }],
    }),
    check: (sim, code) => {
      if (!uses(code, /\bpick\s*\(/)) return "need_pick";
      const box = sim.items.find((i) => i.id === "box");
      if (!box || box.held || box.p[2] > ITEM) return "need_drop_box";
      if (box.broke) return "need_drop_low";
      if (box.onPad !== "target") return "need_box_green";
      return landedOn(sim, "home") ? null : "need_land_home";
    },
    starter:
      `# Extra challenge 1: the yellow box is 150 cm ahead. Put it on the green pad
# (300 cm forward, 100 cm left), then land on the H pad.
# pick() works from 40 cm high or lower; drop from 70 cm or lower.
takeoff()
fly_to(150, 0, 40)
pick()
# ...carry on here

land()
`,
  },
  {
    id: "sort",
    concept: "functions",
    build: (rand) => {
      const colors = rand() < 0.5 ? ["red", "blue"] : ["blue", "red"];
      return {
        room: ROOM,
        pads: [HOME, { id: "red", p: [1, 1.5], r: 0.3, color: "red" }, { id: "blue", p: [2, 1.5], r: 0.3, color: "blue" }],
        items: colors.map((c, i) => ({ id: `box${i + 1}`, p: [1 + i, 0], color: c })),
      };
    },
    check: (sim, code) => {
      if (!uses(code, /\bdef\s+\w+\s*\(/)) return "need_function";
      if (!uses(code, /color_below\s*\(/)) return "need_color_sensor";
      const boxes = sim.items.filter((i) => i.id.startsWith("box"));
      if (boxes.some((b) => b.held || b.p[2] > ITEM)) return "need_drop_box";
      if (boxes.some((b) => b.broke)) return "need_drop_low";
      if (boxes.some((b) => b.onPad !== b.color)) return "need_sort";
      return landedOn(sim, "home") ? null : "need_land_home";
    },
    starter:
      `# Extra challenge 2: two boxes stand 100 and 200 cm ahead. Their colours swap
# every run. Put each box on the pad of its own colour, then land on the H pad.
# Red pad: 100 cm forward, 150 cm left. Blue pad: 200 cm forward, 150 cm left.
def deliver(x):
    fly_to(x, 0, 40)
    colour = color_below()
    pick()
    # ...take it to the right pad and drop it

takeoff()
deliver(100)
# ...and the other box

land()
`,
  },
];

export const missionById = (id) => MISSIONS.find((m) => m.id === id) || MISSIONS[0];

/** Small seeded random numbers, so a mission can be rebuilt the same way. */
export function rng(seed) {
  // mix the seed first, so nearby seeds give different layouts
  let s = Math.imul((seed >>> 0) ^ 0x9e3779b9, 0x85ebca6b) >>> 0 || 1;
  s = Math.imul(s ^ (s >>> 13), 0xc2b2ae35) >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// Practice rooms for the Tello and Industrial modes (no goal to check: students fly the course's lab missions
// and their own programs here).
export const ROOMS = {
  // Tello EDU mission pads: the drone starts on m1; m2 is 200 cm forward and 100 cm left of it
  tello: {
    id: "tello",
    build: () => ({
      room: ROOM,
      pads: [{ id: "m1", p: [0, 0], r: 0.3, color: "yellow", label: "m1" }, { id: "m2", p: [2, 1], r: 0.3, color: "yellow", label: "m2" }],
    }),
    check: () => "practice",
  },
  // North is the lab's x, east its -y. Blue pad: 4 m north, 2 m east; green: 4 m north, 2 m west.
  // The geofence (orange box) is 1 m inside the walls and 4.5 m high.
  industrial: {
    id: "industrial",
    build: () => ({
      room: { x: [-1.5, 7.5], y: [-4.5, 4.5], z: 5 },
      pads: [HOME, { id: "blue", p: [4, -2], r: 0.3, color: "blue" }, { id: "green", p: [4, 2], r: 0.3, color: "green" }],
      fence: { x: [-1, 7], y: [-4, 4], z: 4.5 },
      parcels: 2,
      ned: true,
    }),
    check: () => "practice",
  },
};
