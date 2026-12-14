#include "ws_server.h"
#include "katana_proto.h"
#include "katana_usb.h"
#include "power_mgr.h"
#include "status_led.h"
#include "wifi_prov.h"

#include <ctype.h>
#include <stdlib.h>
#include <string.h>
#include <unistd.h>
#include "esp_http_server.h"
#include "esp_log.h"
#include "esp_ota_ops.h"
#include "esp_system.h"
#include "esp_timer.h"
#include "lwip/sockets.h"

#define TAG "ws_server"

#define MAX_WS_CLIENTS 6
#define MAX_WS_RX_LEN  (KATANA_MAX_SYSEX_LEN + 8)

extern const uint8_t studio_html_gz_start[] asm("_binary_studio_html_gz_start");
extern const uint8_t studio_html_gz_end[]   asm("_binary_studio_html_gz_end");

static httpd_handle_t s_httpd = NULL;
static bool s_ap_mode = false;
static volatile int s_ws_client_count = 0;

// Tiny embedded Wi-Fi setup page (~680 bytes)
static const char WIFI_HTML[] =
    "<!DOCTYPE html><html><head><meta name=viewport content='width=device-width,initial-scale=1'>"
    "<title>Kaze-Katana Wi-Fi Setup</title><style>body{font-family:sans-serif;max-width:340px;margin:40px auto;padding:0 16px;background:#111316;color:#e7e9ee}"
    "input,button{width:100%;padding:10px;margin:8px 0;box-sizing:border-box;font-size:16px;border-radius:4px}"
    "input{background:#181a1f;color:#fff;border:1px solid #3a404b}"
    "button{background:#e59922;color:#111;font-weight:700;border:0}</style></head><body>"
    "<h2>Kaze-Katana Wi-Fi</h2><form method=POST action=/wifi>"
    "<input name=ssid placeholder='Wi-Fi SSID' required maxlength=32>"
    "<input name=pass type=password placeholder='Password' maxlength=64>"
    "<button type=submit>Save &amp; Connect</button></form>"
    "<p style='color:#8b93a0;font-size:13px'>Studio: <code>http://kaze-katana.local</code> · WS: <code>/ws</code></p></body></html>";

static int hex_val(char c)
{
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}

static void url_decode(const char *src, char *dst, size_t dst_size)
{
    size_t out = 0;
    while (*src && out + 1 < dst_size) {
        if (*src == '+') {
            dst[out++] = ' ';
            src++;
        } else if (*src == '%' && isxdigit((unsigned char)src[1]) && isxdigit((unsigned char)src[2])) {
            dst[out++] = (char)((hex_val(src[1]) << 4) | hex_val(src[2]));
            src += 3;
        } else {
            dst[out++] = *src++;
        }
    }
    dst[out] = '\0';
}

static bool extract_form_field(const char *body, const char *key, char *out, size_t out_size)
{
    size_t klen = strlen(key);
    const char *p = body;
    while (p && *p) {
        if (strncmp(p, key, klen) == 0 && p[klen] == '=') {
            const char *val = p + klen + 1;
            const char *end = strchr(val, '&');
            size_t raw_len = end ? (size_t)(end - val) : strlen(val);
            char raw[192];
            if (raw_len >= sizeof(raw)) raw_len = sizeof(raw) - 1;
            memcpy(raw, val, raw_len);
            raw[raw_len] = '\0';
            url_decode(raw, out, out_size);
            return true;
        }
        p = strchr(p, '&');
        if (p) p++;
    }
    return false;
}

static const char PWA_MANIFEST[] =
    "{\"name\":\"Kaze-Katana — Wireless Katana Studio\",\"short_name\":\"Kaze-Katana\","
    "\"start_url\":\"/\",\"display\":\"standalone\",\"background_color\":\"#111316\","
    "\"theme_color\":\"#111316\"}";

static esp_err_t http_manifest_get_handler(httpd_req_t *req)
{
    httpd_resp_set_type(req, "application/manifest+json");
    return httpd_resp_send(req, PWA_MANIFEST, HTTPD_RESP_USE_STRLEN);
}

static esp_err_t http_setup_get_handler(httpd_req_t *req)
{
    httpd_resp_set_type(req, "text/html");
    return httpd_resp_send(req, WIFI_HTML, HTTPD_RESP_USE_STRLEN);
}

static esp_err_t http_root_get_handler(httpd_req_t *req)
{
    if (s_ap_mode) {
        return http_setup_get_handler(req);
    }
    size_t gz_len = (size_t)(studio_html_gz_end - studio_html_gz_start);
    httpd_resp_set_type(req, "text/html");
    httpd_resp_set_hdr(req, "Content-Encoding", "gzip");
    httpd_resp_set_hdr(req, "Cache-Control", "no-cache");
    return httpd_resp_send(req, (const char *)studio_html_gz_start, gz_len);
}

static esp_err_t http_wifi_post_handler(httpd_req_t *req)
{
    char body[256] = {0};
    int len = req->content_len;
    if (len <= 0 || len >= (int)sizeof(body)) {
        return httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Invalid form size");
    }
    int received = httpd_req_recv(req, body, len);
    if (received <= 0) {
        return httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Failed to read body");
    }
    body[received] = '\0';

    char ssid[33] = {0};
    char pass[65] = {0};
    if (!extract_form_field(body, "ssid", ssid, sizeof(ssid)) || ssid[0] == '\0') {
        return httpd_resp_send_err(req, HTTPD_400_BAD_REQUEST, "Missing SSID");
    }
    extract_form_field(body, "pass", pass, sizeof(pass));

    httpd_resp_set_type(req, "text/plain");
    httpd_resp_sendstr(req, "Saved! Rebooting and connecting to your Wi-Fi...\n");
    wifi_prov_save_and_reboot(ssid, pass);
    return ESP_OK;
}

static void ota_reboot_cb(void *arg)
{
    esp_restart();
}

static esp_err_t http_ota_options_handler(httpd_req_t *req)
{
    httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");
    httpd_resp_set_hdr(req, "Access-Control-Allow-Methods", "POST, OPTIONS");
    httpd_resp_set_hdr(req, "Access-Control-Allow-Headers", "Content-Type");
    return httpd_resp_send(req, NULL, 0);
}

static esp_err_t http_ota_post_handler(httpd_req_t *req)
{
    httpd_resp_set_hdr(req, "Access-Control-Allow-Origin", "*");

    const esp_partition_t *update_part = esp_ota_get_next_update_partition(NULL);
    if (!update_part) {
        return httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "No OTA partition");
    }

    ESP_LOGI(TAG, "Starting Wi-Fi OTA (%d bytes) -> partition '%s'", req->content_len, update_part->label);
    power_mgr_set_ota_active(true);
    status_led_set_state(LED_STATE_OTA_UPDATING);
    esp_ota_handle_t ota_hdl = 0;
    esp_err_t err = esp_ota_begin(update_part, OTA_WITH_SEQUENTIAL_WRITES, &ota_hdl);
    if (err != ESP_OK) {
        power_mgr_set_ota_active(false);
        status_led_flash_error();
        ESP_LOGE(TAG, "esp_ota_begin failed: %s", esp_err_to_name(err));
        return httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "OTA begin failed");
    }

    uint8_t *buf = malloc(4096);
    if (!buf) {
        power_mgr_set_ota_active(false);
        esp_ota_abort(ota_hdl);
        return httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Out of memory");
    }

    int remaining = req->content_len;
    while (remaining > 0) {
        int to_read = remaining > 4096 ? 4096 : remaining;
        int recv_len = httpd_req_recv(req, (char *)buf, to_read);
        if (recv_len <= 0) {
            if (recv_len == HTTPD_SOCK_ERR_TIMEOUT) continue;
            free(buf);
            power_mgr_set_ota_active(false);
            esp_ota_abort(ota_hdl);
            return httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "OTA stream error");
        }
        err = esp_ota_write(ota_hdl, buf, recv_len);
        if (err != ESP_OK) {
            free(buf);
            power_mgr_set_ota_active(false);
            esp_ota_abort(ota_hdl);
            return httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "OTA write failed");
        }
        remaining -= recv_len;
    }
    free(buf);

    err = esp_ota_end(ota_hdl);
    if (err != ESP_OK || esp_ota_set_boot_partition(update_part) != ESP_OK) {
        power_mgr_set_ota_active(false);
        ESP_LOGE(TAG, "OTA finalize failed: %s", esp_err_to_name(err));
        return httpd_resp_send_err(req, HTTPD_500_INTERNAL_SERVER_ERROR, "Invalid firmware image");
    }

    ESP_LOGI(TAG, "Wi-Fi OTA complete! Rebooting in 1s...");
    httpd_resp_set_type(req, "text/plain");
    httpd_resp_sendstr(req, "OTA OK! Rebooting...\n");

    const esp_timer_create_args_t targs = { .callback = ota_reboot_cb, .name = "ota_reboot" };
    esp_timer_handle_t timer = NULL;
    if (esp_timer_create(&targs, &timer) == ESP_OK) {
        esp_timer_start_once(timer, 1000 * 1000);
    } else {
        esp_restart();
    }
    return ESP_OK;
}

static esp_err_t send_ws_binary(httpd_req_t *req, const uint8_t *data, size_t len)
{
    httpd_ws_frame_t pkt = {
        .type = HTTPD_WS_TYPE_BINARY,
        .payload = (uint8_t *)data,
        .len = len,
    };
    return httpd_ws_send_frame(req, &pkt);
}

static void update_ws_client_count(void)
{
    if (!s_httpd) return;
    size_t fds_count = MAX_WS_CLIENTS;
    int client_fds[MAX_WS_CLIENTS];
    int ws_count = 0;
    if (httpd_get_client_list(s_httpd, &fds_count, client_fds) == ESP_OK) {
        for (size_t i = 0; i < fds_count; i++) {
            if (httpd_ws_get_fd_info(s_httpd, client_fds[i]) == HTTPD_WS_CLIENT_WEBSOCKET) {
                ws_count++;
            }
        }
    }
    s_ws_client_count = ws_count;
    power_mgr_set_ws_clients(ws_count);
}

static void on_socket_close(httpd_handle_t hd, int sockfd)
{
    bool was_ws = (httpd_ws_get_fd_info(hd, sockfd) == HTTPD_WS_CLIENT_WEBSOCKET);
    close(sockfd);
    if (was_ws) {
        ESP_LOGI(TAG, "WS client disconnected (fd=%d)", sockfd);
        update_ws_client_count();
    }
}

static esp_err_t ws_handler(httpd_req_t *req)
{
    if (req->method == HTTP_GET) {
        int fd = httpd_req_to_sockfd(req);
        int nodelay = 1;
        setsockopt(fd, IPPROTO_TCP, TCP_NODELAY, &nodelay, sizeof(nodelay));
        ESP_LOGI(TAG, "WS client connected (fd=%d, TCP_NODELAY=1)", fd);
        // Note: httpd marks fd as HTTPD_WS_CLIENT_WEBSOCKET right after HTTP_GET returns OK,
        // so bump s_ws_client_count immediately so broadcasts/logs are never gated off.
        if (s_ws_client_count < 1) {
            s_ws_client_count = 1;
            power_mgr_set_ws_clients(1);
        }
        return ESP_OK;
    }
    if (s_ws_client_count < 1) {
        update_ws_client_count();
    }
    power_mgr_note_activity();

    httpd_ws_frame_t ws_pkt = {0};
    esp_err_t ret = httpd_ws_recv_frame(req, &ws_pkt, 0);
    if (ret != ESP_OK) {
        return ret;
    }
    if (ws_pkt.len == 0) {
        return ESP_OK;
    }
    if (ws_pkt.len > MAX_WS_RX_LEN) {
        uint8_t err_frame[2] = {WS_OP_ERROR, KATANA_ERR_BAD_FRAME};
        send_ws_binary(req, err_frame, sizeof(err_frame));
        return ESP_ERR_INVALID_SIZE;
    }

    uint8_t buf[MAX_WS_RX_LEN];
    ws_pkt.payload = buf;
    ret = httpd_ws_recv_frame(req, &ws_pkt, ws_pkt.len);
    if (ret != ESP_OK) {
        return ret;
    }

    if (ws_pkt.type != HTTPD_WS_TYPE_BINARY) {
        return ESP_OK;
    }

    if (buf[0] == WS_OP_PING) {
        esp_err_t r = send_ws_binary(req, buf, ws_pkt.len);
        // Also send current full STATUS (USB + BLE-MIDI pedal name) on ping
        uint8_t status_frame[KATANA_STATUS_MAX_LEN];
        size_t slen = katana_proto_build_status_frame(status_frame, sizeof(status_frame));
        if (slen > 0) send_ws_binary(req, status_frame, slen);
        return r;
    }

    uint8_t err_code = katana_proto_handle_ws_frame(buf, ws_pkt.len);
    if (err_code != 0) {
        uint8_t err_frame[2] = {WS_OP_ERROR, err_code};
        send_ws_binary(req, err_frame, sizeof(err_frame));
    }
    return ESP_OK;
}

typedef struct {
    size_t len;
    uint8_t data[];
} ws_broadcast_work_t;

static void ws_broadcast_work_fn(void *arg)
{
    ws_broadcast_work_t *work = (ws_broadcast_work_t *)arg;
    if (!work) return;

    if (s_httpd) {
        size_t fds_count = MAX_WS_CLIENTS;
        int client_fds[MAX_WS_CLIENTS];
        if (httpd_get_client_list(s_httpd, &fds_count, client_fds) == ESP_OK) {
            httpd_ws_frame_t pkt = {
                .type = HTTPD_WS_TYPE_BINARY,
                .payload = work->data,
                .len = work->len,
            };
            for (size_t i = 0; i < fds_count; i++) {
                if (httpd_ws_get_fd_info(s_httpd, client_fds[i]) == HTTPD_WS_CLIENT_WEBSOCKET) {
                    httpd_ws_send_frame_async(s_httpd, client_fds[i], &pkt);
                }
            }
        }
    }
    free(work);
}

void ws_server_broadcast_binary(const uint8_t *data, size_t len)
{
    if (!s_httpd || !data || len == 0 || s_ws_client_count <= 0) {
        return;
    }
    ws_broadcast_work_t *work = malloc(sizeof(ws_broadcast_work_t) + len);
    if (!work) {
        return;
    }
    work->len = len;
    memcpy(work->data, data, len);
    if (httpd_queue_work(s_httpd, ws_broadcast_work_fn, work) != ESP_OK) {
        free(work);
    }
}

esp_err_t ws_server_start(bool ap_setup_mode)
{
    s_ap_mode = ap_setup_mode;
    httpd_config_t config = HTTPD_DEFAULT_CONFIG();
    config.max_open_sockets = MAX_WS_CLIENTS;
    config.max_uri_handlers = 8;
    config.lru_purge_enable = true;
    config.close_fn = on_socket_close;

    esp_err_t err = httpd_start(&s_httpd, &config);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "httpd_start failed: %s", esp_err_to_name(err));
        return err;
    }

    const httpd_uri_t uris[] = {
        { .uri = "/",                     .method = HTTP_GET,     .handler = http_root_get_handler },
        { .uri = "/manifest.webmanifest", .method = HTTP_GET,     .handler = http_manifest_get_handler },
        { .uri = "/setup",                .method = HTTP_GET,     .handler = http_setup_get_handler },
        { .uri = "/wifi",  .method = HTTP_POST,    .handler = http_wifi_post_handler },
        { .uri = "/ota",   .method = HTTP_OPTIONS, .handler = http_ota_options_handler },
        { .uri = "/ota",   .method = HTTP_POST,    .handler = http_ota_post_handler },
        { .uri = "/ws",    .method = HTTP_GET,     .handler = ws_handler, .is_websocket = true },
    };
    for (size_t i = 0; i < sizeof(uris) / sizeof(uris[0]); i++) {
        httpd_register_uri_handler(s_httpd, &uris[i]);
    }

    ESP_LOGI(TAG, "HTTP Studio + Wi-Fi OTA (/ota) + Binary WS (/ws) started on port 80");
    return ESP_OK;
}
