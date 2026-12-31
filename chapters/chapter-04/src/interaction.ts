import {
  type Equipment,
  type EquipmentDraft,
  type EquipmentStatus,
  type PageState
} from "./model";
import { EquipmentRepository, type Preferences } from "./local-store";

const statusText: Record<EquipmentStatus, string> = {
  online: "在线",
  offline: "离线",
  maintenance: "维护中"
};

export function validateDraft(draft: EquipmentDraft): string[] {
  const errors: string[] = [];
  if (!/^[A-Z]{2}-[A-Z]-\d{2}$/.test(draft.id.trim())) {
    errors.push("设备编号格式应为“GH-E-01”");
  }
  if (draft.name.trim().length < 2 || draft.name.trim().length > 30) {
    errors.push("设备名称长度应为 2–30 个字符");
  }
  if (draft.location.trim().length === 0 || draft.location.trim().length > 60) {
    errors.push("设备位置长度应为 1–60 个字符");
  }
  if (!isSafeImageUri(draft.imageUri)) {
    errors.push("图片地址必须是本地资源标识或 HTTPS 地址");
  }
  const battery = Number(draft.batteryText);
  if (!/^\d{1,3}$/.test(draft.batteryText.trim()) || !Number.isInteger(battery) || battery < 0 || battery > 100) {
    errors.push("电量必须是 0–100 的整数");
  }
  if (!["online", "offline", "maintenance"].includes(draft.status)) {
    errors.push("设备状态必须为在线、离线或维护中");
  }
  return errors;
}

export function toEquipment(draft: EquipmentDraft, updatedAt: string): Equipment {
  const errors = validateDraft(draft);
  if (errors.length > 0) {
    throw new Error(errors.join("；"));
  }
  return {
    id: draft.id.trim(),
    name: draft.name.trim(),
    location: draft.location.trim(),
    imageUri: draft.imageUri.trim(),
    status: draft.status,
    battery: Number(draft.batteryText),
    updatedAt
  };
}

export function isSafeImageUri(uri: string): boolean {
  const normalized = uri.trim();
  if (/^\$r\(['"]app\.media\.[A-Za-z_][A-Za-z0-9_]*['"]\)$/.test(normalized)) return true;
  try {
    const url = new URL(normalized);
    return url.protocol === "https:" && url.hostname.length > 0 && !url.username && !url.password;
  } catch { return false; }
}

export function saveDraft(
  repository: EquipmentRepository,
  draft: EquipmentDraft,
  updatedAt: string
): Equipment {
  const item = toEquipment(draft, updatedAt);
  repository.upsert(item);
  return item;
}

export function loadPage(
  repository: EquipmentRepository,
  preferences: Preferences,
  keywordInput?: string
): PageState {
  const keyword =
    keywordInput === undefined
      ? preferences.getString("last_keyword", "")
      : keywordInput;
  preferences.putString("last_keyword", keyword);
  return {
    keyword,
    loading: false,
    errorMessage: "",
    items: repository.queryByKeyword(keyword),
    lastSavedKeyword: keyword
  };
}

export function setEquipmentStatus(
  repository: EquipmentRepository,
  id: string,
  status: EquipmentStatus,
  updatedAt: string
): Equipment {
  if (!["online", "offline", "maintenance"].includes(status)) throw new Error("非法设备状态");
  const current = repository.findById(id);
  if (current === undefined) {
    throw new Error("未找到指定设备");
  }
  const next = { ...current, status, updatedAt };
  repository.upsert(next);
  return next;
}

export function renderEquipmentCard(item: Equipment): string {
  return [
    `图片：${item.imageUri}`,
    `${item.name}（${item.id}）`,
    `位置：${item.location}`,
    `状态：${statusText[item.status]}`,
    `电量：${item.battery}%`,
    `更新时间：${item.updatedAt}`
  ].join(" | ");
}
