#include "ws_server.h"
#include "katana_proto.h"
#include "katana_usb.h"
#include "wifi_prov.h"

#include <ctype.h>
#include <stdlib.h>
#include <string.h>
#include "esp_http_server.h"
#include "esp_log.h"

#define TAG "ws_server"

#define MAX_WS_CLIENTS 6
#define MAX_WS_RX_LEN  (KATANA_MAX_SYSEX_LEN + 8)

static httpd_handle_t s_httpd = NULL;

// Tiny embedded Wi-Fi setup page (~650 bytes)
static const char WIFI_HTML[] =
    "<!DOCTYPE html><html><head><meta name=viewport content='width=device-width,initial-scale=1'>"
    "<title>Kaze-Katana Wi-Fi Setup</title><style>body{font-family:sans-serif;max-width:340px;margin:40px auto;padding:0 16px}"
    "input,button{width:100%;padding:10px;margin:8px 0;box-sizing:border-box;font-size:16px}"
    "button{background:#222;color:#fff;border:0;border-radius:4px}</style></head><body>"
    "<h2>Kaze-Katana Wi-Fi</h2><form method=POST action=/wifi>"
    "<input name=ssid placeholder='Wi-Fi SSID' required maxlength=32>"
    "<input name=pass type=password placeholder='Password' maxlength=64>"
    "<button type=submit>Save &amp; Connect</button></form>"
    "<p style='color:#666;font-size:13px'>WS endpoint: <code>/ws</code> (binary)</p></body></html>";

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

static esp_err_t http_root_get_handler(httpd_req_t *req)
{
    httpd_resp_set_type(req, "text/html");
    return httpd_resp_send(req, WIFI_HTML, HTTPD_RESP_USE_STRLEN);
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

static esp_err_t send_ws_binary(httpd_req_t *req, const uint8_t *data, size_t len)
{
    httpd_ws_frame_t pkt = {
        .type = HTTPD_WS_TYPE_BINARY,
        .payload = (uint8_t *)data,
        .len = len,
    };
    return httpd_ws_send_frame(req, &pkt);
}

static esp_err_t ws_handler(httpd_req_t *req)
{
    if (req->method == HTTP_GET) {
        ESP_LOGI(TAG, "WS client connected (fd=%d)", httpd_req_to_sockfd(req));
        // Send immediate status frame on connect
        uint8_t status[4];
        katana_proto_build_status_frame(status);
        ws_server_broadcast_binary(status, sizeof(status));
        return ESP_OK;
    }

    httpd_ws_frame_t ws_pkt = {0};
    esp_err_t ret = httpd_ws_recv_frame(req, &ws_pkt, 0);
    if (ret != ESP_OK) {
        return ret;
    }
    if (ws_pkt.len == 0) {
        return ESP_OK;
    }
    if (ws_pkt.len > MAX_WS_RX_LEN) {
        ESP_LOGW(TAG, "WS frame too large (%u bytes)", (unsigned)ws_pkt.len);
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
        return send_ws_binary(req, buf, ws_pkt.len);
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
    if (!s_httpd || !data || len == 0) {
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

esp_err_t ws_server_start(void)
{
    httpd_config_t config = HTTPD_DEFAULT_CONFIG();
    config.max_open_sockets = MAX_WS_CLIENTS;
    config.lru_purge_enable = true;

    esp_err_t err = httpd_start(&s_httpd, &config);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "httpd_start failed: %s", esp_err_to_name(err));
        return err;
    }

    const httpd_uri_t uri_root = {
        .uri = "/",
        .method = HTTP_GET,
        .handler = http_root_get_handler,
    };
    const httpd_uri_t uri_wifi = {
        .uri = "/wifi",
        .method = HTTP_POST,
        .handler = http_wifi_post_handler,
    };
    const httpd_uri_t uri_ws = {
        .uri = "/ws",
        .method = HTTP_GET,
        .handler = ws_handler,
        .is_websocket = true,
    };

    httpd_register_uri_handler(s_httpd, &uri_root);
    httpd_register_uri_handler(s_httpd, &uri_wifi);
    httpd_register_uri_handler(s_httpd, &uri_ws);

    ESP_LOGI(TAG, "HTTP + Binary WebSocket server started on port 80 (/ws)");
    return ESP_OK;
}
