<p align="center">
  <img src="./assets/kaze-katana-banner.svg" alt="Kaze-Katana — Wireless Boss Katana MkII Controller" width="100%" />
</p>

<h3 align="center">
  <b>Kaze-Katana (風 · 刀)</b> — Wireless ESP32-S3 Controller, BLE-MIDI Pedal Hub, Self-Hosted PWA Studio &amp; Slim Enclosure for the Boss Katana MkII
</h3>

<p align="center">
  <i>"Kaze" (風, wind) meets Katana — cut the USB cable, pair your Bluetooth MIDI foot controller directly to your amp, and edit patches wirelessly from any phone, tablet, or PC.</i>
</p>

<p align="center">
  <a href="https://narioinc.github.io/kaze-katana/"><b>Full Documentation &amp; Guides (narioinc.github.io/kaze-katana)</b></a> ·
  <a href="https://github.com/narioinc/kaze-katana/releases"><b>Firmware Releases</b></a>
</p>

---

## Wireless Bluetooth MIDI Foot Controllers (Hands-Free Gig Control)

Kaze-Katana includes a built-in **NimBLE Bluetooth MIDI Central** (`03B80E5A-EDE8-4B33-A751-6CE34EC4C700`) that pairs **directly** with wireless BLE-MIDI foot controllers — **no phone, tablet, or laptop needed while playing!**

### Supported Controllers
- **Sonicake Pocket Control (QCT-4)** — tested & verified with automatic trailing `0x00` packet-padding & 16-slot `PC 0` burst filtering
- **M-VAVE Chocolate / Chocolate 2 / Chocolate Plus** (`FootCtrl` / `Chocolate` / `Sinco`)
- **Any standard BLE-MIDI foot controller or wireless expression pedal**

### Built-In BLE Pedal Controls in Wireless Katana Studio
- **Controller Target Selector Dropdown:** Choose **`Any BLE-MIDI`**, **`Sonicake Pocket Control`**, or **`M-VAVE Chocolate / Plus`** right from the top bar — saved to ESP32 NVS across reboots.
- **Clickable BLE Status Pill:** Shows live connection state (`BLE: Pocket Control`, `BLE: SCANNING…`, or `BLE: (OFF)`). Click when connected to disconnect with a confirmation dialog (pauses auto-scan so you can reprogram the pedal in SonicLink / CubeSuite); click again to reconnect immediately.
- **Live `MIDI LOGS` Monitor:** Watch incoming **`BLE RX`** PC/CC messages alongside **`USB TX` / `USB RX`** Katana SysEx frames in real time (zero latency with `TCP_NODELAY`), with source filters and 1-click **`COPY`**.

### Default BLE-MIDI → Katana MkII Mapping

| MIDI Message | Value | Katana MkII Action |
| :--- | :---: | :--- |
| **Program Change (`PC`)** | `0` | Select **`PANEL`** |
| **Program Change (`PC`)** | `1` – `4` | Select **`A1` – `A4`** |
| **Program Change (`PC`)** | `5` – `8` | Select **`B1` – `B4`** |
| **Control Change (`CC 16`)** | `127` / `0` | **Booster** ON / OFF |
| **Control Change (`CC 17`)** | `127` / `0` | **MOD** ON / OFF |
| **Control Change (`CC 18`)** | `127` / `0` | **FX** ON / OFF |
| **Control Change (`CC 19`)** | `127` / `0` | **Delay 1** ON / OFF |
| **Control Change (`CC 20`)** | `127` / `0` | **Reverb** ON / OFF |
| **Control Change (`CC 21`)** | `127` / `0` | **EQ** ON / OFF |
| **Control Change (`CC 22`)** | `127` | **Delay 1 Tap Tempo** |
| **Control Change (`CC 7`)** | `0–127` | **Digital Master / Foot Volume** (`0–100`) |
| **Control Change (`CC 11`)** | `0–127` | **Pedal FX / Wah Expression** (`0–100`) |
| **Raw SysEx (`F0 ... F7`)** | Any | Passed directly through to Katana MkII USB |

> **Quick Pedal Setup Guides:** See the full step-by-step **[Sonicake Pocket Control](./docs/docs/features/bluetooth-midi/sonicake-pocket-control.md)** and **[M-VAVE Chocolate / Plus](./docs/docs/features/bluetooth-midi/mvave-chocolate.md)** guides in [`docs/`](./docs/).

---

## Core Features

- **Native ESP32-S3 USB-Host Driver (ESP-IDF v6.1):** Enumerates Roland/Boss Vendor-Specific USB-MIDI (`VID 0x0582`, Bulk IN/OUT) and translates 4-byte USB-MIDI Event Packets ↔ Roland SysEx with automatic Identity Request, Editor Mode (`0x7F000001`), 7-bit Roland checksums, and 15 ms TX pacing.
- **Self-Hosted PWA Studio (`http://kaze-katana.local`):** The entire **Wireless Katana Studio** (~94 KB gzipped) is embedded inside ESP32-S3 flash and installs to your iPhone, iPad, Android, or desktop home screen with zero external server required.
- **Full Katana MkII Editing:** Channels (`PANEL`, `A1–A4`, `B1–B4`), Amp Voices + **23 hidden Sneaky Amps**, Digital Master Volume (`0x60000561`), Boss Green/Red/Yellow color slots, drag-and-snap **Signal Chain Editor**, Deep MOD/FX knobs, Tap Tempo, Pedal FX, Send/Return, Global 10-Band EQ & Air Feel, Save to Channel (`0x7F000104`), and `.tsl` LiveSet import/export.
- **Smart Firmware Updater (USB WebSerial + GitHub Wi-Fi OTA):** Desktop app flashes blank ESP32-S3 boards via Chrome/Edge WebSerial; the embedded UI checks GitHub Releases automatically, compares versions, and flashes wirelessly over `POST /ota`.
- **Battery-Powered & Sleep-Optimized:** Runs on a `103048` LiPo (~1500 mAh) with DFS (40–160 MHz), adaptive Wi-Fi modem sleep (`MAX_MODEM` when UI is closed, `WIFI_PS_NONE` + `TCP_NODELAY` while editing), duty-cycled BLE scanning, event-driven WS2812B RGB heartbeat LED (`GPIO 48`), interrupt-driven 6-button DIY GPIO footswitch (`GPIO 4–7, 15, 16`), and 5-minute Auto Deep Sleep.
- **Slim 3D-Printable Enclosure (`cad/`):** Support-free `68.4 × 87.0 × 17.6 mm` enclosure (OpenSCAD + FreeCAD `.FCStd` + STLs/STEPs) for ESP32-S3-DevKitC + 103048 LiPo + TP4056 + SPDT switch with print-in-place `BOOT`/`RST` flexure buttons, 45° flared USB-C cutouts, LED sight holes, and M2.5 Allen SHCS counterbores.
- **Full Docusaurus Documentation (`docs/`):** Dedicated feature pages and child subpages with live UI screenshots plus hardware guides for buttons, LEDs, battery/sleep, enclosure, and protocol.

---

## Architecture

```text
  [Phone / Tablet / PC Browser (PWA)]     [Sonicake Pocket Control / M-VAVE Chocolate]
     │  HTTP (Studio) + Binary WS (/ws)            │  BLE-MIDI (NimBLE Central)
     └──────────────┬──────────────────────────────┘
                    ▼
        ┌───────────────────────────────────────────────────┐
        │           ESP32-S3-DevKitC (Kaze-Katana)          │
        │  [Core 0: Wi-Fi / HTTP / WS / BLE / Power Mgr]    │
        │  • STA Wi-Fi + mDNS + Kaze-Katana-Setup AP        │
        │  • Embedded PWA + Wi-Fi OTA (/ota) + Binary /ws   │
        │  • NimBLE BLE-MIDI Central (Target Filter + NVS)  │
        │  • 6-Button GPIO Footswitch + RGB Status LED      │
        │  [Core 1: Real-Time USB-Host MIDI]                │
        │  • Roland VID 0x0582 Bulk IN/OUT <-> SysEx        │
        └──────────────────────────┬────────────────────────┘
                                   │ USB-C OTG (GPIO 19/20)
                                   ▼
                        [Boss Katana MkII Amp]
```

---

## Quick Start

### 1. Flash Firmware
- **Option A — Browser USB WebSerial (Easiest):** Run the Studio UI (`cd app && npm install && npm run dev`), connect the ESP32-S3's **`UART`** USB-C port, click **`FLASH ESP32`**, and flash directly from Chrome/Edge.
- **Option B — ESP-IDF CLI:**
  ```bash
  cd firmware
  idf.py set-target esp32s3
  idf.py -p /dev/ttyACM0 flash monitor
  ```

### 2. Connect Wi-Fi & Katana MkII
1. On first boot (RGB LED = **solid blue**), join Wi-Fi **`Kaze-Katana-Setup`** and open `http://192.168.4.1`.
2. Enter your Wi-Fi credentials and click **Save & Connect**.
3. Plug the ESP32-S3's **`USB` (OTG)** port into your **Boss Katana MkII** USB-B jack (RGB LED turns **solid green**).
4. Open **`http://kaze-katana.local`** on your phone, tablet, or PC — or pair your **Sonicake Pocket Control / M-VAVE Chocolate** directly!

### 3. Preview Full Documentation (`docs/`)
```bash
cd docs
npm install
npm start
```

---

## Binary WebSocket Protocol (`/ws`)

All WebSocket messages use `BINARY` frames with a 1-byte opcode:

| Opcode | Name | Direction | Payload |
| :---: | :--- | :---: | :--- |
| `0x01` | `SET_PARAM` (`DT1`) | Client → Bridge | `[addr: 4B BE] [data: N bytes]` |
| `0x02` | `QUERY_PARAM` (`RQ1`) | Client → Bridge | `[addr: 4B BE] [size: 4B BE]` |
| `0x03` | `PARAM_DATA` (`DT1`) | Bridge → Clients | `[addr: 4B BE] [data: N bytes]` |
| `0x04` | `RAW_SYSEX` | Bidirectional | `[raw SysEx F0 .. F7]` |
| `0x05` | `STATUS` | Bridge → Clients | `[usb] [model] [editor] [bleTarget<<4 \| bleState] [bleName...]` |
| `0x06` | `ERROR` | Bridge → Client | `[err_code: 1B]` |
| `0x07` | `PING` / `PONG` | Bidirectional | `[optional payload]` |
| `0x08` | `BLE_CTRL` | Client → Bridge | `[0=disconnect, 1=reconnect, 2+target=set BLE target]` |
| `0x09` | `LOG` | Bridge → Clients | `[log_src: 0=SYS..4=FS] [UTF-8 message...]` |

---

## Repository Structure

```text
├── assets/                      # Vector banner & poster artwork
├── firmware/                    # Native ESP-IDF v6.1 ESP32-S3 firmware
│   └── main/
│       ├── ble_midi.c/.h        # NimBLE BLE-MIDI Central (Pocket Control & M-VAVE)
│       ├── katana_usb.c/.h      # Roland vendor-specific USB-Host MIDI driver
│       ├── katana_proto.c/.h    # SysEx framing, checksum, TX pacing, binary logs
│       ├── power_mgr.c/.h       # DFS, adaptive Wi-Fi PS, 5-min Auto Deep Sleep
│       ├── status_led.c/.h      # Event-driven WS2812B RGB status & heartbeat LED
│       ├── footswitch.c/.h      # Interrupt-driven 6-button DIY GPIO footswitch
│       ├── wifi_prov.c/.h       # NVS STA Wi-Fi, mDNS, AP fallback, BOOT reset
│       ├── ws_server.c/.h       # Embedded PWA, Wi-Fi OTA (/ota), binary WS (/ws)
│       └── udp_disc.c/.h        # UDP port 41234 LAN discovery beacon
├── app/                         # Wireless Katana Studio (Vite + React + TS + PWA)
├── cad/                         # Slim 3D-printable enclosure (SCAD, FCStd, STL, STEP)
├── docs/                        # Full Docusaurus v3 documentation site + screenshots
└── tools/                       # Stdlib Python binary WS CLI & firmware publisher
```
