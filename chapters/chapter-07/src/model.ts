export type EquipmentStatus = "online" | "offline" | "maintenance";

export interface CloudProjectConfig {
  readonly projectId: string;
  readonly appId: string;
  readonly packageName: string;
  readonly environment: "development" | "test" | "production";
}

export interface EquipmentCloudRecord {
  readonly id: string;
  readonly greenhouseId: string;
  readonly name: string;
  readonly status: EquipmentStatus;
  readonly temperature: number;
  readonly humidity: number;
  readonly updatedAt: string;
}

export interface EquipmentCardItem {
  readonly id: string;
  readonly title: string;
  readonly statusText: string;
  readonly temperatureText: string;
  readonly humidityText: string;
  readonly updatedText: string;
}

export interface CardViewState {
  readonly loadState: "idle" | "loading" | "success" | "empty" | "error";
  readonly items: readonly EquipmentCardItem[];
  readonly errorMessage: string;
  readonly lastSyncAt?: string;
  readonly source?: "cache" | "cloud";
  readonly isStale?: boolean;
}

export interface EquipmentChangedEvent {
  readonly type: "equipmentChanged";
  readonly record: EquipmentCloudRecord;
  readonly eventId?: string;
}

export const projectConfig: CloudProjectConfig = {
  projectId: "agri-training-dev",
  appId: "app-agri-training",
  packageName: "com.example.agriculturemetaservice",
  environment: "development"
};

export const cloudRecords: readonly EquipmentCloudRecord[] = [
  {
    id: "GH-E-01-TEMP",
    greenhouseId: "GH-E-01",
    name: "东区一号大棚温度传感器",
    status: "online",
    temperature: 26.4,
    humidity: 68,
    updatedAt: "2026-09-20T18:00:00+08:00"
  },
  {
    id: "GH-E-01-SOIL",
    greenhouseId: "GH-E-01",
    name: "东区一号大棚土壤传感器",
    status: "maintenance",
    temperature: 25.7,
    humidity: 71,
    updatedAt: "2026-09-20T17:58:00+08:00"
  },
  {
    id: "GH-W-01-TEMP",
    greenhouseId: "GH-W-01",
    name: "西区一号大棚温度传感器",
    status: "offline",
    temperature: 0,
    humidity: 0,
    updatedAt: "2026-09-20T17:40:00+08:00"
  }
];
