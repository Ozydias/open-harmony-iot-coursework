# 实验三智慧农业设备卡片原生工程

在实验二的 Empty Ability 元服务模板上实现了本次设备卡片页面。
页面使用 Column / Row、@State / @Prop、@Builder、if/else 和带稳定 id 的 ForEach。
全部四项扩展均已接入页面：低电量告警、详情状态筛选、加载期间防重复请求、
失败保留最近成功刷新时间并提示缓存可能过期。

本机验证环境为 DevEco Studio 26.0.0.821 / HarmonyOS SDK 26.0.0。
已实际通过 CompileArkTS 和 assembleHap，生成未签名 HAP；
PreviewArkTS / PreviewBuild 也已通过，预览资源已准备好。
原始构建日志在上级目录 `实验记录/08-ArkTS英文路径构建.txt`，
预览构建日志在 `实验记录/13-ArkTS预览构建.txt`。
Previewer 已验证初始、加载、摘要、详情、电量告警、在线筛选、失败缓存、重试和空数据收起。
视觉验收记录在上级目录 `实验记录/14-Previewer视觉验收.txt`；真机未安装。

DevEco 不接受中文工程路径，打开前请将工程复制到英文目录。
本次已准备 `C:\Users\29199\AppData\Local\Temp\codex-lab3-native-20261006`。
也可在上级目录运行 `scripts/prepare-native.ps1` 指定自己的英文保存目录。

打开 `entry/src/main/ets/pages/Index.ets`，显示 Previewer 后按顺序操作：
刷新、详情、在线筛选、全部、下次失败、刷新、重试、下次空数据、刷新。
“下次失败”和“下次空数据”设置的是下一次请求，必须再点刷新。
请求有 1.5 秒延迟以便观察 loading。状态模型位于 `ets/model/Equipment.ets`。

原生模型使用带只读字段的 class，避开 SDK 对部分 TypeScript 写法的限制；
每个动作创建新的 DashboardState，加载成功同时复制设备记录。
页面没有登录调用或设备访问权限，使用固定教学数据。
