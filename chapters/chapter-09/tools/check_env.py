#!/usr/bin/env python3
"""第 1 章环境自检（小白版）：逐项告诉你缺什么、下一步做什么。"""

import glob
import importlib.util
import os
import shutil
import socket
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def ok(msg):
    print("  [OK]   " + msg)


def warn(msg, fix):
    print("  [注意] " + msg)
    print("         下一步：" + fix)


def main():
    print("\n1. Python")
    ver = sys.version_info
    if ver >= (3, 8):
        ok(f"Python {ver.major}.{ver.minor} 可用")
    else:
        warn("Python 版本太低", "安装 Python 3.8 或更高版本")

    print("\n2. Docker")
    if shutil.which("docker"):
        ok("已安装 docker 命令")
        try:
            subprocess.run(["docker", "info"], stdout=subprocess.DEVNULL,
                           stderr=subprocess.DEVNULL, timeout=8, check=True)
            ok("Docker 服务正在运行")
        except Exception:
            warn("Docker 已安装但没有运行", "Windows 打开 Docker Desktop；Linux 执行 sudo systemctl start docker")
    else:
        warn("没有找到 docker", "安装 Docker Desktop（Windows）或 docker.io（Ubuntu）")

    print("\n3. MQTT 依赖")
    if importlib.util.find_spec("paho") is not None:
        ok("paho-mqtt 已安装")
    else:
        warn("缺少 paho-mqtt", "在命令行执行：python -m pip install paho-mqtt")

    print("\n4. 串口")
    ports = []
    if os.name == "nt":
        try:
            from serial.tools import list_ports
            ports = [p.device for p in list_ports.comports()]
        except Exception:
            ports = []
        if ports:
            ok("发现串口：" + ", ".join(ports))
        else:
            warn("没有发现 COM 口", "换一根能传数据的 USB 线；安装 CH340 驱动；换一个 USB 口")
    else:
        ports = glob.glob("/dev/ttyUSB*") + glob.glob("/dev/ttyACM*")
        if ports:
            ok("发现串口：" + ", ".join(ports))
        else:
            warn("没有发现 /dev/ttyUSB*", "检查 USB 线；安装 CH340 驱动；确认虚拟机已连接 USB 设备")

    print("\n5. 编译工具 hb（只在 Ubuntu 里需要）")
    if shutil.which("hb"):
        ok("hb 可用")
    else:
        warn("没有找到 hb", "如果你在 Windows 上，这一步可以跳过；Ubuntu 里需先安装并 source 环境变量")

    print("\n6. 文件是否齐全")
    for rel in ["device/led_blink/led_blink.c", "platform/docker-compose.yml",
                "tools/mqtt_probe.py"]:
        if os.path.exists(os.path.join(ROOT, rel)):
            ok(rel)
        else:
            warn("缺少 " + rel, "重新解压代码包，注意不要只复制部分文件")

    print("\n7. 本机 1883 端口")
    try:
        with socket.create_connection(("127.0.0.1", 1883), timeout=2):
            ok("1883 端口可连接，EMQX 应该已启动")
    except Exception:
        warn("1883 端口连不上", "双击 02_启动EMQX.bat，等 30 秒后再试")

    print("\n自检结束。带 [注意] 的项按提示处理后，再继续下一步。\n")


if __name__ == "__main__":
    main()

