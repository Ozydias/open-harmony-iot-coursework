from pathlib import Path

root = Path(__file__).resolve().parents[1]
builder = root / 'tools/build-report.py'
text = builder.read_text(encoding='utf-8')
text = text.replace('ArkTS 页面及真实 ArkData 调用已补充，当前代码包无 DevEco 工程、SDK 与签名，未进行 HarmonyOS 编译和真机验证。报告中的 ArkTS 截图明确标为代码记录，不作为设备运行截图。',
    'ArkTS 页面已接入元服务工程，使用本机 DevEco Studio 26.0.0.821 和 HarmonyOS SDK 26.0.0.105 完成工程编译及 PreviewBuild 编译，页面已在 DevEco 预览器中显示并截图。预览器使用明确标注的内存样例，不访问设备数据库，刷新预览后重置。未进行模拟器或真机运行，未验证设备文件持久化或真实 RelationalStore；普通应用数据库验证工程另附源码。')
text = text.replace('|ArkTS 迁移|arkts-reference 两个 ets 文件|组件及 ArkData 代码记录|',
    '|ArkTS 迁移|harmony-preview-project 与 arkts-reference|预览编译通过日志及实际预览器截图|')
text = text.replace('|HarmonyOS|提供 API 12 及以上 Stage 模型迁移源码，未进行 SDK 运行验证|',
    '|HarmonyOS|SDK 26.0.0.105 元服务工程，PreviewBuild 编译通过并显示页面|\n|DevEco Studio|26.0.0.821，使用预览器，无模拟器或真机验证|')
text = text.replace('### 任务 8 ArkTS 页面迁移与代码记录', '### 任务 8 ArkTS 页面迁移与实际预览')
old = 'EquipmentStore.ets 使用 @kit.ArkData 的 relationalStore 和 preferences，初始化设备表，通过 ValuesBucket 写入、RdbPredicates 定位设备，读取 ResultSet 后在 finally 关闭，偏好写入后 flush。传统事务采用 beginTransaction、commit 和 rollBack。页面采用随包图片，需要将 web/greenhouse.svg 放入目标工程的 media 目录。详细迁移步骤见 arkts-reference/README.md。'
new = '当前元服务 SDK 对 RelationalStore 调用报出 11706010，不支持在该元服务工程直接使用。因此保留元服务类型，将 EquipmentStore.ets 改为兼容实现：预览模式使用内存样例，设备模式提供文件快照与只保存关键词的 Preferences。页面以 new EquipmentStore(true) 明确启用预览模式，不读取设备上下文。设备模式源码尚未进行设备运行验证，不能以预览截图证明文件持久化。真实关系型数据库源码保留在普通应用 harmony-rdb-project 及 RelationalEquipmentStore.ets，未完成该普通应用的编译运行验收。'
text = text.replace(old, new)
text = text.replace('以下是源码代码记录截图。由于缺少目标 SDK 与工程，本报告不声称 ArkTS 已编译或在 HarmonyOS 设备上运行。任务阶段的实际交互运行证据由本地页面和全部扩展截图提供。',
    '已经修正组件 id 属性与 ArkUI 基类方法冲突，修正异常重新抛出的 ArkTS 类型限制，并移除元服务不支持的关系型数据库调用。工程编译和预览专用编译均通过，最后一次 PreviewBuild 日志为 BUILD SUCCESSFUL，20 个任务执行。早期预览缓存跨盘链接导致 FakeUIAbility 模块路径解析失败，已改为完整工程位于 F 盘，实际预览项目路径为 F:/HarmonyLab4Cache/PreviewProject/MyApplication2。提交包附完整工程，复现时建议整体解压到 F 盘，不为 entry/.preview 单独建立跨盘链接。\n\n以下先展示实际 DevEco 预览器截图，随后保留早期迁移代码记录作为实现过程材料。当前截图仅证明 ArkTS 页面已显示；保存、查询、删除、失败重试等详细行为的已有验收结果仍来自 Node.js 本地演示，不将其写成预览器逐项交互测试。')
text = text.replace("code('arkts-reference/EquipmentStore.ets','async open(','private db(')",
    "code('arkts-reference/EquipmentStore.ets','async open(','async query(')\nshot('ArkTS-预览器实际运行-完整窗口','图 10a 实际 DevEco 预览器完整窗口，工程位于 F 盘，页面已经显示')\nshot('ArkTS-预览器实际运行-页面','图 10b 从同一次完整窗口截图裁切的页面，未修改页面内容')")
text = text.replace('图 10 ArkTS 组件代码记录，不是真机运行截图', '图 10 早期 ArkTS 组件代码记录，不是真机运行截图')
text = text.replace('图 11 ArkData 初始化和查询代码记录，待 SDK 编译验证', '图 11 早期 RelationalStore 迁移代码记录，普通应用数据库版本尚未运行验证')
text = text.replace('22 张证据图片', '24 张证据图片')
text = text.replace('ArkTS 迁移代码、三个测试文件、24 张证据图片', 'ArkTS 参考代码、完整元服务预览工程、普通应用数据库源码、三个 Node.js 测试文件、24 张证据图片')
text = text.replace('运行网页用 `./run-lab.ps1 -Task web`；',
    '预览页面时，在 DevEco Studio 打开 harmony-preview-project 的完整工程目录，然后打开 entry/src/main/ets/pages/LocalEquipmentPage.ets 使用预览器。保持完整工程与缓存同在 F 盘。普通应用 harmony-rdb-project 保留真实数据库实现，但未声称其编译或运行已通过。\n\n运行网页用 `./run-lab.ps1 -Task web`；')
text = text.replace("'arkts-reference/EquipmentStore.ets','test/local-management.test.cjs'", "'arkts-reference/EquipmentStore.ets','arkts-reference/RelationalEquipmentStore.ets','test/local-management.test.cjs'")
text = text.replace("assert md.count('![图')==22", "assert md.count('![图')==24")
builder.write_text(text, encoding='utf-8')

packager = root / 'tools/package-submission.py'
text = packager.read_text(encoding='utf-8').replace('完整提交包.zip', '完整提交包-预览更新版.zip').replace('assert len(images)==22', 'assert len(images)==24')
text = text.replace("assert any(name.endswith('test/persistence.test.cjs') for name in archive.namelist())", "assert any(name.endswith('test/persistence.test.cjs') for name in archive.namelist())\n    assert any('/harmony-preview-project/entry/src/main/ets/pages/LocalEquipmentPage.ets' in name for name in archive.namelist())\n    assert any('/harmony-rdb-project/AppScope/app.json5' in name for name in archive.namelist())")
packager.write_text(text, encoding='utf-8')

