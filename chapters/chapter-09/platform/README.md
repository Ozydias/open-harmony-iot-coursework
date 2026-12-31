# EMQX 平台启动说明

## 启动

```bash
cp .env.example .env
# 修改 .env 中的 EMQX_DASHBOARD_PASSWORD
docker compose up -d
docker compose ps
docker compose logs -f emqx
```

看到 `EMQX ... is started` 后，浏览器访问：

```
http://<服务器IP>:18083
```

用户名 `admin`，密码为 `.env` 中设置的值。

## 端口

| 端口 | 用途 | 客户端 |
| --- | --- | --- |
| 1883 | MQTT | 设备端、MQTTX、Python 脚本 |
| 8083 | MQTT over WebSocket | HarmonyOS 应用（后续章节） |
| 18083 | Dashboard | 浏览器 |

## 必做安全设置

1. 首次登录后修改 admin 密码；
2. 确认匿名访问已关闭（`EMQX_ALLOW_ANONYMOUS=false`）；
3. 为每台设备创建独立账号，并在 ACL 中只授权 `agri/<farmId>/<deviceId>/#`；
4. 教学环境使用 1883，生产环境改用 8883 + TLS。

## 常用命令

```bash
docker compose restart emqx      # 重启
docker compose down              # 停止并删除容器（保留 ./data）
docker compose down -v           # 连同数据卷一起删除（谨慎）
docker compose logs -f --tail=100 emqx
```

## 校园网提示

若设备无法连接服务器的 1883 端口，请检查云安全组、机房防火墙与学校出口策略；必要时改用 8083 或由教师统一做反向代理。
