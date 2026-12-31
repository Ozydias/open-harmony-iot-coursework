import {
  type DashboardState,
  type Equipment,
  type LoadState,
  type ViewMode,
  type StatusFilter
} from "./model";
import { validateEquipments } from "./binding";

export type DashboardAction =
  | { readonly type: "toggleMode" }
  | { readonly type: "setStatusFilter"; readonly filter: StatusFilter }
  | { readonly type: "startLoad" }
  | {
      readonly type: "loadSuccess";
      readonly equipments: readonly Equipment[];
      readonly refreshedAt: string;
    }
  | { readonly type: "loadFailure"; readonly message: string }
  | { readonly type: "retry" };

export function reduceDashboard(
  state: DashboardState,
  action: DashboardAction
): DashboardState {
  switch (action.type) {
    case "toggleMode": {
      const mode: ViewMode =
        state.mode === "summary" ? "detail" : "summary";
      return { ...state, mode };
    }
    case "startLoad":
    case "retry":
      if (state.loadState === "loading") return state;
      return { ...state, loadState: "loading", errorMessage: "" };
    case "setStatusFilter":
      return { ...state, statusFilter: action.filter };
    case "loadSuccess": {
      validateEquipments(action.equipments);
      return {
        ...state,
        loadState: "success",
        equipments: action.equipments.map(item => ({ ...item })),
        errorMessage: "",
        lastRefreshAt: action.refreshedAt
      };
    }
    case "loadFailure":
      return {
        ...state,
        loadState: "error",
        errorMessage: action.message
      };
    default:
      return assertNever(action);
  }
}

export function asLoadState(state: DashboardState): LoadState {
  return state.loadState;
}

function assertNever(value: never): never {
  throw new Error(`未处理的动作：${String(value)}`);
}
