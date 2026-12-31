from pathlib import Path
import zipfile, json
root=Path(__file__).resolve().parents[1]
destination=root.parent/'2601027130-徐文彬-元服务基础功能三-完整提交包-关键预览截图版.zip'
files=sorted(p for p in root.rglob('*') if p.is_file() and not any(part in {'node_modules','.git','__pycache__'} for part in p.relative_to(root).parts))
with zipfile.ZipFile(destination,'w',zipfile.ZIP_DEFLATED) as archive:
    for file in files:archive.write(file,Path(root.name)/file.relative_to(root))
with zipfile.ZipFile(destination) as archive:
    assert archive.testzip() is None
    images=[name for name in archive.namelist() if '/evidence/' in name and name.endswith('.png')]
    assert len(images)==len(list((root/'evidence').rglob('*.png')))
    assert any('preview-tasks/E-retry-success-页面.png' in name for name in images)
    assert any(name.endswith('src/controller.ts') for name in archive.namelist())
    assert any(name.endswith('test/persistence.test.cjs') for name in archive.namelist())
    assert any('/harmony-preview-project/entry/src/main/ets/pages/LocalEquipmentPage.ets' in name for name in archive.namelist())
    assert any('/harmony-rdb-project/AppScope/app.json5' in name for name in archive.namelist())
print(json.dumps({'zip':str(destination),'fileCount':len(files),'screenshots':len(images),'bytes':destination.stat().st_size},ensure_ascii=True))

