export type EquipmentStatus = "online" | "offline" | "maintenance";

export interface Equipment {
  readonly id: string;
  readonly name: string;
  readonly location: string;
  readonly imageUri: string;
  readonly status: EquipmentStatus;
  readonly battery: number;
  readonly updatedAt: string;
}

export interface EquipmentDraft {
  readonly id: string;
  readonly name: string;
  readonly location: string;
  readonly imageUri: string;
  readonly status: EquipmentStatus;
  readonly batteryText: string;
}

export interface PageState {
  readonly keyword: string;
  readonly loading: boolean;
  readonly errorMessage: string;
  readonly items: readonly Equipment[];
  readonly lastSavedKeyword?: string;
}

export const defaultPageState: PageState = {
  keyword: "",
  loading: false,
  errorMessage: "",
  items: []
};

export const equipmentTableSchema = `
CREATE TABLE IF NOT EXISTS equipment (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  location TEXT NOT NULL,
  image_uri TEXT NOT NULL,
  status TEXT NOT NULL,
  battery INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);
`.trim();
