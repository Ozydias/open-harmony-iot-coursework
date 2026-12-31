export type DeviceStatus = 'online' | 'offline' | 'maintenance';

// ArkTS class migration of the seven readonly TypeScript snapshot fields.
export class DeviceSnapshot {
  readonly id: string;
  readonly name: string;
  readonly status: DeviceStatus;
  readonly temperature: number;
  readonly humidity: number;
  readonly battery: number;
  readonly updatedAt: string;

  constructor(id: string, name: string, status: DeviceStatus, temperature: number,
    humidity: number, battery: number, updatedAt: string) {
    this.id = id;
    this.name = name;
    this.status = status;
    this.temperature = temperature;
    this.humidity = humidity;
    this.battery = battery;
    this.updatedAt = updatedAt;
  }
}
