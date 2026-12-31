import { type DeviceStatus, type GreenhouseSnapshot } from "./model";

// 课堂演示阈值，实际部署应按作物和传感器要求设置。
export function applyAlertRules(snapshot: GreenhouseSnapshot): {
  status: DeviceStatus;
  reason?: string;
} {
  if (snapshot.status === "offline") return { status: "offline" };
  const reasons: string[] = [];
  if (snapshot.temperature < 10 || snapshot.temperature > 35) reasons.push("温度异常");
  if (snapshot.humidity < 40 || snapshot.humidity > 80) reasons.push("湿度异常");
  if (reasons.length > 0) return { status: "alert", reason: reasons.join("、") };
  return { status: snapshot.status };
}
