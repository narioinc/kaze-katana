---
title: Patch Management & Global Settings
sidebar_position: 4
---

Edit, rename, and permanently store patches into your Katana MkII's onboard memory channels without ever plugging your amp into a computer.

![Save Patch to Channel Modal](/img/screenshots/modal-save-patch.png)

## Renaming the Active Patch

1. Click the patch name in the **green-tinted LCD display** in the top bar (e.g., `CRUNCH LEAD MkII`).
2. Type a new name (up to 16 ASCII characters) and press **`Enter`**.

## Saving a Patch to a Channel (`A1–A4`, `B1–B4`)

Any knob tweaks you make live in the Katana's temporary edit buffer until saved:

1. Click **`SAVE TO CH`** in the utility action bar.
2. Confirm or edit the 16-character patch name.
3. Select the target memory slot (**`A1`–`A4`** or **`B1`–`B4`**).
4. Click **`WRITE TO KATANA`** (sends Katana write command `0x7F000104`).

Your patch — including any Sneaky Amp, Deep FX settings, and Signal Chain routing — is now permanently stored inside the amp.

## Child Guides
- **[Importing & Exporting `.tsl` LiveSets](/features/patch-management/tsl-import-export)**
- **[Global 10-Band EQ, Air Feel & Stereo Expand](/features/patch-management/global-eq-air-feel)**
