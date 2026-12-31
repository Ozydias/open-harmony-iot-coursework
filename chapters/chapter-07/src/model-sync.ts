import { assertCloudRecord } from "./cloud-db";
import { EquipmentCloudRecord } from "./model";

// Version 2 renames the wire field humidity to moisture. The UI model stays stable.
export function adaptEquipmentRecord(value: unknown, schemaVersion: number): EquipmentCloudRecord {
  if (schemaVersion === 1) return assertCloudRecord(value);
  if (schemaVersion !== 2) throw new Error("不支持的设备模型版本");
  if (typeof value !== "object" || value === null) throw new Error("云端对象不是对象");
  const item = value as Record<string, unknown>;
  return assertCloudRecord({ ...item, humidity: item.moisture });
}
