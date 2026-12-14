---
title: Wi-Fi Setup & First Connection
sidebar_position: 2
---

On first boot (or after a Wi-Fi factory reset), Kaze-Katana launches a temporary setup access point so you can join your local Wi-Fi network.

## Step 1: Join the Setup AP

1. Power on Kaze-Katana. The onboard RGB LED turns **solid blue** (`AP Setup Mode`).
2. On your phone, tablet, or laptop, connect to the open Wi-Fi network:
   - **SSID:** `Kaze-Katana-Setup`
3. Open a browser and navigate to **`http://192.168.4.1`**.
4. Enter your Wi-Fi **SSID** and **Password**, then click **Save & Connect**.

The credentials are saved to ESP32 NVS flash and the board reboots into Station (STA) mode.

## Step 2: Open Wireless Katana Studio

1. Reconnect your phone or computer to your normal Wi-Fi network.
2. Open **`http://kaze-katana.local`** in your browser.
   - The Studio UI connects automatically over binary WebSocket (`ws://kaze-katana.local/ws`) and pulls all live parameters from your Katana MkII.
3. Check the top-bar connection LED:
   - **Green LED:** Bridge + Katana MkII USB online.
   - **Amber LED:** Bridge online, waiting for Katana MkII USB cable / amp power.
   - **Off:** WebSocket disconnected.

![Top Bar Connection Controls](/img/screenshots/top-bar-ble.png)

## Resetting Wi-Fi Credentials

If you move to a different rehearsal space or router:
- **Hold the physical `BOOT` button for 3 seconds** until the RGB LED blinks **fast red**.
- Kaze-Katana clears the stored Wi-Fi credentials and reboots into `Kaze-Katana-Setup` (**solid blue** LED).
- You can also visit `http://kaze-katana.local/setup` at any time while connected to change credentials without touching the board.
