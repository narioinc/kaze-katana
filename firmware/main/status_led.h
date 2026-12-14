#pragma once

#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

// ESP32-S3-DevKitC-1 v1.0 uses GPIO 48 (v1.1 uses GPIO 38)
#define STATUS_LED_GPIO 48

typedef enum {
    LED_STATE_WIFI_CONNECTING = 0, // Amber slow blink
    LED_STATE_AP_SETUP,            // Blue solid
    LED_STATE_WIFI_NO_USB,         // Green slow blink
    LED_STATE_READY,               // Green solid (Wi-Fi + Katana connected)
    LED_STATE_OTA_UPDATING,        // Purple fast blink
    LED_STATE_RESETTING,           // Red fast blink
} status_led_state_t;

esp_err_t status_led_init(void);
void status_led_set_state(status_led_state_t state);
void status_led_flash_activity(void); // Brief cyan flash for SysEx TX/RX
void status_led_flash_error(void);    // Brief red flash on error
void status_led_off(void);            // Turn LED off (for deep sleep)

#ifdef __cplusplus
}
#endif
