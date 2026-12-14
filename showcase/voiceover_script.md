# AGAP showcase voiceover guide

The video is exactly five minutes. The hardware clips retain their original sound; the cards and software section are quiet. Record in a calm, natural voice. These lines are optional: the on-screen captions also carry the story.

| Time | Narration |
|---|---|
| 0:00–0:18 | This is AGAP, an automated guitar player built around a real guitar. The project combines a fret mechanism, servo picks, Arduino control, and software for choosing chords. |
| 0:18–0:28 | The basic idea is simple: choose a chord, calculate a playable fingering, press the required strings, and pluck the ones that should ring. |
| 0:28–1:22 | These clips are from an earlier prototype. We assembled the actuator parts, worked through the wiring, and repeatedly checked how the mechanism fitted against the guitar. That early work exposed the practical issues you only see once the hardware is in your hands: alignment, clearance, and the interaction between the strings and moving parts. |
| 1:22–1:42 | The design then evolved into the current bench build. A chord request goes to the controller. The search uses the fret positions actually installed in the build, and the controller sends commands to the fret actuators and servo picks. |
| 1:42–2:09 | Here is the pick assembly over the strings. Each servo position is part of the physical plucking mechanism, so the timing and angle matter as much as the software command. |
| 2:09–2:50 | These wider views show the guitar, electronics, laptop, and mounted mechanisms as one system. The controls have to account for both the electrical drive and the physical movement. |
| 2:50–3:34 | Along the neck are the installed fret actuators. The current design is a bench build, so the next meaningful hardware step is careful tuning and listening to the actual notes. A command acknowledgement alone does not prove a clean chord. |
| 3:34–3:42 | Now to the software. This section uses the AGAP simulator, with no physical guitar connected. |
| 3:42–4:10 | In AGAP Stage, I connect to the local bridge, choose A minor, and see the returned fingering on the fretboard diagram. I then switch to C and send a strum command. |
| 4:10–4:38 | The setlist accepts a chord progression and tempo. Here I run C, G, A minor, F in simulation, then use STOP to cancel playback and release the outputs. |
| 4:38–4:45 | The calibration page exposes individual actuator controls and status, which are useful during bench testing. |
| 4:45–5:00 | AGAP now has a working software path and a physical bench build. The remaining proof is measured tuning and an audible test of the guitar itself. |

## Recording notes

- Keep the labels **Earlier prototype**, **Current bench build**, and **Software simulation** as shown; they prevent the stages being confused.
- Leave short pauses during the guitar close-ups so the original camera audio can be heard.
- If you record narration, send a clean WAV or MP3. It can be mixed over the current video with the camera sound ducked beneath it.
