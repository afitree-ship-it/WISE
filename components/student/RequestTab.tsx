import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, ClipboardList, Download, Paperclip, Plus, RefreshCw, Send } from 'lucide-react';
import { DocumentForm, FormCategory, Language } from '../../types';
import { PlacementRequest, RequestFile, RequestType, StudentBundle, netText, studentCall } from '../../studentApi';
import { academicYearBE } from '../../dateUtils';
import { documentPhoto, readDataUrl } from '../../imageUtils';
import Attachments from '../Attachments';
import { localize } from '../../localize';
import { Notice, SectionHead, area, btnMain, btnSoft, card, field, fmtDate, hint, isTH, label, typeName } from './shared';
import { REQUEST_STATUS, fieldsFor } from './requestFields';

/** nonce: made once per new form, so a form that was sent twice is saved once */
export type Draft = { id?: string; nonce?: string; type: RequestType; data: Record<string, string>; files: RequestFile[]; step: number };
export const newDraft = (type: RequestType, bundle: StudentBundle): Draft => ({
  type, step: 0, files: [], nonce: Array.from(crypto.getRandomValues(new Uint8Array(12)), n => (n % 36).toString(36)).join(''),
  data: { term: '', academicYear: academicYearBE(), phone: bundle.account?.phone || '', email: bundle.account?.email || '' },
});
const MAX_FILES = 5, MAX_BYTES = 5 * 1024 * 1024;
const FILE_STEP = { th: 'เอกสารแนบ', en: 'Files' };

interface Props {
  lang: Language; token: string; bundle: StudentBundle; forms: DocumentForm[];
  /** Kept by the dashboard, so moving to another tab does not lose what was typed */
  draft: Draft | null; setDraft: React.Dispatch<React.SetStateAction<Draft | null>>;
  onPatch: (fn: (b: StudentBundle) => StudentBundle) => void; onRefresh: () => Promise<StudentBundle | null>; onExpired: () => void;
}

/** Where a student fills in, sends and follows a request for an internship or co-op placement. */
const RequestTab: React.FC<Props> = ({ lang, token, bundle, forms, draft, setDraft, onPatch, onRefresh, onExpired }) => {
  const th = isTH(lang);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [cancelId, setCancelId] = useState('');
  const [sendingFile, setSendingFile] = useState('');
  const [leave, setLeave] = useState(false);
  const top = useRef<HTMLFormElement>(null);
  const list = [...bundle.requests].sort((a, b) => b.createdAt - a.createdAt);
  const hasOpen = list.some(r => r.status === 'submitted' || r.status === 'returned');
  const docs = forms.filter(f => f.category === FormCategory.APPLICATION && f.url && f.url !== '#' && !f.url.startsWith('PENDING'));

  const step = draft?.step ?? -1;
  const lastStep = useRef(step);
  useEffect(() => {
    if (step >= 0 && lastStep.current !== step) window.scrollTo({ top: 0 });
    lastStep.current = step;
  }, [step]);

  const start = (type: RequestType) => { setMsg(null); setDraft(newDraft(type, bundle)); };
  const put = (r: PlacementRequest) => onPatch(b => ({ ...b, requests: [r, ...b.requests.filter(x => x.id !== r.id)] }));

  const run = async (op: string, body: Record<string, unknown>, ok: string) => {
    setBusy(true); setMsg(null);
    try {
      const r = await studentCall(op, { token, ...body });
      if (r?.status === 'expired') return onExpired();
      if (r?.status === 'success') { put(r.request); setDraft(null); setCancelId(''); setMsg({ tone: 'ok', text: ok }); window.scrollTo({ top: 0 }); return; }
      const text: Record<string, string> = {
        missing: th ? 'กรุณากรอกช่องที่มีเครื่องหมาย * ให้ครบ' : 'Please fill in every field marked *',
        dates: th ? 'วันสิ้นสุดต้องอยู่หลังวันเริ่ม' : 'The end date must be after the start date',
        term: th ? 'ตรวจสอบภาคเรียนและปีการศึกษาอีกครั้ง' : 'Check the term and academic year',
        gpa: th ? 'เกรดเฉลี่ยต้องอยู่ระหว่าง 0 ถึง 4' : 'GPA must be between 0 and 4',
        has_open: th ? 'คุณมีคำร้องที่ยังรอพิจารณาอยู่แล้ว' : 'You already have a request waiting',
        closed: th ? 'เจ้าหน้าที่พิจารณาคำร้องนี้แล้ว ผลล่าสุดอยู่ด้านล่าง' : 'Staff have already decided on this request. The result is below.',
        busy: th ? 'มีผู้ใช้งานพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วลองใหม่' : 'Many people are using the system. Please wait a moment and try again.',
      };
      // Decided or sent from another phone or tab meanwhile: show how things stand now
      if (r?.message === 'closed' || r?.message === 'has_open' || r?.message === 'not_found') { setDraft(null); setCancelId(''); onRefresh().catch(() => {}); }
      // Open the step that holds the first field the server complained about
      const wrong: string[] = r?.message === 'missing' && Array.isArray(r.fields) ? r.fields : r?.message === 'dates' ? ['endDate'] : r?.message === 'term' ? ['term'] : r?.message === 'gpa' ? ['gpa'] : [];
      if (wrong.length) setDraft(d => { if (!d) return d; const at = fieldsFor(d.type).findIndex(s => s.fields.some(f => wrong.includes(f.key))); return at < 0 ? d : { ...d, step: at }; });
      setMsg({ tone: 'error', text: text[r?.message] || (th ? 'ส่งไม่สำเร็จ กรุณาลองใหม่' : 'Could not send. Please try again.') });
    } catch (x) { setMsg({ tone: 'error', text: `${netText(x, th)}${op === 'saveRequest' ? (th ? ' ข้อมูลที่กรอกยังอยู่ครบ' : ' Your answers are still here.') : ''}` }); } finally { setBusy(false); }
  };

  const loadFile = async (fileId: string) => {
    const r = await studentCall('getFile', { token, fileId }, 90000);
    if (r?.status === 'expired') { onExpired(); return null; }
    return r;
  };
  const addFiles = async (picked: File[]) => {
    setMsg(null);
    let left = MAX_FILES - (draft?.files.length || 0);
    for (const f of picked) {
      const say = (text: string) => setMsg({ tone: 'error', text: `${f.name}: ${text}` });
      if (left <= 0) { say(th ? `แนบได้ไม่เกิน ${MAX_FILES} ไฟล์` : `At most ${MAX_FILES} files`); break; }
      setSendingFile(f.name);
      try {
        const pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
        if (!pdf && !f.type.startsWith('image/')) { say(th ? 'ใช้ได้เฉพาะ PDF หรือรูปภาพ' : 'Only PDF files or pictures can be sent'); continue; }
        if (pdf && f.size > MAX_BYTES) { say(th ? 'ไฟล์ใหญ่เกิน 5 MB' : 'The file is larger than 5 MB'); continue; }
        let data: string;
        try { data = pdf ? await readDataUrl(f) : await documentPhoto(f); } catch { say(th ? 'เปิดไฟล์นี้ไม่ได้ ลองใช้ PDF JPG หรือ PNG' : 'This file cannot be read. Try PDF, JPG or PNG.'); continue; }
        const r = await studentCall('addFile', { token, name: f.name, data }, 120000);
        if (r?.status === 'expired') return onExpired();
        if (r?.status !== 'success') {
          const text: Record<string, string> = {
            file_type: th ? 'ใช้ได้เฉพาะ PDF JPG หรือ PNG' : 'Only PDF, JPG or PNG can be sent',
            file_size: th ? 'ไฟล์ใหญ่เกิน 5 MB' : 'The file is larger than 5 MB',
            file_count: th ? 'เพิ่มไฟล์หลายครั้งเกินไป กรุณาส่งคำร้องก่อน หรือลองใหม่พรุ่งนี้' : 'Too many files were added. Send the request first, or try again tomorrow.',
            drive: th ? 'ระบบยังเก็บไฟล์ไม่ได้ กรุณาแจ้งเจ้าหน้าที่ WISE ส่งคำร้องโดยไม่แนบไฟล์ก่อนได้' : 'File storage is not ready. Please tell WISE staff; you can send the request without files.',
            busy: th ? 'มีผู้ใช้งานพร้อมกันจำนวนมาก กรุณาลองใหม่' : 'Many people are using the system. Please try again.',
          };
          say(text[r?.message] || (th ? 'แนบไฟล์ไม่สำเร็จ กรุณาลองใหม่' : 'Could not add the file. Please try again.'));
          continue;
        }
        left--;
        setDraft(d => (d ? { ...d, files: [...d.files, r.file] } : d));
      } catch (x) { say(netText(x, th)); break; } finally { setSendingFile(''); }
    }
  };

  if (draft) {
    const steps = [...fieldsFor(draft.type), { ...FILE_STEP, fields: [] }];
    const s = steps[draft.step] || steps[0], last = draft.step === steps.length - 1;
    const done = (i: number) => steps[i].fields.every(f => !f.required || (draft.data[f.key] || '').trim());
    // Any step whose earlier steps are complete can be opened directly
    const reachable = (i: number) => i <= draft.step || steps.slice(0, i).every((_, k) => done(k));
    const set = (k: string, v: string) => setDraft(d => (d ? { ...d, data: { ...d.data, [k]: v } } : d));
    const open = (i: number) => { setMsg(null); setDraft(d => (d ? { ...d, step: i } : d)); };
    const submit = (e: React.FormEvent) => {
      e.preventDefault();
      if (!last) { open(draft.step + 1); return; }
      const gap = steps.findIndex((_, i) => !done(i));
      if (gap >= 0) { open(gap); setMsg({ tone: 'error', text: th ? 'กรุณากรอกช่องที่มีเครื่องหมาย * ให้ครบ' : 'Please fill in every field marked *' }); return; }
      run('saveRequest', { requestId: draft.id, nonce: draft.nonce, requestType: draft.type, data: draft.data, files: draft.files.map(f => f.id) }, th ? 'ส่งคำร้องแล้ว รอเจ้าหน้าที่พิจารณา' : 'Request sent. Staff will review it.');
    };
    return (
      <form ref={top} className="space-y-4" onSubmit={submit}>
        <div>
          <h2 className="text-[20px] sm:text-[23px] leading-snug font-medium text-[#2a0a17] dark:text-white">{th ? 'คำร้องขอ' : 'Request: '}{typeName(draft.type, lang)}</h2>
          <p className="mt-0.5 text-[13.5px] text-[#7a6270] dark:text-slate-400 break-words">{bundle.account?.name} · {bundle.studentId}</p>
        </div>

        <ol className="grid grid-cols-5 gap-1.5 sm:gap-2" aria-label={th ? 'ขั้นตอน' : 'Steps'}>
          {steps.map((x, i) => (
            <li key={x.en} className="min-w-0">
              <button type="button" onClick={() => open(i)} disabled={!reachable(i) || busy} aria-current={i === draft.step ? 'step' : undefined}
                aria-label={`${th ? 'ขั้นที่' : 'Step'} ${i + 1} ${th ? x.th : x.en}`}
                className="w-full min-h-[44px] pt-1 text-start disabled:cursor-default">
                <span className={`block h-1.5 rounded-full transition-colors ${i <= draft.step ? 'bg-[#630330] dark:bg-[#e8cf7a]' : 'bg-[#e9dcc7] dark:bg-white/15'}`} />
                <span className={`mt-1.5 flex items-center gap-1 text-[12.5px] leading-tight ${i === draft.step ? 'text-[#630330] dark:text-[#e8cf7a] font-medium' : 'text-[#7a6270] dark:text-slate-400'}`}>
                  {i < draft.step && done(i) ? <Check size={14} strokeWidth={2.6} className="shrink-0" /> : <span className="wl-latin tabular-nums">{i + 1}</span>}
                  <span className="hidden sm:block truncate">{th ? x.th : x.en}</span>
                </span>
              </button>
            </li>
          ))}
        </ol>

        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

        <fieldset key={draft.step} className={`${card} p-4 sm:p-6 wise-fade-in`} disabled={busy}>
          <legend className="sr-only">{th ? s.th : s.en}</legend>
          <h3 className="text-[17px] font-medium text-[#630330] dark:text-[#e8cf7a]">{draft.step + 1}. {th ? s.th : s.en}</h3>
          <p className={`${hint} mb-4`}>{last
            ? (th ? 'ไม่บังคับ แนบไฟล์ PDF หรือถ่ายรูปเอกสารได้ไม่เกิน 5 ไฟล์ ไฟล์ละไม่เกิน 5 MB' : 'Optional. Add up to 5 PDF files or photos of documents, 5 MB each.')
            : (th ? 'ช่องที่มีเครื่องหมาย * ต้องกรอก' : 'Fields marked * are required')}</p>
          {last && (
            <div className="space-y-3">
              {draft.files.length > 0 && <Attachments th={th} files={draft.files} load={loadFile} busy={busy || !!sendingFile} onRemove={id => setDraft(d => (d ? { ...d, files: d.files.filter(f => f.id !== id) } : d))} />}
              {sendingFile && <p role="status" className="flex items-center gap-2.5 min-h-[44px] text-[14px] text-[#6e5560] dark:text-slate-300"><RefreshCw size={17} className="shrink-0 animate-spin" /><span className="min-w-0 [overflow-wrap:anywhere]">{th ? 'กำลังส่ง ' : 'Sending '}{sendingFile}</span></p>}
              {draft.files.length < MAX_FILES && (
                <label className={`${btnSoft} !min-h-[52px] w-full sm:w-auto cursor-pointer focus-within:ring-2 focus-within:ring-[#D4AF37] ${sendingFile ? 'opacity-50 pointer-events-none' : ''}`}>
                  <Paperclip size={18} />{th ? 'เลือกไฟล์หรือถ่ายรูป' : 'Choose files or take a photo'}
                  <input type="file" multiple accept="application/pdf,image/jpeg,image/png" disabled={busy || !!sendingFile} className="sr-only" onChange={e => { const list = [...(e.target.files || [])]; e.currentTarget.value = ''; if (list.length) addFiles(list); }} />
                </label>
              )}
              <p className={hint}>{th ? 'ไฟล์เปิดได้เฉพาะคุณและเจ้าหน้าที่ WISE' : 'Only you and WISE staff can open these files.'}</p>
            </div>
          )}
          <div className="grid sm:grid-cols-2 gap-4">
            {s.fields.map(q => {
              const p = { name: q.key, required: q.required, value: draft.data[q.key] || '', onChange: (e: React.ChangeEvent<any>) => set(q.key, e.target.value) };
              return (
                <label key={q.key} className={`min-w-0 ${q.wide ? 'sm:col-span-2' : ''}`}>
                  <span className={label}>{th ? q.th : q.en}{q.required && <span className="text-rose-600"> *</span>}</span>
                  {q.kind === 'area' ? <textarea {...p} maxLength={q.limit} className={area} />
                    : q.kind === 'select' ? <select {...p} className={field}><option value="">{th ? 'เลือก' : 'Choose'}</option>{q.options!.map(o => <option key={o}>{o}</option>)}</select>
                    : <input {...p} type={q.kind || 'text'} inputMode={q.kind === 'number' ? (q.step ? 'decimal' : 'numeric') : undefined} min={q.key === 'endDate' ? draft.data.startDate : q.min} max={q.max} step={q.step} maxLength={q.limit} className={`${field} ${q.kind === 'date' ? 'appearance-none text-start' : ''}`} />}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="flex gap-2.5">
          {draft.step > 0 && <button type="button" disabled={busy} onClick={() => open(draft.step - 1)} className={`${btnSoft} !min-h-[52px] shrink-0`}><ArrowLeft size={18} className="rtl:rotate-180" />{th ? 'ย้อนกลับ' : 'Back'}</button>}
          <button type="submit" disabled={busy || !!sendingFile} className={`${btnMain} !min-h-[52px] flex-1 sm:flex-none sm:min-w-[200px]`}>
            {busy ? <RefreshCw size={18} className="animate-spin" /> : last ? <Send size={18} /> : null}
            {last ? (th ? 'ส่งคำร้อง' : 'Send request') : (th ? 'ถัดไป' : 'Next')}
            {!last && <ArrowRight size={18} className="rtl:rotate-180" />}
          </button>
        </div>
        <button type="button" disabled={busy} onClick={() => { if (leave) { setDraft(null); setMsg(null); setLeave(false); } else setLeave(true); }} onBlur={() => setLeave(false)} className="block mx-auto sm:mx-0 min-h-[44px] px-4 text-[14px] text-[#7a6270] dark:text-slate-400 underline underline-offset-4 decoration-[#7a6270]/40">{leave ? (th ? 'กดอีกครั้งเพื่อลบสิ่งที่กรอกไว้' : 'Press again to discard your answers') : (th ? 'ปิดโดยไม่ส่ง' : 'Close without sending')}</button>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      <SectionHead icon={<ClipboardList size={17} />} title={th ? 'คำร้องของฉัน' : 'My requests'} sub={th ? 'ยื่นคำร้องขอฝึกงานหรือสหกิจศึกษา และติดตามผลได้ที่นี่' : 'Send a placement request and follow its progress'} />
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      {!hasOpen && (
        <div className={`${card} p-4 sm:p-5`}>
          <p className="text-[15px] text-[#2a0a17] dark:text-white">{th ? 'เลือกประเภทคำร้องที่ต้องการยื่น' : 'Choose the type of request'}</p>
          <div className="mt-3 grid grid-cols-1 min-[400px]:grid-cols-2 sm:flex gap-2.5">
            <button onClick={() => start('internship')} className={btnMain}><Plus size={18} />{th ? 'ขอฝึกงาน' : 'Internship'}</button>
            <button onClick={() => start('coop')} className={btnMain}><Plus size={18} />{th ? 'ขอสหกิจศึกษา' : 'Co-op'}</button>
          </div>
        </div>
      )}
      {list.map(r => (
        <article key={r.id} className={`${card} p-4 sm:p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-[16.5px] font-medium text-[#2a0a17] dark:text-white">{typeName(r.type, lang)} · {r.data.term}/{r.data.academicYear}</h3>
            <span className={`min-h-[28px] px-3 inline-flex items-center rounded-full text-[13px] ${REQUEST_STATUS[r.status].cls}`}>{REQUEST_STATUS[r.status][th ? 'th' : 'en']}</span>
          </div>
          <p className="mt-2 text-[15px] leading-snug text-[#2a0a17] dark:text-slate-100 break-words">{r.data.orgName}</p>
          <p className="mt-0.5 text-[14px] leading-snug text-[#6e5560] dark:text-slate-300 break-words">{r.data.position}</p>
          <p className="mt-1 text-[13px] text-[#7a6270] dark:text-slate-400">{fmtDate(r.data.startDate, lang)} – {fmtDate(r.data.endDate, lang)}</p>
          {r.staffNote && <div className="mt-3"><Notice tone={r.status === 'approved' ? 'ok' : 'warn'}><b className="font-medium">{th ? 'ข้อความจากเจ้าหน้าที่: ' : 'From staff: '}</b><span className="whitespace-pre-wrap">{r.staffNote}</span></Notice></div>}
          {!!r.files?.length && <div className="mt-3"><Attachments th={th} files={r.files} load={loadFile} /></div>}
          {(r.status === 'submitted' || r.status === 'returned') && (
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {cancelId === r.id ? (
                <>
                  <button disabled={busy} onClick={() => run('cancelRequest', { requestId: r.id }, th ? 'ยกเลิกคำร้องแล้ว' : 'Request cancelled')} className="min-h-[44px] px-4 rounded-full bg-rose-600 text-white text-[14px]">{th ? 'ยืนยันยกเลิกคำร้อง' : 'Yes, cancel it'}</button>
                  <button onClick={() => setCancelId('')} className={btnSoft}>{th ? 'ไม่ยกเลิก' : 'Keep it'}</button>
                </>
              ) : (
                <>
                  <button onClick={() => { setMsg(null); setDraft({ id: r.id, type: r.type, data: { ...r.data }, files: r.files || [], step: 0 }); }} className={r.status === 'returned' ? btnMain : btnSoft}>{r.status === 'returned' ? (th ? 'แก้ไขและส่งใหม่' : 'Edit and resend') : (th ? 'แก้ไข' : 'Edit')}</button>
                  <button onClick={() => setCancelId(r.id)} className="min-h-[44px] px-4 text-[14px] text-rose-700 dark:text-rose-300 hover:underline">{th ? 'ยกเลิกคำร้อง' : 'Cancel request'}</button>
                </>
              )}
            </div>
          )}
        </article>
      ))}
      {docs.length > 0 && (
        <div className={`${card} overflow-hidden`}>
          <h3 className="px-4 sm:px-5 pt-4 pb-1 text-[15.5px] font-medium text-[#2a0a17] dark:text-white">{th ? 'แบบฟอร์มที่ต้องดาวน์โหลด' : 'Forms to download'}</h3>
          <ul className="divide-y divide-[#f6efe4] dark:divide-white/5">
            {docs.map(d => <li key={d.id}><a href={d.url} target="_blank" rel="noreferrer" className="min-h-[52px] flex items-center gap-3 px-4 sm:px-5 py-2.5 text-[14.5px] leading-snug text-[#630330] dark:text-[#e8cf7a] hover:bg-[#faf6ef] dark:hover:bg-white/5"><Download size={18} className="shrink-0" /><span className="min-w-0 break-words">{localize(d.title, lang)}</span></a></li>)}
          </ul>
        </div>
      )}
    </div>
  );
};

export default RequestTab;
