import { assertCloudRecord, CloudDbClient } from "./cloud-db";
import { EquipmentCache } from "./cache";
import { CardViewState, EquipmentChangedEvent, EquipmentCloudRecord } from "./model";
import { toCardState } from "./mapper";

export interface EventSource {
  subscribe(listener: (event: EquipmentChangedEvent) => void): () => void;
}
export class MockEventSource implements EventSource {
  private readonly listeners = new Set<(event: EquipmentChangedEvent) => void>();
  subscribe(listener: (event: EquipmentChangedEvent) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
  emit(event: EquipmentChangedEvent): void { for (const listener of this.listeners) listener(event); }
  get listenerCount(): number { return this.listeners.size; }
}

export class EquipmentController {
  state: CardViewState = { loadState: "idle", items: [], errorMessage: "" };
  private records: readonly EquipmentCloudRecord[] = [];
  private pending: Promise<CardViewState> | undefined;
  private stop: (() => void) | undefined;
  private disposed = false;
  private readonly seen = new Set<string>();
  constructor(private readonly client: CloudDbClient, private readonly greenhouseId: string,
    private readonly cache: EquipmentCache, private readonly publish: (state: CardViewState) => void = () => {},
    private readonly now: () => string = () => new Date().toISOString()) {}

  load(): Promise<CardViewState> {
    if (this.disposed) return Promise.reject(new Error("控制器已释放"));
    if (this.pending) return this.pending;
    // Defer the request so repeated calls share the same pending promise.
    this.pending = Promise.resolve().then(() => this.refresh()).finally(() => { this.pending = undefined; });
    return this.pending;
  }
  private commit(state: CardViewState): void {
    if (!this.disposed) { this.state = state; this.publish(state); }
  }
  private async refresh(): Promise<CardViewState> {
    const saved = this.cache.read(this.greenhouseId);
    if (saved) {
      this.records = saved.records;
      this.commit({ ...toCardState(saved.records, saved.syncedAt), source: "cache", isStale: true });
    } else this.commit({ ...this.state, loadState: "loading", errorMessage: "" });
    try {
      const records = (await this.client.query(this.greenhouseId, { limit: 20 })).map(assertCloudRecord);
      if (this.disposed) return this.state;
      if (records.some(record => record.greenhouseId !== this.greenhouseId)) throw new Error("查询返回了其他大棚的设备");
      // Preserve an event newer than the query snapshot if both arrive concurrently.
      const merged = records.map(record => {
        const current = this.records.find(item => item.id === record.id);
        return current && Date.parse(current.updatedAt) > Date.parse(record.updatedAt) ? current : record;
      });
      const syncedAt = this.now();
      this.records = merged;
      this.cache.write(this.greenhouseId, merged, syncedAt);
      this.commit({ ...toCardState(merged, syncedAt), source: "cloud", isStale: false });
    } catch (error: unknown) {
      if (this.disposed) return this.state;
      const message = error instanceof Error ? error.message : "查询失败";
      this.commit({ ...this.state, loadState: "error", isStale: saved !== undefined,
        errorMessage: saved ? `云端刷新失败：${message}；当前显示缓存，数据可能过期` : message });
    }
    return this.state;
  }

  watch(source: EventSource): void {
    if (this.disposed) throw new Error("控制器已释放");
    this.stop?.();
    this.stop = source.subscribe(event => { this.apply(event); });
  }
  apply(event: EquipmentChangedEvent): boolean {
    if (this.disposed || event.type !== "equipmentChanged") return false;
    let record: EquipmentCloudRecord;
    try { record = assertCloudRecord(event.record); } catch { return false; }
    if (record.greenhouseId !== this.greenhouseId) return false;
    if (event.eventId && this.seen.has(event.eventId)) return false;
    const current = this.records.find(item => item.id === record.id);
    if (current && Date.parse(record.updatedAt) <= Date.parse(current.updatedAt)) return false;
    if (event.eventId) {
      this.seen.add(event.eventId);
      if (this.seen.size > 1000) this.seen.delete(this.seen.values().next().value!);
    }
    this.records = [...this.records.filter(item => item.id !== record.id), record]
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).slice(0, 20);
    const syncedAt = this.now();
    this.cache.write(this.greenhouseId, this.records, syncedAt);
    this.commit({ ...toCardState(this.records, syncedAt), source: "cloud", isStale: false });
    return true;
  }
  dispose(): void { this.disposed = true; this.stop?.(); this.stop = undefined; }
}
