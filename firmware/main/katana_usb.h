#pragma once

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

#define KATANA_MAX_SYSEX_LEN 512

typedef void (*katana_usb_state_cb_t)(bool connected);
typedef void (*katana_usb_sysex_rx_cb_t)(const uint8_t *data, size_t len);

/**
 * @brief Initialize ESP32-S3 USB Host stack and start Katana MIDI host tasks.
 */
esp_err_t katana_usb_init(katana_usb_state_cb_t state_cb, katana_usb_sysex_rx_cb_t rx_cb);

/**
 * @brief Send a complete SysEx message (starting with 0xF0 and ending with 0xF7)
 *        packed into 4-byte USB-MIDI Event Packets over Bulk OUT.
 */
esp_err_t katana_usb_send_sysex(const uint8_t *sysex, size_t len);

/**
 * @brief Returns true if a Katana MIDI interface is currently enumerated and ready.
 */
bool katana_usb_is_connected(void);

#ifdef __cplusplus
}
#endif
