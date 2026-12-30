import React, { useState } from 'react';
import { CalendarDays, Download, FileText, Search } from 'lucide-react';
import { DocumentForm, FormCategory, Language, ScheduleEvent } from '../../types';
import { localize } from '../../localize';
import { EventList } from './HomeTab';
import { SectionHead, card, field, isTH } from './shared';

const ready = (f: DocumentForm) => !!f.url && f.url !== '#' && !f.url.startsWith('PENDING');

/** Forms to download, and the dates that are still ahead. */
const DocsTab: React.FC<{ lang: Language; forms: DocumentForm[]; events: ScheduleEvent[] }> = ({ lang, forms, events }) => {
  const th = isTH(lang);
  const [q, setQ] = useState('');
  const found = forms.filter(f => !q.trim() || localize(f.title, lang).toLowerCase().includes(q.trim().toLowerCase()));
  const groups = [
    { title: th ? 'ก่อนออกฝึก' : 'Before the placement', list: found.filter(f => f.category === FormCategory.APPLICATION) },
    { title: th ? 'ระหว่างฝึก' : 'During the placement', list: found.filter(f => f.category !== FormCategory.APPLICATION) },
  ].filter(g => g.list.length);

  return (
    <div className="space-y-8">
      <section>
        <SectionHead icon={<FileText size={17} />} title={th ? 'แบบฟอร์มและเอกสาร' : 'Forms and documents'} sub={th ? 'แตะที่ชื่อเอกสารเพื่อเปิดหรือดาวน์โหลด' : 'Tap a document to open or download it'} />
        {forms.length > 5 && (
          <div className="relative mb-3">
            <Search size={18} className="absolute start-4 top-1/2 -translate-y-1/2 text-[#94808a] pointer-events-none" />
            <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={th ? 'ค้นหาเอกสาร' : 'Search documents'} aria-label={th ? 'ค้นหาเอกสาร' : 'Search documents'} className={`${field} !ps-11`} />
          </div>
        )}
        <div className="grid md:grid-cols-2 gap-3 items-start">
          {groups.map(g => (
            <div key={g.title} className={`${card} overflow-hidden`}>
              <h3 className="px-4 pt-4 pb-1 text-[14px] font-medium text-[#8a6a14] dark:text-[#e8cf7a]">{g.title}</h3>
              <ul className="divide-y divide-[#f6efe4] dark:divide-white/5">
                {g.list.map(f => (
                  <li key={f.id}>
                    {ready(f) ? (
                      <a href={f.url} target="_blank" rel="noreferrer" download={f.url.startsWith('data:') ? `${localize(f.title, lang)}.pdf` : undefined}
                        className="min-h-[60px] flex items-center gap-3 px-4 py-3 hover:bg-[#faf6ef] dark:hover:bg-white/5 active:bg-[#f6eee3] dark:active:bg-white/10 transition">
                        <span className="min-w-0 flex-1 text-[15px] leading-snug text-[#2a0a17] dark:text-slate-100 break-words">{localize(f.title, lang)}</span>
                        <span className="w-10 h-10 shrink-0 rounded-full bg-[#630330]/[0.07] dark:bg-white/5 text-[#630330] dark:text-[#e8cf7a] flex items-center justify-center"><Download size={18} /></span>
                      </a>
                    ) : (
                      <p className="px-4 py-3 text-[15px] leading-snug text-[#94808a] break-words">{localize(f.title, lang)} <span className="block text-[12.5px]">{th ? 'ยังไม่พร้อมให้ดาวน์โหลด' : 'Not ready yet'}</span></p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        {!groups.length && <p className={`${card} px-5 py-10 text-center text-[14.5px] text-[#7a6270] dark:text-slate-400`}>{q ? (th ? 'ไม่พบเอกสารที่ค้นหา' : 'No documents found') : (th ? 'ยังไม่มีเอกสาร' : 'No documents yet')}</p>}
      </section>

      <section>
        <SectionHead icon={<CalendarDays size={17} />} title={th ? 'กำหนดการที่กำลังจะมาถึง' : 'Coming up'} />
        <div className={`${card} px-4 sm:px-5 py-1.5`}>
          {events.length ? <EventList events={events} lang={lang} /> : <p className="py-8 text-center text-[14.5px] text-[#7a6270] dark:text-slate-400">{th ? 'ยังไม่มีกำหนดการใหม่' : 'No upcoming dates yet'}</p>}
        </div>
      </section>
    </div>
  );
};

export default DocsTab;
