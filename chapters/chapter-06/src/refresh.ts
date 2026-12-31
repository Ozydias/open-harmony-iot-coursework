import {
  type GreenhouseSnapshot,
  type RefreshResult
} from "./model";
import { createCardState } from "./card";

export interface GreenhouseDataService {
  load(id: string): Promise<unknown>;
}

export class MemoryCardCache {
  private readonly values = new Map<string, GreenhouseSnapshot>();

  read(id: string): GreenhouseSnapshot | undefined {
    const value = this.values.get(id);
    return value === undefined ? undefined : { ...value };
  }

  write(snapshot: GreenhouseSnapshot): void {
    this.values.set(snapshot.id, { ...snapshot });
  }
}

export class MockGreenhouseDataService implements GreenhouseDataService {
  constructor(
    private readonly response: unknown,
    private readonly shouldFail = false
  ) {}

  async load(id: string): Promise<unknown> {
    if (this.shouldFail) {
      throw new Error("远程数据暂不可用");
    }
    if (id !== "GH-E-01") {
      throw new Error("温室不存在");
    }
    return this.response;
  }
}

export async function refreshCard(
  greenhouseId: string,
  service: GreenhouseDataService,
  cache: MemoryCardCache
): Promise<RefreshResult> {
  try {
    const snapshot = parseSnapshot(await service.load(greenhouseId));
    if (snapshot.id !== greenhouseId) {
      throw new Error("远程数据的温室 ID 与请求不一致");
    }
    cache.write(snapshot);
    return { source: "remote", state: createCardState(snapshot, false) };
  } catch (error) {
    const cached = cache.read(greenhouseId);
    if (cached === undefined) {
      throw error;
    }
    return { source: "cache", state: createCardState(cached, true) };
  }
}

export type RefreshRequestResult =
  | { readonly accepted: true; readonly result: RefreshResult }
  | { readonly accepted: false; readonly message: string };

/** 控制用户手动刷新；每个温室独立计时，正在请求时也会拒绝重复请求。 */
export class ManualRefreshController {
  private readonly lastRefreshRequestAt = new Map<string, number>();
  private readonly inFlight = new Set<string>();

  constructor(
    private readonly minimumIntervalMs = 30_000,
    private readonly now: () => number = Date.now
  ) {
    if (!Number.isFinite(minimumIntervalMs) || minimumIntervalMs < 0) {
      throw new Error("刷新间隔必须为非负有限数");
    }
  }

  async request(
    greenhouseId: string,
    service: GreenhouseDataService,
    cache: MemoryCardCache
  ): Promise<RefreshRequestResult> {
    if (this.inFlight.has(greenhouseId)) {
      return { accepted: false, message: "正在刷新，请稍候" };
    }
    const time = this.now();
    const last = this.lastRefreshRequestAt.get(greenhouseId);
    if (last !== undefined && time - last < this.minimumIntervalMs) {
      return { accepted: false, message: "刷新过于频繁，请稍后再试" };
    }
    this.lastRefreshRequestAt.set(greenhouseId, time);
    this.inFlight.add(greenhouseId);
    try {
      return { accepted: true, result: await refreshCard(greenhouseId, service, cache) };
    } finally {
      this.inFlight.delete(greenhouseId);
    }
  }
}

export function parseSnapshot(value: unknown): GreenhouseSnapshot {
  if (typeof value !== "object" || value === null) {
    throw new Error("卡片数据不是对象");
  }
  const item = value as Record<string, unknown>;
  if (
    typeof item.id !== "string" ||
    typeof item.name !== "string" ||
    typeof item.temperature !== "number" ||
    !Number.isFinite(item.temperature) ||
    typeof item.humidity !== "number" ||
    !Number.isFinite(item.humidity) ||
    item.humidity < 0 ||
    item.humidity > 100 ||
    typeof item.lightLux !== "number" ||
    !Number.isFinite(item.lightLux) ||
    item.lightLux < 0 ||
    !isDeviceStatus(item.status) ||
    typeof item.updatedAt !== "string"
  ) {
    throw new Error("卡片数据字段不合法");
  }
  return {
    id: item.id,
    name: item.name,
    temperature: item.temperature,
    humidity: item.humidity,
    lightLux: item.lightLux,
    status: item.status,
    updatedAt: item.updatedAt
  };
}

function isDeviceStatus(value: unknown): value is GreenhouseSnapshot["status"] {
  return value === "online" || value === "offline" || value === "alert";
}
