/*
 * mqtt_app.c -- 第 3 章实验：Wi-Fi 接入、MQTT 上报与命令回执
 *
 * 依赖：
 *   - BearPi 官方 wifi_connect.c（提供 WifiConnect）
 *   - paho embedded-c（MQTTClient.h）
 *   - cJSON
 *   - E53_IA1 板级支持包
 */

#include <stdio.h>
#include <string.h>
#include <unistd.h>

#include "ohos_init.h"
#include "cmsis_os2.h"
#include "MQTTClient.h"
#include "cJSON.h"
#include "E53_IA1.h"
#include "app_config.h"

#define KEEPALIVE_SEC      20
#define REPORT_PERIOD_MS   30000
#define CMD_TIMEOUT_MS     3000

static MQTTClient g_client;
static unsigned char g_send_buf[1024];
static unsigned char g_read_buf[1024];
static volatile int g_connected = 0;
static char g_topic_telemetry[96];
static char g_topic_status[96];
static char g_topic_cmd[96];
static char g_topic_ack[96];

/* BearPi 官方 wifi_connect.c 提供的连接函数 */
extern int WifiConnect(const char *ssid, const char *psk);

static void BuildTopics(void)
{
    snprintf(g_topic_telemetry, sizeof(g_topic_telemetry), "%s/telemetry", TOPIC_PREFIX);
    snprintf(g_topic_status, sizeof(g_topic_status), "%s/status", TOPIC_PREFIX);
    snprintf(g_topic_cmd, sizeof(g_topic_cmd), "%s/cmd", TOPIC_PREFIX);
    snprintf(g_topic_ack, sizeof(g_topic_ack), "%s/cmd/ack", TOPIC_PREFIX);
}

static int Mqtt_Publish(const char *topic, const char *payload)
{
    MQTTMessage msg = {0};
    msg.qos = 1;
    msg.retained = 0;
    msg.payload = (void *)payload;
    msg.payloadlen = (int)strlen(payload);
    return MQTTPublish(&g_client, topic, &msg);
}

static void Ack_Command(const char *cmd_id, int code)
{
    char payload[160];
    snprintf(payload, sizeof(payload),
             "{\"cmdId\":\"%s\",\"code\":%d,\"msg\":\"%s\"}",
             cmd_id, code, code == 0 ? "ok" : "failed");
    Mqtt_Publish(g_topic_ack, payload);
    printf("[mqtt] ack cmd=%s code=%d\r\n", cmd_id, code);
}

static void On_Command(MessageData *md)
{
    cJSON *root = cJSON_ParseWithLength(md->message->payload, md->message->payloadlen);
    if (root == NULL) {
        return;
    }
    const char *cmd_id = cJSON_GetStringValue(cJSON_GetObjectItem(root, "cmdId"));
    const char *action = cJSON_GetStringValue(cJSON_GetObjectItem(root, "action"));
    int value = (int)cJSON_GetNumberValue(cJSON_GetObjectItem(root, "value"));
    int code = 0;

    if (cmd_id == NULL || action == NULL) {
        cJSON_Delete(root);
        return;
    }
    if (strcmp(action, "fan") == 0 && (value == 0 || value == 1)) {
        E53_IA1_Motor_Status_Set(value ? ON : OFF);
    } else if (strcmp(action, "light") == 0 && (value == 0 || value == 1)) {
        E53_IA1_Light_Status_Set(value ? ON : OFF);
    } else {
        code = 1;   /* 不支持的动作 */
    }
    Ack_Command(cmd_id, code);
    cJSON_Delete(root);
}

static int Mqtt_Connect(void)
{
    Network net;
    NetworkInit(&net);
    if (NetworkConnect(&net, BROKER_HOST, BROKER_PORT) != 0) {
        printf("[mqtt] network connect failed\r\n");
        return -1;
    }
    MQTTClientInit(&g_client, &net, 5000,
                   g_send_buf, sizeof(g_send_buf),
                   g_read_buf, sizeof(g_read_buf));

    MQTTPacket_connectData opt = MQTTPacket_connectData_initializer;
    opt.clientID.cstring = DEVICE_ID;
    opt.username.cstring = DEVICE_ID;
    opt.password.cstring = DEVICE_PASSWORD;
    opt.keepAliveInterval = KEEPALIVE_SEC;
    opt.cleansession = 1;
    opt.willFlag = 1;
    opt.will.topicName.cstring = g_topic_status;
    opt.will.message.cstring = "{\"online\":0}";
    opt.will.qos = 1;
    opt.will.retained = 1;

    if (MQTTConnect(&g_client, &opt) != 0) {
        printf("[mqtt] connect failed\r\n");
        return -1;
    }
    g_connected = 1;
    printf("[mqtt] connected as %s\r\n", DEVICE_ID);

    Mqtt_Publish(g_topic_status, "{\"online\":1}");
    MQTTSubscribe(&g_client, g_topic_cmd, QOS1, On_Command);
    printf("[mqtt] subscribed %s\r\n", g_topic_cmd);
    return 0;
}

static void Report_Telemetry(const E53_IA1_Data_TypeDef *d)
{
    char payload[256];
    snprintf(payload, sizeof(payload),
             "{\"ts\":%ld,\"seq\":%lu,\"devId\":\"%s\","
             "\"temp\":%.1f,\"humi\":%.1f,\"lux\":%.0f,"
             "\"fan\":%d,\"light\":%d}",
             (long)time(NULL), (unsigned long)osKernelGetTickCount(),
             DEVICE_ID, d->Temperature, d->Humidity, d->Lux,
             d->Motor_Status == ON ? 1 : 0,
             d->Light_Status == ON ? 1 : 0);
    if (Mqtt_Publish(g_topic_telemetry, payload) != 0) {
        printf("[mqtt] publish failed\r\n");
    } else {
        printf("[mqtt] tx %s\r\n", payload);
    }
}

static void MqttTask(void *arg)
{
    E53_IA1_Data_TypeDef data = {0};
    (void)arg;

    BuildTopics();
    E53_IA1_Init();
    WifiConnect(WIFI_SSID, WIFI_PASSWORD);

    while (Mqtt_Connect() != 0) {
        sleep(3);
    }

    while (1) {
        if (g_connected == 0) {
            sleep(3);
            Mqtt_Connect();
            continue;
        }
        E53_IA1_Read_Data(&data);
        Report_Telemetry(&data);
        MQTTYield(&g_client, 1000);
        usleep((REPORT_PERIOD_MS - 1000) * 1000);
    }
}

static void MqttEntry(void)
{
    osThreadAttr_t attr = {0};
    attr.name = "MqttTask";
    attr.stack_size = 8192;
    attr.priority = 25;
    if (osThreadNew((osThreadFunc_t)MqttTask, NULL, &attr) == NULL) {
        printf("[mqtt] task create failed\r\n");
    }
}

APP_FEATURE_INIT(MqttEntry);
