#include "udp_disc.h"

#include <string.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "esp_log.h"
#include "lwip/sockets.h"

#define TAG "udp_disc"
#define DISC_PORT 41234

static void udp_disc_task(void *arg)
{
    int sock = socket(AF_INET, SOCK_DGRAM, IPPROTO_IP);
    if (sock < 0) {
        ESP_LOGE(TAG, "Failed to create UDP socket");
        vTaskDelete(NULL);
        return;
    }

    struct sockaddr_in bind_addr = {
        .sin_family = AF_INET,
        .sin_port = htons(DISC_PORT),
        .sin_addr.s_addr = htonl(INADDR_ANY),
    };
    if (bind(sock, (struct sockaddr *)&bind_addr, sizeof(bind_addr)) < 0) {
        ESP_LOGE(TAG, "Failed to bind UDP port %d", DISC_PORT);
        close(sock);
        vTaskDelete(NULL);
        return;
    }

    ESP_LOGI(TAG, "UDP discovery beacon listening on port %d", DISC_PORT);

    char rx[64];
    const char *reply = "KAZE_KATANA:80";
    while (true) {
        struct sockaddr_in src = {0};
        socklen_t srclen = sizeof(src);
        int len = recvfrom(sock, rx, sizeof(rx) - 1, 0, (struct sockaddr *)&src, &srclen);
        if (len > 0) {
            rx[len] = '\0';
            if (strncmp(rx, "KAZE_DISCOVER", 13) == 0) {
                sendto(sock, reply, strlen(reply), 0, (struct sockaddr *)&src, srclen);
            }
        }
    }
}

esp_err_t udp_disc_start(void)
{
    xTaskCreatePinnedToCore(udp_disc_task, "udp_disc", 3072, NULL, 2, NULL, 0);
    return ESP_OK;
}
