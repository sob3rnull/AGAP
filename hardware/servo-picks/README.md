> **Distribution note**  This archive includes AGAP parts 01–07. Jacob Stambaugh’s original AutoStrummer files, part 08 variants, mixed models and their print jobs are separate. References to these files below describe the original workshop layout. See [the hardware index](../README.md).

# AutoStrummer - six independent servos, prototype v1

Rebuilt from Jacob Stambaugh's supplied **AutoStrummer+STLs.zip** (27 STLs). This is a printable mechanical prototype, not a physically tested assembly. Dimensions are **millimetres**; import at 100% scale.

## What changed

| Original parts | Decision |
|---|---|
| LH Base; RH Base; Hole Slides 1-2; Hole Clips 1-4 | Retained clamp mechanism and mating dimensions. Original files are in `retained_originals/`; print-oriented copies are in `print_parts/`. |
| LH/RH Mid Sections | Replaced by two measured base adapters and a removable central deck. |
| Motor Arm, Pick Box Slide, Pick Box Top/Bottom/Shim, Microswitch Mounting Block | Removed from the working assembly. |
| Main/Side Covers, Slide Cover, Stepper Driver Bracket | Retired; do not fit the new architecture. Electronics stay off the guitar for this prototype. |
| LH/RH Fwd Feet, Rear Foot | Replaced by four adjustable M4 supports with padded printed shoes. |
| Guitar Pick Cutout; String Shims | Not used. Each new holder takes a small real flexible pick strip and adjusts independently. |

The original bases had edge-only contacts at an outer screw boss. Printable copies join those contacts with 0.1 mm overlap and restore the bore to 3.02 mm. Otherwise the clamp geometry is preserved. Unmodified originals remain available.

## New printable parts

| Filename prefix | Quantity | Purpose |
|---|---:|---|
| 01_LH / 01_RH | 1 each | Base adapters matching the original screw axes |
| 02 | 1 | 114 x 112 x 5 mm central deck |
| 03 | 6 | Removable servo pods, staggered 3+3 |
| 04 / 05 | 6 each | Slotted pick arms and clamp caps |
| 06 | 1 optional | Bench fixture for testing one pod |
| 07 | 4 | Padded leveling feet |
| 08 | 1 of each file, if needed | Eight retained clamp components |

Do not print every STL recursively. Only `print_parts/` is a print list; `reference/` contains assembly envelopes and `source/` contains archived inputs.

## Fit assumptions

- **SG90-size positional servo**, not continuous rotation. TowerPro publishes 23 x 12.2 x 29 mm overall dimensions: <https://towerpro.com.tw/product/sg90-analog/>. The modeled case is 12.2 mm across strings, 23 mm tall when mounted sideways, and 22.5 mm deep, with approximately 5 mm turret projection. Case/ear/shaft offsets are assumptions, not a certified vendor drawing. Measure your actual servo, including cable and ears.
- Each pod offers **13 mm internal width**, **23.6 mm front-to-back clearance**, an open front/top, an ear recess, and a cable exit. Two 2.5 mm zip ties retain the case. A stock servo horn carries the printed arm; no printed spline is assumed. Horn attachment slots are at 6 and 11 mm radius and may require carefully drilling the stock horn to match.
- **10 mm nominal string pitch**, 50 mm outside-string span; each pod can shift sideways +/-1.5 mm. Pick clamp depth adjusts +/-2 mm, with additional reach set by trimming the real pick. Measure spacing at both picking rows.
- Original documentation used a **3.875-inch / 98.4 mm sound hole**. The retained clamp is not a universal fit. Complete adapter span is 228 mm; deck, string height, soundboard curvature and internal bracing need a dry fit.

## Start here

Print **one 03 pod, 04 arm, 05 cap and optional 06 test base first**. Check servo fit, horn screws, a gentle pluck and the return stroke. Then use `ASSEMBLY.md` for the complete build. PETG is a starting choice for the deck/clamp parts; use a real flexible pick rather than a rigid printed tip.

All 16 printable STL files passed watertight, positive-volume and single-shell checks. Nominal fixed-part interference and 17 sampled pick positions from -8 to +8 degrees passed the modeled clearance checks. Hardware, flexible deformation, loaded strength, clamp travel, real servo tolerances and actual guitar fit are not validated by those checks.

`assembly_overview.png`, `layout_and_dimensions.png`, and `single_pod_detail.png` show the design. `reference/assembly_preview.glb` is a colored assembly preview; servo/horn/fastener shapes there are approximate envelopes. **Do not print the assembly reference STL.**

3D Builder was available and launched, but its Windows file picker was not targetable through the available automation interface. Geometry was therefore generated and checked with Trimesh/Manifold rather than edited in 3D Builder. Editable generation source and validation records are included.
