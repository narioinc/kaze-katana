---
title: BOOT & RST Buttons
sidebar_position: 1
---

The top lid of the Kaze-Katana enclosure includes two precision-aligned, softened **12.5 mm print-in-place cantilever flexure buttons** positioned directly over the ESP32-S3-DevKitC's tactile `BOOT` and `RST` switches.

## `BOOT` Button (`GPIO 0`, Active-Low)

The `BOOT` button is interrupt-driven (0% CPU when idle) and serves three distinct functions:

| Action | Behavior | LED Cue |
| :--- | :--- | :--- |
| **Short press (while in Deep Sleep)** | Wakes Kaze-Katana from Auto Deep Sleep (`ext0` RTC wakeup) | Amber blink → Green |
| **Short press (while awake)** | Registers user activity and resets the 5-minute auto-sleep idle timer | — |
| **Hold for 3 seconds** | Erases saved Wi-Fi credentials from NVS and reboots into `Kaze-Katana-Setup` AP mode | **Fast Red blink** → **Solid Blue** |
| **Hold `BOOT` + tap `RST`** | Forces ESP32-S3 ROM USB Download Mode (manual WebSerial flashing fallback) | LED off |

## `RST` Button (`EN` Pin)

- Pressing **`RST`** performs an immediate hardware reset of the ESP32-S3.
- Useful if you want to reboot cleanly without flipping the main power switch, or in combination with `BOOT` to enter USB flashing mode.
