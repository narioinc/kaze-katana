#pragma once

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Start HTTP server with self-hosted Wireless Katana Studio ("/" in STA mode),
 *        Wi-Fi setup page ("/setup", "/wifi", and "/" in AP mode),
 *        wireless OTA updater ("POST /ota"), and binary WebSocket endpoint ("/ws").
 */
esp_err_t ws_server_start(bool ap_setup_mode);

/**
 * @brief Thread-safe broadcast of a binary WebSocket frame to all connected clients.
 */
void ws_server_broadcast_binary(const uint8_t *data, size_t len);

#ifdef __cplusplus
}
#endif
