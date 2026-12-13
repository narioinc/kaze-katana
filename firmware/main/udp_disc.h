#pragma once

#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Start lightweight UDP LAN discovery responder on port 41234.
 *        Responds to "KAZE_DISCOVER" with "KAZE_KATANA:80".
 */
esp_err_t udp_disc_start(void);

#ifdef __cplusplus
}
#endif
