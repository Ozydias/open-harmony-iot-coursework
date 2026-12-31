export type DeviceStatus = "online" | "offline" | "maintenance";
export type CommandName = "startIrrigation" | "stopIrrigation";
export type CommandStatus = "accepted" | "replayed" | "rejected";
export type DataSource = "simulated" | "device";
export type Role = "viewer" | "operator" | "admin";
// In production this context comes from verified authentication, never the request body.
export interface AuthContext { readonly userId: string; readonly role: Role; }
export const demoOperator: AuthContext = { userId: "lab-operator", role: "operator" };
export type ExecutionState = "commandAccepted" | "deviceExecuting" | "deviceSucceeded" | "deviceFailed";
export interface AuditEntry {
  readonly commandId: string;
  readonly userId: string;
  readonly deviceId: string;
  readonly command: string;
  readonly result: string;
  readonly time: string;
  readonly reason: string;
}
export interface ControlJob {
  readonly command: ControlCommand;
  readonly userId: string;
  readonly fingerprint: string;
  readonly active: boolean;
  readonly deadlineMs: number | null;
}
export interface DeviceFeedback {
  readonly commandId: string;
  readonly state: Exclude<ExecutionState, "commandAccepted">;
  readonly actualIrrigationOn: boolean;
  readonly reason?: string;
}

export interface SensorReading {
  readonly deviceId: string;
  readonly greenhouseId: string;
  readonly temperature: number;
  readonly humidity: number;
  readonly soilMoisture: number;
  readonly source: DataSource;
  readonly collectedAt: string;
}

export interface SensorAlert {
  readonly deviceId: string;
  readonly collectedAt: string;
  readonly type: "highTemperature" | "lowSoilMoisture";
  readonly value: number;
  readonly source: DataSource;
}

export interface DeviceRecord {
  readonly deviceId: string;
  readonly greenhouseId: string;
  readonly status: DeviceStatus;
  readonly irrigationOn: boolean;
  readonly physicalIrrigationOn?: boolean;
  readonly irrigationLimitSeconds?: number;
  readonly temperature: number;
  readonly humidity: number;
  readonly soilMoisture: number;
  readonly updatedAt: string;
  readonly version: number;
}

export interface ControlCommand {
  readonly commandId: string;
  readonly deviceId: string;
  readonly command: CommandName;
  readonly durationSeconds?: number;
  readonly requestedAt: string;
}

export interface CommandResult {
  readonly commandId: string;
  readonly status: CommandStatus;
  readonly device: DeviceRecord;
  readonly message: string;
  readonly executionState: ExecutionState;
}

export interface FunctionResponse<T> {
  readonly code: number;
  readonly message: string;
  readonly data?: T;
}

export interface EdgeViewState {
  readonly loading: boolean;
  readonly errorMessage: string;
  readonly device?: DeviceRecord;
  readonly lastCommand?: CommandResult;
}

export const initialDevice: DeviceRecord = {
  deviceId: "GH-E-01-PUMP",
  greenhouseId: "GH-E-01",
  status: "online",
  irrigationOn: false,
  physicalIrrigationOn: false,
  irrigationLimitSeconds: 3600,
  temperature: 26.4,
  humidity: 68,
  soilMoisture: 41,
  updatedAt: "2026-09-20T19:00:00+08:00",
  version: 1
};

export const initialViewState: EdgeViewState = {
  loading: false,
  errorMessage: "",
  device: initialDevice
};
