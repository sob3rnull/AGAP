import * as THREE from 'three';
import { Evaluator, Brush, SUBTRACTION, ADDITION } from 'three-bvh-csg';
import { mergeShapes } from './agap-poly2d.js';

/* =====================================================================
   AGAP printed parts. Authored in MILLIMETRES and exported in millimetres.

   Every printed part is built as ONE manifold solid: pieces are unioned
   with deliberate interpenetration (WELD) and fastener holes are really
   subtracted, so what leaves here is what the slicer sees. Hardware is
   added afterwards as separate named meshes and dropped in print mode.
   ===================================================================== */

/* ------------------------------ PARAMETERS ------------------------------ */
export const P = {
  scale_length: 650,
  n_strings: 6,
  nut_string_span: 43.5,       // 8.7mm pitch at the nut
  saddle_string_span: 55.0,    // 11.0mm pitch at the saddle
  string_height: 1.6,          // action above the fret crown at the station
  sol_od: 20,                  // MEASURE: solenoid body OD
  sol_body_len: 25,
  sol_stroke: 10,
  sol_row_pitch: 24,           // lateral spacing of the solenoid bodies
  servo_l: 23, servo_w: 12.2, servo_h: 29, servo_tab_pitch: 32.5,
  finger_arm: 20,              // pivot -> finger rod axis
  solenoid_arm: 50,            // pivot -> PAD CONTACT POINT
  retract_gap: 2.0,            // tip clearance when retracted
  press_offset: 3.5,           // finger sits this far behind the fret
  tip_width: 5.0,
  rod_dia: 3.0,
  rail_size: 20,
  fit_hole: 0.4,               // sliding clearance
  fit_bore: 0.1,               // reamed/press fit
  wall_struct: 4.0
};

export const lever_ratio = P.solenoid_arm / P.finger_arm;
export const fret_pos = (n) => P.scale_length - P.scale_length / Math.pow(2, n / 12);
export const press_x = (n) => fret_pos(n) - P.press_offset;
export const span_at = (x) =>
  P.nut_string_span + ((P.saddle_string_span - P.nut_string_span) * x) / P.scale_length;
export const pitch_at = (x) => span_at(x) / (P.n_strings - 1);
export const string_y = (i, x) => (i - (P.n_strings - 1) / 2) * pitch_at(x);

/* screw clearance, by thread */
const CLR = { M2: 2.4, M3: 3.4, M4: 4.5, M6: 6.6, M10: 11.0 };
const WELD = 0.6;              // mating faces interpenetrate by this much

function assert(c, m) { if (!c) throw new Error('AGAP PARTS: ' + m); }
assert(P.sol_stroke >= (P.retract_gap + P.string_height) * lever_ratio,
  `solenoid stroke ${P.sol_stroke}mm cannot deliver ` +
  `${((P.retract_gap + P.string_height) * lever_ratio).toFixed(2)}mm at the lever's long arm`);
assert(P.tip_width <= pitch_at(press_x(1)),
  `finger tip ${P.tip_width}mm wider than the ${pitch_at(press_x(1)).toFixed(2)}mm string pitch`);
assert(P.rod_dia + P.fit_bore < P.tip_width, 'finger rod wider than the tip that carries it');
assert(CLR.M3 > 3 && CLR.M6 > 6, 'clearance table is not clearance');
assert(P.sol_od > 0, 'solenoid OD must be measured before printing A7');

/* ------------------------------ MATERIALS ------------------------------ */
export const M = {
  petg: new THREE.MeshStandardMaterial({ name: 'petg_charcoal', color: 0x4a4b50, roughness: 0.62, metalness: 0.05 }),
  pla: new THREE.MeshStandardMaterial({ name: 'pla_stone', color: 0x9a938a, roughness: 0.7, metalness: 0.03 }),
  steel: new THREE.MeshStandardMaterial({ name: 'steel_hardware', color: 0xb9bdc3, roughness: 0.34, metalness: 0.35 }),
  brass: new THREE.MeshStandardMaterial({ name: 'brass_fastener', color: 0xc3a052, roughness: 0.38, metalness: 0.35 }),
  silicone: new THREE.MeshStandardMaterial({ name: 'silicone_pad', color: 0x2f3033, roughness: 0.95, metalness: 0 }),
  felt: new THREE.MeshStandardMaterial({ name: 'felt_lining', color: 0x8b7a66, roughness: 1, metalness: 0 }),
  cap: new THREE.MeshStandardMaterial({ name: 'button_cap', color: 0xa4443a, roughness: 0.45, metalness: 0.02 }),
  nylon: new THREE.MeshStandardMaterial({ name: 'nylon_string', color: 0xe8e3d8, roughness: 0.5, metalness: 0 })
};

/* ------------------------------ PRIMITIVES ------------------------------ */
const PI = Math.PI, RX = PI / 2;
export const G = (n) => { const g = new THREE.Group(); g.name = n; return g; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
/* A tessellated cylinder is a polygon. Left inscribed, a Ø3.4 cutter removes
   only 3.36mm across the flats and the "clearance" hole becomes a press fit.
   Pushing the vertices out to the circumscribed radius makes the flats sit on
   the nominal circle, so the hole measures what the drawing says; on a solid
   post the same correction is 0.01mm, i.e. nothing. 36 segments keeps the
   remaining error under half a printer's resolution without flooding the CSG
   kernel with triangles. */
const SEG = 36;
const circum = (s) => 1 / Math.cos(PI / s);
const cyl = (r, h, s = SEG) => { const k = r * circum(s); return new THREE.CylinderGeometry(k, k, h, s); };
const cone = (r1, r2, h, s = SEG) => new THREE.CylinderGeometry(r1 * circum(s), r2 * circum(s), h, s);
const hex = (af, h) => new THREE.CylinderGeometry(af / Math.sqrt(3), af / Math.sqrt(3), h, 6);
export { box, cyl, cone, hex, CLR, WELD, RX, PI };

function mat4(pos = [0, 0, 0], rot = [0, 0, 0]) {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(...pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    new THREE.Vector3(1, 1, 1));
}
function extrude(shape, depth, center = true) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
  if (center) g.translate(0, 0, -depth / 2);
  return g;
}
function rect(w, h, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  s.moveTo(cx - w / 2, cy - h / 2); s.lineTo(cx + w / 2, cy - h / 2);
  s.lineTo(cx + w / 2, cy + h / 2); s.lineTo(cx - w / 2, cy + h / 2); s.closePath(); return s;
}
function ringShape(ro, ri) {
  const s = new THREE.Shape(); s.absarc(0, 0, ro, 0, PI * 2, false);
  const p = new THREE.Path(); p.absarc(0, 0, ri, 0, PI * 2, true); s.holes.push(p); return s;
}
/* capsule tool for a slotted hole, thickness along +Z */
function slotTool(w, len, depth) {
  const s = new THREE.Shape(), r = w / 2, h = Math.max(len - w, 0.01);
  s.absarc(0, h / 2, r, 0, PI, false); s.lineTo(-r, -h / 2);
  s.absarc(0, -h / 2, r, PI, PI * 2, false); s.closePath();
  return extrude(s, depth, true);
}

/* A zero-area triangle has no plane, and the CSG kernel asks every triangle
   for its normal. ExtrudeGeometry emits a few slivers on tight corners, so
   strip them before they reach the evaluator. */
function dropDegenerate(g) {
  const pos = g.attributes.position, nor = g.attributes.normal;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), keep = [];
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, i + 1); c.fromBufferAttribute(pos, i + 2);
    ab.subVectors(b, a); ac.subVectors(c, a);
    if (ab.cross(ac).length() > 1e-8) keep.push(i);
  }
  if (keep.length * 3 === pos.count) return g;
  const p2 = new Float32Array(keep.length * 9), n2 = new Float32Array(keep.length * 9);
  keep.forEach((i, k) => {
    for (let v = 0; v < 3; v++) {
      p2[k * 9 + v * 3] = pos.getX(i + v); p2[k * 9 + v * 3 + 1] = pos.getY(i + v); p2[k * 9 + v * 3 + 2] = pos.getZ(i + v);
      n2[k * 9 + v * 3] = nor.getX(i + v); n2[k * 9 + v * 3 + 1] = nor.getY(i + v); n2[k * 9 + v * 3 + 2] = nor.getZ(i + v);
    }
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(p2, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(n2, 3));
  return out;
}

/* ---------------- one manifold solid per printed body ---------------- */
const EV = new Evaluator();
EV.useGroups = false;
EV.attributes = ['position', 'normal'];   // no uv interpolation: much faster, and
                                          // uv is meaningless on a printed part

/* every boolean can emit fresh slivers; scrub the result before feeding it
   into the next operation */
function clean(brush) {
  brush.geometry = dropDegenerate(brush.geometry);
  brush.updateMatrixWorld();
  return brush;
}

class Solid {
  constructor(name, mat = M.petg) { this.name = name; this.mat = mat; this.adds = []; this.subs = []; }
  add(geo, pos, rot, parent) { this.adds.push(this._b(geo, pos, rot, parent)); return this; }
  cut(geo, pos, rot, parent) { this.subs.push(this._b(geo, pos, rot, parent)); return this; }
  _b(geo, pos, rot, parent) {
    let g = geo.clone();
    if (g.index) g = g.toNonIndexed();
    const m = mat4(pos, rot);
    g.applyMatrix4(parent ? parent.clone().multiply(m) : m);
    if (!g.attributes.normal) g.computeVertexNormals();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g = dropDegenerate(g);
    const br = new Brush(g); br.updateMatrixWorld(); return br;
  }
  build() {
    try {
      let acc = this.adds[0];
      for (let i = 1; i < this.adds.length; i++) acc = clean(EV.evaluate(acc, this.adds[i], ADDITION));
      /* Cut tools that intersect EACH OTHER must be unioned before they meet
         the body. Subtracting them one at a time makes the second tool cut a
         face the first one already opened, and the kernel leaves overlapping
         surface behind — a real defect, not a T-junction. One tool solid, one
         subtraction. */
      if (this.subs.length) {
        let tool = this.subs[0];
        for (let i = 1; i < this.subs.length; i++) tool = clean(EV.evaluate(tool, this.subs[i], ADDITION));
        acc = clean(EV.evaluate(acc, tool, SUBTRACTION));
      }
      const mesh = new THREE.Mesh(acc.geometry, this.mat);
      mesh.name = this.name; mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    } catch (e) {
      console.warn('CSG fallback for ' + this.name, e);
      if (typeof window !== 'undefined') (window.__csgErrors ||= []).push(this.name + ': ' + e.message);
      const g = G(this.name + '_unfused');
      this.adds.forEach((b, i) => {
        const m = new THREE.Mesh(b.geometry, this.mat);
        m.name = this.name + '_piece' + i; m.castShadow = m.receiveShadow = true; g.add(m);
      });
      return g;
    }
  }
}
function hw(parent, name, geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], parentM) {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  if (parentM) m.applyMatrix4(parentM.clone().multiply(mat4(pos, rot)));
  else { m.position.set(...pos); m.rotation.set(...rot); }
  m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}

export { mat4, extrude, rect, ringShape, slotTool, Solid, hw };

/* ===================== A · FRETTING ===================== */

/* A1 — bell crank lever. One per string per station.
   Ratio is taken from the PAD CONTACT POINT, so solenoid_arm/finger_arm is
   exactly the stated ratio. Fan is computed from the string's own position
   against its solenoid in the row, never a fixed offset.
   PRINT: flat on the bed, web plane parallel to the bed. Layers then run
   across the bending axis instead of along a single bond plane. */
export function A1(i = 0, fret = 1) {
  const x = press_x(fret);
  const fan = (i - (P.n_strings - 1) / 2) * P.sol_row_pitch - string_y(i, x);
  const FA = P.finger_arm, TH = 5, BOSS = 6, BORE = (P.rod_dia + P.fit_bore) / 2;
  const s = new Solid(`A1_lever_fret${fret}_string${i + 1}`);

  // finger-arm web, waisted, spring anchor
  const web = new THREE.Shape();
  web.moveTo(1.5, 4.3);
  web.quadraticCurveTo(-10, 3.6, -FA, 4.4);
  web.lineTo(-FA, -4.4);
  web.quadraticCurveTo(-10, -3.6, 1.5, -4.3);
  web.closePath();
  // solenoid arm, and the rib that widens its root against bending
  const arm = new THREE.Shape();
  arm.moveTo(4.5, -1); arm.lineTo(4, 54); arm.lineTo(-4, 54); arm.lineTo(-4.5, -1); arm.closePath();
  const boss = new THREE.Shape(); boss.absarc(0, 0, BOSS, 0, PI * 2, false);
  /* One profile, one extrusion. Adding the boss, web, arm and rib as four
     separate TH-thick slabs puts two exactly coplanar faces in every overlap,
     which is the boolean case the kernel cannot close — it was leaving up to
     112mm² of surface behind here. Merged in 2D there is no union to resolve,
     and the pivot boss at Ø12 no longer grazes the arm flank tangentially. */
  s.add(extrude(mergeShapes([web, arm, boss, rect(11, 44, -3, 24)],
    { curve: 72, name: `A1 fret${fret} string${i + 1}` }), TH));

  // socket boss: open underneath so the rod can enter from below
  s.add(cyl(4.5, 16.4), [-FA, 3.8, 0]);
  s.cut(cyl(BORE, 20, 28), [-FA, 1.4, 0]);            // through the web, 2mm end stop above
  s.cut(cyl(CLR.M3 / 2, 14, 24), [-FA, 9.5, 0], [0, 0, RX]);
  s.cut(cyl(BORE, 30, 28), [0, 0, 0], [RX, 0, 0]);     // pivot bore
  s.cut(cyl(1.0, 12, 20), [-12, 0, 0], [RX, 0, 0]);    // spring anchor

  /* The pad reaches the solenoid on a Z offset instead of the arm tilting out
     of plane, which is what keeps this part closed and flat-printable.
     OPEN ISSUE: at the outer strings the fan is ~70mm, so this slab is a long
     cantilever and the solenoid's push arrives as a moment on the 5mm web
     rather than running along the arm. Mechanically the tilted arm is better;
     restoring it hangs the boolean and is unresolved. */
  const zLo = Math.min(-4, fan - 4), zHi = Math.max(4, fan + 4);
  s.add(box(9, 8, zHi - zLo), [0, P.solenoid_arm, (zLo + zHi) / 2]);
  const crown = new THREE.Shape();                     // pad face crowned R20
  const half = Math.asin(4 / 20);
  crown.moveTo(-3, -4);
  for (let k = 0; k <= 20; k++) {
    const t = -half + (2 * half * k) / 20;
    crown.lineTo(20 * Math.cos(t) - 20 + 4, 20 * Math.sin(t));
  }
  crown.lineTo(-3, 4); crown.closePath();
  s.add(extrude(crown, 7.4), [0, P.solenoid_arm + 4, fan], [0, 0, RX]);

  const g = G(`A1_lever_fret${fret}_string${i + 1}`);
  g.add(s.build());
  hw(g, 'pivot_dowel_3mm', cyl(1.5, 24, 24), M.steel, [0, 0, 0], [RX, 0, 0]);
  hw(g, 'finger_rod_3mm', cyl(1.5, 34, 24), M.steel, [-FA, -12, 0]);
  hw(g, 'grub_screw_M3', cyl(1.5, 10, 18), M.brass, [-FA, 9.5, 0], [0, 0, RX]);
  return g;
}
/** the printable set for one station: six levers, fan per string */
export function A1_set(fret) {
  const g = G(`A1_lever_set_fret${fret}`);
  /* Each arm is tilted by its own fan angle, so the levers sweep tens of mm
     across Z and cannot sit on a fixed Z pitch — at 13mm all fifteen pairs
     interpenetrated and the plate exported as one self-intersecting solid.
     Tiled along X by measured extent instead. */
  let cursor = -60;
  for (let i = 0; i < P.n_strings; i++) {
    const l = A1(i, fret);
    l.updateMatrixWorld(true);
    const bb = new THREE.Box3();
    l.traverse((o) => { if (o.isMesh && /petg/i.test(o.material.name || '')) bb.expandByObject(o); });
    l.position.x = cursor - bb.min.x;
    cursor += bb.max.x - bb.min.x + 5;
    g.add(l);
  }
  return g;
}

/* A2 — pivot shaft end block.
   PRINT: plate flat on the bed, boss axis vertical. */
export function A2() {
  const s = new Solid('A2_pivot_shaft_end_block');
  const plate = rect(24, 26, 0, 13);
  s.add(extrude(plate, 5));
  s.cut(slotTool(CLR.M3, 10, 9), [-7, 9, 0]);
  s.cut(slotTool(CLR.M3, 10, 9), [7, 9, 0]);
  s.add(cyl(5.5, 10), [0, 20, 2.5 + WELD], [RX, 0, 0]);
  s.add(box(7, 14, 10), [-8.5, 19, 7.5 - WELD]);
  s.add(box(7, 14, 10), [8.5, 19, 7.5 - WELD]);
  s.cut(cyl((P.rod_dia + P.fit_bore) / 2, 24, 28), [0, 20, 5], [RX, 0, 0]);
  s.cut(cyl(CLR.M3 / 2, 14, 20), [0, 20, 7.5]);
  const g = G('A2_pivot_shaft_end_block');
  g.add(s.build());
  hw(g, 'grub_screw_M3', cyl(1.5, 9, 18), M.brass, [0, 24, 7.5]);
  hw(g, 'pivot_shaft_3mm', cyl(1.5, 40, 24), M.steel, [0, 20, 7.5], [RX, 0, 0]);
  return g;
}

/* A3 — lever spacers on a snap-off sprue.
   PRINT: sprue flat on the bed, bores vertical. */
export function A3() {
  const s = new Solid('A3_lever_spacer_set');
  s.add(box(52, 2, 4), [0, -3.4, 0]);
  [2, 3, 4, 5].forEach((len, i) => {
    const x = -18 + i * 12;
    s.add(cyl(3, len), [x, 0, 0], [0, 0, RX]);
    s.cut(cyl((P.rod_dia + P.fit_hole) / 2, len + 4, 24), [x, 0, 0], [0, 0, RX]);
  });
  const g = G('A3_lever_spacer_set'); g.add(s.build()); return g;
}

/* A5 — finger guide comb, one per station. Bores follow the fanned string
   positions at that fret; Ø4 counterbores at each end leave a 6mm guided
   section in the middle.
   PRINT: flange down, bores vertical. */
export function A5(fret = 1) {
  const x = press_x(fret);
  const s = new Solid(`A5_finger_guide_comb_fret${fret}`);
  const L = span_at(x) + 18;
  /* bar and spine are one prismatic profile along the comb's length — as two
     boxes they shared the y=0 bed face and both end faces. The L is authored
     directly: two rects sharing a collinear bottom edge is the degenerate case
     the 2D union will not take. */
  const SPW = 5, SPX = -9.5 + WELD, sx0 = SPX - SPW / 2, sx1 = SPX + SPW / 2;
  const prof = new THREE.Shape();
  prof.moveTo(sx0, 0); prof.lineTo(7, 0); prof.lineTo(7, 12);
  prof.lineTo(sx1, 12); prof.lineTo(sx1, 18); prof.lineTo(sx0, 18);
  prof.closePath();
  s.add(extrude(prof, L));
  for (let i = 0; i < P.n_strings; i++) {
    const z = string_y(i, x);
    s.cut(cyl((P.rod_dia + P.fit_hole) / 2, 20, 28), [0, 6, z]);
    s.cut(cyl(2, 4, 28), [0, 10.8, z]);                // upper counterbore
    s.cut(cyl(2, 4, 28), [0, 1.2, z]);                 // lower counterbore
  }
  s.cut(slotTool(CLR.M3, 12, 10), [-9.5, 14, L / 2 - 12], [0, RX, 0]);
  s.cut(slotTool(CLR.M3, 12, 10), [-9.5, 14, -(L / 2 - 12)], [0, RX, 0]);
  const g = G(`A5_finger_guide_comb_fret${fret}`);
  g.add(s.build());
  for (let i = 0; i < P.n_strings; i++)
    hw(g, `finger_rod_${i + 1}`, cyl(1.5, 30, 18), M.steel, [0, 8, string_y(i, x)]);
  return g;
}

/* A6 — finger tip. Tapers from the Ø8 socket down to the tip_width contact
   so it cannot foul the neighbouring strings, and the crown is the lowest
   geometry on the part.
   PRINT: socket upward, contact face on the bed. */
export function A6() {
  const s = new Solid('A6_finger_tip');
  const W = P.tip_width;
  s.add(cyl(4, 6), [0, 13, 0]);                        // socket barrel 10..16
  s.add(cone(4, W / 2, 6.5), [0, 6.8, 0]);             // taper 3.55..10
  s.add(box(W, 3.6, W), [0, 2.2, 0]);                  // contact block 0.4..4
  const crown = new THREE.Shape();                     // R10 crown, lowest face
  const half = Math.asin(W / 2 / 10);
  crown.moveTo(-2, -W / 2);
  for (let k = 0; k <= 18; k++) {
    const t = -half + (2 * half * k) / 18;
    crown.lineTo(10 * Math.cos(t) - 10 + 2, 10 * Math.sin(t));
  }
  crown.lineTo(-2, W / 2); crown.closePath();
  s.add(extrude(crown, W), [0, 2.4, 0], [0, 0, -RX]);
  s.cut(cyl((P.rod_dia + P.fit_bore) / 2, 9, 28), [0, 13.5, 0]);
  s.cut(cyl(CLR.M3 / 2, 12, 20), [0, 13, 0], [0, 0, RX]);
  s.cut(box(W - 0.4, 1.5, W - 0.4), [0, 0.35, 0]);     // silicone pocket
  const g = G('A6_finger_tip');
  g.add(s.build());
  hw(g, 'silicone_pad_1p5mm', box(W - 0.4, 1.5, W - 0.4), M.silicone, [0, 0.35, 0]);
  hw(g, 'grub_screw_M3', cyl(1.5, 9, 18), M.brass, [0, 13, 0], [0, 0, RX]);
  hw(g, 'finger_rod_3mm', cyl(1.5, 26, 24), M.steel, [0, 22, 0]);
  return g;
}

/* A7 — solenoid split clamp. Bore comes from the measured OD; 2mm relief at
   the bore; lugs sit clear of the relief so the clamp can actually close;
   flange is horizontal to match the print orientation.
   PRINT: flange down on the bed, bore axis vertical. */
export function A7(od = P.sol_od) {
  const R = od / 2, OR = R + P.wall_struct, GAP = 2;
  const half = Math.asin(GAP / 2 / R);
  const s = new Solid('A7_solenoid_split_clamp');
  const c = new THREE.Shape();
  c.absarc(0, 0, OR, half, PI * 2 - half, false);
  c.absarc(0, 0, R, PI * 2 - half, half, true);
  c.closePath();
  /* Every element of this clamp is bottom-aligned on the bed plane, so as
     drawn they all shared the y=0 face and the barrel and lugs shared y=14 as
     well. Instead each piece is run deliberately past the bed plane by a
     DIFFERENT amount — no two faces coincide anywhere — and one trim cut at
     y=0 gives the whole part a single exact flat bottom. A cut plane through
     solid material is a well-conditioned boolean; a coplanar union is not. */
  s.add(extrude(c, 16, false), [0, -2, 0], [-RX, 0, 0]);
  // pinch lugs clear of the relief gap
  s.add(box(12, 14.6, 6), [OR + 4, 6.1, GAP / 2 + 3.6]);
  s.add(box(12, 14.6, 6), [OR + 4, 6.1, -(GAP / 2 + 3.6)]);
  s.add(box(6, 15.4, GAP + 7.2), [OR - 1, 6.1, 0]);    // lug root, tied to the barrel
  /* The relief is the clamp's split: 2mm wide in Z, running radially out
     through the barrel wall. Sized 2mm in X instead, its face landed exactly
     tangent to the Ø${OR * 2} outer cylinder — a grazing intersection, and 17mm²
     of surface the kernel could not resolve. */
  s.cut(box(P.wall_struct + 8, 24, GAP), [(R + OR) / 2, 7, 0]);
  s.cut(cyl(CLR.M3 / 2, 24, 20), [OR + 6, 7, 0], [RX, 0, 0]);
  // horizontal mounting flange
  s.add(box(26, 5.8, 22), [-(OR + 7), 2.1, 0]);
  s.add(box(10, 12.4, 22), [-(OR + 1), 5.8, 0]);
  s.cut(slotTool(CLR.M3, 10, 8), [-(OR + 12), 2.5, 0], [RX, 0, 0]);
  s.cut(box(4 * OR + 80, 4, 80), [0, -2, 0]);          // trim the bed face flat
  const g = G('A7_solenoid_split_clamp');
  g.add(s.build());
  hw(g, 'pinch_screw_M3', cyl(1.5, 22, 18), M.brass, [OR + 6, 7, 0], [RX, 0, 0]);
  hw(g, 'solenoid_body', cyl(R, P.sol_body_len, 32), M.steel, [0, 7, 0]);
  return g;
}

/* A8 — rail saddle. Channel is the tube's HEIGHT, so the bolts grip.
   PRINT: backing plate down, channel opening upward. */
export function A8() {
  const ID = P.rail_size + P.fit_hole, W = P.wall_struct + 2, H = P.rail_size + P.fit_hole;
  const s = new Solid('A8_rail_saddle');
  s.add(box(W, H + 6, 44), [-(ID + W) / 2, (H + 6) / 2, 0]);
  s.add(box(W, H + 6, 44), [(ID + W) / 2, (H + 6) / 2, 0]);
  s.add(box(ID + 2 * W, 6, 44), [0, H + 3, 0]);
  s.add(box(ID + 2 * W, 5, 40), [0, -2.5 + WELD, 0]);  // backing plate
  s.cut(slotTool(CLR.M3, 12, 10), [-8, H + 3, 0], [RX, 0, 0]);
  s.cut(slotTool(CLR.M3, 12, 10), [8, H + 3, 0], [RX, 0, 0]);
  [-12.5, 12.5].forEach((z) => {                        // M4 clamp bolts, walls and plate
    s.cut(cyl(CLR.M4 / 2, ID + 2 * W + 8, 24), [0, H / 2, z], [0, 0, RX]);
  });
  const g = G('A8_rail_saddle');
  g.add(s.build());
  [-12.5, 12.5].forEach((z, i) =>
    hw(g, 'clamp_bolt_M4_' + (i ? 'b' : 'a'), cyl(2, ID + 2 * W + 6, 20), M.steel,
      [0, H / 2, z], [0, 0, RX]));
  hw(g, 'steel_rail_20x20', box(P.rail_size, P.rail_size, 60), M.steel, [0, H / 2 + 0.2, 0]);
  return g;
}

/* ===================== B · STRUMMING ===================== */

/* B1 — servo cradle. Pocket is the servo plus 0.3 per side; the open cable
   end is bridged by a low wall so both tab seats are supported.
   PRINT: base plate down. */
export function B1() {
  const PW = P.servo_l + 0.6, PD = P.servo_w + 0.6, PH = P.servo_h - 7;
  const s = new Solid('B1_servo_cradle');
  s.add(box(PW + 16, 5, PD + 16));
  s.add(box(PW + 6, PH, 3), [0, PH / 2 + 5 - WELD, PD / 2 + 1.5]);
  s.add(box(PW + 6, PH, 3), [0, PH / 2 + 5 - WELD, -(PD / 2 + 1.5)]);
  s.add(box(3, PH, PD + 6), [-(PW / 2 + 1.5), PH / 2 + 5 - WELD, 0]);
  s.add(box(3, 8, PD + 6), [PW / 2 + 1.5, 9 - WELD, 0]);   // low bridge, cable side
  const tabY = PH + 5;
  s.add(box(9, 4, PD + 6), [-P.servo_tab_pitch / 2, tabY, 0]);
  s.add(box(9, 4, PD + 6), [P.servo_tab_pitch / 2, tabY, 0]);
  s.add(box(P.servo_tab_pitch, 4, 4), [0, tabY, PD / 2 + 1]);   // ties seat b to the frame
  s.add(box(P.servo_tab_pitch, 4, 4), [0, tabY, -(PD / 2 + 1)]);
  [-1, 1].forEach((k) => s.cut(cyl(CLR.M2 / 2, 12, 18), [(k * P.servo_tab_pitch) / 2, tabY, 0]));
  s.cut(slotTool(CLR.M3, 15, 8), [-(PW / 2 + 5), 0, 0], [RX, 0, RX]);
  s.cut(slotTool(CLR.M3, 15, 8), [PW / 2 + 5, 0, 0], [RX, 0, RX]);
  const g = G('B1_servo_cradle');
  g.add(s.build());
  hw(g, 'servo_body', box(P.servo_l, P.servo_h, P.servo_w), M.steel, [0, PH / 2 + 6, 0]);
  [-1, 1].forEach((k, i) => hw(g, 'screw_M2_' + (i ? 'b' : 'a'), cyl(1, 12, 14), M.brass,
    [(k * P.servo_tab_pitch) / 2, tabY + 2, 0]));
  return g;
}

/* B2 — pick holder. The lateral offset for the rear row runs on Z (across
   the neck), which is the axis that changes which string is played.
   PRINT: socket plates flat, jaw slot horizontal. */
export function B2(offsetZ = 0) {
  const s = new Solid(offsetZ ? 'B2b_pick_holder_offset' : 'B2_pick_holder');
  const armL = 16 + Math.abs(offsetZ);
  const jx = 11 + armL;
  /* Socket channel and arm are ONE profile extruded along Z. As five separate
     12- and 14-deep boxes every joint put two exactly coplanar faces into the
     union. The horn pocket is a closed hole in the profile, which is what it
     already was — the horn enters along Z, not from the end. */
  const body = new THREE.Shape();
  body.moveTo(-11, 0); body.lineTo(11, 0); body.lineTo(11, 2);
  body.lineTo(jx, 2); body.lineTo(jx, 12); body.lineTo(-11, 12);
  body.closePath();
  const pocket = new THREE.Path();
  pocket.moveTo(-7, 4); pocket.lineTo(-7, 8); pocket.lineTo(11, 8); pocket.lineTo(11, 4);
  pocket.closePath();
  body.holes.push(pocket);
  s.add(extrude(body, 12));
  [-6, 6].forEach((x) => s.cut(cyl(CLR.M2 / 2, 20, 16), [x, 6, 0]));

  /* The rear row's offset is taken by widening the jaw across Z, not by
     tilting the arm out of its own plane. The jaw is deeper than the body, so
     the two cross instead of meeting face to face. */
  const jr = mat4([jx, 7, offsetZ], [0, 0, -0.44]);
  const jaw = new THREE.Shape();
  jaw.moveTo(-2, -5.5); jaw.lineTo(17, -5.5); jaw.lineTo(17, -0.5);
  jaw.lineTo(4, -0.5); jaw.lineTo(4, 0.5); jaw.lineTo(17, 0.5);
  jaw.lineTo(17, 5.5); jaw.lineTo(-2, 5.5); jaw.closePath();
  const zLo = Math.min(-7, offsetZ - 7), zHi = Math.max(7, offsetZ + 7);
  s.add(extrude(jaw, zHi - zLo), [0, 0, (zLo + zHi) / 2 - offsetZ], [0, 0, 0], jr);
  s.cut(box(20, 1.2, 12), [10, 0, 0], [0, 0, 0], jr);  // plectrum slot
  s.cut(cyl(CLR.M3 / 2, 16, 20), [12, 0, 0], [RX, 0, 0], jr);
  const g = G(offsetZ ? 'B2b_pick_holder_offset' : 'B2_pick_holder');
  g.add(s.build());
  hw(g, 'servo_horn', box(22, 3, 10), M.steel, [0, 6, 0]);
  hw(g, 'plectrum', box(22, 1.2, 12), M.silicone, [14, 0, 0], [0, 0, 0], jr);
  hw(g, 'grub_screw_M3', cyl(1.5, 16, 18), M.brass, [12, 0, 0], [RX, 0, 0], jr);
  [-6, 6].forEach((x, i) => hw(g, 'screw_M2_' + (i ? 'b' : 'a'), cyl(1, 16, 14), M.brass, [x, 6, 0]));
  return g;
}

/* B3 — hard stop block. The silicone face is the contacting surface; the
   adjuster screw sits behind it.
   PRINT: base plate down, posts vertical. */
export function B3() {
  const s = new Solid('B3_hard_stop_block');
  s.add(box(34, 5, 20));
  [-1, 1].forEach((k) => {
    s.add(box(6, 24, 16), [k * 12, 14, 0]);
    s.cut(cyl(CLR.M3 / 2, 12, 20), [k * 12, 22, 0], [0, 0, RX]);
    s.add(box(3, 16, 16), [k * 8.4, 16, 0]);           // silicone backing shelf
  });
  s.cut(slotTool(CLR.M3, 12, 8), [-11, 0, 0], [RX, 0, RX]);
  s.cut(slotTool(CLR.M3, 12, 8), [11, 0, 0], [RX, 0, RX]);
  const g = G('B3_hard_stop_block');
  g.add(s.build());
  [-1, 1].forEach((k, i) => {
    hw(g, 'silicone_face_' + (i ? 'cw' : 'ccw'), box(2, 14, 14), M.silicone, [k * 5.9, 16, 0]);
    hw(g, 'stop_screw_M3_' + (i ? 'cw' : 'ccw'), cyl(1.5, 14, 18), M.brass, [k * 15, 22, 0], [0, 0, RX]);
  });
  return g;
}

/* ===================== D · ELECTRONICS ===================== */

/* Real Arduino Mega 2560 hole pattern (asymmetric) and PCA9685 corners. */
const MEGA_HOLES = [[13.97, 2.54], [15.24, 50.8], [96.52, 2.54], [90.17, 50.8], [66.04, 35.56]];
const PCA_HOLES = [[2.5, 2.5], [60.0, 2.5], [2.5, 22.9], [60.0, 22.9]];

/* D1 — controller tray.
   PRINT: plate flat on the bed, standoffs up. */
export function D1() {
  const s = new Solid('D1_controller_tray', M.pla);
  const T = 5, SH = 7;
  /* Plate and studs both run 1–2mm past the bed plane by different amounts and
     one trim cut squares them off. Bottom-aligning them at y=0 instead made
     nine stud bases exactly coplanar with the plate's underside. */
  s.add(box(180, T + 1, 100), [0, T / 2 - 0.5, 0]);
  s.cut(box(34, T + 4, 14), [-62, T / 2, 50]);         // cable exit notch on the edge
  [[-14, 4.4, 12], [14, 4.4, 12]].forEach(([x, w, l]) =>
    s.cut(slotTool(w, 20, T + 4), [x * 6, T / 2, 0], [RX, 0, 0]));
  const stud = (x, z, tag) => {
    s.add(cyl(3.5, SH + T + 2), [x, (SH + T) / 2 - 1, z]);
    s.cut(cyl(1.35, SH + T + 6, 18), [x, (SH + T) / 2, z]);
  };
  MEGA_HOLES.forEach(([hx, hz], i) => stud(hx - 55 - 30, hz - 26.65 - 18, 'mega' + i));
  PCA_HOLES.forEach(([hx, hz], i) => stud(hx - 31.25 + 52, hz - 12.7 + 30, 'pca' + i));
  s.cut(box(200, 6, 120), [0, -3, 0]);                 // trim the bed face flat
  const g = G('D1_controller_tray');
  g.add(s.build());
  hw(g, 'mega_2560', box(101.5, 14, 53.3), M.steel, [-30 - 4.5, T + SH + 7, -18 + 1.3]);
  hw(g, 'pca9685', box(62.5, 12, 25.4), M.steel, [52 - 0, T + SH + 6, 30 + 0]);
  return g;
}

/* D2 — driver board mount.
   PRINT: plate flat, standoffs up. */
export function D2() {
  const s = new Solid('D2_driver_board_mount', M.pla);
  const T = 5, SH = 8;
  s.add(box(90, T + 1, 64), [0, T / 2 - 0.5, 0]);
  [[-34, -22], [-34, 22], [34, -22], [34, 22]].forEach(([x, z]) => {
    s.add(cyl(3.5, SH + T + 2), [x, (SH + T) / 2 - 1, z]);
    s.cut(cyl(1.35, SH + T + 6, 18), [x, (SH + T) / 2, z]);
  });
  s.add(box(84, 4, 4), [0, T - WELD, -14]);
  s.add(box(84, 4, 4), [0, T - WELD, 14]);
  s.cut(slotTool(CLR.M4, 16, T + 4), [-40, T / 2, 0], [RX, 0, 0]);
  s.cut(slotTool(CLR.M4, 16, T + 4), [40, T / 2, 0], [RX, 0, 0]);
  s.cut(box(110, 6, 84), [0, -3, 0]);                  // trim the bed face flat
  const g = G('D2_driver_board_mount');
  g.add(s.build());
  hw(g, 'driver_board', box(80, 12, 56), M.steel, [0, T + SH + 6, 0]);
  return g;
}

/* D3 — cable comb, slots at 3mm pitch.
   PRINT: flat on the bed, teeth up. */
export function D3() {
  const PITCH = 3, SLOT = 1.4, N = 18, BASE = 7, TOOTH = 9;
  const s = new THREE.Shape();
  const halfW = (N * PITCH) / 2 + 5;
  s.moveTo(-halfW, 0);
  s.lineTo(halfW, 0);
  s.lineTo(halfW, BASE + TOOTH);
  for (let i = N - 1; i >= 0; i--) {           // teeth and open slots, one profile
    const x = -((N * PITCH) / 2) + i * PITCH + PITCH / 2;
    s.lineTo(x + SLOT / 2, BASE + TOOTH);
    s.lineTo(x + SLOT / 2, BASE);
    s.lineTo(x - SLOT / 2, BASE);
    s.lineTo(x - SLOT / 2, BASE + TOOTH);
  }
  s.lineTo(-halfW, BASE + TOOTH);
  s.closePath();
  s.holes.push((() => {
    const p = new THREE.Path(); p.absarc(-halfW + 2.8, 3.5, CLR.M3 / 2, 0, PI * 2, true); return p;
  })());
  s.holes.push((() => {
    const p = new THREE.Path(); p.absarc(halfW - 2.8, 3.5, CLR.M3 / 2, 0, PI * 2, true); return p;
  })());
  const g = G('D3_cable_comb');
  const m = new THREE.Mesh(extrude(s, 6), M.pla);
  m.name = 'D3_cable_comb'; m.castShadow = m.receiveShadow = true;
  g.add(m);
  return g;
}

/* D4 — assistive button enclosure. Label pockets are real recesses.
   PRINT: open bottom on the bed, sloped top up (no supports needed). */
export function D4() {
  const W = 190, DP = 150, HF = 34, HB = 74, T = 4;
  const tilt = Math.atan2(HB - HF, DP);
  const s = new Solid('D4_assistive_button_enclosure', M.pla);
  const prof = new THREE.Shape();
  prof.moveTo(-DP / 2, 0); prof.lineTo(DP / 2, 0); prof.lineTo(DP / 2, HB);
  prof.lineTo(-DP / 2, HF); prof.closePath();
  s.add(extrude(prof, T), [0, 0, -(W / 2 - T / 2)]);
  s.add(extrude(prof, T), [0, 0, W / 2 - T / 2]);
  s.add(box(T, HF, W), [-DP / 2 + T / 2, HF / 2, 0]);
  s.add(box(T, HB, W), [DP / 2 - T / 2, HB / 2, 0]);
  s.add(box(DP, T, W), [0, T / 2, 0]);
  const topM = mat4([0, (HF + HB) / 2, 0], [0, 0, tilt]);
  const topL = DP / Math.cos(tilt) - 1;
  s.add(box(topL, 6, W - 1), [0, -3, 0], [0, 0, 0], topM);
  const centres = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) centres.push([-32 + r * 46, -50 + c * 50]);
  centres.forEach(([bx, bz]) => {
    s.cut(cyl(14, 20, 40), [bx, -3, bz], [0, 0, 0], topM);
    s.cut(box(26, 1.2, 12), [bx, -0.4, bz + 26], [0, 0, 0], topM);
  });
  const g = G('D4_assistive_button_enclosure');
  g.add(s.build());
  centres.forEach(([bx, bz], i) =>
    hw(g, `arcade_button_${i + 1}`, cyl(15, 7, 40), M.cap, [bx, 3, bz], [0, 0, 0], topM));
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b], i) =>
    hw(g, 'foot_' + (i + 1), cyl(8, 4, 20), M.silicone, [a * (DP / 2 - 12), 0, b * (W / 2 - 14)]));
  return g;
}

/* D5 — power inlet plate.
   PRINT: plate flat on the bed. */
export function D5() {
  const s = new Solid('D5_power_inlet_plate', M.pla);
  s.add(extrude(rect(70, 56, 0, 28), 4));
  s.add(cyl(9, 6), [-18, 20, 2 + WELD], [RX, 0, 0]);
  s.add(cyl(10, 6), [14, 20, 2 + WELD], [RX, 0, 0]);
  s.cut(cyl(5.6, 20, 32), [-18, 20, 3], [RX, 0, 0]);
  s.cut(cyl(6.6, 20, 32), [14, 20, 3], [RX, 0, 0]);
  s.add(box(22, 10, 8), [-2, 47, 4 - WELD]);
  s.cut(cyl(CLR.M3 / 2, 16, 20), [-2, 47, 4], [RX, 0, 0]);
  s.cut(slotTool(CLR.M3, 10, 8), [0, 46, 0]);
  [-30, 30].forEach((x) => s.cut(cyl(CLR.M3 / 2, 8, 20), [x, 6, 0], [RX, 0, 0]));
  const g = G('D5_power_inlet_plate');
  g.add(s.build());
  hw(g, 'barrel_jack', cyl(5.5, 22, 24), M.steel, [-18, 20, 12], [RX, 0, 0]);
  hw(g, 'fuse_holder', cyl(6.5, 26, 24), M.steel, [14, 20, 14], [RX, 0, 0]);
  hw(g, 'screw_M3_relief', cyl(1.5, 14, 18), M.brass, [-2, 47, 4], [RX, 0, 0]);
  return g;
}

/* ===================== E · JIGS ===================== */

/* E1 — single-string test rig. The string clears the mock fret crown by the
   action parameter; the uprights carry real slots for the lever and clamp.
   PRINT: base plate down, uprights vertical. */
export function E1(fret = 1) {
  const FRET_TOP = 44 + 1.2;
  const STRING_C = FRET_TOP + P.string_height + 0.55;
  const s = new Solid('E1_single_string_test_rig');
  s.add(box(240, 8, 90), [0, 4, 0]);
  s.add(box(14, 44, 20), [-100, 26, 0]);
  s.add(box(14, 52, 20), [100, 30, 0]);
  s.cut(cyl(1.2, 24, 18), [-100, STRING_C, 0], [RX, 0, 0]);
  s.cut(cyl(1.2, 24, 18), [100, STRING_C, 0], [RX, 0, 0]);
  s.add(box(10, 36, 26), [-40, 26, 0]);                // mock fret riser
  s.add(cyl(1.2, 26, 20), [-40, 44, 0], [RX, 0, 0]);
  s.add(box(10, 70, 30), [10, 43, 0]);                 // lever upright
  s.add(box(10, 110, 30), [56, 63, 0]);                // solenoid upright
  [[10, 60], [10, 40], [56, 100], [56, 70]].forEach(([ux, uy]) =>
    s.cut(slotTool(CLR.M3, 14, 14), [ux, uy, 0], [0, RX, 0]));
  s.add(box(60, 6, 60), [24, 11, 0]);                  // scale platform
  s.cut(slotTool(CLR.M4, 30, 12), [-20, 4, -28], [RX, 0, 0]);
  s.cut(slotTool(CLR.M4, 30, 12), [-20, 4, 28], [RX, 0, 0]);
  const g = G('E1_single_string_test_rig');
  g.add(s.build());
  hw(g, 'nylon_string', cyl(0.55, 200, 14), M.nylon, [0, STRING_C, 0], [0, 0, RX]);
  hw(g, 'kitchen_scale', box(56, 20, 56), M.steel, [24, 24, 0]);
  return g;
}

/* E2 — fret position drill jig, with real Ø8 press-fit bushing seats.
   PRINT: strip flat on the bed, bores vertical. */
export function E2() {
  const s = new Solid('E2_fret_position_drill_jig');
  const marks = [1, 2, 3].map((n) => fret_pos(n));
  s.add(extrude(rect(150, 22, 65, 0), 8));
  s.add(box(8, 22, 22), [-4, 0, 7]);                   // datum end stop
  s.add(box(24, 22, 8), [9, 0, -3 + WELD]);            // register lip, welded to the strip
  marks.forEach((d) => {
    s.cut(cyl(4 + P.fit_bore / 2, 12, 32), [d, 0, 4]);  // Ø8 bushing seat
    s.cut(cyl(1.7, 20, 24), [d, 0, 0]);
  });
  s.cut(slotTool(CLR.M3, 12, 12), [130, 0, 0]);
  const g = G('E2_fret_position_drill_jig');
  g.add(s.build());
  marks.forEach((d, i) => hw(g, `bushing_fret_${i + 1}`, cyl(4, 8, 28), M.steel, [d, 0, 4]));
  return g;
}

/* E3 — gap setting gauge. Feeler tabs at the fanned string pitch.
   PRINT: flat on the bed. */
export function E3(fret = 1) {
  const x = press_x(fret);
  const s = new Solid('E3_gap_setting_gauge');
  s.add(extrude(rect(70, 24), 6));
  s.cut(cyl(4, 10, 24), [-26, 0, 0], [RX, 0, 0]);
  s.add(box(16, 24, span_at(x) + 10), [32, 0, 0], [0, 0, 0]);
  for (let i = 0; i < P.n_strings; i++)
    s.add(box(28, 3, 6), [50, 0, string_y(i, x)]);
  const g = G('E3_gap_setting_gauge'); g.add(s.build()); return g;
}

/* E4 — fit calibration coupon. Print this ONE part first and measure it.
   Everything downstream assumes fit_hole and fit_bore behave on your machine;
   this is the part that proves it before 140 others commit to the guess.
   Tick grooves beside each bore count its position in the row.
   PRINT: flat on the bed, bores vertical — the orientation the real parts use. */
export const E4_BORES = [
  ['rod', P.rod_dia], ['rod', P.rod_dia + 0.1], ['rod', P.rod_dia + 0.2], ['rod', P.rod_dia + 0.3],
  ['M3', CLR.M3], ['M3', CLR.M3 + 0.1], ['M3', CLR.M3 + 0.2]
];
export function E4() {
  const W = 110, D = 34, T = 6, POCKET = P.rail_size + P.fit_hole;
  const s = new Solid('E4_fit_calibration_coupon');
  s.add(box(W, T, D), [0, T / 2, 0]);
  E4_BORES.forEach(([, dia], i) => {
    const x = -46 + i * 8;
    s.cut(cyl(dia / 2, T + 4, 32), [x, T / 2, -6]);
    /* one tick column per bore, running across the plate. Spread along X the
       groups ran into each other from the fourth bore on. */
    for (let t = 0; t <= i; t++)
      s.cut(box(1.2, 3, 1.2), [x, T - 0.6 + 1.5, 2 + t * 2]);
  });
  s.cut(slotTool(CLR.M3, 14, T + 4), [8, T / 2, 6], [RX, 0, 0]);
  s.cut(hex(5.5 + P.fit_hole, 5), [20, 0.5, 0]);       // M3 nut trap, 3mm deep, own station
  s.cut(box(POCKET, T + 4, POCKET), [38, T / 2, 0]);   // square pocket = rail fit
  const g = G('E4_fit_calibration_coupon'); g.add(s.build()); return g;
}

/* ------------------------------ REGISTRY ------------------------------ */
const F = (n) => n.toFixed(1);
export const PARTS = [
  { id: 'A1-F1', group: 'A · Fretting', name: 'Bell crank set — fret 1', qty: '6', mat: 'PETG · 4 perim · 40%', build: () => A1_set(1),
    notes: [`finger arm ${P.finger_arm} · solenoid arm ${P.solenoid_arm} · ratio ${lever_ratio.toFixed(2)}:1 at the pad`,
      `fan per string from ${F(pitch_at(press_x(1)))}mm pitch to ${P.sol_row_pitch}mm solenoid row`,
      'socket opens underneath — the rod enters from below', 'print flat, web plane parallel to the bed'] },
  { id: 'A1-F2', group: 'A · Fretting', name: 'Bell crank set — fret 2', qty: '6', mat: 'PETG · 4 perim · 40%', build: () => A1_set(2),
    notes: [`string pitch ${F(pitch_at(press_x(2)))}mm at this station`, 'print flat, web plane parallel to the bed'] },
  { id: 'A1-F3', group: 'A · Fretting', name: 'Bell crank set — fret 3', qty: '6', mat: 'PETG · 4 perim · 40%', build: () => A1_set(3),
    notes: [`string pitch ${F(pitch_at(press_x(3)))}mm at this station`, 'print flat, web plane parallel to the bed'] },
  { id: 'A2', group: 'A · Fretting', name: 'Pivot shaft end block', qty: '12', mat: 'PETG · 4 perim · 40%', build: A2,
    notes: [`Ø${F(P.rod_dia + P.fit_bore)} bore, ream to ${P.rod_dia}`, 'M3 grub locks the shaft against rotation', 'print plate flat, boss axis vertical'] },
  { id: 'A3', group: 'A · Fretting', name: 'Lever spacer set', qty: '8 sets', mat: 'PETG · 4 perim · 40%', build: A3,
    notes: ['2 / 3 / 4 / 5mm collars on a snap-off sprue', 'mix lengths to land on the measured pitch', 'print sprue flat, bores vertical'] },
  { id: 'A5-F1', group: 'A · Fretting', name: 'Guide comb — fret 1', qty: '1', mat: 'PETG · 4 perim · 40%', build: () => A5(1),
    notes: [`six Ø${F(P.rod_dia + P.fit_hole)} bores at ${F(pitch_at(press_x(1)))}mm`, 'Ø4 counterbores leave a 6mm guided section', 'print flange down, bores vertical'] },
  { id: 'A5-F2', group: 'A · Fretting', name: 'Guide comb — fret 2', qty: '1', mat: 'PETG · 4 perim · 40%', build: () => A5(2),
    notes: [`bore pitch ${F(pitch_at(press_x(2)))}mm`, 'print flange down, bores vertical'] },
  { id: 'A5-F3', group: 'A · Fretting', name: 'Guide comb — fret 3', qty: '1', mat: 'PETG · 4 perim · 40%', build: () => A5(3),
    notes: [`bore pitch ${F(pitch_at(press_x(3)))}mm`, 'print flange down, bores vertical'] },
  { id: 'A6', group: 'A · Fretting', name: 'Finger tip', qty: '18', mat: 'PETG · 4 perim · 100%', build: A6,
    notes: [`tapers Ø8 down to a ${P.tip_width}mm contact — clears both neighbours`,
      'crown R10 is the lowest face; 1.5mm silicone pocket', 'print socket upward, contact face on the bed'] },
  { id: 'A7', group: 'A · Fretting', name: 'Solenoid split clamp', qty: '18', mat: 'PETG · 4 perim · 40%', build: () => A7(P.sol_od),
    notes: [`bore Ø${P.sol_od} — set P.sol_od to your measured OD`, '2mm relief at the bore, lugs clear of the gap',
      `${P.wall_struct}mm wall, M3 pinch screw`, 'print flange down, bore axis vertical'] },
  { id: 'A8', group: 'A · Fretting', name: 'Rail saddle', qty: '10', mat: 'PETG · 4 perim · 40%', build: A8,
    notes: [`channel ${F(P.rail_size + P.fit_hole)} square — grips the ${P.rail_size}mm tube`,
      'two M4 bolts through both walls', 'print backing plate down, channel up'] },
  { id: 'B1', group: 'B · Strumming', name: 'Servo cradle', qty: '6', mat: 'PETG · 4 perim · 40%', build: B1,
    notes: [`pocket ${P.servo_l + 0.6} × ${P.servo_w + 0.6}, 0.3 per side`, 'cable end bridged so both tab seats carry',
      'print base plate down'] },
  { id: 'B2', group: 'B · Strumming', name: 'Pick holder — front row', qty: '3', mat: 'PETG · 4 perim · 100%', build: () => B2(0),
    notes: ['captures a single-arm horn on two M2 screws', '1.2 × 12 plectrum slot, M3 grub', 'print socket plates flat'] },
  { id: 'B2b', group: 'B · Strumming', name: 'Pick holder — rear row', qty: '3', mat: 'PETG · 4 perim · 100%', build: () => B2(11),
    notes: ['11mm offset ACROSS the neck — reaches the next string', 'print socket plates flat'] },
  { id: 'B3', group: 'B · Strumming', name: 'Hard stop block', qty: '6', mat: 'PETG · 4 perim · 40%', build: B3,
    notes: ['mechanical limit at both ends, independent of firmware', 'silicone is the contact face; the screw sits behind it',
      'print base plate down'] },
  { id: 'D1', group: 'D · Electronics', name: 'Controller tray', qty: '1', mat: 'PLA', build: D1,
    notes: ['real Mega 2560 hole pattern — asymmetric', 'PCA9685 on four corner studs', 'cable exit is an edge notch',
      'print plate flat, studs up'] },
  { id: 'D2', group: 'D · Electronics', name: 'Driver board mount', qty: '1', mat: 'PLA', build: D2,
    notes: ['four M3 studs, airflow ribs beneath', 'no heatsinking needed (~22mW per channel)', 'print plate flat'] },
  { id: 'D3', group: 'D · Electronics', name: 'Cable comb', qty: '12', mat: 'PLA', build: D3,
    notes: ['18 lanes at 3mm pitch', '36 solenoid conductors + 6 servo cables', 'print flat, teeth up'] },
  { id: 'D4', group: 'D · Electronics', name: 'Assistive button enclosure', qty: '1', mat: 'PLA', build: D4,
    notes: ['six Ø28 cutouts, 46 / 50mm centres', 'label pockets are 1.2mm recesses', 'print open bottom down, sloped top up'] },
  { id: 'D5', group: 'D · Electronics', name: 'Power inlet plate', qty: '1', mat: 'PLA', build: D5,
    notes: ['barrel jack + fuse holder + strain relief', '12V 10A path in crimped terminals', 'print plate flat'] },
  { id: 'E1', group: 'E · Jigs', name: 'Single-string test rig', qty: '1', mat: 'PETG · 4 perim · 40%', build: () => E1(1),
    notes: [`string clears the crown by ${P.string_height}mm of action`, 'uprights carry M3 slots for lever and clamp',
      'gate: ≥6N at the working gap before anything else', 'print base down, uprights vertical'] },
  { id: 'E2', group: 'E · Jigs', name: 'Fret position drill jig', qty: '1', mat: 'PETG · 4 perim · 40%', build: E2,
    notes: [`marks ${[1, 2, 3].map((n) => F(fret_pos(n))).join(' / ')} from the nut`,
      'Ø8 press-fit bushing seats — no cumulative error', 'print strip flat, bores vertical'] },
  { id: 'E3', group: 'E · Jigs', name: 'Gap setting gauge', qty: '1', mat: 'PETG · 4 perim · 40%', build: () => E3(1),
    notes: [`six 3.0mm feelers at ${F(pitch_at(press_x(1)))}mm`, 'sets identical retracted clearance on all 18', 'print flat'] },
  { id: 'E4', group: 'E · Jigs', name: 'Fit calibration coupon', qty: '1 first', mat: 'PETG · 4 perim · 40%', build: E4,
    notes: ['PRINT THIS FIRST — 20 minutes, before the other 140',
      `bores ${E4_BORES.map(([, d]) => F(d)).join(' / ')} · ticks count the position`,
      `${F(CLR.M3)} slot, ${F(P.rail_size + P.fit_hole)} square pocket, M3 nut trap`,
      `gate: the Ø${P.rod_dia} rod turns freely in exactly one bore — set fit_bore to that one, then rebuild`,
      'print flat, bores vertical'] }
];
