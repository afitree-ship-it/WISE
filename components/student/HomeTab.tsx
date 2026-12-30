import React, { useState } from 'react';
import { Camera, RefreshCw, ClipboardList, Clock, NotebookPen, Building2, MapPin, ClipboardCheck, ChevronRight, CheckCircle2, CalendarDays, Plus, GraduationCap } from 'lucide-react';
import { Language, ScheduleEvent } from '../../types';
import { NetError, RequestType, StudentBundle, localDate, netText, studentCall } from '../../studentApi';
import { squarePhoto } from '../../imageUtils';
import { localize } from '../../localize';
import StudentPhoto from './StudentPhoto';
import ProfileTab from './ProfileTab';
import { btnMain, card, fmtDate, fmtTime, isTH, majorName, sortRecords, statusCls, statusName, typeName } from './shared';

/** 'diary' and 'org' are the two halves of the logbook tab */
export type HomeGo = 'request' | 'diary' | 'org' | 'time' | 'eval' | 'docs_schedule';
interface Props {
  lang: Language; token: string; bundle: StudentBundle; name: string; events: ScheduleEvent[];
  go: (t: HomeGo) => void; onStartRequest: (type: RequestType) => void;
  onPatch: (fn: (b: StudentBundle) => StudentBundle) => void; onExpired: () => void;
}

const T = {
  th: {
    photo: 'เปลี่ยนรูปประจำตัว', photoFail: 'อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่', photoDrive: 'ระบบยังเก็บรูปไม่ได้ กรุณาแจ้งเจ้าหน้าที่',
    todo: 'สิ่งที่ต้องทำตอนนี้', none: 'ไม่มีงานค้าง', noneSub: 'วันนี้ทำครบแล้ว',
    startTitle: 'เริ่มยื่นคำร้อง', startSub: 'เลือกแบบที่ต้องการ กรอกแบบฟอร์ม 5 ขั้นสั้นๆ แล้วรอเจ้าหน้าที่ตรวจ', intern: 'ขอฝึกงาน', coop: 'ขอสหกิจศึกษา',
    returned: 'คำร้องถูกส่งกลับให้แก้ไข', waiting: 'คำร้องกำลังรอเจ้าหน้าที่พิจารณา',
    area: 'กำหนดพื้นที่ทำงาน', areaSub: 'ทำครั้งเดียวก่อนลงเวลาครั้งแรก', in: 'ลงเวลาเข้างานวันนี้', inSub: 'ยังไม่ได้ลงเวลา', out: 'ลงเวลาออกงาน', outSub: (t: string) => `เข้างานแล้วเมื่อ ${t} น.`,
    diary: 'เขียนบันทึกของวันนี้', diarySub: 'วันนี้ทำอะไร ได้เรียนรู้อะไร', org: 'กรอกข้อมูลสถานประกอบการและพี่เลี้ยง', orgSub: 'กรอกครั้งเดียว แก้ไขได้ภายหลัง',
    eval: 'ส่งแบบประเมินให้พี่เลี้ยง', evalSub: 'ใกล้จบการฝึกแล้ว', events: 'กำหนดการที่กำลังจะมาถึง', all: 'ดูทั้งหมด',
  },
  en: {
    photo: 'Change profile photo', photoFail: 'Could not upload the photo. Please try again.', photoDrive: 'Photo storage is not ready yet. Please tell WISE staff.',
    todo: 'To do now', none: 'Nothing waiting', noneSub: 'You are done for today',
    startTitle: 'Send a request', startSub: 'Pick a type, fill in 5 short steps, then wait for staff to review it', intern: 'Internship', coop: 'Co-op',
    returned: 'Your request needs changes', waiting: 'Your request is waiting for staff',
    area: 'Set your work area', areaSub: 'Once, before you first clock in', in: 'Clock in for today', inSub: 'Not clocked in yet', out: 'Clock out', outSub: (t: string) => `Clocked in at ${t}`,
    diary: 'Write today’s log', diarySub: 'What did you do and learn?', org: 'Add workplace and mentor details', orgSub: 'Fill in once, edit any time',
    eval: 'Send the evaluation to your mentor', evalSub: 'Your placement ends soon', events: 'Coming up', all: 'See all',
  },
};

interface Task { icon: React.ReactNode; title: string; sub: string; to: HomeGo; hot?: boolean }

/** First screen after signing in: who I am, what to do now, what is next, and my placement. */
const HomeTab: React.FC<Props> = ({ lang, token, bundle, name, events, go, onStartRequest, onPatch, onExpired }) => {
  const L = isTH(lang) ? T.th : T.en;
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const sorted = sortRecords(bundle.records);
  const record = sorted.find(r => r.status === 'accepted') || sorted[0] || null;
  const major = bundle.account?.major || record?.major || '';

  const upload = async (f: File) => {
    setBusy(true); setErr('');
    const before = bundle.photo;
    try {
      const data = await squarePhoto(f);
      onPatch(b => ({ ...b, photo: data }));
      const r = await studentCall('setPhoto', { token, data });
      if (r?.status === 'expired') return onExpired();
      if (r?.status !== 'success') throw new Error(r?.message || '');
      if (r.photo) onPatch(b => ({ ...b, photo: r.photo }));
    } catch (e: any) {
      onPatch(b => ({ ...b, photo: before }));
      setErr(e instanceof NetError ? netText(e, isTH(lang)) : String(e?.message || '').startsWith('drive') ? L.photoDrive : L.photoFail);
    } finally { setBusy(false); }
  };

  const tasks: Task[] = [];
  const open = [...bundle.requests].sort((a, b) => b.updatedAt - a.updatedAt).find(r => r.status === 'returned' || r.status === 'submitted');
  if (open?.status === 'returned') tasks.push({ icon: <ClipboardList size={20} />, title: L.returned, sub: open.staffNote || typeName(open.type, lang), to: 'request', hot: true });
  if (record) {
    const today = localDate(bundle.today) || new Date(), start = localDate(record.startDate), end = localDate(record.endDate);
    const active = (!start || today >= start) && (!end || today <= end);
    const clock = (bundle.attendance[record.id] || []).find(a => a.date === bundle.today);
    const org = bundle.logbooks[record.id]?.data;
    if (active) {
      if (!bundle.workplaces[record.id]) tasks.push({ icon: <MapPin size={20} />, title: L.area, sub: L.areaSub, to: 'time' });
      else if (!clock?.inTime) tasks.push({ icon: <Clock size={20} />, title: L.in, sub: L.inSub, to: 'time' });
      else if (!clock.outTime) tasks.push({ icon: <Clock size={20} />, title: L.out, sub: L.outSub(fmtTime(clock.inTime)), to: 'time' });
      if (!(bundle.diary[record.id]?.[bundle.today] || '').trim()) tasks.push({ icon: <NotebookPen size={20} />, title: L.diary, sub: L.diarySub, to: 'diary' });
    }
    if (!org?.mentorName) tasks.push({ icon: <Building2 size={20} />, title: L.org, sub: L.orgSub, to: 'org' });
    if (end && !(bundle.evaluations[record.id] || []).length && end.getTime() - today.getTime() < 14 * 86400000) tasks.push({ icon: <ClipboardCheck size={20} />, title: L.eval, sub: L.evalSub, to: 'eval' });
  }
  if (open?.status === 'submitted') tasks.push({ icon: <ClipboardList size={20} />, title: L.waiting, sub: `${typeName(open.type, lang)} · ${open.data.orgName || ''}`, to: 'request' });

  return (
    <div className="space-y-4">
      {/* who I am */}
      <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#6d0436] via-[#590229] to-[#3a011a] text-white p-4 sm:p-6 shadow-lg shadow-[#630330]/15">
        <div className="wl-pattern opacity-[0.13]" aria-hidden="true" />
        <div className="relative flex items-center gap-4">
          <label className="relative shrink-0 cursor-pointer rounded-[22px] focus-within:ring-2 focus-within:ring-[#e8cf7a]" title={L.photo}>
            <StudentPhoto src={bundle.photo} name={name} className="w-[76px] h-[76px] sm:w-24 sm:h-24 rounded-[22px] text-[32px] ring-2 ring-[#e8cf7a]/60" />
            <span className="absolute -bottom-1.5 -end-1.5 w-8 h-8 rounded-full bg-white text-[#630330] flex items-center justify-center shadow-md">
              {busy ? <RefreshCw size={15} className="animate-spin" /> : <Camera size={16} />}
            </span>
            <input type="file" accept="image/*" aria-label={L.photo} className="sr-only" disabled={busy} onChange={e => { const f = e.target.files?.[0]; e.currentTarget.value = ''; if (f) upload(f); }} />
          </label>
          <div className="min-w-0 flex-1">
            <h1 className="text-[18px] sm:text-[23px] leading-snug font-medium break-words [text-wrap:balance]">{name || bundle.studentId}</h1>
            <p className="mt-1 text-[14px] text-[#e8cf7a] wl-latin font-semibold tabular-nums">{bundle.studentId}</p>
            {record && <span className={`mt-2 hidden sm:inline-flex items-center min-h-[26px] px-3 rounded-full text-[13px] ${statusCls(record.status)}`}>{statusName(record.status, lang)}</span>}
          </div>
        </div>
        {major && <p className="relative mt-3.5 pt-3 border-t border-white/10 flex items-start gap-2 text-[13.5px] leading-snug text-white/85"><GraduationCap size={17} className="shrink-0 mt-px text-[#e8cf7a]" /><span className="min-w-0 break-words">{majorName(major, lang)}</span></p>}
        {err && <p role="alert" className="relative mt-2 text-[13px] text-rose-200">{err}</p>}
      </section>

      {/* no placement and no request yet: one clear thing to do */}
      {!record && !open && (
        <section className={`${card} p-5`}>
          <h2 className="text-[17px] font-medium text-[#2a0a17] dark:text-white">{L.startTitle}</h2>
          <p className="mt-1 text-[14px] leading-relaxed text-[#7a6270] dark:text-slate-400">{L.startSub}</p>
          <div className="mt-4 grid grid-cols-1 min-[400px]:grid-cols-2 gap-2.5">
            <button onClick={() => onStartRequest('internship')} className={btnMain}><Plus size={18} />{L.intern}</button>
            <button onClick={() => onStartRequest('coop')} className={btnMain}><Plus size={18} />{L.coop}</button>
          </div>
        </section>
      )}

      {(record || open) && (
        <section className={`${card} overflow-hidden`}>
          <h2 className="px-4 sm:px-5 pt-4 pb-1.5 text-[16px] font-medium text-[#2a0a17] dark:text-white">{L.todo}</h2>
          {tasks.length === 0 ? (
            <p className="px-4 sm:px-5 pb-4 flex items-center gap-2.5 text-[14.5px] text-[#4a2a37] dark:text-slate-200"><CheckCircle2 size={20} className="shrink-0 text-emerald-600" />{L.none} · {L.noneSub}</p>
          ) : (
            <ul className="divide-y divide-[#f6efe4] dark:divide-white/5">
              {tasks.map(t => (
                <li key={t.title}>
                  <button onClick={() => go(t.to)} className="w-full min-h-[68px] flex items-center gap-3 px-4 sm:px-5 py-3 text-start hover:bg-[#faf6ef] dark:hover:bg-white/5 active:bg-[#f6eee3] dark:active:bg-white/10 transition">
                    <span className={`w-11 h-11 shrink-0 rounded-2xl flex items-center justify-center ${t.hot ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-[#630330]/[0.07] text-[#630330] dark:bg-white/5 dark:text-[#e8cf7a]'}`}>{t.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15.5px] leading-snug text-[#2a0a17] dark:text-white">{t.title}</span>
                      <span className="mt-0.5 text-[13px] leading-snug text-[#7a6270] dark:text-slate-400 line-clamp-2 break-words">{t.sub}</span>
                    </span>
                    <ChevronRight size={20} className="shrink-0 text-[#b9a48f] rtl:rotate-180" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {events.length > 0 && (
        <section className={`${card} p-4 sm:p-5`}>
          <div className="flex items-center justify-between gap-3 mb-1">
            <h2 className="flex items-center gap-2 text-[16px] font-medium text-[#2a0a17] dark:text-white"><CalendarDays size={18} className="text-[#a8862a]" />{L.events}</h2>
            <button onClick={() => go('docs_schedule')} className="shrink-0 min-h-[44px] px-2 -me-2 text-[14px] text-[#630330] dark:text-[#e8cf7a]">{L.all}</button>
          </div>
          <EventList events={events.slice(0, 2)} lang={lang} />
        </section>
      )}

      {record && <ProfileTab lang={lang} bundle={bundle} record={record} go={go} />}
    </div>
  );
};

export const EventList: React.FC<{ events: ScheduleEvent[]; lang: Language }> = ({ events, lang }) => (
  <ul className="divide-y divide-[#f6efe4] dark:divide-white/5">
    {events.map(ev => {
      const d = localDate(ev.rawStartDate || '');
      const dates = [...new Set([localize(ev.startDate, lang), localize(ev.endDate, lang)])].filter(Boolean).join(' – ');
      return (
        <li key={ev.id} className="flex items-start gap-3.5 py-3">
          <span className="w-12 shrink-0 text-center">
            <span className="wl-latin block text-[22px] leading-tight font-extrabold text-[#630330] dark:text-white tabular-nums">{d ? d.getDate() : '–'}</span>
            <span className="block text-[12.5px] text-[#8a6a14] dark:text-[#e8cf7a]">{d ? fmtDate(d, lang, { month: 'short' }) : ''}</span>
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] leading-snug text-[#2a0a17] dark:text-white break-words">{localize(ev.event, lang)}</span>
            <span className="block mt-0.5 text-[13px] text-[#7a6270] dark:text-slate-400">{dates}</span>
          </span>
        </li>
      );
    })}
  </ul>
);

export default HomeTab;
