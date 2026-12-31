from pathlib import Path
import re, html, json, base64, zipfile

ROOT = Path(__file__).resolve().parents[1]
NAME = '2601027130-徐文彬-元服务基础功能三实验报告'
parts = []
def add(text): parts.append(text.strip() + '\n')
def code(file, start=None, end=None):
    lines = (ROOT / file).read_text(encoding='utf-8-sig').splitlines()
    first = next((i for i,l in enumerate(lines) if start in l), 0) if start else 0
    last = next((i for i in range(first+1,len(lines)) if end in lines[i]),len(lines)) if end else len(lines)
    lang = 'typescript' if file.endswith(('.ts','.ets')) else 'javascript' if file.endswith(('.js','.cjs')) else 'powershell'
    add(f'代码位置：[{file}]({file})，第 {first+1} 至 {last} 行。完整实现见源文件与《任务代码汇编》。\n\n```{lang}\n'+'\n'.join(lines[first:last])+'\n```')
def shot(file, caption): add(f'![{caption}](evidence/{file}.png)\n\n{caption}')

timing = json.loads((ROOT/'evidence/debounce.json').read_text(encoding='utf-8'))
add('''# 元服务基础功能开发三实验报告

学号：2601027130  
姓名：徐文彬  
班级：计算机技术05班  
实验日期：2026年10月12日  
实验名称：智慧农业设备的本地管理 组件交互与数据持久化

## 一 实验目的与完成情况

本实验在配套 TypeScript 项目上完善设备输入校验、保存和查询、关键词偏好、状态更新、事务回滚以及页面交互，并完成 A 至 E 全部五项扩展。严格模式编译通过，原有七项与新增十二项测试共 19 项全部通过。通过实际本地页面操作验证设备写入与界面刷新一致，失败时保留最后成功数据；通过独立服务进程重启验证设备和搜索词恢复。

运行证据来自 Windows 下的 Node.js 服务和 Chrome 本地页面。实验指导书允许在没有 DevEco Studio、模拟器或真机时完成 TypeScript 部分，并在迁移阶段提交扩展实现或代码记录。ArkTS 页面已接入元服务工程，使用本机 DevEco Studio 26.0.0.821 和 HarmonyOS SDK 26.0.0.105 完成工程编译及 PreviewBuild 编译，页面已在 DevEco 预览器中显示并截图。预览器使用明确标注的内存样例，不访问设备数据库，刷新预览后重置。未进行模拟器或真机运行，未验证设备文件持久化或真实 RelationalStore；普通应用数据库验证工程另附源码。

|任务|主要代码|验收证据|
|---|---|---|
|运行基线|run-lab.ps1 与 src/index.ts|实际演示日志及测试日志|
|字段与组件|src/model.ts 与 web/app.js|字段映射及设备卡片截图|
|输入校验|src/interaction.ts|101 电量失败截图及边界测试|
|保存和点击|src/controller.ts 与 server.cjs|保存截图与重复点击测试|
|搜索与偏好|src/interaction.ts 与 server.cjs|查询、空结果、恢复截图及重启测试|
|状态更新|src/controller.ts|维护状态及新更新时间截图|
|事务回滚|src/local-store.ts 与 server.cjs|删除回滚截图、内存与磁盘一致性测试|
|ArkTS 迁移|harmony-preview-project 与 arkts-reference|预览编译通过日志及实际预览器截图|
|扩展 A|EquipmentController.refresh|组合筛选与空结果截图|
|扩展 B|requestDelete 与 confirmDelete|确认、取消、删除完成截图|
|扩展 C|batteryWarning|19% 与 4% 两级提醒截图|
|扩展 D|DebouncedSearch 与 web/app.js|计时记录与查询截图|
|扩展 E|EquipmentController.write 与 retry|失败保留数据与重试截图|
|测试与复盘|test 下三个测试文件|19 项通过日志|

## 二 环境信息与缓存配置

|项目|实际环境|
|---|---|
|操作系统|Windows 与 PowerShell|
|Node.js|v22.19.0|
|npm|10.9.3|
|TypeScript|5.6.3 严格模式|
|本地页面|Chrome，1440 × 1080 截图视口|
|本地服务|http://127.0.0.1:4173，仅绑定本机|
|数据方式|内存关系型语义仓库加 JSON 文件快照，不等同真实 SQLite|
|HarmonyOS|SDK 26.0.0.105 元服务工程，PreviewBuild 编译通过并显示页面|
|DevEco Studio|26.0.0.821，使用预览器，无模拟器或真机验证|

缓存和临时目录统一配置到 F 盘，不修改系统全局环境。编译器依赖位于 `F:/HarmonyLab4Cache/runtime`，npm 下载缓存位于 `F:/HarmonyLab4Cache/npm`，临时文件与测试数据位于 `F:/HarmonyLab4Cache/tmp`，截图浏览器配置和磁盘缓存位于 `F:/HarmonyLab4Cache/browser`。本地服务的设备数据、关键词偏好及事务暂存文件也放在 `F:/HarmonyLab4Cache/data`。工程内 `dist` 属于提交的编译产物，`evidence` 属于报告证据，`data` 保留验收样例快照。

HarmonyOS 设备没有 Windows 的 F 盘；迁移后数据库与偏好使用设备的应用沙箱。此处 F 盘约束适用于 Windows 本地实验环境。

## 三 必做任务实现与运行证据

### 任务 1 建立运行基线

通过统一运行脚本构建、执行演示并测试。脚本明确设置临时目录和下载缓存，调用 F 盘编译器，检测失败退出码。运行演示展示建表语句、保存结果、关键词偏好、维护状态和事务回滚。

```powershell
./run-lab.ps1 -Task build
./run-lab.ps1 -Task start
./run-lab.ps1 -Task test
./run-lab.ps1 -Task web
```
''')
code('run-lab.ps1')
shot('01-baseline','图 1 实际 Node.js 演示日志的浏览器排版截图，原始内容见 evidence/demo.txt')

add('''### 任务 2 设备模型和组件字段映射

设备编号作为主键，相同编号再次保存更新原记录。设备表保存结构化记录，Preferences 只保存轻量关键词。

|字段|类型及约束|含义|
|---|---|---|
|id|TEXT PRIMARY KEY|设备唯一编号，示例 GH-E-01|
|name|TEXT NOT NULL|名称 2 至 30 个字符|
|location|TEXT NOT NULL|安装位置 1 至 60 个字符|
|image_uri|TEXT NOT NULL|本地资源标识或有效 HTTPS 地址|
|status|TEXT NOT NULL|online、offline、maintenance|
|battery|INTEGER NOT NULL|0 至 100 的整数|
|updated_at|TEXT NOT NULL|最后成功写入时间，ISO 8601|

|UI 组件|数据字段|用途|
|---|---|---|
|Image|imageUri|随包大棚示意图或允许的 HTTPS 图片|
|Text 标题|name|设备名称|
|Text 副标题|id 与 location|编号和位置|
|Text 状态|status|显示中文状态|
|Text 电量|battery|电量百分比及低电量提示|
|Text 时间|updatedAt|最后一次成功写入时间|
|TextInput|keyword 与草稿字段|受控搜索和设备录入|
|Button|业务控制器方法|保存、更新、删除确认、回滚和重试|
|ForEach|items 与 item.id|ArkTS 列表渲染及稳定 key|

组件字段映射图：

```text
Equipment                    页面组件
imageUri  -----------------> Image
name      -----------------> Text 标题
location  -----------------> Text 位置
status    -----------------> Text 状态
battery   -----------------> Text 电量与提醒
updatedAt -----------------> Text 最后成功时间
keyword   <----------------> TextInput
草稿输入 -> Button onClick -> 校验 -> 仓库写入 -> 重新查询 -> items -> 列表
```
''')
code('src/model.ts','export const equipmentTableSchema')
shot('02-component-mapping','图 2 设备录入、搜索框、偏好和列表的实际页面')

add('''### 任务 3 TextInput 输入校验

编号先 trim 再匹配两字母、一字母及两位数字，GH-E-1 被拒绝；名称 trim 后限制 2 至 30 字，空白名称被拒绝；位置不得为空且最多 60 字。电量先匹配十进制整数文本，再检查数值范围，避免空串被 Number 转成 0，也拒绝科学计数法、小数和负数。运行时检查状态，防止绕过 TypeScript 类型约束。

图片限制为合法 app.media 本地资源标识或可解析的 HTTPS URL，拒绝 HTTP、畸形 URL、账号密码 URL 和伪资源字符串。HTTPS 只保证协议限制，不能替代业务域名白名单或图片版权审查。页面用 textContent 展示输入，不将用户字符串作为 HTML 或可执行代码。

失败案例：将电量改为 101，点击保存，页面提示“电量必须是 0–100 的整数”，设备表未写入该草稿。修正为 86 后可以保存。
''')
code('src/interaction.ts','export function validateDraft','export function toEquipment')
code('src/interaction.ts','export function isSafeImageUri','export function saveDraft')
shot('03-validation-failure','图 3 电量 101 被拦截，列表仍为空')

add('''### 任务 4 保存设备与点击事件

保存按钮提交表单，经校验后进入控制器写入。loading 在写入前置为 true，写入期间忽略重复操作，finally 对应路径恢复可操作状态。写入成功后重新查询设备列表，页面显示数据库返回的可信数据，而不是直接伪造保存成功。相同编号执行 upsert，未改变其他设备。
''')
code('src/controller.ts','private async write','save(draft:')
code('src/controller.ts','save(draft:','updateStatus(')
shot('04-save','图 4 GH-E-01 保存成功，卡片显示 86% 电量及成功更新时间')

add('''### 任务 5 搜索 Preferences 与列表刷新

设备名称和位置同时参与查询，关键词忽略首尾空白与大小写。查询结果不为空时显示卡片，否则显示“暂无符合条件的设备”。显式提交关键词会更新 last_keyword；不提供关键词时恢复该偏好。按指导书的恢复语义，搜索西区会覆盖之前的东区，因此本次恢复验证先再次保存东区，再重开页面恢复东区。

验证过程：保存东区设备，搜索东区得到 1 条；搜索西区得到 0 条；再次搜索东区，刷新页面后仍恢复东区。独立测试关闭并启动新的服务进程，设备内容及关键词仍一致，说明文件持久化跨进程生效。preferences.json 仅含 last_keyword，没有保存完整设备记录、密码或令牌。
''')
code('src/interaction.ts','export function loadPage','export function setEquipmentStatus')
code('server.cjs','class FilePreferences','const repository =')
shot('05-search','图 5 按东区搜索得到 1 条设备')
shot('05-search-empty','图 6 按西区搜索为空')
shot('05-preferences-restored','图 7 页面重开后恢复东区关键词')

add('''### 任务 6 状态更新与刷新列表

点击“设为维护”，按主键获取设备并写入 maintenance 和新的更新时间。成功后控制器重新查询，卡片显示“维护中”。状态和时间同时持久化，不仅修改界面文本。
''')
code('src/interaction.ts','export function setEquipmentStatus','export function renderEquipmentCard')
shot('06-status-update','图 8 状态更新为维护中，时间同步更新')

add('''### 任务 7 事务回滚

内存仓库在事务开始复制所有记录，异常时恢复快照并继续抛出错误。文件仓库在事务过程中暂缓落盘，事务成功才将完整快照写入 F 盘暂存文件并原子重命名；失败不会提交部分删除或更新。本地演示删除 GH-E-01 后故意抛出第二步失败，事务回滚后仍可查询该设备。

浏览器断言比较回滚前后完整设备数组；新增文件测试进一步比较 equipment.json 原始文本，验证内存和磁盘都没有提交失败事务。该机制是教学模拟，不具备真实关系型数据库的多进程隔离、日志恢复和关联约束能力；迁移源码使用 RelationalStore 的事务接口。
''')
code('src/local-store.ts','runInTransaction(')
code('server.cjs',"case 'rollback':", "case 'failure':")
shot('07-transaction-rollback','图 9 事务失败后回滚，前后数据一致 true，设备仍显示')

add('''### 任务 8 ArkTS 页面迁移与实际预览

迁移页使用 @State 保存关键词、loading、错误、列表、筛选及草稿；列表项用 @Prop 接收设备，@Link selectedId 回写父组件的选中编号；ForEach 使用 item.id 作为 key。页面补齐保存、维护、删除确认、回滚、失败注入与重试。

当前元服务 SDK 对 RelationalStore 调用报出 11706010，不支持在该元服务工程直接使用。因此保留元服务类型，将 EquipmentStore.ets 改为兼容实现：预览模式使用内存样例，设备模式提供文件快照与只保存关键词的 Preferences。页面以 new EquipmentStore(true) 明确启用预览模式，不读取设备上下文。设备模式源码尚未进行设备运行验证，不能以预览截图证明文件持久化。真实关系型数据库源码保留在普通应用 harmony-rdb-project 及 RelationalEquipmentStore.ets，未完成该普通应用的编译运行验收。

已经修正组件 id 属性与 ArkUI 基类方法冲突，修正异常重新抛出的 ArkTS 类型限制，并移除元服务不支持的关系型数据库调用。工程编译和预览专用编译均通过，最后一次 PreviewBuild 日志为 BUILD SUCCESSFUL，20 个任务执行。早期预览缓存跨盘链接导致 FakeUIAbility 模块路径解析失败，已改为完整工程位于 F 盘，实际预览项目路径为 F:/HarmonyLab4Cache/PreviewProject/MyApplication2。提交包附完整工程，复现时建议整体解压到 F 盘，不为 entry/.preview 单独建立跨盘链接。

以下先展示实际 DevEco 预览器截图，随后保留早期迁移代码记录作为实现过程材料。已在实际预览器中操作输入校验、保存、关键词恢复、维护、内存回滚、删除确认及取消、组合筛选、低电量、详情选择、防抖和失败重试。下文精选十张关键操作截图；删除确认后的实际删除未在预览器完成，删除完成证据仍来自 Node.js 本地页面。所有预览数据及偏好均为内存模拟，不代表设备持久化或真实数据库验证。
''')
code('arkts-reference/LocalEquipmentPage.ets','@Component','@Entry')
code('arkts-reference/EquipmentStore.ets','async open(','async query(')
shot('ArkTS-预览器实际运行-完整窗口','图 10a 实际 DevEco 预览器完整窗口，工程位于 F 盘，页面已经显示')
shot('ArkTS-预览器实际运行-页面','图 10b 从同一次完整窗口截图裁切的页面，未修改页面内容')
shot('08-arkts-code-record','图 10 早期 ArkTS 组件代码记录，不是真机运行截图')
shot('08-arkdata-code-record','图 11 早期 RelationalStore 迁移代码记录，普通应用数据库版本尚未运行验证')

add('''## 四 全部选做任务实现与运行证据

### 扩展 A 按状态组合筛选

StatusFilter 为三种设备状态加 all。先按关键词查询，再按状态过滤，两个条件同时生效。东区加维护中命中一条，东区加在线返回空列表并显示统一空结果提示。
''')
code('src/controller.ts','refresh(keyword','private async write')
shot('A-status-filter','图 12 东区和维护中组合筛选命中设备')
shot('A-empty-result','图 13 东区和在线组合筛选为空')

add('''### 扩展 B 两步删除确认

首次删除仅记录 pendingDeleteId 并显示明确的编号，不修改仓库；取消清除确认状态；确认后才执行数据库删除并刷新列表。按钮变红只能提示风险，无法要求用户表达第二次明确意图，因此不能替代确认流程。截图展示首次确认时总数 3、取消仍为 3、确认删除后总数为 2。
''')
code('src/controller.ts','requestDelete(','retry():')
shot('B-delete-confirmation','图 14 首次删除显示确认状态，记录仍存在')
shot('B-delete-cancelled','图 15 取消后设备保留，总数仍为 3')
shot('B-delete-completed','图 16 确认后目标设备删除，总数为 2')

add('''### 扩展 C 低电量提醒

battery 小于 20 显示“低电量提醒”，小于 5 优先显示“需立即处理”。测试覆盖 0、4、5、19、20 五个边界。示例设备电量为人工录入实验数据，页面明确标注“并非实时遥测”，不将模拟数据包装成实时设备测量。
''')
code('src/controller.ts','export function batteryWarning','/** 延迟')
shot('C-low-battery','图 17 19% 显示低电量提醒，4% 显示需立即处理')

add(f'''### 扩展 D 300 ms 搜索防抖

每次输入取消旧计时器，只有最后一次输入停止 300 ms 后执行查询；页面关闭时取消待执行任务。设备状态筛选等显式操作无需等待输入防抖。

实际浏览器验收连续输入“西”“西区”“西区温”，三次输入只发出 {timing['requests']} 次搜索请求，最后输入至请求间隔 {timing['delayMs']} ms，原始计时见 evidence/debounce.json。它减少中间字符导致的无效查询、偏好写盘和页面重绘。防抖不会伪造数据，也不会改变组合筛选逻辑。
''')
code('src/controller.ts','export class DebouncedSearch','/** 所有')
code('web/app.js','function search()')
shot('D-debounced-search','图 18 防抖后的西区温查询结果')
shot('D-debounce-timing','图 19 实际请求计时记录，三次输入只查询一次')

add('''### 扩展 E 失败时保留最后成功数据

模拟本地写入失败后不覆盖 items、设备状态或 updatedAt，显示“保留最后一次成功数据，可能已过期”。操作失败释放 loading 并保存可重试操作；重试成功后再重新查询并清除过期标记。页面中的“模拟更新失败”仅用于实验验证，不代表真实网络离线事件。

截图中南区设备失败时保持在线与原更新时间，重试后才变为离线并更新成功时间。自动测试同时确认仓库记录保持旧时间和失败提示可见。
''')
code('src/controller.ts','private async write','save(draft:')
code('src/controller.ts','retry():')
shot('E-failure-retained','图 20 写入失败，在线状态和最后成功时间仍保留')
shot('E-retry-success','图 21 重试成功后显示离线，更新时间改变')

add('''## 五 自动化测试与最终验收

执行 `./run-lab.ps1 -Task test`，先严格编译，再运行 Node.js 内置测试。结果为 tests 19、pass 19、fail 0、skipped 0。截图展示实际原始日志的浏览器排版；原始文件为 evidence/tests.txt。未将测试日志排版截图称为命令行窗口或真机截图。

|测试组|数量|覆盖内容|
|---|---|---|
|原有基线|7|合法输入、非法输入、图片限制、搜索、偏好、状态更新、事务删除回滚|
|新增扩展与边界|9|空电量和格式、图片畸形、组合筛选、确认删除、低电量边界、防抖取消、失败保留与重试、重复点击、事务多步回滚及对象隔离|
|新增文件与接口|3|跨服务进程重启、文件事务一致性、POST 与跨站写入限制|

浏览器验收另外检查保存数量、空结果、回滚前后数组一致、确认前后设备总数、失败前后设备与时间一致、防抖请求次数及无脚本异常，结果记录在 evidence/browser-verification.json。
''')
code('test/persistence.test.cjs',"test('文件持久化", "test('文件事务")
shot('09-automated-tests','图 22 最终实际测试日志，19 项全部通过')

add('''## 六 工程伦理与实验小结

输入安全方面，使用格式和长度限制，禁止将用户输入执行为代码；页面用安全文本方式展示设备信息。图片使用自行绘制的随包大棚示意图，外部图片限定 HTTPS 并避免带账号密码，实际工程还应增加受信域名和版权审核。

数据一致性方面，坚持成功写入后重新查询，事务失败回滚，写入失败保留最后成功数据及时间并提示可能过期。实验设备状态和电量由人工录入，不能声称实时采集；更新时间表达本地成功写入时间，不代表传感器实时心跳。

最小数据收集方面，Preferences 只保存关键词，设备记录不含个人身份、明文密码或令牌。本地服务只绑定回环地址，写入接口要求 POST 并拒绝不同 Origin，不申请与本实验无关的设备权限。

代码基于课程提供的源项目完善，新增控制器、文件持久化、页面、扩展与测试保留清晰来源和可追溯源码；开发过程中使用 AI 辅助，提交者应理解并能说明每个业务流程，不将辅助生成代码或本地浏览器截图误称为独立完成的真机部署成果。

本实验区分了结构化设备记录与键值偏好，验证了“输入校验—写入—查询—刷新”的完整链路。删除确认要求明确操作意图；防抖减少无效操作；错误保留策略避免失败时丢失可信状态。当前本地快照仓库适合课堂演示，真实多用户、多进程和大规模设备管理需使用数据库事务与更完善的审计、并发及恢复机制。

## 七 提交与复现说明

提交包包括完整 TypeScript 源码、编译产物、网页、ArkTS 参考代码、完整元服务预览工程、普通应用数据库源码、三个 Node.js 测试文件、已保存的运行证据图片与十张精选预览操作图、原始运行记录、报告及逐任务完整代码汇编。依赖和缓存保留在 F 盘，不将 node_modules 打入提交包。默认页面已保留验收后的样例设备，可继续新增设备。

预览页面时，在 DevEco Studio 打开 harmony-preview-project 的完整工程目录，然后打开 entry/src/main/ets/pages/LocalEquipmentPage.ets 使用预览器。保持完整工程与缓存同在 F 盘。普通应用 harmony-rdb-project 保留真实数据库实现，但未声称其编译或运行已通过。

运行网页用 `./run-lab.ps1 -Task web`；运行基线用 `-Task start`；测试用 `-Task test`。截图采集脚本要求独立空测试数据目录，以免误改已有业务数据。报告 HTML 内嵌所有图片，可独立打开阅读；Markdown 与 evidence 目录应一起提交。

接口参考：

- [华为 Preferences 官方文档](https://developer.huawei.com/consumer/cn/doc/harmonyos-references/js-apis-data-preferences)
- [OpenHarmony RdbStore 官方文档](https://github.com/openharmony/docs/blob/master/zh-cn/application-dev/reference/apis-arkdata/arkts-apis-data-relationalStore-RdbStore.md)
''')
add('''## 八 关键预览器操作截图

以下均由实际 DevEco 预览器完整窗口截图裁切，原图在 evidence/preview-tasks 中。输入通过页面明确标注的样例按钮填入受控字段，再执行原业务函数；未把未响应的键盘输入写成通过。页面使用可观察设备模型更新卡片，操作按钮直接绑定父组件，避免状态更新后界面保留旧值。

任务对应完整 ArkTS 代码：arkts-reference/LocalEquipmentPage.ets、arkts-reference/EquipmentStore.ets；完整可打开工程见 harmony-preview-project。A 组合筛选和 D 防抖的额外原始截图也随包保留。B 在预览器只验证确认与取消；确认删除后的截图没有补拍。真实数据库工程保留源码，运行验证尚未完成。
''')
preview_manifest = json.loads((ROOT/'evidence/preview-tasks/manifest.json').read_text(encoding='utf-8'))
selected_preview = ['03-validation','04-save-target','05-keyword-restored','06-maintenance','07-rollback','B-delete-confirmation','C-low-battery4','08-prop-link','E-failure-retained','E-retry-success']
for n, name in enumerate(selected_preview, 23):
    item = next(s for s in preview_manifest['shots'] if s['name']==name)
    shot('preview-tasks/'+name+'-页面', '图 '+str(n)+' 实际预览器：'+item['note'])
md = '\n'.join(parts)
(ROOT / (NAME+'.md')).write_text(md,encoding='utf-8')

# Markdown 的有限、确定性渲染器，仅支持本报告使用的语法。
def inline(s):
    s=html.escape(s)
    s=re.sub(r'`([^`]+)`',r'<code>\1</code>',s)
    s=re.sub(r'\[([^\]]+)\]\(([^)]+)\)',r'<a href="\2">\1</a>',s)
    return s
def render(markdown):
    lines=markdown.splitlines(); out=[]; i=0
    while i<len(lines):
        line=lines[i]
        if line.startswith('```'):
            content=[]; i+=1
            while i<len(lines) and not lines[i].startswith('```'):content.append(lines[i]);i+=1
            out.append('<pre><code>'+html.escape('\n'.join(content))+'</code></pre>')
        elif line.startswith('#'):
            level=len(line)-len(line.lstrip('#'));out.append(f'<h{level}>'+inline(line[level:].strip())+f'</h{level}>')
        elif line.startswith('!['):
            match=re.match(r'!\[([^\]]*)\]\(([^)]+)\)',line)
            if match:
                img=ROOT/match[2];uri='data:image/png;base64,'+base64.b64encode(img.read_bytes()).decode()
                image_style = ' style="width:auto;max-width:100%;max-height:900px;display:block;margin:auto"' if match[2].endswith('-页面.png') else ''
                out.append('<figure><img'+image_style+' alt="'+html.escape(match[1])+'" src="'+uri+'"></figure>')
        elif line.startswith('|'):
            table=[]
            while i<len(lines) and lines[i].startswith('|'):
                cells=lines[i].strip('|').split('|')
                if not all(re.fullmatch(r'\s*[-:]+\s*',c) for c in cells):table.append(cells)
                i+=1
            i-=1;out.append('<table>')
            for n,row in enumerate(table):
                tag='th' if n==0 else 'td';out.append('<tr>'+''.join(f'<{tag}>'+inline(c.strip())+f'</{tag}>' for c in row)+'</tr>')
            out.append('</table>')
        elif line.startswith('- '):out.append('<p class="bullet">• '+inline(line[2:])+'</p>')
        elif line.strip():out.append('<p>'+inline(line)+'</p>')
        i+=1
    return '\n'.join(out)
css='''body{max-width:1050px;margin:35px auto;padding:0 35px;font:16px/1.8 "Microsoft YaHei",sans-serif;color:#222}h1{font-size:30px}h2{font-size:24px;margin-top:45px}h3{font-size:20px;margin-top:35px}h1,h2,h3{color:#000}table{width:100%;border-collapse:collapse;margin:20px 0}td,th{border:1px solid #d9d9d9;padding:10px;text-align:left}th{background:#e9edf0}pre{white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.65 Consolas,"Microsoft YaHei";padding:16px;background:#f4f5f6}code{font-family:Consolas,"Microsoft YaHei"}figure{margin:24px 0}img{width:100%;height:auto;border:1px solid #ddd}a{color:#215483}@media print{body{margin:0;max-width:none;font-size:11pt;padding:0}h2,h3{break-after:avoid}pre,figure,tr{break-inside:avoid}img{max-height:230mm;object-fit:contain}a{color:#000}}'''
(ROOT/(NAME+'.html')).write_text('<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>'+NAME+'</title><style>'+css+'</style><body>'+render(md)+'</body></html>',encoding='utf-8')

sources=['src/model.ts','src/interaction.ts','src/local-store.ts','src/controller.ts','src/index.ts','server.cjs','web/index.html','web/app.js','web/style.css','web/greenhouse.svg','arkts-reference/LocalEquipmentPage.ets','arkts-reference/EquipmentStore.ets','arkts-reference/RelationalEquipmentStore.ets','test/local-management.test.cjs','test/extensions.test.cjs','test/persistence.test.cjs','run-lab.ps1']
companion=['# 2601027130 徐文彬 任务代码汇编\n\n各任务对应文件索引见实验报告。以下为提交时的完整源码，保留可运行工程供复现。\n']
for f in sources:companion.append('## '+f+'\n\n```\n'+(ROOT/f).read_text(encoding='utf-8-sig').rstrip()+'\n```\n')
(ROOT/'2601027130-徐文彬-任务代码汇编.md').write_text('\n'.join(companion),encoding='utf-8')
assert md.count('![图')==34
assert 'pass 19' in (ROOT/'evidence/tests.txt').read_text(encoding='utf-8-sig')
print('已生成报告 Markdown HTML 和完整代码汇编，包含 已保存的运行证据图片与十张精选预览操作图')

