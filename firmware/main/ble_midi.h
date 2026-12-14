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

// Custom BLE-MIDI Mapping Table (persisted in NVS, up to 24 rules)
#define BLE_MIDI_MAX_RULES 24

#define BLE_MSG_NONE 0
#define BLE_MSG_PC   1
#define BLE_MSG_CC   2

typedef enum {
    BLE_ACT_NONE       = 0,
    BLE_ACT_CH_PANEL   = 1,
    BLE_ACT_CH_A1      = 2,
    BLE_ACT_CH_A2      = 3,
    BLE_ACT_CH_A3      = 4,
    BLE_ACT_CH_A4      = 5,
    BLE_ACT_CH_B1      = 6,
    BLE_ACT_CH_B2      = 7,
    BLE_ACT_CH_B3      = 8,
    BLE_ACT_CH_B4      = 9,
    BLE_ACT_CH_NEXT    = 10,
    BLE_ACT_CH_PREV    = 11,
    BLE_ACT_SOLO_BOOST = 12,
    BLE_ACT_BOOSTER_SW = 13,
    BLE_ACT_MOD_SW     = 14,
    BLE_ACT_FX_SW      = 15,
    BLE_ACT_DELAY_SW   = 16,
    BLE_ACT_REVERB_SW  = 17,
    BLE_ACT_EQ_SW      = 18,
    BLE_ACT_TAP_TEMPO  = 19,
    BLE_ACT_MASTER_VOL = 20,
    BLE_ACT_WAH_EXPR   = 21,
    BLE_ACT_GAIN_EXPR  = 22,
} ble_midi_action_t;

typedef struct __attribute__((packed)) {
    uint8_t msg_type; // BLE_MSG_PC or BLE_MSG_CC
    uint8_t number;   // PC # or CC # (0..127)
    uint8_t action;   // ble_midi_action_t
} ble_midi_rule_t;

typedef void (*ble_midi_state_cb_t)(uint8_t ble_state, const char *peer_name);

esp_err_t ble_midi_init(ble_midi_state_cb_t state_cb);

bool ble_midi_is_connected(void);
void ble_midi_get_peer_name(char *out, size_t max_len);
void ble_midi_disconnect(void);
void ble_midi_reconnect(void);
void ble_midi_set_target(uint8_t target);
uint8_t ble_midi_get_target(void);

// Custom mapping API
void ble_midi_notify_channel(uint8_t ch_id);
size_t ble_midi_build_map_frame(uint8_t *out_buf, size_t max_len);
void ble_midi_set_map(const ble_midi_rule_t *rules, size_t count);
void ble_midi_reset_map(void);

#ifdef __cplusplus
}
#endif
