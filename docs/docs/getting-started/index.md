---
title: Getting Started
sidebar_position: 1
---

Get your **Kaze-Katana** bridge up and running in three steps:

1. **[Flash the Firmware](/getting-started/flashing-firmware)** — Flash the ESP32-S3 directly from Chrome/Edge via USB WebSerial (no ESP-IDF toolchain required), or update wirelessly over Wi-Fi OTA.
2. **[Connect to Wi-Fi](/getting-started/wifi-setup)** — Join `Kaze-Katana-Setup`, enter your home/studio Wi-Fi credentials, and open `http://kaze-katana.local`.
3. **Connect to your Boss Katana MkII** — Plug a USB-C-to-USB-B cable (or USB-C OTG adapter + USB-A-to-USB-B cable) from the ESP32-S3's **USB-OTG** port into the Katana MkII's **USB** jack.

:::tip Which USB-C port on the ESP32-S3-DevKitC?
- **`UART` / `COM` port** (CH343): Used for flashing firmware over USB WebSerial or viewing serial logs.
- **`USB` / `OTG` port** (native ESP32-S3 USB): Plug this port into your **Boss Katana MkII**.
:::

Once both Wi-Fi and Katana USB are connected, the onboard RGB LED turns **solid green** (transitioning to a low-power green heartbeat after 30 seconds), and the Studio UI automatically syncs your amp's live patch!
