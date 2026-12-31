import { EquipmentRepository, Preferences } from './local-store';
import { EquipmentDraft, EquipmentStatus, PageState } from './model';
import { loadPage, saveDraft, setEquipmentStatus } from './interaction';

export type StatusFilter = EquipmentStatus | 'all';
export function batteryWarning(battery: number): string {
  return battery < 5 ? '需立即处理' : battery < 20 ? '低电量提醒' : '';
}

/** 延迟执行最后一次输入；销毁页面时取消待执行任务。 */
export class DebouncedSearch {
  private timer: ReturnType<typeof setTimeout> | undefined;
  constructor(private readonly search: (keyword: string) => void, private readonly delay = 300) {}
  input(keyword: string): void {
    this.cancel();
    this.timer = setTimeout(() => { this.timer = undefined; this.search(keyword); }, this.delay);
  }
  cancel(): void { if (this.timer !== undefined) clearTimeout(this.timer); this.timer = undefined; }
}

/** 所有成功写入均重新查询；失败保留最后一次成功数据和更新时间。 */
export class EquipmentController {
  state: PageState;
  filter: StatusFilter = 'all';
  pendingDeleteId = '';
  stale = false;
  private retryAction: (() => Promise<boolean>) | undefined;
  constructor(readonly repository: EquipmentRepository, readonly preferences: Preferences) {
    this.state = loadPage(repository, preferences);
  }
  refresh(keyword = this.state.keyword, filter = this.filter): void {
    if (!['all', 'online', 'offline', 'maintenance'].includes(filter)) throw new Error('非法筛选状态');
    const page = loadPage(this.repository, this.preferences, keyword);
    this.filter = filter;
    this.state = { ...page, items: page.items.filter(item => filter === 'all' || item.status === filter) };
  }
  private async write(action: () => void): Promise<boolean> {
    if (this.state.loading) return false;
    const lastGood = this.state;
    this.state = { ...lastGood, loading: true, errorMessage: '' };
    try {
      // 让调用方在写入期间观察 loading 并阻止连续点击。
      await Promise.resolve();
      this.repository.runInTransaction(() => action());
      this.refresh();
      this.stale = false;
      this.retryAction = undefined;
      return true;
    } catch (error) {
      this.stale = true;
      this.state = { ...lastGood, loading: false,
        errorMessage: `${error instanceof Error ? error.message : '写入失败'}；保留最后一次成功数据，可能已过期` };
      this.retryAction = () => this.write(action);
      return false;
    }
  }
  save(draft: EquipmentDraft, time: string): Promise<boolean> {
    return this.write(() => { saveDraft(this.repository, draft, time); });
  }
  updateStatus(id: string, status: EquipmentStatus, time: string): Promise<boolean> {
    return this.write(() => { setEquipmentStatus(this.repository, id, status, time); });
  }
  requestDelete(id: string): void {
    if (!this.repository.findById(id)) throw new Error('未找到指定设备');
    this.pendingDeleteId = id;
  }
  cancelDelete(): void { this.pendingDeleteId = ''; }
  async confirmDelete(): Promise<boolean> {
    const id = this.pendingDeleteId;
    if (!id) return false;
    const ok = await this.write(() => { if (!this.repository.remove(id)) throw new Error('设备已不存在'); });
    if (ok) this.pendingDeleteId = '';
    return ok;
  }
  retry(): Promise<boolean> { return this.retryAction?.() ?? Promise.resolve(false); }
}
