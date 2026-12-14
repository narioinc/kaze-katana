#pragma once

#include <stdbool.h>
#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Start NimBLE BLE-MIDI Central scanner/client.
 *        Auto-connects to M-VAVE Chocolate / Chocolate 2, Sonicake Pocket Control,
 *        and any standard BLE-MIDI (03B80E5A-EDE8-4B33-A751-6CE34EC4C700) controller.
 *
 * Default MIDI -> Katana MkII Mapping:
 *   PC 0..8   -> Channel Select (0=PANEL, 1..4=A1..A4, 5..8=B1..B4)
 *   CC 16     -> Booster SW (val >= 64 ON, < 64 OFF)
 *   CC 17     -> MOD SW
 *   CC 18     -> FX SW
 *   CC 19     -> Delay SW
 *   CC 20     -> Reverb SW
 *   CC 21     -> EQ SW
 *   CC 22     -> Delay 1 Tap Tempo (on val >= 64)
 *   CC 7      -> Master / Foot Volume (0..127 -> 0..100)
 *   CC 11     -> Pedal FX Wah Position (0..127 -> 0..100)
 *   SysEx     -> Forwarded raw (F0..F7) to Katana
 */
// BLE state reported in WS_OP_STATUS byte 4 (low nibble)
#define BLE_STATE_SCANNING     0
#define BLE_STATE_CONNECTED    1
#define BLE_STATE_DISCONNECTED 2  // Manually disconnected by user (scan paused)

// BLE target profile reported in WS_OP_STATUS byte 4 (high nibble)
#define BLE_TARGET_ANY             0
#define BLE_TARGET_POCKET_CONTROL  1
#define BLE_TARGET_MVAVE_CHOCOLATE 2

typedef void (*ble_midi_state_cb_t)(uint8_t ble_state, const char *peer_name);

esp_err_t ble_midi_init(ble_midi_state_cb_t state_cb);

bool ble_midi_is_connected(void);
void ble_midi_get_peer_name(char *out, size_t max_len);
void ble_midi_disconnect(void);
void ble_midi_reconnect(void);
void ble_midi_set_target(uint8_t target);
uint8_t ble_midi_get_target(void);

#ifdef __cplusplus
}
#endif
