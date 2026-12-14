import * as THREE from 'three';
import { M } from './agap-parts.js';
import { height_tower, lateral_block, swivel_pad, base_rail_clamp, nut_datum_block, P } from './agap-cradle.js';

/* AGAP — FULL ASSEMBLY MOCK (not printable geometry).
   Blocky stand-in volumes only: it exists to check layout, reach and
   collisions, not to be sliced. Millimetres.

   Axes:  +X = along the strings, nut at x = 0, saddle at x = 650
          +Y = up
          +Z = across the strings (bass ... treble)                     */

const PI = Math.PI, RX = PI / 2;
const G = (n) => { const g = new THREE.Group(); g.name = n; return g; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r, h, s = 32) => new THREE.CylinderGeometry(r, r, h, s);
function put(p, name, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name; m.position.set(...pos); m.rotation.set(...rot);
  m.castShadow = m.receiveShadow = true; p.add(m); return m;
}

const SCALE_LEN = 650;
const FRETS = [36.5, 70.9, 103.4];
const BODY_JOIN = 325;          // 12th fret
const TOP_Y = 100;              // soundboard plane
const STRING_Y = TOP_Y + 4;
const NUT_PITCH = 8.7, SADDLE_PITCH = 11.0;
const stringZ = (i, x) => {     // i = 0..5, fanned nut -> saddle
  const t = Math.max(0, x) / SCALE_LEN;
  const pitch = NUT_PITCH + (SADDLE_PITCH - NUT_PITCH) * t;
  return (i - 2.5) * pitch;
};

const wood = new THREE.MeshStandardMaterial({ name: 'mock_guitar_body', color: 0xb98a52, roughness: 0.55, metalness: 0.04 });
const dark = new THREE.MeshStandardMaterial({ name: 'mock_fretboard', color: 0x40342a, roughness: 0.6, metalness: 0.04 });

/* ---------------- guitar stand-in ---------------- */
export function guitar_mock() {
  const g = G('guitar_mock');
  const BODY_TH = 95;
  const bodyY = TOP_Y - BODY_TH / 2;

  // two bouts + waist as squat cylinders, laid on their side
  const bout = (name, x, r, th) => put(g, name, cyl(r, th, 48), wood, [x, bodyY, 0]);
  bout('upper_bout', BODY_JOIN + 105, 130, BODY_TH);
  bout('lower_bout', BODY_JOIN + 310, 182, BODY_TH);
  put(g, 'waist', box(150, BODY_TH, 210), wood, [BODY_JOIN + 190, bodyY, 0]);
  put(g, 'heel_block', box(80, BODY_TH, 150), wood, [BODY_JOIN + 30, bodyY, 0]);

  put(g, 'soundhole', cyl(45, 6, 48), dark, [BODY_JOIN + 150, TOP_Y + 0.5, 0]);
  put(g, 'bridge', box(24, 10, 190), dark, [SCALE_LEN - 16, TOP_Y + 5, 0]);

  // neck + fretboard + headstock
  put(g, 'neck', box(BODY_JOIN + 40, 22, 62), wood, [(BODY_JOIN + 40) / 2, TOP_Y - 17, 0]);
  put(g, 'fretboard', box(BODY_JOIN + 60, 6, 58), dark, [(BODY_JOIN + 60) / 2 - 4, TOP_Y - 3, 0]);
  put(g, 'nut', box(6, 9, 52), M.nylon, [0, TOP_Y + 1, 0]);
  put(g, 'headstock', box(180, 16, 74), wood, [-98, TOP_Y - 8, 0], [0, 0, -0.12]);

  for (let f = 1; f <= 12; f++) {
    const x = SCALE_LEN * (1 - Math.pow(2, -f / 12));
    put(g, `fret_${f}`, cyl(1.1, 56, 16), M.steel, [x, TOP_Y + 0.6, 0], [RX, 0, 0]);
  }
  for (let i = 0; i < 6; i++) {
    const mid = (stringZ(i, 0) + stringZ(i, SCALE_LEN)) / 2;
    const skew = Math.atan2(stringZ(i, SCALE_LEN) - stringZ(i, 0), SCALE_LEN);
    put(g, `string_${i + 1}`, cyl(0.6 + i * 0.15, SCALE_LEN + 20, 12), M.nylon,
      [SCALE_LEN / 2, STRING_Y + 2, mid], [0, skew, RX]);
  }
  return g;
}

/* ---------------- one fretting station (6 levers + 6 solenoids) ------- */
function fret_station(fretIdx) {
  const x = FRETS[fretIdx];
  const g = G(`fretting_station_fret${fretIdx + 1}`);
  g.position.x = x;

  put(g, 'guide_comb', box(14, 12, 62), M.petg, [0, STRING_Y + 42, 0]);
  put(g, 'pivot_shaft', cyl(1.5, 74, 16), M.steel, [16, STRING_Y + 70, 0], [RX, 0, 0]);
  // hung off the upper rail: bracket -> spine -> pivot shaft and comb
  put(g, 'rail_bracket', box(24, 25, 190), M.petg, [16, STRING_Y + 149.5, 0]);
  put(g, 'station_spine', box(10, 89, 62), M.petg, [8, STRING_Y + 92.5, 0]);
  put(g, 'pivot_shaft_end_block_l', box(14, 26, 8), M.petg, [16, STRING_Y + 70, -35]);
  put(g, 'pivot_shaft_end_block_r', box(14, 26, 8), M.petg, [16, STRING_Y + 70, 35]);

  for (let i = 0; i < 6; i++) {
    const z = stringZ(i, x), zSol = z * 2.6;    // fanned out to clear the solenoid bodies
    put(g, `finger_rod_${i + 1}`, cyl(1.5, 40, 12), M.steel, [0, STRING_Y + 26, z]);
    put(g, `finger_tip_${i + 1}`, cyl(4, 10, 20), M.petg, [0, STRING_Y + 5, z]);

    const lev = G(`lever_${i + 1}`);
    lev.position.set(16, STRING_Y + 70, 0);
    g.add(lev);
    put(lev, 'finger_arm', box(22, 9, 5), M.petg, [-9, 0, z], [0, 0, 0]);
    const arm = G('solenoid_arm');
    arm.position.set(0, 0, z);
    arm.rotation.x = Math.atan2(zSol - z, 50);
    lev.add(arm);
    put(arm, 'web', box(9, 52, 5), M.petg, [0, 26, 0]);
    put(arm, 'rib', box(5, 44, 9), M.petg, [-2, 24, 0]);
    put(arm, 'pad', box(9, 6, 8), M.petg, [0, 51, 0]);

    put(g, `solenoid_${i + 1}`, cyl(10, 25, 24), M.steel, [16, STRING_Y + 136, zSol], [0, 0, 0]);
    put(g, `solenoid_clamp_${i + 1}`, cyl(14, 14, 24), M.petg, [16, STRING_Y + 130, zSol]);
    put(g, `plunger_${i + 1}`, cyl(3, 18, 16), M.steel, [16, STRING_Y + 118, zSol]);
  }
  return g;
}

/* ---------------- strumming bank (6 servos) ---------------- */
function strum_bank() {
  const g = G('strumming_bank');
  const x0 = BODY_JOIN + 96;
  put(g, 'crossbar_20x20', box(30, 20, 200), M.steel, [x0 + 14, STRING_Y + 96, 0]);
  put(g, 'rail_bracket', box(30, 56, 30), M.petg, [x0 + 14, STRING_Y + 134, 0]);
  for (let i = 0; i < 6; i++) {
    const z = stringZ(i, x0) * 1.9, x = x0 + (i % 2 ? 30 : 0);
    put(g, `servo_cradle_${i + 1}`, box(24, 16, 30), M.petg, [x, STRING_Y + 78, z]);
    put(g, `servo_${i + 1}`, box(23, 29, 12.2), M.steel, [x, STRING_Y + 58, z]);
    put(g, `pick_holder_${i + 1}`, box(12, 14, 22), M.petg, [x, STRING_Y + 40, z]);
    put(g, `plectrum_${i + 1}`, box(3, 26, 12), M.silicone, [x, STRING_Y + 20, z], [0.42, 0, 0]);
    put(g, `hard_stop_${i + 1}`, box(20, 8, 26), M.petg, [x, STRING_Y + 70, z]);
  }
  return g;
}

/* ---------------- frame + cradle ----------------
   Every member is dimensioned off its neighbour so the load path is
   continuous: base rail -> clamp deck -> pedestal -> tower -> screw ->
   swivel pad -> guitar. Nothing is placed at a guessed height. */

const BASE_Y = -169;                 // base rail centreline
const RAIL_TOP = BASE_Y + 10;
const DECK_TOP = BASE_Y - 10 + 32;   // clamp origin + deck top face
const TOWER_STACK = 87.0;            // flange 8 + column 65.4 + nut carrier 13.6
const PAD_STACK = 19.0;              // pad contact face up to the bolt head
const NOM = 20;                      // nominal screw extension (mid-travel)
const RAIL_Y = STRING_Y + 172;
const WAIST_X = BODY_JOIN + 190;
const LAT_STACK = 50.6;              // lateral block base to the nut face
const LAT_AXIS = 27.2;               // screw axis above the block's own base

function frame() {
  const g = G('frame_and_cradle');

  put(g, 'upper_rail_20x20', box(SCALE_LEN + 240, 20, 20), M.steel, [230, RAIL_Y, 0]);
  const riserH = RAIL_Y - 10 - RAIL_TOP;
  [['nut_end', -70], ['body_end', BODY_JOIN + 250]].forEach(([n, x]) =>
    put(g, 'upper_rail_riser_' + n, box(24, riserH, 24), M.steel, [x, RAIL_TOP + riserH / 2, 0]));

  put(g, 'base_rail_left', box(SCALE_LEN + 300, 20, 20), M.steel, [240, BASE_Y, -210]);
  put(g, 'base_rail_right', box(SCALE_LEN + 300, 20, 20), M.steel, [240, BASE_Y, 210]);
  [['neck', 70], ['waist', WAIST_X], ['bout', BODY_JOIN + 300]].forEach(([n, x]) =>
    put(g, 'base_crossbar_' + n, box(20, 20, 500), M.steel, [x, BASE_Y, 0]));

  /* three height points only — one under the fretting station, two under
     the lower bout. The neck point gets a pedestal because its contact
     face sits 67mm higher than the body's back. */
  const towers = [
    ['neck_fret1_3', 70, 0, TOP_Y - 28],                  // neck underside
    ['bout_treble', BODY_JOIN + 300, -110, TOP_Y - 95],   // body back
    ['bout_bass', BODY_JOIN + 300, 110, TOP_Y - 95]
  ];
  towers.forEach(([label, x, z, contactY]) => {
    const clamp = base_rail_clamp();
    clamp.name = 'base_rail_clamp_' + label;
    clamp.getObjectByName('steel_rail_20x20').visible = false;
    clamp.position.set(x, BASE_Y - 10, z);
    g.add(clamp);

    const ped = contactY - NOM - PAD_STACK - TOWER_STACK - DECK_TOP;
    if (ped > 2) put(g, 'tower_pedestal_' + label, box(46, ped, 46), M.petg, [x, DECK_TOP + ped / 2, z]);

    const base = DECK_TOP + Math.max(ped, 0);
    const t = height_tower(label);
    t.position.set(x, base, z);
    t.getObjectByName('screw_M10_height').visible = false;   // drawn to length below
    g.add(t);

    const top = base + TOWER_STACK, padBase = contactY - PAD_STACK;
    put(g, 'screw_M10_height_' + label, cyl(5, padBase - top + 16, 28), M.steel,
      [x, (top + padBase) / 2 + 4, z]);

    const pad = swivel_pad();
    pad.name = 'swivel_pad_' + label;
    pad.position.set(x, contactY, z);
    pad.rotation.x = PI;                                     // contact face upward
    g.add(pad);
  });

  /* two opposing lateral screws at the waist — sideways position only */
  const LAT_AXIS_Y = 50, WAIST_Z = 105;
  [['left', -1], ['right', 1]].forEach(([hand, sign]) => {
    const originZ = sign * (WAIST_Z + LAT_STACK + NOM + PAD_STACK);
    const ped = LAT_AXIS_Y - LAT_AXIS - RAIL_TOP;
    put(g, 'lateral_pedestal_' + hand, box(46, ped, 46), M.petg, [WAIST_X, RAIL_TOP + ped / 2, originZ]);

    const b = lateral_block(hand);
    b.position.set(WAIST_X, RAIL_TOP + ped, originZ);
    b.rotation.y = -RX;                                      // screw axis onto the Z axis
    b.getObjectByName('screw_M10_lateral').visible = false;
    g.add(b);

    const nutZ = originZ - sign * LAT_STACK, padZ = sign * (WAIST_Z + PAD_STACK);
    put(g, 'screw_M10_lateral_' + hand, cyl(5, Math.abs(nutZ - padZ) + 16, 28), M.steel,
      [WAIST_X, LAT_AXIS_Y, (nutZ + padZ) / 2], [RX, 0, 0]);

    const pad = swivel_pad();
    pad.name = 'swivel_pad_lateral_' + hand;
    pad.position.set(WAIST_X, LAT_AXIS_Y, sign * WAIST_Z);
    pad.rotation.x = sign * RX;                              // contact face inward
    g.add(pad);
  });

  /* nut datum block — hard stop, no screw. Posted straight to the base. */
  const datum = nut_datum_block();
  const DATUM_Y = TOP_Y - 40;
  datum.position.set(-16, DATUM_Y, 0);
  g.add(datum);
  put(g, 'datum_post', box(24, DATUM_Y - RAIL_TOP, 34), M.steel,
    [-16, (DATUM_Y + RAIL_TOP) / 2, 0]);

  put(g, 'controller_tray', box(180, 5, 100), M.pla, [BODY_JOIN + 430, RAIL_TOP + 2.5, 0]);
  put(g, 'mega_2560', box(101.5, 14, 53.3), M.steel, [BODY_JOIN + 410, RAIL_TOP + 12, -20]);
  put(g, 'pca9685', box(62.5, 12, 25.4), M.steel, [BODY_JOIN + 470, RAIL_TOP + 11, 28]);
  put(g, 'driver_board', box(90, 12, 64), M.steel, [BODY_JOIN + 430, RAIL_TOP + 11, -40]);
  put(g, 'controller_rail_stub', box(200, 20, 20), M.steel, [BODY_JOIN + 430, BASE_Y, 0]);
  return g;
}

export function full_assembly() {
  const g = G('AGAP_full_assembly_mock');
  g.add(guitar_mock());
  FRETS.forEach((_, i) => g.add(fret_station(i)));
  g.add(strum_bank());
  g.add(frame());
  return g;
}

export const ASSEMBLY_PARTS = [
  { id: 'Z1', group: 'Z · Assembly mock', name: 'Full assembly + guitar', qty: 'mock — not printable', mat: 'stand-in volumes', build: full_assembly,
    notes: ['650mm classical, nut at x = 0', '18 solenoids over frets 1 / 2 / 3', '6 servo strummers past the soundhole', '3-point screw cradle + 2 lateral screws', 'blocky volumes for layout and reach only'] },
  { id: 'Z2', group: 'Z · Assembly mock', name: 'Guitar stand-in only', qty: 'mock', mat: 'reference', build: guitar_mock,
    notes: ['body 365 wide × 95 deep, 12th-fret join', 'string fan 8.7mm at nut → 11mm at saddle', 'swap for a scan of your own instrument'] }
];
