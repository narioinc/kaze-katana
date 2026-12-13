#include "status_led.h"

#include <stdbool.h>
#include <stdint.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "esp_log.h"
#include "led_strip.h"

#define TAG "status_led"

// Keep brightness comfortable (0..255) for stage/desk visibility without glare
#define LED_BRIGHT 32

static led_strip_handle_t s_strip = NULL;
static volatile status_led_state_t s_state = LED_STATE_WIFI_CONNECTING;
static volatile int s_activity_ticks = 0;
static volatile int s_error_ticks = 0;

static void set_rgb(uint8_t r, uint8_t g, uint8_t b)
{
    if (!s_strip) return;
    led_strip_set_pixel(s_strip, 0, r, g, b);
    led_strip_refresh(s_strip);
}

static void status_led_task(void *arg)
{
    uint32_t tick = 0;
    while (true) {
        if (s_error_ticks > 0) {
            s_error_ticks--;
            set_rgb((s_error_ticks & 1) ? LED_BRIGHT : 0, 0, 0);
        } else if (s_activity_ticks > 0) {
            s_activity_ticks--;
            set_rgb(0, LED_BRIGHT, LED_BRIGHT); // Cyan flash
        } else {
            switch (s_state) {
                case LED_STATE_WIFI_CONNECTING: {
                    bool on = ((tick / 8) % 2) == 0; // ~400ms blink
                    set_rgb(on ? LED_BRIGHT : 0, on ? (LED_BRIGHT / 2) : 0, 0); // Amber
                    break;
                }
                case LED_STATE_AP_SETUP:
                    set_rgb(0, 0, LED_BRIGHT); // Solid Blue
                    break;
                case LED_STATE_WIFI_NO_USB: {
                    bool on = ((tick / 12) % 2) == 0; // ~600ms slow blink
                    set_rgb(0, on ? LED_BRIGHT : 0, 0); // Green blink
                    break;
                }
                case LED_STATE_READY:
                    set_rgb(0, LED_BRIGHT, 0); // Solid Green
                    break;
                case LED_STATE_OTA_UPDATING: {
                    bool on = ((tick / 2) % 2) == 0; // ~100ms fast blink
                    set_rgb(on ? LED_BRIGHT : 0, 0, on ? LED_BRIGHT : 0); // Purple
                    break;
                }
                case LED_STATE_RESETTING: {
                    bool on = ((tick / 2) % 2) == 0; // ~100ms fast blink
                    set_rgb(on ? LED_BRIGHT : 0, 0, 0); // Red
                    break;
                }
            }
        }
        tick++;
        vTaskDelay(pdMS_TO_TICKS(50));
    }
}

esp_err_t status_led_init(void)
{
    led_strip_config_t strip_cfg = {
        .strip_gpio_num = STATUS_LED_GPIO,
        .max_leds = 1,
        .led_model = LED_MODEL_WS2812,
        .color_component_format = LED_STRIP_COLOR_COMPONENT_FMT_GRB,
    };
    led_strip_rmt_config_t rmt_cfg = {
        .resolution_hz = 10 * 1000 * 1000, // 10 MHz
    };

    esp_err_t err = led_strip_new_rmt_device(&strip_cfg, &rmt_cfg, &s_strip);
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "RGB LED init failed on GPIO %d: %s", STATUS_LED_GPIO, esp_err_to_name(err));
        return err;
    }

    led_strip_clear(s_strip);
    xTaskCreatePinnedToCore(status_led_task, "status_led", 2048, NULL, 2, NULL, 0);
    ESP_LOGI(TAG, "RGB status LED initialized on GPIO %d", STATUS_LED_GPIO);
    return ESP_OK;
}

void status_led_set_state(status_led_state_t state)
{
    // Keep Blue AP Setup state visible even if Katana USB connects/disconnects
    if (s_state == LED_STATE_AP_SETUP &&
        (state == LED_STATE_READY || state == LED_STATE_WIFI_NO_USB)) {
        return;
    }
    s_state = state;
}

void status_led_flash_activity(void)
{
    s_activity_ticks = 2; // ~100ms cyan flash
}

void status_led_flash_error(void)
{
    s_error_ticks = 6; // 3 quick red blinks
}
