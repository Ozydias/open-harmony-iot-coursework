import { type Equipment } from "./model";

export interface Preferences {
  getString(key: string, defaultValue: string): string;
  putString(key: string, value: string): void;
}

export class MemoryPreferences implements Preferences {
  private readonly values = new Map<string, string>();

  getString(key: string, defaultValue: string): string {
    return this.values.get(key) ?? defaultValue;
  }

  putString(key: string, value: string): void {
    this.values.set(key, value);
  }
}

export class EquipmentRepository {
  private records = new Map<string, Equipment>();

  constructor(initialRows: readonly Equipment[] = []) {
    for (const item of initialRows) {
      this.records.set(item.id, { ...item });
    }
  }

  list(): Equipment[] {
    return [...this.records.values()]
      .map((item) => ({ ...item }))
      .sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
  }

  queryByKeyword(keyword: string): Equipment[] {
    const normalized = keyword.trim().toLocaleLowerCase("zh-CN");
    return this.list().filter((item) => {
      const searchable = `${item.name} ${item.location}`.toLocaleLowerCase(
        "zh-CN"
      );
      return normalized.length === 0 || searchable.includes(normalized);
    });
  }

  findById(id: string): Equipment | undefined {
    const item = this.records.get(id);
    return item === undefined ? undefined : { ...item };
  }

  upsert(item: Equipment): void {
    this.records.set(item.id, { ...item });
  }

  remove(id: string): boolean {
    return this.records.delete(id);
  }

  runInTransaction(work: (repository: EquipmentRepository) => void): void {
    const snapshot = new Map(
      [...this.records.entries()].map(([id, item]) => [id, { ...item }])
    );
    try {
      work(this);
    } catch (error) {
      this.records = snapshot;
      throw error;
    }
  }
}
