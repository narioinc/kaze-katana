---
title: Binary WebSocket Protocol
sidebar_position: 1
---

To keep ESP32-S3 firmware tiny and knob latency ultra-low, **Kaze-Katana** uses a compact **binary WebSocket protocol** on `ws://<host>/ws` instead of JSON.

## Opcode Table (`WS_OP`)

| Opcode | Name | Direction | Frame Layout |
| :---: | :--- | :---: | :--- |
| `0x01` | `SET_PARAM` | Client → ESP32 | `[0x01][4B addr BE][data...]` — wraps in Roland DT1 (`0x12`) with 7-bit checksum |
| `0x02` | `QUERY_PARAM` | Client → ESP32 | `[0x02][4B addr BE][4B size BE]` — wraps in Roland RQ1 (`0x11`) |
| `0x03` | `PARAM_DATA` | ESP32 → Client | `[0x03][4B addr BE][data...]` — decoded Roland DT1 reply from Katana |
| `0x04` | `RAW_SYSEX` | Bidirectional | `[0x04][F0 ... F7]` — raw SysEx passthrough |
| `0x05` | `STATUS` | ESP32 → Client | `[0x05][usb][model][editor][bleTarget<<4 \| bleState][bleName UTF-8...]` |
| `0x06` | `ERROR` | ESP32 → Client | `[0x06][errCode]` (`1`=bad frame, `2`=USB disconnected, `3`=TX queue full) |
| `0x07` | `PING` | Bidirectional | `[0x07][payload...]` — echoed back along with a fresh `STATUS` frame |
| `0x08` | `BLE_CTRL` | Client → ESP32 | `[0x08][0=disconnect, 1=reconnect, 2 + target=set BLE target (0..2)]` |
| `0x09` | `LOG` | ESP32 → Client | `[0x09][src: 0=SYS, 1=USB_TX, 2=USB_RX, 3=BLE_RX, 4=FS][UTF-8 text...]` |

### `STATUS` (`0x05`) Field Details
- `usb`: `0` = disconnected, `1` = Katana MkII USB online
- `model`: `0` = unknown, `1` = MkI, `2` = MkII
- `editor`: `0` = off, `1` = Editor Mode (`0x7F000001 = 0x01`) active
- `bleState`: `0` = scanning, `1` = BLE-MIDI pedal connected, `2` = manually disconnected (auto-scan paused)
- `bleName`: optional UTF-8 advertised peripheral name (e.g., `Chocolate`)

## UDP LAN Discovery (`udp_disc.c`)

- **Port:** UDP `41234`
- **Probe:** Send `KAZE_DISCOVER` to `255.255.255.255:41234`
- **Reply:** `KAZE_KATANA:80`
