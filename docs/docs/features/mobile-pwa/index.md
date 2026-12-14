---
title: Mobile & Tablet PWA
sidebar_position: 6
---

Because **Wireless Katana Studio** is embedded directly in ESP32-S3 flash as a ~90 KB gzipped **Progressive Web App (PWA)**, there is no App Store approval, no sideloading, and no PC server needed.

![Mobile Responsive PWA View](/img/screenshots/mobile-pwa.png)

## Responsive Layout

The UI adapts cleanly across phones (`<= 640px`), tablets (`<= 960px`), and desktops:
- Wrapping connection & utility bars with touch-friendly button sizing.
- Auto-fit rotary knob grids and horizontal touch-scrolling Signal Chain strip with snap alignment.
- Full-height scrollable modals (`90dvh`) with iOS notch / home-bar safe-area insets.

## Installing to Your Home Screen

### iPhone & iPad (Safari)
1. Open **`http://kaze-katana.local`** in Safari.
2. Tap the **Share** button (`□↑`) in the bottom bar.
3. Scroll down and tap **Add to Home Screen**.
4. Launch **Kaze-Katana** from your home screen for a full-screen, native-feeling studio app.

### Android (Chrome)
1. Open **`http://kaze-katana.local`** in Chrome.
2. Tap the **⋮** menu and select **Install app** (or **Add to Home screen**).
