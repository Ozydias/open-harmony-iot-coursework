const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const draft={id:'GH-E-01',name:'东区一号大棚',location:'东区 1 号田',imageUri:"$r('app.media.greenhouse')",status:'online',batteryText:'86'};
async function launch(directory) {
  const child=spawn(process.execPath,['server.cjs'],{cwd:root,env:{...process.env,PORT:'0',LAB_DATA_DIR:directory},stdio:['ignore','pipe','pipe']});
  const url=await new Promise((resolve,reject)=>{
    let output=''; const timer=setTimeout(()=>reject(Error('服务器启动超时')),5000);
    child.stdout.on('data',chunk=>{output+=chunk;const match=output.match(/http:\/\/127\.0\.0\.1:\d+/);if(match){clearTimeout(timer);resolve(match[0])}});
    child.on('error',reject); child.on('exit',code=>{clearTimeout(timer);reject(Error('服务器退出 '+code))});
  });
  return {url,stop:()=>new Promise(resolve=>{child.once('exit',resolve);child.kill()})};
}
async function api(server,action,body) {
  const res=await fetch(server.url+'/api/'+action,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  return {status:res.status,data:await res.json()};
}
function directory(){return fs.mkdtempSync(path.join(process.env.TEMP || 'F:/HarmonyLab4Cache/tmp','lab-persistence-'))}
test('文件持久化 跨服务进程重启恢复设备与关键词',async()=>{
  const dir=directory(); let server=await launch(dir);
  try {
    await api(server,'save',draft);await api(server,'search',{keyword:'东区',filter:'all'});
    const before=(await api(server,'state')).data;
    await server.stop();server=await launch(dir);
    const after=(await api(server,'state')).data;
    assert.deepEqual(after.items,before.items);assert.equal(after.keyword,'东区');
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir,'preferences.json'),'utf8')),{last_keyword:'东区'});
  } finally {await server.stop()}
});
test('文件事务 失败后内存与磁盘一致且原时间不变',async()=>{
  const dir=directory(),server=await launch(dir);
  try {
    await api(server,'save',draft);const before=fs.readFileSync(path.join(dir,'equipment.json'),'utf8');
    const rollback=(await api(server,'rollback',{id:draft.id})).data;assert.match(rollback.evidence,/true/);
    assert.equal(fs.readFileSync(path.join(dir,'equipment.json'),'utf8'),before);
    const failed=(await api(server,'failure',{id:draft.id})).data;assert.equal(failed.stale,true);
    assert.equal(fs.readFileSync(path.join(dir,'equipment.json'),'utf8'),before);
    const retried=(await api(server,'retry',{})).data;assert.equal(retried.items[0].status,'offline');
    assert.equal(JSON.parse(fs.readFileSync(path.join(dir,'equipment.json'),'utf8'))[0].status,'offline');
  } finally {await server.stop()}
});
test('HTTP 写入必须 POST 且跨站请求被拒绝',async()=>{
  const server=await launch(directory());
  try {
    const get=await fetch(server.url+'/api/save');assert.equal(get.status,405);
    const cross=await fetch(server.url+'/api/save',{method:'POST',headers:{Origin:'https://untrusted.example','Content-Type':'application/json'},body:JSON.stringify(draft)});
    assert.equal(cross.status,400);assert.equal((await api(server,'state')).data.total,0);
  } finally {await server.stop()}
});
