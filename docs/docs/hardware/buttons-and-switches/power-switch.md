---
title: Main Power Switch (SPDT)
sidebar_position: 2
---

The side-mounted **SPDT slide switch** sits inline between the TP4056 battery protection output (`OUT+`) and the ESP32-S3 power input (`5V` / boost or `3V3` regulator).

## Why a Physical Power Switch Matters

- **True 0 µA Storage Cutoff:** Even in ESP32-S3 Deep Sleep (~8 µA chip draw), a stock ESP32-S3-DevKitC board still draws ~12–20 mA through its onboard LDO, CH343 UART chip, and red power LED. Flipping the SPDT switch OFF disconnects the battery completely so your 103048 LiPo stays charged for months in your gig bag.
- **Safe Charging While Off:** Because the switch is wired *after* the TP4056 `OUT+` pad (between `OUT+` and the ESP32-S3), you can flip the switch **OFF** and plug USB-C into the **TP4056** port to charge the battery at full speed without powering the ESP32.

## Mechanical Mounting

- The switch sits in a dedicated recessed cutout on the enclosure wall with two **M2** flange screw holes clear of internal ribs so the slide actuator stays flush and snag-free.
