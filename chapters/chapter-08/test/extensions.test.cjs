const test = require('node:test');
const assert = require('node:assert/strict');
const { MockCloudDatabase } = require('../dist/database.js');
const { initialDevice, demoOperator: operator } = require('../dist/model.js');
const { processControlCommand: control, reportSensorData, readDevice, updateDeviceConfiguration: configure,
  confirmDeviceExecution: feedback, simulateAutoStops } = require('../dist/cloud-functions.js');
const { callWithRetry, TransportError } = require('../dist/edge-client.js');
const viewer = { userId: 'viewer-01', role: 'viewer' };
const admin = { userId: 'admin-01', role: 'admin' };
function fixture() {
  let now = Date.parse('2026-11-09T08:00:00+08:00');
  return { db: new MockCloudDatabase(initialDevice, () => now), advance: ms => { now += ms; } };
}
function command(id = 'CMD-EXT-001', name = 'startIrrigation') {
  return { commandId: id, deviceId: initialDevice.deviceId, command: name,
    durationSeconds: 10, requestedAt: '2026-11-09T08:00:00+08:00' };
}
function report(id, state, actualIrrigationOn) { return { commandId: id, state, actualIrrigationOn }; }
async function startExecuting(db, cmd = command()) {
  assert.equal((await control(db, cmd, operator)).code, 0);
  const r = await feedback(db, report(cmd.commandId, 'deviceExecuting', true), cmd.deviceId);
  assert.equal(r.code, 0); return r;
}

test('扩展 A：到期前不停，达到时长自动停止且重复巡检不重复完成', async () => {
  const f = fixture(); await startExecuting(f.db);
  f.advance(9999); assert.equal((await simulateAutoStops(f.db)).length, 0);
  f.advance(1); const completed = await simulateAutoStops(f.db);
  assert.equal(completed.length, 1); assert.equal(completed[0].executionState, 'deviceSucceeded');
  assert.equal(completed[0].device.irrigationOn, false);
  assert.equal(completed[0].device.physicalIrrigationOn, false);
  const version = completed[0].device.version;
  assert.equal((await simulateAutoStops(f.db)).length, 0);
  assert.equal(f.db.getDevice(initialDevice.deviceId).version, version);
});

test('扩展 A：停止指令需设备确认，原启动指令和定时任务随之失效', async () => {
  const f = fixture(); await startExecuting(f.db);
  const stop = command('CMD-EXT-STOP', 'stopIrrigation');
  const accepted = await control(f.db, stop, operator);
  assert.equal(accepted.data.executionState, 'commandAccepted');
  assert.equal(accepted.data.device.irrigationOn, false);
  assert.equal(accepted.data.device.physicalIrrigationOn, true);
  await feedback(f.db, report(stop.commandId, 'deviceExecuting', false), stop.deviceId);
  const done = await feedback(f.db, report(stop.commandId, 'deviceSucceeded', false), stop.deviceId);
  assert.equal(done.data.device.physicalIrrigationOn, false);
  assert.equal((await feedback(f.db, report('CMD-EXT-001', 'deviceExecuting', true), stop.deviceId)).code, 409);
  f.advance(10000); assert.equal((await simulateAutoStops(f.db)).length, 0);
});

test('扩展 A：未提供时长按 60 秒模拟，执行回报前不启动倒计时', async () => {
  const f = fixture(), cmd = command(); delete cmd.durationSeconds;
  await control(f.db, cmd, operator); f.advance(120000);
  assert.equal((await simulateAutoStops(f.db)).length, 0);
  await feedback(f.db, report(cmd.commandId, 'deviceExecuting', true), cmd.deviceId);
  f.advance(59999); assert.equal((await simulateAutoStops(f.db)).length, 0);
  f.advance(1); assert.equal((await simulateAutoStops(f.db)).length, 1);
});

test('扩展 B：未认证拒绝，查看者可读不能启动或停止', async () => {
  const { db } = fixture();
  assert.equal((await readDevice(db, initialDevice.deviceId, viewer)).code, 0);
  assert.equal((await readDevice(db, initialDevice.deviceId)).code, 401);
  assert.equal((await control(db, command())).code, 401);
  assert.equal((await reportSensorData(db, {})).code, 401);
  assert.equal((await reportSensorData(db, {}, viewer)).code, 403);
  for (const name of ['startIrrigation', 'stopIrrigation']) assert.equal((await control(db, command('CMD-VIEWER', name), viewer)).code, 403);
  assert.equal(db.getDevice(initialDevice.deviceId).version, 1);
});

test('扩展 B：只有管理员可改配置，操作员和管理员可控制', async () => {
  const { db } = fixture();
  for (const user of [viewer, operator]) assert.equal((await configure(db, initialDevice.deviceId, 30, user)).code, 403);
  assert.equal((await configure(db, initialDevice.deviceId, 30, admin)).data.irrigationLimitSeconds, 30);
  assert.equal((await configure(db, initialDevice.deviceId, 0, admin)).code, 400);
  assert.equal((await configure(db, 'missing', 30, admin)).code, 404);
  assert.equal((await control(db, { ...command(), durationSeconds: 31 }, operator)).code, 400);
  assert.equal((await control(db, command(), operator)).code, 0);
  assert.equal((await control(db, command('CMD-ADMIN-STOP', 'stopIrrigation'), admin)).code, 0);
});

test('扩展 B：请求体伪造管理员角色不能越过云函数授权', async () => {
  const { db } = fixture();
  assert.equal((await control(db, { ...command(), role: 'admin', userId: 'fake' }, viewer)).code, 403);
  assert.equal((await control(db, command(), { userId: 'bad', role: 'owner' })).code, 401);
});

test('扩展 C：审计包含成功、重复和拒绝，不记录额外令牌和请求头', async () => {
  const { db } = fixture();
  const cmd = { ...command(), accessToken: 'SECRET_TOKEN', headers: { Authorization: 'SECRET_HEADER' } };
  await control(db, cmd, operator); await control(db, cmd, operator);
  await control(db, command('CMD-VIEWER'), viewer);
  const logs = db.getAudits();
  assert.deepEqual(logs.map(l => l.result), ['accepted', 'replayed', '403']);
  for (const l of logs) {
    assert.deepEqual(Object.keys(l).sort(), ['command','commandId','deviceId','reason','result','time','userId'].sort());
    assert.ok(Number.isFinite(Date.parse(l.time)));
  }
  assert.ok(logs[2].reason); assert.equal(logs[0].userId, operator.userId);
  assert.doesNotMatch(JSON.stringify(logs), /SECRET/);
  assert.doesNotMatch(JSON.stringify(db.getJobs()), /SECRET/);
  logs[0].result = 'tampered'; assert.equal(db.getAudits()[0].result, 'accepted');
});

test('扩展 C：非法、离线、缺失设备及配置变更均有审计', async () => {
  const { db } = fixture();
  await control(db, { ...command(), durationSeconds: 0 }, operator);
  await control(db, { ...command(), deviceId: 'missing' }, operator);
  db.updateDevice({ ...initialDevice, status: 'offline' }); await control(db, command(), operator);
  await configure(db, initialDevice.deviceId, 20, admin);
  assert.deepEqual(db.getAudits().map(a => a.result), ['400', '404', '409', '0']);
  assert.equal(db.getAudits()[3].command, 'updateConfiguration');
});

test('扩展 E：可恢复错误按 100、200 毫秒退避后成功', async () => {
  const delays = []; let calls = 0;
  const r = await callWithRetry(async () => {
    if (++calls < 3) throw new TransportError(calls === 1 ? 'TIMEOUT' : 'NETWORK', 'temporary');
    return { code: 0, message: 'ok' };
  }, { sleep: async ms => { delays.push(ms); } });
  assert.equal(r.code, 0); assert.equal(calls, 3); assert.deepEqual(delays, [100,200]);
});

test('扩展 E：达到重试上限后抛错，不无限重试', async () => {
  let calls = 0; const delays = [];
  await assert.rejects(callWithRetry(async () => { calls++; throw new TransportError('TIMEOUT', 'timeout'); },
    { sleep: async ms => { delays.push(ms); } }), /timeout/);
  assert.equal(calls, 3); assert.deepEqual(delays, [100,200]);
});

test('扩展 E：认证、权限、参数及离线业务错误均不重试', async () => {
  for (const code of [401,403,400,409]) {
    let calls = 0;
    const r = await callWithRetry(async () => { calls++; return { code, message: 'reject' }; }, { sleep: async () => assert.fail('不应退避') });
    assert.equal(r.code, code); assert.equal(calls, 1);
  }
  let calls = 0;
  await assert.rejects(callWithRetry(async () => { calls++; throw new Error('bug'); }), /bug/);
  assert.equal(calls, 1);
});

test('扩展 E：响应丢失后复用同一指令重试，只写库一次', async () => {
  const { db } = fixture(); const cmd = command(); let calls = 0;
  const r = await callWithRetry(async () => {
    const response = await control(db, cmd, operator);
    if (++calls === 1) throw new TransportError('TIMEOUT', 'response lost');
    return response;
  }, { sleep: async () => {} });
  assert.equal(calls, 2); assert.equal(r.data.status, 'replayed');
  assert.equal(db.getDevice(cmd.deviceId).version, 2);
  assert.equal(db.getJobs().length, 1);
});

test('扩展 F：云端接受、执行、完成三阶段不混淆', async () => {
  const { db } = fixture(); const cmd = command();
  const accepted = await control(db, cmd, operator);
  assert.equal(accepted.data.executionState, 'commandAccepted');
  assert.equal(accepted.data.device.irrigationOn, true);
  assert.equal(accepted.data.device.physicalIrrigationOn, false);
  const running = await feedback(db, report(cmd.commandId, 'deviceExecuting', true), cmd.deviceId);
  assert.equal(running.data.executionState, 'deviceExecuting'); assert.equal(running.data.device.physicalIrrigationOn, true);
  const done = await feedback(db, report(cmd.commandId, 'deviceSucceeded', false), cmd.deviceId);
  assert.equal(done.data.executionState, 'deviceSucceeded'); assert.equal(done.data.device.physicalIrrigationOn, false);
});

test('扩展 F：失败单独保存，不把设备仍运行伪装成已停止', async () => {
  const { db } = fixture(); const cmd = command(); await startExecuting(db, cmd);
  const r = await feedback(db, report(cmd.commandId, 'deviceFailed', true), cmd.deviceId);
  assert.equal(r.data.executionState, 'deviceFailed'); assert.equal(r.data.device.physicalIrrigationOn, true);
  assert.equal(r.data.device.irrigationOn, false);
  assert.ok(db.getAudits().some(a => a.result === 'deviceFailed' && a.reason));
  assert.equal(db.getJob(cmd.commandId).active, false);
  assert.equal((await control(db, command('CMD-AFTER-FAIL'), operator)).code, 409);
});

test('扩展 F：拒绝错误设备、跳过执行和完成后回退，重复回报不增版本', async () => {
  const { db } = fixture(); const cmd = command(); await control(db, cmd, operator);
  assert.equal((await feedback(db, report(cmd.commandId, 'deviceExecuting', true), 'other-device')).code, 403);
  assert.equal((await feedback(db, report(cmd.commandId, 'deviceSucceeded', false), cmd.deviceId)).code, 409);
  assert.equal((await feedback(db, report(cmd.commandId, 'deviceExecuting', false), cmd.deviceId)).code, 400);
  await feedback(db, report(cmd.commandId, 'deviceExecuting', true), cmd.deviceId);
  const version = db.getDevice(cmd.deviceId).version;
  await feedback(db, report(cmd.commandId, 'deviceExecuting', true), cmd.deviceId);
  assert.equal(db.getDevice(cmd.deviceId).version, version);
  await feedback(db, report(cmd.commandId, 'deviceSucceeded', false), cmd.deviceId);
  assert.equal((await feedback(db, report(cmd.commandId, 'deviceExecuting', true), cmd.deviceId)).code, 409);
});

test('补充：同一指令 ID 的不同内容或不同用户返回冲突', async () => {
  const { db } = fixture(); const cmd = command(); await control(db, cmd, operator);
  assert.equal((await control(db, { ...cmd, durationSeconds: 20 }, operator)).code, 409);
  assert.equal((await control(db, cmd, admin)).code, 409);
  assert.equal(db.getDevice(cmd.deviceId).version, 2);
});

test('补充：角色被降为查看者后不能通过重放绕过权限', async () => {
  const { db } = fixture(); const cmd = command(); await control(db, cmd, operator);
  assert.equal((await control(db, cmd, { ...operator, role: 'viewer' })).code, 403);
});

test('补充：自动停止后重试返回完成状态，不重启设备', async () => {
  const f = fixture(); await startExecuting(f.db); f.advance(10000); await simulateAutoStops(f.db);
  const r = await control(f.db, command(), operator);
  assert.equal(r.data.status, 'replayed'); assert.equal(r.data.executionState, 'deviceSucceeded');
  assert.equal(f.db.getDevice(initialDevice.deviceId).physicalIrrigationOn, false);
});
