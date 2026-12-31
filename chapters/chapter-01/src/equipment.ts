export type EquipmentStatus = "online" | "offline" | "maintenance";
export type EquipmentCategory = "irrigation" | "sensor" | "drone" | "weather";
export type StatusFilter = EquipmentStatus | "all";
export type CategoryFilter = EquipmentCategory | "all";
export type SortField = "name" | "battery" | "lastSyncAt";
export type SortOrder = "asc" | "desc";

export interface Equipment {
  readonly id: number;
  name: string;
  category: EquipmentCategory;
  status: EquipmentStatus;
  location: string;
  battery: number;
  lastSyncAt: string;
  description?: string;
  firmwareVersion?: string;
}

export interface EquipmentQuery {
  keyword: string;
  status: StatusFilter;
  category?: CategoryFilter;
  minimumBattery?: number;
  sortField: SortField;
  sortOrder: SortOrder;
  page: number;
  pageSize: number;
}

export interface PageResult<T> {
  records: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export type ViewState<T> =
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "empty" }
  | { status: "error"; message: string };

export const statusText: Record<EquipmentStatus, string> = {
  online: "在线",
  offline: "离线",
  maintenance: "维护中"
};

export const categoryText: Record<EquipmentCategory, string> = {
  irrigation: "灌溉设备",
  sensor: "传感器",
  drone: "植保无人机",
  weather: "气象设备"
};

export const equipmentData: Equipment[] = [
  {
    id: 1001,
    name: "东区智能灌溉泵",
    category: "irrigation",
    status: "online",
    location: "东区一号田",
    battery: 88,
    lastSyncAt: "2026-09-05T08:30:00+08:00",
    description: "负责东区滴灌管网供水",
    firmwareVersion: "1.0.0"
  },
  {
    id: 1002,
    name: "土壤湿度传感器 A",
    category: "sensor",
    status: "online",
    location: "东区二号田",
    battery: 76,
    lastSyncAt: "2026-09-05T08:26:00+08:00"
  },
  {
    id: 1003,
    name: "植保无人机 01",
    category: "drone",
    status: "maintenance",
    location: "农机仓库",
    battery: 42,
    lastSyncAt: "2026-09-04T18:10:00+08:00",
    description: "等待更换喷洒组件"
  },
  {
    id: 1004,
    name: "农田气象站",
    category: "weather",
    status: "offline",
    location: "西区三号田",
    battery: 15,
    lastSyncAt: "2026-09-03T14:20:00+08:00"
  }
];

export const defaultQuery: EquipmentQuery = {
  keyword: "",
  status: "all",
  category: "all",
  minimumBattery: 0,
  sortField: "name",
  sortOrder: "asc",
  page: 1,
  pageSize: 10
};

export function filterEquipments(
  items: readonly Equipment[],
  query: Pick<EquipmentQuery, "keyword" | "status">
): Equipment[] {
  const keyword = query.keyword.trim().toLowerCase();
  return items.filter((item) => {
    const matchesStatus =
      query.status === "all" || item.status === query.status;
    const searchableText = `${item.name} ${item.location}`.toLowerCase();
    const matchesKeyword =
      keyword.length === 0 || searchableText.includes(keyword);
    return matchesStatus && matchesKeyword;
  });
}

export function filterByMinimumBattery(
  items: readonly Equipment[],
  minimumBattery: number
): Equipment[] {
  const safeMinimum = Math.min(100, Math.max(0, minimumBattery));
  return items.filter((item) => item.battery >= safeMinimum);
}

export function filterByCategory(
  items: readonly Equipment[],
  category: CategoryFilter
): Equipment[] {
  return category === "all"
    ? [...items]
    : items.filter((item) => item.category === category);
}

export function sortEquipments(
  items: readonly Equipment[],
  field: SortField,
  order: SortOrder
): Equipment[] {
  const factor = order === "asc" ? 1 : -1;
  return [...items].sort((a, b) => {
    if (field === "name") {
      return a.name.localeCompare(b.name, "zh-CN") * factor;
    }
    if (field === "battery") {
      return (a.battery - b.battery) * factor;
    }
    return (
      (new Date(a.lastSyncAt).getTime() -
        new Date(b.lastSyncAt).getTime()) *
      factor
    );
  });
}

export function paginate<T>(
  items: readonly T[],
  page: number,
  pageSize: number
): PageResult<T> {
  const safePageSize = Math.max(1, Math.trunc(pageSize));
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / safePageSize));
  const safePage = Math.min(Math.max(1, Math.trunc(page)), totalPages);
  const start = (safePage - 1) * safePageSize;
  return {
    records: items.slice(start, start + safePageSize),
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages
  };
}

export function queryEquipments(
  items: readonly Equipment[],
  query: EquipmentQuery
): PageResult<Equipment> {
  const keywordAndStatusFiltered = filterEquipments(items, query);
  const categoryFiltered = filterByCategory(
    keywordAndStatusFiltered,
    query.category ?? "all"
  );
  const batteryFiltered = filterByMinimumBattery(
    categoryFiltered,
    query.minimumBattery ?? 0
  );
  const sorted = sortEquipments(
    batteryFiltered,
    query.sortField,
    query.sortOrder
  );
  return paginate(sorted, query.page, query.pageSize);
}

export function createLoadingState<T>(): ViewState<T> {
  return { status: "loading" };
}

export function createResultState<T>(data: readonly T[]): ViewState<readonly T[]> {
  return data.length === 0
    ? { status: "empty" }
    : { status: "success", data: [...data] };
}

export function createErrorState<T>(message: string): ViewState<T> {
  return { status: "error", message };
}

export function updateEquipmentStatus(
  items: readonly Equipment[],
  id: number,
  status: EquipmentStatus
): Equipment[] {
  return items.map((item) => (item.id === id ? { ...item, status } : item));
}

export function getStatusLabel(status: EquipmentStatus): string {
  return statusText[status];
}

export function parseUnknownEquipment(value: unknown): Equipment {
  if (!isEquipment(value)) {
    throw new Error("设备数据格式不合法");
  }
  return value;
}

export function isEquipment(value: unknown): value is Equipment {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "number" &&
    Number.isFinite(item.id) &&
    typeof item.name === "string" &&
    item.name.trim().length > 0 &&
    typeof item.location === "string" &&
    item.location.trim().length > 0 &&
    typeof item.battery === "number" &&
    Number.isFinite(item.battery) &&
    item.battery >= 0 &&
    item.battery <= 100 &&
    typeof item.lastSyncAt === "string" &&
    !Number.isNaN(new Date(item.lastSyncAt).getTime()) &&
    (item.description === undefined || typeof item.description === "string") &&
    (item.firmwareVersion === undefined ||
      typeof item.firmwareVersion === "string") &&
    (item.status === "online" ||
      item.status === "offline" ||
      item.status === "maintenance") &&
    (item.category === "irrigation" ||
      item.category === "sensor" ||
      item.category === "drone" ||
      item.category === "weather")
  );
}

export function renderEquipmentRow(item: Equipment): string {
  const safeDescription = item.description ?? "暂无说明";
  return [
    `${item.id}\t${item.name}`,
    `${categoryText[item.category]}\t${getStatusLabel(item.status)}`,
    `${item.location}\t${item.battery}%`,
    `同步：${item.lastSyncAt}\t${safeDescription}`
  ].join("\n");
}

function escapeCsvField(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function exportEquipmentsToCsv(items: readonly Equipment[]): string {
  const header = [
    "设备编号",
    "设备名称",
    "设备类别",
    "设备状态",
    "位置",
    "电量",
    "最近同步时间",
    "设备说明",
    "固件版本"
  ];
  const rows = items.map((item) => [
    item.id,
    item.name,
    categoryText[item.category],
    getStatusLabel(item.status),
    item.location,
    item.battery,
    item.lastSyncAt,
    item.description ?? "",
    item.firmwareVersion ?? ""
  ]);
  return [header, ...rows]
    .map((row) => row.map(escapeCsvField).join(","))
    .join("\r\n");
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function renderEquipmentRowAsHtml(item: Equipment): string {
  const cells = [
    item.id,
    item.name,
    categoryText[item.category],
    getStatusLabel(item.status),
    item.location,
    `${item.battery}%`,
    item.lastSyncAt,
    item.description ?? "暂无说明",
    item.firmwareVersion ?? "暂无版本"
  ];
  return `<tr>${cells
    .map((value) => `<td>${escapeHtml(String(value))}</td>`)
    .join("")}</tr>`;
}
