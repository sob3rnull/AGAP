# AGAP — Arduino Guitar Auto Player
## Full Project Description and System Architecture

---

## 1. Overview

AGAP is a robotic system that plays a real acoustic guitar by physically pressing and strumming the strings, rather than synthesizing sound electronically. The output is the guitar's own acoustic sound, produced by mechanical actuation under program control.

The central engineering constraint is that the fretting mechanism can only physically reach frets 1–3 on all six strings, while real songs commonly require chord shapes (barre chords) higher up the neck. This constraint is resolved with an AI component: a constraint-satisfaction search that rewrites any chord into the closest voicing playable within the mechanical envelope, while preserving as much of the original chord's harmonic identity as possible.

This is a rebuild of an earlier version that failed due to servo-based fretting: position-controlled servos could not sustain consistent pressure against the strings and drifted out of calibration under load.

---

## 2. Problem Statement

**Mechanical problem:** Fretting is a force-control task, not a position-control task. A servo commanded to a fixed angle cannot adapt to string tension variance, and if the string resists motion, the servo stalls — drawing continuous high current, heating internally, and wearing its gears and potentiometer. This produces exactly the symptom observed in v1: correct calibration at setup, drift under sustained use.

**Geometric problem:** String pitch at the press points (frets 1–3) is approximately 8.7–9.1mm. A push solenoid with usable force is 18–25mm in diameter. Six solenoids cannot be placed directly above six strings at native pitch — the mechanism must decouple actuator spacing from string spacing.

**Musical problem:** The machine's 3-fret reach cannot physically play most real chord voicings, which routinely use frets up to 7–9 for barre shapes. Without a translation layer, the hardware is musically useless for anything beyond open chords already in that range.

---

## 3. System Architecture

### 3.1 High-level block diagram (described)

```
[Song Source]
  - typed chord sequence
  - (bonus) online chord-sheet lookup API
        |
        v
[Chord Voicing Solver — AI layer, runs on host PC/Python]
  - Input: chord name (e.g. "F#m7", "B")
  - Constraint-satisfaction search over fret positions 1-3, six strings
  - Cost function scores harmonic distance from ideal voicing
  - Output: concrete fret/string activation map
        |
        v  (serial link, e.g. USB/UART)
[Sequencer — Arduino Mega 2560]
  - Non-blocking millis()-based scheduler
  - Two event types per beat: fret event, strum event
  - Fret events scheduled ~40ms ahead of strum events
  - (compensates for 10-20ms solenoid actuation latency)
        |
        +----------------------------+
        v                            v
[Fretting Layer]                [Strumming Layer]
  - 18 channels                   - 6 channels
  - 1 push solenoid per           - 1 servo per string
    string x fret (frets 1-3)     - PCA9685 PWM driver
  - IRLZ44N MOSFET per channel    - thin flexible plectrum
  - kick-and-hold PWM profile     - mechanical hard stops
  - 1N4007 flyback diode
        |                            |
        v                            v
[Mechanical Transmission]       [Servo Horn + Pick]
  - Bell crank lever (2.5:1)       - direct strum motion
  - Tiered/staggered pivot
    shafts (avoids collision
    at tight string pitch)
        |                            |
        v                            v
[Finger tip / string contact]   [String strike]
        \____________________________/
                     |
                     v
        [Real acoustic guitar — unmodified,
         mounted in adjustable non-clamping cradle]
```

### 3.2 Architectural layers

| Layer | Responsibility | Technology |
|---|---|---|
| Input / song data | Chord name + duration sequence | Text/JSON song format, optional API fetch |
| AI solver | Chord → playable voicing translation | Python, constraint-satisfaction search, music21 |
| Sequencer | Timing, event scheduling, latency compensation | Arduino Mega 2560, C/C++, non-blocking millis() |
| Actuation — fretting | Physical string press | Solenoids + bell crank levers + MOSFET drivers |
| Actuation — strumming | Physical string strike | Servos + PCA9685 + flexible plectrum |
| Structure | Rigid, non-deflecting mount; guitar registration | Welded steel frame; screw-adjustable cradle |
| Power | Isolated actuator supply | Dedicated 12V 10A SMPS, separate from logic supply |
| Interface (assistive) | Manual chord triggering | Button/touchscreen bypassing sequencer, direct to solver |

---

## 4. AI Component — Chord Voicing Solver

This is the component that makes the hardware constraint tractable, not a decorative addition.

### 4.1 Problem framing

- **State space:** every reachable combination of the 18 fret actuators (3 frets × 6 strings), i.e. which of the up-to-18 positions are pressed for a given chord attempt.
- **Hard constraints:** only frets 1–3 are physically reachable; no string can be pressed at two frets simultaneously; open (unfretted) strings are always available.
- **Objective:** minimize harmonic distance between the requested chord and the closest voicing achievable within the constraint set.

### 4.2 Cost function design

Not all missing notes are equal:

| Omission | Relative cost | Rationale |
|---|---|---|
| Dropped 5th | Low | Frequently omitted in real guitar voicings without perceptual loss |
| Dropped root (when present elsewhere) | Low–medium | Acceptable if root is implied by bass context |
| Dropped 3rd | High | Determines major/minor quality — omitting it changes the chord's identity |
| Wrong bass note | High | Audibly wrong in a way listeners immediately notice |
| Substituted extension (e.g. 7th for 9th) | Medium | Acceptable approximation |

Cost weights were set with input from a guitarist collaborator rather than derived purely algorithmically, since perceptual harmonic importance doesn't map cleanly to music-theoretic distance metrics alone.

### 4.3 Search approach

- Enumerate reachable voicings under the hard constraints.
- Score each with the weighted cost function.
- Return the minimum-cost voicing; on ties, prefer voicings requiring fewer simultaneous actuator changes from the previous chord (reduces mechanical wear and timing risk).
- This is a small, bounded search space (at most 2^18 raw combinations, heavily pruned by string/fret physical constraints), so brute-force with pruning is computationally sufficient — no need for approximate or learned methods.

### 4.4 Tooling

- **Python** for the solver itself.
- **music21** for chord parsing, interval analysis, and validating that a candidate voicing is theoretically sound.
- **Serial protocol** to hand the resolved voicing (a simple fret/string activation map) to the Arduino Mega.

---

## 5. Mechanical Architecture

### 5.1 Fretting subsystem

**Core mechanism:** bell crank lever per string per fret station (18 total).

- Finger arm (pivot → tip): 20mm
- Solenoid arm (pivot → plunger pad): 50mm
- Ratio: 2.5:1 (force × 2.5, travel ÷ 2.5)
- This lets a modest-force solenoid produce sufficient string pressure while operating in the last few mm of its stroke, where push solenoids are strongest (force falls off sharply with air gap).

**Packing solution:** string pitch at press points (~8.7–9.1mm) is far narrower than a solenoid body (~18–25mm). Levers are split across two pivot shafts per fret station, staggered longitudinally, so same-tier neighbors are spaced at roughly 2× string pitch — enough clearance for solenoid-end geometry. (An earlier layout attempt used a single-shaft monotonic height staircase; this was rejected because taller levers physically blocked shorter neighbors' top sections before assembly could even begin.)

**Force target:** ≥6–8N at the string, validated empirically with a single-string test rig before full assembly. Nylon strings require roughly 3–6N to fret cleanly; the margin covers strum disturbance and mechanical compliance losses.

**Fret geometry (650mm scale reference):**

| Fret | Distance from nut | String pitch at press point |
|---|---|---|
| 1 | 36.5mm | ~8.7mm |
| 2 | 70.9mm | ~8.9mm |
| 3 | 103.4mm | ~9.1mm |

Actual values must be measured on the specific instrument used.

### 5.2 Strumming subsystem

- 6 independent servos, one per string.
- Driven from a PCA9685 16-channel PWM driver (keeps servo PWM off the Arduino's own timers, which are needed for solenoid kick-and-hold control).
- Each servo carries a thin, flexible plectrum rather than a rigid pick — this makes exact strum depth non-critical, since the plectrum flexes over the string rather than requiring precise contact geometry.
- Mechanical hard stops define rotation endpoints independently of firmware, as a safety measure against a servo commanding full travel into the guitar body.
- Servos are staggered across two rows to handle string pitch near the soundhole, similar in spirit to the fretting subsystem's tiering.

### 5.3 Structural frame

- Welded steel square tube (20×20×2mm), forming a closed loop anchored at both the headstock end and the body end, so actuator reaction forces do not deflect the rig.
- The guitar sits in a non-clamping cradle rather than being fixed rigidly to the instrument — the instrument itself is not modified or stressed.

### 5.4 Cradle (universal / adjustable)

Only the cradle needs to generalize across different guitars; the fretting and strumming modules are built for one specific instrument's geometry.

- **Five adjustment points using M10 screws:**
  - 3 height screws — one directly beneath the fretting station (critical: an offset here creates a moment that lifts the body end when solenoids fire), two under the lower bout.
  - 2 lateral screws — opposing, at the waist, for sideways position and yaw.
- Standard M10 hex nuts captured in printed hex pockets (never printed threads — they strip under repeated adjustment).
- Jam nuts on every screw to prevent loosening under repeated solenoid actuation.
- Swivel pads with felt/cork lining at every contact point, free to tilt several degrees to sit flat on the guitar's curved surfaces without denting the finish.
- The nut datum (reference point for all 18 finger positions) is a fixed, non-adjustable hard stop — if this axis moved, no finger position would remain repeatable.

---

## 6. Electrical Architecture

### 6.1 Fretting drive (per channel, ×18)

- 12V push solenoid, ~4mmN
- IRLZ44N logic-level MOSFET (switches with a 5V gate signal directly from the Arduino)
- 1N4007 flyback diode across the solenoid, reverse-biased, to absorb the inductive spike on switch-off
- 220Ω gate resistor (protects the Arduino pin from inrush)
- 10kΩ gate pulldown resistor (keeps the MOSFET off during boot/reset before the pin is configured as output)

### 6.2 Strumming drive (×6)

- PCA9685 16-channel PWM driver, I2C-controlled from the Arduino Mega
- Standard hobby servos

### 6.3 Power

- Dedicated 12V 10A regulated SMPS for all actuators — never shared with the Arduino's own supply
- Common ground between the actuator supply and the Arduino
- 4700µF bulk capacitor across the 12V rail to absorb inrush when multiple solenoids fire simultaneously
- Small fuse (sized to solenoid rated current) on the 12V line as wiring-fault protection

### 6.4 Control

- Arduino Mega 2560 (54 I/O pins comfortably covers 18 solenoid channels + I2C for the PCA9685)
- Non-blocking millis()-based sequencer — avoids delay()-driven timing, which would stall other channels during a fret or strum event

---

## 7. Firmware Behavior

### 7.1 Kick-and-hold current profile (per solenoid channel)

Cheap solenoids are typically rated for only 10–25% continuous duty. Holding a fretted chord is a sustained-duty operation, so:

- Full 12V for ~30–40ms on activation (fast, strong initial pull, closes the air gap)
- Drop to ~25–30% PWM duty to hold position without exceeding the coil's thermal rating

This single firmware behavior is what prevents the "eating through actuators" failure mode observed with the servo-based v1 and would recur with solenoids if run at 100% duty continuously.

### 7.2 Latency compensation

Because a solenoid takes 10–20ms to physically move, fret events are scheduled roughly 40ms ahead of their corresponding strum event in the sequencer's timeline. Without this offset, the strum would occur before the string is fully pressed.

### 7.3 Assistive mode

Bypasses the sequencer's timed playback entirely. A button press or touchscreen tap sends a single resolved chord voicing directly to the actuator layer. This is the mode that gives the AI solver direct practical value: a user who cannot fret strings (arthritis, injury, limited grip strength) triggers a complete chord in one input.

### 7.4 Teaching mode

Loops a chord progression at reduced tempo, using the same actuator layer as normal playback. Because the actuators are physically located at the real fret positions, a learner observing the machine sees exactly which fret and which string each finger belongs on — using real acoustic sound rather than an app-generated sample.

---

## 8. Applications / Benefits

1. **Assistive access to music-making** — removes the fretting barrier (not the strumming barrier) for users with limited hand mobility, applicable to rehabilitation and music therapy contexts as well as general use.
2. **Guitar teaching support** — physical, repeatable, tempo-adjustable demonstration of chord shapes, useful where access to a human instructor is limited.
3. **Standalone chord-simplification software** — the AI voicing solver has value independent of the physical hardware, since it can convert any song into an open-chord-only version for beginner guitarists.
4. **Demonstration of local engineering capability** — shows that precise electromechanical actuation combined with AI-driven search can be built from low-cost, locally available components, with transferable value to other assistive devices and automation projects.

---

## 9. Technology Stack Summary

| Category | Technology |
|---|---|
| AI / solver | Python, constraint-satisfaction search, music21 |
| Embedded control | Arduino Mega 2560, C/C++, non-blocking millis() sequencer |
| PWM / servo driver | PCA9685 |
| Fretting actuation | 12V push solenoids (~4mmN), bell crank levers, IRLZ44N MOSFETs, 1N4007 diodes |
| Strumming actuation | Standard hobby servos, flexible plectrum |
| Power | 12V 10A SMPS, 4700µF bulk capacitor, fused supply line |
| Mechanical structure | 20×20×2mm welded steel square tube frame |
| Cradle | M10 screw-adjustable, captured hex nuts, swivel pads, felt/cork lining |
| Instrument | Nylon-string classical guitar (low fretting force, low action) |
| Communication | Serial link between host PC (solver) and Arduino Mega (sequencer) |

---

## 10. Known Constraints and Design Decisions

- **Why nylon-string classical guitar:** fretting force requirement (3–6N) is roughly a third of steel-string acoustic requirements, directly reducing solenoid force and clamp-strength demands.
- **Why bell crank levers instead of direct-mount solenoids:** solves both the packing problem (solenoid OD vs. string pitch) and the force problem (mechanical advantage plus operating in the solenoid's highest-force stroke region) simultaneously.
- **Why kick-and-hold rather than constant drive:** prevents thermal failure under sustained chord holds, which is a duty-cycle limitation of the solenoids themselves, not a firmware inconvenience.
- **Why the cradle is the only universal module:** the fretting and strumming assemblies are dimensioned to one specific instrument's geometry (scale length, string spacing, neck profile); only the mounting/registration system needs to generalize across different guitars.
- **Why AI is load-bearing rather than decorative:** the 3-fret mechanical limit makes most real chord voicings physically unplayable without a translation layer — the solver isn't an add-on feature, it's the reason the machine can play real songs at all.

---

## 11. Open Items / Not Yet Finalized

- Online chord-sheet lookup API integration (bonus feature, not core path) — specific API/service not yet locked in.
- Exact per-fret bell crank geometry for frets 2 and 3 (currently only fret 1's lever geometry has been modeled; fan offset and pivot spacing must be recomputed per fret's actual string pitch).
- Final tiering/staggering layout for the fretting bank, following rejection of the single-shaft monotonic-height arrangement.
- Assistive-mode input hardware (button layout, enclosure) — designed but not yet built.
