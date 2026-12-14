---
title: .TSL LiveSet Import & Export
sidebar_position: 1
---

Kaze-Katana is compatible with standard **Boss Tone Studio (`.tsl`)** patch files so you can load community tones or back up your own creations directly from your phone or laptop.

![Wireless Katana Studio Utility Bar](/img/screenshots/studio-overview.png)

## Exporting Your Current Patch

1. Click **`EXPORT .TSL`** in the utility bar.
2. Your browser downloads `<patch_name>.tsl` containing the live patch parameters in Boss Tone Studio JSON format.

## Importing a `.tsl` Patch

1. Click **`IMPORT .TSL`** in the utility bar.
2. Select a `.tsl` (or `.json`) Katana patch file from your device.
3. Kaze-Katana parses the patch and streams every parameter to your Katana MkII's live buffer, displaying a confirmation toast with the patch name and applied parameter count.
4. If you want to keep the imported patch permanently, click **`SAVE TO CH`** to write it into `A1–A4` or `B1–B4`.
