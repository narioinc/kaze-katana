#include "esp_event.h"
#include "esp_log.h"
#include "esp_netif.h"
#include "nvs_flash.h"

#include "ble_midi.h"
#include "footswitch.h"
#include "katana_proto.h"
#include "power_mgr.h"
#include "status_led.h"
#include "udp_disc.h"
#include "wifi_prov.h"
#include "ws_server.h"

#define TAG "main"

void app_main(void)
{
    esp_err_t ret = nvs_flash_init();
    if (ret == ESP_ERR_NVS_NO_FREE_PAGES || ret == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ret = nvs_flash_init();
    }
    ESP_ERROR_CHECK(ret);

    ESP_ERROR_CHECK(esp_netif_init());
    ESP_ERROR_CHECK(esp_event_loop_create_default());

    status_led_init();
    status_led_set_state(LED_STATE_WIFI_CONNECTING);

    wifi_prov_mode_t mode = WIFI_PROV_MODE_AP;
    ESP_ERROR_CHECK(wifi_prov_init(&mode));
    power_mgr_init(mode == WIFI_PROV_MODE_AP);
    status_led_set_state(mode == WIFI_PROV_MODE_AP ? LED_STATE_AP_SETUP : LED_STATE_WIFI_NO_USB);
    ESP_ERROR_CHECK(ws_server_start(mode == WIFI_PROV_MODE_AP));
    ESP_ERROR_CHECK(katana_proto_init(ws_server_broadcast_binary));

    if (mode == WIFI_PROV_MODE_STA) {
        udp_disc_start();
    }
    footswitch_init();
    ble_midi_init(katana_proto_set_ble_state);

    ESP_LOGI(TAG, "Kaze-Katana Bridge ready (Wi-Fi mode: %s)",
             mode == WIFI_PROV_MODE_STA ? "STA + Self-Hosted Studio" : "AP Setup");
}
