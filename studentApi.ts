import { SHEET_API_URL } from './config';
import { device, readJson, tabStore } from './store';

/* ------------------------------------------------------------------ */
/* Types shared by the student area, the admin viewer and the eval page */
/* ------------------------------------------------------------------ */

export interface StudentRecordLite {
  id: string; studentId: string; name: string; status: string; major: string; internshipType: string;
  location: string; position: string; term: string; academicYear: string; startDate: string; endDate: string; supervisor: string;
}

export interface Coworker { name: string; studentId?: string; major?: string }

export interface LogbookData {
  orgName?: string; orgAddress?: string; lat?: number; lng?: number;
  mentorName?: string; mentorPosition?: string; mentorPhone?: string; facebook?: string; line?: string;
  lodging?: string; coworkers?: Coworker[]; orgHistory?: string;
}

export interface Workplace { lat: number; lng: number; radius: number; address: string; workStart: string; workEnd: string; locked: boolean }

export interface AttendanceRow {
  date: string; inTime: number | null; outTime: number | null; inDist: number; outDist: number;
  inLat: number | null; inLng: number | null; outLat: number | null; outLng: number | null;
}

export interface EvalCategory { id: string; title: string; items: { id: string; title: string }[] }

export interface EvaluationResult {
  evaluatorName: string; evaluatorPosition: string; scores: Record<string, number>; comment: string;
  avg: number; percent: number; level: string; submittedAt: number;
}

export type RequestStatus = 'submitted' | 'returned' | 'approved' | 'rejected' | 'cancelled';
export type RequestType = 'internship' | 'coop';
/** A student's request for a placement. The field names match REQUEST_FIELDS in code.gs. */
export interface PlacementRequest {
  id: string; type: RequestType; status: RequestStatus; data: Record<string, string>; staffNote: string;
  recordId: string; createdAt: number; updatedAt: number;
  files?: RequestFile[];
}
/** A PDF or picture sent with a request. Kept in a private Drive folder and read only through the server. */
export interface RequestFile { id: string; name: string; mime: string; size: number }

export type AccountStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export interface StudentAccount {
  studentId: string; name: string; major: string; phone: string; email: string; status: AccountStatus; mustChange: boolean; createdAt: number;
}

export interface StaffInbox {
  accounts: (StudentAccount & { knownName: string })[];
  requests: (PlacementRequest & { studentId: string; name: string; major: string })[];
}

export interface StudentBundle {
  studentId: string;
  account: StudentAccount | null;
  requests: PlacementRequest[];
  photo?: string; // Drive thumbnail URL of the student's profile photo

  records: StudentRecordLite[];
  logbooks: Record<string, { data: LogbookData; updatedAt: number }>;
  diary: Record<string, Record<string, string>>;
  workplaces: Record<string, Workplace>;
  attendance: Record<string, AttendanceRow[]>;
  evalLinks: Record<string, string>;
  evaluations: Record<string, EvaluationResult[]>;
  criteria: EvalCategory[];
  today: string;
  serverTime: number;
}

/* ------------------------------------------------------------------ */
/* Transport                                                           */
/* ------------------------------------------------------------------ */

/** Remembers a passed capability probe for a few days, so later visits skip the 2–3 s round trip. */
export const cachedProbe = (name: string, check: () => Promise<boolean>) => {
  const key = `wise_cap_${name}`;
  let memo: Promise<boolean> | null = null;
  return () => {
    if (memo) return memo;
    const live = check();
    live.then(ok => {
      if (ok) device.set(key, String(Date.now())); else device.del(key);
      if (!ok) setTimeout(() => { memo = null; }, 60000);
    });
    const seen = Number(device.get(key) || 0);
    // A recent pass answers at once; the live check still runs and corrects the cache
    memo = Date.now() - seen < 3 * 86400000 ? Promise.resolve(true) : live;
    return memo;
  };
};

const probeUrl = (type: string) => `${SHEET_API_URL}${SHEET_API_URL.includes('?') ? '&' : '?'}type=${type}&_=${Date.now()}`;

/** Read-only check, so an older Apps Script deployment never receives an unknown POST type. */
export const backendHasStudents = cachedProbe('accounts', () =>
  request(probeUrl('student'))
    .then(j => !!(j && j.accounts === true))
    .catch(() => false));

export interface DriveStatus { drive: boolean; fallback?: boolean; reason?: string; message?: string; url?: string; folder?: string }
/** Whether the script can write to the shared Drive folder (null when the backend has no such check yet). */
export const driveStatus = (): Promise<DriveStatus | null> =>
  request(probeUrl('drive'))
    .then(j => (j && typeof j.drive === 'boolean' ? j as DriveStatus : null))
    .catch(() => null);

/** Why a call got no usable answer. */
export class NetError extends Error {
  constructor(public kind: 'offline' | 'timeout' | 'server') { super(kind); }
}
const pause = (ms: number) => new Promise(r => setTimeout(r, ms));

/** One request, with a time limit. Apps Script answers problems of its own with a web page instead of JSON. */
export const request = async <T = any>(url: string, init: RequestInit = {}, timeout = 45000): Promise<T> => {
  if (navigator.onLine === false) throw new NetError('offline');
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), timeout);
  try {
    const res = await fetch(url, { redirect: 'follow', ...init, signal: stop.signal });
    if (!res.ok) throw new NetError('server');
    const text = await res.text();
    try { return JSON.parse(text); } catch { throw new NetError('server'); }
  } catch (err) {
    if (err instanceof NetError) throw err;
    throw new NetError(stop.signal.aborted ? 'timeout' : (navigator.onLine as boolean) === false ? 'offline' : 'server');
  } finally { clearTimeout(timer); }
};

/** Calls that change nothing the second time, so they can be sent again after a dropped connection. */
const REPEATABLE = new Set(['me', 'login', 'register', 'saveRequest', 'saveLogbook', 'saveDiary', 'setHours', 'evalLink', 'getFile', 'inbox', 'list', 'view', 'get', 'shareKey']);

export const post = async <T = any>(body: Record<string, unknown>, timeout?: number): Promise<T> => {
  const init: RequestInit = {
    method: 'POST',
    // text/plain avoids a CORS preflight, which Apps Script does not answer
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(body),
  };
  const repeatable = !body.op ? !['upload', 'translate'].includes(String(body.type)) : REPEATABLE.has(String(body.op));
  for (let turn = 0; ; turn++) {
    try {
      const r: any = await request(SHEET_API_URL, init, timeout);
      // Many people saving at the same moment: nothing was saved yet, so wait a little and send it again
      if (r?.message !== 'busy' || r?.status !== 'error' || body.op === 'register' || turn >= 2) return r;
      await pause(1500 + turn * 2000 + Math.random() * 1500);
    } catch (err) {
      if (!repeatable || turn >= 1 || (err as NetError).kind !== 'server') throw err;
      await pause(1200);
    }
  }
};

/** What to tell the person when a call failed. */
export const netText = (err: unknown, th = true): string => {
  const kind = err instanceof NetError ? err.kind : 'server';
  if (kind === 'offline') return th ? 'ไม่มีอินเทอร์เน็ต กรุณาเชื่อมต่อแล้วลองใหม่' : 'You are offline. Please connect and try again.';
  if (kind === 'timeout') return th ? 'ระบบใช้เวลานานกว่าปกติ กรุณาลองใหม่อีกครั้ง' : 'This is taking longer than usual. Please try again.';
  return th ? 'เชื่อมต่อระบบไม่ได้ กรุณาลองใหม่อีกครั้ง' : 'Could not reach the system. Please try again.';
};

/* ------------------------------------------------------------------ */
/* Student session (6 h, or 30 days with "stay signed in")              */
/* ------------------------------------------------------------------ */

const SESSION_KEY = 'wise_student_session';
export interface StudentSession { token: string; studentId: string }

const readSession = (raw: string | null): StudentSession | null => {
  const s = readJson<StudentSession | null>(raw, null);
  return s && s.token && s.studentId ? s : null;
};
/** Kept on the device only after "stay signed in"; otherwise it ends when the browser tab is closed. */
export const loadSession = (): StudentSession | null => readSession(tabStore.get(SESSION_KEY)) || readSession(device.get(SESSION_KEY));
/** keep: true = stay signed in, false = this tab only, left out = as it was */
export const saveSession = (s: StudentSession | null, keep = !!device.get(SESSION_KEY)) => {
  tabStore.del(SESSION_KEY); device.del(SESSION_KEY);
  if (s) (keep ? device : tabStore).set(SESSION_KEY, JSON.stringify(s));
};
/** Another tab signed in or out on this device. */
export const isSessionChange = (e: StorageEvent) => e.key === SESSION_KEY || e.key === null;

/** Earlier versions kept staff passwords, the student list and student records in the browser. Remove them. */
export const clearOldPrivateData = () => {
  try {
    const s = loadSession();
    if (s && s.token.startsWith('sid:')) saveSession(null);
    Object.keys(localStorage)
      .filter(k => /^wise_(bundle_|photo_|admin_passwords$|admin_hashes$|student_statuses$)/.test(k))
      .forEach(k => localStorage.removeItem(k));
  } catch { /* storage blocked */ }
};

export const studentCall = (op: string, data: Record<string, unknown> = {}, timeout?: number): Promise<any> => post({ type: 'student', op, ...data }, timeout);

/* ------------------------------------------------------------------ */
/* Staff session (a token from the server, never the password)         */
/* ------------------------------------------------------------------ */

const ADMIN_KEY = 'wise_admin_key';

export const getAdminKey = () => {
  return tabStore.get(ADMIN_KEY) || '';
};
export const setAdminKey = (k: string | null) => {
  if (k) tabStore.set(ADMIN_KEY, k); else tabStore.del(ADMIN_KEY);
};
export const adminCall = (op: string, data: Record<string, unknown> = {}, timeout?: number) => post({ type: 'studentAdmin', op, adminKey: getAdminKey(), ...data }, timeout);

/** Key inside a link shared with lecturers: #?view=summary&k=... */
export const getShareKey = () => new URLSearchParams(window.location.hash.replace(/^#\??/, '')).get('k') || '';
/** What this browser may use to read student names: a staff session, a shared link, or nothing. */
export const viewerAuth = (): { adminKey: string } | { shareKey: string } | null => {
  const adminKey = getAdminKey(), shareKey = getShareKey();
  return shareKey ? { shareKey } : adminKey ? { adminKey } : null;
};

/* ------------------------------------------------------------------ */
/* Evaluation scoring (mirrors code.gs)                                */
/* ------------------------------------------------------------------ */

export const DEFAULT_CRITERIA: EvalCategory[] = [
  { id: 'work', title: 'การปฏิบัติงาน', items: [] },
  { id: 'skill', title: 'ความรู้ความสามารถ', items: [] },
  { id: 'duty', title: 'ความรับผิดชอบต่อหน้าที่', items: [] },
  { id: 'person', title: 'ลักษณะส่วนบุคคล', items: [] },
];

export const SCORE_LABELS: Record<number, string> = { 5: 'ดีมาก', 4: 'ดี', 3: 'ปานกลาง', 2: 'พอใช้', 1: 'ควรปรับปรุง' };

/** A category with no sub-items is scored as one question. */
export const questionsOf = (criteria: EvalCategory[]) =>
  criteria.flatMap(cat => {
    const items = (cat.items || []).filter(it => it && String(it.title || '').trim());
    return items.length
      ? items.map(it => ({ id: `${cat.id}.${it.id}`, cat: cat.id, title: it.title }))
      : [{ id: cat.id, cat: cat.id, title: cat.title }];
  });

export const levelOf = (avg: number) => (avg >= 4.5 ? 'ดีมาก' : avg >= 3.5 ? 'ดี' : avg >= 2.5 ? 'ปานกลาง' : avg >= 1.5 ? 'พอใช้' : 'ควรปรับปรุง');

export const categoryScores = (criteria: EvalCategory[], scores: Record<string, number>) => {
  const qs = questionsOf(criteria);
  return criteria.map(cat => {
    const vals = qs.filter(q => q.cat === cat.id).map(q => Number(scores[q.id])).filter(v => v >= 1 && v <= 5);
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    return { id: cat.id, title: cat.title, avg: Math.round(avg * 100) / 100, percent: Math.round((avg / 5) * 10000) / 100, count: vals.length };
  });
};

export const overallScore = (criteria: EvalCategory[], scores: Record<string, number>) => {
  const cats = categoryScores(criteria, scores).filter(c => c.count);
  const avg = cats.length ? Math.round((cats.reduce((a, c) => a + c.avg, 0) / cats.length) * 100) / 100 : 0;
  return { avg, percent: Math.round((avg / 5) * 10000) / 100, level: levelOf(avg) };
};

export const parseCriteria = (raw: unknown): EvalCategory[] | undefined => {
  try {
    const arr = typeof raw === 'string' ? (raw.trim() ? JSON.parse(raw) : null) : raw;
    if (!Array.isArray(arr) || !arr.length) return undefined;
    return arr.filter(c => c && c.id && c.title).map(c => ({
      id: String(c.id), title: String(c.title),
      items: Array.isArray(c.items) ? c.items.filter((i: any) => i && i.id).map((i: any) => ({ id: String(i.id), title: String(i.title || '') })) : [],
    }));
  } catch { return undefined; }
};

/* ------------------------------------------------------------------ */
/* Attendance summary                                                  */
/* ------------------------------------------------------------------ */

const toMin = (hhmm?: string) => { const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
const minOfDay = (ms: number) => { const d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
/** "2026-06-15" as a local date; full ISO timestamps (from Sheets) keep their instant. */
export const localDate = (s?: string) => {
  if (!s) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s).trim());
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(s);
  return isNaN(d.getTime()) ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate());
};
export const isoOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const attendanceSummary = (rows: AttendanceRow[], wp: Workplace | undefined, start?: string, end?: string, today?: string) => {
  const s = toMin(wp?.workStart), e = toMin(wp?.workEnd);
  let minutes = 0, late = 0, early = 0, noOut = 0;
  const present = new Set<string>();
  rows.forEach(r => {
    if (!r.inTime) return;
    present.add(r.date);
    if (r.outTime) minutes += Math.max(0, (r.outTime - r.inTime) / 60000);
    else if (r.date !== today) noOut++;
    if (s !== null && minOfDay(r.inTime) > s) late++;
    if (e !== null && r.outTime && minOfDay(r.outTime) < e) early++;
  });
  // Weekdays in the placement period, up to yesterday, with no check-in
  let absent = 0;
  const a = localDate(start), b = localDate(end);
  const t = localDate(today) || new Date();
  if (a) {
    const last = new Date(Math.min((b || t).getTime(), t.getTime() - 86400000));
    for (const d = new Date(a.getFullYear(), a.getMonth(), a.getDate()); d <= last; d.setDate(d.getDate() + 1)) {
      const wd = d.getDay();
      if (wd !== 0 && wd !== 6 && !present.has(isoOf(d))) absent++;
    }
  }
  return { days: present.size, hours: Math.round((minutes / 60) * 10) / 10, late, early, noOut, absent };
};
