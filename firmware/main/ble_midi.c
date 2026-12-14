#include "ble_midi.h"
#include "katana_proto.h"
#include "katana_usb.h"
#include "power_mgr.h"
#include "status_led.h"

#include <stdbool.h>
#include <stdint.h>
#include <string.h>
#include <strings.h>
#include "esp_log.h"
#include "esp_timer.h"
#include "nvs.h"
#include "nimble/nimble_port.h"
#include "nimble/nimble_port_freertos.h"
#include "host/ble_hs.h"
#include "host/util/util.h"

#define TAG "ble_midi"

// Standard Apple/MMA BLE-MIDI Service UUID: 03B80E5A-EDE8-4B33-A751-6CE34EC4C700
static const ble_uuid128_t BLE_MIDI_SVC_UUID = BLE_UUID128_INIT(
    0x00, 0xC7, 0xC4, 0x4E, 0xE3, 0x6C, 0x51, 0xA7,
    0x33, 0x4B, 0xE8, 0xED, 0x5A, 0x0E, 0xB8, 0x03
);

// Standard BLE-MIDI I/O Characteristic UUID: 7772E5DB-3868-4112-A1A9-F2669D106BF3
static const ble_uuid128_t BLE_MIDI_CHR_UUID = BLE_UUID128_INIT(
    0xF3, 0x6B, 0x10, 0x9D, 0x66, 0xF2, 0xA9, 0xA1,
    0x12, 0x41, 0x68, 0x38, 0xDB, 0xE5, 0x72, 0x77
);

static uint8_t s_own_addr_type = 0;
static volatile bool s_connected = false;
static volatile bool s_auto_scan = true;
static volatile uint8_t s_ble_target = BLE_TARGET_ANY;
static esp_timer_handle_t s_scan_backoff_timer = NULL;

// Duty-cycled BLE scanning: 5s burst, then 15s radio-off pause when no pedal is found
#define BLE_SCAN_BURST_MS    5000
#define BLE_SCAN_PAUSE_US    (15LL * 1000000LL)
static uint16_t s_conn_handle = BLE_HS_CONN_HANDLE_NONE;
static uint16_t s_svc_start_handle = 0;
static uint16_t s_svc_end_handle = 0;
static uint16_t s_midi_val_handle = 0;
static uint16_t s_cccd_handle = 0;
static uint16_t s_alt_notify_handle = 0;
static uint16_t s_alt_cccd_handle = 0;
static bool s_cccd_subscribed = false;
static char s_peer_name[32] = {0};
static ble_midi_state_cb_t s_state_cb = NULL;

// SysEx reassembly buffer across BLE-MIDI notifications
static uint8_t s_sysex_buf[KATANA_MAX_SYSEX_LEN];
static size_t s_sysex_len = 0;
static bool s_in_sysex = false;

static void start_scan(void);

static void scan_backoff_cb(void *arg)
{
    if (!s_connected && s_auto_scan) {
        start_scan();
    }
}

// ============================================================================
// MIDI -> Katana MkII Translation
// ============================================================================

static void send_katana_u8(uint32_t addr, uint8_t val)
{
    uint8_t frame[6] = {
        WS_OP_SET_PARAM,
        (uint8_t)(addr >> 24), (uint8_t)(addr >> 16),
        (uint8_t)(addr >> 8),  (uint8_t)(addr & 0xFF),
        (uint8_t)(val & 0x7F),
    };
    katana_proto_handle_ws_frame(frame, sizeof(frame));
    status_led_flash_activity();
}

static void send_katana_channel(uint8_t ch_id)
{
    if (ch_id > 8) return;
    uint8_t frame[7] = {WS_OP_SET_PARAM, 0x00, 0x01, 0x00, 0x00, 0x00, ch_id};
    katana_proto_handle_ws_frame(frame, sizeof(frame));
    status_led_flash_activity();
    ESP_LOGI(TAG, "BLE-MIDI PC -> Katana Channel %u", ch_id);
}

static const char *ch_label(uint8_t ch_id)
{
    static const char *NAMES[9] = {"PANEL", "A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4"};
    return (ch_id <= 8) ? NAMES[ch_id] : "?";
}

static int64_t s_last_nonzero_pc_us = 0;
static uint8_t s_last_pc_val = 0xFF;
static int64_t s_last_pc_us = 0;

static void handle_midi_msg(uint8_t status, uint8_t d1, uint8_t d2)
{
    uint8_t type = status & 0xF0;
    uint8_t ch = (status & 0x0F) + 1;
    const char *peer = s_peer_name[0] ? s_peer_name : "BLE";

    if (type == 0xC0) {
        // Program Change (0..8 -> PANEL, A1..A4, B1..B4)
        int64_t now = esp_timer_get_time();
        // Sonicake Pocket Control sends up to 16 slots per stomp; unused slots default to PC 0.
        // Ignore trailing PC 0 burst within 1.2s of a non-zero PC, and deduplicate rapid repeat PCs.
        if (d1 == 0 && (now - s_last_nonzero_pc_us) < 1200000LL) {
            return;
        }
        if (d1 == s_last_pc_val && (now - s_last_pc_us) < 250000LL) {
            return;
        }
        s_last_pc_val = d1;
        s_last_pc_us = now;
        if (d1 != 0) {
            s_last_nonzero_pc_us = now;
        }
        katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s PC ch%u #%u -> CH %s",
                              peer, ch, d1, d1 <= 8 ? ch_label(d1) : "unmapped");
        send_katana_channel(d1);
        return;
    }

    if (type == 0xB0) {
        // Control Change
        uint8_t on = (d2 >= 64) ? 1 : 0;
        switch (d1) {
            case 16:
                katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s CC ch%u #16=%u -> BOOSTER %s", peer, ch, d2, on ? "ON" : "OFF");
                send_katana_u8(0x60000010, on);
                break;
            case 17:
                katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s CC ch%u #17=%u -> MOD %s", peer, ch, d2, on ? "ON" : "OFF");
                send_katana_u8(0x60000100, on);
                break;
            case 18:
                katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s CC ch%u #18=%u -> FX %s", peer, ch, d2, on ? "ON" : "OFF");
                send_katana_u8(0x60000300, on);
                break;
            case 19:
                katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s CC ch%u #19=%u -> DELAY %s", peer, ch, d2, on ? "ON" : "OFF");
                send_katana_u8(0x60000520, on);
                break;
            case 20:
                katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s CC ch%u #20=%u -> REVERB %s", peer, ch, d2, on ? "ON" : "OFF");
                send_katana_u8(0x60000540, on);
                break;
            case 21:
                katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s CC ch%u #21=%u -> EQ %s", peer, ch, d2, on ? "ON" : "OFF");
                send_katana_u8(0x60000040, on);
                break;
            case 22:
                katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s CC ch%u #22=%u -> TAP TEMPO", peer, ch, d2);
                if (on) send_katana_u8(0x7F010106, 1);
                break;
            case 7: {
                uint8_t lvl = (uint8_t)((d2 * 100) / 127);
                katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s CC ch%u #7=%u -> MASTER %u", peer, ch, d2, lvl);
                send_katana_u8(0x60000561, lvl);
                break;
            }
            case 11: {
                uint8_t wah = (uint8_t)((d2 * 100) / 127);
                katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s CC ch%u #11=%u -> WAH %u", peer, ch, d2, wah);
                send_katana_u8(0x60000553, wah);
                break;
            }
            default:
                katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s CC ch%u #%u=%u (unmapped)", peer, ch, d1, d2);
                ESP_LOGD(TAG, "BLE-MIDI unmapped CC %u = %u", d1, d2);
                break;
        }
        return;
    }

    // Log Note On/Off, Pressure, Pitch Bend, etc. so users can inspect any controller button
    katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s MIDI 0x%02X ch%u d1=%u d2=%u", peer, type, ch, d1, d2);
}

static int parse_ble_midi_packet(const uint8_t *data, size_t len)
{
    // BLE-MIDI packet: [header_ts >= 0x80] followed by timestamped MIDI messages
    if (len < 2 || (data[0] & 0x80) == 0) {
        return 0;
    }

    int dispatched = 0;
    uint8_t running_status = 0;
    size_t i = 1;

    while (i < len) {
        if (s_in_sysex) {
            if (data[i] == 0xF7) {
                if (s_sysex_len < KATANA_MAX_SYSEX_LEN) {
                    s_sysex_buf[s_sysex_len++] = 0xF7;
                    katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s SysEx (%uB)",
                                          s_peer_name[0] ? s_peer_name : "BLE", (unsigned)s_sysex_len);
                    uint8_t frame[1 + KATANA_MAX_SYSEX_LEN];
                    frame[0] = WS_OP_RAW_SYSEX;
                    memcpy(&frame[1], s_sysex_buf, s_sysex_len);
                    katana_proto_handle_ws_frame(frame, 1 + s_sysex_len);
                    dispatched++;
                }
                s_in_sysex = false;
                s_sysex_len = 0;
                i++;
                continue;
            }
            // Skip BLE-MIDI timestamp byte immediately preceding 0xF7
            if ((data[i] & 0x80) && i + 1 < len && data[i + 1] == 0xF7) {
                i++;
                continue;
            }
            if ((data[i] & 0x80) == 0 && s_sysex_len < KATANA_MAX_SYSEX_LEN) {
                s_sysex_buf[s_sysex_len++] = data[i];
            }
            i++;
            continue;
        }

        // Stop on trailing 0x00 padding bytes (e.g. fixed-length BLE-MIDI packets from Pocket Control)
        if (running_status != 0 && data[i] == 0x00) {
            break;
        }

        // Standard BLE-MIDI: [ts_low >= 0x80][status >= 0x80][data...]
        // Also handle devices that omit ts_low on the first message: [header][status >= 0x80][data...]
        if (data[i] & 0x80) {
            if (i + 1 < len && (data[i + 1] & 0x80)) {
                // data[i] is ts_low, data[i+1] is status byte
                i++;
            } else if (running_status != 0) {
                // data[i] is ts_low before running-status data byte
                i++;
                if (i >= len) break;
            }
        }

        if (data[i] == 0xF0) {
            s_in_sysex = true;
            s_sysex_len = 0;
            s_sysex_buf[s_sysex_len++] = 0xF0;
            i++;
            continue;
        }

        if (data[i] & 0x80) {
            running_status = data[i++];
        }

        uint8_t type = running_status & 0xF0;
        if (type == 0xC0 || type == 0xD0) {
            // 1 data byte (Program Change / Channel Pressure)
            if (i < len && (data[i] & 0x80) == 0) {
                handle_midi_msg(running_status, data[i++], 0);
                dispatched++;
            } else {
                i++;
            }
        } else if (type == 0x80 || type == 0x90 || type == 0xA0 || type == 0xB0 || type == 0xE0) {
            // 2 data bytes (Note / CC / Pitch Bend)
            if (i + 1 < len && (data[i] & 0x80) == 0 && (data[i + 1] & 0x80) == 0) {
                uint8_t d1 = data[i++];
                uint8_t d2 = data[i++];
                handle_midi_msg(running_status, d1, d2);
                dispatched++;
            } else {
                i++;
            }
        } else {
            i++;
        }
    }
    return dispatched;
}

// ============================================================================
// NimBLE GATT Discovery & GAP Central Callbacks
// ============================================================================

static int on_alt_cccd_write(uint16_t conn_handle, const struct ble_gatt_error *error,
                             struct ble_gatt_attr *attr, void *arg)
{
    ESP_LOGI(TAG, "Alt CCCD (0x%04X) subscribe status=%d", s_alt_cccd_handle, error->status);
    katana_proto_emit_log(KATANA_LOG_SYS, "Alt chr 0x%04X cccd=0x%04X sub=%d",
                          s_alt_notify_handle, s_alt_cccd_handle, error->status);
    return 0;
}

static int on_alt_dsc_disc(uint16_t conn_handle, const struct ble_gatt_error *error,
                           uint16_t chr_val_handle, const struct ble_gatt_dsc *dsc, void *arg)
{
    if (error->status == 0 && dsc) {
        if (ble_uuid_cmp(&dsc->uuid.u, BLE_UUID16_DECLARE(0x2902)) == 0) {
            s_alt_cccd_handle = dsc->handle;
        }
        return 0;
    }
    if (error->status == BLE_HS_EDONE && s_alt_cccd_handle != 0) {
        uint8_t val[2] = {0x01, 0x00};
        ble_gattc_write_flat(conn_handle, s_alt_cccd_handle, val, sizeof(val), on_alt_cccd_write, NULL);
    }
    return 0;
}

static int on_alt_chr_disc(uint16_t conn_handle, const struct ble_gatt_error *error,
                           const struct ble_gatt_chr *chr, void *arg)
{
    if (error->status == 0 && chr) {
        char ustr[BLE_UUID_STR_LEN];
        ble_uuid_to_str(&chr->uuid.u, ustr);
        ESP_LOGI(TAG, "Alt chr: uuid=%s val=0x%04X props=0x%02X", ustr, chr->val_handle, chr->properties);
        katana_proto_emit_log(KATANA_LOG_SYS, "Alt chr %s h=0x%04X p=0x%02X",
                              ustr, chr->val_handle, chr->properties);
        if ((chr->properties & (BLE_GATT_CHR_PROP_NOTIFY | BLE_GATT_CHR_PROP_INDICATE)) &&
            s_alt_notify_handle == 0) {
            s_alt_notify_handle = chr->val_handle;
        }
        return 0;
    }
    if (error->status == BLE_HS_EDONE && s_alt_notify_handle != 0) {
        ble_gattc_disc_all_dscs(conn_handle, s_alt_notify_handle, s_alt_notify_handle + 2,
                                on_alt_dsc_disc, NULL);
    }
    return 0;
}

static int on_cccd_write(uint16_t conn_handle, const struct ble_gatt_error *error,
                         struct ble_gatt_attr *attr, void *arg)
{
    if (error->status == 0) {
        s_cccd_subscribed = true;
        ESP_LOGI(TAG, "Subscribed to BLE-MIDI notifications (cccd=0x%04X)", s_cccd_handle);
        katana_proto_emit_log(KATANA_LOG_SYS, "BLE-MIDI subscribed (cccd=0x%04X)", s_cccd_handle);
        // Also inspect & subscribe to alternate service characteristics (e.g. Sonicake 0xAE01)
        s_alt_notify_handle = 0;
        s_alt_cccd_handle = 0;
        ble_gattc_disc_all_chrs(conn_handle, s_svc_end_handle + 1, 0xFFFF, on_alt_chr_disc, NULL);
    } else if (error->status == (BLE_HS_ERR_ATT_BASE + BLE_ATT_ERR_INSUFFICIENT_AUTHEN) ||
               error->status == (BLE_HS_ERR_ATT_BASE + BLE_ATT_ERR_INSUFFICIENT_ENC)) {
        ESP_LOGW(TAG, "CCCD write requires encryption (status=%d) -> initiating BLE pairing", error->status);
        katana_proto_emit_log(KATANA_LOG_SYS, "BLE pairing required -> encrypting link");
        ble_gap_security_initiate(conn_handle);
    } else {
        ESP_LOGW(TAG, "CCCD write failed: status=%d (handle=0x%04X)", error->status, s_cccd_handle);
        katana_proto_emit_log(KATANA_LOG_SYS, "BLE CCCD write err=%d", error->status);
    }
    return 0;
}

static void write_cccd_enable(uint16_t conn_handle)
{
    if (s_cccd_handle == 0) {
        if (s_midi_val_handle != 0) {
            s_cccd_handle = s_midi_val_handle + 1;
            ESP_LOGW(TAG, "CCCD 0x2902 not found, trying fallback handle 0x%04X", s_cccd_handle);
        } else {
            return;
        }
    }
    uint8_t val[2] = {0x01, 0x00}; // Enable GATT Notifications
    int rc = ble_gattc_write_flat(conn_handle, s_cccd_handle, val, sizeof(val), on_cccd_write, NULL);
    if (rc != 0) {
        ESP_LOGW(TAG, "ble_gattc_write_flat(cccd=0x%04X) rc=%d", s_cccd_handle, rc);
        katana_proto_emit_log(KATANA_LOG_SYS, "BLE CCCD write rc=%d", rc);
    }
}

static int on_dsc_disc(uint16_t conn_handle, const struct ble_gatt_error *error,
                       uint16_t chr_val_handle, const struct ble_gatt_dsc *dsc, void *arg)
{
    if (error->status == 0 && dsc) {
        if (ble_uuid_cmp(&dsc->uuid.u, BLE_UUID16_DECLARE(0x2902)) == 0) {
            s_cccd_handle = dsc->handle;
            ESP_LOGI(TAG, "Found BLE-MIDI CCCD (handle=0x%04X)", s_cccd_handle);
        }
        return 0;
    }

    if (error->status == BLE_HS_EDONE) {
        write_cccd_enable(conn_handle);
    } else {
        ESP_LOGW(TAG, "Descriptor discovery error: status=%d", error->status);
    }
    return 0;
}

static int on_midi_read(uint16_t conn_handle, const struct ble_gatt_error *error,
                        struct ble_gatt_attr *attr, void *arg)
{
    ESP_LOGI(TAG, "BLE-MIDI spec initial read done (status=%d) -> discovering descriptors", error->status);
    if (error->status == (BLE_HS_ERR_ATT_BASE + BLE_ATT_ERR_INSUFFICIENT_AUTHEN) ||
        error->status == (BLE_HS_ERR_ATT_BASE + BLE_ATT_ERR_INSUFFICIENT_ENC)) {
        ble_gap_security_initiate(conn_handle);
        return 0;
    }
    int rc = ble_gattc_disc_all_dscs(conn_handle, s_midi_val_handle, s_svc_end_handle,
                                     on_dsc_disc, NULL);
    if (rc != 0) {
        ESP_LOGW(TAG, "ble_gattc_disc_all_dscs failed: rc=%d", rc);
        write_cccd_enable(conn_handle);
    }
    return 0;
}

static int on_chr_disc(uint16_t conn_handle, const struct ble_gatt_error *error,
                       const struct ble_gatt_chr *chr, void *arg)
{
    if (error->status == 0 && chr) {
        if (ble_uuid_cmp(&chr->uuid.u, &BLE_MIDI_CHR_UUID.u) == 0) {
            s_midi_val_handle = chr->val_handle;
            ESP_LOGI(TAG, "Found BLE-MIDI char (val_handle=0x%04X, props=0x%02X)",
                     s_midi_val_handle, chr->properties);
        }
        return 0;
    }

    if (error->status == BLE_HS_EDONE) {
        if (s_midi_val_handle != 0) {
            // Apple/MMA BLE-MIDI spec: perform initial GATT Read on MIDI I/O char before subscribing
            if (ble_gattc_read(conn_handle, s_midi_val_handle, on_midi_read, NULL) != 0) {
                ble_gattc_disc_all_dscs(conn_handle, s_midi_val_handle, s_svc_end_handle,
                                        on_dsc_disc, NULL);
            }
        } else {
            ESP_LOGW(TAG, "BLE-MIDI characteristic not found");
            katana_proto_emit_log(KATANA_LOG_SYS, "BLE-MIDI char not found");
        }
    } else {
        ESP_LOGW(TAG, "Characteristic discovery error: status=%d", error->status);
    }
    return 0;
}

static int on_svc_disc(uint16_t conn_handle, const struct ble_gatt_error *error,
                       const struct ble_gatt_svc *svc, void *arg)
{
    if (error->status == 0 && svc) {
        s_svc_start_handle = svc->start_handle;
        s_svc_end_handle = svc->end_handle;
        ESP_LOGI(TAG, "Found BLE-MIDI service (0x%04X..0x%04X)", s_svc_start_handle, s_svc_end_handle);
        return 0;
    }

    if (error->status == BLE_HS_EDONE) {
        if (s_svc_start_handle != 0) {
            int rc = ble_gattc_disc_chrs_by_uuid(conn_handle, s_svc_start_handle, s_svc_end_handle,
                                                 &BLE_MIDI_CHR_UUID.u, on_chr_disc, NULL);
            if (rc != 0) {
                ESP_LOGW(TAG, "ble_gattc_disc_chrs_by_uuid failed: rc=%d", rc);
            }
        } else {
            ESP_LOGW(TAG, "BLE-MIDI service not found on peer");
            katana_proto_emit_log(KATANA_LOG_SYS, "BLE-MIDI service not found");
        }
    } else {
        ESP_LOGW(TAG, "Service discovery error: status=%d", error->status);
    }
    return 0;
}

static bool adv_has_ble_midi_svc(const struct ble_hs_adv_fields *fields)
{
    for (int i = 0; i < fields->num_uuids128; i++) {
        if (ble_uuid_cmp(&fields->uuids128[i].u, &BLE_MIDI_SVC_UUID.u) == 0) {
            return true;
        }
    }
    return false;
}

static int on_mtu_exchange(uint16_t conn_handle, const struct ble_gatt_error *error,
                           uint16_t mtu, void *arg)
{
    ESP_LOGI(TAG, "BLE MTU exchange done (status=%d, mtu=%u) -> discovering BLE-MIDI service",
             error->status, mtu);
    int rc = ble_gattc_disc_svc_by_uuid(conn_handle, &BLE_MIDI_SVC_UUID.u, on_svc_disc, NULL);
    if (rc != 0) {
        ESP_LOGW(TAG, "ble_gattc_disc_svc_by_uuid failed: rc=%d", rc);
    }
    return 0;
}

static bool str_contains_ci(const char *hay, const char *needle)
{
    if (!hay || !needle || !*needle) return false;
    size_t nlen = strlen(needle);
    for (; *hay; hay++) {
        if (strncasecmp(hay, needle, nlen) == 0) return true;
    }
    return false;
}

static bool is_mvave_name(const char *name)
{
    return str_contains_ci(name, "chocolate") ||
           str_contains_ci(name, "footctrl") ||
           str_contains_ci(name, "m-vave") ||
           str_contains_ci(name, "mvave") ||
           str_contains_ci(name, "sinco") ||
           str_contains_ci(name, "cubesuite");
}

static bool is_pocket_control_name(const char *name)
{
    return str_contains_ci(name, "pocket") ||
           str_contains_ci(name, "qct") ||
           str_contains_ci(name, "sonicake");
}

static bool peer_matches_target(const char *adv_name)
{
    uint8_t tgt = s_ble_target;
    if (tgt == BLE_TARGET_ANY) return true;
    if (tgt == BLE_TARGET_POCKET_CONTROL) {
        // Pocket Control often omits name in primary ADV (only BLE-MIDI UUID); reject M-VAVE names
        if (!adv_name || adv_name[0] == '\0') return true;
        if (is_mvave_name(adv_name)) return false;
        return is_pocket_control_name(adv_name) || strcasecmp(adv_name, "BLE-MIDI") == 0;
    }
    if (tgt == BLE_TARGET_MVAVE_CHOCOLATE) {
        if (!adv_name || adv_name[0] == '\0') return false;
        return is_mvave_name(adv_name);
    }
    return true;
}

static const char *target_label(uint8_t target)
{
    switch (target) {
        case BLE_TARGET_POCKET_CONTROL:  return "Pocket Control";
        case BLE_TARGET_MVAVE_CHOCOLATE: return "M-VAVE Chocolate";
        default:                         return "Any BLE-MIDI";
    }
}

static int gap_event_cb(struct ble_gap_event *event, void *arg)
{
    switch (event->type) {
        case BLE_GAP_EVENT_DISC: {
            struct ble_hs_adv_fields fields;
            if (ble_hs_adv_parse_fields(&fields, event->disc.data, event->disc.length_data) != 0) {
                return 0;
            }
            if (adv_has_ble_midi_svc(&fields)) {
                char adv_name[32] = {0};
                if (fields.name && fields.name_len > 0) {
                    size_t n = fields.name_len < sizeof(adv_name) - 1 ? fields.name_len : sizeof(adv_name) - 1;
                    memcpy(adv_name, fields.name, n);
                    adv_name[n] = '\0';
                }
                if (!peer_matches_target(adv_name)) {
                    return 0;
                }
                if (adv_name[0] != '\0') {
                    strncpy(s_peer_name, adv_name, sizeof(s_peer_name) - 1);
                    s_peer_name[sizeof(s_peer_name) - 1] = '\0';
                } else if (s_ble_target == BLE_TARGET_POCKET_CONTROL) {
                    strncpy(s_peer_name, "Pocket Control", sizeof(s_peer_name) - 1);
                } else {
                    strncpy(s_peer_name, "BLE-MIDI", sizeof(s_peer_name) - 1);
                }
                ESP_LOGI(TAG, "Found BLE-MIDI controller '%s'! Connecting...", s_peer_name);
                katana_proto_emit_log(KATANA_LOG_SYS, "BLE Central connecting to '%s'", s_peer_name);
                ble_gap_disc_cancel();
                int rc = ble_gap_connect(s_own_addr_type, &event->disc.addr, 15000,
                                         NULL, gap_event_cb, NULL);
                if (rc != 0) {
                    ESP_LOGW(TAG, "ble_gap_connect failed (rc=%d), resuming scan", rc);
                    start_scan();
                }
            }
            return 0;
        }

        case BLE_GAP_EVENT_CONNECT:
            if (event->connect.status == 0) {
                s_conn_handle = event->connect.conn_handle;
                s_connected = true;
                s_svc_start_handle = 0;
                s_svc_end_handle = 0;
                s_midi_val_handle = 0;
                s_cccd_handle = 0;
                s_cccd_subscribed = false;
                s_in_sysex = false;
                s_sysex_len = 0;
                ESP_LOGI(TAG, "BLE-MIDI pedal '%s' connected (handle=%u)", s_peer_name, s_conn_handle);
                if (s_state_cb) s_state_cb(BLE_STATE_CONNECTED, s_peer_name);
                if (ble_gattc_exchange_mtu(s_conn_handle, on_mtu_exchange, NULL) != 0) {
                    ble_gattc_disc_svc_by_uuid(s_conn_handle, &BLE_MIDI_SVC_UUID.u, on_svc_disc, NULL);
                }
            } else {
                ESP_LOGW(TAG, "BLE-MIDI connect failed (status=%d)", event->connect.status);
                katana_proto_emit_log(KATANA_LOG_SYS, "BLE connect failed (status=%d)", event->connect.status);
                if (s_auto_scan) start_scan();
            }
            return 0;

        case BLE_GAP_EVENT_SUBSCRIBE:
            ESP_LOGI(TAG, "BLE peer subscribed: handle=0x%04X notify=%d indicate=%d",
                     event->subscribe.attr_handle, event->subscribe.cur_notify, event->subscribe.cur_indicate);
            katana_proto_emit_log(KATANA_LOG_SYS, "BLE peer subscribed (h=0x%04X n=%d)",
                                  event->subscribe.attr_handle, event->subscribe.cur_notify);
            return 0;

        case BLE_GAP_EVENT_MTU:
            ESP_LOGI(TAG, "BLE MTU updated: conn=%u mtu=%u", event->mtu.conn_handle, event->mtu.value);
            katana_proto_emit_log(KATANA_LOG_SYS, "BLE MTU=%u", event->mtu.value);
            return 0;

        case BLE_GAP_EVENT_ENC_CHANGE:
            ESP_LOGI(TAG, "BLE encryption changed: status=%d", event->enc_change.status);
            if (event->enc_change.status == 0 && !s_cccd_subscribed && s_midi_val_handle != 0) {
                if (s_cccd_handle != 0) {
                    write_cccd_enable(event->enc_change.conn_handle);
                } else {
                    ble_gattc_disc_all_dscs(event->enc_change.conn_handle, s_midi_val_handle,
                                            s_svc_end_handle, on_dsc_disc, NULL);
                }
            }
            return 0;

        case BLE_GAP_EVENT_DISCONNECT:
            ESP_LOGI(TAG, "BLE-MIDI pedal disconnected (reason=%d, auto_scan=%d)",
                     event->disconnect.reason, s_auto_scan ? 1 : 0);
            katana_proto_emit_log(KATANA_LOG_SYS, "BLE disc reason=0x%X (%d)",
                                  event->disconnect.reason, event->disconnect.reason);
            s_connected = false;
            s_conn_handle = BLE_HS_CONN_HANDLE_NONE;
            s_svc_start_handle = 0;
            s_svc_end_handle = 0;
            s_midi_val_handle = 0;
            s_cccd_handle = 0;
            s_cccd_subscribed = false;
            s_in_sysex = false;
            s_sysex_len = 0;
            if (s_auto_scan) {
                if (s_state_cb) s_state_cb(BLE_STATE_SCANNING, s_peer_name);
                start_scan();
            } else {
                if (s_state_cb) s_state_cb(BLE_STATE_DISCONNECTED, s_peer_name);
            }
            return 0;

        case BLE_GAP_EVENT_NOTIFY_RX: {
            power_mgr_note_activity();
            uint8_t buf[256];
            uint16_t om_len = OS_MBUF_PKTLEN(event->notify_rx.om);
            if (om_len > 0 && om_len <= sizeof(buf)) {
                if (ble_hs_mbuf_to_flat(event->notify_rx.om, buf, sizeof(buf), &om_len) == 0) {
                    ESP_LOGI(TAG, "BLE NOTIFY RX h=0x%04X (%uB): %02X %02X %02X %02X %02X",
                             event->notify_rx.attr_handle, om_len,
                             om_len > 0 ? buf[0] : 0, om_len > 1 ? buf[1] : 0,
                             om_len > 2 ? buf[2] : 0, om_len > 3 ? buf[3] : 0,
                             om_len > 4 ? buf[4] : 0);
                    int n = (event->notify_rx.attr_handle == s_midi_val_handle)
                                ? parse_ble_midi_packet(buf, om_len)
                                : 0;
                    if (n == 0) {
                        katana_proto_emit_log(KATANA_LOG_BLE_RX, "%s h=0x%04X (%uB): %02X %02X %02X %02X %02X",
                                              s_peer_name[0] ? s_peer_name : "BLE",
                                              event->notify_rx.attr_handle, om_len,
                                              om_len > 0 ? buf[0] : 0, om_len > 1 ? buf[1] : 0,
                                              om_len > 2 ? buf[2] : 0, om_len > 3 ? buf[3] : 0,
                                              om_len > 4 ? buf[4] : 0);
                    }
                }
            }
            return 0;
        }

        case BLE_GAP_EVENT_DISC_COMPLETE:
            if (!s_connected && s_auto_scan) {
                if (s_scan_backoff_timer) {
                    esp_timer_stop(s_scan_backoff_timer);
                    esp_timer_start_once(s_scan_backoff_timer, BLE_SCAN_PAUSE_US);
                } else {
                    start_scan();
                }
            }
            return 0;

        default:
            return 0;
    }
}

static void start_scan(void)
{
    if (s_scan_backoff_timer) {
        esp_timer_stop(s_scan_backoff_timer);
    }
    struct ble_gap_disc_params params = {
        .itvl = 0x00A0,   // 100 ms interval
        .window = 0x0028, // 25 ms window (25% duty cycle during 5s burst)
        .filter_duplicates = 1,
        .passive = 0,     // Active scan
    };
    int rc = ble_gap_disc(s_own_addr_type, BLE_SCAN_BURST_MS, &params, gap_event_cb, NULL);
    if (rc != 0 && rc != BLE_HS_EALREADY) {
        ESP_LOGW(TAG, "ble_gap_disc failed: rc=%d", rc);
    } else {
        ESP_LOGI(TAG, "BLE-MIDI scan burst (%ds)...", BLE_SCAN_BURST_MS / 1000);
    }
}

static void on_sync(void)
{
    ble_hs_id_infer_auto(0, &s_own_addr_type);
    start_scan();
}

static void nimble_host_task(void *param)
{
    nimble_port_run();
    nimble_port_freertos_deinit();
}

esp_err_t ble_midi_init(ble_midi_state_cb_t state_cb)
{
    s_state_cb = state_cb;

    // Load saved BLE target profile from NVS
    nvs_handle_t nvs;
    if (nvs_open("ble_cfg", NVS_READONLY, &nvs) == ESP_OK) {
        uint8_t saved = BLE_TARGET_ANY;
        if (nvs_get_u8(nvs, "target", &saved) == ESP_OK && saved <= BLE_TARGET_MVAVE_CHOCOLATE) {
            s_ble_target = saved;
        }
        nvs_close(nvs);
    }
    ESP_LOGI(TAG, "BLE-MIDI target profile: %s (%u)", target_label(s_ble_target), s_ble_target);

    const esp_timer_create_args_t targs = {
        .callback = scan_backoff_cb,
        .name = "ble_scan_pause",
    };
    esp_timer_create(&targs, &s_scan_backoff_timer);

    esp_err_t err = nimble_port_init();
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "nimble_port_init failed: %s", esp_err_to_name(err));
        return err;
    }

    ble_hs_cfg.sync_cb = on_sync;
    ble_hs_cfg.sm_io_cap = BLE_SM_IO_CAP_NO_IO;
    ble_hs_cfg.sm_bonding = 0;
    ble_hs_cfg.sm_sc = 0;
    nimble_port_freertos_init(nimble_host_task);
    return ESP_OK;
}

bool ble_midi_is_connected(void)
{
    return s_connected;
}

void ble_midi_get_peer_name(char *out, size_t max_len)
{
    if (!out || max_len == 0) return;
    strncpy(out, s_peer_name, max_len - 1);
    out[max_len - 1] = '\0';
}

void ble_midi_disconnect(void)
{
    ESP_LOGI(TAG, "User requested BLE-MIDI disconnect (pausing auto-scan)");
    s_auto_scan = false;
    if (s_scan_backoff_timer) {
        esp_timer_stop(s_scan_backoff_timer);
    }
    ble_gap_disc_cancel();
    if (s_connected && s_conn_handle != BLE_HS_CONN_HANDLE_NONE) {
        ble_gap_terminate(s_conn_handle, BLE_ERR_REM_USER_CONN_TERM);
    } else if (s_state_cb) {
        s_state_cb(BLE_STATE_DISCONNECTED, s_peer_name);
    }
}

void ble_midi_reconnect(void)
{
    ESP_LOGI(TAG, "User requested BLE-MIDI reconnect (resuming auto-scan)");
    s_auto_scan = true;
    if (!s_connected) {
        if (s_state_cb) s_state_cb(BLE_STATE_SCANNING, s_peer_name);
        start_scan();
    }
}

uint8_t ble_midi_get_target(void)
{
    return s_ble_target;
}

void ble_midi_set_target(uint8_t target)
{
    if (target > BLE_TARGET_MVAVE_CHOCOLATE) {
        target = BLE_TARGET_ANY;
    }
    s_ble_target = target;
    nvs_handle_t nvs;
    if (nvs_open("ble_cfg", NVS_READWRITE, &nvs) == ESP_OK) {
        nvs_set_u8(nvs, "target", target);
        nvs_commit(nvs);
        nvs_close(nvs);
    }
    ESP_LOGI(TAG, "BLE-MIDI target changed -> %s (%u)", target_label(target), target);
    katana_proto_emit_log(KATANA_LOG_SYS, "BLE target -> %s", target_label(target));

    s_auto_scan = true;
    s_peer_name[0] = '\0';
    if (s_scan_backoff_timer) {
        esp_timer_stop(s_scan_backoff_timer);
    }
    ble_gap_disc_cancel();
    if (s_connected && s_conn_handle != BLE_HS_CONN_HANDLE_NONE) {
        ble_gap_terminate(s_conn_handle, BLE_ERR_REM_USER_CONN_TERM);
    } else {
        if (s_state_cb) s_state_cb(BLE_STATE_SCANNING, "");
        start_scan();
    }
}
