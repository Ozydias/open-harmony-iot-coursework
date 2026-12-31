import { MockCloudDatabase } from "./database";
import { type AuthContext, type ControlCommand, type CommandResult, type DeviceFeedback,
  type DeviceRecord, type FunctionResponse } from "./model";
import { validateCommand } from "./validation";

export function authenticated(context?: AuthContext): context is AuthContext {
  return context !== undefined && typeof context.userId === "string" && context.userId.trim() !== "" &&
    ["viewer", "operator", "admin"].includes(context.role);
}
function audit(db: MockCloudDatabase, command: ControlCommand, userId: string, result: string, reason = ""): void {
  // Whitelist fields. Never copy tokens, headers, or arbitrary feedback into the audit log.
  db.appendAudit({ commandId: command.commandId, userId, deviceId: command.deviceId,
    command: command.command, result, reason, time: new Date(db.now()).toISOString() });
}
function fingerprint(command: ControlCommand): string {
  return JSON.stringify([command.deviceId, command.command, command.durationSeconds ?? null, command.requestedAt]);
}

export async function readDevice(db: MockCloudDatabase, id: string, context?: AuthContext): Promise<FunctionResponse<DeviceRecord>> {
  if (!authenticated(context)) return { code: 401, message: "请先认证" };
  const device = db.getDevice(id);
  return device ? { code: 0, message: "查询成功", data: device } : { code: 404, message: "设备不存在" };
}

export async function updateDeviceConfiguration(db: MockCloudDatabase, id: string, limit: number, context?: AuthContext): Promise<FunctionResponse<DeviceRecord>> {
  const command: ControlCommand = { commandId: "CONFIG", deviceId: id, command: "stopIrrigation", requestedAt: new Date(db.now()).toISOString() };
  const finish = (code: number, message: string, data?: DeviceRecord): FunctionResponse<DeviceRecord> => {
    db.appendAudit({ commandId: command.commandId, deviceId: id, userId: context?.userId ?? "anonymous",
      command: "updateConfiguration", result: String(code), reason: code === 0 ? "" : message, time: command.requestedAt });
    return data ? { code, message, data } : { code, message };
  };
  if (!authenticated(context)) return finish(401, "请先认证");
  if (context.role !== "admin") return finish(403, "只有管理员可以修改配置");
  if (!Number.isInteger(limit) || limit < 1 || limit > 3600) return finish(400, "时长上限必须为 1～3600 秒整数");
  const current = db.getDevice(id);
  if (!current) return finish(404, "设备不存在");
  const next = { ...current, irrigationLimitSeconds: limit, version: current.version + 1, updatedAt: command.requestedAt };
  db.updateDevice(next);
  return finish(0, "配置已更新", next);
}

export async function processControlCommand(db: MockCloudDatabase, command: ControlCommand, context?: AuthContext): Promise<FunctionResponse<CommandResult>> {
  const reject = (code: number, message: string): FunctionResponse<CommandResult> => {
    audit(db, command, context?.userId ?? "anonymous", String(code), message);
    return { code, message };
  };
  if (!authenticated(context)) return reject(401, "请先认证");
  if (context.role === "viewer") return reject(403, "查看者不能控制设备");
  const errors = validateCommand(command);
  if (errors.length) return reject(400, errors.join("；"));
  const previous = db.getCommandResult(command.commandId);
  if (previous) {
    const job = db.getJob(command.commandId);
    if (job?.userId !== context.userId || job.fingerprint !== fingerprint(command)) return reject(409, "commandId 已被其他请求使用");
    audit(db, command, context.userId, "replayed");
    return { code: 0, message: "重复指令，返回已有结果", data: { ...previous, status: "replayed" } };
  }
  const current = db.getDevice(command.deviceId);
  if (!current) return reject(404, "设备不存在");
  if (current.status !== "online") return reject(409, current.status === "offline" ? "设备离线，拒绝执行控制指令" : "设备维护中");
  if (command.command === "startIrrigation" && (command.durationSeconds ?? 60) > (current.irrigationLimitSeconds ?? 3600)) return reject(400, "超过设备配置的时长上限");
  if (command.command === "startIrrigation" && current.physicalIrrigationOn === true) return reject(409, "设备仍在运行，请先停止");
  const active = db.getJobs().filter(job => job.active && job.command.deviceId === command.deviceId);
  if (command.command === "startIrrigation" && active.length) return reject(409, "设备已有未完成指令");
  // A new stop supersedes an older request; late feedback must not restart irrigation.
  for (const job of active) {
    const old = db.getCommandResult(job.command.commandId)!;
    db.saveJob({ ...job, active: false, deadlineMs: null });
    db.saveCommandResult({ ...old, executionState: "deviceFailed", message: "已被停止指令替代" });
    audit(db, job.command, "system", "deviceFailed", "superseded");
  }
  const next = { ...current, irrigationOn: command.command === "startIrrigation",
    updatedAt: new Date(db.now()).toISOString(), version: current.version + 1 };
  db.updateDevice(next);
  const result: CommandResult = { commandId: command.commandId, status: "accepted", executionState: "commandAccepted",
    device: next, message: "云端已接受，等待设备回报" };
  db.saveCommandResult(result);
  // Persist an explicit whitelist rather than the raw request object.
  const saved: ControlCommand = { commandId: command.commandId, deviceId: command.deviceId, command: command.command,
    requestedAt: command.requestedAt, ...(command.durationSeconds === undefined ? {} : { durationSeconds: command.durationSeconds }) };
  db.saveJob({ command: saved, userId: context.userId, fingerprint: fingerprint(command), active: true, deadlineMs: null });
  audit(db, command, context.userId, "accepted");
  return { code: 0, message: result.message, data: result };
}

// deviceId represents identity verified by the simulated device gateway, not a body field.
export async function confirmDeviceExecution(db: MockCloudDatabase, feedback: DeviceFeedback, deviceId: string): Promise<FunctionResponse<CommandResult>> {
  const job = db.getJob(feedback.commandId);
  const old = db.getCommandResult(feedback.commandId);
  if (!job || !old) return { code: 404, message: "指令不存在" };
  const reject = (code: number, message: string): FunctionResponse<CommandResult> => {
    audit(db, job.command, `device:${deviceId}`, String(code), message); return { code, message };
  };
  if (job.command.deviceId !== deviceId) return reject(403, "设备回报身份不匹配");
  if (!["deviceExecuting", "deviceSucceeded", "deviceFailed"].includes(feedback.state) || typeof feedback.actualIrrigationOn !== "boolean") return reject(400, "回报格式不合法");
  if (feedback.state === "deviceSucceeded" && feedback.actualIrrigationOn) return reject(400, "灌溉完成后设备应停止");
  if (feedback.state === "deviceExecuting" && job.command.command === "startIrrigation" && !feedback.actualIrrigationOn) return reject(400, "执行状态与设备状态不一致");
  if (old.executionState === feedback.state && old.device.physicalIrrigationOn === feedback.actualIrrigationOn) {
    audit(db, job.command, `device:${deviceId}`, "feedbackReplayed");
    return { code: 0, message: "重复回报", data: old };
  }
  if (!job.active || (feedback.state === "deviceSucceeded" && old.executionState !== "deviceExecuting")) return reject(409, "不允许的状态迁移");
  const current = db.getDevice(deviceId)!;
  const terminal = feedback.state !== "deviceExecuting";
  const next = { ...current, physicalIrrigationOn: feedback.actualIrrigationOn,
    irrigationOn: terminal ? false : current.irrigationOn,
    version: current.version + 1, updatedAt: new Date(db.now()).toISOString() };
  const result = { ...old, device: next, executionState: feedback.state, message: feedback.state === "deviceFailed" ? "设备执行失败" : feedback.state === "deviceSucceeded" ? "设备执行完成" : "设备正在执行" };
  db.updateDevice(next); db.saveCommandResult(result);
  db.saveJob({ ...job, active: !terminal, deadlineMs: terminal ? null : job.deadlineMs ??
    (job.command.command === "startIrrigation" ? db.now() + (job.command.durationSeconds ?? 60) * 1000 : null) });
  audit(db, job.command, `device:${deviceId}`, feedback.state, feedback.state === "deviceFailed" ? "deviceReportedFailure" : "");
  return { code: 0, message: result.message, data: result };
}

// Explicit local scheduler/device simulation. Advancing the test clock does not control hardware.
export async function simulateAutoStops(db: MockCloudDatabase): Promise<CommandResult[]> {
  const completed: CommandResult[] = [];
  for (const job of db.getJobs()) {
    if (job.active && job.deadlineMs !== null && job.deadlineMs <= db.now()) {
      const response = await confirmDeviceExecution(db, { commandId: job.command.commandId, state: "deviceSucceeded", actualIrrigationOn: false }, job.command.deviceId);
      if (response.data) {
        completed.push(response.data);
        audit(db, job.command, "scheduler", "autoStopped");
      }
    }
  }
  return completed;
}
