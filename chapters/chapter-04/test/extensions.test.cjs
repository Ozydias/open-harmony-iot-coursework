const test = require('node:test');
const assert = require('node:assert/strict');
const { EquipmentController, DebouncedSearch, batteryWarning } = require('../dist/controller');
const { EquipmentRepository, MemoryPreferences } = require('../dist/local-store');
const { validateDraft, isSafeImageUri } = require('../dist/interaction');
const draft = { id:'GH-E-01', name:'东区一号大棚', location:'东区 1 号田', imageUri:"$r('app.media.greenhouse')", status:'online', batteryText:'86' };
const time = '2026-10-12T08:00:00+08:00';
function make() { return new EquipmentController(new EquipmentRepository(), new MemoryPreferences()); }
test('空电量、科学计数法、小数、非法编号及状态被拒绝', () => {
  for (const batteryText of ['', ' ', '1e2', '2.5', '-1', '101']) assert.ok(validateDraft({...draft,batteryText}).length);
  assert.ok(validateDraft({...draft,id:'GH-E-1'}).length);
  assert.ok(validateDraft({...draft,status:'unknown'}).length);
  assert.deepEqual(validateDraft({...draft,id:' GH-E-01 ',name:' 东区一号大棚 '}),[]);
});
test('图片拒绝伪资源路径、畸形HTTPS及含账号密码的URL', () => {
  for (const uri of ["$r('../secret')", '$r(evil())', 'https://', 'https://user:pass@example.com/x', 'javascript:alert(1)']) assert.equal(isSafeImageUri(uri),false);
});
test('A 关键词与状态筛选同时生效并产生空结果', async () => {
  const c=make(); await c.save(draft,time); await c.save({...draft,id:'GH-E-02',name:'西区设备',location:'西区 1 号田',status:'offline'},time);
  c.refresh('东区','online'); assert.equal(c.state.items.length,1);
  c.refresh('东区','offline'); assert.equal(c.state.items.length,0);
});
test('B 未确认不能删除、取消保留记录、确认删除后刷新', async () => {
  const c=make(); await c.save(draft,time);
  assert.equal(await c.confirmDelete(),false);
  c.requestDelete(draft.id); assert.equal(c.repository.list().length,1);
  c.cancelDelete(); assert.equal(await c.confirmDelete(),false);
  c.requestDelete(draft.id); assert.equal(await c.confirmDelete(),true);
  assert.equal(c.repository.list().length,0); assert.equal(c.state.items.length,0);
});
test('C 低电量提醒覆盖 0、4、5、19、20 边界', () => {
  assert.deepEqual([0,4,5,19,20].map(batteryWarning),['需立即处理','需立即处理','低电量提醒','低电量提醒','']);
});
test('D 300ms 防抖只执行最后一次输入且支持取消', async () => {
  const calls=[]; const d=new DebouncedSearch(k=>calls.push(k));
  d.input('东'); d.input('东区');
  await new Promise(r=>setTimeout(r,150)); assert.equal(calls.length,0);
  await new Promise(r=>setTimeout(r,200)); assert.deepEqual(calls,['东区']);
  d.input('西区'); d.cancel(); await new Promise(r=>setTimeout(r,350)); assert.equal(calls.length,1);
});
test('E 写入失败保留成功状态与时间、重试后刷新', async () => {
  const c=make(); await c.save(draft,time);
  const original=c.repository.upsert.bind(c.repository);
  c.repository.upsert=()=>{throw new Error('模拟写入失败')};
  assert.equal(await c.updateStatus(draft.id,'maintenance','new-time'),false);
  assert.equal(c.state.items[0].status,'online'); assert.equal(c.state.items[0].updatedAt,time);
  assert.equal(c.repository.findById(draft.id).updatedAt,time);
  assert.ok(c.state.errorMessage.includes('可能已过期')); assert.equal(c.stale,true); assert.equal(c.state.loading,false);
  c.repository.upsert=original; assert.equal(await c.retry(),true);
  assert.equal(c.state.items[0].status,'maintenance'); assert.equal(c.stale,false);
});
test('重复点击在写入期间被忽略', async () => {
  const c=make(); const first=c.save(draft,time); assert.equal(c.state.loading,true);
  assert.equal(await c.save({...draft,id:'GH-E-02'},time),false);
  assert.equal(await first,true); assert.equal(c.repository.list().length,1);
});
test('事务多步失败回滚新增与更新并隔离外部对象修改', async () => {
  const c=make(); await c.save(draft,time);
  assert.throws(()=>c.repository.runInTransaction(tx=>{tx.upsert({...tx.findById(draft.id),status:'offline'});tx.upsert({...tx.findById(draft.id),id:'GH-E-02'});throw Error('失败')}));
  assert.equal(c.repository.list().length,1); assert.equal(c.repository.findById(draft.id).status,'online');
  const external=c.repository.findById(draft.id); external.name='changed'; assert.equal(c.repository.findById(draft.id).name,draft.name);
});

