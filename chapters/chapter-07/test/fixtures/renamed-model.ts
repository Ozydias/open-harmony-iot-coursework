import { EquipmentCloudRecord } from "../../src/model";
// Intentionally incorrect: the cloud schema renamed humidity, the client did not.
const cloudV2 = { id: "sensor", greenhouseId: "GH-E-01", name: "sensor",
  status: "online" as const, temperature: 26, moisture: 68,
  updatedAt: "2026-09-20T18:00:00+08:00" };
const clientRecord: EquipmentCloudRecord = cloudV2;
console.log(clientRecord);
