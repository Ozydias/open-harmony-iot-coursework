import { demoOperator } from "./model";
import { processControlCommand as control, reportSensorData as report } from "./cloud-functions";
import { MockCloudDatabase } from "./database";
import { applyFunctionResult } from "./edge-client";
import {
  initialDevice,
  initialViewState,
  type ControlCommand,
  type SensorReading
} from "./model";
import { generateReading } from "./simulator";

const reportSensorData = (db: MockCloudDatabase, reading: SensorReading) => report(db, reading, demoOperator);
const processControlCommand = (db: MockCloudDatabase, command: ControlCommand) => control(db, command, demoOperator);

async function main(): Promise<void> {
  const database = new MockCloudDatabase(initialDevice);
  let view = initialViewState;
  const baseReading: SensorReading = {
    deviceId: initialDevice.deviceId,
    greenhouseId: initialDevice.greenhouseId,
    temperature: initialDevice.temperature,
    humidity: initialDevice.humidity,
    soilMoisture: initialDevice.soilMoisture,
    source: "simulated",
    collectedAt: "2026-09-20T19:10:00+08:00"
  };

  console.log("=== 1. 模拟设备数据上报 ===");
  const reading = generateReading(baseReading, 1);
  view = applyFunctionResult(view, await reportSensorData(database, reading));
  console.log(view.device);

  console.log("\n=== 2. 端侧发起灌溉控制 ===");
  const command: ControlCommand = {
    commandId: "CMD-20260920-01",
    deviceId: initialDevice.deviceId,
    command: "startIrrigation",
    durationSeconds: 60,
    requestedAt: "2026-09-20T19:11:00+08:00"
  };
  view = applyFunctionResult(view, await processControlCommand(database, command));
  console.log(view.lastCommand);

  console.log("\n=== 3. 重复指令幂等处理 ===");
  const replay = await processControlCommand(database, command);
  console.log(replay.message, replay.data?.status);

  console.log("\n=== 4. 端侧 UI 刷新后的设备状态 ===");
  console.log(view.device);

  console.log("\n=== 5. 非法控制指令 ===");
  const invalid = await processControlCommand(database, {
    ...command,
    commandId: "CMD-INVALID",
    durationSeconds: 9999
  });
  console.log(invalid.code, invalid.message);
}

void main();
