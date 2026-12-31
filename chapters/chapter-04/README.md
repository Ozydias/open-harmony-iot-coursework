# 元服务基础功能开发三实验

学号 2601027130，姓名 徐文彬，班级 计算机技术05班。

完成原实验核心任务及 A 状态筛选、B 删除确认、C 低电量提醒、D 300ms 搜索防抖、E 失败保留旧数据与重试五项扩展。19 项测试通过，evidence 内提供逐任务运行截图及原始验收记录。

## 推荐运行方式

在本目录打开 PowerShell：

```powershell
./run-lab.ps1 -Task build
./run-lab.ps1 -Task start
./run-lab.ps1 -Task test
./run-lab.ps1 -Task web
```

网页地址为 http://127.0.0.1:4173，停止服务可按 Ctrl+C。若脚本执行策略阻止脚本，可仅对本次进程运行 `powershell -ExecutionPolicy Bypass -File ./run-lab.ps1 -Task web`。

推荐脚本将编译器放在 F:/HarmonyLab4Cache/runtime，npm 下载缓存放在 F:/HarmonyLab4Cache/npm，临时文件放在 F:/HarmonyLab4Cache/tmp，截图浏览器缓存放在 F:/HarmonyLab4Cache/browser，不修改系统全局环境。

常规 npm 方式仍可用：npm install、npm run build、npm start、npm test、npm run web。.npmrc 已将 npm 缓存指定到 F 盘；同时保证临时目录位置请优先使用脚本。

## 目录与数据

- src：设备模型、校验、关系型语义仓库、Preferences 模拟、事务、界面控制器及全部扩展。
- server.cjs：本地 HTTP 服务、文件持久化及故障注入。
- web：实际可操作页面，调用编译后的同一套业务逻辑。
- arkts-reference：ArkData API 迁移页面和存储服务，步骤见该目录 README。
- test：原有七项及新增十二项测试。
- evidence：逐任务截图、原始日志、浏览器断言、防抖计时。
- tools：验收截图和报告生成脚本。

默认业务数据位于 F:/HarmonyLab4Cache/data/equipment.json 与 preferences.json，事务临时快照也在 F 盘完成原子重命名。工程内 data 目录保留截图验收的样例快照，便于提交，服务运行不使用该目录。测试临时数据及浏览器数据同样在 F 盘。设备数据使用文件快照模拟关系型存储，不能称为真实 SQLite；普通应用数据库版本提供 HarmonyOS RelationalStore 源码；元服务预览使用内存样例。

重复采集截图前，设置 LAB_DATA_DIR 为 F 盘中新的空测试目录，启动服务后运行 tools/capture.cjs，避免覆盖现有设备记录。截图脚本需要 Playwright 和 Chrome。

运行证据包括 Node.js 与 Chrome 演示，以及实际 DevEco 预览器页面。harmony-preview-project 是完整元服务工程，工程与 PreviewBuild 编译通过，预览使用内存样例；harmony-rdb-project 是普通应用数据库源码，未完成编译运行验收。本次未使用模拟器或真机。报告包含34张插图，其中十张为精选预览器操作截图。




本次提交更新：报告加入十张实际预览器关键操作截图，原始窗口截图随包保留。预览器使用内存样例；删除仅实际验证确认及取消，未确认执行删除。真实关系型数据库工程尚未运行验证。Windows 缓存继续使用 F:/HarmonyLab4Cache。
