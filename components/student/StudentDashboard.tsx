import React, { useEffect, useMemo, useState } from 'react';
import { Award, BookOpen, ChevronLeft, ChevronRight, ClipboardList, Clock, FileText, Globe, Home, KeyRound, LayoutGrid, LogOut, Moon, RefreshCw, Smartphone, Sun } from 'lucide-react';
import { Language, DocumentForm, ScheduleEvent } from '../../types';
import { StudentBundle, StudentSession, netText } from '../../studentApi';
import { readJson, tabStore } from '../../store';
import { useInstall } from '../../install';
import { useTouchLayout, useWide } from '../../useTouchLayout';
import GlassTabBar, { GlassTab } from '../GlassTabBar';
import GlassSheet from '../GlassSheet';
import LanguageSwitcher from '../LanguageSwitcher';
import StudentArea, { StudentTab } from './StudentArea';
import { LogPart } from './LogbookTab';
import HomeTab, { HomeGo } from './HomeTab';
import DocsTab from './DocsTab';
import RequestTab, { Draft, newDraft } from './RequestTab';
import PasswordForm from './PasswordForm';
import StudentPhoto from './StudentPhoto';
import { Notice, isTH, sortRecords } from './shared';

interface Props {
  lang: Language;
  setLang: (l: Language) => void;
  session: StudentSession;
  bundle: StudentBundle;
  setBundle: React.Dispatch<React.SetStateAction<StudentBundle | null>>;
  onSession: (s: StudentSession, b: StudentBundle) => void;
  schedules: ScheduleEvent[];
  forms: DocumentForm[];
  emblem?: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onLogout: () => void;
  onExpired: () => void;
  onHome: () => void;
  refreshBundle: () => Promise<StudentBundle | null>;
}

type TabType = 'me' | StudentTab | 'request' | 'password' | 'docs_schedule';
const TABS: TabType[] = ['me', 'log', 'time', 'eval', 'request', 'password', 'docs_schedule'];
const DRAFT_KEY = 'wise_request_draft';
const LANGS: [Language, string][] = [[Language.TH, 'ไทย'], [Language.EN, 'English'], [Language.AR, 'العربية'], [Language.MS, 'Melayu']];

/** The signed-in student's app. Phones and tablets move around with the glass bar at the bottom, computers with the row at the top. */
const StudentDashboard: React.FC<Props> = ({
  lang, setLang, session, bundle, setBundle, onSession, schedules, forms, emblem, theme, onToggleTheme, onLogout, onExpired, onHome, refreshBundle,
}) => {
  const th = isTH(lang);
  const touch = useTouchLayout();
  const wide = useWide(640);
  // Reloading the page stays on the same tab
  const [tab, setTab] = useState<TabType>(() => (TABS.includes(window.history.state?.tab) ? window.history.state.tab : 'me'));
  const [menu, setMenu] = useState(false);
  // A half-written request survives a reload (this tab only)
  const [draft, setDraft] = useState<Draft | null>(() => {
    const kept = readJson<{ sid?: string; draft?: Draft }>(tabStore.get(DRAFT_KEY), {});
    return kept.sid === bundle.studentId && kept.draft?.data ? kept.draft : null;
  });
  useEffect(() => { if (draft) tabStore.set(DRAFT_KEY, JSON.stringify({ sid: bundle.studentId, draft })); else tabStore.del(DRAFT_KEY); }, [draft, bundle.studentId]);
  const [stale, setStale] = useState('');
  const install = useInstall();
  const [iosHelp, setIosHelp] = useState(false);
  const [logPart, setLogPart] = useState<LogPart>('diary');
  const [refreshing, setRefreshing] = useState(false);
  const mustChange = !!bundle.account?.mustChange;
  const name = bundle.account?.name || sortRecords(bundle.records)[0]?.name || '';
  const patch = (fn: (b: StudentBundle) => StudentBundle) => setBundle(b => (b ? fn(b) : b));

  useEffect(() => { window.scrollTo(0, 0); }, []); // the page before login may have been scrolled down
  // The phone's back button returns to the home tab first, instead of leaving the site
  useEffect(() => {
    const back = (e: PopStateEvent) => { setMenu(false); setTab((e.state?.tab as TabType) || 'me'); };
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  const go = (t: TabType) => {
    setMenu(false);
    if (t === tab) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (t === 'me' && window.history.state?.tab) window.history.back();
    else if (t !== 'me') window.history[window.history.state?.tab ? 'replaceState' : 'pushState']({ view: 'dashboard', tab: t }, '');
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  const goFromHome = (t: HomeGo) => {
    if (t === 'diary' || t === 'org') { setLogPart(t); go('log'); } else go(t);
  };

  const refresh = async () => {
    setRefreshing(true); setStale('');
    try { await refreshBundle(); } catch (e) { setStale(netText(e, th)); } finally { setRefreshing(false); }
  };

  const names: Record<TabType, { bar: string; title: string; icon: React.ReactNode }> = {
    me: { bar: th ? 'หน้าหลัก' : 'Home', title: th ? 'หน้าหลัก' : 'Home', icon: <Home /> },
    request: { bar: th ? 'คำร้อง' : 'Requests', title: th ? 'คำร้องขอฝึก' : 'Requests', icon: <ClipboardList /> },
    log: { bar: th ? 'บันทึก' : 'Logbook', title: th ? 'สมุดบันทึก' : 'Logbook', icon: <BookOpen /> },
    time: { bar: th ? 'ลงเวลา' : 'Clock in', title: th ? 'ลงเวลาฝึกงาน' : 'Clock in', icon: <Clock /> },
    eval: { bar: th ? 'ประเมิน' : 'Evaluation', title: th ? 'ผลการประเมิน' : 'Evaluation', icon: <Award /> },
    docs_schedule: { bar: th ? 'เอกสาร' : 'Documents', title: th ? 'เอกสารและกำหนดการ' : 'Documents and dates', icon: <FileText /> },
    password: { bar: '', title: th ? 'เปลี่ยนรหัสผ่าน' : 'Change password', icon: <KeyRound /> },
  };
  const returned = bundle.requests.filter(r => r.status === 'returned').length;
  const main: TabType[] = ['me', 'request', 'log', 'time'];
  const more: TabType[] = ['eval', 'docs_schedule'];
  const inBar = wide ? [...main, ...more] : main;
  const barTabs: GlassTab[] = [
    ...inBar.map(id => ({ id, label: names[id].bar, icon: names[id].icon, badge: id === 'request' ? returned : 0 })),
    { id: 'menu', label: th ? 'เมนู' : 'Menu', icon: <LayoutGrid /> },
  ];
  const barActive = menu || !inBar.includes(tab) ? 'menu' : tab;

  const events = useMemo(() => {
    const today = bundle.today;
    return schedules
      .filter(s => !(s.rawEndDate || s.rawStartDate) || (s.rawEndDate || s.rawStartDate)! >= today)
      .sort((a, b) => (a.rawStartDate || '9').localeCompare(b.rawStartDate || '9'));
  }, [schedules, bundle.today]);

  const showPassword = mustChange || tab === 'password';
  const area = !showPassword && (tab === 'log' || tab === 'time' || tab === 'eval') ? tab : null;
  const icon = 'w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[#6e5560] dark:text-slate-300 hover:bg-[#630330]/[0.06] dark:hover:bg-white/10 transition';
  const row = 'w-full min-h-[54px] flex items-center gap-3.5 px-3.5 rounded-2xl text-start text-[15.5px] hover:bg-[#630330]/[0.05] dark:hover:bg-white/5 active:bg-[#630330]/10 dark:active:bg-white/10 transition';
  const rowIcon = 'w-9 h-9 shrink-0 rounded-xl flex items-center justify-center bg-[#630330]/[0.07] dark:bg-white/[0.07] text-[#630330] dark:text-[#e8cf7a] [&>svg]:w-[19px] [&>svg]:h-[19px]';
  const chevron = <ChevronRight size={18} className="ms-auto shrink-0 text-[#b9a48f] rtl:rotate-180" />;

  return (
    <div className="wp relative z-10 flex-1 flex flex-col text-[#2a0a17] dark:text-slate-100">
      <header className="sticky top-0 z-40 bg-[#fdfaf4]/85 dark:bg-[#1a0911]/85 backdrop-blur-xl border-b border-[#efe4d2] dark:border-white/10 pt-[env(safe-area-inset-top)]">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 h-[60px] flex items-center gap-2.5">
          {touch && !mustChange && !inBar.includes(tab) ? (
            <button onClick={() => go('me')} className={icon} aria-label={th ? 'กลับหน้าหลัก' : 'Back to home'}><ChevronLeft size={24} className="rtl:rotate-180" /></button>
          ) : (
            <button onClick={() => (mustChange ? undefined : go('me'))} className="w-11 h-11 shrink-0 flex items-center justify-center" aria-label={th ? 'หน้าหลัก' : 'Home'}>
              {emblem
                ? <span className="w-10 h-10 rounded-full bg-white ring-1 ring-[#efe4d2] dark:ring-white/10 overflow-hidden flex items-center justify-center"><img src={emblem} alt="" className="w-full h-full object-contain p-0.5" /></span>
                : <span className="wl-latin w-10 h-10 rounded-full bg-[#630330] text-[#e8cf7a] flex items-center justify-center text-[11px] font-extrabold">WISE</span>}
            </button>
          )}
          <p className="min-w-0 flex-1 truncate text-[17.5px] font-medium text-[#2a0a17] dark:text-white">{mustChange ? names.password.title : names[tab].title}</p>
          {!mustChange && <button onClick={refresh} disabled={refreshing} className={icon} aria-label={th ? 'อัปเดตข้อมูล' : 'Refresh'} title={th ? 'อัปเดตข้อมูล' : 'Refresh'}><RefreshCw size={19} className={refreshing ? 'animate-spin' : ''} /></button>}
          {touch ? (
            <button onClick={() => setMenu(true)} className="w-11 h-11 shrink-0 flex items-center justify-center" aria-label={th ? 'เมนูของฉัน' : 'My menu'}>
              <StudentPhoto src={bundle.photo} name={name} className="w-10 h-10 rounded-full text-[17px] ring-2 ring-white dark:ring-white/20" />
            </button>
          ) : (
            <>
              <LanguageSwitcher currentLang={lang} onLanguageChange={setLang} variant="dropdown" tone="light" />
              <button onClick={onToggleTheme} className={icon} aria-label={theme === 'light' ? (th ? 'โหมดมืด' : 'Dark mode') : (th ? 'โหมดสว่าง' : 'Light mode')}>{theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}</button>
              {!mustChange && <button onClick={() => go('password')} className={icon} aria-label={names.password.title} title={names.password.title}><KeyRound size={19} /></button>}
              <button onClick={onHome} className={icon} aria-label={th ? 'หน้าแรกเว็บไซต์ WISE' : 'WISE website'} title={th ? 'หน้าแรกเว็บไซต์ WISE' : 'WISE website'}><Globe size={19} /></button>
              <button onClick={onLogout} className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-full border border-[#e6d9c4] dark:border-white/10 text-[14px] text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition"><LogOut size={17} />{th ? 'ออกจากระบบ' : 'Log out'}</button>
            </>
          )}
        </div>
        {!touch && !mustChange && (
          <nav className="max-w-6xl mx-auto px-6 pb-2.5 flex gap-1.5" aria-label={th ? 'เมนูหลัก' : 'Main menu'}>
            {[...main, ...more].map(id => (
              <button key={id} onClick={() => go(id)} aria-current={tab === id ? 'page' : undefined}
                className={`min-h-[44px] inline-flex items-center gap-2 px-4 rounded-full text-[14.5px] whitespace-nowrap transition [&>svg]:w-[18px] [&>svg]:h-[18px] ${tab === id ? 'bg-[#630330] text-white' : 'text-[#6e5560] dark:text-slate-300 hover:bg-[#630330]/[0.06] dark:hover:bg-white/10'}`}>
                {names[id].icon}{names[id].title}{id === 'request' && returned > 0 && <b className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#c4193f] text-white text-[12px] leading-5 text-center font-semibold">{returned}</b>}
              </button>
            ))}
          </nav>
        )}
      </header>

      <main className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6 ${touch && !mustChange ? 'lg-space' : 'pb-12'}`}>
        {stale && <div className="mb-4" role="alert"><Notice tone="warn">{stale} {th ? 'ข้อมูลที่เห็นเป็นข้อมูลก่อนหน้านี้' : 'You are looking at earlier data.'}</Notice></div>}
        {showPassword ? (
          <PasswordForm lang={lang} token={session.token} forced={mustChange} onDone={onSession} onExpired={onExpired} />
        ) : tab === 'me' ? (
          <HomeTab lang={lang} token={session.token} bundle={bundle} name={name} events={events} go={goFromHome} onPatch={patch} onExpired={onExpired}
            onStartRequest={type => { setDraft(newDraft(type, bundle)); go('request'); }} />
        ) : tab === 'request' ? (
          <RequestTab lang={lang} token={session.token} bundle={bundle} forms={forms} draft={draft} setDraft={setDraft} onPatch={patch} onRefresh={refreshBundle} onExpired={onExpired} />
        ) : tab === 'docs_schedule' ? (
          <DocsTab lang={lang} forms={forms} events={events} />
        ) : null}
        {!mustChange && <StudentArea lang={lang} tab={area} token={session.token} bundle={bundle} setBundle={patch} refresh={refreshBundle} onExpired={onExpired} onRequest={() => go('request')} logPart={logPart} setLogPart={setLogPart} />}
        {mustChange && touch && <button onClick={onLogout} className="mt-4 min-h-[44px] px-2 inline-flex items-center gap-2 text-[14.5px] text-rose-700 dark:text-rose-300"><LogOut size={18} />{th ? 'ออกจากระบบ' : 'Log out'}</button>}
      </main>

      {touch && !mustChange && (
        <>
          <GlassTabBar tabs={barTabs} active={barActive} label={th ? 'เมนูหลัก' : 'Main menu'} onSelect={id => (id === 'menu' ? setMenu(true) : go(id as TabType))} />
          <GlassSheet open={menu} onClose={() => setMenu(false)} title={th ? 'เมนู' : 'Menu'} closeLabel={th ? 'ปิดเมนู' : 'Close menu'}>
            <div className="flex items-center gap-3.5 px-3.5 pb-3">
              <StudentPhoto src={bundle.photo} name={name} className="w-12 h-12 rounded-2xl text-[20px]" />
              <div className="min-w-0">
                <p className="text-[15.5px] leading-snug font-medium break-words">{name}</p>
                <p className="wl-latin text-[13px] text-[#7a6270] dark:text-slate-400 tabular-nums">{bundle.studentId}</p>
              </div>
            </div>
            <div className="border-t border-[#efe4d2] dark:border-white/10 pt-2">
              {more.filter(id => !inBar.includes(id)).map(id => <button key={id} onClick={() => go(id)} className={row}><span className={rowIcon}>{names[id].icon}</span>{names[id].title}{chevron}</button>)}
              <button onClick={() => go('password')} className={row}><span className={rowIcon}><KeyRound /></span>{names.password.title}{chevron}</button>
              {install.way && (
                <button onClick={() => (install.way === 'ios' ? setIosHelp(v => !v) : install.ask())} aria-expanded={install.way === 'ios' ? iosHelp : undefined} className={row}>
                  <span className={rowIcon}><Smartphone /></span>
                  <span className="min-w-0 py-1.5">{th ? 'เพิ่ม WISE ไว้ที่หน้าจอโฮม' : 'Add WISE to your home screen'}
                    {iosHelp && <span className="block mt-0.5 text-[13px] leading-snug text-[#7a6270] dark:text-slate-400">{th ? 'เปิดเว็บด้วย Safari แตะปุ่มแชร์ แล้วเลือก “เพิ่มไปยังหน้าจอโฮม”' : 'In Safari, tap Share, then “Add to Home Screen”.'}</span>}
                  </span>
                </button>
              )}
              <button onClick={onToggleTheme} role="switch" aria-checked={theme === 'dark'} className={row}>
                <span className={rowIcon}>{theme === 'dark' ? <Moon /> : <Sun />}</span>{th ? 'โหมดมืด' : 'Dark mode'}
                <span className={`ms-auto w-[52px] h-[31px] p-[3px] rounded-full transition-colors ${theme === 'dark' ? 'bg-[#D4AF37]' : 'bg-[#dccfc0]'}`}><span className={`block w-[25px] h-[25px] rounded-full bg-white shadow transition-transform ${theme === 'dark' ? 'translate-x-[21px] rtl:-translate-x-[21px]' : ''}`} /></span>
              </button>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#630330]/[0.06] dark:bg-white/[0.06]" role="group" aria-label={th ? 'ภาษา' : 'Language'}>
              {LANGS.map(([code, text]) => <button key={code} onClick={() => setLang(code)} aria-pressed={lang === code} className={`min-h-[44px] rounded-xl text-[14px] transition ${lang === code ? 'bg-[#630330] text-white shadow' : ''}`}>{text}</button>)}
            </div>
            <div className="mt-2 pt-2 border-t border-[#efe4d2] dark:border-white/10">
              <button onClick={() => { setMenu(false); onHome(); }} className={row}><span className={rowIcon}><Globe /></span>{th ? 'หน้าแรกเว็บไซต์ WISE' : 'WISE website'}{chevron}</button>
              <button onClick={() => { setMenu(false); onLogout(); }} className={`${row} text-rose-700 dark:text-rose-300`}><span className={`${rowIcon} !bg-rose-50 dark:!bg-rose-500/10 !text-rose-700 dark:!text-rose-300`}><LogOut /></span>{th ? 'ออกจากระบบ' : 'Log out'}</button>
            </div>
          </GlassSheet>
        </>
      )}
    </div>
  );
};

export default StudentDashboard;
