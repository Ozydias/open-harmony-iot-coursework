# 元服务基础功能开发（五）实验代码

本项目对应第六课，完成智慧农业温室卡片的：

- Feature Ability 与卡片配置校验；
- 卡片尺寸、刷新周期和能力名称一致性检查；
- 温湿度、光照和设备状态的卡片显示模型；
- 刷新与“查看详情”卡片事件参数；
- 远程数据首次加载、缓存和失败降级；
- 发布前检查清单；
- ArkTS `FormExtensionAbility` 参考入口。

## 运行

```bash
npm install
npm run build
npm start
npm test
```

本项目的远程服务是确定性的模拟服务，便于课堂验证。真实工程中请使用当前
HarmonyOS SDK 的 `FormExtensionAbility`、`formProvider` 和项目模板配置完成卡片更新，
并在目标设备验证卡片首次加载、刷新、点击和异常降级。

## 本次实验扩展

- A：2×2 与 4×2 文本卡片按尺寸显示不同字段。
- B：手动刷新按温室 ID 限频，默认间隔 30 秒，同一温室请求处理中拒绝重复请求。该规则是模拟实现，系统定时刷新另受平台限制。
- C：示例阈值为温度 10–35 ℃、湿度 40–80%，越界时提示查看详情；离线状态保留。阈值仅供实验，不适用于所有作物。
- D：按温室 ID 隔离内存缓存，并检查返回数据的温室 ID。
- E：`test/fixtures/bad-import.ts` 和 `fixed-import.ts` 分别复现并修复 TypeScript 构建路径错误，测试验证失败及修复后的编译结果。

执行 `npm test` 验证基础流程与全部扩展，执行 `node test/config-experiments.cjs` 复现五项错误配置检查。缓存和限频记录仅在进程中有效；真实系统卡片仍需在 DevEco Studio 中集成与设备验证。
