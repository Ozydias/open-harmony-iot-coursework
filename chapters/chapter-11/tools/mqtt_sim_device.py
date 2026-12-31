#!/usr/bin/env python3
"""第 3 章：PC 模拟设备，联调上行遥测与下行命令回执。

用法：
  python3 mqtt_sim_device.py --host 127.0.0.1 --device dev01 --interval 5
"""

import argparse
import json
import random
import time

import paho.mqtt.client as mqtt


def make_client(client_id):
    try:
        return mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=client_id)
    except AttributeError:
        return mqtt.Client(client_id=client_id)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=1883)
    parser.add_argument("--device", default="dev01")
    parser.add_argument("--farm", default="farm01")
    parser.add_argument("--interval", type=float, default=5.0)
    parser.add_argument("--username", default="")
    parser.add_argument("--password", default="")
    args = parser.parse_args()

    prefix = f"agri/{args.farm}/{args.device}"
    state = {"fan": 0, "light": 0}
    seq = 0

    def on_connect(client, userdata, flags, reason, properties=None):
        client.subscribe(f"{prefix}/cmd", qos=1)
        client.publish(f"{prefix}/status", json.dumps({"online": 1}), qos=1, retain=True)
        print(f"[sim] connected, subscribe {prefix}/cmd")

    def on_message(client, userdata, msg):
        try:
            cmd = json.loads(msg.payload.decode())
        except json.JSONDecodeError:
            return
        cmd_id = cmd.get("cmdId", "")
        action = cmd.get("action")
        value = int(cmd.get("value", 0))
        code = 0
        if action in ("fan", "light") and value in (0, 1):
            state[action] = value
        else:
            code = 1
        ack = {"cmdId": cmd_id, "code": code, "msg": "ok" if code == 0 else "failed"}
        client.publish(f"{prefix}/cmd/ack", json.dumps(ack), qos=1)
        print(f"[sim] ack {ack}")

    client = make_client(args.device)
    if args.username:
        client.username_pw_set(args.username, args.password)
    client.will_set(f"{prefix}/status", json.dumps({"online": 0}), qos=1, retain=True)
    client.on_connect = on_connect
    client.on_message = on_message
    client.connect(args.host, args.port, keepalive=20)
    client.loop_start()
    time.sleep(0.5)

    while True:
        seq += 1
        payload = {
            "ts": int(time.time()),
            "seq": seq,
            "devId": args.device,
            "temp": round(26 + random.uniform(-1.5, 2.5), 1),
            "humi": round(61 + random.uniform(-3, 3), 1),
            "lux": random.randint(80, 600),
            "fan": state["fan"],
            "light": state["light"],
        }
        client.publish(f"{prefix}/telemetry", json.dumps(payload), qos=1)
        print(f"[sim] tx {payload}")
        time.sleep(args.interval)


if __name__ == "__main__":
    main()

