# AGAP · Arduino Guitar Auto Player

AGAP plays a real acoustic guitar. An Arduino Mega 2560 searches for a fingering that fits the installed solenoids, presses the strings, then moves six servo picks. The sound comes from the guitar.

**Maintainer** [Zwe Nyi Nyar](https://github.com/sob3rnull) · University of Information Technology, Yangon

[Five-minute showcase](showcase/AGAP_5_minute_showcase_with_labels.mp4) · [Project poster](showcase/poster_output/AGAP_UIT_Project_Show_2026_labeled_24x60in.pdf) · [Mechanical designs](hardware/) · [Firmware manual](AGAP_Fretboard/USER_MANUAL.md) · [License](LICENSE)

![AGAP bench build with the fret mechanism, pick assembly and controller](showcase/poster_assets/full_setup_00047.jpg)

## Required credit

This project is **source-available** under the [AGAP Attribution License](LICENSE). Every use requires the following credit.

> Zwe Nyi Nyar — AGAP (Arduino Guitar Auto Player)<br>
> https://github.com/sob3rnull/AGAP

For private use, keep the credit with your copy or build records. For shared work, include it in each project's documentation, presentation, video, product or publication. Keep the license and contributor notices with copies. [CITATION.cff](CITATION.cff) provides citation metadata.

## Try it without a guitar

Use Python 3.11 or later and a C++14 compiler available as `g++`.

```sh
git clone https://github.com/sob3rnull/AGAP.git
cd AGAP
python -m pip install -r requirements.txt
python agap.py demo
```

Open [AGAP Stage](http://127.0.0.1:8080), paste the temporary token printed in the terminal, choose **Am**, then try **STOP**. Open [Calibration](http://127.0.0.1:8080/calibrate) to try a timed sequence. Press Ctrl+C in the terminal to exit.

The demo runs the firmware logic against a simulated Arduino. Without a compiler, use `python agap.py bridge --simulate` for a simplified simulation. Both modes leave physical hardware alone.

## How it works

1. [Stage or Calibration](bridge/) sends commands to a local Python bridge.
2. The bridge checks the request and sends a serial command to the [Mega firmware](AGAP_Fretboard/).
3. For a chord, the controller searches only the ten installed positions on frets 1–3. It can engage up to six solenoids at once.
4. The servo picks pluck the selected strings. The browser displays the fingering reported by the controller.

The bench prototype still needs acoustic tuning and repeatability checks. A successful command confirms that the controller responded. Assess note quality on the instrument.

## Working with hardware

Read the [manual](AGAP_Fretboard/USER_MANUAL.md) and [channel map](AGAP_Fretboard/README.md) first. The current build uses D2–D7 for picks and D8–D17 for solenoid drivers. **D14 corresponds to string 4, fret 2** in both the firmware and the [December standalone sketch](sketches/AGAP3.0/AGAP3.0.ino). Some earlier versions used string 1. Confirm your wiring and coil ratings before applying power. The current default is full hold duty.

Use `python agap.py` for the launcher or `python agap.py doctor` for a read-only check. Keep the HTTP bridge on a trusted network and keep its token private.

| Resource | What you'll find |
| --- | --- |
| [ChordAI](ChordAI/) | Standalone chord search in Python and JavaScript |
| [Control tools](tools/) | Python and C++ controls, STL and print inspection |
| [Hardware](hardware/) | 3MF assemblies, individual parts, design scripts, print records and earlier mechanisms |
| [Sketch archive](sketches/) | Native reference and earlier servo experiments |
| [Showcase](showcase/) | Video, captions, hardware photos, poster and poster generator |
| [Earlier designs](docs/project-reference.md) | Five-fret proposal, [helper buttons](AGAP_HelperButton/) and [18-solenoid sketch](AGAP_Mega/) |

## Verification

Run `python agap.py selftest` with Python, g++ and Node.js installed. Run `node bridge/ui_logic_test.js` and `node bridge/calibrate_logic_test.js` for the browser logic. See the [test plan](docs/TEST_PLAN.md) for the distinction between software checks and bench testing.

## Project history

AGAP began as a UIT team project and was later revived for a showcase. Zwe Nyi Nyar maintains this standalone continuation. [winpyishanhtat](https://github.com/winpyishanhtat) contributed the earlier [AGAP-3.0 codebase](https://github.com/winpyishanhtat/AGAP-3.0). The imported history retains author credit with GitHub no-reply addresses. Historical documents refer to the original commit IDs.

The servo mechanism interfaces with Jacob Stambaugh's AutoStrummer. See the [hardware notes](hardware/README.md#external-parts) for external parts and licensing boundaries.
