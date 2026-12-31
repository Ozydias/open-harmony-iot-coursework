# 元服务预览工程

此工程保持 atomicService 类型，使用 DevEco Studio 26.0.0.821 和 HarmonyOS SDK 26.0.0.105。

已完成工程编译、PreviewBuild 编译，并在 DevEco 预览器显示 LocalEquipmentPage。对应截图见提交包 evidence 目录。没有进行模拟器或真机验证。

## 打开方式

1. 将完整工程解压到 F 盘，例如 F:/HarmonyLab4Cache/PreviewProject/MyApplication2。
2. 在 DevEco Studio 使用“打开项目”打开这个工程根目录；不要仅打开某个 ets 文件。
3. 打开 entry/src/main/ets/pages/LocalEquipmentPage.ets，点击预览或预览调试。
4. 预览使用 new EquipmentStore(true)，内存样例在刷新预览后重置，不表示设备数据库持久化。

不要把 entry/.preview 单独链接到另一盘。当前 SDK 对该跨盘链接的 FakeUIAbility 模块识别会失败。完整工程位于 F 盘时，.preview、.hvigor、build 均直接生成在 F 盘。

EquipmentStore.ets 包含设备模式的文件及 Preferences 实现；本次只验证预览模式，设备模式未运行验收。RelationalStore 的普通应用实现另见 harmony-rdb-project，元服务不直接导入它。

依赖目录 oh_modules 和机器生成缓存不随包提交，打开工程后由 DevEco 按 oh-package-lock.json5 同步依赖。构建工具与 SDK 使用本机已安装版本。


本次提交更新：报告加入十张实际预览器关键操作截图，原始窗口截图随包保留。预览器使用内存样例；删除仅实际验证确认及取消，未确认执行删除。真实关系型数据库工程尚未运行验证。Windows 缓存继续使用 F:/HarmonyLab4Cache。
