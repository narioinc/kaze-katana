---
title: 3D-Printable Slim Enclosure
sidebar_position: 4
---

Kaze-Katana ships with a custom-engineered, support-free slim enclosure in the `cad/` directory designed specifically for the **ESP32-S3-DevKitC**, **103048 LiPo**, **TP4056 USB-C**, and **SPDT slide switch**.

## Dimensions & Design Highlights

- **Outer Envelope:** `68.4 × 87.0 × 17.6 mm`
- **Support-Free FDM Printing:** Both base and lid print flat on the build plate with zero supports required.
- **45° Flared USB-C Cutouts:** Oversized chamfered openings on both the ESP32-S3 and TP4056 USB-C ports accommodate thick, overmolded guitar/USB cables without interference.
- **3-Axis Snug TP4056 Cradle:** Holds the TP4056 firmly with pad-free lid clamp pillars (clear of solder pads) and an open internal wiring channel into the ESP32 bay.
- **Print-in-Place `BOOT` & `RST` Flexure Buttons:** Softened `12.5 mm` cantilever buttons aligned directly over the DevKitC's tactile switches.
- **Precision LED Sight Holes:** Dedicated holes over the ESP32's `P302` WS2812B RGB LED and the TP4056's `LED1` / `LED2` charging LEDs.
- **Engraved Top Shell:** Debossed `KAZE-KATANA` branding on the lid.
- **Fasteners:** Counterbored for **4 × M2.5 DIN 912 Allen Socket Head Cap Screws** (plus 2 × M2 screws for the SPDT switch flange).

## CAD Files in `cad/` (Standard 103048 Battery)

| File | Format | Purpose |
| :--- | :--- | :--- |
| `cad/kaze_katana_base.stl` | STL | Ready-to-slice bottom shell (`68.4 × 87.0 × 17.6 mm`) |
| `cad/kaze_katana_lid.stl` | STL | Ready-to-slice top shell with flexure buttons & engraving |
| `cad/kaze_katana_base.step` / `lid.step` | STEP | B-Rep CAD for CNC or modifications |
| `cad/kaze_katana_enclosure.FCStd` | FreeCAD | Full native FreeCAD assembly with external component STEP models |
| `cad/kaze_katana_enclosure.scad` | OpenSCAD | Parametric source file |

## 5000 mAh Extended-Battery Enclosure (`cad/5000mah/`)

For multi-gig runtime without recharging, a dedicated extended-battery enclosure variant lives in `cad/5000mah/`. It preserves the exact same `17.6 mm` slim height and all hardware features (flared USB-C ports, 3-axis TP4056 cradle, `BOOT`/`RST` flexure buttons, LED sight holes, SPDT switch mount, and M2.5 SHCS bosses) while expanding the battery bay to fit a **`10 × 52 × 58 mm` (5000 mAh) LiPo cell**.

- **Outer Envelope:** `88.4 × 99.0 × 17.6 mm`
- **Battery Bay:** Fits `52.0 × 58.0 × 10.0 mm` cell with `1.0 mm` side clearance, `1.65 mm` rear boss clearance, and a centered underside lid hold-down pad.
- **Estimated Runtime:** ~3.3× the standard 1500 mAh `103048` pack.

| File | Format | Purpose |
| :--- | :--- | :--- |
| `cad/5000mah/kaze_katana_5000mah_base.stl` | STL | Ready-to-slice bottom shell (`88.4 × 99.0 × 17.6 mm`) |
| `cad/5000mah/kaze_katana_5000mah_lid.stl` | STL | Ready-to-slice top shell with flexure buttons & engraving |
| `cad/5000mah/kaze_katana_5000mah_base.step` / `lid.step` | STEP | B-Rep CAD for CNC or modifications |
| `cad/5000mah/kaze_katana_5000mah_enclosure.FCStd` | FreeCAD | Full native FreeCAD assembly with 5000 mAh cell + component STEP models |
| `cad/5000mah/kaze_katana_5000mah.scad` | OpenSCAD | Parametric source file |

## Recommended FDM Print Settings

- **Material:** PLA+ or PETG (PETG recommended for slightly more resilient `BOOT`/`RST` flexure buttons)
- **Layer Height:** `0.20 mm` (0.4 mm nozzle)
- **Perimeters / Walls:** `3` walls, `20%` gyroid infill
- **Supports:** **None**
