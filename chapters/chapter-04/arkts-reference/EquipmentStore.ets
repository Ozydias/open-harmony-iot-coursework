// 元服务兼容存储。预览模式只使用内存，设备模式使用文件与关键词 Preferences。
import { preferences } from '@kit.ArkData';
import { fileIo } from '@kit.CoreFileKit';
import { common } from '@kit.AbilityKit';

export type EquipmentStatus = 'online' | 'offline' | 'maintenance';
export type StatusFilter = EquipmentStatus | 'all';
export interface Equipment {
  id: string;
  name: string;
  location: string;
  imageUri: string;
  status: EquipmentStatus;
  battery: number;
  updatedAt: string;
}
export interface EquipmentDraft {
  id: string;
  name: string;
  location: string;
  imageUri: string;
  status: EquipmentStatus;
  batteryText: string;
}
export function validateDraft(draft: EquipmentDraft): string {
  if (!/^[A-Z]{2}-[A-Z]-\d{2}$/.test(draft.id.trim())) return '编号应为 GH-E-01';
  if (draft.name.trim().length < 2 || draft.name.trim().length > 30) return '名称应为 2 至 30 个字符';
  if (!draft.location.trim() || draft.location.trim().length > 60) return '位置应为 1 至 60 个字符';
  if (draft.imageUri !== "$r('app.media.greenhouse')") return '请选择随包大棚图片';
  if (!/^\d{1,3}$/.test(draft.batteryText.trim()) || Number(draft.batteryText) > 100) return '电量应为 0 至 100 的整数';
  if (draft.status !== 'online' && draft.status !== 'offline' && draft.status !== 'maintenance') return '非法状态';
  return '';
}
function clone(item: Equipment): Equipment {
  return { id: item.id, name: item.name, location: item.location, imageUri: item.imageUri,
    status: item.status, battery: item.battery, updatedAt: item.updatedAt };
}
export class EquipmentStore {
  private records: Equipment[] = [];
  private prefs: preferences.Preferences | undefined = undefined;
  private filename: string = '';
  private lastKeyword: string = '';
  private preview: boolean;
  constructor(preview: boolean = true) { this.preview = preview; }

  async open(context?: common.UIAbilityContext): Promise<string> {
    if (this.preview) {
      // 明确标注的预览样例，不是实时遥测或设备数据库记录。
      this.records = [
        { id: 'GH-E-01', name: '东区一号大棚', location: '东区 1 号田', imageUri: "$r('app.media.greenhouse')", status: 'online', battery: 86, updatedAt: '2026-10-12T08:00:00+08:00' },
        { id: 'GH-E-02', name: '西区温湿度传感器', location: '西区 2 号田', imageUri: "$r('app.media.greenhouse')", status: 'offline', battery: 19, updatedAt: '2026-10-12T08:00:00+08:00' },
        { id: 'GH-E-03', name: '南区灌溉控制器', location: '南区 3 号田', imageUri: "$r('app.media.greenhouse')", status: 'online', battery: 4, updatedAt: '2026-10-12T08:00:00+08:00' }
      ];
      return this.lastKeyword;
    }
    if (context === undefined) throw new Error('设备存储需要应用上下文');
    this.filename = `${context.filesDir}/equipment.json`;
    if (fileIo.accessSync(this.filename)) {
      this.records = JSON.parse(fileIo.readTextSync(this.filename)) as Equipment[];
    }
    this.prefs = await preferences.getPreferences(context, { name: 'equipment_preferences' });
    this.lastKeyword = await this.prefs.get('last_keyword', '') as string;
    return this.lastKeyword;
  }
  async query(keyword: string, filter: StatusFilter): Promise<Equipment[]> {
    const key = keyword.trim().toLowerCase();
    const result = this.records.filter((item: Equipment) =>
      (filter === 'all' || item.status === filter) && `${item.name} ${item.location}`.toLowerCase().includes(key));
    if (!this.preview) {
      if (this.prefs === undefined) throw new Error('Preferences 未初始化');
      await this.prefs.put('last_keyword', keyword);
      await this.prefs.flush();
    }
    this.lastKeyword = keyword;
    return result.map((item: Equipment) => clone(item));
  }
  restoreKeyword(): string { return this.lastKeyword; }
  private commit(next: Equipment[]): void {
    if (!this.preview) {
      if (!this.filename) throw new Error('文件存储未初始化');
      const temporary = `${this.filename}.tmp`;
      const file = fileIo.openSync(temporary, fileIo.OpenMode.CREATE | fileIo.OpenMode.READ_WRITE | fileIo.OpenMode.TRUNC);
      try { fileIo.writeSync(file.fd, JSON.stringify(next)); }
      finally { fileIo.closeSync(file); }
      fileIo.renameSync(temporary, this.filename);
    }
    // 写入完成后才能替换可信状态，失败保留原记录。
    this.records = next.map((item: Equipment) => clone(item));
  }
  async save(draft: EquipmentDraft): Promise<void> {
    const message = validateDraft(draft);
    if (message) throw new Error(message);
    const item: Equipment = { id: draft.id.trim(), name: draft.name.trim(), location: draft.location.trim(),
      imageUri: draft.imageUri, status: draft.status, battery: Number(draft.batteryText), updatedAt: new Date().toISOString() };
    const next = this.records.filter((row: Equipment) => row.id !== item.id).map((row: Equipment) => clone(row));
    next.push(item);
    this.commit(next);
  }
  async updateStatus(id: string, status: EquipmentStatus, fail: boolean = false): Promise<void> {
    if (fail) throw new Error('模拟本地写入失败');
    const next = this.records.map((item: Equipment) => clone(item));
    const target = next.find((item: Equipment) => item.id === id);
    if (target === undefined) throw new Error('未找到指定设备');
    target.status = status;
    target.updatedAt = new Date().toISOString();
    this.commit(next);
  }
  async remove(id: string): Promise<void> {
    if (!this.records.some((item: Equipment) => item.id === id)) throw new Error('未找到指定设备');
    this.commit(this.records.filter((item: Equipment) => item.id !== id));
  }
  async verifyRollback(id: string): Promise<void> {
    const snapshot = this.records.map((item: Equipment) => clone(item));
    try {
      this.records = this.records.filter((item: Equipment) => item.id !== id);
      throw new Error('模拟第二步失败');
    } catch (error) {
      this.records = snapshot;
      throw new Error((error as Error).message);
    }
  }
}
