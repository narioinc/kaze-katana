---
title: 6-Button DIY GPIO Footswitch
sidebar_position: 3
---

In addition to wireless Bluetooth MIDI pedals, Kaze-Katana supports a zero-latency **6-button hardwired footswitch** connected directly to ESP32-S3 GPIOs (`footswitch.c`).

## Pinout & Mapping

All 6 inputs use **internal pull-up resistors** and are **active-low** — simply wire each momentary stomp switch between its GPIO pin and **`GND`**.

| Button | ESP32-S3 GPIO | Short Press | Long Press (~600 ms) |
| :--- | :---: | :--- | :--- |
| **Switch 1** | `GPIO 4` | Channel **A1** (or **B1** in Bank B) | — |
| **Switch 2** | `GPIO 5` | Channel **A2** (or **B2** in Bank B) | — |
| **Switch 3** | `GPIO 6` | Channel **A3** (or **B3** in Bank B) | — |
| **Switch 4** | `GPIO 7` | Channel **A4** (or **B4** in Bank B) | — |
| **Switch 5** | `GPIO 15` | Toggle **Bank A ↔ Bank B** | Switch to **`PANEL`** (`0`) |
| **Switch 6** | `GPIO 16` | **Delay 1 Tap Tempo** | — |

## Interrupt-Driven Low-Power Design

The footswitch task uses `GPIO_INTR_ANYEDGE` hardware interrupts (`ulTaskNotifyTake(portMAX_DELAY)`), consuming **0% CPU** while idle and waking instantly on the first falling edge with 25 ms software debouncing. Every press also resets the auto-sleep idle timer.
