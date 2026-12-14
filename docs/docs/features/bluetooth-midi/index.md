---
title: Bluetooth MIDI Pedals
sidebar_position: 5
---

Kaze-Katana includes a built-in **NimBLE Bluetooth MIDI Central** (`03B80E5A-EDE8-4B33-A751-6CE34EC4C700`) that pairs **directly** with wireless MIDI foot controllers — **no phone, tablet, or computer required while playing!**

![Top Bar with Connected BLE-MIDI Pill](/img/screenshots/top-bar-ble.png)

## Supported Foot Controllers

- **Sonicake Pocket Control (QCT-4)** — full support including automatic filtering of Pocket Control's fixed-length `0x00` packet padding and unused 16-slot `PC 0` bursts.
- **M-VAVE Chocolate / Chocolate 2 / Chocolate Plus** — auto-detects `FootCtrl`, `Chocolate`, `M-VAVE`, and `Sinco` advertisements.
- **Any Standard BLE-MIDI Controller or Expression Pedal** — works with any pedal advertising the MMA/Apple BLE-MIDI service UUID (`03B80E5A-EDE8-4B33-A751-6CE34EC4C700`).

## Selecting Your BLE Controller Target

Right next to the BLE status pill in the top bar is the **BLE Controller Selector** dropdown (persisted in ESP32 NVS across reboots):

| Selection | Behavior |
| :--- | :--- |
| **`Any BLE-MIDI`** | Connects to the first nearby standard BLE-MIDI controller |
| **`Sonicake Pocket Control`** | Connects specifically to Sonicake Pocket Control (QCT-4), ignoring M-VAVE pedals, and displays **`BLE: Pocket Control`** |
| **`M-VAVE Chocolate / Plus`** | Connects specifically to M-VAVE Chocolate / Chocolate 2 / Plus (`FootCtrl` / `Chocolate` / `Sinco`) |

## Pairing & Live Monitoring

1. Make sure your pedal is powered on and **not currently connected to your phone's companion app** (the pedal's Bluetooth LED should be blinking).
2. Select your controller in the top-bar dropdown (or click **`BLE: SCANNING…`** to trigger an immediate scan burst without waiting for the 15-second battery-saving pause).
3. Once connected, the pill turns blue (**`● BLE: Pocket Control`** or **`● BLE: Chocolate`**).
4. Click **`MIDI LOGS`** in the utility bar and select the **`BLE MIDI`** filter to watch every incoming Program Change, Control Change, and expression value stream live with zero latency.

## Step-by-Step Controller Guides
- **[Sonicake Pocket Control (QCT-4) Setup Guide](/features/bluetooth-midi/sonicake-pocket-control)**
- **[M-VAVE Chocolate / Chocolate Plus Setup Guide](/features/bluetooth-midi/mvave-chocolate)**
- **[Complete MIDI PC/CC Mapping & Disconnect/Reconnect](/features/bluetooth-midi/midi-mapping-and-control)**
