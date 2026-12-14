#include "status_led.h"

#include <stdbool.h>
#include <stdint.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "led_strip.h"

#define TAG "status_led"

// Comfortable brightness (0..255) for stage/desk visibility
#define LED_BRIGHT       32
#define LED_DIM          10
#define READY_SOLID_US   (30LL * 1000000LL) // Solid green for 30s, then low-power heartbeat

static led_strip_handle_t s_strip = NULL;
static TaskHandle_t s_led_task = NULL;
static volatile status_led_state_t s_state = LED_STATE_WIFI_CONNECTING;
static volatile int s_activity_ticks = 0;
static volatile int s_error_ticks = 0;
static volatile int64_t s_ready_since_us = 0;

static uint8_t s_last_r = 255, s_last_g = 255, s_last_b = 255;

static void set_rgb(uint8_t r, uint8_t g, uint8_t b)
{
    if (!s_strip) return;
    if (r == s_last_r && g == s_last_g && b == s_last_b) return;
    s_last_r = r;
    s_last_g = g;
    s_last_b = b;
    led_strip_set_pixel(s_strip, 0, r, g, b);
    led_strip_refresh(s_strip);
}

static void wake_led_task(void)
{
    if (s_led_task) {
        xTaskNotifyGive(s_led_task);
    }
}

static void status_led_task(void *arg)
{
    bool phase = false;
    bool heartbeat_on = false;

    while (true) {
        TickType_t wait_ticks = portMAX_DELAY;

        if (s_error_ticks > 0) {
            s_error_ticks--;
            set_rgb((s_error_ticks & 1) ? LED_BRIGHT : 0, 0, 0);
            wait_ticks = pdMS_TO_TICKS(70);
        } else if (s_activity_ticks > 0) {
            s_activity_ticks--;
            set_rgb(0, LED_BRIGHT, LED_BRIGHT); // Cyan flash
            wait_ticks = pdMS_TO_TICKS(60);
        } else {
            switch (s_state) {
                case LED_STATE_WIFI_CONNECTING:
                    phase = !phase;
                    set_rgb(phase ? LED_BRIGHT : 0, phase ? (LED_BRIGHT / 2) : 0, 0);
                    wait_ticks = pdMS_TO_TICKS(400);
                    break;

                case LED_STATE_AP_SETUP:
                    set_rgb(0, 0, LED_BRIGHT); // Solid Blue — sleep until state changes
                    wait_ticks = portMAX_DELAY;
                    break;

                case LED_STATE_WIFI_NO_USB:
                    phase = !phase;
                    set_rgb(0, phase ? LED_BRIGHT : 0, 0);
                    wait_ticks = pdMS_TO_TICKS(600);
                    break;

                case LED_STATE_READY: {
                    int64_t elapsed = esp_timer_get_time() - s_ready_since_us;
                    if (elapsed < READY_SOLID_US) {
                        set_rgb(0, LED_BRIGHT, 0); // Solid Green for 30s
                        heartbeat_on = false;
                        int64_t rem_ms = (READY_SOLID_US - elapsed) / 1000LL;
                        wait_ticks = pdMS_TO_TICKS(rem_ms > 50 ? (uint32_t)rem_ms : 50);
                    } else {
                        // Low-power heartbeat: brief 60ms dim green pulse every 5s
                        heartbeat_on = !heartbeat_on;
                        set_rgb(0, heartbeat_on ? LED_DIM : 0, 0);
                        wait_ticks = pdMS_TO_TICKS(heartbeat_on ? 60 : 4940);
                    }
                    break;
                }

                case LED_STATE_OTA_UPDATING:
                    phase = !phase;
                    set_rgb(phase ? LED_BRIGHT : 0, 0, phase ? LED_BRIGHT : 0);
                    wait_ticks = pdMS_TO_TICKS(100);
                    break;

                case LED_STATE_RESETTING:
                    phase = !phase;
                    set_rgb(phase ? LED_BRIGHT : 0, 0, 0);
                    wait_ticks = pdMS_TO_TICKS(100);
                    break;
            }
        }

        ulTaskNotifyTake(pdTRUE, wait_ticks);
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
    s_last_r = s_last_g = s_last_b = 0;
    s_ready_since_us = esp_timer_get_time();
    xTaskCreatePinnedToCore(status_led_task, "status_led", 2048, NULL, 2, &s_led_task, 0);
    ESP_LOGI(TAG, "RGB status LED initialized on GPIO %d (event-driven)", STATUS_LED_GPIO);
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
    if (state == LED_STATE_READY) {
        s_ready_since_us = esp_timer_get_time();
    }
    wake_led_task();
}

void status_led_flash_activity(void)
{
    s_activity_ticks = 2;
    s_ready_since_us = esp_timer_get_time();
    wake_led_task();
}

void status_led_flash_error(void)
{
    s_error_ticks = 6;
    wake_led_task();
}

void status_led_off(void)
{
    if (!s_strip) return;
    s_last_r = s_last_g = s_last_b = 0;
    led_strip_clear(s_strip);
}
