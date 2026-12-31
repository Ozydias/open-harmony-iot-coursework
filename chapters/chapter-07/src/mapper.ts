import {
  type CardViewState,
  type EquipmentCardItem,
  type EquipmentCloudRecord
} from "./model";

export function toCardItem(record: EquipmentCloudRecord): EquipmentCardItem {
  return {
    id: record.id,
    title: record.name,
    statusText: statusText(record.status),
    temperatureText: `${record.temperature.toFixed(1)} ℃`,
    humidityText: `${record.humidity.toFixed(0)} %`,
    updatedText: `更新于 ${record.updatedAt}`
  };
}

export function toCardState(
  records: readonly EquipmentCloudRecord[],
  syncedAt: string
): CardViewState {
  return {
    loadState: records.length === 0 ? "empty" : "success",
    items: records.map(toCardItem),
    errorMessage: "",
    lastSyncAt: syncedAt
  };
}

export function renderCard(state: CardViewState): string {
  if (state.loadState === "loading") {
    return "农业设备卡片\n正在查询云端数据……";
  }
  if (state.loadState === "error") {
    const cached = state.isStale ? state.items.map(item => `${item.title} | ${item.statusText} | ${item.temperatureText} | ${item.humidityText}`).join("\n") : "";
    return `农业设备卡片\n加载失败：${state.errorMessage}${cached ? `\n${cached}\n缓存同步时间：${state.lastSyncAt}` : ""}`;
  }
  if (state.loadState === "empty") {
    return "农业设备卡片\n当前大棚暂无设备数据";
  }
  return [
    "农业设备卡片",
    ...state.items.map(
      (item) =>
        `${item.title} | ${item.statusText} | ${item.temperatureText} | ${item.humidityText}`
    ),
    `同步时间：${state.lastSyncAt ?? "未知"}`
  ].join("\n");
}

function statusText(status: EquipmentCloudRecord["status"]): string {
  switch (status) {
    case "online":
      return "在线";
    case "offline":
      return "离线";
    case "maintenance":
      return "维护中";
  }
}
