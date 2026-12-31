const test = require('node:test');
const assert = require('node:assert/strict');
const { ListController, DetailController, MemoryCache, retry, RecoverableError } = require('../dist/controller');
const { remotePayload, initialListPageState } = require('../dist/model');
const { MockTransport, parseEquipmentResponse, parseRealtimeMessage } = require('../dist/remote');
const { applyRealtimeMessage, refreshSucceeded, renderListState } = require('../dist/state');
const { AppRouter } = require('../dist/router');
const equipment = remotePayload.data[0];
const deferred = () => { let resolve; const promise = new Promise(r => resolve = r); return { promise, resolve }; };
test('A 可恢复错误最多重试三次，指数间隔正确', async () => {
  let calls = 0; const delays = [];
  await assert.rejects(retry(async () => { calls++; throw new RecoverableError('超时'); }, new AbortController().signal, async ms => { delays.push(ms); }));
  assert.equal(calls, 4); assert.deepEqual(delays, [500, 1000, 2000]);
});
test('A 认证错误不重试，恢复后成功', async () => {
  let calls = 0;
  await assert.rejects(retry(async () => { calls++; throw new Error('401'); }, new AbortController().signal));
  assert.equal(calls, 1);
  assert.equal(await retry(async () => { if (calls++ === 1) throw new RecoverableError(); return 42; }, new AbortController().signal, async () => {}), 42);
});
test('A 页面隐藏取消退避且不再请求', async () => {
  let calls = 0; let entered;
  const ready = new Promise(r => entered = r);
  const c = new ListController({ request: async () => { calls++; throw new RecoverableError(); } }, new MemoryCache(), async (ms, signal) => {
    entered(); await new Promise((resolve, reject) => signal.addEventListener('abort', () => reject(new Error('取消')), {once:true}));
  });
  const pending = c.show(); await ready; c.hide(); await pending;
  assert.equal(calls, 1); assert.equal(c.state.pageVisible, false); assert.notEqual(c.state.loadState, 'loading');
});
test('B 缓存先显示，失败保留数据并标记过期', async () => {
  const cache = new MemoryCache(); cache.write({items: remotePayload.data, at:'2026-10-19T00:00:00Z'});
  const gate = deferred(); const c = new ListController({request: () => gate.promise}, cache);
  const pending = c.show(); assert.equal(c.state.items.length, 2); assert.match(renderListState(c.state), /缓存.*过期/);
  gate.resolve({code:401}); await pending;
  assert.equal(c.state.items.length, 2); assert.match(renderListState(c.state), /加载失败.*缓存/);
});
test('B 成功写缓存，损坏缓存不阻断请求', async () => {
  const cache = new MemoryCache(); cache.write({items:[{}], at:'now'});
  const c = new ListController(new MockTransport(remotePayload), cache); await c.show();
  assert.equal(c.state.loadState, 'success'); assert.equal(cache.read().items.length, 2);
});
test('C 维护等待确认，失败保留原状态，成功返回更新标志', async () => {
  const gate = deferred(); let fail = true;
  const c = new DetailController(equipment.id, {fetch:async()=>equipment, maintain:async()=> { await gate.promise; if(fail) throw new Error('拒绝'); return {...equipment,status:'maintenance'}; }, delete:async()=>{}});
  await c.refresh(); const pending = c.maintain(); assert.equal(c.item.status,'online'); gate.resolve(); await pending;
  assert.equal(c.item.status,'online'); assert.equal(c.result().updated,false); assert.equal(c.errorMessage,'拒绝');
  fail=false; await c.maintain(); assert.equal(c.item.status,'maintenance'); assert.equal(c.result().updated,true);
});
test('C 删除失败保留设备，成功后才标记删除', async () => {
  let fail=true; const c=new DetailController(equipment.id,{fetch:async()=>equipment,maintain:async()=>equipment,delete:async()=>{if(fail)throw new Error('失败');}});
  await c.refresh(); await c.delete(); assert.equal(c.deleted,false); assert.equal(c.item.status,'online');
  assert.equal(c.item.id,equipment.id); fail=false; await c.delete(); assert.equal(c.deleted,true); assert.equal(c.updated,true);
});
test('D 连续消息5、4、6以6为准，未变化设备保持引用', () => {
  let state=refreshSucceeded(initialListPageState,remotePayload.data,'now'); const other=state.items[1];
  for(const [sequence,status] of [[5,'maintenance'],[4,'offline'],[6,'online']]) state=applyRealtimeMessage(state,parseRealtimeMessage({type:'equipmentChanged',sequence,equipment:{...equipment,status}}));
  assert.equal(state.lastSequence,6); assert.equal(state.items[0].status,'online'); assert.equal(state.items[1],other);
});
test('E 详情刷新防重入且失败保留最近成功数据', async () => {
  const gate=deferred(); let calls=0;
  const c=new DetailController(equipment.id,{fetch:async()=>{calls++; if(calls===1)return equipment; await gate.promise; throw new Error('超时');},maintain:async()=>equipment,delete:async()=>{}});
  await c.refresh(); const old=c.item; const pending=c.refresh(); await c.refresh(); assert.equal(calls,2); gate.resolve(); await pending;
  assert.equal(c.item,old); assert.equal(c.errorMessage,'超时'); assert.equal(c.loading,false);
});
test('隐藏后迟到响应不能写状态，销毁后不会请求',async()=>{
  const gate=deferred(); let calls=0; const c=new ListController({request:()=>{calls++;return gate.promise;}});
  const pending=c.show(); c.hide(); gate.resolve(remotePayload); await pending; assert.equal(c.state.items.length,0);
  c.dispose(); await c.show(); await c.refresh(); assert.equal(calls,1);
});
test('真实定时器在隐藏后停止且不重复注册',async()=>{
  let calls=0; const c=new ListController({request:async()=>{calls++;return remotePayload;}});
  c.startPolling(100); c.startPolling(100); await new Promise(r=>setTimeout(r,150)); c.hide(); const before=calls;
  await new Promise(r=>setTimeout(r,150)); assert.equal(calls,before); assert.equal(before,1); c.dispose();
});
test('返回结果决定是否刷新列表',async()=>{
  let calls=0; const c=new ListController({request:async()=>{calls++;return remotePayload;}});
  await c.returned({updated:false}); assert.equal(calls,0);
  await c.returned({updated:true,equipmentId:equipment.id}); assert.equal(calls,1);
});
test('路由防重复压栈且拒绝完整设备参数',()=>{
  const r=new AppRouter(); r.push('EquipmentDetail',{equipmentId:equipment.id}); r.push('EquipmentDetail',{equipmentId:equipment.id}); assert.equal(r.history().length,2);
  assert.throws(()=>r.push('EquipmentDetail',{equipmentId:equipment.id,equipment})); assert.throws(()=>r.push('EquipmentDetail',{equipmentId:'bad'}));
});
test('湿度101、NaN、非法ID日期名称与序列均被拦截',()=>{
  for(const patch of [{humidity:101},{humidity:NaN},{id:'bad'},{name:' '},{updatedAt:'bad'}]) assert.throws(()=>parseEquipmentResponse({code:0,data:[{...equipment,...patch}]}));
  for(const sequence of [-1,1.5,Number.MAX_SAFE_INTEGER+1]) assert.throws(()=>parseRealtimeMessage({type:'equipmentChanged',sequence,equipment}));
  assert.throws(()=>parseEquipmentResponse({code:403,data:[]}));
});

