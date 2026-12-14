---
title: Hardware Overview
sidebar_position: 1
---

Kaze-Katana is built around off-the-shelf, inexpensive maker modules housed in a slim pocket-sized 3D-printed enclosure (`68.4 × 87.0 × 17.6 mm`).

## Bill of Materials (BOM)

| Component | Specification | Role |
| :--- | :--- | :--- |
| **Microcontroller** | **ESP32-S3-DevKitC-1** (16 MB Flash, dual USB-C, CH343 UART, WS2812B on GPIO 48) | USB-OTG Host + Wi-Fi + BLE-MIDI + Studio Web Server |
| **Battery** | **103048 LiPo** (`10 × 30 × 48 mm`, 3.7 V, ~1500 mAh) | Portable wireless power (~15–30 hrs runtime) |
| **Charger / Protection** | **TP4056 USB-C** module (with DW01A battery protection) | 5 V USB-C LiPo charging + over-discharge cutoff |
| **Power Switch** | **SPDT / SPST Panel Slide Switch** (flange mount, M2 screws) | Hard 0 µA physical power cutoff |
| **Enclosure Fasteners** | **4 × M2.5 × 8 mm DIN 912** Allen Socket Head Cap Screws | Secures top lid to base shell |
| **Optional Footswitch** | 6 × Momentary SPST stomp switches (normally open, active-low) | Hardwired channel / bank / tap-tempo pedalboard |

## Hardware Sections
- **[Buttons & Switches](/hardware/buttons-and-switches)** — `BOOT`, `RST`, SPDT power switch, and 6-button DIY GPIO footswitch
- **[LEDs & Visual Indicators](/hardware/leds-and-indicators)** — WS2812B RGB status colors & TP4056 charging LEDs
- **[Battery & Sleep Modes](/hardware/battery-and-power)** — LiPo charging, DFS, Wi-Fi modem sleep, BLE duty-cycling & Auto Deep Sleep
- **[3D-Printable Enclosure](/hardware/enclosure)** — Slim enclosure specs, print settings & assembly guide
