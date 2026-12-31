import { assertCloudRecord } from "./cloud-db";
import { EquipmentCloudRecord } from "./model";

export interface StringStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}
export interface CachedEquipment {
  readonly records: readonly EquipmentCloudRecord[];
  readonly syncedAt: string;
}
export class EquipmentCache {
  constructor(private readonly storage: StringStorage) {}
  read(greenhouseId: string): CachedEquipment | undefined {
    try {
      const text = this.storage.getItem(`equipment:${greenhouseId}`);
      if (!text) return undefined;
      const entry = JSON.parse(text) as Record<string, unknown>;
      if (entry.schemaVersion !== 1 || typeof entry.syncedAt !== "string" ||
          !Number.isFinite(Date.parse(entry.syncedAt)) || !Array.isArray(entry.records)) return undefined;
      const records = (entry.records as unknown[]).map(assertCloudRecord);
      if (records.some(record => record.greenhouseId !== greenhouseId)) return undefined;
      return { records, syncedAt: entry.syncedAt };
    } catch { return undefined; }
  }
  write(greenhouseId: string, records: readonly EquipmentCloudRecord[], syncedAt: string): void {
    const checked = records.map(assertCloudRecord);
    if (checked.some(record => record.greenhouseId !== greenhouseId)) throw new Error("缓存大棚不匹配");
    this.storage.setItem(`equipment:${greenhouseId}`, JSON.stringify({ schemaVersion: 1, records: checked, syncedAt }));
  }
}
