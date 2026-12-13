#pragma once

#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Initialize 6-button DIY wireless footswitch controller on ESP32-S3 GPIOs:
 *        GPIO 4,5,6,7 = Channel 1..4 (Bank A or B)
 *        GPIO 15      = Toggle Bank A/B (short press) / Panel (long press)
 *        GPIO 16      = Delay 1 Tap Tempo
 */
esp_err_t footswitch_init(void);

#ifdef __cplusplus
}
#endif
