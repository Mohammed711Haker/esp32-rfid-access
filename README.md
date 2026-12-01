# IoT Course Projects (ESP32)

This repository holds the ESP32 projects for the IoT course:

| Folder | Project | Where it was run |
|---|---|---|
| [`src/`](src) + [`wokwi/`](wokwi) | ESP32 RFID access system (MFRC522, LEDs, buzzer) | Wokwi simulator and real hardware |
| [`smart-door/`](smart-door) | Smart Door: QR code + face recognition (FastAPI, OpenCV, ESP32 servo, Blynk) | See its README |

---

# 1. ESP32 RFID Access System

An IoT course project simulated in Wokwi: an ESP32 reads an RFID card (MFRC522) and compares its UID with one authorized UID.

- Authorized card: green LED on and a short 2000 Hz beep.
- Unauthorized card: red LED on, no sound.
- The UID and the result are printed to the serial monitor (115200 baud).

Wokwi project (name: CARD): https://wokwi.com/projects/479548255700762625

## Pins

| Part | ESP32 pin |
|---|---|
| MFRC522 SDA (SS) | GPIO 5 |
| MFRC522 SCK | GPIO 18 |
| MFRC522 MISO | GPIO 19 |
| MFRC522 MOSI | GPIO 23 |
| MFRC522 RST | GPIO 22 |
| Green LED (via 220 Ω) | GPIO 25 |
| Red LED (via 220 Ω) | GPIO 27 |
| Buzzer | GPIO 26 |

The MFRC522 is powered from 3.3 V.

## Files

- `src/sketch.ino` - the Arduino code.
- `wokwi/diagram.json` - the circuit (open it in Wokwi).
- `wokwi/libraries.txt` - library list for Wokwi (`MFRC522`).

## Run

Open the Wokwi link above, press Play, then click the RFID card in the simulation. Change `authorizedUID` in the code to your own card's UID.

## Status

Tested in the Wokwi simulator and also run on real hardware.
