#!/usr/bin/env bash
# 第 1 章实验：开发机环境自检
# 用法：bash verify_env.sh [broker_host]

set -u

BROKER_HOST="${1:-127.0.0.1}"
PASS=0
FAIL=0

check_cmd() {
  local name="$1"
  if command -v "$name" >/dev/null 2>&1; then
    printf "PASS  %-12s %s\n" "$name" "$(command -v "$name")"
    PASS=$((PASS + 1))
  else
    printf "FAIL  %-12s not found\n" "$name"
    FAIL=$((FAIL + 1))
  fi
}

check_port() {
  local host="$1" port="$2"
  if command -v nc >/dev/null 2>&1 && nc -z -w 2 "$host" "$port" >/dev/null 2>&1; then
    printf "PASS  %-12s %s:%s reachable\n" "port" "$host" "$port"
    PASS=$((PASS + 1))
  else
    printf "WARN  %-12s %s:%s not reachable (or nc missing)\n" "port" "$host" "$port"
  fi
}

echo "== 基础工具 =="
check_cmd python3
check_cmd git
check_cmd docker
check_cmd hb
check_cmd cc

echo
echo "== Docker 服务 =="
if docker info >/dev/null 2>&1; then
  echo "PASS  docker daemon running"
else
  echo "FAIL  docker daemon not running (sudo systemctl start docker)"
fi

echo
echo "== MQTT 端口 =="
check_port "$BROKER_HOST" 1883
check_port "$BROKER_HOST" 18083

echo
echo "== 串口设备 =="
if ls /dev/ttyUSB* /dev/ttyACM* >/dev/null 2>&1; then
  ls -l /dev/ttyUSB* /dev/ttyACM* 2>/dev/null
  PASS=$((PASS + 1))
else
  echo "WARN  未发现 /dev/ttyUSB* 或 /dev/ttyACM*，请检查 USB 线与驱动"
fi

echo
echo "== Python 依赖 =="
python3 - <<'PY'
try:
    import paho.mqtt.client as mqtt
    print("PASS  paho-mqtt", getattr(mqtt, "__version__", "unknown"))
except Exception as exc:
    print("WARN  paho-mqtt not installed:", exc)
PY

echo
echo "PASS=$PASS FAIL=$FAIL"
