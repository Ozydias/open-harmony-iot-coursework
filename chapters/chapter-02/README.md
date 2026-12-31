# Empty Ability与ArkTS模型迁移

用户创建的MyApplication元服务工程，使用DevEco Studio26.0、HarmonyOS26.0.0。
本实验以Previewer展示默认Hello World，并真实完成PreviewArkTS/PreviewBuild。

使用：在DevEco打开本目录，完成工程依赖同步，打开entry/src/main/ets/pages/Index.ets
查看Previewer。模型位于entry/src/main/ets/model/DeviceSnapshot.ets。

模型保持7个readonly字段，Index导入并构造固定教学实例。模板生命周期中的账号
登录调用已禁用，页面默认Hello World保留。2026-09-13为教学快照时间。

交付含配置、源代码、资源、依赖锁文件；不打包构建缓存、oh_modules或凭据文件。
真实编译成功行摘录及模型输入记录见同一交接包的原生验证日志与证据校验JSON。
