---
slug: /
title: Welcome to Kaze-Katana
sidebar_position: 1
---

![Kaze-Katana Banner](/img/kaze-katana-banner.svg)

**Kaze-Katana (風 · 刀)** is a compact, battery-powered **ESP32-S3** wireless bridge and self-hosted patch studio (**Wireless Katana Studio**) for the **Boss Katana MkII** guitar amplifier.

Plug the ESP32-S3's USB-OTG port directly into your Katana MkII's USB-B port and control your entire rig wirelessly from any **PC, Mac, iPhone, iPad, or Android** browser — or hands-free with a **Bluetooth MIDI pedal** (like the **M-VAVE Chocolate 2** or **Sonicake Pocket Control**) or a **6-button DIY GPIO footswitch**.

![Wireless Katana Studio Overview](/img/screenshots/studio-overview.png)

## Key Capabilities

| Area | What Kaze-Katana Gives You |
| :--- | :--- |
| **Zero-Install Web Studio** | The entire Wireless Katana Studio (~90 KB gzipped) is hosted directly from ESP32-S3 flash at `http://kaze-katana.local` and installs as a standalone PWA. |
| **Full Katana MkII Control** | Channels (`PANEL`, `A1–A4`, `B1–B4`), Amp Voices + 23 Sneaky Amps, Digital Master Volume, drag-and-snap Signal Chain Editor, Deep MOD/FX knobs, Tap Tempo, Pedal FX, Send/Return, Global EQ & Air Feel, and `.tsl` LiveSet import/export. |
| **Bluetooth MIDI Central** | Auto-pairs with M-VAVE Chocolate / Chocolate 2, Sonicake Pocket Control, and standard BLE-MIDI pedals — with click-to-disconnect/reconnect from the top bar. |
| **Battery-Powered & Portable** | Runs on a slim `103048` LiPo cell with DFS, adaptive Wi-Fi modem sleep, duty-cycled BLE scanning, event-driven RGB heartbeat LED, and 5-minute auto Deep Sleep. |
| **3D-Printable Slim Enclosure** | Parametric `68.4 × 87.0 × 17.6 mm` enclosure with print-in-place `BOOT`/`RST` buttons, 45° flared USB-C cutouts, LED sight holes, and M2.5 Allen SHCS fasteners. |

## Architecture at a Glance

```text
  [Phone / Tablet / PC Browser]          [M-VAVE Chocolate / BLE-MIDI Pedal]
     │  HTTP (PWA) + Binary WS (/ws)            │  BLE-MIDI (NimBLE Central)
     └──────────────┬───────────────────────────┘
                    ▼
        ┌────────────────────────────────────────────┐
        │         ESP32-S3 (Kaze-Katana)             │
        │  • Self-Hosted Studio + Wi-Fi OTA (/ota)   │
        │  • Binary WebSocket <-> Roland SysEx       │
        │  • 6-Button GPIO Footswitch + RGB LED      │
        │  • Power Manager (DFS + Auto Deep Sleep)   │
        └───────────────────┬────────────────────────┘
                            │  USB-OTG Host (Bulk MIDI, VID 0x0582)
                            ▼
                 [Boss Katana MkII Amp]
```
