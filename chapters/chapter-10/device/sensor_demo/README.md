# 采集与联动工程使用说明

## 1. 依赖

本工程依赖 BearPi 官方 E53_IA1 板级支持包：

- `E53_IA1.c`
- `E53_IA1.h`

它们通常位于：

```
applications/BearPi/BearPi-HM_Nano/sample/E53_IA1/
```

## 2. 放置文件

把本目录的 `sensor_demo.c`、`filter.c`、`filter.h` 复制到上述 `E53_IA1` 目录，与 `E53_IA1.c/h` 同级。

## 3. 修改 BUILD.gn

把该目录的 `BUILD.gn` 改成：

```gn
static_library("E53_IA1") {
  sources = [
    "E53_IA1.c",
    "sensor_demo.c",
    "filter.c",
  ]
  include_dirs = [ "./" ]
}
```

如果原 `BUILD.gn` 的静态库名称不同，保留原名称，只增补 `sources`。

## 4. 编译与烧录

```bash
hb set
hb build -f
```

烧录后打开串口 115200，应看到：

```
[sense] start, period=1000000 us, win=5
[sense] raw=26.5/61.2/320 avg=26.4/61.0/318 fan=0 light=1
```

## 5. 实验操作

- 用手捂住温湿度传感器：湿度上升、温度略升，观察 raw 与 avg 的差异。
- 用手电筒照射 BH1750：lux 上升，超过 150 lx 后补光自动关闭。
- 用吹风机（低温档）加热：温度超过 30 ℃ 后电机启动，低于 28 ℃ 停止。

## 6. 常见问题

| 现象 | 处理 |
| --- | --- |
| 编译找不到 E53_IA1.h | 确认文件与头文件同级，include_dirs 含 `./` |
| 读数为 0 或 65535 | 检查 E53 排线方向、I²C 地址与上拉 |
| 温度偏高 | 远离主控发热区，静置 3 分钟热平衡 |
| 电机不转 | 外接 5 V/2 A 电源，检查使能脚 |
| 补光不灭 | 检查光照是否真的高于 150 lx，或阈值是否被改过 |
