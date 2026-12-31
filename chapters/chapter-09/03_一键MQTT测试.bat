@echo off
chcp 65001 >nul
cd /d %~dp0
python tools\mqtt_pair_test.py --host 127.0.0.1 --topic agri/farm01/dev01/telemetry
pause
