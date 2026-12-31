import { type Equipment, type EquipmentStatus, initialListPageState, type PageResult } from './model';
import { fetchEquipments, type RemoteTransport, parseEquipmentResponse } from './remote';
import { refreshFailed, refreshSucceeded, setPageVisible, shouldPoll, startRefresh } from './state';
import { isValidEquipmentId } from './router';

// Only transport errors explicitly classified as recoverable may be retried.
export class RecoverableError extends Error {}
export type Wait = (milliseconds: number, signal: AbortSignal) => Promise<void>;
export const wait: Wait = (ms, signal) => new Promise((resolve, reject) => {
  const cancel = (): void => { clearTimeout(timer); reject(new Error('请求已取消')); };
  const timer = setTimeout(() => { signal.removeEventListener('abort', cancel); resolve(); }, ms);
  if (signal.aborted) cancel();
  else signal.addEventListener('abort', cancel, { once: true });
});

export async function retry<T>(operation: () => Promise<T>, signal: AbortSignal, sleep: Wait = wait): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    try { return await operation(); }
    catch (error) {
      if (!(error instanceof RecoverableError) || attempt >= 3 || signal.aborted) throw error;
      await sleep(500 * 2 ** attempt, signal);
    }
  }
}

export interface Cache { read(): unknown; write(value: unknown): void }
export class MemoryCache implements Cache {
  private value: unknown;
  read(): unknown { return this.value; }
  write(value: unknown): void { this.value = value; }
}

export class ListController {
  state = initialListPageState;
  private active: AbortController | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private busy = false;
  private disposed = false;
  constructor(private readonly transport: RemoteTransport, private readonly cache: Cache = new MemoryCache(),
    private readonly sleep: Wait = wait, private readonly now = (): string => new Date().toISOString()) {}

  async show(): Promise<void> {
    if (this.disposed) return;
    this.state = setPageVisible(this.state, true);
    if (!this.state.items.length) {
      try {
        const value = this.cache.read();
        if (typeof value === 'object' && value !== null && 'items' in value && 'at' in value && typeof value.at === 'string') {
          this.state = refreshSucceeded(this.state, parseEquipmentResponse({ code: 0, data: value.items }), value.at);
        }
      } catch { /* A broken cache must not prevent a remote refresh. */ }
    }
    await this.refresh();
  }

  hide(): void {
    this.state = setPageVisible(this.state, false);
    this.active?.abort();
    this.active = undefined;
    if (this.state.loadState === 'loading') this.state = { ...this.state, loadState: 'idle' };
    if (this.timer !== undefined) clearTimeout(this.timer);
    this.timer = undefined;
  }
  dispose(): void { this.hide(); this.disposed = true; }
  async refresh(): Promise<void> {
    if (this.disposed || this.busy || !shouldPoll(this.state)) return;
    const request = new AbortController();
    this.active = request;
    this.busy = true;
    this.state = startRefresh(this.state);
    try {
      const items = await retry(() => fetchEquipments(this.transport), request.signal, this.sleep);
      if (request.signal.aborted) return;
      this.state = refreshSucceeded(this.state, items, this.now());
      try { this.cache.write({ items, at: this.state.lastRefreshAt }); } catch { /* Cache is best effort. */ }
    } catch (error) {
      if (!request.signal.aborted) this.state = refreshFailed(this.state, error);
    } finally {
      if (this.active === request) this.active = undefined;
      this.busy = false;
    }
  }
  startPolling(interval = 30000): void {
    if (!Number.isFinite(interval) || interval < 100) throw new Error('轮询间隔至少 100ms');
    if (this.disposed || this.timer !== undefined || !this.state.pageVisible) return;
    const tick = async (): Promise<void> => {
      await this.refresh();
      if (this.state.pageVisible && !this.disposed) this.timer = setTimeout(() => { void tick(); }, interval);
    };
    this.timer = setTimeout(() => { void tick(); }, interval);
  }
  async returned(result: PageResult): Promise<void> {
    this.state = setPageVisible(this.state, true);
    if (result.updated && isValidEquipmentId(result.equipmentId)) await this.refresh();
  }
}

export interface DetailService {
  fetch(id: string): Promise<unknown>;
  maintain(id: string, status: EquipmentStatus): Promise<unknown>;
  delete(id: string): Promise<void>;
}
export class DetailController {
  item: Equipment | undefined;
  loading = false;
  errorMessage = '';
  updated = false;
  deleted = false;
  constructor(readonly id: string, private readonly service: DetailService) {
    if (!isValidEquipmentId(id)) throw new Error('设备 ID 不合法');
  }
  private async perform(operation: () => Promise<unknown>, deleting = false): Promise<void> {
    if (this.loading || this.deleted) return;
    this.loading = true;
    this.errorMessage = '';
    try {
      const value = await operation();
      if (deleting) this.deleted = true;
      else {
        const item = parseEquipmentResponse({ code: 0, data: [value] })[0];
        if (!item || item.id !== this.id) throw new Error('服务器返回设备 ID 不匹配');
        this.item = item;
      }
    } catch (error) { this.errorMessage = error instanceof Error ? error.message : '请求失败'; }
    finally { this.loading = false; }
  }
  refresh(): Promise<void> { return this.perform(() => this.service.fetch(this.id)); }
  async maintain(): Promise<void> {
    if (this.loading || this.deleted) return;
    await this.perform(() => this.service.maintain(this.id, 'maintenance'));
    if (!this.errorMessage) this.updated = true;
  }
  async delete(): Promise<void> {
    if (this.loading || this.deleted) return;
    await this.perform(() => this.service.delete(this.id), true);
    if (!this.errorMessage) this.updated = true;
  }
  result(): PageResult { return { updated: this.updated, equipmentId: this.id }; }
}
