from pathlib import Path
from PIL import Image
import re, base64, json
root=Path(__file__).resolve().parents[1]
html=(root/'2601027130-徐文彬-元服务基础功能三实验报告.html').read_text(encoding='utf-8')
images=re.findall(r'src="data:image/png;base64,([^"]+)"',html)
assert len(images)==34
for value in images: base64.b64decode(value,validate=True)
assert (root/'arkts-reference/LocalEquipmentPage.ets').read_bytes()==(root/'harmony-preview-project/entry/src/main/ets/pages/LocalEquipmentPage.ets').read_bytes()
canvas=Image.new('RGB',(612,690),'white')
for i,name in enumerate(['03-validation','E-retry-success']):
    canvas.paste(Image.open(root/'evidence/preview-tasks'/(name+'-页面.png')).resize((306,690)),(i*306,0))
canvas.save(root/'evidence/preview-key-check.png')
path=root/'README.md'
text=path.read_text(encoding='utf-8').replace('报告包含24张图片，新增两张预览器截图。','报告包含34张插图，其中十张为精选预览器操作截图。').replace('ArkTS 服务才使用 HarmonyOS RelationalStore。','普通应用数据库版本提供 HarmonyOS RelationalStore 源码；元服务预览使用内存样例。')
path.write_text(text,encoding='utf-8')
(root/'evidence/report-check.json').write_text(json.dumps({'passed':True,'imageCount':len(images),'scope':'报告内嵌图片及源码同步检查；未重跑程序测试，未操作预览器'},ensure_ascii=False),encoding='utf-8')
print('34 embedded images and matching ArkTS sources checked')

