#include "katana_usb.h"

#include <string.h>
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "freertos/task.h"
#include "esp_log.h"
#include "usb/usb_host.h"
#include "usb/usb_types_ch9.h"

#define TAG "katana_usb"

#define ROLAND_VID              0x0582
#define USB_SUBCLASS_MIDISTREAM 0x03

#define TX_BUF_MAX_USB_PACKETS  ((KATANA_MAX_SYSEX_LEN + 2) / 3 + 2)
#define TX_BUF_MAX_BYTES        (TX_BUF_MAX_USB_PACKETS * 4)
#define TX_TIMEOUT_MS           250

typedef struct {
    usb_host_client_handle_t client_hdl;
    usb_device_handle_t dev_hdl;
    uint8_t dev_addr;
    uint8_t midi_iface_num;
    uint8_t ep_in_addr;
    uint16_t ep_in_mps;
    uint8_t ep_out_addr;
    uint16_t ep_out_mps;

    usb_transfer_t *in_xfer;
    usb_transfer_t *out_xfer;
    SemaphoreHandle_t out_mutex;
    SemaphoreHandle_t out_done_sem;
    esp_err_t out_status;

    volatile bool connected;
    volatile bool shutting_down;

    uint8_t rx_sysex[KATANA_MAX_SYSEX_LEN];
    size_t rx_sysex_len;
    bool rx_in_sysex;

    katana_usb_state_cb_t state_cb;
    katana_usb_sysex_rx_cb_t rx_cb;
} katana_usb_ctx_t;

static katana_usb_ctx_t s_ctx;

static void rx_append_bytes(const uint8_t *bytes, size_t count, bool finish)
{
    for (size_t i = 0; i < count; i++) {
        uint8_t b = bytes[i];
        if (b == 0xF0) {
            s_ctx.rx_sysex_len = 0;
            s_ctx.rx_in_sysex = true;
        }
        if (s_ctx.rx_in_sysex) {
            if (s_ctx.rx_sysex_len < KATANA_MAX_SYSEX_LEN) {
                s_ctx.rx_sysex[s_ctx.rx_sysex_len++] = b;
            } else {
                ESP_LOGW(TAG, "SysEx RX overflow (>%d bytes), dropping", KATANA_MAX_SYSEX_LEN);
                s_ctx.rx_in_sysex = false;
                s_ctx.rx_sysex_len = 0;
                return;
            }
            if (b == 0xF7) {
                if (s_ctx.rx_cb && s_ctx.rx_sysex_len >= 2) {
                    s_ctx.rx_cb(s_ctx.rx_sysex, s_ctx.rx_sysex_len);
                }
                s_ctx.rx_in_sysex = false;
                s_ctx.rx_sysex_len = 0;
                return;
            }
        }
    }
    if (finish && s_ctx.rx_in_sysex) {
        // End-of-SysEx CIN received without 0xF7; reset cleanly.
        s_ctx.rx_in_sysex = false;
        s_ctx.rx_sysex_len = 0;
    }
}

static void parse_usb_midi_packets(const uint8_t *buf, size_t len)
{
    for (size_t i = 0; i + 4 <= len; i += 4) {
        uint8_t cin = buf[i] & 0x0F;
        switch (cin) {
            case 0x04: // SysEx starts or continues (3 bytes)
                rx_append_bytes(&buf[i + 1], 3, false);
                break;
            case 0x05: // SysEx ends with 1 byte
                rx_append_bytes(&buf[i + 1], 1, true);
                break;
            case 0x06: // SysEx ends with 2 bytes
                rx_append_bytes(&buf[i + 1], 2, true);
                break;
            case 0x07: // SysEx ends with 3 bytes
                rx_append_bytes(&buf[i + 1], 3, true);
                break;
            default:
                // Non-SysEx MIDI messages (CC/PC/etc.) ignored for now
                break;
        }
    }
}

static void in_transfer_cb(usb_transfer_t *transfer)
{
    if (transfer->status == USB_TRANSFER_STATUS_COMPLETED) {
        if (transfer->actual_num_bytes > 0) {
            parse_usb_midi_packets(transfer->data_buffer, transfer->actual_num_bytes);
        }
    } else if (transfer->status != USB_TRANSFER_STATUS_CANCELED) {
        ESP_LOGW(TAG, "Bulk IN transfer status: %d", transfer->status);
    }

    if (s_ctx.connected && !s_ctx.shutting_down) {
        esp_err_t err = usb_host_transfer_submit(transfer);
        if (err != ESP_OK) {
            ESP_LOGW(TAG, "Failed to resubmit Bulk IN: %s", esp_err_to_name(err));
        }
    }
}

static void out_transfer_cb(usb_transfer_t *transfer)
{
    s_ctx.out_status = (transfer->status == USB_TRANSFER_STATUS_COMPLETED) ? ESP_OK : ESP_FAIL;
    xSemaphoreGive(s_ctx.out_done_sem);
}

/**
 * Scan configuration descriptor for the Roland vendor-specific (0xFF) or standard
 * USB-MIDI (0x01/0x03) interface that exposes a Bulk IN + Bulk OUT endpoint pair.
 */
static bool find_midi_interface(const usb_config_desc_t *cfg_desc,
                                bool is_roland,
                                uint8_t *iface_num,
                                uint8_t *ep_in, uint16_t *ep_in_mps,
                                uint8_t *ep_out, uint16_t *ep_out_mps)
{
    int offset = 0;
    const usb_standard_desc_t *desc = (const usb_standard_desc_t *)cfg_desc;

    bool in_candidate_iface = false;
    uint8_t cur_iface = 0;
    uint8_t found_in = 0, found_out = 0;
    uint16_t found_in_mps = 0, found_out_mps = 0;

    while (desc != NULL) {
        if (desc->bDescriptorType == USB_B_DESCRIPTOR_TYPE_INTERFACE) {
            if (in_candidate_iface && found_in && found_out) {
                *iface_num = cur_iface;
                *ep_in = found_in;
                *ep_in_mps = found_in_mps;
                *ep_out = found_out;
                *ep_out_mps = found_out_mps;
                return true;
            }

            const usb_intf_desc_t *intf = (const usb_intf_desc_t *)desc;
            found_in = 0;
            found_out = 0;
            found_in_mps = 0;
            found_out_mps = 0;
            cur_iface = intf->bInterfaceNumber;

            bool is_std_midi = (intf->bInterfaceClass == USB_CLASS_AUDIO &&
                                intf->bInterfaceSubClass == USB_SUBCLASS_MIDISTREAM);
            bool is_roland_vendor = (is_roland && intf->bInterfaceClass == USB_CLASS_VENDOR_SPEC);

            in_candidate_iface = (is_std_midi || is_roland_vendor) && (intf->bAlternateSetting == 0);
        } else if (desc->bDescriptorType == USB_B_DESCRIPTOR_TYPE_ENDPOINT && in_candidate_iface) {
            const usb_ep_desc_t *ep = (const usb_ep_desc_t *)desc;
            uint8_t xfer_type = ep->bmAttributes & USB_BM_ATTRIBUTES_XFERTYPE_MASK;
            if (xfer_type == USB_BM_ATTRIBUTES_XFER_BULK) {
                if (ep->bEndpointAddress & USB_B_ENDPOINT_ADDRESS_EP_DIR_MASK) {
                    found_in = ep->bEndpointAddress;
                    found_in_mps = ep->wMaxPacketSize;
                } else {
                    found_out = ep->bEndpointAddress;
                    found_out_mps = ep->wMaxPacketSize;
                }
            }
        }
        desc = usb_parse_next_descriptor(desc, cfg_desc->wTotalLength, &offset);
    }

    if (in_candidate_iface && found_in && found_out) {
        *iface_num = cur_iface;
        *ep_in = found_in;
        *ep_in_mps = found_in_mps;
        *ep_out = found_out;
        *ep_out_mps = found_out_mps;
        return true;
    }
    return false;
}

static void close_device(void)
{
    if (!s_ctx.dev_hdl) {
        return;
    }

    s_ctx.shutting_down = true;
    s_ctx.connected = false;

    if (s_ctx.state_cb) {
        s_ctx.state_cb(false);
    }

    usb_host_endpoint_halt(s_ctx.dev_hdl, s_ctx.ep_in_addr);
    usb_host_endpoint_flush(s_ctx.dev_hdl, s_ctx.ep_in_addr);
    usb_host_endpoint_halt(s_ctx.dev_hdl, s_ctx.ep_out_addr);
    usb_host_endpoint_flush(s_ctx.dev_hdl, s_ctx.ep_out_addr);

    if (s_ctx.in_xfer) {
        usb_host_transfer_free(s_ctx.in_xfer);
        s_ctx.in_xfer = NULL;
    }
    if (s_ctx.out_xfer) {
        usb_host_transfer_free(s_ctx.out_xfer);
        s_ctx.out_xfer = NULL;
    }

    usb_host_interface_release(s_ctx.client_hdl, s_ctx.dev_hdl, s_ctx.midi_iface_num);
    usb_host_device_close(s_ctx.client_hdl, s_ctx.dev_hdl);

    s_ctx.dev_hdl = NULL;
    s_ctx.dev_addr = 0;
    s_ctx.rx_in_sysex = false;
    s_ctx.rx_sysex_len = 0;
    s_ctx.shutting_down = false;

    ESP_LOGI(TAG, "USB MIDI device closed");
}

static void open_device(uint8_t dev_addr)
{
    if (s_ctx.dev_hdl) {
        ESP_LOGW(TAG, "Device already open, ignoring new dev %u", dev_addr);
        return;
    }

    esp_err_t err = usb_host_device_open(s_ctx.client_hdl, dev_addr, &s_ctx.dev_hdl);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "usb_host_device_open failed: %s", esp_err_to_name(err));
        return;
    }

    const usb_device_desc_t *dev_desc = NULL;
    const usb_config_desc_t *cfg_desc = NULL;
    if (usb_host_get_device_descriptor(s_ctx.dev_hdl, &dev_desc) != ESP_OK ||
        usb_host_get_active_config_descriptor(s_ctx.dev_hdl, &cfg_desc) != ESP_OK) {
        ESP_LOGE(TAG, "Failed to read device/config descriptors");
        usb_host_device_close(s_ctx.client_hdl, s_ctx.dev_hdl);
        s_ctx.dev_hdl = NULL;
        return;
    }

    bool is_roland = (dev_desc->idVendor == ROLAND_VID);
    ESP_LOGI(TAG, "USB device connected: VID=0x%04X PID=0x%04X (%s)",
             dev_desc->idVendor, dev_desc->idProduct, is_roland ? "Roland/Boss" : "Generic");

    if (!find_midi_interface(cfg_desc, is_roland,
                             &s_ctx.midi_iface_num,
                             &s_ctx.ep_in_addr, &s_ctx.ep_in_mps,
                             &s_ctx.ep_out_addr, &s_ctx.ep_out_mps)) {
        ESP_LOGW(TAG, "No compatible USB-MIDI bulk interface found");
        usb_host_device_close(s_ctx.client_hdl, s_ctx.dev_hdl);
        s_ctx.dev_hdl = NULL;
        return;
    }

    ESP_LOGI(TAG, "Claiming MIDI iface=%u (IN=0x%02X mps=%u, OUT=0x%02X mps=%u)",
             s_ctx.midi_iface_num, s_ctx.ep_in_addr, s_ctx.ep_in_mps,
             s_ctx.ep_out_addr, s_ctx.ep_out_mps);

    err = usb_host_interface_claim(s_ctx.client_hdl, s_ctx.dev_hdl, s_ctx.midi_iface_num, 0);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "usb_host_interface_claim failed: %s", esp_err_to_name(err));
        usb_host_device_close(s_ctx.client_hdl, s_ctx.dev_hdl);
        s_ctx.dev_hdl = NULL;
        return;
    }

    size_t in_buf_size = (s_ctx.ep_in_mps > 0) ? s_ctx.ep_in_mps : 64;
    if (usb_host_transfer_alloc(in_buf_size, 0, &s_ctx.in_xfer) != ESP_OK ||
        usb_host_transfer_alloc(TX_BUF_MAX_BYTES, 0, &s_ctx.out_xfer) != ESP_OK) {
        ESP_LOGE(TAG, "Failed to allocate USB transfers");
        close_device();
        return;
    }

    s_ctx.dev_addr = dev_addr;
    s_ctx.rx_in_sysex = false;
    s_ctx.rx_sysex_len = 0;
    s_ctx.shutting_down = false;
    s_ctx.connected = true;

    s_ctx.in_xfer->device_handle = s_ctx.dev_hdl;
    s_ctx.in_xfer->bEndpointAddress = s_ctx.ep_in_addr;
    s_ctx.in_xfer->num_bytes = in_buf_size;
    s_ctx.in_xfer->callback = in_transfer_cb;
    s_ctx.in_xfer->context = &s_ctx;

    err = usb_host_transfer_submit(s_ctx.in_xfer);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "Initial Bulk IN submit failed: %s", esp_err_to_name(err));
        close_device();
        return;
    }

    if (s_ctx.state_cb) {
        s_ctx.state_cb(true);
    }
}

static void client_event_cb(const usb_host_client_event_msg_t *event_msg, void *arg)
{
    switch (event_msg->event) {
        case USB_HOST_CLIENT_EVENT_NEW_DEV:
            open_device(event_msg->new_dev.address);
            break;
        case USB_HOST_CLIENT_EVENT_DEV_GONE:
            if (event_msg->dev_gone.dev_hdl == s_ctx.dev_hdl) {
                ESP_LOGI(TAG, "Katana USB device disconnected");
                close_device();
            }
            break;
        default:
            break;
    }
}

static void usb_host_daemon_task(void *arg)
{
    while (true) {
        uint32_t event_flags = 0;
        esp_err_t err = usb_host_lib_handle_events(portMAX_DELAY, &event_flags);
        if (err != ESP_OK) {
            ESP_LOGW(TAG, "usb_host_lib_handle_events: %s", esp_err_to_name(err));
        }
        if (event_flags & USB_HOST_LIB_EVENT_FLAGS_NO_CLIENTS) {
            usb_host_device_free_all();
        }
    }
}

static void usb_host_client_task(void *arg)
{
    const usb_host_client_config_t client_cfg = {
        .is_synchronous = false,
        .max_num_event_msg = 8,
        .async = {
            .client_event_callback = client_event_cb,
            .callback_arg = &s_ctx,
        },
    };
    ESP_ERROR_CHECK(usb_host_client_register(&client_cfg, &s_ctx.client_hdl));
    ESP_LOGI(TAG, "USB Host client registered, waiting for Katana MkII...");

    while (true) {
        usb_host_client_handle_events(s_ctx.client_hdl, portMAX_DELAY);
    }
}

esp_err_t katana_usb_init(katana_usb_state_cb_t state_cb, katana_usb_sysex_rx_cb_t rx_cb)
{
    memset(&s_ctx, 0, sizeof(s_ctx));
    s_ctx.state_cb = state_cb;
    s_ctx.rx_cb = rx_cb;
    s_ctx.out_mutex = xSemaphoreCreateMutex();
    s_ctx.out_done_sem = xSemaphoreCreateBinary();
    if (!s_ctx.out_mutex || !s_ctx.out_done_sem) {
        return ESP_ERR_NO_MEM;
    }

    const usb_host_config_t host_cfg = {
        .skip_phy_setup = false,
        .intr_flags = ESP_INTR_FLAG_LOWMED,
    };
    esp_err_t err = usb_host_install(&host_cfg);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "usb_host_install failed: %s", esp_err_to_name(err));
        return err;
    }

    // Pin USB Host tasks to Core 1 so Wi-Fi/WS traffic on Core 0 doesn't stall USB
    xTaskCreatePinnedToCore(usb_host_daemon_task, "usb_daemon", 3072, NULL, 5, NULL, 1);
    xTaskCreatePinnedToCore(usb_host_client_task, "usb_client", 4096, NULL, 5, NULL, 1);
    return ESP_OK;
}

esp_err_t katana_usb_send_sysex(const uint8_t *sysex, size_t len)
{
    if (!s_ctx.connected || !s_ctx.out_xfer || !sysex || len < 2 || len > KATANA_MAX_SYSEX_LEN) {
        return ESP_ERR_INVALID_STATE;
    }
    if (sysex[0] != 0xF0 || sysex[len - 1] != 0xF7) {
        return ESP_ERR_INVALID_ARG;
    }

    if (xSemaphoreTake(s_ctx.out_mutex, pdMS_TO_TICKS(TX_TIMEOUT_MS)) != pdTRUE) {
        return ESP_ERR_TIMEOUT;
    }

    if (!s_ctx.connected || s_ctx.shutting_down) {
        xSemaphoreGive(s_ctx.out_mutex);
        return ESP_ERR_INVALID_STATE;
    }

    uint8_t *dst = s_ctx.out_xfer->data_buffer;
    size_t out_len = 0;
    size_t pos = 0;

    while (pos < len) {
        size_t rem = len - pos;
        if (rem > 3) {
            dst[out_len++] = 0x04; // Cable 0, SysEx start/continue
            dst[out_len++] = sysex[pos++];
            dst[out_len++] = sysex[pos++];
            dst[out_len++] = sysex[pos++];
        } else if (rem == 3) {
            dst[out_len++] = 0x07; // SysEx ends with 3 bytes
            dst[out_len++] = sysex[pos++];
            dst[out_len++] = sysex[pos++];
            dst[out_len++] = sysex[pos++];
        } else if (rem == 2) {
            dst[out_len++] = 0x06; // SysEx ends with 2 bytes
            dst[out_len++] = sysex[pos++];
            dst[out_len++] = sysex[pos++];
            dst[out_len++] = 0x00;
        } else {
            dst[out_len++] = 0x05; // SysEx ends with 1 byte
            dst[out_len++] = sysex[pos++];
            dst[out_len++] = 0x00;
            dst[out_len++] = 0x00;
        }
    }

    // Drain any stale semaphore state
    xSemaphoreTake(s_ctx.out_done_sem, 0);

    s_ctx.out_xfer->device_handle = s_ctx.dev_hdl;
    s_ctx.out_xfer->bEndpointAddress = s_ctx.ep_out_addr;
    s_ctx.out_xfer->num_bytes = out_len;
    s_ctx.out_xfer->callback = out_transfer_cb;
    s_ctx.out_xfer->context = &s_ctx;

    esp_err_t err = usb_host_transfer_submit(s_ctx.out_xfer);
    if (err == ESP_OK) {
        if (xSemaphoreTake(s_ctx.out_done_sem, pdMS_TO_TICKS(TX_TIMEOUT_MS)) == pdTRUE) {
            err = s_ctx.out_status;
        } else {
            err = ESP_ERR_TIMEOUT;
        }
    }

    xSemaphoreGive(s_ctx.out_mutex);
    return err;
}

bool katana_usb_is_connected(void)
{
    return s_ctx.connected;
}
