import {
  type EquipmentCloudRecord,
  type EquipmentStatus
} from "./model";

export interface QueryFilters {
  readonly status?: EquipmentStatus;
  readonly updatedFrom?: string;
  readonly updatedTo?: string;
}
export interface QueryOptions extends QueryFilters { readonly limit?: number; }
export interface PageOptions extends QueryFilters { readonly page: number; readonly pageSize: number; }
export interface EquipmentPage {
  readonly records: readonly EquipmentCloudRecord[];
  readonly total: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
}

export interface CloudDbClient {
  query(
    greenhouseId: string,
    options?: {
      readonly status?: EquipmentStatus;
      readonly limit?: number;
      readonly updatedFrom?: string;
      readonly updatedTo?: string;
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
      readonly updatedFrom?: string;
      readonly updatedTo?: string;
    } = {}
  ): Promise<readonly EquipmentCloudRecord[]> {
    const limit = options.limit ?? 20;
    if (!Number.isInteger(limit) || limit <= 0) {
      throw new Error("查询 limit 必须是正整数");
    }
    return this.filterRecords(greenhouseId, options).slice(0, limit);
  }

  async queryPage(greenhouseId: string, options: PageOptions): Promise<EquipmentPage> {
    if (!Number.isSafeInteger(options.page) || options.page < 1 ||
        !Number.isSafeInteger(options.pageSize) || options.pageSize < 1 || options.pageSize > 100) {
      throw new Error("page 必须为正整数，pageSize 必须为 1–100 的整数");
    }
    const records = this.filterRecords(greenhouseId, options);
    const start = (options.page - 1) * options.pageSize;
    return { records: records.slice(start, start + options.pageSize), total: records.length,
      page: options.page, pageSize: options.pageSize, totalPages: Math.ceil(records.length / options.pageSize) };
  }

  private filterRecords(greenhouseId: string, options: QueryFilters): EquipmentCloudRecord[] {
    const status = options.status;
    const from = options.updatedFrom === undefined ? -Infinity : parseTimestamp(options.updatedFrom);
    const to = options.updatedTo === undefined ? Infinity : parseTimestamp(options.updatedTo);
    if (from > to) throw new Error("更新时间范围起点不能晚于终点");
    return this.records
      .map(assertCloudRecord)
      .filter(
        (item) =>
          item.greenhouseId === greenhouseId &&
          (status === undefined || item.status === status) &&
          parseTimestamp(item.updatedAt) >= from &&
          parseTimestamp(item.updatedAt) <= to
      )
      .sort((a, b) => parseTimestamp(b.updatedAt) - parseTimestamp(a.updatedAt))
      .map((item) => ({ ...item }));
  }
}

export function assertCloudRecord(value: unknown): EquipmentCloudRecord {
  if (typeof value !== "object" || value === null) {
    throw new Error("云端对象不是对象");
  }
  const item = value as Record<string, unknown>;
  if (
    typeof item.id !== "string" || !item.id.trim() ||
    typeof item.greenhouseId !== "string" || !item.greenhouseId.trim() ||
    typeof item.name !== "string" || !item.name.trim() ||
    !isStatus(item.status) ||
    typeof item.temperature !== "number" ||
    !Number.isFinite(item.temperature) ||
    typeof item.humidity !== "number" ||
    !Number.isFinite(item.humidity) ||
    item.humidity < 0 ||
    item.humidity > 100 ||
    typeof item.updatedAt !== "string" || !isTimestamp(item.updatedAt)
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

// Require an explicit time zone so ordering is independent of the host locale.
function isTimestamp(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) && Number.isFinite(Date.parse(value));
}

function parseTimestamp(value: string): number {
  if (!isTimestamp(value)) throw new Error("更新时间必须是带时区的 ISO 8601 时间");
  return Date.parse(value);
}
