import * as THREE from 'three';

/* Assembly context for each printed part: where it goes, plus translucent
   "ghost" volumes of the neighbours it bolts to. Ghosts are never printed. */

const ghost = new THREE.MeshStandardMaterial({
  name: 'ghost_context_not_printed', color: 0x8d8579,
  roughness: 0.8, metalness: 0.0, transparent: true, opacity: 0.26, depthWrite: false
});

const PI = Math.PI, RX = PI / 2;
function put(g, name, geo, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, ghost);
  m.name = 'ctx_' + name;
  m.position.set(...pos); m.rotation.set(...rot);
  g.add(m); return m;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r, h, s = 24) => new THREE.CylinderGeometry(r, r, h, s);

/* ghost builders, positioned in each part's own coordinate frame */
const rail = (g, y, len = 90) => put(g, 'rail_20x20', box(20, 20, len), [0, y, 0]);
const railX = (g, y, len = 90) => put(g, 'rail_20x20', box(len, 20, 20), [0, y, 0]);
const strings = (g, y, pitch, spanX = 60) => {
  for (let i = 0; i < 6; i++) put(g, 'string_' + (i + 1), cyl(0.6, spanX, 10), [0, y, (i - 2.5) * pitch], [0, 0, RX]);
};
const backPatch = (g, y) => put(g, 'guitar_back', cyl(32, 4, 40), [0, y, 0]);

export const CONTEXT = {
  A1: { where: 'One lever per string per station — 18 total. Bore rides the A2 pivot shaft; the pad end faces the solenoid plunger, the socket end carries a finger rod down to an A6 tip.',
    ghosts: (g) => { put(g, 'solenoid_body', cyl(10, 25), [0, 62, 7]); strings(g, -26, 8.7, 40); } },
  A2: { where: 'One at each end of every pivot shaft (12 total, 2 per station per side). Slots bolt down onto an A8 rail saddle; the grub screw stops the shaft rotating.',
    ghosts: (g) => railX(g, -14, 80) },
  A3: { where: 'Threaded onto the pivot shaft between levers to set string spacing. Snap them off the sprue and mix lengths to land on the measured pitch.',
    ghosts: (g) => put(g, 'pivot_shaft', cyl(1.5, 80, 16), [0, 0, 0], [0, 0, RX]) },
  A5: { where: 'Bolted below the pivot shaft at each station. Every finger rod passes through its own bore, so the rod cannot wander off the string.',
    ghosts: (g) => { strings(g, -14, 8.7, 40); for (let i = 0; i < 6; i++) put(g, 'finger_rod_' + (i + 1), cyl(1.5, 40, 10), [0, 14, -21.75 + i * 8.7]); } },
  A6: { where: 'Screwed to the bottom of each finger rod — the only printed part that touches the string. 18 needed, one per rod.',
    ghosts: (g) => strings(g, -2.5, 8.7, 26) },
  A7: { where: 'One per solenoid. Bore clamps the solenoid body, flange bolts to the station bracket hanging off the upper rail.',
    ghosts: (g) => put(g, 'solenoid_body', cyl(10, 40), [0, 0, 0], [RX, 0, 0]) },
  A8: { where: 'Slides along the 20×20 steel spine and locks with two M4 bolts. Carries the A2 end blocks and A7 clamps above the neck — no drilling the tube.',
    ghosts: (g) => rail(g, 12.2, 90) },
  B1: { where: 'Bolted to the strum crossbar, one per string. The servo drops into the pocket; its tabs land on the two seats.',
    ghosts: (g) => { put(g, 'servo_body', box(23, 29, 12.2), [0, 18, 0]); railX(g, -10, 70); } },
  B2: { where: 'Clamps onto the servo horn with two M2 screws. Front row of three.',
    ghosts: (g) => { put(g, 'servo_horn', box(22, 3, 10), [0, 4, 0]); put(g, 'string', cyl(0.8, 40, 10), [34, -8, 0], [RX, 0, 0]); } },
  B2b: { where: 'Same part with an 11mm lateral offset arm — rear row of three, staggered ~30mm along the strings.',
    ghosts: (g) => { put(g, 'servo_horn', box(22, 3, 10), [0, 4, 0]); put(g, 'string', cyl(0.8, 40, 10), [45, -8, 0], [RX, 0, 0]); } },
  B3: { where: 'Bolted beside each servo so the arm hits a mechanical limit at both ends of travel, independent of firmware.',
    ghosts: (g) => { put(g, 'servo_arm', box(28, 4, 10), [0, 16, 0]); railX(g, -10, 60); } },
  D1: { where: 'One tray, bolted flat to the base frame. Mega 2560 on the four left standoffs, PCA9685 on the right four.',
    ghosts: (g) => { put(g, 'mega_2560', box(101.5, 14, 53.3), [-30, 14, -18]); put(g, 'pca9685', box(62.5, 12, 25.4), [52, 13, 30]); } },
  D2: { where: 'One mount beside the tray, carrying the MOSFET driver board on four standoffs.',
    ghosts: (g) => put(g, 'driver_board', box(80, 12, 56), [0, 15, 0]) },
  D3: { where: '10–15 combs along the frame, slots at 3mm pitch. 36 solenoid conductors plus 6 servo cables stay in named lanes.',
    ghosts: (g) => { for (let i = 0; i < 10; i++) put(g, 'cable_' + (i + 1), cyl(1.4, 40, 10), [-27 + i * 6, 11, 0], [RX, 0, 0]); } },
  D4: { where: 'One enclosure on the desk beside the player. Six arcade buttons in the sloped top, chord names in the recessed label pockets.',
    ghosts: (g) => put(g, 'desk_surface', box(200, 3, 170), [0, -2, 0]) },
  D5: { where: 'One plate at the frame end. Barrel jack and fuse holder push through; the 12V 10A pair is clamped by the strain relief.',
    ghosts: (g) => { put(g, 'barrel_jack', cyl(5.5, 22), [-18, 20, 12], [RX, 0, 0]); put(g, 'fuse_holder', cyl(6.5, 26), [14, 20, 14], [RX, 0, 0]); } },
  E1: { where: 'Print this first. One nylon string at the correct height over a mock fret, a kitchen scale on the platform. Gate: ≥6N at the working gap before you build anything else.',
    ghosts: (g) => { put(g, 'solenoid_body', cyl(10, 25), [56, 128, 0]); put(g, 'kitchen_scale', box(56, 20, 56), [24, 24, 0]); } },
  E2: { where: 'Registers against the C-face of the nut datum block, then marks 36.5 / 70.9 / 103.4mm from the nut through steel bushings — no cumulative error.',
    ghosts: (g) => put(g, 'neck_blank', box(150, 20, 60), [65, -13, 0]) },
  E3: { where: 'Six 3.0mm feeler tabs at string pitch. Slide under the retracted tips to set identical clearance on all 18 fingers.',
    ghosts: (g) => strings(g, 8, 8.7, 40) },
  F1: { where: '5 clamps — three under the height towers, two under the lateral blocks. Straddles the 20×20 base rail and slides to position, then locks.',
    ghosts: (g) => rail(g, 10, 90) },
  F2: { where: '3 towers: one directly beneath the fret 1–3 station, two under the lower bout. Three points only — a fourth would let the guitar rock. The neck tower sits on a 67mm pedestal.',
    ghosts: (g) => { backPatch(g, 118); put(g, 'clamp_deck', box(70, 8, 66), [0, -4, 0]); } },
  F3: { where: '2 blocks, opposing, at the waist. They set sideways position only and carry no weight.',
    ghosts: (g) => { put(g, 'guitar_side', box(60, 90, 4), [0, 40, 62]); put(g, 'clamp_deck', box(70, 8, 66), [0, -4, 0]); } },
  F4: { where: 'One on the end of every screw — 5 total. Cup snaps over the M10 head so the pad stays still while the screw turns; ±10° of tilt lets it sit flat on a curved back.',
    ghosts: (g) => backPatch(g, -3) },
  F5: { where: 'One only, and it never moves. Pads contact the ENDS of the nut and all 18 finger positions reference this face — round bolt holes, no adjustment, no screw.',
    ghosts: (g) => { put(g, 'guitar_nut', box(6, 9, 52), [0, 44, 0]); put(g, 'neck_end', box(60, 22, 56), [34, 30, 0]); } }
};

export function contextFor(rawId) {
  const id = String(rawId).split("-")[0];
  const c = CONTEXT[id];
  if (!c) return null;
  const g = new THREE.Group();
  g.name = 'assembly_context_' + id;
  c.ghosts(g);
  return g;
}
export const whereFor = (rawId) => {
  const c = CONTEXT[String(rawId).split("-")[0]];
  return c ? c.where : '';
};
