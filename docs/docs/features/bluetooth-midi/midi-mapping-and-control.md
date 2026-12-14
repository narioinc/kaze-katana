---
title: MIDI Mapping & Disconnect/Reconnect
sidebar_position: 1
---

## Default BLE-MIDI Mapping

Configure your **M-VAVE Chocolate** or **Sonicake Pocket Control** app to send standard MIDI Program Change (PC) or Control Change (CC) messages:

| MIDI Message | Value | Katana MkII Action |
| :--- | :---: | :--- |
| **Program Change (`PC`)** | `0` | Select **`PANEL`** |
| **Program Change (`PC`)** | `1` – `4` | Select **`A1` – `A4`** |
| **Program Change (`PC`)** | `5` – `8` | Select **`B1` – `B4`** |
| **Control Change (`CC 16`)** | `0` / `127` | **Booster** OFF / ON |
| **Control Change (`CC 17`)** | `0` / `127` | **MOD** OFF / ON |
| **Control Change (`CC 18`)** | `0` / `127` | **FX** OFF / ON |
| **Control Change (`CC 19`)** | `0` / `127` | **Delay 1** OFF / ON |
| **Control Change (`CC 20`)** | `0` / `127` | **Reverb** OFF / ON |
| **Control Change (`CC 21`)** | `0` / `127` | **EQ** OFF / ON |
| **Control Change (`CC 22`)** | `127` | **Delay 1 Tap Tempo** |
| **Control Change (`CC 7`)** | `0–127` | **Digital Master / Foot Volume** (`0–100`) |
| **Control Change (`CC 11`)** | `0–127` | **Wah / Pedal FX Expression** (`0–100`) |
| **Raw SysEx (`F0 ... F7`)** | Any | Passed directly through to Katana MkII USB |

## Disconnecting & Reconnecting from the UI

Need to connect your Chocolate pedal to your phone's CubeSuite app to reprogram its buttons without Kaze-Katana grabbing it back?

![BLE Disconnect Confirmation Dialog](/img/screenshots/modal-ble-disconnect.png)

1. Click the blue **`BLE: <name>`** pill in the top bar.
2. Confirm in the **Disconnect BLE-MIDI Pedal** dialog by clicking **`DISCONNECT`**.
   - Kaze-Katana drops the BLE link and **pauses auto-scanning**, changing the pill to muted **`BLE: <name> (OFF)`**.
3. When you're ready to play again, simply click **`BLE: <name> (OFF)`** — Kaze-Katana immediately resumes scanning (`BLE: SCANNING…`) and auto-reconnects to your pedal.
