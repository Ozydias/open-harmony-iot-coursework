import {
  type CardViewState,
  type EquipmentChangedEvent
} from "./model";
import { assertCloudRecord, type CloudDbClient } from "./cloud-db";
import { toCardItem, toCardState } from "./mapper";

export async function loadEquipmentCard(
  client: CloudDbClient,
  greenhouseId: string,
  syncedAt: string
): Promise<CardViewState> {
  const records = await client.query(greenhouseId, { limit: 20 });
  return toCardState(records.map(assertCloudRecord), syncedAt);
}

export function applyCloudEvent(
  state: CardViewState,
  event: EquipmentChangedEvent
): CardViewState {
  const record = assertCloudRecord(event.record);
  const item = toCardItem(record);
  const found = state.items.some((current) => current.id === record.id);
  const items = found
    ? state.items.map((current) => current.id === record.id ? item : current)
    : [...state.items, item];
  return { loadState: "success", items, errorMessage: "", lastSyncAt: record.updatedAt };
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
