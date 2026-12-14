#include <Servo.h>

const byte COUNT = 6;

// ============================================================
// CORRECTED HARDWARE MAP
//
// Index:           0   1   2   3   4   5
// Guitar string:   1   2   3   4   5   6
// Standard tuning: e   B   G   D   A   E
//                  high              low
// ============================================================

const byte PINS[COUNT] = {2, 3, 4, 5, 6, 7};

// Your calibrated angles, kept with their original pins.
const int POSITION_A[COUNT] = {92, 79, 75, 78, 101, 85};
const int POSITION_B[COUNT] = {75, 97, 56, 93, 85, 100};

const bool START_AT_A[COUNT] = {
  true, true, true, true, true, true
};

// ============================================================
// TEMPO
// 100 BPM = 300 ms per eighth note.
// Lower BPM for slower picking.
// ============================================================

const unsigned int BPM = 60;

static_assert(
    BPM > 0 && BPM <= 300,
    "Use BPM from 1 to 300"
);

const unsigned long EIGHTH_MS = 30000UL / BPM;

// ============================================================
// SEQUENCES
//
// {guitar string number, duration in eighth notes}
//
// String 0 = rest.
// Duration 1 = 300 ms at 100 BPM.
// Duration 2 = 600 ms.
// Duration 4 = 1200 ms.
//
// String numbers are independent of servo array indices.
// ============================================================

struct Note {
  byte stringNumber;
  byte duration;
};

// Original 16-bar tune — command R.
const Note TUNE[] = {
  // Phrase A

  // Bar 1
  {6,1}, {3,1}, {2,1}, {1,1},
  {4,1}, {3,1}, {2,1}, {3,1},

  // Bar 2
  {5,1}, {3,1}, {2,1}, {1,1},
  {4,1}, {2,1}, {3,1}, {2,1},

  // Bar 3
  {6,1}, {3,1}, {1,2},
  {4,1}, {3,1}, {2,2},

  // Bar 4
  {5,1}, {3,1}, {2,1}, {3,1},
  {6,2}, {0,2},

  // Phrase B

  // Bar 5
  {6,1}, {2,1}, {1,1}, {2,1},
  {4,1}, {3,1}, {2,1}, {1,1},

  // Bar 6
  {5,1}, {3,1}, {2,1}, {1,1},
  {4,1}, {1,1}, {2,1}, {3,1},

  // Bar 7
  {6,1}, {3,1}, {2,1}, {1,1},
  {2,1}, {3,1}, {4,1}, {3,1},

  // Bar 8
  {5,1}, {2,1}, {1,2},
  {6,2}, {0,2},

  // Phrase C

  // Bar 9
  {6,2}, {3,1}, {2,1},
  {1,2}, {2,1}, {3,1},

  // Bar 10
  {5,2}, {3,1}, {2,1},
  {1,1}, {2,1}, {4,2},

  // Bar 11
  {6,1}, {3,1}, {2,2},
  {4,1}, {3,1}, {1,2},

  // Bar 12
  {5,1}, {3,1}, {2,1}, {1,1},
  {3,2}, {0,2},

  // Phrase D

  // Bar 13
  {6,1}, {3,1}, {2,1}, {1,1},
  {4,1}, {3,1}, {2,1}, {3,1},

  // Bar 14
  {5,1}, {3,1}, {1,1}, {2,1},
  {4,1}, {3,1}, {2,1}, {1,1},

  // Bar 15
  {6,1}, {1,1}, {2,1}, {3,1},
  {4,1}, {3,1}, {2,1}, {3,1},

  // Bar 16
  {6,1}, {3,1}, {2,1}, {1,1},
  {6,4}
};

const unsigned int TUNE_LENGTH =
    sizeof(TUNE) / sizeof(TUNE[0]);

// New sequence — command N.
// Low E -> G -> B -> high E -> B -> G.
const Note NEW_TUNE[] = {
  {6,1},
  {3,1},
  {2,1},
  {1,1},
  {2,1},
  {3,1}
};

const unsigned int NEW_TUNE_LENGTH =
    sizeof(NEW_TUNE) / sizeof(NEW_TUNE[0]);

// ============================================================
// STATE
// ============================================================

Servo motors[COUNT];

// Tracks last commanded side, not measured physical position.
bool commandedA[COUNT];

bool tuneRunning = false;
bool useNewTune = false;

unsigned int noteIndex = 0;
unsigned long noteStartedAt = 0;
unsigned long noteDurationMs = 0;

// ============================================================
// PLUCK
// Each call immediately toggles the selected servo A <-> B.
// No movement cooldown.
// ============================================================

void pluck(byte stringNumber) {
  if (stringNumber < 1 || stringNumber > 6) {
    return;
  }

  // Corrected mapping:
  // String 1 -> index 0, string 6 -> index 5.
  byte index = 6 - stringNumber;

  commandedA[index] = !commandedA[index];

  motors[index].write(
      commandedA[index]
          ? POSITION_A[index]
          : POSITION_B[index]
  );
}

// ============================================================
// SEQUENCE PLAYER
// ============================================================

void playNextNote() {
  const Note &note = useNewTune
      ? NEW_TUNE[noteIndex]
      : TUNE[noteIndex];

  if (note.stringNumber != 0) {
    pluck(note.stringNumber);
  }

  noteDurationMs = EIGHTH_MS * note.duration;

  unsigned int length = useNewTune
      ? NEW_TUNE_LENGTH
      : TUNE_LENGTH;

  noteIndex++;

  // Both sequences repeat until stopped.
  if (noteIndex >= length) {
    noteIndex = 0;
  }
}

void startTune(bool newSequence) {
  useNewTune = newSequence;
  noteIndex = 0;
  tuneRunning = true;
  noteStartedAt = millis();

  playNextNote();
}

void updateTune() {
  if (!tuneRunning) {
    return;
  }

  unsigned long now = millis();
  unsigned long elapsed = now - noteStartedAt;

  if (elapsed >= noteDurationMs) {
    // Keep small timing variations from accumulating.
    // Avoid rapid catch-up notes after a large delay.
    if (elapsed - noteDurationMs >= EIGHTH_MS) {
      noteStartedAt = now;
    } else {
      noteStartedAt += noteDurationMs;
    }

    playNextNote();
  }
}

void printStates() {
  for (byte i = 0; i < COUNT; i++) {
    Serial.print(F("String "));
    Serial.print(6 - i);

    Serial.print(F(" | Pin "));
    Serial.print(PINS[i]);

    Serial.print(F(" | Commanded "));
    Serial.println(commandedA[i] ? F("A") : F("B"));
  }
}

// ============================================================
// SERIAL COMMANDS
//
// R   = original 16-bar tune
// N   = new Low E, G, B, high E, B, G sequence
// S   = stop future notes
// 1-6 = stop sequence and pluck that string
// ?   = show commanded positions
//
// Send single-letter commands, not whole words.
// ============================================================

void handleSerial() {
  while (Serial.available() > 0) {
    char command = Serial.read();

    if (command >= 'a' && command <= 'z') {
      command -= ('a' - 'A');
    }

    if (command == 'R') {
      startTune(false);

    } else if (command == 'N') {
      startTune(true);

    } else if (command == 'S') {
      tuneRunning = false;

    } else if (command >= '1' && command <= '6') {
      tuneRunning = false;
      pluck(command - '0');

    } else if (command == '?') {
      printStates();
    }
  }
}

// ============================================================
// STARTUP
// ============================================================

void setup() {
  Serial.begin(115200);

  // Validate angles before enabling servos.
  for (byte i = 0; i < COUNT; i++) {
    if (POSITION_A[i] < 0 || POSITION_A[i] > 180 ||
        POSITION_B[i] < 0 || POSITION_B[i] > 180 ||
        POSITION_A[i] == POSITION_B[i]) {
      Serial.println(F("Fix invalid calibration angles."));
      while (true) {}
    }
  }

  for (byte i = 0; i < COUNT; i++) {
    commandedA[i] = START_AT_A[i];

    motors[i].write(
        commandedA[i] ? POSITION_A[i] : POSITION_B[i]
    );

    motors[i].attach(PINS[i]);
  }

  Serial.println(F("R=original tune, N=new sequence, S=stop"));
  Serial.println(F("1-6=test string, ?=commanded positions"));
}

void loop() {
  handleSerial();
  updateTune();
}
