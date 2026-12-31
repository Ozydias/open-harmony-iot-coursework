#!/usr/bin/env python3
"""第 2 章环境自检：脚本、串口、文件是否齐全。"""

import glob
import importlib.util
import os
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
        warn("Python 版本太低", "安装 Python 3.8 或更高")

    print("\n2. 串口")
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
            warn("没有发现 COM 口", "换数据线；装 CH340 驱动；换 USB 口")
    else:
        ports = glob.glob("/dev/ttyUSB*") + glob.glob("/dev/ttyACM*")
        if ports:
            ok("发现串口：" + ", ".join(ports))
        else:
            warn("没有发现串口", "检查 USB 线；虚拟机连接 USB 设备")

    print("\n3. 文件")
    for rel in ["device/sensor_demo/sensor_demo.c",
                "device/sensor_demo/filter.c",
                "tools/analyze_log.py",
                "tools/sample_data.csv"]:
        if os.path.exists(os.path.join(ROOT, rel)):
            ok(rel)
        else:
            warn("缺少 " + rel, "重新解压完整代码包")

    print("\n4. 绘图库")
    if importlib.util.find_spec("matplotlib") is not None:
        ok("matplotlib 已安装，可生成对比图")
    else:
        warn("没有 matplotlib", "python -m pip install matplotlib")

    print("\n5. 试试分析示例数据")
    csv_path = os.path.join(ROOT, "tools", "sample_data.csv")
    if os.path.exists(csv_path):
        ok("示例数据存在，可双击 02_分析示例数据.bat")
    else:
        warn("示例数据缺失", "重新解压代码包")

    print("\n自检结束。带 [注意] 的项按提示处理。\n")


if __name__ == "__main__":
    main()

