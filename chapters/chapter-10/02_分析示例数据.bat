@echo off
chcp 65001 >nul
cd /d %~dp0
python tools\analyze_log.py --input tools\sample_data.csv --plot out.png
if exist out.png start out.png
pause
