#!/usr/bin/env python3
"""连续发送高温/正常遥测，验证告警去抖与恢复。"""

import argparse
import json
import time

import paho.mqtt.client as mqtt


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=1883)
    parser.add_argument("--device", default="dev01")
    parser.add_argument("--temp", type=float, default=33.0)
    parser.add_argument("--count", type=int, default=3)
    parser.add_argument("--interval", type=float, default=1.0)
    args = parser.parse_args()

    topic = f"agri/farm01/{args.device}/telemetry"
    client = mqtt.Client(client_id=f"test-{args.device}")
    client.connect(args.host, args.port, 20)
    client.loop_start()

    for i in range(args.count):
        payload = {
            "ts": int(time.time()),
            "seq": 1000 + i,
            "devId": args.device,
            "temp": args.temp,
            "humi": 60.0,
            "lux": 320,
            "fan": 1 if args.temp > 32 else 0,
            "light": 0,
        }
        client.publish(topic, json.dumps(payload), qos=1)
        print("tx", payload)
        time.sleep(args.interval)

    client.loop_stop()
    client.disconnect()


if __name__ == "__main__":
    main()

