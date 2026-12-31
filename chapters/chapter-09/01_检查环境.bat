@echo off
chcp 65001 >nul
cd /d %~dp0
echo ==========================================
echo  第 1 章环境自检
echo ==========================================
python tools\check_env.py
echo.
pause
