---
title: Sonicake Pocket Control (QCT-4)
sidebar_position: 1
---

The **Sonicake Pocket Control (QCT-4)** is a compact 4-footswitch wireless BLE-MIDI pedal that pairs directly with Kaze-Katana.

## Step 1: Prepare to Configure in Sonicake Link

1. If your Pocket Control is already connected to Kaze-Katana, click the blue **`BLE: Pocket Control`** pill in Wireless Katana Studio → **`DISCONNECT`** (this pauses Kaze-Katana's scanner so your phone can connect).
2. Open the **Sonicake Link** app on your phone and connect to your **Pocket Control**.

:::info Standard BLE-MIDI vs. "Control Target"
Do **not** use Sonicake Link's *"Connect to the Control Target"* feature — that mode is proprietary to Sonicake's own Pocket Master / Valeton slave protocol. Instead, let **Kaze-Katana** connect directly to your Pocket Control over standard BLE-MIDI!
:::

## Step 2: Configure Pro / Custom Mode

1. Switch your Pocket Control to **Pro / Custom Mode** (or edit a user bank with **BLE MIDI output enabled** — note that Preset `P1` has BLE output enabled by default, whereas unused custom banks need BLE output enabled on their messages).
2. Set **MIDI Channel** to **`1`** (Kaze-Katana accepts all MIDI channels `1–16`).

### Recommended Layout A — Bank A Channels (`A1–A4`)
Configure slot **`01`** on each footswitch as **Program Change (`PC`)**:

| Footswitch | MIDI Type | Data 1 | Katana MkII Action |
| :---: | :---: | :---: | :--- |
| **A** | `PC` | `1` | Channel **A1** |
| **B** | `PC` | `2` | Channel **A2** |
| **C** | `PC` | `3` | Channel **A3** |
| **D** | `PC` | `4` | Channel **A4** |

*(For Bank B, create a second bank with `PC 5`, `PC 6`, `PC 7`, `PC 8`. Use `PC 0` on a dedicated switch or long press for **`PANEL`**.)*

### Recommended Layout B — Stompbox Toggles
Configure each footswitch as a **Toggle / Step Control Change (`CC`)** alternating `127` (ON) and `0` (OFF):

| Footswitch | MIDI Type | CC # | ON / OFF Values | Katana MkII Action |
| :---: | :---: | :---: | :---: | :--- |
| **A** | `CC` | `16` | `127` / `0` | **Booster** ON / OFF |
| **B** | `CC` | `17` | `127` / `0` | **MOD** ON / OFF |
| **C** | `CC` | `19` | `127` / `0` | **Delay 1** ON / OFF |
| **D** | `CC` | `20` | `127` / `0` | **Reverb** ON / OFF |

*(Other supported CCs: `CC 18` = FX, `CC 21` = EQ, `CC 22` = Delay 1 Tap Tempo.)*

:::tip 16-Slot Unused `PC 0` Protection (Built-In!)
Each Pocket Control footswitch supports up to **16 simultaneous MIDI slots (`01–16`)**, and unused slots default to `Ch 1, PC 0`. For best performance, disable/delete slots `02–16` in Sonicake Link — and even if you leave them enabled, Kaze-Katana automatically filters out trailing `PC 0` bursts and `0x00` BLE packet padding so your amp stays locked on the right channel!
:::

## Step 3: Expression Pedal (Optional)

Plug a TRS expression pedal (up to 25 kΩ) into the Pocket Control's `EXP/MIDI OUT` jack and assign it in Sonicake Link to:
- **`CC 7`** (`0–127`) → **Digital Master / Foot Volume**
- **`CC 11`** (`0–127`) → **Pedal FX / Wah Position**

## Step 4: Connect to Kaze-Katana

1. Save your bank in Sonicake Link and **close/disconnect the app** on your phone so Pocket Control's blue LED starts blinking.
2. In Wireless Katana Studio, select **`Sonicake Pocket Control`** in the top-bar BLE dropdown (or click **`BLE: SCANNING…`** / **`BLE: (OFF)`**).
3. Open **`MIDI LOGS`** → **`BLE MIDI`** and stomp **A / B / C / D** to verify live switching!
