#include "power_mgr.h"
#include "ble_midi.h"
#include "status_led.h"

#include <stdint.h>
#include "driver/gpio.h"
#include "esp_log.h"
#include "esp_pm.h"
#include "esp_sleep.h"
#include "esp_timer.h"
#include "esp_wifi.h"

#define TAG "power_mgr"

// Auto deep-sleep after 5 minutes when Katana USB is disconnected and no UI client is active
#define AUTO_SLEEP_IDLE_US (5LL * 60LL * 1000000LL)
#define IDLE_CHECK_US      (10LL * 1000000LL)
#define WAKE_BOOT_GPIO     GPIO_NUM_0

static bool s_ap_mode = false;
static volatile bool s_usb_connected = false;
static volatile int s_ws_clients = 0;
static volatile bool s_ota_active = false;
static volatile int64_t s_last_activity_us = 0;
static esp_timer_handle_t s_idle_timer = NULL;

static void apply_wifi_ps(void)
{
    if (s_ap_mode) {
        return;
    }
    wifi_ps_type_t target = WIFI_PS_MAX_MODEM;
    if (s_ota_active || s_ws_clients > 0) {
        // Zero latency for live Studio UI knobs, MIDI logs & OTA;
        // drops straight back to MAX_MODEM when UI closes for pedal-only battery play.
        target = WIFI_PS_NONE;
    }
    esp_err_t err = esp_wifi_set_ps(target);
    if (err == ESP_OK) {
        ESP_LOGI(TAG, "Wi-Fi PS -> %s (ws=%d, ota=%d)",
                 target == WIFI_PS_NONE ? "NONE" :
                 target == WIFI_PS_MIN_MODEM ? "MIN_MODEM" : "MAX_MODEM",
                 s_ws_clients, s_ota_active ? 1 : 0);
    }
}

static void enter_deep_sleep(void)
{
    ESP_LOGW(TAG, "Idle 5m with no Katana USB or UI client -> entering Deep Sleep (press BOOT to wake)");
    ble_midi_disconnect();
    status_led_off();
    esp_wifi_stop();

    // Wake on BOOT button (GPIO 0 active-low)
    esp_sleep_enable_ext0_wakeup(WAKE_BOOT_GPIO, 0);
    esp_deep_sleep_start();
}

static void idle_timer_cb(void *arg)
{
    if (s_ap_mode || s_usb_connected || s_ws_clients > 0 || s_ota_active) {
        s_last_activity_us = esp_timer_get_time();
        return;
    }
    int64_t idle_us = esp_timer_get_time() - s_last_activity_us;
    if (idle_us >= AUTO_SLEEP_IDLE_US) {
        enter_deep_sleep();
    }
}

esp_err_t power_mgr_init(bool ap_mode)
{
    s_ap_mode = ap_mode;
    s_last_activity_us = esp_timer_get_time();

#if CONFIG_PM_ENABLE
    // DFS 160 MHz <-> 40 MHz XTAL; keep light_sleep_enable=false so USB-OTG 48 MHz PLL stays stable
    esp_pm_config_t pm_cfg = {
        .max_freq_mhz = 160,
        .min_freq_mhz = 40,
        .light_sleep_enable = false,
    };
    esp_err_t pm_err = esp_pm_configure(&pm_cfg);
    if (pm_err != ESP_OK) {
        ESP_LOGW(TAG, "esp_pm_configure failed: %s", esp_err_to_name(pm_err));
    } else {
        ESP_LOGI(TAG, "DFS enabled (40..160 MHz, tickless idle)");
    }
#endif

    if (!s_ap_mode) {
        // 15 dBm max TX power (60 * 0.25 dBm) reduces current spikes while keeping strong indoor range
        esp_wifi_set_max_tx_power(60);
        apply_wifi_ps();
    }

    const esp_timer_create_args_t targs = {
        .callback = idle_timer_cb,
        .name = "pwr_idle",
    };
    if (esp_timer_create(&targs, &s_idle_timer) == ESP_OK) {
        esp_timer_start_periodic(s_idle_timer, IDLE_CHECK_US);
    }

    return ESP_OK;
}

void power_mgr_set_usb_connected(bool connected)
{
    s_usb_connected = connected;
    s_last_activity_us = esp_timer_get_time();
}

void power_mgr_set_ws_clients(int count)
{
    if (count < 0) count = 0;
    bool changed = (s_ws_clients == 0) != (count == 0);
    s_ws_clients = count;
    s_last_activity_us = esp_timer_get_time();
    if (changed) {
        apply_wifi_ps();
    }
}

void power_mgr_set_ota_active(bool active)
{
    if (s_ota_active != active) {
        s_ota_active = active;
        s_last_activity_us = esp_timer_get_time();
        apply_wifi_ps();
    }
}

void power_mgr_note_activity(void)
{
    s_last_activity_us = esp_timer_get_time();
}
