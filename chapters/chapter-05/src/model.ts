export type EquipmentStatus = "online" | "offline" | "maintenance";
export type PageName = "EquipmentList" | "EquipmentDetail";
export type LoadState = "idle" | "loading" | "success" | "error";

export interface Equipment {
  readonly id: string;
  readonly name: string;
  readonly status: EquipmentStatus;
  readonly temperature: number;
  readonly humidity: number;
  readonly updatedAt: string;
}

export interface RouteEntry {
  readonly page: PageName;
  readonly params: Readonly<Record<string, unknown>>;
}

export interface PageResult {
  readonly updated: boolean;
  readonly equipmentId?: string;
}

export interface ListPageState {
  readonly loadState: LoadState;
  readonly items: readonly Equipment[];
  readonly errorMessage: string;
  readonly pageVisible: boolean;
  readonly lastSequence: number;
  readonly lastRefreshAt?: string;
}

export interface RealtimeMessage {
  readonly type: "equipmentChanged";
  readonly sequence: number;
  readonly equipment: Equipment;
}

export const initialListPageState: ListPageState = {
  loadState: "idle",
  items: [],
  errorMessage: "",
  pageVisible: true,
  lastSequence: 0
};

export const remotePayload = {
  code: 0,
  message: "ok",
  data: [
    {
      id: "GH-E-01",
      name: "东区一号大棚",
      status: "online",
      temperature: 26.4,
      humidity: 68,
      updatedAt: "2026-09-20T16:00:00+08:00"
    },
    {
      id: "GH-W-01",
      name: "西区一号大棚",
      status: "offline",
      temperature: 0,
      humidity: 0,
      updatedAt: "2026-09-20T15:58:00+08:00"
    }
  ]
};
