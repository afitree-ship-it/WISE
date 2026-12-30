import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Building2, NotebookPen, Plus, Trash2, Check, RefreshCw, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, Users, Home, History, UserRound, Clock } from 'lucide-react';
import { Language } from '../../types';
import { LogbookData, StudentBundle, StudentRecordLite, Coworker, localDate, isoOf, netText, studentCall } from '../../studentApi';
import { readJson, tabStore } from '../../store';
import { PageLoading, lazyPage } from '../../lazyPage';
import { card, field, area, btnMain, btnSoft, label, hint, SectionHead, Notice, isTH, fmtDate, fmtTime, stOf } from './shared';

const MapPicker = lazyPage(() => import('./MapPicker'));
const DRAFT_KEY = 'wise_diary_draft';

interface Props {
  lang: Language;
  token: string;
  bundle: StudentBundle;
  record: StudentRecordLite;
  onPatch: (fn: (b: StudentBundle) => StudentBundle) => void;
  onExpired: () => void;
  part: LogPart;
  setPart: (p: LogPart) => void;
}
export type LogPart = 'diary' | 'org';

const T = {
  th: {
    orgTitle: 'ข้อมูลสถานประกอบการ', orgSub: 'กรอกครั้งเดียว แก้ไขได้ตลอดช่วงฝึก',
    orgName: 'ชื่อสถานประกอบการ', orgAddress: 'ที่อยู่สถานประกอบการ', orgAddressHint: 'ปักหมุดบนแผนที่ด้านล่าง ระบบจะเติมที่อยู่ให้ แก้ไขเพิ่มได้',
    openMap: 'เปิดใน Google Maps',
    mentor: 'พี่เลี้ยง', mentorName: 'ชื่อ-สกุลพี่เลี้ยง', mentorPos: 'ตำแหน่ง', phone: 'เบอร์โทร', fb: 'Facebook (ถ้ามี)', line: 'LINE ID (ถ้ามี)',
    me: 'ข้อมูลระหว่างฝึก', lodging: 'สถานที่พักระหว่างฝึก', lodgingPh: 'เช่น หอพักใกล้ที่ทำงาน',
    coworkers: 'นักศึกษาที่ร่วมปฏิบัติงาน', coName: 'ชื่อ-สกุล', coId: 'รหัสนักศึกษา (ถ้ามี)', addCo: 'เพิ่มเพื่อนร่วมฝึก', noCo: 'ยังไม่มี กด “เพิ่ม” ถ้ามีเพื่อนฝึกด้วยกัน',
    history: 'ประวัติโดยย่อของสถานประกอบการ', historyPh: 'ก่อตั้งเมื่อ… ดำเนินธุรกิจด้าน… จุดเด่น…',
    saveOrg: 'บันทึกข้อมูล', unsaved: 'มีการแก้ไขที่ยังไม่บันทึก', lastSaved: 'บันทึกล่าสุด',
    tabDiary: 'บันทึกรายวัน', tabOrg: 'สถานประกอบการ',
    diaryTitle: 'บันทึกการปฏิบัติงาน', diarySub: 'เลือกวัน แล้วจดสิ่งที่ทำและได้เรียนรู้ วันหยุดเว้นว่างได้',
    week: (n: number) => `สัปดาห์ที่ ${n}`, filled: (a: number) => `กรอกแล้ว ${a}/7 วัน`,
    dayPh: 'วันนี้ทำอะไร ได้เรียนรู้อะไร', future: 'ยังไม่ถึงวันนี้ เขียนได้เมื่อถึงวัน', autosave: 'ระบบบันทึกให้เองเมื่อพิมพ์เสร็จแล้วแตะที่อื่น', saveDay: 'บันทึก', thisWeek: 'ที่เขียนไว้ในสัปดาห์นี้', emptyWeek: 'สัปดาห์นี้ยังไม่มีบันทึก', today: 'วันนี้', dayFilled: 'เขียนแล้ว', short: ['จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส', 'อา'],
    inOut: 'เข้า–ออก', noDates: 'ยังไม่มีวันเริ่ม-สิ้นสุดการฝึกในระบบ จึงแสดงสัปดาห์ปัจจุบัน',
    days: ['จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์', 'อาทิตย์'],
  },
  en: {
    orgTitle: 'Workplace details', orgSub: 'Fill in once; you can edit any time during the placement',
    orgName: 'Organisation name', orgAddress: 'Address', orgAddressHint: 'Drop a pin on the map below to fill this in, then edit as needed',
    openMap: 'Open in Google Maps',
    mentor: 'Mentor', mentorName: 'Mentor name', mentorPos: 'Position', phone: 'Phone', fb: 'Facebook (optional)', line: 'LINE ID (optional)',
    me: 'During the placement', lodging: 'Where you stay', lodgingPh: 'e.g. dormitory near the office',
    coworkers: 'Fellow students at the same site', coName: 'Full name', coId: 'Student ID (optional)', addCo: 'Add a fellow student', noCo: 'None yet. Tap “Add” if you train with others.',
    history: 'Short history of the organisation', historyPh: 'Founded in… works in… known for…',
    saveOrg: 'Save workplace details', unsaved: 'Unsaved changes', lastSaved: 'Last saved',
    tabDiary: 'Daily log', tabOrg: 'Workplace',
    diaryTitle: 'Work log', diarySub: 'Pick a day, then note what you did and learned. Days off can stay empty.',
    week: (n: number) => `Week ${n}`, filled: (a: number) => `${a}/7 days filled`,
    dayPh: 'What did you do and learn today?', future: 'Not yet. You can write here when the day comes.', autosave: 'Saves by itself when you finish typing and tap elsewhere', saveDay: 'Save', thisWeek: 'Written this week', emptyWeek: 'Nothing written this week yet', today: 'Today', dayFilled: 'written', short: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'],
    inOut: 'In–out', noDates: 'No placement dates on record, so the current week is shown',
    days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  },
};

const mondayOf = (d: Date) => { const c = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const wd = (c.getDay() + 6) % 7; c.setDate(c.getDate() - wd); return c; };

const LogbookTab: React.FC<Props> = ({ lang, token, bundle, record, onPatch, onExpired, part, setPart }) => {
  const L = isTH(lang) ? T.th : T.en;
  const S = stOf(lang);
  const saved = bundle.logbooks[record.id];
  const [form, setForm] = useState<LogbookData>(() => ({ orgName: record.location || '', ...(saved?.data || {}) }));
  const [dirty, setDirty] = useState(false);
  const [orgState, setOrgState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [why, setWhy] = useState(''); // why the last save did not work
  const typed = useRef(0); // counts edits, to notice typing while a save is on its way

  useEffect(() => { setForm({ orgName: record.location || '', ...(bundle.logbooks[record.id]?.data || {}) }); setDirty(false); }, [record.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = <K extends keyof LogbookData>(k: K, v: LogbookData[K]) => { typed.current++; setForm(f => ({ ...f, [k]: v })); setDirty(true); setOrgState('idle'); };
  const coworkers = form.coworkers || [];
  const setCo = (i: number, p: Partial<Coworker>) => set('coworkers', coworkers.map((c, j) => (j === i ? { ...c, ...p } : c)));

  const saveOrg = async () => {
    setOrgState('saving');
    const at = typed.current;
    const data: LogbookData = { ...form, coworkers: coworkers.filter(c => c.name.trim()) };
    try {
      const r = await studentCall('saveLogbook', { token, recordId: record.id, data });
      if (r?.status === 'expired') return onExpired();
      if (r?.status !== 'success') { setWhy(r?.message === 'too_long' ? (isTH(lang) ? 'ข้อความยาวเกินไป กรุณาย่อให้สั้นลง' : 'The text is too long. Please shorten it.') : S.failed); setOrgState('error'); return; }
      onPatch(b => ({ ...b, logbooks: { ...b.logbooks, [record.id]: { data, updatedAt: r.updatedAt } } }));
      if (typed.current === at) { setDirty(false); setOrgState('saved'); } else setOrgState('idle');
    } catch (x) { setWhy(netText(x, isTH(lang))); setOrgState('error'); }
  };

  /* ---------- weekly diary ---------- */
  const today = localDate(bundle.today) || new Date();
  const start = localDate(record.startDate), end = localDate(record.endDate);
  const weeks = useMemo(() => {
    const first = mondayOf(start || today);
    const lastDay = end && start && end >= start ? end : (start ? new Date(Math.max(today.getTime(), start.getTime())) : today);
    const list: Date[] = [];
    for (const d = new Date(first); d <= lastDay && list.length < 60; d.setDate(d.getDate() + 7)) list.push(new Date(d));
    return list.length ? list : [mondayOf(today)];
  }, [record.startDate, record.endDate, bundle.today]); // eslint-disable-line react-hooks/exhaustive-deps
  // Open on this week; after the placement ends, on the last week
  const found = weeks.findIndex(w => today >= w && today < new Date(w.getFullYear(), w.getMonth(), w.getDate() + 7));
  const currentIdx = found >= 0 ? found : today > weeks[weeks.length - 1] ? weeks.length - 1 : 0;
  const [wi, setWi] = useState(currentIdx);
  useEffect(() => { setWi(currentIdx); }, [record.id, weeks.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // The day being written: today when it is in the shown week, otherwise the last day that has come
  const [dayIso, setDayIso] = useState('');
  const sending = useRef(new Set<string>());

  const diary = bundle.diary[record.id] || {};
  // Text that is not on the server yet survives a reload (this tab only)
  const [drafts, setDrafts] = useState<Record<string, string>>(() => { const kept = readJson<{ rid?: string; text?: Record<string, string> }>(tabStore.get(DRAFT_KEY), {}); return kept.rid === record.id && kept.text ? kept.text : {}; });
  const latest = useRef(drafts); latest.current = drafts;
  useEffect(() => { if (Object.keys(drafts).length) tabStore.set(DRAFT_KEY, JSON.stringify({ rid: record.id, text: drafts })); else tabStore.del(DRAFT_KEY); }, [drafts, record.id]);
  const [dayState, setDayState] = useState<Record<string, 'saving' | 'saved' | 'error'>>({});
  const attByDate = useMemo(() => Object.fromEntries((bundle.attendance[record.id] || []).map(a => [a.date, a])), [bundle.attendance, record.id]);

  const weekStart = weeks[Math.min(wi, weeks.length - 1)];
  const days = Array.from({ length: 7 }, (_, i) => new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + i));
  const textOf = (iso: string) => drafts[iso] ?? diary[iso] ?? '';
  const filled = days.filter(d => textOf(isoOf(d)).trim()).length;
  const past = days.filter(d => d <= today);
  const day = days.find(d => isoOf(d) === dayIso) || days.find(d => isoOf(d) === bundle.today) || past[past.length - 1] || days[0];
  const iso = isoOf(day), st = dayState[iso], att = attByDate[iso];
  const unsaved = drafts[iso] !== undefined && drafts[iso] !== (diary[iso] || '');
  const written = days.filter(d => isoOf(d) !== iso && textOf(isoOf(d)).trim());

  const stored = useRef(diary); stored.current = diary;
  const saveDay = async (iso: string) => {
    const text = latest.current[iso];
    if (text === undefined || sending.current.has(iso)) return;
    if (text === (stored.current[iso] || '')) { setDrafts(d => { const n = { ...d }; delete n[iso]; return n; }); return; }
    sending.current.add(iso);
    setDayState(s => ({ ...s, [iso]: 'saving' }));
    let again = false;
    try {
      const r = await studentCall('saveDiary', { token, recordId: record.id, date: iso, text });
      if (r?.status === 'expired') return onExpired();
      if (r?.status !== 'success') { setWhy(S.failed); setDayState(s => ({ ...s, [iso]: 'error' })); return; }
      onPatch(b => ({ ...b, diary: { ...b.diary, [record.id]: { ...(b.diary[record.id] || {}), [iso]: text } } }));
      again = latest.current[iso] !== undefined && latest.current[iso] !== text; // more was typed while it was saving
      setDrafts(d => { const n = { ...d }; if (n[iso] === text) delete n[iso]; return n; });
      setDayState(s => ({ ...s, [iso]: 'saved' }));
    } catch (x) { setWhy(netText(x, isTH(lang))); setDayState(s => ({ ...s, [iso]: 'error' })); } finally { sending.current.delete(iso); }
    if (again) setTimeout(() => save.current(iso), 1500);
  };
  const save = useRef(saveDay); save.current = saveDay; // the timers below must use the current session
  // Leaving for another app, or getting the connection back, saves what is waiting
  useEffect(() => {
    const flush = () => { if (document.visibilityState === 'hidden' || navigator.onLine) Object.keys(latest.current).forEach(k => { save.current(k); }); };
    const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('online', flush);
    return () => { document.removeEventListener('visibilitychange', onHide); window.removeEventListener('online', flush); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const mapsLink = form.lat && form.lng ? `https://www.google.com/maps?q=${form.lat},${form.lng}` : form.orgAddress ? `https://www.google.com/maps/search/${encodeURIComponent(form.orgAddress)}` : '';

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#630330]/[0.07] dark:bg-white/[0.07] sm:max-w-md" role="group">
        {([['diary', L.tabDiary, <NotebookPen size={18} />], ['org', L.tabOrg, <Building2 size={18} />]] as const).map(([id, text, icon]) => (
          <button key={id} type="button" onClick={() => setPart(id)} aria-pressed={part === id}
            className={`min-h-[46px] px-2 rounded-xl inline-flex items-center justify-center gap-2 text-[14.5px] transition ${part === id ? 'bg-white dark:bg-[#3a1a29] text-[#630330] dark:text-[#e8cf7a] font-medium shadow-sm' : 'text-[#6e5560] dark:text-slate-300'}`}>
            {icon}<span className="truncate">{text}</span>{id === 'org' && dirty && <span className="w-2 h-2 shrink-0 rounded-full bg-amber-500" aria-label={L.unsaved} />}
          </button>
        ))}
      </div>

      {/* ---------- workplace details ---------- */}
      {part === 'org' && <section>
        <SectionHead icon={<Building2 size={17} />} title={L.orgTitle} sub={L.orgSub} />
        <div className={`${card} p-4 sm:p-6 space-y-6`}>
          <div className="grid gap-4">
            <label className="block"><span className={label}>{L.orgName}</span>
              <input value={form.orgName || ''} onChange={e => set('orgName', e.target.value)} className={field} />
            </label>
            <div>
              <span className={label}>{L.orgAddress}</span>
              <textarea value={form.orgAddress || ''} onChange={e => set('orgAddress', e.target.value)} rows={3} className={area.replace('min-h-[96px]', 'min-h-[64px]')} />
              <span className={hint}>{L.orgAddressHint}</span>
            </div>
            <Suspense fallback={<PageLoading className="h-[260px]" />}><MapPicker lang={lang} value={form.lat && form.lng ? { lat: form.lat, lng: form.lng } : null}
              onChange={p => { typed.current++; setForm(f => ({ ...f, lat: p.lat, lng: p.lng })); setDirty(true); }}
              onAddress={a => setForm(f => (f.orgAddress?.trim() ? f : { ...f, orgAddress: a }))} /></Suspense>
            {mapsLink && <a href={mapsLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 min-h-[44px] text-[14.5px] text-[#630330] dark:text-[#e8cf7a] hover:underline w-fit"><ExternalLink size={17} />{L.openMap}</a>}
          </div>

          <div className="pt-5 border-t border-[#f3ebdf] dark:border-white/5">
            <p className="flex items-center gap-2 text-[15px] font-medium text-[#2a0a17] dark:text-white mb-3"><UserRound size={16} className="text-[#630330] dark:text-[#e8cf7a]" />{L.mentor}</p>
            <div className="grid sm:grid-cols-2 gap-4">
              <label className="block"><span className={label}>{L.mentorName}</span><input value={form.mentorName || ''} onChange={e => set('mentorName', e.target.value)} className={field} /></label>
              <label className="block"><span className={label}>{L.mentorPos}</span><input value={form.mentorPosition || ''} onChange={e => set('mentorPosition', e.target.value)} className={field} /></label>
              <label className="block"><span className={label}>{L.phone}</span><input value={form.mentorPhone || ''} inputMode="tel" onChange={e => set('mentorPhone', e.target.value)} className={field} /></label>
              <label className="block"><span className={label}>{L.fb}</span><input value={form.facebook || ''} onChange={e => set('facebook', e.target.value)} className={field} /></label>
              <label className="block sm:col-span-2 sm:max-w-[calc(50%-0.5rem)]"><span className={label}>{L.line}</span><input value={form.line || ''} onChange={e => set('line', e.target.value)} className={field} /></label>
            </div>
          </div>

          <div className="pt-5 border-t border-[#f3ebdf] dark:border-white/5 space-y-4">
            <p className="flex items-center gap-2 text-[15px] font-medium text-[#2a0a17] dark:text-white"><Home size={16} className="text-[#630330] dark:text-[#e8cf7a]" />{L.me}</p>
            <label className="block"><span className={label}>{L.lodging}</span><input value={form.lodging || ''} onChange={e => set('lodging', e.target.value)} placeholder={L.lodgingPh} className={field} /></label>
            <div>
              <span className={`${label} flex items-center gap-1.5`}><Users size={14} />{L.coworkers}</span>
              {coworkers.length === 0 && <p className="text-[12.5px] text-[#7a6270] dark:text-slate-400 mb-2">{L.noCo}</p>}
              <div className="space-y-2">
                {coworkers.map((c, i) => (
                  <div key={i} className="grid grid-cols-[minmax(0,1fr)_44px] sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_44px] gap-2 items-center">
                    <input value={c.name} onChange={e => setCo(i, { name: e.target.value })} placeholder={L.coName} className={`${field} col-span-2 sm:col-span-1`} aria-label={L.coName} />
                    <input value={c.studentId || ''} inputMode="numeric" onChange={e => setCo(i, { studentId: e.target.value })} placeholder={L.coId} className={field} aria-label={L.coId} />
                    <button type="button" onClick={() => set('coworkers', coworkers.filter((_, j) => j !== i))} className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-[#94808a] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10" aria-label={isTH(lang) ? 'เอาออก' : 'Remove'}><Trash2 size={18} /></button>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => set('coworkers', [...coworkers, { name: '' }])} className={`${btnSoft} mt-2`}><Plus size={15} />{L.addCo}</button>
            </div>
          </div>

          <div className="pt-5 border-t border-[#f3ebdf] dark:border-white/5">
            <label className="block"><span className={`${label} flex items-center gap-1.5`}><History size={14} />{L.history}</span>
              <textarea value={form.orgHistory || ''} onChange={e => set('orgHistory', e.target.value)} rows={5} placeholder={L.historyPh} className={area} />
            </label>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 pt-2">
            <span className="text-[13px] text-center sm:text-start text-[#7a6270] dark:text-slate-400">
              {orgState === 'error' ? <span className="text-rose-700 dark:text-rose-300" role="alert">{why}</span> : dirty ? <span className="text-amber-700 dark:text-amber-300">● {L.unsaved}</span> : saved?.updatedAt ? `${L.lastSaved} ${fmtDate(new Date(Number(saved.updatedAt)), lang)} ${fmtTime(Number(saved.updatedAt))}` : ''}
            </span>
            <button onClick={saveOrg} disabled={orgState === 'saving' || (!dirty && orgState !== 'error')} className={btnMain}>
              {orgState === 'saving' ? <RefreshCw size={16} className="animate-spin" /> : <Check size={16} />}{orgState === 'saved' && !dirty ? S.saved : L.saveOrg}
            </button>
          </div>
        </div>
      </section>}

      {/* ---------- daily log: one week of days, one day open at a time ---------- */}
      {part === 'diary' && <section>
        <SectionHead icon={<NotebookPen size={17} />} title={L.diaryTitle} sub={L.diarySub} />
        {!start && <div className="mb-3"><Notice tone="warn">{L.noDates}</Notice></div>}
        <div className={`${card} p-4 sm:p-5`}>
          <div className="flex items-center gap-1 -mx-2">
            <button onClick={() => { setDayIso(''); setWi(i => Math.max(0, i - 1)); }} disabled={wi === 0} className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[#630330] dark:text-[#e8cf7a] hover:bg-[#630330]/[0.07] disabled:opacity-30" aria-label={isTH(lang) ? 'สัปดาห์ก่อนหน้า' : 'Previous week'}><ChevronLeft size={22} className="rtl:rotate-180" /></button>
            <div className="relative min-w-0 flex-1 text-center">
              <p className="text-[15.5px] font-medium text-[#2a0a17] dark:text-white inline-flex items-center gap-1">{L.week(wi + 1)}<ChevronDown size={17} className="text-[#94808a]" /></p>
              <p className="text-[13px] text-[#7a6270] dark:text-slate-400">{fmtDate(days[0], lang, { day: 'numeric', month: 'short' })} – {fmtDate(days[6], lang)}</p>
              <select value={wi} onChange={e => { setDayIso(''); setWi(Number(e.target.value)); }} className="absolute inset-0 w-full h-full opacity-0 cursor-pointer text-[16px]" aria-label={isTH(lang) ? 'เลือกสัปดาห์' : 'Choose a week'}>
                {weeks.map((w, i) => <option key={i} value={i}>{L.week(i + 1)} · {fmtDate(w, lang, { day: 'numeric', month: 'short' })}</option>)}
              </select>
            </div>
            <button onClick={() => { setDayIso(''); setWi(i => Math.min(weeks.length - 1, i + 1)); }} disabled={wi >= weeks.length - 1} className="w-11 h-11 shrink-0 rounded-full flex items-center justify-center text-[#630330] dark:text-[#e8cf7a] hover:bg-[#630330]/[0.07] disabled:opacity-30" aria-label={isTH(lang) ? 'สัปดาห์ถัดไป' : 'Next week'}><ChevronRight size={22} className="rtl:rotate-180" /></button>
          </div>

          <div className="mt-3 -mx-3 sm:mx-0 grid grid-cols-7 gap-0.5 sm:gap-2">
            {days.map((d, i) => {
              const k = isoOf(d), on = k === iso, has = !!textOf(k).trim(), late = d > today;
              const outside = (start && d < start) || (end && d > end);
              return (
                <button key={k} onClick={() => setDayIso(k)} aria-pressed={on} aria-label={`${L.days[i]} ${fmtDate(d, lang)}${has ? ` ${L.dayFilled}` : ''}`}
                  className={`min-w-0 h-[66px] rounded-2xl flex flex-col items-center justify-center transition ${on ? 'bg-[#630330] text-white shadow-md shadow-[#630330]/25' : k === bundle.today ? 'bg-[#630330]/[0.08] dark:bg-white/10 text-[#630330] dark:text-[#e8cf7a]' : 'text-[#2a0a17] dark:text-slate-100 hover:bg-[#630330]/[0.05] dark:hover:bg-white/5'} ${!on && (late || outside) ? 'opacity-45' : ''}`}>
                  <span className={`text-[12.5px] leading-tight ${on ? 'text-white/80' : i >= 5 ? 'text-rose-700 dark:text-rose-300' : 'text-[#7a6270] dark:text-slate-400'}`}>{L.short[i]}</span>
                  <span className="wl-latin text-[18px] leading-tight font-bold tabular-nums">{d.getDate()}</span>
                  <span className={`mt-1 w-1.5 h-1.5 rounded-full ${has ? (on ? 'bg-[#e8cf7a]' : 'bg-emerald-500') : 'bg-transparent'}`} />
                </button>
              );
            })}
          </div>

          <div className="mt-4 pt-4 border-t border-[#f3ebdf] dark:border-white/5">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 mb-2.5">
              <p className="text-[15.5px] font-medium text-[#2a0a17] dark:text-white">{iso === bundle.today ? `${L.today} · ` : ''}{fmtDate(day, lang, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
              {att?.inTime && <span className="inline-flex items-center gap-1.5 px-2.5 min-h-[26px] rounded-full bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300 text-[13px] tabular-nums whitespace-nowrap"><Clock size={13} />{fmtTime(att.inTime)}–{att.outTime ? fmtTime(att.outTime) : '…'}</span>}
            </div>
            {day > today ? (
              <p className="py-6 text-center text-[14.5px] text-[#7a6270] dark:text-slate-400">{L.future}</p>
            ) : (
              <>
                <textarea key={iso} value={textOf(iso)} placeholder={L.dayPh} maxLength={5000}
                  onChange={e => { const v = e.target.value; setDrafts(dd => ({ ...dd, [iso]: v })); }}
                  onBlur={() => saveDay(iso)}
                  className={`${area.replace('min-h-[96px]', 'min-h-[160px]')} block`} aria-label={`${fmtDate(day, lang)}`} />
                <div className="mt-2.5 flex items-center justify-between gap-3">
                  <p className="min-w-0 text-[12.5px] leading-snug text-[#7a6270] dark:text-slate-400" role="status">
                    {st === 'saving' ? S.saving : st === 'error' ? <span className="text-rose-700 dark:text-rose-300">{why || S.failed}</span> : st === 'saved' && !unsaved ? <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300"><Check size={15} />{S.saved}</span> : L.autosave}
                  </p>
                  <button onClick={() => saveDay(iso)} disabled={!unsaved || st === 'saving'} className={`${btnMain} shrink-0`}>{st === 'saving' ? <RefreshCw size={17} className="animate-spin" /> : <Check size={18} />}{L.saveDay}</button>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="mt-4">
          <p className="flex items-center justify-between gap-3 px-1 mb-2 text-[14.5px] font-medium text-[#2a0a17] dark:text-white">{L.thisWeek}<span className="inline-flex items-center min-h-[26px] px-3 rounded-full bg-[#D4AF37]/15 text-[#7a5c0f] dark:text-[#e8cf7a] text-[13px] font-normal tabular-nums">{L.filled(filled)}</span></p>
          {written.length ? (
            <div className={`${card} overflow-hidden divide-y divide-[#f6efe4] dark:divide-white/5`}>
              {written.map(d => (
                <button key={isoOf(d)} onClick={() => { setDayIso(isoOf(d)); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className="w-full px-4 py-3 text-start hover:bg-[#faf6ef] dark:hover:bg-white/5 transition">
                  <span className="block text-[13px] text-[#7a6270] dark:text-slate-400">{fmtDate(d, lang, { weekday: 'long', day: 'numeric', month: 'short' })}</span>
                  <span className="mt-0.5 text-[14.5px] leading-relaxed text-[#2a0a17] dark:text-slate-100 line-clamp-3 break-words">{textOf(isoOf(d))}</span>
                </button>
              ))}
            </div>
          ) : filled === 0 && <p className="px-1 text-[14px] text-[#7a6270] dark:text-slate-400">{L.emptyWeek}</p>}
        </div>
      </section>}
    </div>
  );
};

export default LogbookTab;
