#include <Servo.h>

const int numStrings = 6; // Number of strings
const int numMotors = 18;
const int stringPins[numStrings] = {2, 3, 4, 5, 6, 7};
const int stringPinsII[numMotors] = {8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25}; // Digital pins connected to each servo
Servo strings[numStrings]; // Array to hold servo objects
Servo motors[numMotors];

// Function prototypes
void pluckString(int stringIndex);
void pluckStringRight(int stringIndex);
void pluckStringLeft(int stringIndex);

void setup() {
  for (int i = 0; i < numStrings; i++) {
    strings[i].attach(stringPins[i]); // Attach each servo to its respective pin
    strings[i].write(95); // Set initial position to 90 degrees (center position)
  }
  for (int i = 0; i < numMotors; i++) {
    motors[i].attach(stringPinsII[i]); // Attach each servo to its respective pin
    motors[i].write(95); // Set initial position to 90 degrees (center position)
  }
  delay(1000);
}

void loop() {
  // "Happy Birthday" melody notes
  int notes[][24] = {
    {3,3,3,3,2,2,3,3,3,3,2,2,3,3,1,1,2,2,3,1,1,1,2,2},
    {0,0,2,0,1,0,0,0,2,0,3,1,0,0,3,0,1,0,2,1,1,0,1,3}
  }; //upper row is string lower row is chords

  // note durations: 4 = quarter note, 8 = eighth note, etc.
  int noteDurations[] = {4, 4, 8, 8, 4, 2, 4, 4, 8, 8, 4, 2,
                         4, 4, 8, 8, 4, 2, 4, 4, 4, 4, 4, 4};


  for (int thisNote = 0; thisNote < 24; thisNote++) {

    // calculate note duration
    int noteDuration = 1000 / noteDurations[thisNote];
    int s = notes[0][thisNote];
    int c = notes[1][thisNote]+6;
    if (c >= 7 && c < numMotors){
      motors[c].write(95);
      delay(noteDuration);
      motors[c].write(140);
      pluckString(s);
      delay(noteDuration);
    }
    else {
      pluckString(s);
      delay(noteDuration);
    }
  }
}

void pluckString(int stringIndex) {
  if (stringIndex >= 0 && stringIndex < numStrings) {
    int servoPosition = strings[stringIndex].read(); // Get current servo position

    if (servoPosition == 105) {
      pluckStringRight(stringIndex);
    } else {
      pluckStringLeft(stringIndex);
    }
  }
}

void pluckStringRight(int stringIndex) {
  strings[stringIndex].write(145); // Move to pluck position
  delay(100); // Delay for plucking action (adjust as needed)
}

void pluckStringLeft(int stringIndex) {
  strings[stringIndex].write(105); // Move to pluck position
  delay(100); // Delay for plucking action (adjust as needed)
}
