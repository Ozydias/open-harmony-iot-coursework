# 第 4 章配套代码与实验环境

本目录配套《OpenHarmony 物联网开发实践》第 4 章“平台层：设备接入与数据流转”，包含 EMQX + MySQL + Webhook 告警服务的完整编排、数据库表结构、规则 SQL 与测试脚本。

## 目录结构

```
ch4_code_package/
├── platform/
│   ├── docker-compose.yml   # EMQX + MySQL + Webhook
│   ├── init.sql             # 遥测、告警、设备表
│   ├── .env.example
│   └── webhook/
│       ├── app.py           # 告警去抖 + 入库
│       ├── requirements.txt
│       └── Dockerfile
├── tools/
│   ├── publish_test.py      # 发 3 条越界消息触发告警
│   └── check_db.py          # 查询最新遥测与告警
└── docs/
    ├── 物模型_v1.0.md
    └── 代码执行说明.md
```

## 快速开始

```bash
cd platform
cp .env.example .env
docker compose up -d --build
docker compose ps
```

EMQX Dashboard：`http://<IP>:18083`；Webhook 健康检查：`http://<IP>:5000/health`。

然后用测试脚本发 3 条高温消息：

```bash
python3 tools/publish_test.py --host 127.0.0.1 --device dev01 --temp 33
```

第 3 条后，Webhook 生成告警并写入 `alarm_event` 表；发一条 27 ℃ 的恢复正常。

## 说明

- Webhook 的“连续 3 次 + 静默 5 分钟”逻辑在服务里实现，便于课堂演示与调试；生产可用 Flink/规则引擎窗口函数。
- 数据库表结构见 `init.sql`，字符集 utf8mb4，时间统一存 UTC。
- 所有服务仅用于教学，请勿暴露到公网。
