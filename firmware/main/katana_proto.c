#include "katana_proto.h"
#include "ble_midi.h"
#include "katana_usb.h"
#include "power_mgr.h"
#include "status_led.h"

#include <string.h>
#include "freertos/FreeRTOS.h"
#include "freertos/queue.h"
#include "freertos/task.h"
#include "esp_log.h"

#define TAG "katana_proto"

#define KATANA_TX_QUEUE_DEPTH 32
#define KATANA_TX_PACING_MS   15

// Boss Katana Roland SysEx prefix: F0 41 00 00 00 00 33
static const uint8_t ROLAND_PREFIX[7] = {0xF0, 0x41, 0x00, 0x00, 0x00, 0x00, 0x33};
static const uint8_t IDENTITY_REQ[6]  = {0xF0, 0x7E, 0x7F, 0x06, 0x01, 0xF7};

typedef struct {
    uint16_t len;
    uint8_t data[KATANA_MAX_SYSEX_LEN];
} sysex_msg_t;

static QueueHandle_t s_tx_queue;
static katana_proto_ws_broadcast_cb_t s_broadcast_cb;

static volatile bool s_usb_connected = false;
static volatile uint8_t s_model = KATANA_MODEL_UNKNOWN;
static volatile bool s_editor_mode = false;
static volatile uint8_t s_ble_state = 0; // 0=scanning, 1=connected, 2=disconnected/paused
static char s_ble_name[32] = {0};

static uint8_t roland_checksum(const uint8_t *bytes, size_t len)
{
    uint32_t sum = 0;
    for (size_t i = 0; i < len; i++) {
        sum = (sum + bytes[i]) & 0x7F;
    }
    return (uint8_t)((128 - sum) & 0x7F);
}

static esp_err_t enqueue_sysex(const uint8_t *data, size_t len)
{
    if (!s_tx_queue || len < 2 || len > KATANA_MAX_SYSEX_LEN) {
        return ESP_ERR_INVALID_ARG;
    }
    sysex_msg_t msg;
    msg.len = (uint16_t)len;
    memcpy(msg.data, data, len);
    if (xQueueSend(s_tx_queue, &msg, 0) != pdTRUE) {
        return ESP_ERR_NO_MEM;
    }
    return ESP_OK;
}

static esp_err_t enqueue_roland_cmd(uint8_t cmd_type, const uint8_t addr[4],
                                    const uint8_t *payload, size_t payload_len)
{
    // Total: 7 (prefix) + 1 (cmd) + 4 (addr) + payload_len + 1 (cksum) + 1 (F7)
    size_t total = 14 + payload_len;
    if (total > KATANA_MAX_SYSEX_LEN) {
        return ESP_ERR_INVALID_SIZE;
    }

    uint8_t buf[KATANA_MAX_SYSEX_LEN];
    memcpy(buf, ROLAND_PREFIX, sizeof(ROLAND_PREFIX));
    buf[7] = cmd_type;
    memcpy(&buf[8], addr, 4);
    if (payload_len > 0) {
        memcpy(&buf[12], payload, payload_len);
    }
    buf[12 + payload_len] = roland_checksum(&buf[8], 4 + payload_len);
    buf[13 + payload_len] = 0xF7;

    return enqueue_sysex(buf, total);
}

size_t katana_proto_build_status_frame(uint8_t *out_buf, size_t max_len)
{
    if (!out_buf || max_len < 5) return 0;
    out_buf[0] = WS_OP_STATUS;
    out_buf[1] = s_usb_connected ? 1 : 0;
    out_buf[2] = s_model;
    out_buf[3] = s_editor_mode ? 1 : 0;
    out_buf[4] = s_ble_state;
    size_t len = 5;
    if (s_ble_name[0] != '\0') {
        size_t nlen = strlen(s_ble_name);
        if (len + nlen > max_len) nlen = max_len - len;
        memcpy(&out_buf[len], s_ble_name, nlen);
        len += nlen;
    }
    return len;
}

static void broadcast_status(void)
{
    if (!s_broadcast_cb) {
        return;
    }
    uint8_t frame[KATANA_STATUS_MAX_LEN];
    size_t len = katana_proto_build_status_frame(frame, sizeof(frame));
    if (len > 0) {
        s_broadcast_cb(frame, len);
    }
}

void katana_proto_set_ble_state(uint8_t ble_state, const char *peer_name)
{
    s_ble_state = ble_state;
    if (peer_name && peer_name[0] != '\0') {
        strncpy(s_ble_name, peer_name, sizeof(s_ble_name) - 1);
        s_ble_name[sizeof(s_ble_name) - 1] = '\0';
    }
    broadcast_status();
}

static void on_usb_state(bool connected)
{
    s_usb_connected = connected;
    s_model = KATANA_MODEL_UNKNOWN;
    s_editor_mode = false;
    power_mgr_set_usb_connected(connected);

    if (connected) {
        status_led_set_state(LED_STATE_READY);
        ESP_LOGI(TAG, "Katana connected; queuing Identity Request & Editor Mode enable");
        // 1. Universal Identity Request
        enqueue_sysex(IDENTITY_REQ, sizeof(IDENTITY_REQ));
        // 2. Enable Editor Communication Mode: 0x7F000001 = 0x01
        const uint8_t editor_addr[4] = {0x7F, 0x00, 0x00, 0x01};
        const uint8_t editor_on[1] = {0x01};
        enqueue_roland_cmd(0x12, editor_addr, editor_on, sizeof(editor_on));
        s_editor_mode = true;
    } else {
        status_led_set_state(LED_STATE_WIFI_NO_USB);
        // Flush stale TX messages on disconnect
        if (s_tx_queue) {
            xQueueReset(s_tx_queue);
        }
    }

    broadcast_status();
}

static void on_sysex_rx(const uint8_t *data, size_t len)
{
    status_led_flash_activity();
    // 1. Check for Universal Identity Reply:
    //    F0 7E <dev> 06 02 41 33 03 00 00 <ver_hi> <ver_lo> 00 00 F7 (15 bytes)
    if (len >= 14 && data[0] == 0xF0 && data[1] == 0x7E &&
        data[3] == 0x06 && data[4] == 0x02 &&
        data[5] == 0x41 && data[6] == 0x33) {
        if (data[10] >= 0x06) {
            s_model = KATANA_MODEL_MKII;
            ESP_LOGI(TAG, "Identified Boss Katana MkII (ver=0x%02X)", data[10]);
        } else if (data[10] == 0x03) {
            s_model = KATANA_MODEL_MKI;
            ESP_LOGI(TAG, "Identified Boss Katana MkI");
        } else {
            s_model = KATANA_MODEL_UNKNOWN;
            ESP_LOGI(TAG, "Identified Roland/Boss Katana family (ver=0x%02X)", data[10]);
        }
        broadcast_status();
        return;
    }

    // 2. Check for Roland Katana DT1 (0x12) parameter data:
    //    F0 41 00 00 00 00 33 12 <addr:4B> <data:N> <cksum> F7
    if (len >= 15 && memcmp(data, ROLAND_PREFIX, sizeof(ROLAND_PREFIX)) == 0 && data[7] == 0x12) {
        size_t payload_and_addr = len - 10; // exclude prefix(7), cmd(1), cksum(1), F7(1)
        uint8_t expected_cksum = roland_checksum(&data[8], payload_and_addr);
        uint8_t actual_cksum = data[len - 2];
        if (expected_cksum != actual_cksum) {
            ESP_LOGW(TAG, "RX DT1 checksum mismatch (exp=0x%02X got=0x%02X)", expected_cksum, actual_cksum);
            return;
        }

        if (s_broadcast_cb) {
            // Forward as compact binary frame: [WS_OP_PARAM_DATA][addr:4B][data:N]
            uint8_t frame[1 + KATANA_MAX_SYSEX_LEN];
            frame[0] = WS_OP_PARAM_DATA;
            memcpy(&frame[1], &data[8], payload_and_addr);
            s_broadcast_cb(frame, 1 + payload_and_addr);
        }
        return;
    }

    // 3. Any other SysEx -> forward raw
    if (s_broadcast_cb && len <= KATANA_MAX_SYSEX_LEN) {
        uint8_t frame[1 + KATANA_MAX_SYSEX_LEN];
        frame[0] = WS_OP_RAW_SYSEX;
        memcpy(&frame[1], data, len);
        s_broadcast_cb(frame, 1 + len);
    }
}

static void katana_tx_task(void *arg)
{
    sysex_msg_t msg;
    while (true) {
        if (xQueueReceive(s_tx_queue, &msg, portMAX_DELAY) == pdTRUE) {
            if (katana_usb_is_connected()) {
                status_led_flash_activity();
                esp_err_t err = katana_usb_send_sysex(msg.data, msg.len);
                if (err != ESP_OK) {
                    status_led_flash_error();
                    ESP_LOGW(TAG, "TX SysEx failed (%u bytes): %s", msg.len, esp_err_to_name(err));
                }
                vTaskDelay(pdMS_TO_TICKS(KATANA_TX_PACING_MS));
            }
        }
    }
}

esp_err_t katana_proto_init(katana_proto_ws_broadcast_cb_t broadcast_cb)
{
    s_broadcast_cb = broadcast_cb;
    s_tx_queue = xQueueCreate(KATANA_TX_QUEUE_DEPTH, sizeof(sysex_msg_t));
    if (!s_tx_queue) {
        return ESP_ERR_NO_MEM;
    }

    xTaskCreatePinnedToCore(katana_tx_task, "katana_tx", 4096, NULL, 4, NULL, 1);
    return katana_usb_init(on_usb_state, on_sysex_rx);
}

uint8_t katana_proto_handle_ws_frame(const uint8_t *frame, size_t len)
{
    if (!frame || len < 1) {
        return KATANA_ERR_BAD_FRAME;
    }

    uint8_t op = frame[0];
    if (op == WS_OP_SET_PARAM) {
        if (len < 6) { // opcode + 4B addr + >=1B data
            return KATANA_ERR_BAD_FRAME;
        }
        if (!s_usb_connected) {
            return KATANA_ERR_NOT_CONN;
        }
        esp_err_t err = enqueue_roland_cmd(0x12, &frame[1], &frame[5], len - 5);
        return (err == ESP_OK) ? 0 : KATANA_ERR_QUEUE_FULL;
    }

    if (op == WS_OP_QUERY_PARAM) {
        if (len != 9) { // opcode + 4B addr + 4B size
            return KATANA_ERR_BAD_FRAME;
        }
        if (!s_usb_connected) {
            return KATANA_ERR_NOT_CONN;
        }
        esp_err_t err = enqueue_roland_cmd(0x11, &frame[1], &frame[5], 4);
        return (err == ESP_OK) ? 0 : KATANA_ERR_QUEUE_FULL;
    }

    if (op == WS_OP_RAW_SYSEX) {
        if (len < 3 || frame[1] != 0xF0 || frame[len - 1] != 0xF7) {
            return KATANA_ERR_BAD_FRAME;
        }
        if (!s_usb_connected) {
            return KATANA_ERR_NOT_CONN;
        }
        esp_err_t err = enqueue_sysex(&frame[1], len - 1);
        return (err == ESP_OK) ? 0 : KATANA_ERR_QUEUE_FULL;
    }

    if (op == WS_OP_BLE_CTRL) {
        if (len < 2) {
            return KATANA_ERR_BAD_FRAME;
        }
        if (frame[1] == 0) {
            ble_midi_disconnect();
        } else {
            ble_midi_reconnect();
        }
        return 0;
    }

    return KATANA_ERR_BAD_FRAME;
}
