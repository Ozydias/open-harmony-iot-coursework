# 元服务基础功能开发（四）实验代码

本项目对应第五课，覆盖智慧农业设备的：

- 列表页与详情页路由；
- 设备 ID 参数校验与带结果返回；
- HTTP 风格的远程响应校验；
- loading/success/error 页面状态；
- 轮询启停判定；
- 实时消息的序列号去重与单台设备更新；
- ArkTS/ArkUI 列表页、详情页与生命周期参考。

## 运行

```bash
npm install
npm run build
npm start
npm test
```

代码不访问真实网络，`MockTransport` 用模拟响应演示安全的数据请求流程。
`arkts-reference/EquipmentListAndDetail.ets` 需在 DevEco Studio 项目中使用，并按当前
HarmonyOS SDK 补充真实的 HTTP、WebSocket 和页面路径配置。

## 本次实验完成内容

新增 `src/controller.ts`，实现 A 有限指数退避、B 缓存优先、C 保守维护与删除、D 乱序消息测试、E 详情刷新。`ListController.show()` 后可调用 `startPolling()`，离开页面调用 `hide()`，销毁调用 `dispose()`。`returned()` 消费详情页结果，仅更新成功时刷新列表。

```powershell
npm install --cache .npm-cache
npm test
npm start
node test/demo-extensions.cjs
```

测试包含原有 7 项和新增 14 项。实际日志位于 `evidence/`。缓存使用可注入接口，默认仅在进程内保存。传输层仍为模拟接口；取消会阻止退避后的请求及迟到响应写入，当前 `RemoteTransport` 不支持中止已经发出的底层 I/O。

ArkTS 迁移参考位于 `arkts-reference/`，不参与 TypeScript 编译。本代码包没有 HarmonyOS 工程、SDK、真实服务器和设备，不能据此声称已完成真机或真实网络验证。真实 HTTP、WebSocket 接入应在课程 SDK 下配置接口、权限、超时和断线后全量同步。
