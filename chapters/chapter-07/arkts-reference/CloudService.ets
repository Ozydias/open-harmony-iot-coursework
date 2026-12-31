@Observed
export class EquipmentRecord {
  id: string;
  greenhouseId: string = 'GH-E-01';
  name: string;
  status: string;
  temperature: number;
  humidity: number;
  updatedAt: string;
  constructor(id: string, name: string, status: string, temperature: number, humidity: number, updatedAt: string) {
    this.id = id; this.name = name; this.status = status;
    this.temperature = temperature; this.humidity = humidity; this.updatedAt = updatedAt;
  }
}
// Local adapter used until the course AGC project is configured.
export class CloudService {
  private records: EquipmentRecord[] = [
    new EquipmentRecord('GH-E-01-TEMP', '东区一号大棚温度传感器', 'online', 26.4, 68, '2026-09-20T18:00:00+08:00'),
    new EquipmentRecord('GH-E-01-SOIL', '东区一号大棚土壤传感器', 'maintenance', 25.7, 71, '2026-09-20T17:58:00+08:00')
  ];
  private listener: ((record: EquipmentRecord) => void) | undefined = undefined;
  async query(greenhouseId: string): Promise<EquipmentRecord[]> {
    return this.records.filter((record: EquipmentRecord) => record.greenhouseId === greenhouseId)
      .sort((a: EquipmentRecord, b: EquipmentRecord) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }
  subscribe(listener: (record: EquipmentRecord) => void): () => void {
    this.listener = listener;
    return () => { this.listener = undefined; };
  }
  simulateChange(): void {
    const record = new EquipmentRecord('GH-E-01-TEMP', '东区一号大棚温度传感器', 'maintenance', 26.4, 68, new Date().toISOString());
    this.records = this.records.map((item: EquipmentRecord) => item.id === record.id ? record : item);
    this.listener?.(record);
  }
}
