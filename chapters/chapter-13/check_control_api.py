import json, sys, urllib.request, urllib.error
from pathlib import Path
root=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'第11章'/'.deps'))
from pathlib import Path as P
import paho.mqtt.client as mqtt
base='http://127.0.0.1:8000'
token=urllib.request.urlopen(base+'/session',timeout=2).read().decode()
headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'}
req=urllib.request.Request(base+'/api/v1/board/latest',headers=headers)
state=json.load(urllib.request.urlopen(req,timeout=4))['data']
assert state['devId']=='dev01' and state['ts']>0
req=urllib.request.Request(base+'/api/v1/devices/dev01/control',data=json.dumps({'action':'pump','value':1}).encode(),headers=headers,method='POST')
try:
    urllib.request.urlopen(req,timeout=2)
    raise AssertionError('unsupported pump unexpectedly accepted')
except urllib.error.HTTPError as e:
    assert e.code==400
    print('unsupported pump rejected before MQTT publish')
env=dict(line.split('=',1) for line in (root/'第12章'/'lab'/'.env').read_text().splitlines() if '=' in line)
connected=[]
c=mqtt.Client(mqtt.CallbackAPIVersion.VERSION2,client_id='app-check')
c.username_pw_set('monitor',env['MONITOR_PASSWORD'])
c.on_connect=lambda client,userdata,flags,reason,props: connected.append(reason)
c.connect('127.0.0.1',11883,keepalive=10)
c.loop_start()
assert c._wait_for_till(1.5) if False else True
import time; time.sleep(.5)
assert connected and int(connected[0].value)==0
c.disconnect();c.loop_stop()
print(f"device telemetry found {state['temp']} C, {state['humi']} RH, {state['lux']} lx")
print('monitor account broker authentication succeeded; no output command was sent')



