# Changelog

All notable changes to **Kaze-Katana (風 · 刀)** are documented in this file.

## [v0.3.0] - 2026-12-14

### Firmware (`ESP32-S3`, ESP-IDF v6.1.1)
- **Bluetooth MIDI Central (`ble_midi.c`, NimBLE):** Auto-scans and connects to **M-VAVE Chocolate / Chocolate 2**, **Sonicake Pocket Control**, and any standard BLE-MIDI controller (`03B80E5A-EDE8-4B33-A751-6CE34EC4C700`), mapping `PC 0–8` to Katana channels, `CC 16–22` to Booster/MOD/FX/Delay/Reverb/EQ/Tap Tempo, `CC 7` to Master/Foot Volume, `CC 11` to Wah/Expression, and passing raw SysEx through. Captures the advertised BLE pedal name and broadcasts it inside `WS_OP_STATUS`.
- **Onboard RGB Status LED (`status_led.c`, GPIO 48):** Visual device state cues — Amber blink (connecting Wi-Fi), Solid Blue (AP setup mode), Green slow blink (Wi-Fi online, awaiting Katana USB), Solid Green (Wi-Fi + Katana ready), Cyan flash (live SysEx/BLE-MIDI activity), Purple fast blink (Wi-Fi OTA updating), Red blink (BOOT 3s reset / error).

### Wireless Katana Studio (`app/`)
- **Optional BLE Pedal Badge:** Displays a crisp blue-LED `BLE: <name>` indicator in the top bar whenever a Chocolate / Pocket Control / BLE-MIDI pedal is connected.
- **Smart Environment-Aware Firmware Updater:**
  - **Desktop App:** Defaults to **USB WebSerial** (`esptool-js`) + Wi-Fi OTA tab.
  - **Embedded ESP32 UI (`http://kaze-katana.local`):** Automatically checks GitHub Releases (`narioinc/kaze-katana`), shows the latest tag & release notes, downloads `kaze_katana.bin` via CORS-friendly `raw.githubusercontent.com`, flashes via `POST /ota`, and reboots the ESP32-S3.
- **Channel Mapping Fix (`0x00010000`):** Fixed Katana MkII SysEx `PATCH_SEL` slot mapping to `0 = PANEL, 1..4 = A1..A4, 5..8 = B1..B4` in both the Studio UI and GPIO footswitch firmware.
- **Mobile & Tablet Responsive UI:** Added full responsive breakpoints (`<= 960px` tablet, `<= 640px` phone) with wrapping connection bar, auto-fit rotary knob grids, scrollable `90dvh` modals, and iOS standalone PWA safe-area insets.

### Hardware / CAD (`cad/`)
- **Slim 3D-Printable Enclosure (`68.4 × 87.0 × 17.6 mm`):** Parametric OpenSCAD + native FreeCAD B-Rep assembly (`kaze_katana_enclosure.FCStd`) + watertight STLs & STEPs for ESP32-S3-DevKitC + 103048 LiPo + TP4056 + SPDT slide switch. Includes 45° flared USB-C cutouts, DIN 912 Allen SHCS counterbores, 3-axis snug TP4056 cradle with pad-free lid clamps, exact WS2812B & TP4056 LED1/LED2 sight holes, softened `12.5 mm` print-in-place `BOOT`/`RST` flexure buttons, and engraved `KAZE-KATANA` top shell.

## [v0.2.0] - 2026-12-13

### Firmware (`ESP32-S3`, ESP-IDF v6.1.1)
- **Self-Hosted Studio & PWA (`http://kaze-katana.local`):** Embeds the full gzipped single-file Wireless Katana Studio (~88 KB) + `/manifest.webmanifest` directly in ESP32-S3 flash — open on iOS, iPadOS, Android, or PC with zero external server required. Wi-Fi setup moved to `/setup` in STA mode (remains `/` in AP mode).
- **Wireless Wi-Fi OTA (`POST /ota`):** Dual 1.5 MB OTA partition table (`partitions.csv`, 4 MB+ flash) supporting wireless `.bin` firmware uploads with live progress and automatic reboot.
- **6-Button DIY Footswitch (`footswitch.c`):** Debounced active-low GPIO inputs (`GPIO 4–7` Channels 1–4, `GPIO 15` Bank A/B toggle & Panel long press, `GPIO 16` Delay 1 Tap Tempo).
- **UDP LAN Discovery Beacon (`udp_disc.c`):** Responds to `KAZE_DISCOVER` on UDP port `41234`.
- **GitHub Actions CI (`.github/workflows/firmware.yml`):** Automatically builds and merges ESP32-S3 firmware images on every push to `main` and publishes releases on `v*` tags.

### Wireless Katana Studio (`app/`)
- **Installable PWA:** Added `manifest.webmanifest`, inline SVG app icon, and Apple/Android standalone home-screen metadata.
- **Save Patch to Channel (`0x7F000104`):** Permanently write edited temporary patches into `A1–A4` or `B1–B4`.
- **`.tsl` LiveSet Import & Export:** Load Boss Tone Studio `.tsl` patch files directly onto the Katana or export the current patch.
- **Deep MOD (FX1) & FX (FX2) Parameter Knobs:** Per-effect rotary controls for Compressor, Phaser, Flanger, Tremolo, Rotary, Uni-V, Slicer, Vibrato, 2x2 Chorus, Octave, Pitch Shifter, Phase 90E, Flanger 117E, DC-30, and Heavy Octave.
- **Sneaky Amps Selector:** Unlocks 23 hidden GT-100 amp models on `0x60000021`.
- **Tap Tempo, Pedal FX, Send/Return & Global Settings:** Delay 1/2 Tap Tempo buttons, Wah/Pedal Bend & Send/Return loop inspectors, plus Global 10-Band EQ, Line Out Air Feel (`Rec/Live/Blend`), and Stereo Expand Mode.
- **Dual-Mode Firmware Manager:** Added `WI-FI OTA` upload tab alongside `USB WEBSERIAL` flashing (with fixed CH343/CP2102 hard reset).

## [v0.1.0] - 2026-12-13

- Initial release: ESP32-S3 Roland USB-Host MIDI driver (`VID 0x0582`), compact binary WebSocket server (`/ws`), NVS STA + `Kaze-Katana-Setup` AP Wi-Fi provisioning, Wireless Katana Studio with SVG rotary knobs & drag-and-snap Signal Chain Editor, WebSerial flasher, and stdlib Python CLI.
