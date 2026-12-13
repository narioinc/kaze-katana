#pragma once

#include <stdbool.h>
#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef enum {
    WIFI_PROV_MODE_STA = 0,
    WIFI_PROV_MODE_AP  = 1,
} wifi_prov_mode_t;

/**
 * @brief Connect to saved Wi-Fi (STA) + start mDNS ("katana.local"),
 *        or fall back to setup AP ("Katana-Setup") if unconfigured / unreachable.
 *        Also starts a background monitor on GPIO 0 (BOOT button, hold 3s to reset Wi-Fi).
 */
esp_err_t wifi_prov_init(wifi_prov_mode_t *out_mode);

/**
 * @brief Save Wi-Fi credentials to NVS and reboot after a short delay.
 */
esp_err_t wifi_prov_save_and_reboot(const char *ssid, const char *pass);

/**
 * @brief Clear saved Wi-Fi credentials from NVS.
 */
esp_err_t wifi_prov_clear_creds(void);

#ifdef __cplusplus
}
#endif
