import {
  type CommandResult,
  type DeviceRecord,
  type SensorReading,
  type SensorAlert,
  type AuditEntry,
  type ControlJob
} from "./model";

export class MockCloudDatabase {
  private readonly devices = new Map<string, DeviceRecord>();
  private readonly readings: SensorReading[] = [];
  private readonly commandResults = new Map<string, CommandResult>();
  private readonly alerts = new Map<string, SensorAlert>();
  private readonly audits: AuditEntry[] = [];
  private readonly jobs = new Map<string, ControlJob>();

  constructor(initialDevice: DeviceRecord, readonly now: () => number = Date.now) {
    this.devices.set(initialDevice.deviceId, { ...initialDevice });
  }

  getDevice(deviceId: string): DeviceRecord | undefined {
    const device = this.devices.get(deviceId);
    return device === undefined ? undefined : { ...device };
  }

  saveReading(reading: SensorReading): DeviceRecord {
    this.readings.push({ ...reading });
    const current = this.devices.get(reading.deviceId);
    if (current === undefined) {
      const created: DeviceRecord = {
        deviceId: reading.deviceId,
        greenhouseId: reading.greenhouseId,
        status: "online",
        irrigationOn: false,
        temperature: reading.temperature,
        humidity: reading.humidity,
        soilMoisture: reading.soilMoisture,
        updatedAt: reading.collectedAt,
        version: 1
      };
      this.devices.set(reading.deviceId, created);
      return { ...created };
    }
    const next: DeviceRecord = {
      ...current,
      temperature: reading.temperature,
      humidity: reading.humidity,
      soilMoisture: reading.soilMoisture,
      updatedAt: reading.collectedAt,
      version: current.version + 1
    };
    this.devices.set(reading.deviceId, next);
    return { ...next };
  }

  saveCommandResult(result: CommandResult): void {
    this.commandResults.set(result.commandId, {
      ...result,
      device: { ...result.device }
    });
  }

  getCommandResult(commandId: string): CommandResult | undefined {
    const result = this.commandResults.get(commandId);
    return result === undefined
      ? undefined
      : { ...result, device: { ...result.device } };
  }

  updateDevice(device: DeviceRecord): void {
    this.devices.set(device.deviceId, { ...device });
  }

  saveAlertOnce(alert: SensorAlert): boolean {
    const key = JSON.stringify([alert.deviceId, alert.collectedAt, alert.type]);
    if (this.alerts.has(key)) return false;
    this.alerts.set(key, { ...alert });
    return true;
  }

  getAlerts(): SensorAlert[] {
    return Array.from(this.alerts.values(), alert => ({ ...alert }));
  }

  appendAudit(entry: AuditEntry): void { this.audits.push({ ...entry }); }
  getAudits(): AuditEntry[] { return this.audits.map(entry => ({ ...entry })); }
  saveJob(job: ControlJob): void {
    this.jobs.set(job.command.commandId, { ...job, command: { ...job.command } });
  }
  getJob(id: string): ControlJob | undefined {
    const job = this.jobs.get(id);
    return job === undefined ? undefined : { ...job, command: { ...job.command } };
  }
  getJobs(): ControlJob[] {
    return Array.from(this.jobs.values(), job => ({ ...job, command: { ...job.command } }));
  }
}
