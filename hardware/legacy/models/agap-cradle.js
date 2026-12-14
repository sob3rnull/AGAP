import * as THREE from 'three';
import { M, Solid, hw, mat4, extrude, rect, slotTool, box, cyl, cone, hex, CLR, WELD, G, RX, PI } from './agap-parts.js';

/* =====================================================================
   AGAP — SCREW-ADJUSTABLE CLASSICAL GUITAR CRADLE

   Five adjusters on M10 screws, no printed threads, and no adjustment
   along the neck axis: the nut datum block is a hard stop, because all 18
   finger positions reference it.

   Each module is one manifold solid; every fastener hole is subtracted.
   ===================================================================== */

export const P = {
  height_range: 20,      // +/- mm of travel per height screw
  lateral_range: 15,     // +/- mm
  screw_dia: 10,
  nut_af: 17.3,
  nut_depth: 8.6,
  clearance_hole: 11,
  lining_thick: 3.0,
  rail_size: 20,
  fit_hole: 0.4
};

const WALL = 4;                  // minimum wall around a nut pocket
const JAM_WASHER = 2.0;          // steel washer under the jam nut
const FLANGE_EDGE = 6;           // material outboard of every M6 slot
const across = (af) => (af * 2) / Math.sqrt(3);

function assert(c, m) { if (!c) throw new Error('CRADLE CONFIG: ' + m); }
assert(P.clearance_hole > P.screw_dia, 'clearance hole must exceed screw diameter');
assert(P.clearance_hole < P.nut_af, 'clearance hole would break through the hex pocket flats');
assert(P.nut_af > P.screw_dia + 2, 'hex across-flats too small for the screw');
assert(P.nut_depth >= 0.8 * P.screw_dia, 'nut pocket shallower than the nut it captures');
assert(P.lining_thick * 2 < 12, 'lining pocket deeper than the pad is thick');
assert(P.fit_hole > 0 && P.fit_hole < 1.5, 'fit_hole outside a printable compensation range');

/* ---------------------------------------------------------------------
   Nut capture, shared by both screw modules.

   The hex void and its side insertion slot are subtracted as SEPARATE
   solid tools, so no single THREE.Shape ever carries overlapping holes.
   The slot mouth is narrowed below across-flats: the nut snaps past a lip
   and cannot slide back out. The jam nut lands on a steel washer, never
   directly on PETG, so the joint cannot creep loose.
   Returns the y of the finished top face.
   --------------------------------------------------------------------- */
function nutCarrier(s, y, { af = P.nut_af, depth = P.nut_depth, W } = {}) {
  const AF = af + P.fit_hole, R = across(AF) / 2, H = 5 + depth;
  s.add(box(W, H + WELD, W), [0, y - WELD + (H + WELD) / 2, 0]);
  /* The nut pocket and its entry slot open through the top face, so the tools
     run 4mm past it. Sized to `depth` exactly, their top faces sat flush with
     the carrier's — a cut plane tangent to the surface it is cutting. */
  s.cut(hex(AF, depth + 4), [0, y + 5 + depth / 2 + 2, 0]);
  s.cut(box(W + 6, depth + 4, AF - 1.4), [0, y + 5 + depth / 2 + 2, W / 2 - 1]);   // narrowed mouth
  s.cut(box(W / 2, depth + 4, AF), [0, y + 5 + depth / 2 + 2, W / 4 + R / 2]);    // slot throat
  return y + H;
}

/* =====================================================================
   base_rail_clamp — straddles the rail; every tower and lateral block
   bolts to its slotted deck. Slides along the rail, no drilling.
   PRINT: deck flat on the bed, U-channel opening upward, so the M6 bolt
   tension runs across the layers rather than along one bond plane.
   ===================================================================== */
export function base_rail_clamp() {
  const ID = P.rail_size + P.fit_hole, W = 6, H = P.rail_size + P.fit_hole;
  const s = new Solid('base_rail_clamp');
  s.add(box(W, H + 8, 44), [-(ID + W) / 2, (H + 8) / 2, 0]);
  s.add(box(W, H + 8, 44), [(ID + W) / 2, (H + 8) / 2, 0]);
  s.add(box(ID + 2 * W, H + 8, 6), [0, (H + 8) / 2, -19]);
  s.add(box(ID + 2 * W + 24, 8, 44), [0, H + 8 - WELD + 4, 0]);
  s.add(box(ID + 2 * W, 6, 40), [0, -3 + WELD, 0]);
  s.cut(slotTool(CLR.M6, 22, 12), [-16, H + 12, 0], [RX, 0, 0]);
  s.cut(slotTool(CLR.M6, 22, 12), [16, H + 12, 0], [RX, 0, 0]);
  [-(ID + W) / 2, (ID + W) / 2].forEach((x) =>
    s.cut(cyl(CLR.M6 / 2, H + 20, 24), [x, H / 2, 0]));
  const g = G('base_rail_clamp');
  g.add(s.build());
  [-(ID + W) / 2, (ID + W) / 2].forEach((x, i) =>
    hw(g, 'clamp_bolt_M6_' + (i ? 'r' : 'l'), cyl(3, H + 16, 20), M.steel, [x, H / 2, 0]));
  hw(g, 'steel_rail_20x20', box(P.rail_size, P.rail_size, 60), M.steel, [0, H / 2, 0]);
  return g;
}

/* =====================================================================
   height_tower — 3 off: one directly beneath the fret 1–3 station, two
   under the lower bout. Three points only; a fourth would let the guitar
   rock. The neck screw must not be offset toward the body, or firing the
   solenoids lifts the body end.

   The column is a hollow 4mm shell so the four ribs actually carry the
   screw's bending moment.
   PRINT: base flange down, screw axis vertical — layers normal to the
   compression path, ribs resisting bending in-plane.
   ===================================================================== */
export function height_tower(label = 'neck') {
  const H = P.height_range * 2 + 26;
  const CORE = across(P.nut_af + P.fit_hole) + 2 * WALL + 2;
  const FW = CORE + 2 * (CLR.M6 + 2 * FLANGE_EDGE);
  const FT = 8;                                         // flange thickness, y 0..8
  const bore = (P.clearance_hole + P.fit_hole) / 2;
  const s = new Solid('height_tower_' + label);

  s.add(box(FW, FT, CORE + 22), [0, FT / 2, 0]);
  s.cut(slotTool(CLR.M6, 18, FT + 6), [-(CORE / 2 + CLR.M6 / 2 + FLANGE_EDGE), FT / 2, 0], [RX, 0, RX]);
  s.cut(slotTool(CLR.M6, 18, FT + 6), [CORE / 2 + CLR.M6 / 2 + FLANGE_EDGE, FT / 2, 0], [RX, 0, RX]);

  const colY = FT - WELD;                               // column welded into the flange
  s.add(box(CORE, H, CORE), [0, colY + H / 2, 0]);
  s.cut(box(CORE - 2 * WALL, H - 6, CORE - 2 * WALL), [0, colY + H / 2, 0]);   // hollow, 4mm wall
  const rib = new THREE.Shape();
  rib.moveTo(0, 0); rib.lineTo(11, 0); rib.lineTo(0, H * 0.7); rib.closePath();
  [[0, CORE / 2 - WELD, -RX], [0, -(CORE / 2 - WELD), RX],
   [-(CORE / 2 - WELD), 0, PI], [CORE / 2 - WELD, 0, 0]]
    .forEach(([x, z, ry]) => s.add(extrude(rib, 5), [x, FT - WELD, z], [0, ry, 0]));

  /* The carrier is 1.2mm larger than the column all round. Sized to CORE it
     was flush with it, putting four exactly coplanar faces into the union. */
  const top = nutCarrier(s, colY + H, { W: CORE + 1.2 });
  s.cut(cyl(bore, top + 20, 24), [0, top / 2, 0]);       // screw bore, full height
  s.add(box(2.5, P.height_range * 2, 2.5), [CORE / 2 + 0.4, colY + H / 2, 0]);  // travel marks

  const g = G('height_tower_' + label);
  g.add(s.build());
  hw(g, 'hex_nut_M10', hex(P.nut_af, P.nut_depth - 0.4), M.steel, [0, top - P.nut_depth / 2, 0]);
  hw(g, 'jam_washer_M10', cyl(9, JAM_WASHER, 32), M.steel, [0, top + JAM_WASHER / 2, 0]);
  hw(g, 'jam_nut_M10', hex(P.nut_af, 8.4), M.steel, [0, top + JAM_WASHER + 4.2, 0]);
  hw(g, 'screw_M10_height', cyl(P.screw_dia / 2, P.height_range * 2 + 34, 32), M.steel,
    [0, top + P.height_range + 10, 0]);
  return g;
}

/* =====================================================================
   lateral_block — 2 off, opposing, at the waist. Sets sideways position
   only and carries no weight, so the column is shorter than a tower's.
   PRINT: base flange down, screw axis horizontal across the bed.
   ===================================================================== */
export function lateral_block(hand = 'left') {
  const CORE = across(P.nut_af + P.fit_hole) + 2 * WALL + 2;
  const L = P.lateral_range + 22;
  const FW = CORE + 2 * (CLR.M6 + 2 * FLANGE_EDGE);
  const FT = 8;
  const bore = (P.clearance_hole + P.fit_hole) / 2;
  const s = new Solid('lateral_block_' + hand);

  s.add(box(FW, FT, CORE + 20), [0, FT / 2, 0]);
  s.cut(slotTool(CLR.M6, 16, FT + 6), [-(CORE / 2 + CLR.M6 / 2 + FLANGE_EDGE), FT / 2, 0], [RX, 0, RX]);
  s.cut(slotTool(CLR.M6, 16, FT + 6), [CORE / 2 + CLR.M6 / 2 + FLANGE_EDGE, FT / 2, 0], [RX, 0, RX]);

  const axisY = FT + CORE / 2 + 4;
  s.add(box(CORE, axisY - FT + 2 * WELD, CORE), [0, FT - WELD + (axisY - FT + 2 * WELD) / 2, 0]);
  const up = mat4([0, axisY, 0], [0, 0, hand === 'left' ? -RX : RX]);
  s.add(box(CORE, L, CORE), [0, L / 2, 0], [0, 0, 0], up);
  s.cut(box(CORE - 2 * WALL, L - 6, CORE - 2 * WALL), [0, L / 2, 0], [0, 0, 0], up);
  const gus = new THREE.Shape();
  gus.moveTo(0, 0); gus.lineTo(16, 0); gus.lineTo(0, 18); gus.closePath();
  s.add(extrude(gus, 5), [-2, FT - WELD, CORE / 2 - WELD]);
  s.add(extrude(gus, 5), [-2, FT - WELD, -(CORE / 2 - WELD)]);

  // nut capture on the horizontal axis, built in the rotated frame
  const AF = P.nut_af + P.fit_hole, NH = 5 + P.nut_depth, NW = CORE + 1.2;
  s.add(box(NW, NH + WELD, NW), [0, L - WELD + (NH + WELD) / 2, 0], [0, 0, 0], up);
  s.cut(hex(AF, P.nut_depth + 4), [0, L + 5 + P.nut_depth / 2 + 2, 0], [0, 0, 0], up);
  s.cut(box(NW + 6, P.nut_depth + 4, AF - 1.4), [0, L + 5 + P.nut_depth / 2 + 2, NW / 2 - 1], [0, 0, 0], up);
  s.cut(box(NW / 2, P.nut_depth + 4, AF), [0, L + 5 + P.nut_depth / 2 + 2, NW / 4 + across(AF) / 4], [0, 0, 0], up);
  s.cut(cyl(bore, L + NH + 20, 24), [0, (L + NH) / 2, 0], [0, 0, 0], up);

  const g = G('lateral_block_' + hand);
  g.add(s.build());
  const top = L + NH;
  hw(g, 'hex_nut_M10', hex(P.nut_af, P.nut_depth - 0.4), M.steel, [0, top - P.nut_depth / 2, 0], [0, 0, 0], up);
  hw(g, 'jam_washer_M10', cyl(9, JAM_WASHER, 32), M.steel, [0, top + JAM_WASHER / 2, 0], [0, 0, 0], up);
  hw(g, 'jam_nut_M10', hex(P.nut_af, 8.4), M.steel, [0, top + JAM_WASHER + 4.2, 0], [0, 0, 0], up);
  hw(g, 'screw_M10_lateral', cyl(P.screw_dia / 2, P.lateral_range * 2 + 30, 32), M.steel,
    [0, top + P.lateral_range + 10, 0], [0, 0, 0], up);
  return g;
}

/* =====================================================================
   swivel_pad — 5 off, one per screw. The cup snaps over the M10 head and
   turns freely on it, so the pad stays still while the screw turns; the
   conical seat gives ±10° of tilt to sit flat on a curved back. Contact
   face is Ø30 with a 3mm lining pocket — no point loads on a soundboard.
   PRINT: contact face down on the bed.
   ===================================================================== */
export function swivel_pad() {
  const PAD = 30, L = P.lining_thick;
  assert(PAD >= 25, 'contact pad under 25mm diameter');
  const s = new Solid('swivel_pad');
  s.add(cyl(PAD / 2, 9), [0, 4.5, 0]);                       // 0 .. 9
  s.cut(cyl(PAD / 2 - 3.5, L, 40), [0, L / 2, 0]);           // lining pocket
  s.add(cyl(12.5, 12), [0, 15 - WELD, 0]);                   // cup, 9 .. 21
  s.cut(cyl(11, 11, 40), [0, 15.5, 0]);                      // cup bore
  s.cut(cone(11, 5.6, 3, 40), [0, 10.5, 0]);                 // tilt seat, ±10 deg
  s.cut(cyl(8.8 / 2 + 0.1, 4, 40), [0, 21, 0]);              // snap lip mouth
  const g = G('swivel_pad');
  g.add(s.build());
  hw(g, 'felt_or_cork_lining', cyl(PAD / 2 - 3.5, L, 40), M.felt, [0, L / 2, 0]);
  hw(g, 'bolt_head_M10', hex(P.nut_af, 6.4), M.steel, [0, 16, 0]);
  hw(g, 'screw_M10_shank', cyl(P.screw_dia / 2, 26, 32), M.steel, [0, 32, 0]);
  return g;
}

/* =====================================================================
   nut_datum_block — 1 off, and it never moves. No screw, no adjustment:
   all 18 finger positions reference this face. Pads contact the ENDS of
   the nut; round bolt holes; the witness pin proves correct seating.
   PRINT: datum face down for the flattest reference, bolt holes vertical.
   ===================================================================== */
export function nut_datum_block() {
  const s = new Solid('nut_datum_block_hard_stop');
  s.add(box(74, 26, 22), [0, 13, 0]);
  [-26, 26].forEach((x) => s.add(box(8, 14, 8), [x, 32, 0]));
  s.add(box(60, 10, 8), [0, 30, 0]);                        // ties both pads together
  [-28, 28].forEach((x) => s.cut(cyl(CLR.M4 / 2, 30, 24), [x, 13, 0]));  // round: this is zero
  s.add(cyl(4.5, 10), [0, 24, 0], [RX, 0, 0]);
  s.cut(cyl(1.6, 14, 20), [0, 24, 0], [RX, 0, 0]);
  [-26, 26].forEach((x) => s.cut(box(6, P.lining_thick, 6), [x, 37.5, 0]));
  const g = G('nut_datum_block_hard_stop');
  g.add(s.build());
  [-26, 26].forEach((x, i) =>
    hw(g, 'pad_lining_' + (i + 1), box(6, P.lining_thick, 6), M.felt, [x, 37.5, 0]));
  hw(g, 'witness_pin_3mm', cyl(1.5, 14, 20), M.steel, [0, 24, 0], [RX, 0, 0]);
  return g;
}

export const CRADLE_PARTS = [
  { id: 'F1', group: 'F · Adjustable cradle', name: 'Base rail clamp', qty: '5', mat: 'PETG · 4 perim · 40%', build: base_rail_clamp,
    notes: [`straddles the ${P.rail_size}×${P.rail_size} rail, slides and locks`,
      'slotted deck takes any tower or lateral block', 'print deck flat, channel up'] },
  { id: 'F2', group: 'F · Adjustable cradle', name: 'Height tower (M10)', qty: '3', mat: 'PETG · 4 perim · 40%', build: () => height_tower('neck_fret1_3'),
    notes: [`±${P.height_range}mm travel; hollow 4mm shell with four ribs`,
      `captured M10 nut, ${P.nut_af} AF × ${P.nut_depth}, snap-in slot`,
      'jam nut bears on a steel washer, not on PETG', 'print flange down, screw axis vertical'] },
  { id: 'F3', group: 'F · Adjustable cradle', name: 'Lateral block (M10)', qty: '2', mat: 'PETG · 4 perim · 40%', build: () => lateral_block('left'),
    notes: [`±${P.lateral_range}mm, opposing pair at the waist`, 'sets sideways position, carries no weight',
      'print flange down, screw axis across the bed'] },
  { id: 'F4', group: 'F · Adjustable cradle', name: 'Swivel pad', qty: '5', mat: 'PETG · 4 perim · 40%', build: swivel_pad,
    notes: ['snaps over the M10 head and turns freely on it', '±10° tilt for a curved back',
      `Ø30 contact face, ${P.lining_thick}mm lining pocket`, 'print contact face down'] },
  { id: 'F5', group: 'F · Adjustable cradle', name: 'Nut datum block', qty: '1', mat: 'PETG · 4 perim · 40%', build: nut_datum_block,
    notes: ['NO screw — hard stop, no neck-axis adjustment', 'pads contact the ends of the nut',
      'round holes; witness pin proves seating', 'print datum face down'] }
];
