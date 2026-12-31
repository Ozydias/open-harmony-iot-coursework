export type EquipmentStatus = "online" | "offline" | "maintenance";
export type ViewMode = "summary" | "detail";
export type LoadState = "idle" | "loading" | "success" | "error";
export type StatusFilter = EquipmentStatus | "all";

export interface Equipment {
  readonly id: string;
  readonly name: string;
  readonly location: string;
  readonly status: EquipmentStatus;
  readonly temperature: number;
  readonly humidity: number;
  readonly updatedAt: string;
  readonly battery: number;
}

export interface DashboardState {
  readonly mode: ViewMode;
  readonly loadState: LoadState;
  readonly equipments: readonly Equipment[];
  readonly errorMessage: string;
  readonly statusFilter: StatusFilter;
  readonly lastRefreshAt?: string;
}

export interface Summary {
  readonly total: number;
  readonly online: number;
  readonly offline: number;
  readonly maintenance: number;
}

export const demoEquipments: readonly Equipment[] = [
  {
    id: "GH-E-01",
    name: "东区一号大棚",
    location: "东区 1 号田",
    status: "online",
    temperature: 26.4,
    humidity: 68,
    updatedAt: "2026-09-20T09:30:00+08:00",
    battery: 68
  },
  {
    id: "GH-E-02",
    name: "东区二号大棚",
    location: "东区 2 号田",
    status: "maintenance",
    temperature: 24.8,
    humidity: 72,
    updatedAt: "2026-09-20T09:28:00+08:00",
    battery: 15
  },
  {
    id: "GH-W-01",
    name: "西区一号大棚",
    location: "西区 1 号田",
    status: "offline",
    temperature: 0,
    humidity: 0,
    updatedAt: "2026-09-20T09:10:00+08:00",
    battery: 4
  }
];

export const initialDashboardState: DashboardState = {
  mode: "summary",
  loadState: "idle",
  equipments: [],
  errorMessage: "",
  statusFilter: "all"
};
