import { type Equipment, type EquipmentStatus, type RealtimeMessage } from "./model";
import { isValidEquipmentId } from "./router";

export interface RemoteTransport {
  request(path: string): Promise<unknown>;
}

export class MockTransport implements RemoteTransport {
  constructor(private readonly payload: unknown) {}

  async request(path: string): Promise<unknown> {
    if (path !== "/api/equipments") {
      throw new Error("请求路径不存在");
    }
    return this.payload;
  }
}

export async function fetchEquipments(
  transport: RemoteTransport
): Promise<Equipment[]> {
  const payload = await transport.request("/api/equipments");
  return parseEquipmentResponse(payload);
}

export function parseEquipmentResponse(value: unknown): Equipment[] {
  if (typeof value !== "object" || value === null) {
    throw new Error("远程响应不是对象");
  }
  const response = value as Record<string, unknown>;
  if (response.code !== 0 || !Array.isArray(response.data)) {
    throw new Error("远程响应状态异常");
  }
  return response.data.map(parseEquipment);
}

export function parseRealtimeMessage(value: unknown): RealtimeMessage {
  if (typeof value !== "object" || value === null) {
    throw new Error("实时消息不是对象");
  }
  const message = value as Record<string, unknown>;
  if (
    message.type !== "equipmentChanged" ||
    typeof message.sequence !== "number" ||
    !Number.isSafeInteger(message.sequence) || message.sequence < 0
  ) {
    throw new Error("实时消息格式不合法");
  }
  return {
    type: "equipmentChanged",
    sequence: message.sequence,
    equipment: parseEquipment(message.equipment)
  };
}

function parseEquipment(value: unknown): Equipment {
  if (typeof value !== "object" || value === null) {
    throw new Error("设备记录不是对象");
  }
  const item = value as Record<string, unknown>;
  if (
    !isValidEquipmentId(item.id) ||
    typeof item.name !== "string" ||
    item.name.trim().length === 0 ||
    !isEquipmentStatus(item.status) ||
    typeof item.temperature !== "number" ||
    !Number.isFinite(item.temperature) ||
    typeof item.humidity !== "number" ||
    !Number.isFinite(item.humidity) ||
    item.humidity < 0 ||
    item.humidity > 100 ||
    typeof item.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(item.updatedAt))
  ) {
    throw new Error("设备记录字段不合法");
  }
  return {
    id: item.id,
    name: item.name,
    status: item.status,
    temperature: item.temperature,
    humidity: item.humidity,
    updatedAt: item.updatedAt
  };
}

function isEquipmentStatus(value: unknown): value is EquipmentStatus {
  return value === "online" || value === "offline" || value === "maintenance";
}
