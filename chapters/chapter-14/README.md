# 第 6 章配套代码与测试工具

本目录配套《OpenHarmony 物联网开发实践》第 6 章“系统联调、测试与验收”，包含端到端测试套件、并发压测脚本、测试用例与交付模板。

## 目录结构

```
ch6_code_package/
├── tools/
│   ├── e2e_test.py       # 功能 + 异常用例，输出 Markdown 报告
│   └── load_test.py      # 并发上报压测，输出 P95
└── docs/
    ├── 测试用例.md
    ├── 交付清单.md
    └── 答辩问题.md
```

## 快速开始

先启动 Broker（可复用第 4 章 `platform/docker-compose.yml`），再执行：

```bash
python3 -m pip install paho-mqtt
python3 tools/e2e_test.py --host 127.0.0.1 --device dev99 --report report.md
python3 tools/load_test.py --host 127.0.0.1 --clients 50 --messages 10
```

`e2e_test.py` 会在本机模拟一台设备（订阅 cmd、回 ack、维护 cmdId 去重），无需开发板即可验证 Broker 链路、QoS、retained、LWT、幂等与错误码。

## 说明

- 测试使用独立设备号（默认 dev99），避免干扰真实设备。
- LWT 用例通过强制关闭 socket 模拟异常断开，部分 Broker 配置下可能需要等待 1.5 倍 KeepAlive。
- 压测默认 50 客户端 × 10 条，可根据机器性能调整。
