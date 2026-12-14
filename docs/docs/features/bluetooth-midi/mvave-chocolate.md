---
title: M-VAVE Chocolate / Chocolate Plus
sidebar_position: 2
---

The **M-VAVE Chocolate**, **Chocolate 2**, and **Chocolate Plus** are ultra-affordable 4-button rechargeable BLE-MIDI footswitches that pair directly with Kaze-Katana out of the box.

## Step 1: Configure in CubeSuite App

1. If already paired with Kaze-Katana, click the blue **`BLE`** pill in Wireless Katana Studio → **`DISCONNECT`** so your phone can connect to the Chocolate.
2. Open the **CubeSuite** app on your phone (or desktop) and connect to **`FootCtrl`** / **`Chocolate`**.
3. Choose **Advanced Custom Mode** (or **Program Change A/B** mode for instant channel switching).

### Quick Channel Switching (`A1–A4` / `B1–B4`)
Assign each footswitch (`A`, `B`, `C`, `D`) to send **MIDI Channel 1, Program Change (`PC`)**:
- **Bank 1:** `A = PC 1` (**A1**), `B = PC 2` (**A2**), `C = PC 3` (**A3**), `D = PC 4` (**A4**)
- **Bank 2:** `A = PC 5` (**B1**), `B = PC 6` (**B2**), `C = PC 7` (**B3**), `D = PC 8` (**B4**)
- **Optional:** Assign `PC 0` to a long press (or Bank 3) for **`PANEL`**.

### Stompbox Effect Toggles
Set a footswitch to **Step Short / Toggle (Bank A ↔ Bank B)** with **Control Change (`CC`)**:
- **`CC 16`** (`127` / `0`) → **Booster**
- **`CC 17`** (`127` / `0`) → **MOD**
- **`CC 18`** (`127` / `0`) → **FX**
- **`CC 19`** (`127` / `0`) → **Delay 1**
- **`CC 20`** (`127` / `0`) → **Reverb**
- **`CC 21`** (`127` / `0`) → **EQ**
- **`CC 22`** (`127`) → **Delay 1 Tap Tempo**

### Expression Pedal (`EXP` Jack)
Configure the Chocolate's expression pedal jack in CubeSuite:
- **`CC 7`** (`0–127`) → **Digital Master / Foot Volume**
- **`CC 11`** (`0–127`) → **Pedal FX / Wah Position**

## Step 2: Connect to Kaze-Katana

1. Disconnect and close **CubeSuite** on your phone.
2. In Wireless Katana Studio, select **`M-VAVE Chocolate / Plus`** in the top-bar BLE dropdown (saved in ESP32 NVS).
3. Click **`BLE: SCANNING…`** (or **`BLE: (OFF)`**) — Kaze-Katana locks onto `FootCtrl` / `Chocolate` automatically and shows the connected pedal name in the top bar.
4. Open **`MIDI LOGS`** → **`BLE MIDI`** to confirm live PC/CC messages on every press.
