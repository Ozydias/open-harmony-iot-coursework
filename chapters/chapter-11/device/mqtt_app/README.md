# Wi-Fi + MQTT 工程使用说明

## 1. 依赖组件

本工程需要以下组件已经在产品中启用：

- `wifi_connect.c`：BearPi 官方示例提供的 `WifiConnect(ssid, psk)`
- paho embedded-c：`MQTTClient.h`、`MQTTConnect`、`MQTTPublish`
- cJSON
- E53_IA1 板级支持包

## 2. 放置与配置

1. 把本目录复制到 `applications/BearPi/BearPi-HM_Nano/sample/` 下；
2. 修改 `app_config.h` 中的 SSID、密码、Broker IP、设备号；
3. 修改同级 `BUILD.gn` 的 `features`，加入 `mqtt_app:mqtt_app`；
4. `hb set`、`hb build -f`、烧录。

## 3. 正常日志

```
[mqtt] connected as dev01
[mqtt] subscribed agri/farm01/dev01/cmd
[mqtt] tx {"ts":1731456000,"seq":1024,...}
```

## 4. 验证命令回执

用 MQTTX 向 `agri/farm01/dev01/cmd` 发送：

```json
{"cmdId":"c-001","action":"fan","value":1,"ts":1731456030}
```

串口应打印 `[mqtt] ack cmd=c-001 code=0`，MQTTX 在 `cmd/ack` 收到回执。

## 5. 常见问题

| 现象 | 处理 |
| --- | --- |
| 连不上 Wi-Fi | 确认 2.4 GHz、密码正确、AP 未隔离 |
| MQTT 超时 | telnet Broker 1883，检查安全组 |
| 收不到命令 | 核对主题与订阅是否一致 |
| 频繁掉线 | clientId 是否重复、KeepAlive 是否过短 |
| 遗嘱不触发 | 直接断电测试，检查 willFlag 与 retained |
