---
title: Sleep & Power-Saving Modes
sidebar_position: 1
---

Kaze-Katana's centralized **`power_mgr`** module aggressively conserves battery in the background without adding perceptible latency to knob turns or footswitch presses.

## 1. Dynamic Frequency Scaling (DFS) & Tickless Idle
- Enabled via `CONFIG_PM_ENABLE=y` and `CONFIG_FREERTOS_USE_TICKLESS_IDLE=y`.
- Automatically scales the ESP32-S3 CPU between **40 MHz (XTAL)** and **160 MHz** depending on load.
- Keeps `light_sleep_enable = false` while active so the USB-OTG Host's **48 MHz PLL** never drops connection to your Katana MkII.

## 2. Adaptive Wi-Fi Modem Sleep
Kaze-Katana dynamically switches Wi-Fi power-save modes based on live usage:

| Condition | Wi-Fi PS Mode | Behavior |
| :--- | :--- | :--- |
| **Wi-Fi OTA active (`/ota`)** | `WIFI_PS_NONE` | Full radio throughput for fast, reliable firmware flashes |
| **WebSocket Studio connected** | `WIFI_PS_MIN_MODEM` | Radio sleeps between AP DTIM beacons (~100 ms); instant wake on knob drag |
| **No WebSocket UI connected** | `WIFI_PS_MAX_MODEM` | Aggressive multi-beacon modem sleep while keeping mDNS/HTTP reachable |

Additionally, Wi-Fi TX power is capped at **15 dBm** (`esp_wifi_set_max_tx_power(60)`) to avoid unnecessary 20 dBm current spikes indoors.

## 3. Duty-Cycled BLE-MIDI Scanning
- When no Bluetooth MIDI pedal is paired, Kaze-Katana scans in **5-second bursts** (25% radio window) followed by **15-second radio-off pauses** instead of scanning continuously.
- Clicking **BLE Reconnect** in the Studio UI cancels the pause immediately for instant pairing.

## 4. Event-Driven Peripherals
- **RGB Status LED:** Switches from solid green to a **60 ms dim green heartbeat every 5 s** after 30 s idle.
- **GPIO Footswitch & `BOOT` Button:** Pure hardware interrupts (`0%` CPU when idle).

## 5. 5-Minute Auto Deep Sleep
- When you power off or unplug your **Boss Katana MkII** (`!usb_connected`) and close the Studio UI (`ws_clients == 0`), a **5-minute idle timer** starts.
- After 5 minutes of inactivity, Kaze-Katana cleanly disconnects BLE, turns off the RGB LED, stops Wi-Fi, enables **`ext0` wakeup on `BOOT` (`GPIO 0`)**, and enters **Deep Sleep**.
- Press **`BOOT`** to wake it back up at any time.
