import {
  type CardViewState,
  type EquipmentChangedEvent,
  type EquipmentCloudRecord
} from "./model";
import { assertCloudRecord, type CloudDbClient } from "./cloud-db";
import { toCardState } from "./mapper";

export async function loadEquipmentCard(
  client: CloudDbClient,
  greenhouseId: string,
  syncedAt: string
): Promise<CardViewState> {
  const records = await client.query(greenhouseId, { limit: 20 });
  return toCardState(records, syncedAt);
}

export function applyCloudEvent(
  state: CardViewState,
  event: EquipmentChangedEvent
): CardViewState {
  const record = assertCloudRecord(event.record);
  const current = state.items.filter((item) => item.id !== record.id);
  const nextRecords: EquipmentCloudRecord[] = [
    ...current.map((item) => ({
      id: item.id,
      greenhouseId: "",
      name: item.title,
      status: "online" as const,
      temperature: Number.parseFloat(item.temperatureText),
      humidity: Number.parseFloat(item.humidityText),
      updatedAt: item.updatedText.replace("更新于 ", "")
    })),
    record
  ];
  return toCardState(nextRecords, record.updatedAt);
}

export function startLoading(state: CardViewState): CardViewState {
  return { ...state, loadState: "loading", errorMessage: "" };
}

export function failLoading(
  state: CardViewState,
  error: unknown
): CardViewState {
  return {
    ...state,
    loadState: "error",
    errorMessage: error instanceof Error ? error.message : "云端查询失败"
  };
}
