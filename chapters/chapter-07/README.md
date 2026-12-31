# 端云一体化开发一实验代码

本工程使用本地 Mock Cloud DB 验证设备查询、模型转换、卡片状态和事件更新，不连接真实 AGC。

## 运行

```sh
npm install
npm start
npm test
npm run demo:extensions
```

`npm test` 包含原有 9 项测试及后续回归、扩展测试，共 23 项。

## 全部扩展

- A：`MockCloudDbClient.queryPage` 接收 page、pageSize，可与筛选条件组合，返回 records、total、page、pageSize、totalPages。空集合总页数为 0，超出最后一页返回空列表；每页最多 100 条。
- B：按 greenhouseId、status、updatedFrom 和 updatedTo 组合筛选。时间范围包含两个端点，按实际时间戳降序。
- C：`EquipmentCache` 通过 StringStorage 保存版本化 JSON。`EquipmentController.load` 先发布缓存，再请求数据；失败时保留缓存并提示可能过期。演示脚本把缓存写入 evidence/cache，按大棚隔离。重复加载共用一次请求。
- D：`test/fixtures/renamed-model.ts` 故意将 humidity 改为 moisture，单独编译应出现 TS2741；正常工程编译不包含这个错误样例。`adaptEquipmentRecord` 用版本 2 适配新字段，卡片仍使用 humidity。测试检查预期的编译失败和运行时错误。
- E：控制器重复 watch 时先解除旧订阅；按事件 ID 去重并拒绝时间戳不大于当前记录的事件。忽略其他大棚和非法数据，只在当前大棚追加新设备，最多保留 20 条。dispose 释放监听，忽略未完成请求。

字段变更顺序：确定语义和模型版本 → 修改云端模型与生成的端侧类型 → 添加兼容适配 → 更新校验和测试 → 在测试环境迁移数据并验证查询、排序和显示 → 灰度发布 → 旧客户端退出后删除兼容逻辑。字段语义改变时不能只做名称替换。

## ArkTS 工程

同目录提交包的 harmony-cloud-project 为可编译的完整工程，已使用本机 SDK 构建 HAP 并安装到 HarmonyOS 模拟器验证。arkts-reference 保存同一页面及本地数据适配器。

Hvigor 不支持中文工程路径。构建前将 harmony-cloud-project 复制到英文路径，设置 DEVECO_SDK_HOME、JAVA_HOME 后运行 ohpm install 和 assembleHap，或用 DevEco Studio 打开英文路径工程。

页面使用 @State、@Observed 和 @ObjectLink 更新卡片，ForEach 使用稳定 id，生命周期中订阅与释放监听。按钮可验证更新、空结果、模拟权限错误和重试。A–E 的完整业务实现和自动化测试在 TypeScript 工程中，原生页面验证显示与生命周期绑定。

outputs/entry-default-unsigned.hap 是本机模拟器验证的未签名包，不是发布包。真实 AGC 的项目、认证、Cloud DB 对象类型、规则及索引仍需课程环境配置；当前截图不能证明真实云端已经接通。

## 证据

`evidence` 保存实际命令输出、编译错误、构建日志和模拟器截图。`scripts/demo-extensions.cjs` 复现 A–E；`scripts/collect-evidence.py` 重新收集本地日志。采集脚本的运行环境和截屏库路径可按本机实际位置调整。
