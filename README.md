<p align="center">
  <img src="./assets/kaze-katana-banner.svg" alt="Kaze-Katana — Wireless Boss Katana MkII Controller" width="100%" />
</p>

<h3 align="center">
  <b>Kaze-Katana (風 · 刀)</b> — Compact ESP32-S3 USB-Host Wi-Fi Bridge &amp; Patch Studio for the Boss Katana MkII
</h3>

<p align="center">
  <i>"Kaze" (風, wind) meets Katana — cut the USB cable and control your Boss Katana MkII wirelessly from PC, Android, or iOS over your home Wi-Fi.</i>
</p>

---

## Features

- **Native ESP32-S3 USB-Host Driver (ESP-IDF):** Enumerates Roland/Boss Vendor-Specific USB-MIDI (`VID 0x0582`, Bulk IN/OUT) and translates 4-byte USB-MIDI Event Packets ↔ Roland SysEx with automatic Identity Request, Editor Mode (`0x7F000001`), 7-bit Roland checksums, and 15 ms TX pacing.
- **Compact Binary WebSocket Protocol:** Zero JSON overhead on the microcontroller — 6-byte parameter writes, 9-byte block queries, and live multi-client broadcast of physical amp knob turns.
- **STA-First Wi-Fi with Tiny AP Fallback:** Connects directly to your router (`ws://kaze-katana.local/ws` via mDNS) with NVS credential persistence, a ~650-byte setup webpage (`Kaze-Katana-Setup` AP) on first boot, and a 3-second `BOOT` button (GPIO 0) Wi-Fi reset.
- **Tactile PC Patch Studio (`app/`):** Hardware-inspired Vite + React + TypeScript editor with SVG rotary amp knobs, Amp Type + Variation + Cab Resonance + Digital Master Output (`0x60000561`), live 2-way sync, Boss Green/Red/Yellow color slots, and a drag-and-snap **Signal Chain Editor** matching the Katana MkII's DSP routing.
- **React Native Ready Core:** `app/src/katana/protocol.ts` and `app/src/katana/params.ts` have zero DOM dependencies and can be shared directly with an Android/iOS React Native app.

---

## Architecture

```text
+-------------------------------------------------------------------+
|              PC Studio (app/) / React Native Mobile App           |
|     - Binary WebSocket client (ws://kaze-katana.local/ws)         |
|     - Katana MkII parameter map (from sysex-extended.txt)         |
+---------------------------------+---------------------------------+
                                  | Wi-Fi (STA + mDNS)
+---------------------------------v---------------------------------+
|                    ESP32-S3-DevKitC Firmware                      |
|                                                                   |
|  [Core 0: Network & API]             [Core 1: Real-Time USB/MIDI] |
|  +-----------------------+           +-------------------------+  |
|  | Wi-Fi STA + NVS + mDNS|           | USB Host Daemon Task    |  |
|  | + Kaze-Katana-Setup AP|           | (espressif/usb)         |  |
|  +-----------------------+           +------------+------------+  |
|  | HTTP + Binary WS      |                        |               |
|  | (esp_http_server)     |  FreeRTOS +------------v------------+  |
|  | - / & POST /wifi      |<--Queues->| Katana USB-MIDI Driver  |  |
|  | - /ws (binary 0x01-07)|           | - VID 0x0582 Bulk IN/OUT|  |
|  +-----------+-----------+           | - 4B USB-MIDI <-> SysEx |  |
|              |                       +-------------------------+  |
|  +-----------v-----------+                                        |
|  | Katana Protocol Engine|                                        |
|  | - Identity & Editor   |                                        |
|  | - Roland 7-bit Cksum  |                                        |
|  | - 15 ms TX Pacing     |                                        |
|  +-----------------------+                                        |
+---------------------------------+---------------------------------+
                                  | USB-C OTG (GPIO 19/20)
+---------------------------------v---------------------------------+
|                         Boss Katana MkII                          |
+-------------------------------------------------------------------+
```

---

## Hardware Setup

- **Board:** ESP32-S3-DevKitC (2 USB-C ports)
  - **UART port:** Connect to PC for power, flashing, and serial logs.
  - **USB (OTG) port:** Connect to the Boss Katana MkII USB-B port via a USB-C OTG adapter.
  - **VBUS note:** Ensure the DevKitC's `IN-OUT` / `USB_OTG` 5V solder jumper is bridged so the Katana detects 5V VBUS on its USB port.

---

## Quick Start

### 1. Build & Flash Firmware (`firmware/`)
Requires ESP-IDF v5.x / v6.x:
```bash
cd firmware
idf.py set-target esp32s3
idf.py -p /dev/ttyACM0 flash monitor
```
1. On first boot, connect to Wi-Fi **`Kaze-Katana-Setup`** and open `http://192.168.4.1`.
2. Enter your Wi-Fi SSID & password and click **Save & Connect**.
3. The board reboots onto your Wi-Fi at **`kaze-katana.local`**. *(Hold `BOOT` on GPIO 0 for 3 seconds anytime to clear Wi-Fi credentials.)*

### 2. Launch the PC Patch Editor (`app/`)
```bash
cd app
npm install
npm run dev
```
Open **`http://localhost:5173`** — it auto-connects to `ws://kaze-katana.local/ws` and pulls your active Katana MkII patch.

### 3. Zero-Dependency Python CLI (`tools/katana_ws_test.py`)
```bash
# Monitor live status + physical amp knob turns
python3 tools/katana_ws_test.py

# Query current channel
python3 tools/katana_ws_test.py query 00010000 00000002

# Switch Reverb color slot to Red (MkII: 0x6000063D = 0x01)
python3 tools/katana_ws_test.py set 6000063D 01
```

---

## Binary WebSocket Protocol (`/ws`)

All WebSocket messages use `BINARY` frames with a 1-byte opcode:

| Opcode | Name | Direction | Payload |
| :--- | :--- | :--- | :--- |
| `0x01` | `SET_PARAM` (`DT1`) | Client → Bridge | `[addr: 4B BE] [data: N bytes]` |
| `0x02` | `QUERY_PARAM` (`RQ1`) | Client → Bridge | `[addr: 4B BE] [size: 4B BE]` |
| `0x03` | `PARAM_DATA` (`DT1`) | Bridge → Clients | `[addr: 4B BE] [data: N bytes]` |
| `0x04` | `RAW_SYSEX` | Bidirectional | `[raw SysEx F0 .. F7]` |
| `0x05` | `STATUS` | Bridge → Clients | `[usb_connected: 1B] [model: 1B] [editor_mode: 1B]` |
| `0x06` | `ERROR` | Bridge → Client | `[err_code: 1B]` |
| `0x07` | `PING` / `PONG` | Bidirectional | `[optional payload]` |

---

## Repository Structure

```text
├── assets/
│   └── kaze-katana-banner.svg   # Vector header & poster artwork
├── firmware/                    # Native ESP-IDF v6.1 ESP32-S3 firmware
│   └── main/
│       ├── katana_usb.c/.h      # Roland vendor-specific USB-Host MIDI driver
│       ├── katana_proto.c/.h    # SysEx framing, checksum, handshake, TX pacing
│       ├── wifi_prov.c/.h       # NVS STA Wi-Fi, mDNS, AP fallback, BOOT reset
│       └── ws_server.c/.h       # HTTP Wi-Fi setup + binary WebSocket server
├── app/                         # Vite + React + TypeScript Patch Studio
│   └── src/
│       ├── katana/              # Reusable protocol + MkII memory map (RN-ready)
│       └── components/          # RotaryKnob, AmpFaceplate, SignalChain, ChainEditorModal
├── tools/
│   └── katana_ws_test.py        # Stdlib-only Python binary WS CLI
├── katana_sysex.txt             # Katana MkI SysEx reference
└── sysex-extended.txt           # Katana MkII extended memory map
```
