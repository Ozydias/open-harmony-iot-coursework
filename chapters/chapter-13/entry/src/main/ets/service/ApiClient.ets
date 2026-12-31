import { http } from '@kit.NetworkKit';

import { ApiResp, Telemetry, AlarmItem } from '../model/Telemetry';

// 真机调试改成电脑内网 IP，例如 http://192.168.1.20:8000
const BASE_URL: string = 'http://127.0.0.1:8000';

async function request<T>(path: string,
                          method: http.RequestMethod = http.RequestMethod.GET,
                          body?: object): Promise<T> {
  const client = http.createHttp();
  try {
  let token = AppStorage.get<string>('token') ?? '';
  if (!token) {
    const session = await client.request(BASE_URL + '/session', {connectTimeout: 1000, readTimeout: 1000});
    token = session.result as string;
    AppStorage.setOrCreate('token',token);
  }
  const resp = await client.request(
    `${BASE_URL}${path}`,
    {
      method: method,
      header: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      extraData: body ? JSON.stringify(body) : undefined,
      connectTimeout: path.endsWith('/control') ? 1500 : 1100,
      readTimeout: path.endsWith('/control') ? 5000 : path.startsWith('/api/v1/board') ? 4000 : 1100
    });
  if (resp.responseCode === 401) {
    AppStorage.set('token','');
  }
  if (resp.responseCode !== 200) {
    throw new Error(`HTTP ${resp.responseCode}`);
  }
  const parsed = JSON.parse(resp.result as string) as ApiResp<T>;
  if (parsed.code !== 0) {
    throw new Error(parsed.message);
  }
  return parsed.data;
  } finally { client.destroy(); }
}

export function getLatest(devId: string): Promise<Telemetry> {
  return request<Telemetry>(`/api/v1/devices/${devId}/latest`);
}

export function getHistory(devId: string, hours: number = 24): Promise<Telemetry[]> {
  return request<Telemetry[]>(`/api/v1/devices/${devId}/history?hours=${hours}`);
}

export interface ControlAck { cmdId: string; action: string; value: number; code: number; msg: string }
export function control(devId: string, action: string, value: number): Promise<ControlAck> {
  return request<ControlAck>(`/api/v1/devices/${devId}/control`,
    http.RequestMethod.POST, { action: action, value: value } as Command);
}

export function getAlarms(devId: string): Promise<AlarmItem[]> {
  return request<AlarmItem[]>(`/api/v1/alarms?devId=${devId}`);
}

export function markRead(id: number): Promise<boolean> {
  return request<boolean>(`/api/v1/alarms/${id}/read`, http.RequestMethod.POST);
}

interface Command { action: string; value: number }
export function limit(v: number = 0): Promise<number> {
  return request<number>('/threshold' + (v ? '/' + v : ''), v ? http.RequestMethod.POST : http.RequestMethod.GET);
}

export function getBoard(): Promise<Telemetry[]> {
  return request<Telemetry[]>('/api/v1/board')
}

export function getBoardState(): Promise<Telemetry> {
  return request<Telemetry>('/api/v1/board/latest')
}
