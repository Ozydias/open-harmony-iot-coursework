@echo off
chcp 65001 >nul
cd /d %~dp0platform
if not exist .env copy .env.example .env >nul
echo 正在启动 EMQX，请保持 Docker Desktop 已运行...
docker compose up -d
echo.
docker compose ps
echo.
echo 浏览器打开 http://127.0.0.1:18083
echo 用户名 admin，密码见 platform\.env
pause
