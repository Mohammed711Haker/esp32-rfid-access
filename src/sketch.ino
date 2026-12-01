#include <SPI.h>
#include <MFRC522.h>

// RFID pins
#define SS_PIN    5
#define RST_PIN   22
#define SCK_PIN   18
#define MISO_PIN  19
#define MOSI_PIN  23

// Output pins
#define GREEN_LED 25
#define RED_LED   27
#define BUZZER    26

// RFID reader
MFRC522 rfid(SS_PIN, RST_PIN);

// Authorized card UID
// Example UID: 01:02:03:04
byte authorizedUID[] = {
  0x01, 0x02, 0x03, 0x04
};

void setup() {
  Serial.begin(115200);

  // Configure output pins
  pinMode(GREEN_LED, OUTPUT);
  pinMode(RED_LED, OUTPUT);
  pinMode(BUZZER, OUTPUT);

  // Initial state
  digitalWrite(GREEN_LED, LOW);
  digitalWrite(RED_LED, LOW);
  digitalWrite(BUZZER, LOW);

  // Initialize SPI
  SPI.begin(SCK_PIN, MISO_PIN, MOSI_PIN, SS_PIN);

  // Initialize RFID
  rfid.PCD_Init();

  Serial.println("================================");
  Serial.println("   ESP32 RFID ACCESS SYSTEM");
  Serial.println("================================");
  Serial.println("System ready!");
  Serial.println("Scan your RFID card...");
}

void loop() {

  // Check for a new card
  if (!rfid.PICC_IsNewCardPresent()) {
    return;
  }

  // Read card UID
  if (!rfid.PICC_ReadCardSerial()) {
    return;
  }

  // Display UID
  Serial.print("Card UID: ");

  for (byte i = 0; i < rfid.uid.size; i++) {
    Serial.print(rfid.uid.uidByte[i] < 0x10 ? "0" : "");
    Serial.print(rfid.uid.uidByte[i], HEX);
    Serial.print(" ");
  }

  Serial.println();

  // Check authorization
  bool authorized = (rfid.uid.size == sizeof(authorizedUID));

  if (authorized) {
    for (byte i = 0; i < rfid.uid.size; i++) {
      if (rfid.uid.uidByte[i] != authorizedUID[i]) {
        authorized = false;
        break;
      }
    }
  }

  if (authorized) {

    Serial.println("ACCESS GRANTED!");

    digitalWrite(GREEN_LED, HIGH);
    digitalWrite(RED_LED, LOW);

    // Buzzer beep
    tone(BUZZER, 2000, 250);

    delay(1500);

    digitalWrite(GREEN_LED, LOW);

  } else {

    Serial.println("ACCESS DENIED!");

    digitalWrite(GREEN_LED, LOW);
    digitalWrite(RED_LED, HIGH);

    // No buzzer for unauthorized cards
    noTone(BUZZER);

    delay(1500);

    digitalWrite(RED_LED, LOW);
  }

  // Stop communication with card
  rfid.PICC_HaltA();
  rfid.PCD_StopCrypto1();

  Serial.println("Scan another card...");
  Serial.println("--------------------------------");
}
