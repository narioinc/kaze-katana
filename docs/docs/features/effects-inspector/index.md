---
title: Effects Inspector
sidebar_position: 3
---

Selecting any stomp tile in the Signal Chain opens its live parameter deck in the **Effects Inspector**.

![Reverb Effect Inspector](/img/screenshots/inspector-reverb.png)

## Core Controls

- **Block Power Toggle:** Turn the selected effect block ON or OFF.
- **Color Slot Switcher (`GREEN` / `RED` / `YELLOW`):** Switch between the 3 stored effect slots for **Booster**, **MOD**, **FX**, **Delay**, and **Reverb** (for example, Reverb color slot writes directly to MkII address `0x6000063D`).
- **Effect Type Selector:** Change the active algorithm inside the currently selected color slot (e.g., *Spring*, *Plate*, *Hall*, *Room*, *Modulate* for Reverb; *Blues Driver*, *Tube Screamer*, *Metal Zone*, *Muff Fuzz*, etc. for Booster).
- **Real-Time Rotary Knobs:** Every parameter updates the Katana MkII immediately via throttled binary WebSocket SysEx frames.

## Child Guides
- **[Deep MOD (FX1) & FX (FX2) Per-Effect Knobs](/features/effects-inspector/deep-mod-fx)**
- **[Tap Tempo, Pedal FX, Send/Return & Noise Gate](/features/effects-inspector/tap-tempo-and-loops)**
