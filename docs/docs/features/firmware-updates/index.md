---
title: Firmware Updates (USB & OTA)
sidebar_position: 7
---

The **Firmware Flasher** modal automatically detects whether you are running the **Desktop App** or the **Embedded ESP32 UI** and shows the best update workflow for your environment.

![Firmware Flasher Modal](/img/screenshots/modal-firmware-flasher.png)

## Desktop App Mode
- Defaults to **`USB WEBSERIAL`** (`esptool-js`) for flashing blank or unconfigured ESP32-S3 boards over a USB cable (`bootloader.bin` + `partition-table.bin` + `kaze_katana.bin`).
- Also includes a **`WI-FI OTA`** tab to push a local `.bin` file to `http://kaze-katana.local/ota`.

## Embedded ESP32 UI Mode (`http://kaze-katana.local`)
- Automatically queries **GitHub Releases** (`narioinc/kaze-katana`) and compares the latest tag against the firmware version currently running on your ESP32-S3.
  - **Already Latest:** Displays an *"Already up to date"* badge so you don't re-flash unnecessarily.
  - **Update Available:** Shows the new version tag and release notes, downloads `kaze_katana.bin` directly from GitHub, streams it to `POST /ota`, and reboots into the updated OTA slot.
- Always retains a manual `.bin` file picker fallback for offline updates.
