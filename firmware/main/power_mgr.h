#pragma once

#include <stdbool.h>
#include "esp_err.h"

/**
 * Initialize Dynamic Frequency Scaling (DFS), adaptive Wi-Fi modem sleep,
 * and the automatic idle Deep Sleep safety timer.
 */
esp_err_t power_mgr_init(bool ap_mode);

/** Notify power manager when Katana USB Host connects or disconnects. */
void power_mgr_set_usb_connected(bool connected);

/** Notify power manager when active WebSocket client count changes. */
void power_mgr_set_ws_clients(int count);

/** Notify power manager when Wi-Fi OTA starts/stops (disables modem sleep during OTA). */
void power_mgr_set_ota_active(bool active);

/** Record user/MIDI/WS activity to reset the auto-sleep idle timer. */
void power_mgr_note_activity(void);
