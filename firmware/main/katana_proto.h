#pragma once

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

// Compact Binary WebSocket Opcodes
#define WS_OP_SET_PARAM   0x01  // C->S: [0x01][addr:4B][data:N]
#define WS_OP_QUERY_PARAM 0x02  // C->S: [0x02][addr:4B][size:4B]
#define WS_OP_PARAM_DATA  0x03  // S->C: [0x03][addr:4B][data:N]
#define WS_OP_RAW_SYSEX   0x04  // Both: [0x04][F0 .. F7]
#define WS_OP_STATUS      0x05  // S->C: [0x05][usb_conn][model][editor_mode]
#define WS_OP_ERROR       0x06  // S->C: [0x06][err_code]
#define WS_OP_PING        0x07  // Both: [0x07][optional payload]
#define WS_OP_BLE_CTRL    0x08  // C->S: [0x08][0=disconnect, 1=reconnect, 2+target]
#define WS_OP_LOG         0x09  // S->C: [0x09][log_src][UTF-8 text...]
#define WS_OP_BLE_MAP     0x0A  // Both: [0x0A][0=get, 1=set+count+rules, 2=reset] / S->C: [0x0A][count][rules...]
#define WS_OP_BLE_EVENT   0x0B  // S->C: [0x0B][status][d1][d2] (for MIDI Learn)

// Log source IDs for WS_OP_LOG
#define KATANA_LOG_SYS    0x00
#define KATANA_LOG_USB_TX 0x01
#define KATANA_LOG_USB_RX 0x02
#define KATANA_LOG_BLE_RX 0x03
#define KATANA_LOG_FS     0x04

// Katana model IDs reported in WS_OP_STATUS
#define KATANA_MODEL_UNKNOWN 0x00
#define KATANA_MODEL_MKI     0x01
#define KATANA_MODEL_MKII    0x02

// Error codes reported in WS_OP_ERROR
#define KATANA_ERR_BAD_FRAME   0x01
#define KATANA_ERR_NOT_CONN    0x02
#define KATANA_ERR_QUEUE_FULL  0x03

typedef void (*katana_proto_ws_broadcast_cb_t)(const uint8_t *frame, size_t len);

/**
 * @brief Initialize Katana SysEx protocol engine (TX pacing queue + USB Host).
 */
esp_err_t katana_proto_init(katana_proto_ws_broadcast_cb_t broadcast_cb);

/**
 * @brief Handle an incoming binary WebSocket frame from a client.
 *        Returns 0 on success, or a KATANA_ERR_* code if invalid.
 */
uint8_t katana_proto_handle_ws_frame(const uint8_t *frame, size_t len);

#define KATANA_STATUS_MAX_LEN 40

/**
 * @brief Build the WS_OP_STATUS frame into out_buf (up to KATANA_STATUS_MAX_LEN bytes):
 *        [WS_OP_STATUS][usb_conn][model][editor_mode][ble_conn][ble_name...]
 */
size_t katana_proto_build_status_frame(uint8_t *out_buf, size_t max_len);

/**
 * @brief Update BLE-MIDI pedal connection state (0=scanning, 1=connected, 2=paused) and broadcast WS_OP_STATUS.
 */
void katana_proto_set_ble_state(uint8_t ble_state, const char *peer_name);

/**
 * @brief Broadcast a compact live log line to connected WebSocket clients ([WS_OP_LOG][src][text]).
 */
void katana_proto_emit_log(uint8_t src, const char *fmt, ...);

/**
 * @brief Broadcast a raw binary frame to connected WebSocket clients (e.g. WS_OP_BLE_MAP / WS_OP_BLE_EVENT).
 */
void katana_proto_broadcast_raw(const uint8_t *frame, size_t len);

#ifdef __cplusplus
}
#endif
