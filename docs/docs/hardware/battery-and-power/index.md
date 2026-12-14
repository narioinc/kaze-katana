---
title: Battery & Power
sidebar_position: 3
---

Kaze-Katana is designed to run completely untethered from wall power using an internal **`103048` 3.7 V LiPo cell (~1500 mAh)** charged via a **TP4056 USB-C** board with DW01A over-discharge protection.

## Expected Battery Runtime (103048 · 1500 mAh)

| Usage Mode | Average Current | Estimated Runtime |
| :--- | :---: | :---: |
| **Active Studio Editing** (USB + Wi-Fi `MIN_MODEM` + BLE + DFS) | ~95 mA | **~15–16 hours** |
| **Pedal / Playing Idle** (USB + Wi-Fi `MAX_MODEM` + BLE + LED Heartbeat) | ~65 mA | **~22–24 hours** |
| **Auto Deep Sleep** (Katana powered off for >5 min, stock DevKitC) | ~15 mA | **~4 days standby** |
| **SPDT Switch OFF** (storage) | **0 µA** | **Months** |

:::note Why Deep Sleep Draws ~15 mA on DevKitC
While the ESP32-S3 chip itself drops to ~8 µA in Deep Sleep, a stock ESP32-S3-DevKitC draws ~12–20 mA through its onboard LDO, CH343 USB-UART chip, and power LED. Auto Deep Sleep protects your battery if you forget to flip the switch after turning off your amp; flip the physical **SPDT switch OFF** when packing up for storage.
:::

## Child Guide
- **[Automatic Sleep & Power-Saving Architecture](/hardware/battery-and-power/sleep-and-power-saving)**
