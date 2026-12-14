#include "footswitch.h"
#include "katana_proto.h"
#include "power_mgr.h"

#include <stdbool.h>
#include <stdint.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "esp_log.h"

#define TAG "footswitch"

static const gpio_num_t FS_PINS[6] = {
    GPIO_NUM_4,  // CH 1 (A1 / B1)
    GPIO_NUM_5,  // CH 2 (A2 / B2)
    GPIO_NUM_6,  // CH 3 (A3 / B3)
    GPIO_NUM_7,  // CH 4 (A4 / B4)
    GPIO_NUM_15, // Bank A/B toggle (long press: PANEL)
    GPIO_NUM_16, // Delay 1 Tap Tempo
};

static bool s_bank_b = false;
static TaskHandle_t s_fs_task = NULL;

static void IRAM_ATTR fs_isr_handler(void *arg)
{
    BaseType_t hp_woken = pdFALSE;
    if (s_fs_task) {
        vTaskNotifyGiveFromISR(s_fs_task, &hp_woken);
        portYIELD_FROM_ISR(hp_woken);
    }
}

static void send_channel(uint8_t ch_id)
{
    power_mgr_note_activity();
    katana_proto_emit_log(KATANA_LOG_FS, "Footswitch -> CH %u", ch_id);
    // WS_OP_SET_PARAM -> 0x00010000 = [0x00, ch_id]
    uint8_t frame[7] = {WS_OP_SET_PARAM, 0x00, 0x01, 0x00, 0x00, 0x00, ch_id};
    katana_proto_handle_ws_frame(frame, sizeof(frame));
    ESP_LOGI(TAG, "Footswitch -> Channel %u", ch_id);
}

static void send_tap_tempo(void)
{
    power_mgr_note_activity();
    katana_proto_emit_log(KATANA_LOG_FS, "Footswitch -> Tap Tempo");
    uint8_t frame[6] = {WS_OP_SET_PARAM, 0x7F, 0x01, 0x01, 0x06, 0x01};
    katana_proto_handle_ws_frame(frame, sizeof(frame));
    ESP_LOGI(TAG, "Footswitch -> Tap Tempo");
}

static void footswitch_task(void *arg)
{
    uint64_t mask = 0;
    for (int i = 0; i < 6; i++) {
        mask |= (1ULL << FS_PINS[i]);
    }
    gpio_config_t cfg = {
        .pin_bit_mask = mask,
        .mode = GPIO_MODE_INPUT,
        .pull_up_en = GPIO_PULLUP_ENABLE,
        .pull_down_en = GPIO_PULLDOWN_DISABLE,
        .intr_type = GPIO_INTR_ANYEDGE,
    };
    gpio_config(&cfg);

    esp_err_t isr_err = gpio_install_isr_service(0);
    if (isr_err == ESP_OK || isr_err == ESP_ERR_INVALID_STATE) {
        for (int i = 0; i < 6; i++) {
            gpio_isr_handler_add(FS_PINS[i], fs_isr_handler, NULL);
        }
    }

    bool prev[6] = {false};
    int hold_ticks[6] = {0};

    while (true) {
        bool any_active = false;
        for (int i = 0; i < 6; i++) {
            bool pressed = (gpio_get_level(FS_PINS[i]) == 0);
            if (pressed && !prev[i]) {
                if (i < 4) {
                    uint8_t ch = s_bank_b ? (uint8_t)(5 + i) : (uint8_t)(1 + i);
                    send_channel(ch);
                } else if (i == 5) {
                    send_tap_tempo();
                }
                hold_ticks[i] = 0;
            } else if (pressed && prev[i]) {
                hold_ticks[i]++;
                if (i == 4 && hold_ticks[i] == 24) { // ~600ms long press -> PANEL (0)
                    send_channel(0);
                }
            } else if (!pressed && prev[i]) {
                if (i == 4 && hold_ticks[i] < 24) {
                    s_bank_b = !s_bank_b;
                    power_mgr_note_activity();
                    katana_proto_emit_log(KATANA_LOG_FS, "Footswitch -> Bank %c", s_bank_b ? 'B' : 'A');
                    ESP_LOGI(TAG, "Footswitch -> Bank %c", s_bank_b ? 'B' : 'A');
                }
                hold_ticks[i] = 0;
            }
            prev[i] = pressed;
            if (pressed) any_active = true;
        }

        // 0% CPU when all footswitches are idle; 25ms debounce/hold polling only while pressed
        if (any_active) {
            vTaskDelay(pdMS_TO_TICKS(25));
        } else {
            ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
        }
    }
}

esp_err_t footswitch_init(void)
{
    xTaskCreatePinnedToCore(footswitch_task, "footswitch", 2560, NULL, 3, &s_fs_task, 0);
    return ESP_OK;
}
