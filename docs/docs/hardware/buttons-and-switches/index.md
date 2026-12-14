---
title: Buttons & Switches
sidebar_position: 1
---

Kaze-Katana exposes three physical controls directly through its slim enclosure, plus an optional 6-button external GPIO footswitch header:

| Control | Location | Primary Function |
| :--- | :--- | :--- |
| **`BOOT` Push Button** | Top shell print-in-place flexure button (`GPIO 0`) | Wake from Deep Sleep, hold 3 s to factory-reset Wi-Fi, or hold during `RST` for USB bootloader |
| **`RST` Push Button** | Top shell print-in-place flexure button (`EN`) | Hardware reset / reboot ESP32-S3 |
| **Main Power Slide Switch** | Side wall cutout (SPDT) | Complete 0 µA hardware battery disconnect |
| **6-Button DIY Footswitch** | Internal GPIOs `4, 5, 6, 7, 15, 16` + `GND` | Hardwired channel switching, Bank A/B, Panel, and Tap Tempo |

## Child Guides
- **[`BOOT` and `RST` Buttons](/hardware/buttons-and-switches/boot-and-reset)**
- **[SPDT Main Power Switch](/hardware/buttons-and-switches/power-switch)**
- **[6-Button DIY GPIO Footswitch](/hardware/buttons-and-switches/gpio-footswitch)**
