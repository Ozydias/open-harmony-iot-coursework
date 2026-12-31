import {
  type DashboardState,
  type Equipment,
  type EquipmentStatus,
  type Summary,
  type StatusFilter
} from "./model";

const statusText: Record<EquipmentStatus, string> = {
  online: "在线",
  offline: "离线",
  maintenance: "维护中"
};

const statusColor: Record<EquipmentStatus, string> = {
  online: "#087443",
  offline: "#B42318",
  maintenance: "#B54708"
};

export function getSummary(items: readonly Equipment[]): Summary {
  return items.reduce<Summary>(
    (summary, item) => ({
      total: summary.total + 1,
      online: summary.online + (item.status === "online" ? 1 : 0),
      offline: summary.offline + (item.status === "offline" ? 1 : 0),
      maintenance:
        summary.maintenance + (item.status === "maintenance" ? 1 : 0)
    }),
    { total: 0, online: 0, offline: 0, maintenance: 0 }
  );
}

export function getStatusText(status: EquipmentStatus): string {
  return statusText[status];
}

export function getStatusColor(status: EquipmentStatus): string {
  return statusColor[status];
}

export function getBatteryAlert(battery: number): string {
  if (!Number.isFinite(battery) || battery < 0 || battery > 100) {
    throw new RangeError("电量必须是 0–100 之间的有限数字");
  }
  if (battery < 5) return "需立即处理";
  if (battery < 20) return "低电量";
  return "电量正常";
}

export function filterEquipments(
  items: readonly Equipment[], filter: StatusFilter
): readonly Equipment[] {
  return items.filter(item => filter === "all" || item.status === filter);
}

// 在数据写入状态前验证电量与稳定 key，不接受无效或重复的设备编号。
export function validateEquipments(items: readonly Equipment[]): void {
  const ids = new Set<string>();
  for (const item of items) {
    getBatteryAlert(item.battery);
    if (item.id.trim() === "" || ids.has(item.id)) {
      throw new Error("设备 id 必须非空且唯一");
    }
    ids.add(item.id);
  }
}

export function renderEquipmentRow(item: Equipment): string {
  return [
    `${item.name} (${item.id})`,
    `位置：${item.location}`,
    `状态：${getStatusText(item.status)}`,
    `温度：${item.temperature.toFixed(1)} ℃`,
    `湿度：${item.humidity.toFixed(0)} %`,
    `电量：${item.battery} %（${getBatteryAlert(item.battery)}）`,
    `更新：${item.updatedAt}`
  ].join(" | ");
}

export function renderDashboard(state: DashboardState): string {
  if (state.loadState === "loading") {
    return "智慧农业设备卡片\n正在加载设备数据……";
  }

  if (state.loadState === "error") {
    const lines = ["智慧农业设备卡片", `加载失败：${state.errorMessage}`];
    if (state.lastRefreshAt !== undefined) {
      lines.push(`最近成功刷新：${state.lastRefreshAt}`);
      lines.push("以下数据可能已过期（上次成功刷新时的缓存）");
      lines.push(...filterEquipments(state.equipments, state.statusFilter)
        .map(renderEquipmentRow));
    }
    lines.push("可执行操作：重试");
    return lines.join("\n");
  }

  const summary = getSummary(state.equipments);
  const lines = [
    "智慧农业设备卡片",
    `设备总数：${summary.total} | 在线：${summary.online} | 离线：${summary.offline} | 维护：${summary.maintenance}`
  ];

  if (state.loadState === "idle") {
    lines.push("尚未加载数据，请点击刷新");
  } else if (state.equipments.length === 0) {
    lines.push("暂无设备");
  } else if (state.mode === "detail") {
    const visible = filterEquipments(state.equipments, state.statusFilter);
    const filterText = state.statusFilter === "all" ? "全部" : getStatusText(state.statusFilter);
    lines.push(`详情筛选：${filterText}（摘要始终统计全量设备）`);
    if (visible.length === 0) {
      lines.push("暂无匹配设备");
    } else {
      lines.push("设备详情：");
      lines.push(...visible.map(renderEquipmentRow));
    }
  } else {
    lines.push("操作：查看详情 / 刷新");
  }

  if (state.lastRefreshAt !== undefined) {
    lines.push(`最近刷新：${state.lastRefreshAt}`);
  }
  return lines.join("\n");
}
