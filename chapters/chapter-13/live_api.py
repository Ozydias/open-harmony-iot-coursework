import json
import re
import subprocess


def query(sql):
    return subprocess.check_output(
        ['docker', 'exec', '-i', 'ch12-mysql', 'sh', '-c',
         'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysql -uroot -N -B agri'],
        input=sql.encode(), timeout=3).decode().splitlines()


def handle(h, method, latest):
    path = h.path
    try:
        if method == 'GET':
            if path == '/live/dev01/latest':
                return h._send(latest())
            if path == '/live/dev01/history?hours=24':
                rows = query("""SELECT FLOOR(UNIX_TIMESTAMP(ts)/60)*60, MAX(id),
                    ROUND(AVG(temp),1),ROUND(AVG(humi),1),ROUND(AVG(lux)),MAX(fan),MAX(light)
                    FROM telemetry WHERE dev_id='dev01' AND ts>=NOW()-INTERVAL 24 HOUR
                    GROUP BY 1 ORDER BY 1""")
                keys = ('ts','seq','temp','humi','lux','fan','light')
                return h._send([dict(zip(keys,map(float,row.split())),devId='dev01') for row in rows])
            if path == '/live/alarms?devId=dev01':
                rows = query("""SELECT JSON_OBJECT('id',a.id,'ts',FLOOR(UNIX_TIMESTAMP(a.ts)),
                    'devId',a.dev_id,'type',a.type,'level',a.level,'value',a.value,
                    'threshold',a.threshold,'status',a.status,'read',r.alarm_id IS NOT NULL)
                    FROM alarm_event a LEFT JOIN farm_alarm_read r ON r.alarm_id=a.id
                    WHERE a.dev_id='dev01' AND a.type='highTemp' ORDER BY a.id DESC LIMIT 100""")
                events = [json.loads(row) for row in rows]
                for event in events:
                    event['read'] = bool(event['read'])
                return h._send(events)
            if path == '/live/threshold':
                return h._send(int(query("SELECT high_temp FROM farm_limit WHERE dev_id='dev01'")[0]))
        elif method == 'POST':
            match = re.fullmatch('/live/threshold/([0-9]{2})',path)
            if match and 15 <= int(match[1]) <= 40:
                value = int(match[1])
                query(f"UPDATE farm_limit SET high_temp={value} WHERE dev_id='dev01'")
                return h._send(value)
            match = re.fullmatch('/live/alarms/([0-9]{1,19})/read',path)
            if match:
                key = int(match[1])
                result = query(f"""INSERT IGNORE INTO farm_alarm_read(alarm_id)
                    SELECT id FROM alarm_event WHERE id={key} AND dev_id='dev01' AND type='highTemp';
                    SELECT COUNT(*) FROM farm_alarm_read WHERE alarm_id={key}""")
                return h._send(result == ['1'])
        return h._send(None,400,400)
    except (OSError, subprocess.SubprocessError, RuntimeError, ValueError, IndexError):
        return h._send(None,503,503)

