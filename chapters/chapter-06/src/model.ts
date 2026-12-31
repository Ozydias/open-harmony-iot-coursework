export type DeviceStatus = "online" | "offline" | "alert";
export type CardAction = "openDetail" | "refresh";
export type CardDimension = "2x2" | "4x2";

export interface FeatureAbilityConfig {
  readonly name: string;
  readonly type: "form";
  readonly srcEntry: string;
  readonly deviceTypes: readonly ("phone" | "tablet")[];
}

export interface CardConfig {
  readonly name: string;
  readonly description: string;
  readonly dimensions: readonly CardDimension[];
  readonly updateDurationMinutes: number;
  readonly abilityName: string;
}

export interface GreenhouseSnapshot {
  readonly id: string;
  readonly name: string;
  readonly temperature: number;
  readonly humidity: number;
  readonly lightLux: number;
  readonly status: DeviceStatus;
  readonly updatedAt: string;
}

export interface GreenhouseCardState {
  readonly title: string;
  readonly temperatureText: string;
  readonly humidityText: string;
  readonly lightText: string;
  readonly statusText: string;
  readonly statusKind: DeviceStatus;
  readonly updatedText: string;
  readonly stale: boolean;
  readonly actionHint: string;
}

export interface RefreshResult {
  readonly source: "remote" | "cache";
  readonly state: GreenhouseCardState;
}

export const demoAbilityConfig: FeatureAbilityConfig = {
  name: "GreenhouseFormExtension",
  type: "form",
  srcEntry: "./ets/entryformability/GreenhouseFormExtension.ets",
  deviceTypes: ["phone", "tablet"]
};

export const demoCardConfig: CardConfig = {
  name: "greenhouse_card",
  description: "温室环境监测卡片",
  dimensions: ["2x2", "4x2"],
  updateDurationMinutes: 30,
  abilityName: "GreenhouseFormExtension"
};

export const demoSnapshot: GreenhouseSnapshot = {
  id: "GH-E-01",
  name: "东区一号大棚",
  temperature: 26.4,
  humidity: 68,
  lightLux: 12800,
  status: "online",
  updatedAt: "2026-09-20T17:00:00+08:00"
};
