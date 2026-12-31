import { MockCloudDatabase } from "./database";
import {
  type FunctionResponse,
  type SensorReading,
  type SensorAlert,
  type AuthContext
} from "./model";
import { validateReading } from "./validation";
import { authenticated } from "./control-service";

/** Local simulation of an alert function, keyed by device, collection time and alert type. */
export async function generateSensorAlerts(
  database: MockCloudDatabase,
  reading: SensorReading
): Promise<FunctionResponse<{ created: SensorAlert[]; total: number }>> {
  const errors = validateReading(reading);
  if (errors.length > 0) return { code: 400, message: errors.join("；") };
  if (!Number.isFinite(Date.parse(reading.collectedAt))) {
    return { code: 400, message: "collectedAt 必须是有效时间" };
  }
  const candidates: SensorAlert[] = [];
  const base = { deviceId: reading.deviceId, collectedAt: reading.collectedAt, source: reading.source };
  if (reading.temperature > 35) {
    candidates.push({ ...base, type: "highTemperature", value: reading.temperature });
  }
  if (reading.soilMoisture < 20) {
    candidates.push({ ...base, type: "lowSoilMoisture", value: reading.soilMoisture });
  }
  const created = candidates.filter(alert => database.saveAlertOnce(alert));
  return { code: 0, message: "告警检查完成", data: { created, total: database.getAlerts().length } };
}

export async function reportSensorData(
  database: MockCloudDatabase,
  reading: SensorReading,
  context?: AuthContext
): Promise<FunctionResponse<ReturnType<MockCloudDatabase["getDevice"]>>> {
  if (!authenticated(context)) return { code: 401, message: "请先认证" };
  if (context.role === "viewer") return { code: 403, message: "查看者不能上报数据" };
  const errors = validateReading(reading);
  if (errors.length > 0) {
    return { code: 400, message: errors.join("；") };
  }
  const device = database.saveReading(reading);
  return { code: 0, message: "设备数据已写入 Cloud DB", data: device };
}

export { processControlCommand, readDevice, updateDeviceConfiguration,
  confirmDeviceExecution, simulateAutoStops } from "./control-service";
