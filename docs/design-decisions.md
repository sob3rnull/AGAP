# Design decisions

> **Historical reference.** The [current firmware](../AGAP_Fretboard/README.md) uses ten solenoids on frets 1–3. Use its channel map and manual for the bench build. Earlier design assumptions and test results below apply to the versions described.

## Evidence and interpretation

Observed design: Mega firmware handles actuator timing while Python and the browser handle control. A simulated Arduino allows logic checks without a board. Retrospective trade-off: host tests improve reproducibility but cannot validate acoustic output or thermal behavior.

## Source anchors

- [AGAP_Fretboard/AGAP_Fretboard.ino](../AGAP_Fretboard/AGAP_Fretboard.ino) — Five-fret firmware.
- [ChordAI/chord_ai.py](../ChordAI/chord_ai.py) — Standalone chord search.
- [agap.py](../agap.py) — Launch, diagnose and test commands.
- [bridge/agap_bridge.py](../bridge/agap_bridge.py) — Remote bridge.
- [docs/TEST_PLAN.md](../docs/TEST_PLAN.md) — Software and physical verification plan.
- [.github/workflows/ci.yml](../.github/workflows/ci.yml) — Firmware, host and bridge checks.

## Trade-offs visible in the implementation

- The default-branch README explicitly says the final fretboard firmware has not run on a physical board.
- The owner fork's main branch differs from its codex/portfolio-readme branch; branch documentation is not automatically merged.
- Existing numerical test claims should be tied to a specific run.

## Proposed improvement

Record one controlled bench session with firmware revision, wiring, current measurements and stop behavior. Preserve upstream/team attribution.

This proposal is retrospective reviewer analysis, not an accepted roadmap or an implemented feature. No record proving a comparison with unspecified alternative technologies was found in the reviewed material. Existing project guides remain the source for any explicitly documented original rationale.
