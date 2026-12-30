import React, { useState } from 'react';
import { UserRound, ChevronDown, Building2, Briefcase, CalendarRange, UserCheck, BookOpen, NotebookPen, Clock, ClipboardCheck } from 'lucide-react';
import { Language } from '../../types';
import { StudentBundle, StudentRecordLite } from '../../studentApi';
import { card, isTH, fmtDate, statusName, statusCls, typeName, sortRecords } from './shared';

type Go = (t: 'diary' | 'org' | 'time' | 'eval') => void;

const T = {
  th: {
    latest: 'ข้อมูลการฝึก', wrong: 'ถ้าข้อมูลไม่ถูกต้อง แจ้งเจ้าหน้าที่ WISE', older: (n: number) => `รอบก่อนหน้า (${n})`,
    type: 'รูปแบบการฝึก', site: 'สถานประกอบการ', position: 'ตำแหน่งงาน', supervisor: 'อาจารย์นิเทศ', period: 'ระยะเวลาฝึก', term: 'ภาคเรียน',
    termOf: (t: string, y: string) => `ภาคเรียนที่ ${t || '-'} / ${y || '-'}`, notSet: 'ยังไม่ระบุ',
    progress: 'ความคืบหน้า', logbook: 'ข้อมูลสถานประกอบการ', diary: 'บันทึกรายวัน', days: 'ลงเวลา', eval: 'ผลประเมิน', nDays: (n: number) => `${n} วัน`,
    filled: 'กรอกแล้ว', notFilled: 'ยังไม่กรอก', evalWait: 'ยังไม่ได้รับ',
  },
  en: {
    latest: 'Placement details', wrong: 'Tell WISE staff if anything is wrong', older: (n: number) => `Earlier placements (${n})`,
    type: 'Type', site: 'Site', position: 'Position', supervisor: 'Supervisor', period: 'Period', term: 'Term',
    termOf: (t: string, y: string) => `Term ${t || '-'} / ${y || '-'}`, notSet: 'Not set',
    progress: 'Progress', logbook: 'Workplace details', diary: 'Work log', days: 'Clock-in', eval: 'Evaluation', nDays: (n: number) => `${n} days`,
    filled: 'Filled', notFilled: 'Not yet', evalWait: 'Waiting',
  },
};

const Row: React.FC<{ icon: React.ReactNode; k: string; v: React.ReactNode }> = ({ icon, k, v }) => (
  <div className="flex items-start gap-3 py-3">
    <span className="w-9 h-9 shrink-0 rounded-xl bg-[#630330]/[0.06] dark:bg-white/5 text-[#630330] dark:text-[#e8cf7a] flex items-center justify-center">{icon}</span>
    <div className="min-w-0">
      <p className="text-[12.5px] text-[#7a6270] dark:text-slate-400">{k}</p>
      <p className="text-[15px] leading-snug text-[#2a0a17] dark:text-slate-100 break-words">{v}</p>
    </div>
  </div>
);

const RecordDetails: React.FC<{ r: StudentRecordLite; lang: Language }> = ({ r, lang }) => {
  const L = isTH(lang) ? T.th : T.en;
  const ns = <span className="text-[#94808a]">{L.notSet}</span>;
  const period = r.startDate || r.endDate ? `${fmtDate(r.startDate, lang) || '?'} – ${fmtDate(r.endDate, lang) || '?'}` : null;
  return (
    <div className="grid sm:grid-cols-2 gap-x-6 divide-y sm:divide-y-0 divide-[#f6efe4] dark:divide-white/5">
      <Row icon={<Building2 size={16} />} k={L.site} v={r.location || ns} />
      <Row icon={<UserRound size={16} />} k={L.position} v={r.position || ns} />
      <Row icon={<UserCheck size={16} />} k={L.supervisor} v={r.supervisor || ns} />
      <Row icon={<CalendarRange size={16} />} k={L.period} v={period || ns} />
      <Row icon={<Briefcase size={16} />} k={L.type} v={typeName(r.internshipType, lang)} />
      <Row icon={<BookOpen size={16} />} k={L.term} v={L.termOf(r.term, r.academicYear)} />
    </div>
  );
};

/** Progress and details of the student's placements. Shown on the home tab. */
const ProfileTab: React.FC<{ lang: Language; bundle: StudentBundle; record: StudentRecordLite; go: Go }> = ({ lang, bundle, record, go }) => {
  const L = isTH(lang) ? T.th : T.en;
  const older = sortRecords(bundle.records).filter(r => r.id !== record.id);
  const [openOld, setOpenOld] = useState<string | null>(null);
  const [showOld, setShowOld] = useState(false);

  const diaryCount = Object.values(bundle.diary[record.id] || {}).filter(t => String(t).trim()).length;
  const days = (bundle.attendance[record.id] || []).filter(a => a.inTime).length;
  const lb = bundle.logbooks[record.id]?.data;
  const hasOrg = !!(lb?.orgName || lb?.mentorName);
  const ev = (bundle.evaluations[record.id] || [])[0];

  return (
    <div className="space-y-4">
      <section className={`${card} p-4 sm:p-5`}>
        <h2 className="text-[16px] font-medium text-[#2a0a17] dark:text-white mb-3">{L.progress}</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {[
            { t: 'time' as const, icon: <Clock size={18} />, k: L.days, v: L.nDays(days), ok: days > 0 },
            { t: 'diary' as const, icon: <NotebookPen size={18} />, k: L.diary, v: L.nDays(diaryCount), ok: diaryCount > 0 },
            { t: 'org' as const, icon: <Building2 size={18} />, k: L.logbook, v: hasOrg ? L.filled : L.notFilled, ok: hasOrg },
            { t: 'eval' as const, icon: <ClipboardCheck size={18} />, k: L.eval, v: ev ? `${ev.avg.toFixed(2)} · ${ev.level}` : L.evalWait, ok: !!ev },
          ].map((x, i) => (
            <button key={i} onClick={() => go(x.t)} className="min-w-0 text-start rounded-2xl border border-[#f0e6d6] dark:border-white/10 bg-white/60 dark:bg-white/[0.02] p-3.5 hover:border-[#630330]/40 active:scale-[0.98] transition">
              <span className={`inline-flex w-9 h-9 rounded-xl items-center justify-center ${x.ok ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-[#630330]/[0.06] text-[#630330] dark:bg-white/5 dark:text-[#e8cf7a]'}`}>{x.icon}</span>
              <span className="block mt-2 text-[13px] leading-snug text-[#7a6270] dark:text-slate-400">{x.k}</span>
              <span className="block text-[15px] leading-snug font-medium text-[#2a0a17] dark:text-slate-100 break-words">{x.v}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={`${card} p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
          <h2 className="text-[16px] font-medium text-[#2a0a17] dark:text-white">{L.latest}</h2>
          <span className={`inline-flex items-center min-h-[28px] px-3 rounded-full text-[13px] ${statusCls(record.status)}`}>{statusName(record.status, lang)}</span>
        </div>
        <RecordDetails r={record} lang={lang} />
        <p className="mt-2 text-[12.5px] text-[#7a6270] dark:text-slate-400">{L.wrong}</p>
      </section>

      {older.length > 0 && (
        <section>
          <button onClick={() => setShowOld(v => !v)} aria-expanded={showOld} className="min-h-[44px] flex items-center gap-2 text-[14.5px] text-[#630330] dark:text-[#e8cf7a]">
            <ChevronDown size={18} className={`transition ${showOld ? 'rotate-180' : ''}`} />{L.older(older.length)}
          </button>
          {showOld && (
            <div className="mt-2 space-y-2">
              {older.map(r => (
                <div key={r.id} className={`${card} overflow-hidden`}>
                  <button onClick={() => setOpenOld(o => (o === r.id ? null : r.id))} aria-expanded={openOld === r.id} className="w-full flex items-center justify-between gap-3 px-4 py-3.5 text-start">
                    <span className="min-w-0">
                      <span className="block text-[15px] leading-snug text-[#2a0a17] dark:text-white break-words">{r.location || typeName(r.internshipType, lang)}</span>
                      <span className="block mt-0.5 text-[13px] text-[#7a6270] dark:text-slate-400">{L.termOf(r.term, r.academicYear)} · {statusName(r.status, lang)}</span>
                    </span>
                    <ChevronDown size={18} className={`shrink-0 text-[#94808a] transition ${openOld === r.id ? 'rotate-180' : ''}`} />
                  </button>
                  {openOld === r.id && <div className="px-4 pb-3 border-t border-[#f6efe4] dark:border-white/5"><RecordDetails r={r} lang={lang} /></div>}
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
};

export default ProfileTab;
