# 第 3 章配套代码与实验环境

本目录配套《OpenHarmony 物联网开发实践》第 3 章“网络层：Wi-Fi 接入与 MQTT”，包含设备端联网与上报工程、MQTT 模拟设备脚本、EMQX 平台编排与协议模板。

## 目录结构

```
ch3_code_package/
├── device/mqtt_app/
│   ├── mqtt_app.c        # Wi-Fi + MQTT + 上报 + 命令回执
│   ├── app_config.h      # SSID、Broker、设备号
│   ├── BUILD.gn
│   └── README.md
├── platform/
│   ├── docker-compose.yml
│   └── .env.example
├── tools/
│   └── mqtt_sim_device.py # PC 模拟设备（无板卡也能联调）
└── docs/
    ├── 主题与报文_v1.0.md
    └── 代码执行说明.md
```

## 快速开始

### 1. 启动 Broker

```bash
cd platform
cp .env.example .env
docker compose up -d
```

Dashboard：`http://<服务器IP>:18083`。

### 2. 先用 PC 模拟设备验证链路

```bash
python3 -m pip install paho-mqtt
python3 tools/mqtt_sim_device.py --host 127.0.0.1 --device dev01
```

再用 MQTTX 订阅 `agri/farm01/dev01/telemetry`，向 `agri/farm01/dev01/cmd` 发：

```json
{"cmdId":"c-001","action":"fan","value":1,"ts":1731456030}
```

模拟器会回复 `cmd/ack`。

### 3. 编译设备端

把 `device/mqtt_app/` 复制到 BearPi MQTT 示例目录，按 `README.md` 修改 `BUILD.gn` 与 `app_config.h`，然后 `hb set`、`hb build -f`、烧录。

## 版本说明

- 设备端依赖 BearPi 官方 `wifi_connect.c`（提供 `WifiConnect`）与 paho embedded-c（`MQTTClient.h`）。
- 不同 SDK 版本的 `BUILD.gn` 与头文件路径不同，以实验室统一版本为准。
- 本包未做上板编译验证，第一次授课前请用实验室镜像完整跑一遍。

## 安全提醒

- `.env` 与 `app_config.h` 中的密码只用于教学；
- 实训环境关闭匿名访问，每台设备独立账号；
- 生产环境使用 8883 + TLS，不要长期使用明文 1883。
