# ArkTS 迁移及预览说明

已使用 DevEco Studio 26.0.0.821 和 HarmonyOS SDK 26.0.0.105 完成元服务工程编译及 PreviewBuild 编译，页面已在预览器显示，实际截图已附入报告。

- LocalEquipmentPage.ets：@Entry、@Preview 页面及列表组件，当前明确使用内存预览模式。
- EquipmentStore.ets：元服务兼容实现，预览时使用样例内存记录；设备模式提供文件存储与关键词 Preferences，但尚未进行设备验证。
- RelationalEquipmentStore.ets：真实 RelationalStore 的普通应用源码，未完成运行验收；不能直接导入当前元服务。

完整可打开的元服务工程见 ../harmony-preview-project。请将完整工程解压在 F 盘，打开工程根目录，再打开 pages/LocalEquipmentPage.ets 使用预览器。不为 entry/.preview 建立跨盘链接，以免 FakeUIAbility 路径解析失败。

本次未使用模拟器或真机。预览刷新会重置样例，预览截图证明页面显示，不证明设备数据库写入、跨进程持久化或真实事务。
