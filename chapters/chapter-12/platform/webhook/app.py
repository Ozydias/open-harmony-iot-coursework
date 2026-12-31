"""EMQX 规则动作接收端：遥测入库 + 高温告警去抖。

EMQX 规则把消息 POST 到 /hook/telemetry，body 为规则 SELECT 出来的 JSON。
"""

import json
import os
import time

import pymysql
from flask import Flask, jsonify, request

app = Flask(__name__)

THRESHOLD = float(os.getenv("ALARM_THRESHOLD", "32"))
ALARM_COUNT = int(os.getenv("ALARM_COUNT", "3"))
SILENCE_SECONDS = int(os.getenv("SILENCE_SECONDS", "300"))

_consecutive = {}
_last_alarm = {}


def db():
    return pymysql.connect(
        host=os.getenv("MYSQL_HOST", "mysql"),
        port=int(os.getenv("MYSQL_PORT", "3306")),
        user=os.getenv("MYSQL_USER", "root"),
        password=os.getenv("MYSQL_PASSWORD", "CHANGE_ME"),
        database=os.getenv("MYSQL_DB", "agri"),
        charset="utf8mb4",
        autocommit=True,
    )


@app.get("/health")
def health():
    return jsonify({"ok": True})


@app.post("/hook/telemetry")
def telemetry():
    data = request.get_json(force=True, silent=True) or {}
    dev = str(data.get("dev_id") or data.get("devId") or "unknown")
    temp = float(data.get("temp", 0))
    ts = int(data.get("ts", time.time()))
    humi = float(data.get("humi", 0))
    lux = int(data.get("lux", 0))
    fan = int(data.get("fan", 0))
    light = int(data.get("light", 0))

    with db() as conn:
        with conn.cursor() as cur:
            cur.execute(
                "INSERT INTO telemetry (ts, dev_id, temp, humi, lux, fan, light) "
                "VALUES (FROM_UNIXTIME(%s), %s, %s, %s, %s, %s, %s)",
                (ts, dev, temp, humi, lux, fan, light),
            )

            if temp > THRESHOLD:
                _consecutive[dev] = _consecutive.get(dev, 0) + 1
            else:
                _consecutive[dev] = 0

            alarm = None
            now = time.time()
            if (_consecutive.get(dev, 0) >= ALARM_COUNT
                    and now - _last_alarm.get(dev, 0) > SILENCE_SECONDS):
                alarm = ("highTemp", "warning", temp)
                _last_alarm[dev] = now
                _consecutive[dev] = 0

            if alarm:
                cur.execute(
                    "INSERT INTO alarm_event (ts, dev_id, type, level, value, threshold, status) "
                    "VALUES (FROM_UNIXTIME(%s), %s, %s, %s, %s, %s, 'open')",
                    (ts, dev, alarm[0], alarm[1], alarm[2], THRESHOLD),
                )

    return jsonify({"ok": True, "alarm": bool(alarm)})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)

