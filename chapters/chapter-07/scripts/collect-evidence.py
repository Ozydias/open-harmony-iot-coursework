from pathlib import Path
import subprocess, os, html
root=Path(__file__).resolve().parent.parent; ev=root/'evidence'; env=os.environ.copy(); env['FORCE_COLOR']='0';env['NO_COLOR']='1'
def run(cmd,expected=0):
 p=subprocess.run(cmd,cwd=root,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
 out=p.stdout.decode('utf-8',errors='replace')
 if p.returncode!=expected: raise RuntimeError(out)
 return '$ '+' '.join(cmd)+'\n'+out

def save(name,title,out):
 (ev/(name+'.txt')).write_text(out,encoding='utf-8')
 content='<!doctype html><html lang="zh-CN"><meta charset="utf-8"><style>body{margin:0;padding:24px;background:#fff;color:#17202a;font-family:"Microsoft YaHei",sans-serif}h1{font-size:23px;margin:0 0 10px}p{font-size:15px;margin:0 0 16px;color:#455}pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#18212b;color:#f5f7fa;padding:22px 25px;border-radius:4px;font:17px/1.55 Consolas,"Microsoft YaHei",monospace;margin:0}</style><h1>'+html.escape(title)+'</h1><p>本地实验记录　实际命令输出</p><pre>'+html.escape(out)+'</pre></html>'
 (ev/(name+'.html')).write_text(content,encoding='utf-8')
run(['node','node_modules/typescript/bin/tsc','-p','tsconfig.json'])
save('01-运行与状态','查询与卡片状态',run(['node','dist/index.js']))
save('04-自动化测试','全部自动化测试',run(['node','--test','--test-reporter=spec','test/cloud-edge.test.cjs','test/extensions.test.cjs']))
output=run(['node','scripts/demo-extensions.cjs']); split=output.index('\nD 字段')
save('05-扩展ABC','分页 筛选与缓存',output[:split])
save('05-扩展DE','模型同步与订阅去重',output[split:])
save('06-模型改名编译错误','模型字段改名实验',run(['node','node_modules/typescript/bin/tsc','--noEmit','--strict','--skipLibCheck','test/fixtures/renamed-model.ts'],2))

