const assert = require('node:assert/strict');
const { MockCloudDatabase } = require('../dist/database.js');
const { initialDevice, demoOperator: operator } = require('../dist/model.js');
const { processControlCommand: control, readDevice, updateDeviceConfiguration: configure,
  confirmDeviceExecution: feedback, simulateAutoStops, generateSensorAlerts } = require('../dist/cloud-functions.js');
const { callWithRetry, TransportError } = require('../dist/edge-client.js');
const id = initialDevice.deviceId;
const cmd = (commandId, command = 'startIrrigation') => ({ commandId, deviceId: id, command,
  durationSeconds: 2, requestedAt: '2026-11-09T08:00:00+08:00' });
const reply = (commandId, state, actualIrrigationOn) => ({ commandId, state, actualIrrigationOn });
function fixture() {
  let now = Date.parse('2026-11-09T08:00:00+08:00');
  return { db: new MockCloudDatabase(initialDevice, () => now), advance(ms) { now += ms; } };
}
async function main() {
  const f = fixture(), c = cmd('CMD-AUTO-001');
  const accepted = await control(f.db, c, operator);
  console.log('F 云端接受:', JSON.stringify({ state: accepted.data.executionState,
    desired: accepted.data.device.irrigationOn, actual: accepted.data.device.physicalIrrigationOn }));
  const running = await feedback(f.db, reply(c.commandId, 'deviceExecuting', true), id);
  console.log('F 执行回报:', JSON.stringify({ state: running.data.executionState, actual: running.data.device.physicalIrrigationOn }));
  f.advance(1999); const early = await simulateAutoStops(f.db); assert.equal(early.length, 0);
  f.advance(1); const done = await simulateAutoStops(f.db); assert.equal(done.length, 1);
  console.log('A 自动停止:', JSON.stringify({ beforeDeadline: early.length, afterDeadline: done.length,
    state: done[0].executionState, desired: done[0].device.irrigationOn, actual: done[0].device.physicalIrrigationOn }));
  const start = cmd('CMD-MANUAL-001'); await control(f.db, start, operator);
  await feedback(f.db, reply(start.commandId, 'deviceExecuting', true), id);
  const stop = cmd('CMD-MANUAL-STOP', 'stopIrrigation'); await control(f.db, stop, operator);
  await feedback(f.db, reply(stop.commandId, 'deviceExecuting', false), id);
  const stopped = await feedback(f.db, reply(stop.commandId, 'deviceSucceeded', false), id);
  assert.equal(stopped.data.device.physicalIrrigationOn, false);
  console.log('A 手动停止:', stopped.data.executionState, 'actual=false');
  const viewer = { userId: 'viewer-01', role: 'viewer' }, admin = { userId: 'admin-01', role: 'admin' };
  const read = await readDevice(f.db, id, viewer);
  const denied = await control(f.db, cmd('CMD-VIEWER-01'), viewer);
  const deniedConfig = await configure(f.db, id, 30, operator);
  const config = await configure(f.db, id, 30, admin);
  assert.equal(denied.code, 403); assert.equal(deniedConfig.code, 403); assert.equal(config.code, 0);
  console.log('B 角色验证:', JSON.stringify({ viewerRead: read.code, viewerControl: denied.code,
    operatorConfig: deniedConfig.code, adminConfig: config.code, limit: config.data.irrigationLimitSeconds }));
  const logs = f.db.getAudits();
  console.log('C 审计记录:', JSON.stringify(logs.find(a => a.result === '403')));
  const r = { deviceId: id, greenhouseId: initialDevice.greenhouseId, temperature: 36,
    humidity: 60, soilMoisture: 19, source: 'simulated', collectedAt: c.requestedAt };
  const a = await generateSensorAlerts(f.db, r), b = await generateSensorAlerts(f.db, r);
  assert.equal(a.data.created.length, 2); assert.equal(b.data.created.length, 0);
  console.log('D 告警去重:', JSON.stringify({ created: a.data.created.length, replayCreated: b.data.created.length, total: b.data.total }));
  const retry = fixture(), retryCommand = cmd('CMD-RETRY-01'), delays = []; let attempts = 0;
  const recovered = await callWithRetry(async () => {
    const response = await control(retry.db, retryCommand, operator);
    if (++attempts === 1) throw new TransportError('TIMEOUT', 'response lost');
    return response;
  }, { sleep: async ms => { delays.push(ms); } });
  assert.equal(recovered.data.status, 'replayed'); assert.equal(retry.db.getDevice(id).version, 2);
  console.log('E 响应丢失重试:', JSON.stringify({ attempts, delays, status: recovered.data.status, version: retry.db.getDevice(id).version }));
  const failed = await feedback(retry.db, reply(retryCommand.commandId, 'deviceFailed', false), id);
  assert.equal(failed.data.executionState, 'deviceFailed');
  console.log('F 失败回报:', failed.data.executionState, '不视为执行成功');
  console.log('A～F 扩展场景验收：全部通过');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
