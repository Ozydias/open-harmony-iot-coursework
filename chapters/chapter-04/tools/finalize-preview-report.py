from pathlib import Path
import json, shutil
from PIL import Image

root = Path(__file__).resolve().parents[1]
folder = root / 'evidence/preview-tasks'
manifest = json.loads((folder/'manifest.json').read_text(encoding='utf-8'))
selected = ['03-validation', '04-save-target', '05-keyword-restored', '06-maintenance', '07-rollback', 'B-delete-confirmation', 'C-low-battery4', '08-prop-link', 'E-failure-retained', 'E-retry-success']
for item in manifest['shots']:
    if item['name'] in selected:
        with Image.open(folder/(item['name']+'-完整窗口.png')) as im:
            sx, sy = im.width/item['width'], im.height/item['height']
            im.crop(tuple(round(v*s) for v,s in zip((914,180,1220,870),(sx,sy,sx,sy)))).save(folder/(item['name']+'-页面.png'))
shutil.copy2(root/'arkts-reference/LocalEquipmentPage.ets', root/'harmony-preview-project/entry/src/main/ets/pages/LocalEquipmentPage.ets')
script = root/'tools/build-report.py'
text = script.read_text(encoding='utf-8')
text = text.replace('当前截图仅证明 ArkTS 页面已显示；保存、查询、删除、失败重试等详细行为的已有验收结果仍来自 Node.js 本地演示，不将其写成预览器逐项交互测试。', '已在实际预览器中操作输入校验、保存、关键词恢复、维护、内存回滚、删除确认及取消、组合筛选、低电量、详情选择、防抖和失败重试。下文精选十张关键操作截图；删除确认后的实际删除未在预览器完成，删除完成证据仍来自 Node.js 本地页面。所有预览数据及偏好均为内存模拟，不代表设备持久化或真实数据库验证。')
text = text.replace('24 张证据图片', '已保存的运行证据图片与十张精选预览操作图')
text = text.replace("md = '\\n'.join(parts)", """add('''## 八 关键预览器操作截图

以下均由实际 DevEco 预览器完整窗口截图裁切，原图在 evidence/preview-tasks 中。输入通过页面明确标注的样例按钮填入受控字段，再执行原业务函数；未把未响应的键盘输入写成通过。页面使用可观察设备模型更新卡片，操作按钮直接绑定父组件，避免状态更新后界面保留旧值。

任务对应完整 ArkTS 代码：arkts-reference/LocalEquipmentPage.ets、arkts-reference/EquipmentStore.ets；完整可打开工程见 harmony-preview-project。A 组合筛选和 D 防抖的额外原始截图也随包保留。B 在预览器只验证确认与取消；确认删除后的截图没有补拍。真实数据库工程保留源码，运行验证尚未完成。
''')
preview_manifest = json.loads((ROOT/'evidence/preview-tasks/manifest.json').read_text(encoding='utf-8'))
selected_preview = ['03-validation','04-save-target','05-keyword-restored','06-maintenance','07-rollback','B-delete-confirmation','C-low-battery4','08-prop-link','E-failure-retained','E-retry-success']
for n, name in enumerate(selected_preview, 23):
    item = next(s for s in preview_manifest['shots'] if s['name']==name)
    shot('preview-tasks/'+name+'-页面', '图 '+str(n)+' 实际预览器：'+item['note'])
md = '\\n'.join(parts)""")
text = text.replace("match[2].endswith('实际运行-页面.png')", "match[2].endswith('-页面.png')")
text = text.replace("assert md.count('![图')==24", "assert md.count('![图')==34")
text = text.replace('包含 24 张证据图片', '包含 34 张报告插图，其中十张为精选预览器操作截图')
script.write_text(text, encoding='utf-8')
pack = root/'tools/package-submission.py'
text = pack.read_text(encoding='utf-8').replace('完整提交包-预览更新版.zip','完整提交包-关键预览截图版.zip').replace('assert len(images)==24', "assert len(images)==len(list((root/'evidence').rglob('*.png')))\n    assert any('preview-tasks/E-retry-success-页面.png' in name for name in images)")
pack.write_text(text, encoding='utf-8')
for name in ['README.md','harmony-preview-project/README.md']:
    path=root/name
    with path.open('a', encoding='utf-8') as f:
        f.write('\n\n本次提交更新：报告加入十张实际预览器关键操作截图，原始窗口截图随包保留。预览器使用内存样例；删除仅实际验证确认及取消，未确认执行删除。真实关系型数据库工程尚未运行验证。Windows 缓存继续使用 F:/HarmonyLab4Cache。\n')
print('已同步最新 ArkTS 页面并配置精选截图报告与提交包')

