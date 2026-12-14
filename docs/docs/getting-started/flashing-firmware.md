---
title: Flashing Firmware
sidebar_position: 1
---

Kaze-Katana supports two built-in flashing methods directly inside **Wireless Katana Studio** — no command-line tools needed.

![Firmware Flasher Modal](/img/screenshots/modal-firmware-flasher.png)

## Method 1: First-Time Flash via USB WebSerial (Desktop App)

1. Connect the ESP32-S3-DevKitC's **`UART` / `COM`** USB-C port to your computer.
2. Open the Desktop Studio UI (Chrome, Edge, or Brave — WebSerial requires a Chromium-based browser).
3. Click **`FLASH ESP32`** in the top-right connection bar.
4. Ensure the **`USB WEBSERIAL`** tab is selected and click **`FLASH OVER USB`**.
5. Pick the serial port (e.g., *USB Single Serial / CH343*) in the browser prompt.
6. Wait for `bootloader.bin`, `partition-table.bin`, and `kaze_katana.bin` to finish writing. The board automatically hard-resets when complete.

:::note Manual Bootloader Fallback
If your board does not auto-enter download mode, hold the **`BOOT`** button, tap **`RST`**, then release **`BOOT`** before clicking `FLASH OVER USB`.
:::

## Method 2: Wireless Wi-Fi OTA (Embedded UI)

Once Kaze-Katana is on your Wi-Fi network and you open the self-hosted studio at `http://kaze-katana.local`:

1. Click **`FLASH ESP32`** in the top bar.
2. The modal automatically opens in **Embedded OTA** mode and checks **GitHub Releases** (`narioinc/kaze-katana`).
   - If your board is already running the latest release, it displays **Already up to date**.
   - If a newer release is available, it displays the release tag and changelog notes.
3. Click **`UPDATE FROM GITHUB`** (or upload a local `.bin` file manually).
4. During the transfer, the onboard RGB LED blinks **fast purple**. When complete, the ESP32-S3 reboots into the new OTA partition automatically.
