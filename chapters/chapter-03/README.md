# 元服务基础功能开发（二）实验代码

本项目对应第三课“元服务基础功能开发（二）”的实验部分，围绕智慧农业设备卡片实现：

- 元服务卡片的状态模型；
- `@State` 可映射的 loading/success/error 状态；
- 摘要数据绑定；
- `Column`/`Row` 布局的命令行模型；
- 条件渲染与设备列表；
- “详情/收起”“刷新/重试”等事件的不可变状态更新。

## 运行

```bash
npm install
npm run build
npm start
npm test
```

本次已完成指导书基础任务及全部四项扩展：低电量告警、状态筛选、刷新防重复请求、
失败保留最后成功刷新时间并标记缓存可能过期。原有 6 项测试保留，新增 16 项，共 22 项通过。

原生工程位于 `ArkTS原生工程`，已在本机 DevEco Studio 26.0.0.821 / HarmonyOS 26.0.0
实际完成 `CompileArkTS`、`assembleHap`、`PreviewArkTS` 和 `PreviewBuild`。
`arkts-reference` 保留同一页面及模型的参考副本。
ETS 文件不参加 TypeScript 编译。

## 报告与手动截图

先阅读根目录的 `截图清单.md`。里面逐项列出源码行号、单独演示命令和预期结果。
`2601027130-徐文彬-元服务基础功能二实验报告.md` 沿用实验一的报告结构，
截图位置以“待插入”标注，供实际截图后补入。原始日志保存在 `实验记录`。

可以单独显示一个场景，例如：

```bash
npm run demo -- detail
npm run demo -- filter
npm run demo -- error
npm run demo -- battery
npm run demo -- debounce
npm run demo -- immutable
```

`npm run check:error` 对保存的错误版本做独立类型检查，预期返回 TS2820。
`npm run check:optional` 对可选字段阶段的快照检查，预期成功。
这两个命令都不修改当前最终源代码。

## 打开 ArkTS 页面

DevEco 构建工具不接受中文工程路径。因此已为本次验证准备英文目录：

```text
C:\Users\29199\AppData\Local\Temp\codex-lab3-native-20261006
```

在 DevEco Studio 打开此目录，再打开 `entry/src/main/ets/pages/Index.ets` 的 Previewer。
点击“刷新”显示模拟数据，“详情/收起”切换列表，筛选按钮切换状态。
“下次失败/下次空数据”只设置下一次模拟加载场景，需要再点击“刷新”才执行。
错误后的“重试”恢复正常数据。加载延迟 1.5 秒，按钮暂时禁用，服务层另有保护。

如临时目录已被清理，在项目终端运行 `scripts/prepare-native.ps1` 重新生成。
长期保存可指定自己的英文目录。最终源码在本项目内始终保留。

本次已验证原生编译、预览构建和 Previewer 页面操作，真机未安装。视觉验收记录在
`实验记录/14-Previewer视觉验收.txt`。请将后续 Previewer 截图
标注为预览器结果。构建包是未签名包，不用于直接安装真机。
设备快照时间为固定教学数据；TypeScript 演示中的刷新时间也是固定值，
原生页面则记录点击操作的实际时间。所有数据均为模拟数据。
