import {
  type ControlCommand,
  type SensorReading
} from "./model";

export function validateReading(reading: SensorReading): string[] {
  const errors: string[] = [];
  if ((typeof reading.deviceId !== "string" || reading.deviceId.trim().length === 0)) errors.push("deviceId 不能为空");
  if ((typeof reading.greenhouseId !== "string" || reading.greenhouseId.trim().length === 0)) errors.push("greenhouseId 不能为空");
  if (!Number.isFinite(reading.temperature) || reading.temperature < -20 || reading.temperature > 60) {
    errors.push("temperature 超出 -20～60℃ 范围");
  }
  if (!Number.isFinite(reading.humidity) || reading.humidity < 0 || reading.humidity > 100) {
    errors.push("humidity 超出 0～100% 范围");
  }
  if (!Number.isFinite(reading.soilMoisture) || reading.soilMoisture < 0 || reading.soilMoisture > 100) {
    errors.push("soilMoisture 超出 0～100% 范围");
  }
  if (reading.source !== "simulated" && reading.source !== "device") {
    errors.push("source 不受支持");
  }
  return errors;
}

export function validateCommand(command: ControlCommand): string[] {
  const errors: string[] = [];
  if (!/^[A-Z0-9-]{6,40}$/.test(command.commandId)) {
    errors.push("commandId 格式不合法");
  }
  if ((typeof command.deviceId !== "string" || command.deviceId.trim().length === 0)) errors.push("deviceId 不能为空");
  if (typeof command.requestedAt !== "string" || !Number.isFinite(Date.parse(command.requestedAt))) errors.push("requestedAt 必须是有效时间");
  if (command.command !== "startIrrigation" && command.command !== "stopIrrigation") {
    errors.push("不支持的控制指令");
  }
  if (
    command.durationSeconds !== undefined &&
    (!Number.isInteger(command.durationSeconds) ||
      command.durationSeconds < 1 ||
      command.durationSeconds > 3600)
  ) {
    errors.push("durationSeconds 必须为 1～3600 秒整数");
  }
  return errors;
}
