---
title: LEDs & Visual Indicators
sidebar_position: 2
---

Kaze-Katana provides immediate at-a-glance status feedback through the ESP32-S3-DevKitC's onboard **WS2812B RGB LED (`GPIO 48`)**, visible directly through a dedicated precision sight hole in the top enclosure shell.

## Onboard RGB Status LED Reference (`GPIO 48`)

| Color & Pattern | Firmware State | Meaning |
| :--- | :--- | :--- |
| <span className="led-swatch" style={{background:'#f59e0b'}} /> **Amber Slow Blink** (400 ms) | `LED_STATE_WIFI_CONNECTING` | Booting and connecting to your saved Wi-Fi network |
| <span className="led-swatch" style={{background:'#3b82f6'}} /> **Solid Blue** | `LED_STATE_AP_SETUP` | Setup AP active (`Kaze-Katana-Setup` at `http://192.168.4.1`) |
| <span className="led-swatch" style={{background:'#22c55e'}} /> **Green Slow Blink** (600 ms) | `LED_STATE_WIFI_NO_USB` | Wi-Fi online (`kaze-katana.local`), waiting for Katana MkII USB connection |
| <span className="led-swatch" style={{background:'#22c55e'}} /> **Solid Green** → **Dim Heartbeat** | `LED_STATE_READY` | Wi-Fi + Katana MkII USB online and ready! Solid green for 30 s, then switches to a **60 ms dim green pulse every 5 s** to save battery |
| <span className="led-swatch" style={{background:'#06b6d4'}} /> **Brief Cyan Flash** | Activity Pulse | Live SysEx, WebSocket, or Bluetooth MIDI pedal traffic |
| <span className="led-swatch" style={{background:'#a855f7'}} /> **Purple Fast Blink** (100 ms) | `LED_STATE_OTA_UPDATING` | Receiving Wi-Fi OTA firmware update — do not power off |
| <span className="led-swatch" style={{background:'#ef4444'}} /> **Red Fast Blink** (100 ms) | `LED_STATE_RESETTING` / Error | `BOOT` held 3 s (clearing Wi-Fi credentials) or bridge error |
| <span className="led-swatch" style={{background:'#27272a', border:'1px solid #52525b'}} /> **LED Off** | Deep Sleep / Power Off | Device is in 5-minute Auto Deep Sleep (press `BOOT` to wake) or SPDT switch is OFF |

:::info Event-Driven RMT Control
The LED driver (`status_led.c`) only transmits RMT frames when the color actually changes — eliminating constant 20 Hz CPU wakeups while keeping stage/desk visibility comfortable (brightness capped at `32/255`, `10/255` in heartbeat mode).
:::

## Child Guide
- **[TP4056 Battery Charging LEDs (`LED1` & `LED2`)](/hardware/leds-and-indicators/charging-leds)**
