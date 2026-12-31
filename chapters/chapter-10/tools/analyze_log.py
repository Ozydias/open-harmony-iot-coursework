#!/usr/bin/env python3
"""第 2 章实验：串口数据统计与滤波对比。

输入 CSV 需包含表头：ts,temp,humi,lux
输出：原始值与窗口 5 滑动平均的均值、标准差、峰峰值，以及对比图。
"""

import argparse
import csv
import math
import os


def moving_average(values, window=5):
    out = []
    for i in range(len(values)):
        start = max(0, i - window + 1)
        chunk = values[start:i + 1]
        out.append(sum(chunk) / len(chunk))
    return out


def stats(values):
    n = len(values)
    mean = sum(values) / n
    var = sum((v - mean) ** 2 for v in values) / n
    return mean, math.sqrt(var), max(values) - min(values)


def load(path):
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            rows.append({
                "ts": row["ts"],
                "temp": float(row["temp"]),
                "humi": float(row["humi"]),
                "lux": float(row["lux"]),
            })
    if not rows:
        raise SystemExit("CSV 中没有数据")
    return rows


def main():
    parser = argparse.ArgumentParser(description="串口数据分析与滤波对比")
    parser.add_argument("--input", required=True, help="CSV 文件路径")
    parser.add_argument("--window", type=int, default=5)
    parser.add_argument("--plot", default="", help="输出 PNG 路径（可选）")
    args = parser.parse_args()

    rows = load(args.input)
    temps = [r["temp"] for r in rows]
    avg = moving_average(temps, args.window)

    m0, s0, p0 = stats(temps)
    m1, s1, p1 = stats(avg)
    drop = (1 - s1 / s0) * 100 if s0 else 0.0

    print(f"样本数: {len(temps)}  窗口: {args.window}")
    print(f"{'指标':<8}{'原始值':>10}{'滤波值':>10}")
    print(f"{'均值':<8}{m0:>10.2f}{m1:>10.2f}")
    print(f"{'标准差':<8}{s0:>10.3f}{s1:>10.3f}")
    print(f"{'峰峰值':<8}{p0:>10.2f}{p1:>10.2f}")
    print(f"波动下降: {drop:.1f}%  {'达标' if drop >= 30 else '未达标'}")

    if args.plot:
        try:
            import matplotlib
            matplotlib.use("Agg")
            import matplotlib.pyplot as plt
        except ImportError:
            print("未安装 matplotlib，跳过绘图")
            return
        plt.figure(figsize=(8, 3.6), dpi=150)
        x = list(range(1, len(temps) + 1))
        plt.plot(x, temps, marker="o", markersize=3, label="raw", color="#C85A32")
        plt.plot(x, avg, marker="o", markersize=3, label=f"avg({args.window})", color="#0D7A68")
        plt.xlabel("sample")
        plt.ylabel("temperature (C)")
        plt.legend()
        plt.tight_layout()
        plt.savefig(args.plot)
        print("图已保存:", os.path.abspath(args.plot))


if __name__ == "__main__":
    main()

