import {
  type Equipment,
  type ListPageState,
  type RealtimeMessage
} from "./model";

export function startRefresh(state: ListPageState): ListPageState {
  if (state.loadState === "loading") {
    return state;
  }
  return { ...state, loadState: "loading", errorMessage: "" };
}

export function refreshSucceeded(
  state: ListPageState,
  items: readonly Equipment[],
  refreshedAt: string
): ListPageState {
  return {
    ...state,
    loadState: "success",
    items: [...items],
    errorMessage: "",
    lastRefreshAt: refreshedAt
  };
}

export function refreshFailed(
  state: ListPageState,
  error: unknown
): ListPageState {
  const errorMessage =
    error instanceof Error ? error.message : "设备数据加载失败";
  return { ...state, loadState: "error", errorMessage };
}

export function setPageVisible(
  state: ListPageState,
  pageVisible: boolean
): ListPageState {
  return { ...state, pageVisible };
}

export function shouldPoll(state: ListPageState): boolean {
  return state.pageVisible && state.loadState !== "loading";
}

export function applyRealtimeMessage(
  state: ListPageState,
  message: RealtimeMessage
): ListPageState {
  if (message.sequence <= state.lastSequence) {
    return state;
  }

  const found = state.items.some((item) => item.id === message.equipment.id);
  const items = found
    ? state.items.map((item) =>
        item.id === message.equipment.id ? message.equipment : item
      )
    : [...state.items, message.equipment];

  return {
    ...state,
    items,
    lastSequence: message.sequence
  };
}

export function renderListState(state: ListPageState): string {
  if (state.loadState === "loading") {
    return `正在加载远程设备数据……${state.items.length ? `；展示缓存数据，可能已过期；最近刷新：${state.lastRefreshAt}` : ""}`;
  }
  if (state.loadState === "error") {
    return `加载失败：${state.errorMessage}；可执行操作：重试${state.items.length ? `；展示缓存数据，可能已过期；最近刷新：${state.lastRefreshAt}` : ""}`;
  }
  if (state.items.length === 0) {
    return "暂无设备";
  }
  return `最近刷新：${state.lastRefreshAt ?? "尚未刷新"}\n` + state.items
    .map(
      (item) =>
        `${item.name} | ${item.status} | ${item.temperature.toFixed(1)} ℃ | ${item.humidity}%`
    )
    .join("\n");
}
