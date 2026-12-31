#!/usr/bin/env python3
"""第 6 章并发压测：统计上报成功率、吞吐与 P95。"""

import argparse
import json
import statistics
import threading
import time

import paho.mqtt.client as mqtt


def worker(host, port, device, count, latencies, errors, barrier):
    try:
        client = mqtt.Client(client_id=f"load-{device}-{threading.get_ident()}")
    except AttributeError:
        client = mqtt.Client(client_id=f"load-{device}-{threading.get_ident()}")
    client.connect(host, port, 20)
    client.loop_start()
    barrier.wait()
    for i in range(count):
        payload = {"ts": int(time.time()), "seq": i, "devId": device,
                   "temp": 26.5, "humi": 61.2, "lux": 320, "fan": 0, "light": 1}
        t0 = time.time()
        info = client.publish(f"agri/farm01/{device}/telemetry", json.dumps(payload), qos=1)
        info.wait_for_publish(timeout=5)
        if info.is_published():
            latencies.append((time.time() - t0) * 1000)
        else:
            errors.append(1)
    client.loop_stop()
    client.disconnect()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=1883)
    parser.add_argument("--clients", type=int, default=50)
    parser.add_argument("--messages", type=int, default=10)
    parser.add_argument("--device", default="dev99")
    args = parser.parse_args()

    latencies, errors = [], []
    barrier = threading.Barrier(args.clients)
    threads = [threading.Thread(target=worker,
                                args=(args.host, args.port, args.device, args.messages, latencies, errors, barrier))
               for _ in range(args.clients)]
    t0 = time.time()
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    elapsed = time.time() - t0
    total = args.clients * args.messages
    ok = len(latencies)
    p95 = sorted(latencies)[int(len(latencies) * 0.95) - 1] if latencies else 0
    print(f"clients={args.clients} messages={args.messages} total={total}")
    print(f"success={ok} fail={len(errors)} rate={ok / total * 100:.1f}%")
    print(f"elapsed={elapsed:.2f}s throughput={ok / elapsed:.1f} msg/s")
    print(f"avg={statistics.mean(latencies):.1f}ms p95={p95:.1f}ms" if latencies else "no samples")


if __name__ == "__main__":
    main()

