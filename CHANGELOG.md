# Changelog

All notable changes to **Kaze-Katana (風 · 刀)** are documented in this file.

## [Unreleased]

### CI / Automation
- Added GitHub Actions workflow (`.github/workflows/firmware.yml`) to automatically build ESP32-S3 firmware images (`bootloader.bin`, `partition-table.bin`, `kaze_katana.bin`, and `kaze_katana_esp32s3_merged.bin`) on every push to `main` and publish GitHub Releases on `v*` tags.

## [v0.1.0] - 2026-12-13

### Firmware (`ESP32-S3`, ESP-IDF v6.1.1)
- **Roland/Boss USB-Host MIDI Driver (`katana_usb`):** Enumerates Vendor-Specific Roland USB-MIDI (`VID 0x0582`, Bulk IN/OUT) on the ESP32-S3 USB-OTG port and packs/reassembles 4-byte USB-MIDI Event Packets ↔ SysEx.
- **Katana Protocol Engine (`katana_proto`):** Automatic Universal Identity Request + Katana MkII detection (`ver >= 0x06`), Editor Communication Mode activation (`0x7F000001`), Roland 7-bit checksum calculation/verification, `RQ1`/`DT1` framing, and 15 ms TX pacing queue.
- **STA-First Wi-Fi & Provisioning (`wifi_prov`):** NVS credential persistence, mDNS (`kaze-katana.local`, `_katana-ws._tcp`), automatic `Kaze-Katana-Setup` fallback AP (`http://192.168.4.1`) when unconfigured or unreachable, and 3-second `BOOT` button (GPIO 0) Wi-Fi reset.
- **Compact Binary WebSocket Server (`ws_server`):** Zero-JSON binary protocol (`0x01`–`0x07`) on `/ws` with multi-client live broadcast of physical amp knob changes.

### Wireless Katana Studio (`app/`)
- **Tactile Hardware Patch Editor:** Machined SVG rotary amp knobs (vertical drag, `Shift` fine-adjust, scroll wheel, double-click reset), Amp Type + Variation + Bright + Cab Resonance, and post-amp digital **Master** output (`0x60000561`).
- **Two-Way Auto-Sync:** Automatically pulls the full live patch from the Katana MkII on connect and channel switch (`PANEL`, `A1–A4`, `B1–B4`).
- **Dynamic Signal Chain & Drag-and-Snap Routing Editor:** Pedalboard strip dynamically reorders around the `AMP STAGE` anchor; `EDIT CHAIN` modal snaps to all 4 valid Katana MkII DSP chains plus movable `EQ`, `Pedal FX`, and `Send/Return` positions.
- **Built-in WebSerial ESP32-S3 Flasher:** ESPHome-style browser flasher (`esptool-js`) accessible via `FLASH ESP32` in the top bar.

### Tools & Documentation
- Zero-dependency Python stdlib binary WebSocket test CLI (`tools/katana_ws_test.py`).
- Firmware publishing helper (`tools/publish_firmware.sh`).
- Custom Kaze-Katana SVG vector banner (`assets/kaze-katana-banner.svg`) and project `README.md`.
