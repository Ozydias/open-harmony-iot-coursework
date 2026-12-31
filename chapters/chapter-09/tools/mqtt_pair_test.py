#!/usr/bin/env python3
"""一键 MQTT 自测：自己订阅、自己发布，验证 Broker 是否正常。"""

import argparse
import json
import time

import paho.mqtt.client as mqtt


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=1883)
    parser.add_argument("--topic", default="agri/farm01/dev01/telemetry")
    args = parser.parse_args()

    got = []

    try:
        client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id="beginner-test")
    except AttributeError:
        client = mqtt.Client(client_id="beginner-test")

    def on_message(c, u, msg):
        got.append(msg.payload.decode(errors="replace"))

    client.on_message = on_message
    print(f"连接 {args.host}:{args.port} ...")
    client.connect(args.host, args.port, 20)
    client.loop_start()
    client.subscribe(args.topic, qos=1)
    time.sleep(0.8)

    payload = json.dumps({"hello": "agri", "ts": int(time.time())}, ensure_ascii=False)
    client.publish(args.topic, payload, qos=1)
    print("已发送：" + payload)

    for _ in range(20):
        if got:
            break
        time.sleep(0.2)

    client.loop_stop()
    client.disconnect()

    if got:
        print("成功收到：" + got[0])
        print("结论：Broker 正常，主题可用。")
    else:
        print("没有收到消息。请检查：EMQX 是否启动、端口 1883 是否放行、主题是否一致。")
        raise SystemExit(1)


if __name__ == "__main__":
    main()

