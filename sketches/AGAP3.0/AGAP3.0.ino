#include <Servo.h>
#include <ctype.h>
#include <string.h>

const byte COUNT = 6;

// ============================================================
// CORRECTED HARDWARE MAP
//
// Index:           0   1   2   3   4   5
// Guitar string:   6   5   4   3   2   1
// Standard tuning: E   A   D   G   B   e
//                  low               high
// ============================================================

const byte PINS[COUNT] = {2, 3, 4, 5, 6, 7};

// Entries correspond to strings 1 through 6; values are servo indices.
// Preserves the ACTUAL behavior of the supplied sketch.
const byte STRING_TO_SERVO[COUNT] = {5, 4, 3, 2, 1, 0};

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

const unsigned int BPM = 180;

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
  // String 1 -> index 5 (pin 7), string 6 -> index 0 (pin 2).
  byte index = STRING_TO_SERVO[stringNumber - 1];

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
  for (byte s = 1; s <= COUNT; s++) {
    byte i = STRING_TO_SERVO[s - 1];
    Serial.print(F("String ")); Serial.print(s);
    Serial.print(F(" | Pin ")); Serial.print(PINS[i]);
    Serial.print(F(" | Commanded "));
    Serial.println(commandedA[i] ? F("A") : F("B"));
  }
}

// ============================================================
// FRETTING: edit ONLY the pin column to match your wiring.
// Each pin 8-17 must appear exactly once. String 1 = high e.
// User-mapped wiring; fret 1 is on strings 5 and 6.
// ============================================================
struct FretPosition {
  byte stringNumber;
  byte fret;
  byte pin;
};

const FretPosition FRET_MAP[] = {
  // string, fret, pin
  {1, 3,  8},
  {5, 3,  9},
  {2, 3, 10},
  {3, 2, 11},
  {5, 2, 12},
  {2, 2, 13},
  {4, 2, 14},
  {6, 2, 15},
  {6, 1, 16},
  {5, 1, 17}
};
const byte SOLENOID_COUNT = sizeof(FRET_MAP) / sizeof(FRET_MAP[0]);
const unsigned long MAX_ON_MS = 1000;
// Tune this after testing one real fret/pluck. Not a measured value.
const unsigned long FRET_SETTLE_MS = 150;
static_assert(FRET_SETTLE_MS < MAX_ON_MS, "Settle time must be below cutoff");

bool solenoidOn[SOLENOID_COUNT] = {};
unsigned long onStarted[SOLENOID_COUNT] = {};
bool pendingPluck = false;
byte pendingString = 0;
int pendingPosition = -1; // -1 = open string
unsigned long pendingStarted = 0;
bool hardwareReady = false;
char commandBuffer[48];
byte commandLength = 0;
bool commandTooLong = false;

// Explicit whitelist: unsupported positions can never drive an output.
bool supportedPosition(int s, int f) {
  return (f == 1 && (s == 5 || s == 6)) ||
         (f == 2 && s >= 2 && s <= 6) ||
         (f == 3 && (s == 1 || s == 2 || s == 5));
}

int findPosition(int s, int f) {
  for (byte i = 0; i < SOLENOID_COUNT; i++) {
    if (FRET_MAP[i].stringNumber == s && FRET_MAP[i].fret == f) return i;
  }
  return -1;
}

int findPin(int pin) {
  for (byte i = 0; i < SOLENOID_COUNT; i++) {
    if (FRET_MAP[i].pin == pin) return i;
  }
  return -1;
}

void stopSolenoid(byte i) {
  digitalWrite(FRET_MAP[i].pin, LOW);
  solenoidOn[i] = false;
  if (pendingPluck && pendingPosition == i) pendingPluck = false;
}

void releaseString(byte s, int except = -1) {
  for (byte i = 0; i < SOLENOID_COUNT; i++) {
    if (FRET_MAP[i].stringNumber == s && i != except) stopSolenoid(i);
  }
}

void stopEverything() {
  tuneRunning = false;
  pendingPluck = false;
  for (byte i = 0; i < SOLENOID_COUNT; i++) stopSolenoid(i);
}

void startSolenoid(byte i) {
  // Never press two frets on the same string.
  releaseString(FRET_MAP[i].stringNumber, i);
  if (solenoidOn[i]) {
    Serial.println(F("Already ON; cutoff timer not extended"));
    return;
  }
  onStarted[i] = millis();
  digitalWrite(FRET_MAP[i].pin, HIGH);
  solenoidOn[i] = true;
  Serial.print(F("ON: pin ")); Serial.println(FRET_MAP[i].pin);
}

void updateSolenoids() {
  unsigned long now = millis();
  for (byte i = 0; i < SOLENOID_COUNT; i++) {
    if (solenoidOn[i] && now - onStarted[i] >= MAX_ON_MS) {
      stopSolenoid(i);
      Serial.print(F("OFF: timeout, pin ")); Serial.println(FRET_MAP[i].pin);
    }
  }
}

void updatePendingPluck() {
  if (!pendingPluck || millis() - pendingStarted < FRET_SETTLE_MS) return;
  pendingPluck = false;
  if (pendingPosition >= 0 && !solenoidOn[pendingPosition]) return;
  pluck(pendingString);
  Serial.print(F("Plucked string ")); Serial.println(pendingString);
}

void printMap() {
  printStates();
  for (byte i = 0; i < SOLENOID_COUNT; i++) {
    Serial.print(F("String ")); Serial.print(FRET_MAP[i].stringNumber);
    Serial.print(F(" fret ")); Serial.print(FRET_MAP[i].fret);
    Serial.print(F(" -> pin ")); Serial.print(FRET_MAP[i].pin);
    Serial.println(solenoidOn[i] ? F(" ON") : F(" OFF"));
  }
}

void printHelp() {
  Serial.println(F("115200 baud; Newline or Both NL & CR; one command per line"));
  Serial.println(F("on 8 / off 8: raw pin test (8-17); off or S: stop ALL"));
  Serial.println(F("fret 1 3: press only; play 1 3: press, wait, pluck"));
  Serial.println(F("fret 1 0: release string; play 1 0: release, wait, pluck"));
  Serial.println(F("pluck 1 or 1-6: pluck with current fret state"));
  Serial.println(F("R / N: original OPEN-string sequences; ? or map: state"));
  Serial.println(F("Valid frets: F1=S5,S6; F2=S2,S3,S4,S5,S6; F3=S1,S2,S5"));
  Serial.println(F("Every solenoid cuts off after 1000 ms; help: commands"));
}

// Full-token numeric validation; rejects negatives, decimals, junk,
// overlarge numbers, missing arguments and extra arguments.
bool parseNumber(const char *token, int &value) {
  if (!token || !*token || strlen(token) > 2) return false;
  value = 0;
  while (*token) {
    if (*token < '0' || *token > '9') return false;
    value = value * 10 + (*token++ - '0');
  }
  return true;
}

void invalidCommand() {
  Serial.println(F("Invalid command; no action. Type help"));
}

void handleCommand(char *input) {
  for (char *p = input; *p; p++) *p = tolower((unsigned char)*p);
  char *args[4];
  byte count = 0;
  char *token = strtok(input, " \t");
  while (token) {
    if (count == 4) { invalidCommand(); return; }
    args[count++] = token;
    token = strtok(NULL, " \t");
  }
  if (count == 0) return;
  const char *action = args[0];
  int a = 0, b = 0;

  if (count == 1) {
    if (!strcmp(action, "off") || !strcmp(action, "s")) {
      stopEverything(); Serial.println(F("Stopped; all solenoids OFF")); return;
    }
    if (!strcmp(action, "?") || !strcmp(action, "map")) { printMap(); return; }
    if (!strcmp(action, "help")) { printHelp(); return; }
    if (!strcmp(action, "r") || !strcmp(action, "n")) {
      stopEverything(); startTune(!strcmp(action, "n")); return;
    }
    if (parseNumber(action, a) && a >= 1 && a <= 6) {
      tuneRunning = false; pendingPluck = false; pluck(a); return;
    }
  }

  if (count == 2 && parseNumber(args[1], a)) {
    if (!strcmp(action, "pluck") && a >= 1 && a <= 6) {
      tuneRunning = false; pendingPluck = false; pluck(a); return;
    }
    if (!strcmp(action, "on") || !strcmp(action, "off")) {
      int index = findPin(a);
      if (index < 0) { invalidCommand(); return; }
      tuneRunning = false; pendingPluck = false;
      if (!strcmp(action, "on")) startSolenoid(index);
      else { stopSolenoid(index); Serial.print(F("OFF: pin ")); Serial.println(a); }
      return;
    }
  }

  if (count == 3 && (!strcmp(action, "fret") || !strcmp(action, "play")) &&
      parseNumber(args[1], a) && parseNumber(args[2], b)) {
    if (a < 1 || a > 6 || (b != 0 && !supportedPosition(a, b))) {
      Serial.println(F("Unsupported string/fret; no action. Type help")); return;
    }
    int index = b == 0 ? -1 : findPosition(a, b);
    if (b != 0 && index < 0) { invalidCommand(); return; }
    // Only change hardware AFTER the whole command is validated.
    tuneRunning = false; pendingPluck = false;
    if (b == 0) releaseString(a);
    else startSolenoid(index);
    if (!strcmp(action, "play")) {
      pendingString = a;
      pendingPosition = index;
      pendingStarted = millis();
      pendingPluck = true;
    }
    Serial.print(F("Selected string ")); Serial.print(a);
    Serial.print(F(" fret ")); Serial.println(b);
    return;
  }
  invalidCommand();
}

void handleSerial() {
  // One byte per loop, so timeout checks always get another turn.
  if (Serial.available() <= 0) return;
  int received = Serial.read();
  if (received == '\n' || received == '\r') {
    if (commandTooLong) Serial.println(F("Invalid/too long command; no action"));
    else {
      commandBuffer[commandLength] = '\0';
      handleCommand(commandBuffer);
    }
    commandLength = 0; commandTooLong = false;
  } else if (!commandTooLong) {
    if ((received < 32 && received != '\t') || received > 126 ||
        commandLength >= sizeof(commandBuffer) - 1) commandTooLong = true;
    else commandBuffer[commandLength++] = (char)received;
  }
}

bool validConfiguration() {
  bool ok = true;
  if (SOLENOID_COUNT != 10) {
    Serial.print(F("ERROR: expected 10 FRET_MAP rows, got "));
    Serial.println(SOLENOID_COUNT);
    ok = false;
  }
  for (byte i = 0; i < SOLENOID_COUNT; i++) {
    Serial.print(F("FRET_MAP row ")); Serial.print(i + 1);
    Serial.print(F(": string=")); Serial.print(FRET_MAP[i].stringNumber);
    Serial.print(F(" fret=")); Serial.print(FRET_MAP[i].fret);
    Serial.print(F(" pin=")); Serial.println(FRET_MAP[i].pin);
    if (FRET_MAP[i].pin < 8 || FRET_MAP[i].pin > 17) {
      Serial.println(F("  ERROR: pin must be 8-17")); ok = false;
    }
    if (!supportedPosition(FRET_MAP[i].stringNumber, FRET_MAP[i].fret)) {
      Serial.println(F("  ERROR: unsupported string/fret position")); ok = false;
    }
    for (byte j = 0; j < i; j++) {
      if (FRET_MAP[i].pin == FRET_MAP[j].pin) {
        Serial.print(F("  ERROR: duplicate pin, also in row "));
        Serial.println(j + 1); ok = false;
      }
      if (FRET_MAP[i].stringNumber == FRET_MAP[j].stringNumber &&
          FRET_MAP[i].fret == FRET_MAP[j].fret) {
        Serial.print(F("  ERROR: duplicate position, also in row "));
        Serial.println(j + 1); ok = false;
      }
    }
  }
  for (byte i = 0; i < COUNT; i++) {
    Serial.print(F("Servo index ")); Serial.print(i);
    Serial.print(F(": pin=")); Serial.print(PINS[i]);
    Serial.print(F(" A=")); Serial.print(POSITION_A[i]);
    Serial.print(F(" B=")); Serial.println(POSITION_B[i]);
    if (PINS[i] < 2 || PINS[i] > 7) {
      Serial.println(F("  ERROR: servo pin must be 2-7")); ok = false;
    }
    if (POSITION_A[i] < 0 || POSITION_A[i] > 180 ||
        POSITION_B[i] < 0 || POSITION_B[i] > 180) {
      Serial.println(F("  ERROR: angles must be 0-180")); ok = false;
    }
    if (POSITION_A[i] == POSITION_B[i]) {
      Serial.println(F("  ERROR: A and B angles are equal; no plucking travel")); ok = false;
    }
    Serial.print(F("STRING_TO_SERVO entry for string ")); Serial.print(i + 1);
    Serial.print(F(": index=")); Serial.println(STRING_TO_SERVO[i]);
    if (STRING_TO_SERVO[i] >= COUNT) {
      Serial.println(F("  ERROR: use servo INDEX 0-5, not pin or string number")); ok = false;
    }
    for (byte j = 0; j < i; j++) {
      if (PINS[i] == PINS[j]) {
        Serial.print(F("  ERROR: duplicate servo pin at index "));
        Serial.println(j); ok = false;
      }
      if (STRING_TO_SERVO[i] == STRING_TO_SERVO[j]) {
        Serial.print(F("  ERROR: servo index already assigned to string "));
        Serial.println(j + 1); ok = false;
      }
    }
  }
  Serial.println(ok ? F("Configuration OK") : F("Configuration FAILED; see ERROR lines above"));
  return ok;
}

void setup() {
  // Fixed physical output range; safe even if the editable map is invalid.
  for (byte pin = 8; pin <= 17; pin++) {
    digitalWrite(pin, LOW);
    pinMode(pin, OUTPUT);
  }
  Serial.begin(115200);
  if (!validConfiguration()) {
    Serial.println(F("CONFIG ERROR: check pin map/angles; outputs disabled"));
    return;
  }
  for (byte i = 0; i < COUNT; i++) {
    commandedA[i] = START_AT_A[i];
    motors[i].write(commandedA[i] ? POSITION_A[i] : POSITION_B[i]);
    motors[i].attach(PINS[i]);
  }
  hardwareReady = true;
  printHelp();
}

void loop() {
  if (!hardwareReady) return;
  updateSolenoids();
  handleSerial();
  updateSolenoids();
  updatePendingPluck();
  updateTune();
}
