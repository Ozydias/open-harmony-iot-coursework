// API 12+ Stage 模型迁移代码。需在目标 DevEco 工程编译验证。
import { relationalStore, preferences } from '@kit.ArkData';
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
export class EquipmentStore {
  private store: relationalStore.RdbStore | undefined = undefined;
  private prefs: preferences.Preferences | undefined = undefined;
  async open(context: common.UIAbilityContext): Promise<string> {
    this.store = await relationalStore.getRdbStore(context, { name: 'equipment.db', securityLevel: relationalStore.SecurityLevel.S1 });
    await this.store.executeSql('CREATE TABLE IF NOT EXISTS equipment (id TEXT PRIMARY KEY, name TEXT NOT NULL, location TEXT NOT NULL, image_uri TEXT NOT NULL, status TEXT NOT NULL, battery INTEGER NOT NULL CHECK(battery BETWEEN 0 AND 100), updated_at TEXT NOT NULL)');
    this.prefs = await preferences.getPreferences(context, { name: 'equipment_preferences' });
    return await this.prefs.get('last_keyword', '') as string;
  }
  private db(): relationalStore.RdbStore {
    if (this.store === undefined) throw new Error('数据库未初始化');
    return this.store;
  }
  async query(keyword: string, filter: StatusFilter): Promise<Equipment[]> {
    const rows = await this.db().query(new relationalStore.RdbPredicates('equipment'));
    const items: Equipment[] = [];
    const key = keyword.trim().toLowerCase();
    try {
      while (rows.goToNextRow()) {
        const item: Equipment = {
          id: rows.getString(rows.getColumnIndex('id')),
          name: rows.getString(rows.getColumnIndex('name')),
          location: rows.getString(rows.getColumnIndex('location')),
          imageUri: rows.getString(rows.getColumnIndex('image_uri')),
          status: rows.getString(rows.getColumnIndex('status')) as EquipmentStatus,
          battery: rows.getLong(rows.getColumnIndex('battery')),
          updatedAt: rows.getString(rows.getColumnIndex('updated_at'))
        };
        if ((filter === 'all' || item.status === filter) && `${item.name} ${item.location}`.toLowerCase().includes(key)) items.push(item);
      }
    } finally { rows.close(); }
    if (this.prefs === undefined) throw new Error('Preferences 未初始化');
    await this.prefs.put('last_keyword', keyword);
    await this.prefs.flush();
    return items;
  }
  async save(draft: EquipmentDraft): Promise<void> {
    const message = validateDraft(draft);
    if (message) throw new Error(message);
    const db = this.db();
    const values: relationalStore.ValuesBucket = {
      id: draft.id.trim(), name: draft.name.trim(), location: draft.location.trim(),
      image_uri: draft.imageUri, status: draft.status, battery: Number(draft.batteryText), updated_at: new Date().toISOString()
    };
    db.beginTransaction();
    try {
      await db.insert('equipment', values, relationalStore.ConflictResolution.ON_CONFLICT_REPLACE);
      db.commit();
    } catch (error) { db.rollBack(); throw new Error((error as Error).message); }
  }
  async updateStatus(id: string, status: EquipmentStatus, fail: boolean = false): Promise<void> {
    const db = this.db();
    db.beginTransaction();
    try {
      if (fail) throw new Error('模拟本地写入失败');
      const values: relationalStore.ValuesBucket = { status: status, updated_at: new Date().toISOString() };
      const count = await db.update(values, new relationalStore.RdbPredicates('equipment').equalTo('id', id));
      if (count !== 1) throw new Error('未找到指定设备');
      db.commit();
    } catch (error) { db.rollBack(); throw new Error((error as Error).message); }
  }
  async remove(id: string): Promise<void> {
    const count = await this.db().delete(new relationalStore.RdbPredicates('equipment').equalTo('id', id));
    if (count !== 1) throw new Error('未找到指定设备');
  }
  async verifyRollback(id: string): Promise<void> {
    const db = this.db();
    db.beginTransaction();
    try {
      await db.delete(new relationalStore.RdbPredicates('equipment').equalTo('id', id));
      throw new Error('模拟第二步失败');
    } catch (error) { db.rollBack(); throw new Error((error as Error).message); }
  }
}

