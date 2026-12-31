#!/usr/bin/env python3
"""第 5 章 Mock API：零依赖，供 App 联调使用。"""

import argparse
import json
import random
import time
import live_api
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
from pathlib import Path
import os
import sys
import uuid
import logging
from threading import Event

PROJECT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT / "第11章" / ".deps"))
import paho.mqtt.client as mqtt

MQTT_ENV = dict(line.split("=", 1) for line in
                (PROJECT / "第12章" / "lab" / ".env").read_text().splitlines() if "=" in line)
MQTT_HOST = os.getenv("CH12_MQTT_HOST", "127.0.0.1")
MQTT_PORT = int(os.getenv("CH12_MQTT_PORT", "11883"))

STATE = {"fan": 0, "light": 1, "pump": 0, "seq": 0}
ALARMS = [
    {"id": 1, "ts": int(time.time()) - 3600, "devId": "dev01", "type": "highTemp",
     "level": "warning", "value": 33.2, "threshold": 32, "status": "open", "read": False},
    {"id": 2, "ts": int(time.time()) - 7200, "devId": "dev01", "type": "lowLight",
     "level": "info", "value": 80, "threshold": 100, "status": "open", "read": True},
]


import secrets
from threading import RLock
lock=RLock()
token=secrets.token_urlsafe()
file=Path(__file__).with_name('state.json')
threshold=32
if file.exists():
    threshold,ALARMS=json.loads(file.read_text())
def save():
    file.write_text(json.dumps([threshold,ALARMS]))

def latest_board():
    sql = ("SELECT id,UNIX_TIMESTAMP(ts),temp,humi,lux,fan,light FROM telemetry "
           "WHERE dev_id='dev01' AND ts >= '2026-12-14 10:13:26' "
           "ORDER BY id DESC LIMIT 1")
    raw = __import__('subprocess').check_output(
        ['docker', 'exec', '-i', 'ch12-mysql', 'sh', '-c',
         'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -N -B agri'],
        input=sql.encode(), timeout=3)
    if not raw.strip():
        raise RuntimeError('No direct device telemetry is available')
    seq, ts, temp, humi, lux, fan, light = map(float, raw.decode().split())
    return dict(seq=int(seq), ts=int(ts), devId='dev01', temp=temp,
                humi=humi, lux=int(lux), fan=int(fan), light=int(light))

logging.basicConfig(
    filename=str(Path(__file__).with_name('control_trace.log')),
    level=logging.INFO,
    format='%(asctime)s %(levelname)s %(message)s',
)
control_logger = logging.getLogger('farm-control')


def send_device_command(action, value):
    if action not in ('fan', 'light'):
        raise ValueError('Device firmware supports fan and light commands')
    cmd_id = 'c-' + uuid.uuid4().hex[:16]
    ack_topic = 'agri/farm01/dev01/cmd/ack'
    ack = Event()
    suback = Event()
    result = {}

    def on_message(client, userdata, message):
        try:
            payload = json.loads(message.payload.decode('utf-8'))
            if payload.get('cmdId') == cmd_id:
                result.update(payload)
                ack.set()
        except (UnicodeDecodeError, json.JSONDecodeError):
            return

    def on_subscribe(client, userdata, mid, reason_code_list, properties):
        suback.set()

    client = mqtt.Client(mqtt.CallbackAPIVersion.VERSION2,
                         client_id='app-' + uuid.uuid4().hex[:12])
    client.username_pw_set('monitor', MQTT_ENV['MONITOR_PASSWORD'])
    client.on_message = on_message
    client.on_subscribe = on_subscribe
    stage = 'connect'
    started = time.monotonic()
    try:
        client.connect(MQTT_HOST, MQTT_PORT, keepalive=10)
        client.loop_start()
        stage = 'subscribe_ack'
        rc, _ = client.subscribe(ack_topic, qos=1)
        if rc != mqtt.MQTT_ERR_SUCCESS or not suback.wait(3.0):
            raise TimeoutError('Broker ACK subscription timed out')
        stage = 'publish_and_wait_puback'
        info = client.publish('agri/farm01/dev01/cmd',
                              json.dumps({'cmdId': cmd_id, 'action': action, 'value': value}),
                              qos=1, retain=False)
        info.wait_for_publish(timeout=3.0)
        if not info.is_published():
            raise TimeoutError('Broker did not accept the command')
        control_logger.info('cmd=%s stage=puback action=%s value=%s elapsed_ms=%.1f',
                            cmd_id, action, value, (time.monotonic()-started)*1000)
        stage = 'wait_device_ack'
        if not ack.wait(6.0):
            raise TimeoutError('Device ACK timed out')
        if result.get('code') != 0:
            raise RuntimeError(result.get('msg', 'Device rejected the command'))
        control_logger.info('cmd=%s stage=device_ack code=%s elapsed_ms=%.1f',
                            cmd_id, result.get('code'), (time.monotonic()-started)*1000)
        return {'cmdId': cmd_id, 'action': action, 'value': value,
                'code': 0, 'msg': result.get('msg', 'ok')}
    except Exception as exc:
        control_logger.exception('cmd=%s stage=%s elapsed_ms=%.1f error=%s',
                                 cmd_id, stage, (time.monotonic()-started)*1000, exc)
        raise
    finally:
        client.disconnect()
        client.loop_stop()
def latest():
    STATE["seq"] += 1
    return {
        "ts": int(time.time()),
        "seq": STATE["seq"],
        "devId": "dev01",
        "temp": round(26 + random.uniform(-1.5, 2.5), 1),
        "humi": round(61 + random.uniform(-3, 3), 1),
        "lux": random.randint(80, 600),
        "pump": STATE["pump"], "fan": STATE["fan"],
        "light": STATE["light"],
    }


def history(hours):
    now = int(time.time())
    points = max(12, min(288, hours * 12))
    data = []
    for i in range(points):
        data.append({
            "ts": now - (points - i) * 300,
            "seq": i,
            "devId": "dev01",
            "temp": round(25 + 3 * (i % 7) / 7 + random.uniform(-0.4, 0.4), 1),
            "humi": round(60 + random.uniform(-2, 2), 1),
            "lux": random.randint(100, 500),
            "pump": STATE["pump"], "fan": STATE["fan"],
            "light": STATE["light"],
        })
    return data


class Handler(BaseHTTPRequestHandler):
    def _send(self, data, code=0, status=200):
        body = json.dumps({"code": code, "message": "ok", "data": data},
                          ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path=='/session':
            self.send_response(200)
            self.end_headers()
            self.wfile.write(token.encode())
            return
        if self.headers.get('Authorization')!='Bearer '+token:
            return self._send(None,401,401)
        if self.path.startswith('/live/'):
            return live_api.handle(self, 'GET', latest_board)
        if self.path == '/api/v1/board':
            import subprocess
            sql = "SELECT id,UNIX_TIMESTAMP(ts),temp,humi,lux,fan,light FROM telemetry WHERE dev_id='dev01' AND ts >= '2026-12-14 10:13:26' ORDER BY id DESC LIMIT 6"
            try:
                raw = subprocess.check_output(['docker','exec','-i','ch12-mysql','sh','-c',
                    'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -N -B agri'],input=sql.encode(),timeout=3)
                rows=[]
                for row in raw.decode().splitlines():
                    seq,ts,temp,humi,lux,fan,light=map(float,row.split())
                    rows.append(dict(seq=int(seq),ts=int(ts),temp=temp,humi=humi,lux=lux,fan=int(fan),light=int(light),devId='dev01'))
            except (OSError,subprocess.SubprocessError,ValueError):
                return self._send([],503,503)
            return self._send(rows)
        if self.path == '/api/v1/board/latest':
            try:
                return self._send(latest_board())
            except (OSError, RuntimeError, ValueError, __import__('subprocess').SubprocessError):
                return self._send(None, 1, 503)
        if self.path=='/threshold': return self._send(threshold)
        path = urlparse(self.path).path
        if path.endswith("/latest"):
            data=latest()
            with lock:
                if data['temp']>threshold and time.time()-ALARMS[0]['ts']>30:
                    ALARMS.insert(0,dict(id=max(i['id'] for i in ALARMS)+1,ts=int(time.time()),devId='dev01',type='highTemp',level='warning',value=data['temp'],threshold=threshold,status='open',read=False))
                    save()
            self._send(data)
        elif path.endswith("/history"):
            hours = int(parse_qs(urlparse(self.path).query).get("hours", ["24"])[0])
            self._send(history(hours)[11::12])
        elif path == "/api/v1/alarms":
            self._send(ALARMS)
        else:
            self._send(None, 404, 404)

    def do_POST(self):
        global threshold
        if self.headers.get('Authorization')!='Bearer '+token:
            return self._send(None,401,401)
        if self.path.startswith('/live/'):
            return live_api.handle(self, 'POST', latest_board)
        if self.path.startswith('/threshold/'):
            v=self.path.split('/')[-1]
            if not v.isdigit() or not 25<=int(v)<=40: return self._send(None,400,400)
            with lock:
                threshold=int(v)
                save()
            return self._send(threshold)
        length = int(self.headers.get("Content-Length", 0))
        body = json.loads(self.rfile.read(length) or b"{}")
        path = urlparse(self.path).path
        if path.endswith("/control"):
            action = body.get("action")
            value = body.get('value')
            if action not in ('fan', 'light') or type(value) is not int or value not in (0, 1):
                return self._send(None, 400, 400)
            try:
                return self._send(send_device_command(action, value))
            except (OSError, RuntimeError, TimeoutError, ValueError) as exc:
                return self._send({'action': action, 'value': value, 'error': str(exc)}, 1, 503)
        elif "/alarms/" in path and path.endswith("/read"):
            alarm_id = int(path.split("/")[-2])
            for item in ALARMS:
                if item["id"] == alarm_id:
                    item["read"] = True
            with lock: save()
            self._send(True)
        else:
            self._send(None, 404, 404)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8000)
    args = parser.parse_args()
    print(f"Mock API on http://127.0.0.1:{args.port}")
    ThreadingHTTPServer(("127.0.0.1", args.port), Handler).serve_forever()


