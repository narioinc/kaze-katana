---
title: TP4056 Charging LEDs (LED1 & LED2)
sidebar_position: 1
---

The Kaze-Katana top lid includes two dedicated sight holes positioned directly above **`LED1`** and **`LED2`** on the internal **TP4056 USB-C** LiPo charging board so you can monitor battery charging without opening the enclosure.

## Charging Indicator States

| LED | Color | State | Meaning |
| :--- | :--- | :--- | :--- |
| **`LED1` (CHRG)** | <span className="led-swatch" style={{background:'#ef4444'}} /> **Red** | Solid ON | Battery is actively charging via the TP4056 USB-C port |
| **`LED2` (STDBY)** | <span className="led-swatch" style={{background:'#38bdf8'}} /> **Blue / Green** | Solid ON | Battery is **100% charged** (charge terminated at 4.2 V) |
| **Both LEDs** | Off | Off | No USB-C charger plugged into the TP4056 port |

:::tip Best Practice While Charging
You can charge with the main **SPDT power switch OFF** for fastest charging (~2 hours for a depleted 103048 1500 mAh cell at standard 1 A charge current).
:::
