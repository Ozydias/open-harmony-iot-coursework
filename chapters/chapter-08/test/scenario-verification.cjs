const reportSensorData = (db, reading) => report(db, reading, demoOperator);
const { demoOperator } = require("../dist/model.js");
const processControlCommand = (db, command) => control(db, command, demoOperator);
const assert = require('node:assert/strict');
const { reportSensorData: report, processControlCommand: control, generateSensorAlerts } = require('../dist/cloud-functions.js');
const { MockCloudDatabase } = require('../dist/database.js');
const { initialDevice, initialViewState } = require('../dist/model.js');
const { applyFunctionResult } = require('../dist/edge-client.js');
const { generateReading } = require('../dist/simulator.js');

async function main() {
  const db = new MockCloudDatabase(initialDevice);
  const base = { deviceId: initialDevice.deviceId, greenhouseId: initialDevice.greenhouseId,
    temperature: 26.4, humidity: 68, soilMoisture: 41, source: 'simulated',
    collectedAt: '2026-09-20T19:10:00+08:00' };
  const reading = generateReading(base, 1);
  let result = await reportSensorData(db, reading);
  assert.equal(result.code, 0); assert.equal(result.data.version, 2);
  let view = applyFunctionResult(initialViewState, result);
  console.log('数据上报:', JSON.stringify({ reading, code: result.code, version: result.data.version }));
  for (const bad of [{ temperature: 99 }, { humidity: 101 }]) {
    result = await reportSensorData(db, { ...reading, ...bad });
    assert.equal(result.code, 400); assert.equal(db.getDevice(initialDevice.deviceId).version, 2);
    console.log('非法读数:', JSON.stringify({ input: bad, code: result.code, version: db.getDevice(initialDevice.deviceId).version }));
  }
  const cmd = { commandId: 'CMD-20260920-01', deviceId: initialDevice.deviceId,
    command: 'startIrrigation', durationSeconds: 60, requestedAt: '2026-09-20T19:11:00+08:00' };
  console.log('UI 控制前:', JSON.stringify({ irrigationOn: view.device.irrigationOn, version: view.device.version }));
  result = await processControlCommand(db, cmd);
  view = applyFunctionResult(view, result);
  assert.equal(result.data.status, 'accepted'); assert.equal(view.device.irrigationOn, true);
  console.log('UI 控制后:', JSON.stringify({ code: result.code, status: result.data.status, irrigationOn: view.device.irrigationOn, version: view.device.version }));
  result = await processControlCommand(db, cmd);
  assert.equal(result.data.status, 'replayed'); assert.equal(db.getDevice(initialDevice.deviceId).version, 3);
  console.log('重复指令:', JSON.stringify({ code: result.code, status: result.data.status, version: db.getDevice(initialDevice.deviceId).version }));
  for (const duration of [0, -1, 3601]) {
    result = await processControlCommand(db, { ...cmd, commandId: 'CMD-DURATION', durationSeconds: duration });
    assert.equal(result.code, 400);
    console.log('非法时长:', JSON.stringify({ durationSeconds: duration, code: result.code }));
  }
  result = await processControlCommand(db, { ...cmd, commandId: 'CMD-MISSING', deviceId: 'missing' });
  assert.equal(result.code, 404); console.log('设备不存在:', result.code);
  db.updateDevice({ ...db.getDevice(initialDevice.deviceId), status: 'offline' });
  result = await processControlCommand(db, { ...cmd, commandId: 'CMD-OFFLINE' });
  assert.equal(result.code, 409); console.log('设备离线:', result.code);
  const failureView = applyFunctionResult(view, result);
  assert.equal(failureView.device.irrigationOn, true);
  console.log('失败后 UI:', JSON.stringify({ irrigationOn: failureView.device.irrigationOn, errorMessage: failureView.errorMessage }));
  const alertReading = { ...reading, temperature: 36, soilMoisture: 19 };
  const first = await generateSensorAlerts(db, alertReading);
  const again = await generateSensorAlerts(db, alertReading);
  assert.equal(first.data.created.length, 2); assert.equal(again.data.created.length, 0);
  console.log('扩展告警:', JSON.stringify({ first: first.data.created.map(a => a.type), replayCreated: again.data.created.length, total: again.data.total }));
  console.log('补充场景验收: 全部通过');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
