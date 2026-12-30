
import React, { Suspense, useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Language,
  UserRole,
  Major,
  InternshipSite,
  DocumentForm,
  ScheduleEvent,
  LocalizedString,
  StudentStatusRecord,
  SiteSettings
} from './types';
import { SHEET_API_URL, withCacheBust } from './config';
import { parseChecklist } from './checklist';
import { backendHasStudents, clearOldPrivateData, post as apiPost, request, getAdminKey, setAdminKey, parseCriteria, viewerAuth, isoOf } from './studentApi';
import { fetchLive, saveSupervisor, LiveRow, FieldLock, LiveSnapshot } from './liveSync';
import { useLiveSupervisors } from './useLiveSupervisors';
import { TRANSLATIONS } from './constants';
import type { LoginMode } from './components/student/StudentLogin';
import type { AdminAccount, SaveShared } from './AdminPanel';
import LandingPage from './LandingPage';
import { device, tabStore, readJson } from './store';
import { lazyPage, PageLoading } from './lazyPage';
import { Copy, ClipboardList, LogOut, Moon, RefreshCw, Sun } from 'lucide-react';
import LanguageSwitcher from './components/LanguageSwitcher';

// The landing page loads first; everything else arrives when it is opened
const loadPortal = () => import('./components/StudentPortal');
const StudentPortal = lazyPage(loadPortal);
const AdminPanel = lazyPage(() => import('./AdminPanel'));
const SummaryPage = lazyPage(() => import('./SummaryPage'));
const DashboardPage = lazyPage(() => import('./DashboardPage'));
const EvaluationPage = lazyPage(() => import('./components/student/EvaluationPage'));

const PUBLIC_KEY = "wise_public_v2"; // last sites, dates and documents, shown while the new copy loads
const OLD_KEYS = ["wise_sites", "wise_schedules", "wise_forms", "wise_portal_last_sync"];
const SETTINGS_KEY = "wise_site_settings";
const DEFAULT_TITLE = "WISE - Work Integrated Science Education Unit";

const settingsFromRows = (rows: any[]): SiteSettings => {
  const out: SiteSettings = {};
  if (!Array.isArray(rows)) return out;
  rows.forEach(r => {
    const k = String(r?.key || '');
    const v = String(r?.value || '');
    if (k === 'logo' || k === 'favicon' || k === 'siteTitle' || k === 'heroEmblem') (out as any)[k] = v;
    if (k === 'checklist') out.checklist = parseChecklist(v);
    if (k === 'evalCriteria') out.evalCriteria = parseCriteria(v);
  });
  return out;
};

/** Mentor evaluation link: #eval=TOKEN */
const hashEval = () => new URLSearchParams(window.location.hash.replace(/^#\??/, '')).get('eval') || '';

const hashView = (): 'summary' | 'stats' | null => {
  const params = new URLSearchParams(window.location.hash.replace(/^#\??/, ''));
  const v = params.get('view');
  return v === 'summary' || v === 'stats' ? v : null;
};
type View = 'landing' | 'dashboard' | 'summary' | 'stats';
/** Reloading stays on the same page; the home-screen icon (#me) opens the student's own page. */
const startView = (): View => hashView() || (window.location.hash === '#me' || window.history.state?.view === 'dashboard' ? 'dashboard' : 'landing');
// Rows from the public feed carry no names; they must never be written back to the sheet
const isAnonymous = (r: any) => String(r?.id || '').startsWith('anon-');
// How old the data may be before coming back to the page loads it again
const FRESH_STAFF = 15 * 1000, FRESH_PUBLIC = 3 * 60 * 1000;
interface PublicData { sites?: InternshipSite[]; schedules?: ScheduleEvent[]; forms?: DocumentForm[] }

const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(() => {
    const saved = device.get('wise_portal_lang') as Language | null;
    return saved && Object.values(Language).includes(saved) ? saved : Language.TH;
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => (device.get('wise_portal_theme') === 'dark' ? 'dark' : 'light'));

  const [viewState, setViewState] = useState<View>(startView);

  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => readJson(device.get(SETTINGS_KEY), {}));
  const [role, setRole] = useState<UserRole>(() => (tabStore.get('wise_role') === UserRole.ADMIN && getAdminKey() ? UserRole.ADMIN : UserRole.STUDENT));

  const [contextMenu, setContextMenu] = useState<{ x: number, y: number, visible: boolean }>({ x: 0, y: 0, visible: false });
  const [activeElement, setActiveElement] = useState<HTMLElement | null>(null);
  const [studentLoginMode, setStudentLoginMode] = useState<LoginMode | null>(null);

  // Data States
  const sanitizeData = useCallback((data: any[], prefix: string) => {
    if (!Array.isArray(data)) return [];
    const seen = new Set();
    return data.map((item, index) => {
      let id = item.id;
      // If ID is missing, but we have studentId, use it (specifically for studentStatuses) to prevent duplicates
      if (!id && prefix === 'st' && item.studentId) {
        id = `st-${item.studentId}`;
      }
      // If ID is missing, duplicate, or looks like a plain timestamp that might collide
      if (!id || seen.has(id)) {
        id = `${prefix}-${Date.now()}-${index}-${Math.random().toString(36).substr(2, 5)}`;
      }
      seen.add(id);
      return { ...item, id };
    });
  }, []);

  // Real data only: an example list here would look like real companies and dates when the server cannot be reached
  const [saved] = useState<PublicData>(() => readJson(device.get(PUBLIC_KEY), {}));
  const [sites, setSites] = useState<InternshipSite[]>(() => sanitizeData(saved.sites || [], 'site'));
  const [schedules, setSchedules] = useState<ScheduleEvent[]>(() => sanitizeData(saved.schedules || [], 'sch'));
  const [forms, setForms] = useState<DocumentForm[]>(() => sanitizeData(saved.forms || [], 'frm'));
  const [studentStatuses, setStudentStatuses] = useState<StudentStatusRecord[]>([]);
  // Who has a staff password; the passwords themselves never leave the server
  const [admins, setAdmins] = useState<AdminAccount[]>([]);

  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [dataVersion, setDataVersion] = useState<string>('0');
  const [lastSync, setLastSync] = useState<number | null>(null);
  // null = the first load has not finished; false = the last load failed
  const [online, setOnline] = useState<boolean | null>(null);
  const [activeMajor, setActiveMajor] = useState<Major | 'all'>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Values this browser just saved; ignore stale remote values for a short while
  const recentLocal = useRef<Record<string, { value: string; at: number }>>({});
  const [shareDenied, setShareDenied] = useState(false);
  const isFetchingRef = useRef(false);
  const hasDataRef = useRef(false);
  hasDataRef.current = studentStatuses.length > 0 || sites.length > 0;
  const lastSyncRef = useRef(0);

  const fetchFromSheets = useCallback(async (force = false) => {
    if (!SHEET_API_URL || isFetchingRef.current) return;

    if (!force && Date.now() - lastSyncRef.current < (getAdminKey() ? FRESH_STAFF : FRESH_PUBLIC)) return;

    isFetchingRef.current = true;
    if (!hasDataRef.current) {
      setIsLoading(true);
    }
    try {
      const cloudData = await request<any>(withCacheBust(SHEET_API_URL));
      if (!cloudData || !Array.isArray(cloudData.sites)) throw new Error('unexpected answer');

      // Staff and shared links read the full list separately; the public feed has no names
      const auth = viewerAuth();
      if (auth) {
        const full = await apiPost({ type: 'staffData', ...auth });
        if (full?.status === 'unauthorized') {
          cloudData.studentStatuses = [];
          if ('adminKey' in auth) window.dispatchEvent(new Event('wise-admin-unauthorized'));
          else setShareDenied(true);
        } else {
          cloudData.studentStatuses = Array.isArray(full?.studentStatuses) ? full.studentStatuses : undefined;
          setShareDenied(false);
        }
        // Signed in or out while this was loading: these rows belong to the other view
        if (JSON.stringify(auth) !== JSON.stringify(viewerAuth())) cloudData.studentStatuses = undefined;
      }

      if (cloudData.version) setDataVersion(String(cloudData.version));
      if (cloudData.sites) setSites(sanitizeData(cloudData.sites, 'site'));
      if (cloudData.schedules) setSchedules(sanitizeData(cloudData.schedules, 'sch'));
      if (cloudData.forms) setForms(sanitizeData(cloudData.forms, 'frm'));
      if (cloudData.studentStatuses) {
        const newStatuses = sanitizeData(cloudData.studentStatuses, 'st');
        setStudentStatuses(prev => {
          return newStatuses.map(incoming => {
            const recent = recentLocal.current[incoming.id] || (incoming.studentId ? recentLocal.current[incoming.studentId] : null);
            if (recent && (Date.now() - recent.at) < 15000) {
              return { ...incoming, supervisor: recent.value };
            }
            return incoming;
          });
        });
      }
      if (Array.isArray(cloudData.settings)) {
        setSiteSettings(settingsFromRows(cloudData.settings));
      }

      lastSyncRef.current = Date.now();
      setLastSync(lastSyncRef.current);
      setOnline(true);
      device.set(PUBLIC_KEY, JSON.stringify({ sites: cloudData.sites, schedules: cloudData.schedules, forms: cloudData.forms }));
    } catch (error) {
      console.error("Failed to fetch from Google Sheets:", error);
      setOnline(false);
    } finally {
      setIsLoading(false);
      isFetchingRef.current = false;
    }
  }, [sanitizeData]);

  /**
   * Saves one change to a shared list. The answer says whether it is really in the sheet; if it is not,
   * the list is loaded again so the screen never shows something that was not saved.
   */
  const saveShared: SaveShared = useCallback(async (type, action, payload) => {
    if ((payload.items || []).some(isAnonymous)) return { ok: false, message: 'anonymous rows' };
    setIsSyncing(true);
    try {
      const r = await apiPost<any>({ type, action, ...payload, adminKey: getAdminKey() });
      if (r?.status === 'unauthorized') { window.dispatchEvent(new Event('wise-admin-unauthorized')); return { ok: false, message: 'unauthorized' }; }
      if (r?.status !== 'success') { fetchFromSheets(true); return { ok: false, message: String(r?.message || '') }; }
      if (r.version) setDataVersion(String(r.version));
      setLastSync(Date.now());
      return { ok: true, message: '', data: r };
    } catch (error) {
      console.error(`Failed to save ${type} (${action}):`, error);
      fetchFromSheets(true);
      return { ok: false, message: 'network', error };
    } finally {
      setIsSyncing(false);
    }
  }, [fetchFromSheets]);

  useEffect(() => {
    fetchFromSheets(true);
    const again = () => { if (document.visibilityState === 'visible') fetchFromSheets(); };
    const back = () => fetchFromSheets(true); // the phone found a signal again
    document.addEventListener('visibilitychange', again);
    window.addEventListener('focus', again);
    window.addEventListener('online', back);
    return () => {
      document.removeEventListener('visibilitychange', again);
      window.removeEventListener('focus', again);
      window.removeEventListener('online', back);
    };
  }, [fetchFromSheets]);

  useEffect(() => {
    const handleContextMenu = (e: MouseEvent) => {
      // Fingers and pens keep the phone's own copy and paste menu
      const pointer = (e as PointerEvent).pointerType;
      if (pointer ? pointer !== 'mouse' : window.matchMedia('(pointer: coarse)').matches) return;
      e.preventDefault();
      setContextMenu({ x: e.clientX, y: e.clientY, visible: true });
      setActiveElement(e.target as HTMLElement);
    };
    const handleClick = () => setContextMenu(prev => ({ ...prev, visible: false }));
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('click', handleClick);
    return () => {
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('click', handleClick);
    };
  }, []);

  const handleCopy = () => {
    const selectedText = window.getSelection()?.toString();
    if (selectedText) navigator.clipboard.writeText(selectedText);
  };

  const handlePaste = async () => {
    if (activeElement && (activeElement instanceof HTMLInputElement || activeElement instanceof HTMLTextAreaElement)) {
      try {
        const text = await navigator.clipboard.readText();
        const start = activeElement.selectionStart || 0;
        const end = activeElement.selectionEnd || 0;
        const val = activeElement.value;
        activeElement.value = val.substring(0, start) + text + val.substring(end);
        activeElement.dispatchEvent(new Event('input', { bubbles: true }));
      } catch (err) { console.warn("Paste failed:", err); }
    }
  };

  useEffect(() => {
    // Check initial search params/hash
    const initial = hashView();
    if (window.location.hash === '#me') {
      // The landing page sits underneath, so the phone's back button leads there
      window.history.replaceState({ view: 'landing' }, '', window.location.pathname);
      window.history.pushState({ view: 'dashboard' }, '');
    } else if (initial || !window.history.state?.view) window.history.replaceState({ view: initial || 'landing' }, '');
    const handlePopState = (event: PopStateEvent) => {
      setViewState(hashView() || event.state?.view || 'landing');
    };

    const handleHashChange = () => {
      const v = hashView();
      if (v) {
        setViewState(v);
      } else if (window.location.hash === '' || window.location.hash === '#') {
        setViewState('landing');
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  useEffect(() => { device.set('wise_portal_lang', lang); document.documentElement.lang = lang; }, [lang]);

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    device.set('wise_portal_theme', theme);
  }, [theme]);

  // Wake the Apps Script backend early, so signing in does not wait for a cold start
  useEffect(() => { clearOldPrivateData(); OLD_KEYS.forEach(device.del); backendHasStudents(); }, []);

  // Get the next page ready while the landing page is being read
  useEffect(() => {
    if (viewState !== 'landing' || (navigator as any).connection?.saveData) return;
    const t = setTimeout(() => { loadPortal().catch(() => {}); }, 2500);
    return () => clearTimeout(t);
  }, [viewState]);

  // After a page reload in a staff session, fetch the staff list again with the session key
  useEffect(() => {
    if (role !== UserRole.ADMIN || !getAdminKey()) return;
    apiPost({ type: 'adminLogin', adminKey: getAdminKey() })
      .then(r => { if (r?.status === 'success' && Array.isArray(r.admins)) setAdmins(r.admins); else if (r?.status === 'unauthorized') window.dispatchEvent(new Event('wise-admin-unauthorized')); })
      .catch(() => {});
  }, [role]); // eslint-disable-line react-hooks/exhaustive-deps

  // Branding: persist and apply favicon + tab title
  useEffect(() => {
    device.set(SETTINGS_KEY, JSON.stringify(siteSettings));
    document.title = siteSettings.siteTitle?.trim() || DEFAULT_TITLE;
    let link = document.querySelector<HTMLLinkElement>('link[rel~="icon"]');
    if (siteSettings.favicon) {
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = siteSettings.favicon;
    } else if (link) {
      link.href = '/icons/icon-192.png';
    }
  }, [siteSettings]);

  const forceFetch = useCallback(() => fetchFromSheets(true), [fetchFromSheets]);

  // The server refused a write: the staff session is missing or the password changed
  useEffect(() => {
    const onUnauthorized = () => {
      if (!getAdminKey()) return; // already signed out by an earlier refusal
      alert('หมดเวลาการใช้งานของเจ้าหน้าที่ กรุณาเข้าสู่ระบบใหม่ (การแก้ไขล่าสุดอาจยังไม่ถูกบันทึก)');
      setAdminKey(null);
      setAdmins([]);
      setStudentStatuses([]);
      setRole(UserRole.STUDENT);
      tabStore.del('wise_role');
      setViewState('landing');
    };
    window.addEventListener('wise-admin-unauthorized', onUnauthorized);
    return () => window.removeEventListener('wise-admin-unauthorized', onUnauthorized);
  }, []);

  // Mentor evaluation links open a standalone form
  const [evalToken, setEvalToken] = useState(hashEval);
  useEffect(() => {
    const onHash = () => setEvalToken(hashEval());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const saveSiteSettings = useCallback(async (next: SiteSettings) => {
    const text: Record<string, string> = {
      logo: next.logo || '', favicon: next.favicon || '', siteTitle: next.siteTitle || '', heroEmblem: next.heroEmblem || '',
      checklist: next.checklist?.length ? JSON.stringify(next.checklist) : '',
      evalCriteria: next.evalCriteria?.length ? JSON.stringify(next.evalCriteria) : '',
    };
    const result = await saveShared('settings', '', { data: Object.entries(text).map(([key, value]) => ({ key, value })) });
    if (result.ok) setSiteSettings(next);
    return result;
  }, [saveShared]);

  /* ---------------- Live supervisor sync + field locks ---------------- */

  const [adminLiveActive, setAdminLiveActive] = useState(false);
  const [backendLive, setBackendLive] = useState<boolean | null>(null);

  const mergeLiveRows = useCallback((rows: LiveRow[]) => {
    const byId = new Map<string, LiveRow>();
    const bySid = new Map<string, LiveRow>();
    rows.forEach(r => { if (r.id) byId.set(String(r.id), r); if (r.studentId) bySid.set(String(r.studentId), r); });
    setStudentStatuses(prev => {
      let changed = false;
      const next = prev.map(s => {
        const r = byId.get(String(s.id)) || bySid.get(String(s.studentId));
        if (!r) return s;
        const remote = String(r.supervisor || '');
        if (remote === (s.supervisor || '')) return s;
        const recent = recentLocal.current[s.id];
        if (recent && Date.now() - recent.at < 15000 && remote !== recent.value) return s;
        changed = true;
        return { ...s, supervisor: remote, lastUpdated: Number(r.lastUpdated) || s.lastUpdated };
      });
      return changed ? next : prev;
    });
  }, []);

  const handleLiveSnapshot = useCallback((snap: LiveSnapshot) => {
    if (snap.unchanged) return;
    // Requested before a sign-in or sign-out: these rows belong to the other view
    if ((snap.studentStatuses || []).some(r => isAnonymous(r) === !!viewerAuth())) return;
    if (snap.version) {
      setDataVersion(String(snap.version));
    }

    if (Array.isArray(snap.studentStatuses) && snap.studentStatuses.length > 0) {
      const sanitized = sanitizeData(snap.studentStatuses, 'st');
      setStudentStatuses(prev => {
        return sanitized.map(incoming => {
          const recent = recentLocal.current[incoming.id] || (incoming.studentId ? recentLocal.current[incoming.studentId] : null);
          if (recent && (Date.now() - recent.at) < 15000) {
            return { ...incoming, supervisor: recent.value };
          }
          return incoming;
        });
      });
    }

    if (snap.changedSheet && snap.changedSheet !== 'studentStatuses') {
      fetchFromSheets(true);
    }
  }, [sanitizeData, fetchFromSheets]);

  // BroadcastChannel for instant (0ms) sync across multiple tabs/windows on same device
  const bcRef = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel !== 'undefined') {
      const bc = new BroadcastChannel('wise_sync_channel');
      bcRef.current = bc;
      bc.onmessage = (event) => {
        const { type: msgType, payload } = event.data || {};
        if (msgType === 'studentStatuses' && Array.isArray(payload)) {
          setStudentStatuses(sanitizeData(payload, 'st'));
        } else if (msgType === 'supervisor' && payload) {
          setStudentStatuses(prev => prev.map(s => s.id === payload.id ? { ...s, supervisor: payload.supervisor, lastUpdated: payload.lastUpdated } : s));
        } else if (msgType === 'reload') {
          fetchFromSheets(true);
        }
      };
      return () => {
        bc.close();
      };
    }
  }, [sanitizeData, fetchFromSheets]);

  const live = useLiveSupervisors({
    // Only screens where several people type at once need this. Students and visitors do not poll at all:
    // Google allows 30 requests at the same moment, and one open page used to send one every 3.5 seconds.
    enabled: viewState === 'summary' ? !!viewerAuth() && !shareDenied : role === UserRole.ADMIN && viewState === 'dashboard',
    intervalMs: viewState === 'summary' || adminLiveActive ? 5000 : 45000,
    currentVersion: dataVersion,
    onSnapshot: handleLiveSnapshot,
    onRows: mergeLiveRows,
  });
  const liveSupported = live.supported ?? backendLive;

  // One-shot backend capability check for admins (settings + locks need the new code.gs)
  useEffect(() => {
    if (role !== UserRole.ADMIN || backendLive !== null) return;
    fetchLive().then(s => setBackendLive(!!s)).catch(() => setBackendLive(false));
  }, [role, backendLive]);

  const handleSupervisorChange = useCallback(async (id: string, name: string, studentCode?: string): Promise<{ ok: boolean; lock?: FieldLock }> => {
    const before = studentStatuses.find(s => s.id === id || s.studentId === id);
    const updated = studentStatuses.map(s => (s.id === id || s.studentId === id) ? { ...s, supervisor: name, lastUpdated: Date.now() } : s);
    const target = updated.find(s => s.id === id || s.studentId === id);
    setStudentStatuses(updated);
    if (target) recentLocal.current[target.id] = { value: name, at: Date.now() };
    bcRef.current?.postMessage({ type: 'supervisor', payload: { id: target?.id || id, supervisor: name, lastUpdated: Date.now() } });

    if (liveSupported) {
      setIsSyncing(true);
      try {
        const res = await saveSupervisor(target?.id || id, studentCode || target?.studentId || '', name);
        if (res.ok) {
          if (res.version) {
            setDataVersion(String(res.version));
          }
          return { ok: true };
        }
        if ('lock' in res && res.lock) {
          // Someone else holds the field: roll back our optimistic value
          delete recentLocal.current[target?.id || id];
          setStudentStatuses(prev => prev.map(s => s.id === (target?.id || id) ? { ...s, supervisor: before?.supervisor || '' } : s));
          return { ok: false, lock: res.lock };
        }
      } catch (e) {
        console.error('saveSupervisor failed', e);
      } finally {
        setIsSyncing(false);
      }
    }
    if (!target || !getAdminKey()) { fetchFromSheets(true); return { ok: false }; }
    return { ok: (await saveShared('studentStatuses', 'update', { items: [{ id: target.id, supervisor: name, lastUpdated: Date.now() }] })).ok };
  }, [studentStatuses, liveSupported, saveShared, fetchFromSheets]);

  const currentT = useMemo(() => {
    const t = TRANSLATIONS[lang];
    return t || TRANSLATIONS[Language.TH];
  }, [lang]);

  const isRtl = lang === Language.AR;

  const handleAdminLogin = async (password: string): Promise<boolean> => {
    const pass = password.trim();
    if (!pass) return false;
    setIsSyncing(true);
    try {
      const r = await apiPost({ type: 'adminLogin', password: pass });
      if (r?.status !== 'success' || !r.token) {
        if (r?.message && r.message !== 'wrong_password') throw new Error(r.message);
        return false;
      }
      setStudentStatuses([]); // drop the rows without names before the full list arrives
      setAdminKey(r.token);
      setAdmins(Array.isArray(r.admins) ? r.admins : []);
      setRole(UserRole.ADMIN);
      tabStore.set('wise_role', UserRole.ADMIN);
      setViewState('dashboard');
      window.history.pushState({ view: 'dashboard' }, '');
      isFetchingRef.current = false;
      fetchFromSheets(true);
      return true;
    } finally {
      setIsSyncing(false);
    }
  };

  // Leaving the staff area always ends the staff session, so the next person at this screen starts signed out
  const endStaffSession = () => {
    const wasStaff = !!getAdminKey();
    if (wasStaff) apiPost({ type: 'adminLogin', op: 'logout', adminKey: getAdminKey() }).catch(() => {});
    setAdminKey(null);
    setAdmins([]);
    setRole(UserRole.STUDENT);
    tabStore.del('wise_role');
    if (wasStaff) { setStudentStatuses([]); isFetchingRef.current = false; fetchFromSheets(true); }
  };

  const enterPortal = (mode: LoginMode | null) => {
    endStaffSession();
    setStudentLoginMode(mode);
    setViewState('dashboard');
    window.history.pushState({ view: 'dashboard' }, '');
  };

  const handleLogout = () => {
    endStaffSession();
    setViewState('landing');
    if (window.history.state?.view === 'dashboard') window.history.back();
  };

  const getLocalized = (localized: LocalizedString) => {
    if (!localized) return '';
    return (localized as any)[lang] || localized['en'] || localized['th'] || '';
  };

  const filteredSites = sites.filter(s => {
    const localizedName = getLocalized(s.name).toLowerCase();
    const matchesMajor = activeMajor === 'all' || s.major === activeMajor;
    const matchesSearch = localizedName.includes(searchTerm.toLowerCase());
    return matchesMajor && matchesSearch;
  });

  const sortedSchedules = useMemo(() => {
    return [...schedules].sort((a, b) => (a.rawStartDate || '').localeCompare(b.rawStartDate || ''));
  }, [schedules]);

  // Nearest upcoming/ongoing schedule item for the landing page
  const today = isoOf(new Date());
  const upcomingEvent = sortedSchedules.find(s => (s.rawEndDate || s.rawStartDate || '') >= today);
  const nextEvent = upcomingEvent
    ? {
        label: getLocalized(upcomingEvent.event),
        date: (upcomingEvent.rawStartDate && upcomingEvent.rawStartDate > today ? upcomingEvent.rawStartDate : upcomingEvent.rawEndDate) || upcomingEvent.rawStartDate || '',
      }
    : null;

  const goLanding = () => {
    setViewState('landing');
    const hadNames = !!viewerAuth();
    window.history.pushState({ view: 'landing' }, '', window.location.pathname);
    if (hadNames && !viewerAuth()) { setStudentStatuses([]); fetchFromSheets(true); }
  };

  if (evalToken) {
    return <Suspense fallback={<PageLoading className="min-h-[100dvh]" />}><EvaluationPage token={evalToken} logo={siteSettings.logo} /></Suspense>;
  }

  // Names are shown only to staff and to people holding a current shared link
  if (viewState === 'summary' && (!viewerAuth() || shareDenied)) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-slate-50 dark:bg-slate-950">
        <div className="max-w-md text-center space-y-4">
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">ลิงก์นี้ใช้ไม่ได้แล้ว</h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">รายชื่อนักศึกษาเปิดได้เฉพาะจากลิงก์ล่าสุดของเจ้าหน้าที่ WISE กรุณาขอลิงก์ใหม่</p>
          <button onClick={goLanding} className="h-10 px-5 rounded-lg bg-[#630330] text-white text-sm font-medium">กลับหน้าแรก</button>
        </div>
      </div>
    );
  }

  if (viewState === 'summary') {
    return (
      <Suspense fallback={<PageLoading className="min-h-[100dvh]" />}><SummaryPage
        students={studentStatuses}
        onBack={goLanding}
        onSupervisorChange={handleSupervisorChange}
        fetchFromSheets={forceFetch}
        isLoading={isLoading}
        isSyncing={isSyncing}
        locks={live.locks}
        liveSupported={live.supported}
        lastLiveSync={live.lastSyncAt}
        logo={siteSettings.logo}
      /></Suspense>
    );
  }

  if (viewState === 'stats') {
    return (
      <Suspense fallback={<PageLoading className="min-h-[100dvh]" />}><DashboardPage
        students={studentStatuses}
        schedules={schedules}
        onBack={goLanding}
        fetchFromSheets={forceFetch}
        isLoading={isLoading}
        logo={siteSettings.logo}
      /></Suspense>
    );
  }

  if (viewState === 'landing') {
    return (
      <>
        <LandingPage
          lang={lang} setLang={setLang} currentT={currentT} isRtl={isRtl}
          onEnterDashboard={() => enterPortal(null)}
          onStudentLogin={() => enterPortal('login')}
          onStudentRegister={() => enterPortal('register')}
          onAdminLogin={handleAdminLogin}
          studentStatuses={studentStatuses}
          logo={siteSettings.logo}
          favicon={siteSettings.favicon}
          heroEmblem={siteSettings.heroEmblem}
          sitesCount={sites.filter(s => s.status !== 'archived').length}
          nextEvent={nextEvent}
        />
        {contextMenu.visible && (
          <div 
            className="fixed z-[9999] w-48 bg-white/90 dark:bg-slate-900/95 backdrop-blur-xl border border-slate-200 dark:border-white/10 rounded-2xl shadow-2xl py-1.5 reveal-anim overflow-hidden"
            style={{ top: contextMenu.y, left: contextMenu.x }}
          >
            <button onClick={handleCopy} className="w-full flex items-center gap-3 px-4 py-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
              <Copy size={16} className="text-[#630330] dark:text-[#D4AF37]" />
              <span className="text-xs font-black uppercase tracking-widest">{lang === Language.TH ? 'คัดลอก' : 'Copy'}</span>
            </button>
            <button onClick={handlePaste} className="w-full flex items-center gap-3 px-4 py-2.5 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors">
              <ClipboardList size={16} className="text-[#630330] dark:text-[#D4AF37]" />
              <span className="text-xs font-black uppercase tracking-widest">{lang === Language.TH ? 'วาง' : 'Paste'}</span>
            </button>
          </div>
        )}
      </>
    );
  }

  const isAdmin = role === UserRole.ADMIN;

  const majorChips: { id: Major | 'all', label: string, dot?: string }[] = [
    { id: 'all', label: currentT.allMajors },
    { id: Major.HALAL_FOOD, label: currentT.halalMajor, dot: 'bg-amber-500' },
    { id: Major.DIGITAL_TECH, label: currentT.digitalMajor, dot: 'bg-blue-500' },
    { id: Major.INFO_TECH, label: currentT.infoTechMajor, dot: 'bg-violet-500' },
    { id: Major.DATA_SCIENCE, label: currentT.dataScienceMajor, dot: 'bg-teal-500' },
  ];

  return (
    <div className={`${isAdmin ? 'wa h-[100dvh] overflow-hidden bg-slate-50 dark:bg-slate-950' : 'wp-root min-h-[100dvh]'} flex flex-col text-slate-900 dark:text-slate-100 transition-colors duration-300 ${isRtl ? 'rtl' : ''}`}>
      {!isAdmin && <div className="wl-pattern wl-bg wp-pattern" aria-hidden="true" />}
      {/* Thin top progress bar */}
      {(isLoading || isSyncing) && (
        <div className="fixed top-0 left-0 w-full h-0.5 z-[9999] pointer-events-none overflow-hidden">
          <div className="absolute top-0 h-full bg-[#630330] dark:bg-amber-400 animate-loading-bar"></div>
        </div>
      )}

      {isAdmin && (
      <header className="sticky top-0 z-[100] shrink-0 h-14 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-slate-800">
        <div className={`${isAdmin ? 'px-4 sm:px-6' : 'container mx-auto px-4'} h-full flex items-center justify-between gap-3`}>
          <button
            className="flex items-center gap-2.5 min-h-[44px] group"
            onClick={() => { setViewState('landing'); window.history.back(); }}
            title="กลับหน้าแรก"
          >
            {siteSettings.logo ? (
              <img src={siteSettings.logo} alt="โลโก้" className="h-8 max-w-[160px] object-contain" />
            ) : (
              <>
                <span className="w-8 h-8 rounded-lg bg-[#630330] text-[#D4AF37] flex items-center justify-center text-sm font-extrabold shadow-sm">W</span>
                <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white">WISE</span>
              </>
            )}
            {isAdmin && (
              <span className="hidden sm:inline-flex items-center h-6 px-2 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">ระบบหลังบ้าน</span>
            )}
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {isAdmin && (
              <div className="hidden xl:flex items-center gap-2 h-8 px-3 rounded-lg text-xs text-slate-500 dark:text-slate-400">
                {isLoading || isSyncing
                  ? <RefreshCw size={12} className="animate-spin text-amber-500" />
                  : <span className={`w-1.5 h-1.5 rounded-full ${online === false ? 'bg-rose-500' : 'bg-emerald-500'}`} />}
                {isLoading ? 'กำลังโหลด…' : isSyncing ? 'กำลังบันทึก…' : online === false ? 'เชื่อมต่อไม่ได้' : 'ข้อมูลล่าสุดแล้ว'}
              </div>
            )}
            <LanguageSwitcher currentLang={lang} onLanguageChange={setLang} variant="dropdown" tone="light" />
            <button
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className="wa-icon w-9 h-9 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition"
              title={theme === 'light' ? 'โหมดมืด' : 'โหมดสว่าง'}
            >
              {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <button
              onClick={handleLogout}
              className="wa-btn h-9 min-w-[44px] justify-center px-2.5 sm:px-3 flex items-center gap-2 rounded-lg text-sm font-medium text-slate-600 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-300 dark:hover:text-rose-400 dark:hover:bg-rose-500/10 transition"
              title={currentT.logout}
            >
              <LogOut size={16} />
              <span className="hidden sm:inline">{isAdmin ? 'ออกจากระบบ' : currentT.logout}</span>
            </button>
          </div>
        </div>
      </header>
      )}

      <Suspense fallback={<PageLoading className="flex-1" />}>
      {isAdmin ? (
        <div className="flex-1 min-h-0 flex">
          <AdminPanel
            sites={sites} setSites={setSites}
            studentStatuses={studentStatuses} setStudentStatuses={setStudentStatuses}
            schedules={schedules} setSchedules={setSchedules}
            forms={forms} setForms={setForms}
            currentT={currentT} lang={lang}
            admins={admins} setAdmins={setAdmins}
            fetchFromSheets={forceFetch}
            saveShared={saveShared}
            online={online}
            isLoading={isLoading}
            isSyncing={isSyncing}
            lastSync={lastSync}
            siteSettings={siteSettings}
            onSaveSiteSettings={saveSiteSettings}
            backendLive={liveSupported}
            liveLocks={live.locks}
            setLiveActive={setAdminLiveActive}
            onSupervisorChange={handleSupervisorChange}
          />
        </div>
      ) : (
        <StudentPortal
          lang={lang}
          setLang={setLang}
          currentT={currentT}
          studentStatuses={studentStatuses}
          checklist={siteSettings.checklist}
          emblem={siteSettings.favicon || siteSettings.logo}
          emblemIsIcon={!!siteSettings.favicon}
          theme={theme}
          onToggleTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}
          onLogout={handleLogout}
          onHome={() => { setViewState('landing'); window.history.go(window.history.state?.tab ? -2 : -1); }}
          isRtl={isRtl}
          sites={sites}
          schedules={schedules}
          forms={forms}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          activeMajor={activeMajor}
          setActiveMajor={setActiveMajor}
          majorChips={majorChips}
          initialLogin={studentLoginMode}
          online={online}
          onRetry={forceFetch}
        />
      )}
      </Suspense>
      {contextMenu.visible && (
        <div className="fixed z-[9999] w-44 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-xl shadow-xl py-1 reveal-anim overflow-hidden" style={{ top: contextMenu.y, left: contextMenu.x }}>
          <button onClick={handleCopy} className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"><Copy size={15} className="text-slate-400" />{lang === Language.TH ? 'คัดลอก' : 'Copy'}</button>
          <button onClick={handlePaste} className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"><ClipboardList size={15} className="text-slate-400" />{lang === Language.TH ? 'วาง' : 'Paste'}</button>
        </div>
      )}
    </div>
  );
};

export default App;
