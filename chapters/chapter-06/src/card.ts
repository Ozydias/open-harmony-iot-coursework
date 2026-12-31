import {
  type CardAction,
  type DeviceStatus,
  type GreenhouseCardState,
  type GreenhouseSnapshot
} from "./model";
import { applyAlertRules } from "./alert";

const statusText: Record<DeviceStatus, string> = {
  online: "运行正常",
  offline: "设备离线",
  alert: "需要关注"
};

export function createCardState(
  snapshot: GreenhouseSnapshot,
  stale: boolean
): GreenhouseCardState {
  const alert = applyAlertRules(snapshot);
  const resolvedStatus = snapshot.status === "offline" ? "offline" : alert.status;
  const resolvedStatusText = resolvedStatus === "alert" && alert.reason !== undefined
    ? `${statusText[resolvedStatus]}：${alert.reason}`
    : statusText[resolvedStatus];
  return {
    title: snapshot.name,
    temperatureText: `${snapshot.temperature.toFixed(1)} ℃`,
    humidityText: `${snapshot.humidity.toFixed(0)} %`,
    lightText: `${snapshot.lightLux.toFixed(0)} lx`,
    statusText: stale ? `${resolvedStatusText}（缓存）` : resolvedStatusText,
    statusKind: resolvedStatus,
    updatedText: `更新于 ${formatTime(snapshot.updatedAt)}`,
    stale,
    actionHint: resolvedStatus === "alert"
      ? "告警：点击查看详情"
      : stale
        ? "点击查看详情或稍后刷新"
        : "点击查看详情"
  };
}

export function renderCard(
  state: GreenhouseCardState,
  dimension: "2x2" | "4x2" = "4x2"
): string {
  const lines = [
    `【${state.title}】`,
    `温度 ${state.temperatureText} | 湿度 ${state.humidityText}`
  ];
  if (dimension === "2x2") {
    lines.push(`状态 ${state.statusText}`);
    lines.push(`更新于 ${formatCompactTime(state.updatedText)}`);
  } else {
    lines.push(`光照 ${state.lightText} | 状态 ${state.statusText}`);
    lines.push(state.updatedText);
  }
  lines.push(`操作：${state.actionHint}`);
  return lines.join("\n");
}

export function getActionTarget(
  action: CardAction,
  snapshot: GreenhouseSnapshot
): Readonly<Record<string, string>> {
  if (action === "refresh") {
    return { action: "refresh", greenhouseId: snapshot.id };
  }
  return {
    action: "openDetail",
    url: "pages/EquipmentDetail",
    equipmentId: snapshot.id
  };
}

function formatTime(iso: string): string {
  const time = new Date(iso).getTime();
  return Number.isNaN(time) ? "时间未知" : iso;
}

function formatCompactTime(updatedText: string): string {
  const prefix = "更新于 ";
  if (!updatedText.startsWith(prefix)) return "时间未知";
  const iso = updatedText.slice(prefix.length);
  const compact = iso.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  return compact === null ? "时间未知" : `${compact[1]} ${compact[2]}`;
}
