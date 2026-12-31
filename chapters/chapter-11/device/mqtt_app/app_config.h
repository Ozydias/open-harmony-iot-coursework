#ifndef APP_CONFIG_H
#define APP_CONFIG_H

/* 2.4 GHz 热点，Hi3861 不支持 5 GHz */
#define WIFI_SSID          "YOUR_WIFI_SSID"
#define WIFI_PASSWORD      "YOUR_WIFI_PASSWORD"

/* EMQX 地址：教学环境用 IP，避免 DNS 变量 */
#define BROKER_HOST        "YOUR_EMQX_HOST"
#define BROKER_PORT        1883

/* 一机一密：每块板子不同 */
#define DEVICE_ID          "dev01"
#define DEVICE_PASSWORD    "YOUR_DEVICE_PASSWORD"

/* 主题前缀：agri/{farmId}/{deviceId} */
#define TOPIC_PREFIX       "agri/farm01/dev01"

#endif /* APP_CONFIG_H */

