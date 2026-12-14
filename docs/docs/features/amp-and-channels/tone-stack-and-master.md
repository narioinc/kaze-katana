---
title: Tone Stack, Cab Resonance & Master
sidebar_position: 1
---

The **Amp Faceplate** gives you tactile SVG rotary knobs with real-time throttled SysEx updates (smooth dragging without flooding the Katana's MIDI buffer).

![Amp Faceplate Controls](/img/screenshots/amp-faceplate.png)

## How to Adjust Rotary Knobs

- **Drag vertically** (up to increase, down to decrease) on any knob with mouse or touch.
- **Scroll wheel** over a knob for fine-grained single-step adjustments.
- Numeric readouts below each knob update live as you turn them.

## Amplifier Sections

1. **Amp Voice & Variation:**
   - Select from the 5 core MkII voices: **`ACOUSTIC`**, **`CLEAN`**, **`CRUNCH`**, **`LEAD`**, and **`BROWN`**.
   - Toggle **`VARIATION`** to switch each voice to its alternate MkII voicing.
2. **Preamp & Tone Stack:**
   - **`GAIN`** — Preamp drive/saturation (`0–100`).
   - **`VOLUME`** — Channel volume (`0–100`).
   - **`BASS`**, **`MIDDLE`**, **`TREBLE`** — 3-band EQ (`0–100`).
   - **`PRESENCE`** — Power-amp high-end sheen (`0–100`).
3. **Cabinet Resonance:**
   - Switch between **`VINTAGE`**, **`MODERN`**, and **`DEEP`** speaker-cabinet resonance profiles.
4. **Digital Master Volume (`MASTER`):**
   - The Katana MkII's physical Master knob is purely analog and cannot be moved over MIDI.
   - Kaze-Katana maps the **`MASTER`** knob to the Katana's post-amp digital foot-volume level (`0x60000561`), giving you full wireless control over overall output loudness from across the room!
