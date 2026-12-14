#include "wifi_prov.h"
#include "power_mgr.h"
#include "status_led.h"

#include <string.h>
#include "freertos/FreeRTOS.h"
#include "freertos/event_groups.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "esp_event.h"
#include "esp_log.h"
#include "esp_netif.h"
#include "esp_system.h"
#include "esp_timer.h"
#include "esp_wifi.h"
#include "mdns.h"
#include "nvs.h"
#include "nvs_flash.h"

#define TAG "wifi_prov"

#define NVS_NAMESPACE       "wifi_cfg"
#define NVS_KEY_SSID        "ssid"
#define NVS_KEY_PASS        "pass"

#define AP_SSID             "Kaze-Katana-Setup"
#define MDNS_HOSTNAME       "kaze-katana"
#define STA_CONNECT_TIMEOUT_MS 15000
#define STA_MAX_RETRIES     5
#define BOOT_BTN_GPIO       GPIO_NUM_0
#define BOOT_HOLD_RESET_MS  3000

#define BIT_CONNECTED       BIT0
#define BIT_FAILED          BIT1

static EventGroupHandle_t s_wifi_ev;
static int s_retry_count = 0;
static bool s_in_sta_mode = false;

static void start_mdns(void)
{
    esp_err_t err = mdns_init();
    if (err != ESP_OK) {
        ESP_LOGW(TAG, "mdns_init failed: %s", esp_err_to_name(err));
        return;
    }
    mdns_hostname_set(MDNS_HOSTNAME);
    mdns_instance_name_set("Kaze-Katana Bridge");
    mdns_service_add("Kaze-Katana WebSocket", "_katana-ws", "_tcp", 80, NULL, 0);
    ESP_LOGI(TAG, "mDNS started: http://%s.local (ws://%s.local/ws)", MDNS_HOSTNAME, MDNS_HOSTNAME);
}

static void wifi_event_handler(void *arg, esp_event_base_t base, int32_t id, void *data)
{
    if (base == WIFI_EVENT && id == WIFI_EVENT_STA_START) {
        esp_wifi_connect();
    } else if (base == WIFI_EVENT && id == WIFI_EVENT_STA_DISCONNECTED) {
        if (s_in_sta_mode) {
            if (s_retry_count < STA_MAX_RETRIES) {
                s_retry_count++;
                ESP_LOGW(TAG, "STA disconnected, retry %d/%d", s_retry_count, STA_MAX_RETRIES);
                esp_wifi_connect();
            } else {
                xEventGroupSetBits(s_wifi_ev, BIT_FAILED);
            }
        }
    } else if (base == IP_EVENT && id == IP_EVENT_STA_GOT_IP) {
        ip_event_got_ip_t *event = (ip_event_got_ip_t *)data;
        ESP_LOGI(TAG, "STA connected! IP=" IPSTR, IP2STR(&event->ip_info.ip));
        s_retry_count = 0;
        xEventGroupSetBits(s_wifi_ev, BIT_CONNECTED);
    }
}

static bool load_creds(char *ssid, size_t ssid_len, char *pass, size_t pass_len)
{
    nvs_handle_t hdl;
    if (nvs_open(NVS_NAMESPACE, NVS_READONLY, &hdl) != ESP_OK) {
        return false;
    }
    esp_err_t err = nvs_get_str(hdl, NVS_KEY_SSID, ssid, &ssid_len);
    if (err != ESP_OK || ssid[0] == '\0') {
        nvs_close(hdl);
        return false;
    }
    if (nvs_get_str(hdl, NVS_KEY_PASS, pass, &pass_len) != ESP_OK) {
        pass[0] = '\0';
    }
    nvs_close(hdl);
    return true;
}

esp_err_t wifi_prov_clear_creds(void)
{
    nvs_handle_t hdl;
    esp_err_t err = nvs_open(NVS_NAMESPACE, NVS_READWRITE, &hdl);
    if (err == ESP_OK) {
        nvs_erase_all(hdl);
        nvs_commit(hdl);
        nvs_close(hdl);
    }
    return err;
}

static void reboot_timer_cb(void *arg)
{
    esp_restart();
}

esp_err_t wifi_prov_save_and_reboot(const char *ssid, const char *pass)
{
    if (!ssid || ssid[0] == '\0') {
        return ESP_ERR_INVALID_ARG;
    }
    nvs_handle_t hdl;
    esp_err_t err = nvs_open(NVS_NAMESPACE, NVS_READWRITE, &hdl);
    if (err != ESP_OK) {
        return err;
    }
    err = nvs_set_str(hdl, NVS_KEY_SSID, ssid);
    if (err == ESP_OK) {
        err = nvs_set_str(hdl, NVS_KEY_PASS, pass ? pass : "");
    }
    if (err == ESP_OK) {
        err = nvs_commit(hdl);
    }
    nvs_close(hdl);

    if (err == ESP_OK) {
        ESP_LOGI(TAG, "Saved Wi-Fi SSID '%s', rebooting in 1s...", ssid);
        const esp_timer_create_args_t targs = {
            .callback = reboot_timer_cb,
            .name = "wifi_reboot",
        };
        esp_timer_handle_t timer = NULL;
        if (esp_timer_create(&targs, &timer) == ESP_OK) {
            esp_timer_start_once(timer, 1000 * 1000);
        } else {
            esp_restart();
        }
    }
    return err;
}

static void start_ap_mode(void)
{
    s_in_sta_mode = false;
    esp_wifi_stop();
    esp_netif_create_default_wifi_ap();

    wifi_config_t ap_cfg = {0};
    strncpy((char *)ap_cfg.ap.ssid, AP_SSID, sizeof(ap_cfg.ap.ssid) - 1);
    ap_cfg.ap.ssid_len = strlen(AP_SSID);
    ap_cfg.ap.channel = 1;
    ap_cfg.ap.max_connection = 4;
    ap_cfg.ap.authmode = WIFI_AUTH_OPEN;

    ESP_ERROR_CHECK(esp_wifi_set_mode(WIFI_MODE_AP));
    ESP_ERROR_CHECK(esp_wifi_set_config(WIFI_IF_AP, &ap_cfg));
    ESP_ERROR_CHECK(esp_wifi_start());
    ESP_LOGI(TAG, "Setup AP started: SSID='%s' -> open http://192.168.4.1", AP_SSID);
}

static TaskHandle_t s_boot_task = NULL;

static void IRAM_ATTR boot_btn_isr(void *arg)
{
    BaseType_t hp_woken = pdFALSE;
    if (s_boot_task) {
        vTaskNotifyGiveFromISR(s_boot_task, &hp_woken);
        portYIELD_FROM_ISR(hp_woken);
    }
}

static void boot_btn_task(void *arg)
{
    gpio_config_t io = {
        .pin_bit_mask = 1ULL << BOOT_BTN_GPIO,
        .mode = GPIO_MODE_INPUT,
        .pull_up_en = GPIO_PULLUP_ENABLE,
        .pull_down_en = GPIO_PULLDOWN_DISABLE,
        .intr_type = GPIO_INTR_NEGEDGE,
    };
    gpio_config(&io);

    esp_err_t isr_err = gpio_install_isr_service(0);
    if (isr_err == ESP_OK || isr_err == ESP_ERR_INVALID_STATE) {
        gpio_isr_handler_add(BOOT_BTN_GPIO, boot_btn_isr, NULL);
    }

    while (true) {
        // Sleep at 0% CPU until BOOT is pressed
        ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
        power_mgr_note_activity();

        int held_ms = 0;
        while (gpio_get_level(BOOT_BTN_GPIO) == 0) {
            vTaskDelay(pdMS_TO_TICKS(50));
            held_ms += 50;
            if (held_ms >= BOOT_HOLD_RESET_MS) {
                ESP_LOGW(TAG, "BOOT button held 3s -> clearing Wi-Fi credentials & rebooting");
                status_led_set_state(LED_STATE_RESETTING);
                wifi_prov_clear_creds();
                vTaskDelay(pdMS_TO_TICKS(600));
                esp_restart();
            }
        }
    }
}

esp_err_t wifi_prov_init(wifi_prov_mode_t *out_mode)
{
    s_wifi_ev = xEventGroupCreate();
    if (!s_wifi_ev) {
        return ESP_ERR_NO_MEM;
    }

    xTaskCreatePinnedToCore(boot_btn_task, "boot_btn", 2048, NULL, 2, &s_boot_task, 0);

    esp_netif_create_default_wifi_sta();
    wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();
    ESP_ERROR_CHECK(esp_wifi_init(&cfg));

    ESP_ERROR_CHECK(esp_event_handler_instance_register(
        WIFI_EVENT, ESP_EVENT_ANY_ID, &wifi_event_handler, NULL, NULL));
    ESP_ERROR_CHECK(esp_event_handler_instance_register(
        IP_EVENT, IP_EVENT_STA_GOT_IP, &wifi_event_handler, NULL, NULL));

    char ssid[33] = {0};
    char pass[65] = {0};
    if (load_creds(ssid, sizeof(ssid), pass, sizeof(pass))) {
        ESP_LOGI(TAG, "Connecting to saved Wi-Fi SSID '%s'...", ssid);
        s_in_sta_mode = true;
        s_retry_count = 0;

        wifi_config_t sta_cfg = {0};
        strncpy((char *)sta_cfg.sta.ssid, ssid, sizeof(sta_cfg.sta.ssid) - 1);
        strncpy((char *)sta_cfg.sta.password, pass, sizeof(sta_cfg.sta.password) - 1);

        ESP_ERROR_CHECK(esp_wifi_set_mode(WIFI_MODE_STA));
        ESP_ERROR_CHECK(esp_wifi_set_config(WIFI_IF_STA, &sta_cfg));
        ESP_ERROR_CHECK(esp_wifi_start());

        EventBits_t bits = xEventGroupWaitBits(
            s_wifi_ev, BIT_CONNECTED | BIT_FAILED, pdFALSE, pdFALSE,
            pdMS_TO_TICKS(STA_CONNECT_TIMEOUT_MS));

        if (bits & BIT_CONNECTED) {
            start_mdns();
            if (out_mode) *out_mode = WIFI_PROV_MODE_STA;
            return ESP_OK;
        }
        ESP_LOGW(TAG, "Failed to connect to '%s', falling back to setup AP", ssid);
    } else {
        ESP_LOGI(TAG, "No saved Wi-Fi credentials, starting setup AP");
    }

    start_ap_mode();
    if (out_mode) *out_mode = WIFI_PROV_MODE_AP;
    return ESP_OK;
}
