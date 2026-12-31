const reportSensorData = (db, reading) => report(db, reading, demoOperator);
const { demoOperator } = require("../dist/model.js");
const processControlCommand = (db, command) => control(db, command, demoOperator);
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  processControlCommand: control,
  reportSensorData: report,
  generateSensorAlerts
} = require("../dist/cloud-functions.js");
const { MockCloudDatabase } = require("../dist/database.js");
const { applyFunctionResult } = require("../dist/edge-client.js");
const {
  initialDevice,
  initialViewState
} = require("../dist/model.js");
const { generateReading } = require("../dist/simulator.js");

function createDatabase() {
  return new MockCloudDatabase(initialDevice);
}

test("合法模拟传感器数据可写入 Cloud DB", async () => {
  const response = await reportSensorData(createDatabase(), {
    deviceId: initialDevice.deviceId,
    greenhouseId: initialDevice.greenhouseId,
    temperature: 27,
    humidity: 65,
    soilMoisture: 40,
    source: "simulated",
    collectedAt: "2026-09-20T19:10:00+08:00"
  });
  assert.equal(response.code, 0);
  assert.equal(response.data.temperature, 27);
});

test("扩展 D：双阈值告警按设备、时间和类型幂等", async () => {
  const database = createDatabase();
  const reading = { deviceId: initialDevice.deviceId, greenhouseId: initialDevice.greenhouseId,
    temperature: 36, humidity: 60, soilMoisture: 19, source: "simulated",
    collectedAt: "2026-09-20T19:15:00+08:00" };
  const first = await generateSensorAlerts(database, reading);
  const replay = await generateSensorAlerts(database, reading);
  assert.equal(first.data.created.length, 2);
  assert.equal(replay.data.created.length, 0);
  assert.equal(database.getAlerts().length, 2);
  const later = await generateSensorAlerts(database, { ...reading, collectedAt: "2026-09-20T19:16:00+08:00" });
  assert.equal(later.data.created.length, 2);
  assert.equal(database.getAlerts().length, 4);
});

test("扩展 D：阈值边界不告警，非法数据不产生告警", async () => {
  const database = createDatabase();
  const reading = { deviceId: initialDevice.deviceId, greenhouseId: initialDevice.greenhouseId,
    temperature: 35, humidity: 60, soilMoisture: 20, source: "simulated",
    collectedAt: "2026-09-20T19:15:00+08:00" };
  assert.equal((await generateSensorAlerts(database, reading)).data.created.length, 0);
  assert.equal((await generateSensorAlerts(database, { ...reading, humidity: 101 })).code, 400);
  assert.equal((await generateSensorAlerts(database, { ...reading, collectedAt: "bad" })).code, 400);
  assert.equal(database.getAlerts().length, 0);
});

test("云函数会拒绝越界传感器数据", async () => {
  const response = await reportSensorData(createDatabase(), {
    deviceId: initialDevice.deviceId,
    greenhouseId: initialDevice.greenhouseId,
    temperature: 99,
    humidity: 65,
    soilMoisture: 40,
    source: "simulated",
    collectedAt: "now"
  });
  assert.equal(response.code, 400);
  assert.match(response.message, /temperature/);
});

test("端侧控制指令会更新 Cloud DB 中的灌溉状态", async () => {
  const database = createDatabase();
  const response = await processControlCommand(database, {
    commandId: "CMD-20260920-01",
    deviceId: initialDevice.deviceId,
    command: "startIrrigation",
    durationSeconds: 60,
    requestedAt: "2026-09-20T19:11:00+08:00"
  });
  assert.equal(response.code, 0);
  assert.equal(response.data.status, "accepted");
  assert.equal(database.getDevice(initialDevice.deviceId).irrigationOn, true);
});

test("同一 commandId 重试时返回幂等结果", async () => {
  const database = createDatabase();
  const command = {
    commandId: "CMD-20260920-02",
    deviceId: initialDevice.deviceId,
    command: "stopIrrigation",
    requestedAt: "2026-09-20T19:12:00+08:00"
  };
  await processControlCommand(database, command);
  const replay = await processControlCommand(database, command);
  assert.equal(replay.code, 0);
  assert.equal(replay.data.status, "replayed");
});

test("非法控制参数会被云函数拒绝", async () => {
  const response = await processControlCommand(createDatabase(), {
    commandId: "CMD-20260920-03",
    deviceId: initialDevice.deviceId,
    command: "startIrrigation",
    durationSeconds: 9999,
    requestedAt: "2026-09-20T19:12:00+08:00"
  });
  assert.equal(response.code, 400);
});

test("设备离线时拒绝控制指令", async () => {
  const database = createDatabase();
  database.updateDevice({ ...initialDevice, status: "offline" });
  const response = await processControlCommand(database, {
    commandId: "CMD-20260920-04",
    deviceId: initialDevice.deviceId,
    command: "startIrrigation",
    requestedAt: "2026-09-20T19:13:00+08:00"
  });
  assert.equal(response.code, 409);
});

test("端侧结果处理会刷新 UI 状态", async () => {
  const database = createDatabase();
  const response = await processControlCommand(database, {
    commandId: "CMD-20260920-05",
    deviceId: initialDevice.deviceId,
    command: "startIrrigation",
    requestedAt: "2026-09-20T19:14:00+08:00"
  });
  const next = applyFunctionResult(initialViewState, response);
  assert.equal(next.device.irrigationOn, true);
  assert.equal(next.lastCommand.commandId, "CMD-20260920-05");
});

test("模拟数据带来源且以趋势方式变化", () => {
  const reading = generateReading(
    {
      deviceId: initialDevice.deviceId,
      greenhouseId: initialDevice.greenhouseId,
      temperature: 26.4,
      humidity: 68,
      soilMoisture: 41,
      source: "simulated",
      collectedAt: "2026-09-20T19:00:00+08:00"
    },
    1
  );
  assert.equal(reading.source, "simulated");
  assert.notEqual(reading.collectedAt, "2026-09-20T19:00:00+08:00");
});
