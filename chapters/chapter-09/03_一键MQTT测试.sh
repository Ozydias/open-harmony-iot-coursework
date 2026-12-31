#!/usr/bin/env bash
cd "$(dirname "$0")"
python3 tools/mqtt_pair_test.py --host 127.0.0.1 --topic agri/farm01/dev01/telemetry
