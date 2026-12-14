#include <Servo.h>

const int numStrings = 6; // Number of strings
const int stringPins[numStrings] = {2, 3, 4, 5, 6, 7}; // Digital pins connected to each servo
Servo strings[numStrings]; // Array to hold servo objects

int pluckPattern[] = {1, 3, 5, 4, 6, 5, 4, 3}; // Array to hold plucking pattern

void setup() {
  for (int i = 0; i < numStrings; i++) {
    strings[i].attach(stringPins[i]); // Attach each servo to its respective pin
    strings[i].write(90); // Set initial position to 90 degrees (center position)
  }
}

void loop() {
  for (int i = 0; i < sizeof(pluckPattern) / sizeof(pluckPattern[0]); i++) {
    int stringIndex = pluckPattern[i] - 1; // Subtract 1 to convert from 1-based to 0-based index
    pluckString(stringIndex);
    delay(500); // Delay between plucking each string (adjust as needed)
  }
}

void pluckString(int stringIndex) {
  int servoPosition = strings[stringIndex].read(); // Get current servo position

  if (servoPosition == 90) {
    pluckStringRight(stringIndex);
  } else {
    pluckStringLeft(stringIndex);
  }
}

void pluckStringRight(int stringIndex) {
  strings[stringIndex].write(70); // Move to pluck position
  delay(100); // Delay for plucking action (adjust as needed)

}

void pluckStringLeft(int stringIndex) {
  strings[stringIndex].write(90); // Move to pluck position
  delay(100); // Delay for plucking action (adjust as needed)

}
