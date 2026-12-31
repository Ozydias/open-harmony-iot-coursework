$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$reportPath = Join-Path $root '2601027130-徐文彬-元服务基础功能二实验报告.md'
$imageRoot = [IO.Path]::GetFullPath((Join-Path $root '..\实验截图')).Replace('\','/')
$labels = @(
'环境、安装与编译','基础五种状态演示','基础六项测试通过','数据模型与联合类型','状态拼写错误代码','状态拼写错误编译结果','修复状态拼写','修复后编译成功','可选电量字段','可选字段模拟数据','可选字段严格编译成功','摘要统计函数','摘要运行结果','加载与错误渲染代码','加载状态运行结果','错误与缓存运行结果','空数据与详情渲染代码','空数据运行结果','详情列表运行结果','动作联合类型','模式切换与加载保护','加载成功与失败不可变更新','冻结输入与新旧状态验证','收起运行结果','重试进入加载状态','ArkTS设备模型','ArkTS设备子组件','ArkTS页面状态','ArkTS刷新事件与加载保护','摘要与列表构建器及稳定key','页面布局与加载分支','原生条件渲染与筛选','成功时间及刷新操作栏','实验场景控制','预览器初始状态','预览器加载状态','预览器成功摘要','全部详情上部与电量告警','全部详情下部与操作栏','收起后摘要','加载失败与缓存提示','失败保留成功时间与重试入口','重试成功详情','重试成功更新时间','空数据详情模式','空数据摘要模式','电量校验与告警函数','电量边界运行结果','在线筛选与全量摘要','加载期间重复刷新验证','最终22项测试全部通过')
function ImageBlock([int[]]$numbers) {
  ($numbers | ForEach-Object { $n = $_; "图 $n：$($labels[$n-1])。`n`n![图 $n $($labels[$n-1])](<$imageRoot/$n.png>)" }) -join "`n`n"
}
$report = [IO.File]::ReadAllText($reportPath)
$groups = @(@(1,2),@(4,9,10,11),@(12,13,14,15,16,17,18,19),@(20,21,22,23,24,25),@(47,48),@(49),@(50),@(41,42,43,44),@(3,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,45,46,51),@(5,6,7,8))
$matches = [regex]::Matches($report, '(?m)^待插入截图：[^\r\n]*')
if ($matches.Count -ne $groups.Count) { throw '截图占位数量不匹配' }
for ($i=$matches.Count-1; $i -ge 0; $i--) {
  $m = $matches[$i]
  $report = $report.Remove($m.Index,$m.Length).Insert($m.Index,(ImageBlock $groups[$i]))
}
$report = $report.Replace('- [ ] 将手动截取的代码与实际页面截图插入报告对应位置。','- [x] 将手动截取的代码与实际页面截图插入报告对应位置。')
$report = $report.Replace('截图待手动截取后补入，不将编译日志或预览器结果表述为真机界面。','51 张手动截图已插入对应章节，预览器结果标注为 DevEco Previewer，未表述为真机界面。')
$report = $report.Replace('截图由本人手动截取后插入。','截图由本人手动截取，已插入本文。')
$report = $report.Replace('按截图清单手动截取代码和结果，并将图片插入本文对应位置。','51 张手动截图已按实际编号插入本文，覆盖必做任务、四项选做功能和最终测试结果。')
$report = $report.Replace('src/model.ts(35,5): error TS2820:','src/model.ts(38,5): error TS2820:')
[IO.File]::WriteAllText($reportPath,$report,[Text.UTF8Encoding]::new($false))
$index = "# 实验三实际截图清单`n`n51 张截图由本人手动截取，均已插入实验报告。以下使用实际文件编号，替代此前的计划编号。图片保留在项目上一级的实验截图目录，未重命名或改动。`n`n| 编号 | 内容 | 文件 |`n|---|---|---|`n"
for ($n=1; $n -le 51; $n++) {
  if (-not (Test-Path -LiteralPath "$imageRoot/$n.png")) { throw "缺少图片 $n" }
  $index += "| $n | $($labels[$n-1]) | [$n.png](<$imageRoot/$n.png>) |`n"
}
$index += "`n说明：图 40 比图 37 多执行了一次刷新，因此成功时间与调用数发生变化；图 41、42 的失败状态保留图 40 的成功时间；图 43、44 验证重试成功。图 47 同时包含状态筛选函数。图 21、29、33 已包含加载保护代码，图 50 验证真实服务调用次数。图 51 为最终 22 项测试，图 3 为基础阶段六项测试。原生编译和预览构建日志保存在实验记录目录，页面截图来自 DevEco Previewer。`n"
[IO.File]::WriteAllText((Join-Path $root '截图清单.md'),$index,[Text.UTF8Encoding]::new($false))
$embedded = [regex]::Matches($report,'!\[图 (\d+) ')
$unique = @($embedded | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
if ($embedded.Count -ne 51 -or $unique.Count -ne 51 -or $report.Contains('待插入截图')) { throw '报告图片验证失败' }
Write-Output '报告已插入51张图片；文件全部存在；编号无重复；无截图占位。'
