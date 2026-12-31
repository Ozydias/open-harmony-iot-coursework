import {
  type EquipmentCloudRecord,
  type EquipmentStatus
} from "./model";

export interface CloudDbClient {
  query(
    greenhouseId: string,
    options?: {
      readonly status?: EquipmentStatus;
      readonly limit?: number;
    }
  ): Promise<readonly EquipmentCloudRecord[]>;
}

export class MockCloudDbClient implements CloudDbClient {
  constructor(private readonly records: readonly EquipmentCloudRecord[]) {}

  async query(
    greenhouseId: string,
    options: {
      readonly status?: EquipmentStatus;
      readonly limit?: number;
    } = {}
  ): Promise<readonly EquipmentCloudRecord[]> {
    const status = options.status;
    const limit = options.limit ?? 20;
    if (!Number.isInteger(limit) || limit <= 0) {
      throw new Error("查询 limit 必须是正整数");
    }
    return this.records
      .filter(
        (item) =>
          item.greenhouseId === greenhouseId &&
          (status === undefined || item.status === status)
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, limit)
      .map((item) => ({ ...item }));
  }
}

export function assertCloudRecord(value: unknown): EquipmentCloudRecord {
  if (typeof value !== "object" || value === null) {
    throw new Error("云端对象不是对象");
  }
  const item = value as Record<string, unknown>;
  if (
    typeof item.id !== "string" ||
    typeof item.greenhouseId !== "string" ||
    typeof item.name !== "string" ||
    !isStatus(item.status) ||
    typeof item.temperature !== "number" ||
    !Number.isFinite(item.temperature) ||
    typeof item.humidity !== "number" ||
    item.humidity < 0 ||
    item.humidity > 100 ||
    typeof item.updatedAt !== "string"
  ) {
    throw new Error("云端对象字段不合法");
  }
  return {
    id: item.id,
    greenhouseId: item.greenhouseId,
    name: item.name,
    status: item.status,
    temperature: item.temperature,
    humidity: item.humidity,
    updatedAt: item.updatedAt
  };
}

function isStatus(value: unknown): value is EquipmentStatus {
  return value === "online" || value === "offline" || value === "maintenance";
}
