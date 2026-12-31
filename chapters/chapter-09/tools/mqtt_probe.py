#!/usr/bin/env python3
"""第 1 章 MQTT 发布/订阅测试脚本，兼容 paho-mqtt 1.x 与 2.x。

示例：
  python3 mqtt_probe.py sub --host 127.0.0.1 --topic 'agri/farm01/dev01/telemetry'
  python3 mqtt_probe.py pub --host 127.0.0.1 --topic 'agri/farm01/dev01/telemetry' \
      --message '{"ts":1731456000,"seq":1,"devId":"dev01","temp":26.5}'
"""

import argparse
import json
import sys
import time

try:
    import paho.mqtt.client as mqtt
except ImportError:
    sys.stderr.write("缺少 paho-mqtt，请先执行: python3 -m pip install paho-mqtt\n")
    sys.exit(2)


def make_client(client_id: str, username: str, password: str):
    try:
        return mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=client_id)
    except AttributeError:
        return mqtt.Client(client_id=client_id)


def reason_ok(reason) -> bool:
    try:
        return int(reason) == 0
    except (TypeError, ValueError):
        return getattr(reason, "value", 1) == 0


def run_pub(args):
    client = make_client(args.client_id, args.username, args.password)
    if args.username:
        client.username_pw_set(args.username, args.password)
    client.connect(args.host, args.port, keepalive=30)
    client.loop_start()
    time.sleep(0.3)

    payload = args.message
    try:
        json.loads(payload)
    except json.JSONDecodeError:
        pass  # 允许发送非 JSON 文本

    info = client.publish(args.topic, payload, qos=args.qos)
    info.wait_for_publish(timeout=5)
    print(f"[pub] topic={args.topic} qos={args.qos} rc={info.rc} payload={payload}")
    client.loop_stop()
    client.disconnect()


def run_sub(args):
    received = []

    def on_connect(client, userdata, flags, reason, properties=None):
        if reason_ok(reason):
            client.subscribe(args.topic, qos=args.qos)
            print(f"[sub] connected, subscribe {args.topic} qos={args.qos}")
        else:
            print(f"[sub] connect failed: {reason}")

    def on_message(client, userdata, msg):
        text = msg.payload.decode("utf-8", errors="replace")
        received.append(text)
        print(f"[msg] {msg.topic} qos={msg.qos} retain={msg.retain} {text}")

    client = make_client(args.client_id, args.username, args.password)
    client.on_connect = on_connect
    client.on_message = on_message
    if args.username:
        client.username_pw_set(args.username, args.password)
    client.connect(args.host, args.port, keepalive=30)
    client.loop_start()

    deadline = time.time() + args.timeout
    while time.time() < deadline and len(received) < args.count:
        time.sleep(0.2)

    client.loop_stop()
    client.disconnect()
    print(f"[sub] received {len(received)} message(s)")
    if len(received) < args.count:
        sys.exit(1)


def main():
    parser = argparse.ArgumentParser(description="MQTT publish/subscribe probe")
    parser.add_argument("mode", choices=["pub", "sub"])
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=1883)
    parser.add_argument("--topic", required=True)
    parser.add_argument("--message", default='{"hello":"agri"}')
    parser.add_argument("--qos", type=int, default=1, choices=[0, 1, 2])
    parser.add_argument("--count", type=int, default=1)
    parser.add_argument("--timeout", type=float, default=10.0)
    parser.add_argument("--client-id", default="agri-probe")
    parser.add_argument("--username", default="")
    parser.add_argument("--password", default="")
    args = parser.parse_args()

    run_pub(args) if args.mode == "pub" else run_sub(args)


if __name__ == "__main__":
    main()

