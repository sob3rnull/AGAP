# Mechanical files

The [ten-channel firmware map](../AGAP_Fretboard/README.md) describes the bench build. The frame has space for more positions than the firmware drives. Check dimensions against your own instrument before using any model.

| Folder | What it contains |
| --- | --- |
| [Direct fretting](direct-fretting/READ-ME-FIRST.md) | Measured inputs, socket coordinates, a 3MF assembly, STL parts, a fit coupon and validation data. Five plates provide 30 possible sockets. Only ten positions on frets 1–3 are active. |
| [Servo picks](servo-picks/README.md) | AGAP adapters, deck, servo pods, pick arms, clamps for the picks, test fixture, feet, design scripts and assembly notes. |
| [Earlier design](legacy/AGAP%203d%20prints/AGAP_Project_Description.md) | Bell cranks, strumming parts, electronics mounts, alignment tools and cradle. This is a separate mechanical concept. |
| [Earlier model viewer](legacy/models/AGAP-printed-parts.html) | Browser source, OBJ exports, 3MF and a [review of an earlier model revision](legacy/models/AGAP-3D-model-review.md). Serve the folder locally to use the viewer. Its JavaScript imports need internet access. |

### Print records

The `.hvs` files are historical printer instructions for a specific machine. Use the STL geometry and your own slicer settings for a new build. The clamp job ending in `(2).hvs` supersedes the other clamp job. Both are retained for [print-bed checks](../docs/HARDWARE_SPECS.md).

### External parts

The six-servo design interfaces with Jacob Stambaugh's AutoStrummer. The original bases, clips and slides, the adapted 08 series, and combined exports containing those meshes are excluded. Obtain the original files separately under their own terms. The [inventory](servo-picks/reference/original_inventory.json) lists filenames and checksums. The optional design scripts expect those inputs under `servo-picks/source/original_sources/`. The AGAP license does not grant rights to those parts.
