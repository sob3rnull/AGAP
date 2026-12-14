# AGAP five-fret solenoid frame v1

Built 9 October 2026 for the user-measured Cate QM612 with steel strings. **This is an untested fit prototype.** It provides 30 sockets; populate only the positions you need. It has not established that the small solenoids can produce clean notes.

## Open and print

Open `AGAP-direct-fretting-ASSEMBLY.3mf` in 3D Builder. Units are millimetres, and its 11 printed objects remain separately selectable. The two lower jaws are shown in their assembled positions; four long bolts and soft padding are required to connect them to the top frame. Hardware, guitar and solenoids are omitted from this printable scene.

The 3MF assembly is shifted upward 32 mm to sit above the app's ground plane. Its nominal fingerboard reference is therefore Z=32 mm. Heights stated below and the socket-position data use Z=0 at the fingerboard for easier measurement. The model was opened and visually checked in 3D Builder.

Print **`STL-parts/00-PRINT-FIRST-solenoid-fit-coupon.stl` first**. Check that the real 10 × 7 mm body fits the 10.5 × 7.5 mm opening, the 4 mm pole passes freely through the 4.8 mm hole, and a small tie can secure the body without obstructing the pole or leads. The drawing assumes the pole is centred in the body face; check this on the real unit. Do not force the pole against the printed hole. Adjust the socket dimensions if the test fails.

Then print one fret plate to check all six shaft centres against the real guitar before committing to the remaining plates. The whole frame is approximately 82 × 180 × 54 mm in the illustrated assembly. Individual STLs are provided in grounded print orientations; do not slice the assembled scene as one object.

## Measured inputs and assumptions

| Feature | Value |
| --- | --- |
| Nut to fret 12 | 315 mm |
| Calculated scale | 630 mm |
| Neck width at frets 1 / 5 | Approximately 44 / 48 mm |
| Neck depth at frets 1 / 5 | Approximately 20 / 23 mm |
| Outer-string centre spread at frets 1 / 5 | Approximately 36 / 40 mm |
| Solenoid body | 10 × 7 × 15 mm |
| Pole exit face | 10 × 7 mm; pole axis along 15 mm body dimension |
| Pole protrusion | 5 mm retracted; 9 mm extended |
| Pole diameter | Approximately 4 mm |

The model assumes equal string spacing and linearly changing spread between the two measured frets. It extrapolates slightly to the end clamps. Individual string centres, fingerboard curvature, neck profile, fret height, string action, shaft centring and lead exit have not been measured. Verify these on the instrument. There is no claim of an exact moulded fit to the back of the neck; the lower jaws use conforming soft pads.

## Socket arrangement and adjustments

Five removable fret plates each hold six coils. The 7 mm body dimension runs across the strings and the 10 mm dimension runs along them. Adjacent sockets alternate between 4.8 mm and 17.8 mm behind their fret wire toward the nut, leaving room for walls. The farther positions may require more force. See `socket-layout.png` and `socket-positions.json` for the exact nominal contact coordinates.

Each plate can shift approximately ±2 mm sideways and ±4 mm along the neck using its crossed mounting slots. Adjacent plates constrain the available along-neck adjustment: their nominal separation is only a few millimetres near fret 5, so do not move neighbouring plates toward each other without checking clearance. The six sockets within a plate are fixed relative to each other; there is no individual socket slider. If the real string spacing differs, regenerate that plate rather than globally scaling it.

The 1 mm and 2 mm shims go between each plate's mounting ears and the rails. Use equal shims at both ends unless intentionally compensating for a measured tilt. They raise the entire plate and reduce maximum string depression. They do not increase actuator stroke. The nominal coil underside is 10 mm above the fingerboard: the unloaded tip would be 5 mm above it when retracted and 1 mm above it when extended. Actual fret crowns, action and a contact pad alter the required setting. Begin higher and lower only after checking full extension by hand. If the required setting is below the minimum, revise the plate geometry; do not force the instrument into the frame.

Socket walls rise 12 mm above the floor, leaving approximately 3 mm of the 15 mm coil body exposed. A small tie runs over the coil and through the two slots beside each socket, returning beneath its floor. Keep tie heads and leads away from strings, moving poles, and neighbouring coils. The slots are 1.6 × 3.4 mm, intended for narrow ties with suitable thickness.

## Frame and neck contact

The upper bridges sit near 4 mm and 172 mm from the nut. Their narrow ledges are designed to land on the outside fingerboard margins, clear of the outer strings, through approximately 1 mm soft pads. Check this carefully on the guitar, including clearance to the nut and to the sixth-fret area. The ledges are only 2.5 mm wide; repositioning the whole frame sideways changes where they contact.

Lower jaws fit under the neck and move vertically on the four long bolts. Add broad, non-abrasive conforming pads, roughly 20–25 mm across and 8–10 mm along the neck, avoiding the truss-rod opening and finish damage. Select pad thickness to fill the actual gap and adjust the jaws evenly. Do not tighten bare printed plastic against the guitar or use bolt torque to bend the frame into place. Neck shape and padding are not represented in the printable assembly.

## Printed parts

- Two rails, left and right (`01`).
- Two upper clamps, nut end and body end (`02`). These have different ledge spacing.
- Two lower jaws (`03`).
- Five six-socket plates, numbered by fret (`04`). Each plate has a different string spread.
- Optional matched pairs of 1 mm or 2 mm height shims (`05`).
- One small fit coupon (`00`) before any full print.

Indicative hardware: four M4 × 65 mm bolts for the neck clamps, ten M4 × 16 mm bolts for plate attachment, matching nuts and washers, narrow cable ties for populated sockets, and soft contact padding. Check actual bolt engagement with your washers and shim stack; longer plate bolts may be required. All M4 holes/slots use 4.6 mm clearance. Lower jaws connect directly to the upper bridges and rails via the long bolts.

## Printing and first physical test

Use the individual STLs. Socket plates print with their flat floors on the bed; their raised mounting ears need supports beneath the overhangs. Upper bridges are supplied flipped so their ledges print upward. Keep support material out of bores and tie slots. A starting trial is 0.2 mm layers, at least four walls and 35–45% infill, with slicer inspection of thin socket walls. These settings are not a structural or thermal qualification. Keep coil temperature within both the actuator's rating and the printed material's limits.

1. Print and check the small fit coupon with the real coil and a retaining tie.
2. Check one fret plate against string centres. Verify both staggered rows lie between the correct fret wires.
3. Assemble the padded frame without power. Check that every unpressed string rings freely and the guitar remains independently supported.
4. Install one actuator, manually check full pole travel and add shims as needed to avoid overpressing. Check that it releases the string completely.
5. Use a suitable coil driver and supply for a brief loaded test. Verify a clean note, release, current and permitted on-time before testing sustained holds. The prior advertised 0.2 N initial force is not a demonstrated fretting force.
6. Populate further positions only after the first actuator works, checking current demand and clearance as more coils are added.

## Verification

All 14 unique exported meshes were checked for a single connected watertight volume, consistent face winding and positive volume. The 11 printed assembly objects have no volumetric intersections at their nominal positions. The 3MF was re-imported and its object count and 82 × 180 × 54 mm bounds checked. These checks do not validate physical fit, printing, stiffness, heat, holding force or clean-note production. Bolts, ties, padding, leads, guitar and actuator envelopes require physical checks before use.
