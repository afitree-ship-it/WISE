import React, { useEffect, useMemo, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { Language } from '../../types';
import { StudentBundle } from '../../studentApi';
import LogbookTab, { LogPart } from './LogbookTab';
import TimeTab from './TimeTab';
import EvalTab from './EvalTab';
import { Notice, btnMain, card, isTH, stOf, sortRecords, typeName } from './shared';

export type StudentTab = 'log' | 'time' | 'eval';

interface Props {
  lang: Language;
  tab: StudentTab | null; // null = another part of the dashboard is showing
  token: string;
  bundle: StudentBundle;
  setBundle: (fn: (b: StudentBundle) => StudentBundle) => void;
  refresh: () => Promise<StudentBundle | null>;
  onExpired: () => void;
  onRequest: () => void;
  logPart: LogPart;
  setLogPart: (p: LogPart) => void;
}

/** Placement tools. They work on one record: the latest accepted one by default. */
const StudentArea: React.FC<Props> = ({ lang, tab, token, bundle, setBundle, refresh, onExpired, onRequest, logPart, setLogPart }) => {
  const S = stOf(lang);
  const sorted = useMemo(() => sortRecords(bundle.records), [bundle.records]);
  const usable = sorted.filter(r => r.status === 'accepted');
  const [rid, setRid] = useState<string>(usable[0]?.id || sorted[0]?.id || '');
  useEffect(() => { if (!sorted.some(r => r.id === rid)) setRid(usable[0]?.id || sorted[0]?.id || ''); }, [bundle.records]); // eslint-disable-line react-hooks/exhaustive-deps
  const record = sorted.find(r => r.id === rid) || null;
  // The logbook stays mounted once opened, so text that is not saved yet survives a visit to another tab
  const [logOpened, setLogOpened] = useState(tab === 'log');
  useEffect(() => { if (tab === 'log') setLogOpened(true); }, [tab]);

  if (!sorted.length) {
    return tab && (
      <div className={`${card} px-5 py-10 text-center`}>
        <p className="text-[17px] text-[#2a0a17] dark:text-white">{S.noPlacement}</p>
        <p className="mt-1.5 mb-5 text-[14px] leading-relaxed text-[#7a6270] dark:text-slate-400">{S.noPlacementSub}</p>
        <button onClick={onRequest} className={btnMain}><ClipboardList size={18} />{isTH(lang) ? 'ไปที่คำร้อง' : 'Go to requests'}</button>
      </div>
    );
  }

  return (
    <div className={tab ? '' : 'hidden'}>
      {sorted.length > 1 && (
        <label className="mb-4 flex items-center gap-2.5 text-[13.5px] text-[#7a6270] dark:text-slate-400">
          <span className="shrink-0">{S.placement}</span>
          <select value={rid} onChange={e => setRid(e.target.value)} className="min-w-0 flex-1 sm:flex-none h-11 px-3 rounded-xl border border-[#e6d9c4] dark:border-white/10 bg-white dark:bg-white/[0.04] text-[16px] text-[#2a0a17] dark:text-white">
            {sorted.map(r => <option key={r.id} value={r.id}>{r.term || '-'}/{r.academicYear || '-'} · {typeName(r.internshipType, lang)}</option>)}
          </select>
        </label>
      )}
      {record && record.status !== 'accepted' && (
        <div className="mb-4"><Notice tone="warn">{isTH(lang) ? 'รอบนี้ยังไม่ได้รับการตอบรับจากสถานประกอบการ ใช้งานได้ แต่ข้อมูลอาจต้องปรับเมื่อได้ที่ฝึกแล้ว' : 'This placement is not confirmed yet. You can still fill things in.'}</Notice></div>
      )}
      {record && (
        <>
          {(logOpened || tab === 'log') && <div className={tab === 'log' ? '' : 'hidden'}><LogbookTab key={record.id} lang={lang} token={token} bundle={bundle} record={record} onPatch={setBundle} onExpired={onExpired} part={logPart} setPart={setLogPart} /></div>}
          {tab === 'time' && <TimeTab key={record.id} lang={lang} token={token} bundle={bundle} record={record} onRefresh={refresh} onExpired={onExpired} />}
          {tab === 'eval' && <EvalTab key={record.id} lang={lang} token={token} bundle={bundle} record={record} onPatch={setBundle} onExpired={onExpired} />}
        </>
      )}
    </div>
  );
};

export default StudentArea;
