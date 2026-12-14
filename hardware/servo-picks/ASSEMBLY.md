> **Distribution note**  This archive includes AGAP parts 01–07. Jacob Stambaugh’s original AutoStrummer files, part 08 variants, mixed models and their print jobs are separate. References to these files below describe the original workshop layout. See [the hardware index](../README.md).

# Assembly and first fit

## Hardware

- Six measured SG90-size positional servos and their matching stock horns/spline screws.
- Existing two clamp springs and original clip-to-slide screws/nuts.
- Six 4-40 base-to-adapter screws. Select length after measuring the original base recess: **3-4 mm engagement in the new 4 mm cap**, with no exposed sharp tip. Original 1/4-inch screws may be too short. Gently pre-form the 2.3 mm pilot threads off the guitar; do not force cracked plastic.
- Four M3 x 16 bolts, nuts and washers for deck-to-adapter joints; twelve M3 x 14 bolts, nuts and washers for pods. Check protrusion and substitute nearby lengths as needed.
- Twelve small horn attachment screws suited to your horn, approximately M2: two per horn, through the slotted printed arm. Keep screws out of the servo case. Use through-bolts only where rear nut clearance exists; otherwise suitable short horn screws.
- Twelve M2 x 8 bolts, nuts and small washers for pick clamps; six flexible pick strips, initially about 4 x 20 x 0.6 mm. Pierce two 2.2 mm holes, 7 mm apart; adjust strip length for your guitar. Smooth/round the string-contacting tip.
- Twelve 2.5 mm cable ties for servo cases; four M4 x 30-ish leveling screws with heads <=8 mm, eight nuts and washers; four 2 mm cork/felt pads plus padding for original guitar-contact surfaces. Final leveling screw length depends on guitar height.

## Print

Use the quantities in README. New parts are exported with flat printing surfaces at Z=0. A reasonable first trial is 0.2 mm layers, 4 walls, 5 top/bottom layers and 35-45% infill; make the thin arms/caps solid. Check your slicer's bridges at pod tie slots and the 6 mm cable exit. New parts should not need broad supports. Original slides/clips may need a different orientation or local support according to your printer; inspect the layer preview. Do not uniformly scale holes to fix a servo fit.

## One-pod proof

1. Bolt one pod to the test base. Its open front faces the pick. Rest the sideways servo on the raised rear shelf, with the shaft horizontal and near the top of the case. The lower mounting ear occupies the recess in front of the shelf.
2. Fit two ties through the sidewall slots around the **lower case**, below the output turret; keep the horn free. Route the cable through the rear notch. The model assumes the ties can hold the case without crushing it; check for rocking.
3. Center the servo electrically with the horn removed. Switch off power and mount the stock horn pointing down. Attach the printed arm at the 6 and 11 mm slots; the upper 3.2 mm opening gives access to the spline screw. Select a horn with adequate material at these locations. Ream/drill the horn off the servo if necessary.
4. Put the flexible strip between arm and cap. The two M2 bolts pass through the strip and the arm slots. Start with about 6 mm of flexible tip below the rigid clamp. Loosen both bolts to slide the clamp +/-2 mm; tighten with washers and nuts.
5. Use a loosely mounted test string first. Start with about +/-3 degrees around the downward position and increase only enough for a clean pluck. The modeled check covered +/-8 degrees; this is not a universal servo setting or permission to drive full travel. A 37 mm tip radius moves about 5.1 mm sideways at 8 degrees. Do not twist a powered servo by hand.
6. Verify both directions, consistent sound, no case movement, no binding and no heating under the intended rhythm before printing five more. This simple mechanism plucks on both crossings; it has no lift-off/retraction axis for a silent return. Firmware must count alternating strokes appropriately.

## Full assembly

1. Retain the original two base/slide assemblies, four hole clips and springs. Keep pads between all clamp surfaces and the guitar. The source duplicates the positions of Hole Slides 1/2 and Hole Clips 2/3; those are separate required copies, not instructions to place both at one location. Orient the slides toward the sound hole and clip flanges to suit its rim, as in the original documentation.
2. Fit the new LH/RH adapter plates in place of the mid sections. Their three pilot bores match the original measured axes: X = +/-110.500, Y=0; X = +/-67.595, Y=+/-17 mm. Datum is the center between bases, original base top Z=0. Do a bench screw-pattern check before clamping to a guitar.
3. The central deck rests on the inward adapter tongues. Bolt at X=+/-52, Y=+/-16 mm using four M3 through-bolts, washers and nuts. Its underside is Z=4 and top is Z=9 relative to the original base top. Make this joint before fitting the servos.
4. Install four leveling screws through the deck holes at X=+/-46, Y=+/-48 mm, with screw heads downward into the printed foot recesses. Sandwich the deck with M4 nuts/washers. Add felt/cork under the shoes. Adjust to support the deck without bending or lifting the soundboard; use only light clamp pressure. The preview shows one assumed support height, not a measured guitar profile.
5. Install the six pods, shafts facing the center slot. Viewed as the layout drawing: the negative-Y bank plays E6/D4/B2 at X=-25/-5/+15; the positive-Y bank plays A5/G3/e1 at X=-15/+5/+25. Opposite pods are rotated 180 degrees on the deck. Reverse labels if your instrument orientation differs.
6. Align each pod to its string using the lateral slots. **Keep at least 18.5 mm between same-bank pod centerlines** (18 mm-wide pods need clearance); not every independent extreme of the slots is usable simultaneously. The nominal spacing is 20 mm. Recheck opposing arm sweeps after any adjustment.
7. Set the pick tips just past the string plane, initially about 0.3-0.6 mm, using the slots and strip length. The model's nominal plane is Z=-2 mm and its tip Z=-2.6 mm; these are assumptions. The rigid clamp must remain clear of every string throughout movement. Adjust feet and each pick to follow the actual string heights; do not change the guitar's bridge just to suit this model.
8. Check cable slack and all six low-speed strokes before playing a pattern. Secure electronics and power off the guitar for the first prototype. The original stepper driver, high-voltage supply arrangement, microswitch homing and old firmware are not compatible with six servos. Use an appropriate regulated servo supply and common signal ground; do not reuse the original 12-30 V feed on servos. Electrical design/firmware is outside this STL revision.

## What was verified

`reference/mesh_validation.json` records one closed, positive-volume shell per printable part. `reference/clearance_checks.json` records nominal fixed-part intersections and sampled arm/cap/pick sweeps against deck, pods and servo envelopes. Nominal opposing same-row arm sweep bound leaves 3.449 mm; nominal tip edge remains within 7.13 mm of its own centerline versus 10 mm string pitch.

These checks exclude fastener-head/nut details, servo leads/ties, stock-horn profile and the original moving clamp's loaded travel. They do not test fatigue, servo torque/speed, acoustic performance, print tolerances or the actual guitar. Bench fit, layer-preview inspection and one-string testing remain necessary.

## Regenerate or alter dimensions

`source/build_design.py` contains all measured/assumed coordinates and the modular geometry. `source/original_sources/` holds the supplied inputs for reproducibility, including retired parts. With Python and `numpy`, `trimesh`, `manifold3d`, `matplotlib` installed in a separate environment, run `python source/build_design.py` from this package folder; `python source/render_verify.py` rebuilds the previews and checks. Regeneration overwrites generated parts/reference previews. It does not rewrite these assembly instructions, so update them when changing dimensions.

Source attribution: Jacob Stambaugh, AutoStrummer, supplied article dated April 29, 2021, and the supplied STL archive. The pasted article does not include a license grant; no new license is asserted for the original files.
