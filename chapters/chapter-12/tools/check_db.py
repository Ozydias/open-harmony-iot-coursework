#!/usr/bin/env python3
"""查看最新遥测与告警，验证规则是否入库。"""

import argparse

import pymysql


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--user", default="root")
    parser.add_argument("--password", default="CHANGE_ME")
    parser.add_argument("--db", default="agri")
    args = parser.parse_args()

    conn = pymysql.connect(host=args.host, user=args.user,
                           password=args.password, database=args.db,
                           charset="utf8mb4")
    with conn.cursor() as cur:
        cur.execute("SELECT ts, dev_id, temp, humi, lux FROM telemetry ORDER BY id DESC LIMIT 5")
        print("最新遥测：")
        for row in cur.fetchall():
            print(" ", row)
        cur.execute("SELECT ts, dev_id, type, level, value, status FROM alarm_event ORDER BY id DESC LIMIT 5")
        print("最新告警：")
        for row in cur.fetchall():
            print(" ", row)
    conn.close()


if __name__ == "__main__":
    main()

