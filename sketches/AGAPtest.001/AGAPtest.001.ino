#include <Servo.h>

// Create 6 servo objects
Servo servo1;
Servo servo2;
Servo servo3;
Servo servo4;
Servo servo5;
Servo servo6;

void setup() {
  // Attach each servo to its pin
  servo1.attach(2);
  servo2.attach(3);
  servo3.attach(4);
  servo4.attach(5);
  servo5.attach(6);
  servo6.attach(7);

  // Set all servos to 85 degrees
  servo1.write(92);
  servo2.write(79);
  servo3.write(75);
  servo4.write(78);
  servo5.write(101);
  servo6.write(85);

  delay(1000); // Allow servos to reach position
}

void loop() {
  // Move all servos to 80 degrees
  // Move all servos to 100 degrees
  servo1.write(100);
  delay(1000);
  servo1.write(80);
  delay(1000);

  servo2.write(100);
  delay(1000);
  servo2.write(80);
  delay(1000);

  servo3.write(50);
  delay(1000);
  servo3.write(73);
  delay(1000);

  servo4.write(100);
  delay(1000);
  servo4.write(80);
  delay(1000);

  servo5.write(100);
  delay(1000);
  servo5.write(80);
  delay(1000);

  servo6.write(100);
  delay(1000);
  servo6.write(80);
  delay(1000);
  // servo2.write(100);
  // servo3.write(100);
  // servo4.write(100);
  // servo5.write(100);
  // servo6.write(100);

  delay(1000);
}
