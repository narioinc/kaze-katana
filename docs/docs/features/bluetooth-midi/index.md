---
title: Bluetooth MIDI Pedals
sidebar_position: 5
---

Kaze-Katana includes a built-in **NimBLE Bluetooth MIDI Central** (`03B80E5A-EDE8-4B33-A751-6CE34EC4C700`) that automatically discovers and pairs with wireless MIDI foot controllers — no phone or app required while playing!

![Top Bar with Connected BLE-MIDI Pill](/img/screenshots/top-bar-ble.png)

## Tested & Supported Controllers

- **M-VAVE Chocolate / Chocolate 2 / Chocolate Plus**
- **Sonicake Pocket Control / Pocket Master**
- Any standard **BLE-MIDI** foot controller or wireless expression pedal advertising the MMA BLE-MIDI service UUID.

## How Pairing Works

1. Turn on your BLE-MIDI pedal (make sure it is in BLE-MIDI mode and not currently paired to a phone/computer).
2. Kaze-Katana automatically scans in battery-friendly bursts (**5 s scan / 15 s pause**) and connects as soon as it hears the pedal.
3. Once connected, the Studio UI top bar automatically reveals a blue-LED pill showing the controller's advertised name (e.g., **`● BLE: Chocolate`**).
4. Every footswitch press flashes the ESP32-S3's RGB LED **cyan** and translates the MIDI message straight into Boss Katana MkII SysEx.

## Child Guide
- **[MIDI PC/CC Mapping & Click-to-Disconnect/Reconnect](/features/bluetooth-midi/midi-mapping-and-control)**
