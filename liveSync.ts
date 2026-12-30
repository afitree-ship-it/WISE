import { SHEET_API_URL, withCacheBust } from './config';
import { post, request, viewerAuth } from './studentApi';

/** A lock held on one student's supervisor field. */
export interface FieldLock {
  by: string;     // clientId of the holder
  name: string;   // display name of the holder
  until: number;  // epoch ms when it expires
}
export type LockMap = Record<string, FieldLock>;

export interface LiveRow {
  id: string;
  studentId: string;
  supervisor: string;
  lastUpdated: number;
}

export interface LiveSnapshot {
  serverTime: number;
  version?: string;
  unchanged?: boolean;
  changedSheet?: string;
  studentStatuses?: any[];
  rows?: LiveRow[];
  locks: LockMap;
}

const CLIENT_KEY = 'wise_client_id';
const NAME_KEY = 'wise_editor_name';

// Used when the browser blocks storage: still one id per open page, so two people never share a lock
const pageId = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const getClientId = (): string => {
  try {
    let id = localStorage.getItem(CLIENT_KEY);
    if (!id) {
      id = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(CLIENT_KEY, id);
    }
    return id;
  } catch {
    return pageId;
  }
};

export const getEditorName = (): string => {
  try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
};

export const setEditorName = (name: string) => {
  try { localStorage.setItem(NAME_KEY, name.trim()); } catch { /* ignore */ }
};

/** Returns null when the backend has not been updated with the live endpoint yet. */
export const fetchLive = async (clientVersion?: string): Promise<LiveSnapshot | null> => {
  // Staff and shared links get names; everyone else gets rows without them
  const auth = viewerAuth();
  if (auth) {
    const full = await post({ type: 'staffData', v: clientVersion, ...auth });
    if (full?.status === 'unauthorized') {
      if ('adminKey' in auth) window.dispatchEvent(new Event('wise-admin-unauthorized'));
      throw new Error('unauthorized');
    }
    return full && typeof full.serverTime === 'number' ? full as LiveSnapshot : null;
  }
  const param = clientVersion ? `type=live&v=${encodeURIComponent(clientVersion)}` : 'type=live';
  const json = await request<any>(withCacheBust(SHEET_API_URL, param));
  if (!json || typeof json.serverTime !== 'number') return null;
  return json as LiveSnapshot;
};

export type LockResult = { ok: true } | { ok: false; lock?: FieldLock; unsupported?: boolean };

export const acquireLock = async (id: string): Promise<LockResult> => {
  const r = await post({ type: 'lock', action: 'acquire', id, clientId: getClientId(), name: getEditorName(), ...viewerAuth() });
  if (r?.status === 'success') return { ok: true };
  if (r?.status === 'locked') return { ok: false, lock: r.lock };
  // Old backend: lock type is unknown → treat as unsupported but allow editing
  return { ok: false, unsupported: true };
};

export const releaseLock = (id: string) =>
  post({ type: 'lock', action: 'release', id, clientId: getClientId(), ...viewerAuth() }).catch(() => undefined);

export type SaveResult = { ok: true; lastUpdated: number; version?: string } | { ok: false; lock?: FieldLock; unsupported?: boolean };

export const saveSupervisor = async (id: string, studentId: string, supervisor: string): Promise<SaveResult> => {
  const r = await post({ type: 'supervisor', id, studentId, supervisor, clientId: getClientId(), ...viewerAuth() });
  if (r?.status === 'success') return { ok: true, lastUpdated: r.lastUpdated || Date.now(), version: r.version };
  if (r?.status === 'locked') return { ok: false, lock: r.lock };
  return { ok: false, unsupported: true };
};
