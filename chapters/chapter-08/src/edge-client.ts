import {
  type CommandResult,
  type ControlCommand,
  type EdgeViewState,
  type FunctionResponse,
  type SensorReading,
  type AuthContext
} from "./model";
import {
  processControlCommand,
  reportSensorData
} from "./cloud-functions";
import { MockCloudDatabase } from "./database";

export async function callReportFunction(
  database: MockCloudDatabase,
  reading: SensorReading,
  context?: AuthContext
): Promise<FunctionResponse<ReturnType<MockCloudDatabase["getDevice"]>>> {
  return reportSensorData(database, reading, context);
}

export async function callControlFunction(
  database: MockCloudDatabase,
  command: ControlCommand,
  context?: AuthContext
): Promise<FunctionResponse<CommandResult>> {
  return processControlCommand(database, command, context);
}

export function applyFunctionResult(
  state: EdgeViewState,
  response: FunctionResponse<CommandResult | ReturnType<MockCloudDatabase["getDevice"]>>
): EdgeViewState {
  if (response.code !== 0 || response.data === undefined) {
    return { ...state, loading: false, errorMessage: response.message };
  }
  if ("commandId" in response.data) {
    return {
      ...state,
      loading: false,
      errorMessage: "",
      device: state.device && state.device.version > response.data.device.version ? state.device : response.data.device,
      lastCommand: response.data
    };
  }
  return {
    ...state,
    loading: false,
    errorMessage: "",
    device: response.data
  };
}

export class TransportError extends Error {
  constructor(readonly kind: "TIMEOUT" | "NETWORK" | "OTHER", message: string) { super(message); }
}

export interface RetryOptions {
  readonly maxAttempts?: number;
  readonly baseDelayMs?: number;
  readonly sleep?: (delayMs: number) => Promise<void>;
}

export async function callWithRetry<T>(invoke: () => Promise<FunctionResponse<T>>, options: RetryOptions = {}): Promise<FunctionResponse<T>> {
  const attempts = options.maxAttempts ?? 3;
  const delay = options.baseDelayMs ?? 100;
  if (!Number.isInteger(attempts) || attempts < 1 || attempts > 5 || !Number.isFinite(delay) || delay < 0 || delay > 10000) throw new Error("重试配置不合法");
  const sleep = options.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
  for (let attempt = 1; ; attempt++) {
    try {
      // Business errors (including 401/403/400/409) are returned immediately.
      return await invoke();
    } catch (error) {
      if (!(error instanceof TransportError) || error.kind === "OTHER" || attempt >= attempts) throw error;
      await sleep(delay * 2 ** (attempt - 1));
    }
  }
}
