import { http } from '@kit.NetworkKit';

import { ApiResp, Telemetry, AlarmItem } from '../model/Telemetry';

// 真机调试改成电脑内网 IP，例如 http://192.168.1.20:8000
const BASE_URL: string = 'http://127.0.0.1:8000';
const FORWARD_URL: string = 'http://127.0.0.1:8014';

interface Session { url: string; token: string }

// 只在建立会话时尝试备用转发，控制请求不会自动重发。
async function openSession(url: string): Promise<Session> {
  const client = http.createHttp();
  try {
    const resp = await client.request(url + '/session', {connectTimeout: 1000, readTimeout: 1000});
    if (resp.responseCode !== 200 || !resp.result) throw new Error('Session unavailable');
    return { url: url, token: resp.result as string };
  } catch (error) {
    throw new Error('Cannot open farm session');
  } finally { client.destroy(); }
}

async function getSession(): Promise<Session> {
  const current = AppStorage.get<Session>('farmSession');
  if (current) return current;
  let session: Session;
  try {
    session = await openSession(BASE_URL);
  } catch {
    if (BASE_URL !== 'http://127.0.0.1:8000') throw new Error('Session unavailable');
    session = await openSession(FORWARD_URL);
  }
  AppStorage.setOrCreate('farmSession', session);
  return session;
}

async function request<T>(path: string,
                          method: http.RequestMethod = http.RequestMethod.GET,
                          body?: object): Promise<T> {
  const session = await getSession();
  const client = http.createHttp();
  try {
    const resp = await client.request(
      `${session.url}${path}`,
      {
        method: method,
        header: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.token}`
        },
        extraData: body ? JSON.stringify(body) : undefined,
        connectTimeout: path.endsWith('/control') ? 1500 : 1100,
        readTimeout: path.endsWith('/control') ? 5000 : path.startsWith('/api/v1/board') ? 4000 : 1100
      });
    if (resp.responseCode === 401) {
      AppStorage.delete('farmSession');
    }
    if (resp.responseCode !== 200) {
      throw new Error(`HTTP ${resp.responseCode}`);
    }
    const parsed = JSON.parse(resp.result as string) as ApiResp<T>;
    if (parsed.code !== 0) {
      throw new Error(parsed.message);
    }
    return parsed.data;
  } catch (error) {
    if (method === http.RequestMethod.GET && path.startsWith('/api/v1/devices/')) {
      AppStorage.delete('farmSession');
    }
    throw new Error((error as Error).message);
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
