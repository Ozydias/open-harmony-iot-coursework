#!/usr/bin/env python3
"""第 6 章端到端测试：功能、QoS、retained、LWT、幂等、错误码。"""

import argparse
import json
import statistics
import time

import paho.mqtt.client as mqtt


def new_client(client_id):
    try:
        return mqtt.Client(mqtt.CallbackAPIVersion.VERSION2, client_id=client_id)
    except AttributeError:
        return mqtt.Client(client_id=client_id)


class Harness:
    def __init__(self, host, port, device):
        self.host, self.port, self.device = host, port, device
        self.prefix = f"agri/farm01/{device}"
        self.results = []
        self.acks = []
        self.telemetry = []
        self.status = []
        self.retained_seen = []
        self.seen_cmds = set()

    def record(self, name, ok, detail, ms=None):
        self.results.append({"name": name, "ok": ok, "detail": detail, "ms": ms})
        print(("PASS " if ok else "FAIL ") + name + " - " + detail)

    def start_simulator(self):
        c = new_client(f"sim-{self.device}")
        c.will_set(f"{self.prefix}/status", json.dumps({"online": 0}), qos=1, retain=True)

        def on_connect(client, userdata, flags, rc, properties=None):
            client.subscribe(f"{self.prefix}/cmd", qos=1)
            client.publish(f"{self.prefix}/status", json.dumps({"online": 1}), qos=1, retain=True)

        def on_message(client, userdata, msg):
            try:
                cmd = json.loads(msg.payload.decode())
            except json.JSONDecodeError:
                return
            cmd_id = cmd.get("cmdId", "")
            action = cmd.get("action")
            value = int(cmd.get("value", 0))
            if cmd_id in self.seen_cmds:
                return
            self.seen_cmds.add(cmd_id)
            code = 0 if action in ("fan", "light") and value in (0, 1) else 1
            ack = {"cmdId": cmd_id, "code": code, "msg": "ok" if code == 0 else "failed",
                   "recv": time.time()}
            client.publish(f"{self.prefix}/cmd/ack", json.dumps(ack), qos=1)

        c.on_connect = on_connect
        c.on_message = on_message
        c.connect(self.host, self.port, 20)
        c.loop_start()
        self.sim = c
        time.sleep(1)

    def start_tester(self):
        c = new_client(f"test-{self.device}")

        def on_message(client, userdata, msg):
            topic, payload = msg.topic, msg.payload.decode(errors="replace")
            try:
                data = json.loads(payload)
            except json.JSONDecodeError:
                data = {}
            if topic.endswith("/telemetry"):
                self.telemetry.append((time.time(), data))
            elif topic.endswith("/cmd/ack"):
                self.acks.append((time.time(), data))
            elif topic.endswith("/status"):
                self.status.append((time.time(), data))
            if msg.retain:
                self.retained_seen.append((topic, data))

        c.on_message = on_message
        c.connect(self.host, self.port, 20)
        c.loop_start()
        c.subscribe([(f"{self.prefix}/telemetry", 1),
                     (f"{self.prefix}/cmd/ack", 1),
                     (f"{self.prefix}/status", 1)])
        self.tester = c
        time.sleep(1)

    def run(self):
        self.start_simulator()
        self.start_tester()

        # 1 遥测链路
        payload = {"ts": int(time.time()), "seq": 1, "devId": self.device,
                   "temp": 26.5, "humi": 61.2, "lux": 320, "fan": 0, "light": 1}
        t0 = time.time()
        self.sim.publish(f"{self.prefix}/telemetry", json.dumps(payload), qos=1)
        time.sleep(1.5)
        self.record("遥测上报", len(self.telemetry) >= 1,
                    f"收到 {len(self.telemetry)} 条", (time.time() - t0) * 1000)

        # 2 控制与回执时延
        lat = []
        for i in range(3):
            cmd_id = f"c-lat-{i}"
            before = len(self.acks)
            t0 = time.time()
            self.tester.publish(f"{self.prefix}/cmd",
                                json.dumps({"cmdId": cmd_id, "action": "fan", "value": 1, "ts": int(t0)}),
                                qos=1)
            for _ in range(40):
                if len(self.acks) > before:
                    break
                time.sleep(0.05)
            if len(self.acks) > before:
                lat.append((time.time() - t0) * 1000)
        self.record("控制回执", len(lat) == 3,
                    f"3 次回执，平均 {statistics.mean(lat):.0f} ms" if lat else "未收到回执",
                    statistics.mean(lat) if lat else None)

        # 3 幂等
        before = len(self.acks)
        for _ in range(2):
            self.tester.publish(f"{self.prefix}/cmd",
                                json.dumps({"cmdId": "c-dup-1", "action": "light", "value": 1, "ts": int(time.time())}),
                                qos=1)
            time.sleep(0.3)
        time.sleep(1)
        self.record("幂等去重", len(self.acks) - before == 1,
                    f"重复指令产生 {len(self.acks) - before} 条回执")

        # 4 非法动作
        before = len(self.acks)
        self.tester.publish(f"{self.prefix}/cmd",
                            json.dumps({"cmdId": "c-bad-1", "action": "door", "value": 1, "ts": int(time.time())}),
                            qos=1)
        time.sleep(1)
        codes = [a[1].get("code") for a in self.acks[before:]]
        self.record("非法动作", codes and codes[-1] == 1, f"返回 code={codes}")

        # 5 retained 状态
        self.sim.publish(f"{self.prefix}/status", json.dumps({"online": 1}), qos=1, retain=True)
        time.sleep(0.8)
        c2 = new_client(f"new-{self.device}")
        got = []
        c2.on_message = lambda client, userdata, msg: got.append(msg.payload)
        c2.connect(self.host, self.port, 20)
        c2.loop_start()
        c2.subscribe(f"{self.prefix}/status", qos=1)
        time.sleep(1.2)
        c2.loop_stop()
        c2.disconnect()
        self.record("retained 状态", len(got) >= 1, f"新订阅者收到 {len(got)} 条")

        # 6 LWT（强制关闭 socket 模拟异常断开）
        before = len(self.status)
        try:
            self.sim._sock_close()
        except Exception:
            pass
        time.sleep(3)
        offline = [s for s in self.status[before:] if s[1].get("online") == 0]
        self.record("遗嘱消息", len(offline) >= 1,
                    "收到 online=0" if offline else "未收到（检查 Broker 遗嘱配置）")

        self.sim.loop_stop()
        self.tester.loop_stop()

    def report(self, path):
        passed = sum(1 for r in self.results if r["ok"])
        lines = ["# 端到端测试报告", "",
                 f"- 时间：{time.strftime('%Y-%m-%d %H:%M:%S')}",
                 f"- Broker：{self.host}:{self.port}",
                 f"- 设备：{self.device}",
                 f"- 结果：{passed}/{len(self.results)} 通过", "",
                 "| 用例 | 结果 | 说明 | 耗时(ms) |",
                 "| --- | --- | --- | --- |"]
        for r in self.results:
            ms = f"{r['ms']:.0f}" if isinstance(r["ms"], (int, float)) else "-"
            lines.append(f"| {r['name']} | {'PASS' if r['ok'] else 'FAIL'} | {r['detail']} | {ms} |")
        open(path, "w", encoding="utf-8").write("\n".join(lines) + "\n")
        print("报告已写入", path)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=1883)
    parser.add_argument("--device", default="dev99")
    parser.add_argument("--report", default="report.md")
    args = parser.parse_args()
    h = Harness(args.host, args.port, args.device)
    h.run()
    h.report(args.report)


if __name__ == "__main__":
    main()

