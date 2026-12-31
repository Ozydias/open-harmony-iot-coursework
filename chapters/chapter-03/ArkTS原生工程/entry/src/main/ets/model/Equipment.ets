export type EquipmentStatus = 'online' | 'offline' | 'maintenance';
export type StatusFilter = EquipmentStatus | 'all';
export type ViewMode = 'summary' | 'detail';
export type LoadState = 'idle' | 'loading' | 'success' | 'error';

export class Equipment {
  readonly id: string;
  readonly name: string;
  readonly location: string;
  readonly status: EquipmentStatus;
  readonly temperature: number;
  readonly humidity: number;
  readonly battery: number;
  readonly updatedAt: string;

  constructor(id: string, name: string, location: string, status: EquipmentStatus,
    temperature: number, humidity: number, battery: number, updatedAt: string) {
    getBatteryAlert(battery);
    this.id = id;
    this.name = name;
    this.location = location;
    this.status = status;
    this.temperature = temperature;
    this.humidity = humidity;
    this.battery = battery;
    this.updatedAt = updatedAt;
  }
}

export class Summary {
  total: number = 0;
  online: number = 0;
  offline: number = 0;
  maintenance: number = 0;
}

export class DashboardState {
  readonly mode: ViewMode;
  readonly loadState: LoadState;
  readonly equipments: Equipment[];
  readonly errorMessage: string;
  readonly lastRefreshAt: string;
  readonly statusFilter: StatusFilter;

  constructor(mode: ViewMode = 'summary', loadState: LoadState = 'idle',
    equipments: Equipment[] = [], errorMessage: string = '',
    lastRefreshAt: string = '', statusFilter: StatusFilter = 'all') {
    this.mode = mode;
    this.loadState = loadState;
    this.equipments = equipments;
    this.errorMessage = errorMessage;
    this.lastRefreshAt = lastRefreshAt;
    this.statusFilter = statusFilter;
  }

  toggleMode(): DashboardState {
    return new DashboardState(this.mode === 'summary' ? 'detail' : 'summary',
      this.loadState, this.equipments, this.errorMessage, this.lastRefreshAt, this.statusFilter);
  }

  filterBy(filter: StatusFilter): DashboardState {
    return new DashboardState(this.mode, this.loadState, this.equipments,
      this.errorMessage, this.lastRefreshAt, filter);
  }

  startLoading(): DashboardState {
    if (this.loadState === 'loading') return this;
    return new DashboardState(this.mode, 'loading', this.equipments, '',
      this.lastRefreshAt, this.statusFilter);
  }

  loadSuccess(items: Equipment[], time: string): DashboardState {
    const ids: Set<string> = new Set<string>();
    const copies: Equipment[] = [];
    items.forEach((item: Equipment) => {
      if (item.id.trim().length === 0 || ids.has(item.id)) {
        throw new Error('设备 id 必须非空且唯一');
      }
      ids.add(item.id);
      copies.push(new Equipment(item.id, item.name, item.location, item.status,
        item.temperature, item.humidity, item.battery, item.updatedAt));
    });
    return new DashboardState(this.mode, 'success', copies, '', time, this.statusFilter);
  }

  loadFailure(message: string): DashboardState {
    return new DashboardState(this.mode, 'error', this.equipments, message,
      this.lastRefreshAt, this.statusFilter);
  }
}

export function getSummary(items: Equipment[]): Summary {
  const summary = new Summary();
  items.forEach((item: Equipment) => {
    summary.total += 1;
    if (item.status === 'online') summary.online += 1;
    else if (item.status === 'offline') summary.offline += 1;
    else summary.maintenance += 1;
  });
  return summary;
}

export function getStatusText(status: EquipmentStatus): string {
  if (status === 'online') return '在线';
  if (status === 'offline') return '离线';
  return '维护中';
}

export function getStatusColor(status: EquipmentStatus): string {
  if (status === 'online') return '#087443';
  if (status === 'offline') return '#B42318';
  return '#B54708';
}

export function getBatteryAlert(battery: number): string {
  if (!Number.isFinite(battery) || battery < 0 || battery > 100) {
    throw new Error('电量必须是 0–100 之间的有限数字');
  }
  if (battery < 5) return '需立即处理';
  if (battery < 20) return '低电量';
  return '电量正常';
}

export function filterEquipments(items: Equipment[], filter: StatusFilter): Equipment[] {
  return items.filter((item: Equipment) => filter === 'all' || item.status === filter);
}

export function demoEquipments(): Equipment[] {
  return [
    new Equipment('GH-E-01', '东区一号大棚', '东区 1 号田', 'online',
      26.4, 68, 68, '2026-09-20 09:30'),
    new Equipment('GH-E-02', '东区二号大棚', '东区 2 号田', 'maintenance',
      24.8, 72, 15, '2026-09-20 09:28'),
    new Equipment('GH-W-01', '西区一号大棚', '西区 1 号田', 'offline',
      0, 0, 4, '2026-09-20 09:10')
  ];
}
