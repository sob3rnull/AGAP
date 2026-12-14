# AGAP printed parts — 3D model review

Reviewed by unpacking `AGAP Printed Parts.html` and rebuilding all 26 models headlessly in
three.js r184, then running interference, manifold and volume checks on the resulting geometry.

**Verdict:** the models are good *illustrations* and a good BOM. They are not manufacturing
geometry. Every part builds without error and the layout logic, fret maths and load-path
reasoning are sound — but nothing here can go straight to a slicer.

---

## 1. Root cause: no boolean subtraction

Every part is a **union of overlapping primitives**. There is no CSG anywhere in
`agap-parts.js` or `agap-cradle.js`. A hole exists only where an `ExtrudeGeometry` shape
happened to carry a `Shape.holes` entry. Anything else that should be a hole — a bore, a
counterbore, a screw clearance — is simply not there, and any neighbouring solid that
overlaps a hole fills it back in.

### 1a. 21 fastener-through-solid interferences, 13 parts

Automated check: sample points inside every steel/brass mesh, test containment against every
PETG/PLA mesh in the same part.

| Part | Interference |
|---|---|
| A1 | `pivot_dowel_3mm` ∩ `finger_arm_web` — **the Ø3.1 pivot bore is filled with solid web** |
| A1 | `grub_screw_M3_finger` ∩ `finger_socket_boss`, ∩ `finger_arm_web` |
| A2 | `pivot_shaft_3mm` ∩ `mounting_plate`; `grub_screw_M3_shaft` ∩ `bearing_boss` |
| A6 | `grub_screw_M3_tip` ∩ `tip_socket_wall` |
| A7 | `pinch_screw_M3` ∩ both pinch lugs |
| A8 | `bolt_M4_left/right` ∩ `backing_plate`, ∩ `wall_left/right` |
| B3 | `stop_screw_ccw/cw` ∩ `stop_post_ccw/cw` |
| D5 | `screw_M3_relief` ∩ `inlet_plate`, ∩ `strain_relief_clamp` |
| E1 | `mock_fret_bar` ∩ `mock_fret_riser` |
| F1 | `clamp_bolt_M6_left/right` ∩ `backing_plate`, ∩ `clamp_wall_left/right` |
| F2 | `note_travel_marks` ∩ `rib_right` |
| F3 | `screw_M10_lateral` + `hex_nut_M10` ∩ `lateral_screw_hex_pocket` |
| F5 | `witness_pin_3mm` ∩ `datum_body`, ∩ `witness_pin_boss` |

Not one grub screw, dowel, clamp bolt or shaft has a clearance hole.

### 1b. Features drawn but geometrically inert

- **A5 counterbores.** Twelve `ring(2.6, 2)` collars are added around Ø3 bores. Their ID (Ø4)
  is *larger* than the bore, so as a union they add nothing. The advertised "Ø4 counterbores,
  6mm guided length" don't exist — the bore is a plain Ø3 hole through the full 12mm.
- **A1 finger socket is capped shut.** `finger_socket_cap` is a solid Ø9 × 3.2 disc sitting on
  top of the socket ring (verified: the socket axis at y = 5.0/6.2/7.5 is inside solid PETG).
  The finger rod cannot be inserted.
- **A7 relief gap.** The note says "2mm relief gap"; the modelled gap is an angular wedge of
  0.17 rad — 1.7mm at the bore, 2.4mm at the OD. It should be a parallel-sided slot.
- No nut traps or heat-set boss geometry anywhere except the cradle's M10 hex pockets.

**Fix:** move to a CSG kernel. `three-bvh-csg` keeps the existing three.js authoring style;
OpenSCAD or CadQuery/build123d would be more appropriate for parts that actually get printed.
Every fastener in the model should drive a `subtract()` of a clearance cylinder.

---

## 2. Eight plates are not watertight — these will not slice

A hole whose outline runs past the edge of the plate it is cut in is an invalid polygon;
Earcut produces a torn mesh. Verified by counting boundary (unpaired) edges:

| Part / mesh | Hole reaches | Plate edge | Open edges |
|---|---|---|---|
| F1 `mount_deck` | 27.0 | 26.2 | **260** |
| B1 `base_plate` | 20.5 | 20.0 | **228** |
| F1 `backing_plate` | 16.6 | 16.2 | **126** |
| A8 `backing_plate` | 14.7 | 14.2 | **112** |
| D1 `tray_plate` (cable slot) | −59.0 | −50.0 | **46** |
| B3 `base_plate` | 17.0 | 17.0 (tangent) | **12** |
| F2 `height_screw_hex_pocket` | 15.99 | 14.99 | **8** |
| F3 `lateral_screw_hex_pocket` | 15.99 | 14.99 | **8** |

Isolated repro: `rect(40,24)` + two horizontal slots at ±13 → 264 open edges and a volume of
4402 mm³ against a true 4315 mm³. Move the same slots to ±8 (fully inside) → 0 open edges,
volume exactly 4314.9 mm³.

The F2/F3 hex pockets have a second, independent fault: the nut insertion slot **overlaps the
hex hole**. Two intersecting holes in one shape is undefined input — the pocket triangulates
to 52 triangles against 40 for the hex alone, and the mesh is open.

**Fix:** either inset every slot so it terminates ≥1 wall thickness inside the outline, or —
better — model open-ended slots as a subtraction from the solid rather than as a hole in the
2D profile. Add an assertion that every hole's bounding box is strictly inside the outer
contour's.

## 3. Inconsistent hole winding

`hCirc` returns a clockwise path; `hSlot` returns counter-clockwise — both used as holes on a
counter-clockwise outer contour. Caps still triangulate, but the slot side walls come out with
inverted normals, so every slot in the exported OBJ/GLB has flipped faces.

---

## 4. No fillets, no chamfers, anywhere

`bevelEnabled: false` on every extrusion, no rounded transitions on any boss, rib or gusset.
Consequences:

- Sharp internal corners at the root of **A1's solenoid arm rib**, **F2's four ribs** and
  **F3's gussets** — a stress riser at the exact layer line most likely to delaminate. On a
  lever that takes 6N × 18 times a bar, this is the part that will break.
- No lead-in chamfers on any bore or pocket, so nothing self-aligns during assembly and every
  first-layer elephant's foot has to be knife-trimmed.

## 5. Only one variant is modelled where several are claimed

| Part | Registry claims | Actually built |
|---|---|---|
| A1 bell crank | 6 unique | 1 — `arm.rotation.x` is hard-coded to `atan2(7, 50)` for all six strings |
| A5 finger guide comb | 3 unique | 1 — 8.7mm pitch only |
| A8 rail saddle | 2 unique | 1 |

The assembly mock's own `stringZ()` fans the strings from 8.7mm at the nut to 11mm at the
saddle, giving **8.70 / 8.89 / 9.07mm** pitch at frets 1 / 2 / 3, and fans the solenoid ends by
`z × 2.6` — a different angle per string. A single fixed 7mm fan and a single 8.7mm comb cannot
produce that layout.

**Fix:** `A1(fanMm)` and `A5(pitchMm)` as parameters, driven from one scale-length constant.

## 6. Missing parts

- **A4 does not exist** — the IDs jump A3 → A5. A1 has a Ø2 "spring anchor" hole, but there is
  **no return spring, spring post or retainer anywhere in the model set or the BOM**. Solenoids
  only push. Nothing returns 18 levers. This is the largest functional gap.
- The fretting station's `rail_bracket` and `station_spine`, and the strum bank's rail bracket,
  exist only as mock boxes in `agap-assembly.js` — there is no printable part for the structure
  that carries all 18 levers and 18 solenoids off the upper rail.
- No cable strain relief or connector shells beyond D5.

## 7. Dead code

- `C1`–`C4` (nut datum block, neck V-block, body cradle pad, waist locator) are fully written,
  ~90 lines, and **never registered in `PARTS`** — superseded by F1–F5. `C1` is a near
  line-for-line duplicate of `F5`.
- `cradle_assembly()` is exported and never called.
- `boltHead` in `agap-cradle.js` is assigned and never read.

---

## 8. Export pipeline

- **Scale is wrong for OBJ.** `part.scale.setScalar(0.001)` converts mm → metres before the
  stage receives the model. That is correct for glTF (spec unit = metre) but OBJ is unitless and
  every slicer reads it as mm — a 60mm comb arrives as **0.06mm**. Export OBJ at 1:1 mm and
  keep the ÷1000 for GLB only.
- **Hidden hardware reappears on export.** The entry script's own comment notes that
  `OBJExporter` ignores `mesh.visible` — but `agap-assembly.js` uses `visible = false` on eight
  meshes (3 rail stubs, 5 M10 screws) and Z1 skips the printed-only filter entirely, so those
  duplicates are all in the exported OBJ.
- Each part is re-centred and floor-aligned individually, so exports share no common datum.
  Fine for viewing, wrong if you ever want to check fit between two exported parts.

## 9. Fit and tolerance issues worth checking

- **A8 rail saddle.** ID is 20.4mm in X (0.4 clearance on the 20mm tube) but the channel is
  **24.4mm tall** — 4.4mm of vertical slop — and the modelled spine floats 2.2mm off the
  backing plate. Walls should be 20.4 tall, or the tube seated against the top plate.
- **F4 swivel pad.** The snap lip ID is Ø17.6; an M10 head at 17.3 across flats is **19.98
  across corners** — 2.4mm of interference on a 2.2mm PETG lip. Meanwhile the cup wall ID is
  Ø22, giving 2mm of diametral slop once the head is in, which contradicts "rotates freely"
  without rocking. The "±10° tilt" is also unsupported: a flat-bottomed hex head on a
  26.6°-half-angle cone contacts on a circle and grounds out on the pad body 3.25mm below.
- **Tolerance strategy is split.** `agap-cradle.js` has a global `P.fit_hole = 0.4` and six
  config assertions; `agap-parts.js` has neither — bores are hard-coded Ø3.1 with a "ream to
  3.0" note. Hoist `fit_hole` into a shared module.

## 10. BOM inconsistencies

- **B2 pick holder:** sidebar says "6 (2 unique)", print list says 3, and B2b says "3 of the 6".
  As written the sidebar totals 9 pick holders for 6 servos. B2 should read 3.
- A8 "8–10" vs list 10; D3 "10–15" vs list 12; A3 "~30 (4 unique)" is ambiguous — the model puts
  all four lengths on one sprue, so 30 could mean 30 sprues (120 spacers).
- Print list total is 162 parts. The C group appears nowhere in it (correctly — it's dead), but
  neither does any bracket or spring.

---

## What's actually right

Worth saying, because most of it is:

- Fret positions check out exactly: 650 × (1 − 2^(−n/12)) = **36.48 / 70.92 / 103.42mm** against
  the modelled 36.5 / 70.9 / 103.4.
- The three-point + two-lateral cradle scheme, the nut datum as a hard stop with round holes,
  and the "print E1 first and prove ≥6N" gate are all correct engineering judgement.
- The cradle's six config assertions and the "detach, don't hide" comment in the printed-only
  filter show the author already understood the export honesty problem.
- All 26 models build clean, ~36k triangles for the full assembly — perfectly sized for viewing.

## Suggested order of work

1. Fix the eight torn plates (hole-inside-outline). Cheapest fix, largest effect.
2. Fix the OBJ export scale.
3. Design the return spring / A4 and the station bracket. Nothing prints usefully without them.
4. Introduce CSG and subtract every fastener; add fillets at all rib roots.
5. Parametrise A1's fan and A5's pitch from the scale length.
6. Reconcile the BOM; delete C1–C4.
