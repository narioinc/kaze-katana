#pragma once

#include <stddef.h>
#include <stdint.h>
#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Start HTTP server with tiny Wi-Fi config page ("/", "/wifi")
 *        and binary WebSocket endpoint ("/ws").
 */
esp_err_t ws_server_start(void);

/**
 * @brief Thread-safe broadcast of a binary WebSocket frame to all connected clients.
 */
void ws_server_broadcast_binary(const uint8_t *data, size_t len);

#ifdef __cplusplus
}
#endif
