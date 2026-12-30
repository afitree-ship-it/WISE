import React, { useEffect, useRef, useState } from 'react';
import { Check, ClipboardList, RefreshCw, UserCheck, AlertTriangle } from 'lucide-react';
import { Language, Major } from '../../types';
import { AccountStatus, StaffInbox, adminCall, netText } from '../../studentApi';
import Attachments from '../Attachments';
import { EmptyState, Modal, Segmented, btn, card, inputCls, majorMeta, textareaCls } from './ui';
import { fmtDate, typeName } from '../student/shared';
import { REQUEST_STATUS, fieldsFor } from '../student/requestFields';

type Req = StaffInbox['requests'][number];
type Acc = StaffInbox['accounts'][number];

const ACCOUNT_META: Record<AccountStatus, { label: string; cls: string }> = {
  pending: { label: 'รออนุมัติ', cls: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300' },
  approved: { label: 'ใช้งานได้', cls: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' },
  rejected: { label: 'ไม่อนุมัติ', cls: 'bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300' },
  suspended: { label: 'ระงับ', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
};
const ERR: Record<string, string> = {
  changed: 'นักศึกษาแก้ไขคำร้องนี้ระหว่างที่คุณเปิดอยู่ โหลดข้อมูลล่าสุดให้แล้ว กรุณาตรวจอีกครั้ง',
  closed: 'คำร้องนี้ถูกพิจารณาหรือยกเลิกไปแล้ว', no_account: 'บัญชีของนักศึกษาคนนี้ยังไม่ได้รับอนุมัติ', note: 'กรุณาเขียนเหตุผลถึงนักศึกษา', busy: 'มีผู้บันทึกพร้อมกันหลายคน กรุณาลองใหม่', not_found: 'ไม่พบรายการนี้แล้ว โหลดข้อมูลล่าสุดให้แล้ว',
};
const pill = 'inline-flex items-center h-6 px-2.5 rounded-full text-[11.5px] font-medium whitespace-nowrap';
const bare = (s: string) => s.replace(/^(นางสาว|นาย|นาง|น\.ส\.)\s*/, '').replace(/\s+/g, '');

interface Props { kind: 'accounts' | 'requests'; notify: (msg: string, type?: any) => void; onPending: (n: { accounts: number; requests: number }) => void; onPlacement: () => void }

/** Staff inbox: new student accounts, and requests for internship or co-op placements. */
const InboxTab: React.FC<Props> = ({ kind, notify, onPending, onPlacement }) => {
  const [data, setData] = useState<StaffInbox | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const [filter, setFilter] = useState<'open' | 'all'>('open');
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState('');
  const [note, setNote] = useState('');
  const [temp, setTemp] = useState<{ name: string; password: string } | null>(null);
  const [ask, setAsk] = useState<{ op: 'suspend' | 'password'; id: string; name: string } | null>(null); // steps that sign the student out are confirmed first
  const pendingRef = useRef(onPending); pendingRef.current = onPending;

  const load = async () => {
    setBusy(b => b || 'load'); setErr('');
    try {
      const r = await adminCall('inbox');
      if (r?.status === 'unauthorized') { window.dispatchEvent(new Event('wise-admin-unauthorized')); return; }
      if (r?.status !== 'success' || !Array.isArray(r.accounts)) { setErr(r?.message === 'busy' ? ERR.busy : 'ระบบหลังบ้านยังเป็นเวอร์ชันเก่า กรุณาแจ้งผู้ดูแลเว็บให้ติดตั้ง code.gs รุ่นใหม่'); return; }
      setData(r);
      pendingRef.current({ accounts: r.accounts.filter((a: Acc) => a.status === 'pending').length, requests: r.requests.filter((x: Req) => x.status === 'submitted').length });
    } catch (x) { if (data) notify(`โหลดข้อมูลล่าสุดไม่ได้ ${netText(x)}`, 'error'); else setErr(netText(x)); } finally { setBusy(''); }
  };
  useEffect(() => { setFilter('open'); setQ(''); load(); }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (key: string, op: string, body: Record<string, unknown>, ok: string): Promise<any> => {
    setBusy(key);
    try {
      const r = await adminCall(op, body);
      if (r?.status === 'unauthorized') { window.dispatchEvent(new Event('wise-admin-unauthorized')); return null; }
      if (r?.status !== 'success') { notify(ERR[r?.message] || 'บันทึกไม่สำเร็จ กรุณาลองใหม่', 'error'); if (['changed', 'closed', 'not_found'].includes(r?.message)) await load(); return null; }
      if (ok) notify(ok);
      await load();
      return r;
    } catch (x) { notify(`ยังไม่แน่ใจว่าบันทึกแล้ว ${netText(x)} แล้วกด “รีเฟรช” เพื่อดูผลล่าสุด`, 'error'); return null; } finally { setBusy(''); }
  };

  const loadFile = async (fileId: string) => {
    const r = await adminCall('getFile', { fileId }, 90000);
    if (r?.status === 'unauthorized') { window.dispatchEvent(new Event('wise-admin-unauthorized')); return null; }
    return r;
  };

  const match = (x: { studentId: string; name: string }) => !q.trim() || x.studentId.includes(q.trim()) || x.name.includes(q.trim());
  const accounts = (data?.accounts || []).filter(a => match(a) && (filter === 'all' || a.status === 'pending')).sort((a, b) => b.createdAt - a.createdAt);
  const requests = (data?.requests || []).filter(r => match(r) && (filter === 'all' || r.status === 'submitted' || r.status === 'returned')).sort((a, b) => b.updatedAt - a.updatedAt);
  const open = data?.requests.find(r => r.id === openId) || null;
  const decidable = open && (open.status === 'submitted' || open.status === 'returned');

  const decide = async (status: 'approved' | 'returned' | 'rejected') => {
    if (!open) return;
    if (status !== 'approved' && !note.trim()) { notify(ERR.note, 'error'); return; }
    const r = await act(status, 'setRequest', { requestId: open.id, status, note: note.trim(), seenAt: open.updatedAt }, status === 'approved' ? 'อนุมัติแล้ว และเพิ่มในรายการติดตามสถานะ' : 'บันทึกผลแล้ว');
    if (r) { setOpenId(''); if (status === 'approved') onPlacement(); }
  };

  return (
    <div className="space-y-4 wise-fade-in">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented className="w-full sm:w-auto" value={filter} onChange={setFilter} options={[{ value: 'open', label: kind === 'accounts' ? 'รออนุมัติ' : 'รอดำเนินการ' }, { value: 'all', label: 'ทั้งหมด' }]} />
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="ค้นหาชื่อหรือรหัส" aria-label="ค้นหาชื่อหรือรหัส" className={`${inputCls} !w-0 min-w-0 flex-1 sm:!w-64 sm:flex-none`} />
        <button onClick={load} disabled={!!busy} className={btn('secondary')}><RefreshCw size={15} className={busy === 'load' ? 'animate-spin' : ''} /> รีเฟรช</button>
      </div>

      {err ? <p role="alert" className="p-4 rounded-xl bg-rose-50 dark:bg-rose-500/10 text-sm text-rose-700 dark:text-rose-300">{err}</p>
        : !data ? <div className="py-16 flex justify-center text-slate-400"><RefreshCw size={20} className="animate-spin" /></div>
        : kind === 'accounts' ? (
          <ul className={`${card} divide-y divide-slate-100 dark:divide-slate-800`}>
            {accounts.map(a => (
              <li key={a.studentId} className="p-4 flex flex-col lg:flex-row lg:items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">{a.name}<span className={`${pill} ${ACCOUNT_META[a.status].cls}`}>{ACCOUNT_META[a.status].label}</span></p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 [overflow-wrap:anywhere]"><span className="font-mono">{a.studentId}</span> · {majorMeta(a.major as Major).full} · {a.phone}{a.email ? ` · ${a.email}` : ''}</p>
                  {a.knownName && bare(a.knownName) !== bare(a.name) && <p className="mt-1.5 flex items-start gap-1.5 text-xs text-amber-800 dark:text-amber-300"><AlertTriangle size={14} className="shrink-0" />ชื่อไม่ตรงกับที่บันทึกไว้เดิม: {a.knownName}</p>}
                  {!a.knownName && a.status === 'pending' && <p className="mt-1.5 text-xs text-slate-500">ยังไม่มีรหัสนี้ในรายการติดตามสถานะ ควรตรวจกับทะเบียนนักศึกษา</p>}
                </div>
                <div className="flex flex-wrap gap-2">
                  {a.status !== 'approved' && <button disabled={!!busy} onClick={() => act(a.studentId, 'setAccount', { studentId: a.studentId, status: 'approved' }, `อนุมัติ ${a.name} แล้ว`)} className={btn('primary', 'sm')}><UserCheck size={14} /> {a.status === 'suspended' ? 'เปิดใช้งานอีกครั้ง' : 'อนุมัติ'}</button>}
                  {a.status === 'pending' && <button disabled={!!busy} onClick={() => act(a.studentId, 'setAccount', { studentId: a.studentId, status: 'rejected' }, 'ไม่อนุมัติบัญชีนี้ นักศึกษาสมัครใหม่ได้')} className={btn('secondary', 'sm')}>ไม่อนุมัติ</button>}
                  {a.status === 'approved' && <>
                    <button disabled={!!busy} onClick={() => setAsk({ op: 'password', id: a.studentId, name: a.name })} className={btn('secondary', 'sm')}>ออกรหัสชั่วคราว</button>
                    <button disabled={!!busy} onClick={() => setAsk({ op: 'suspend', id: a.studentId, name: a.name })} className={btn('ghost', 'sm')}>ระงับ</button>
                  </>}
                </div>
              </li>
            ))}
            {!accounts.length && <li><EmptyState icon={<UserCheck size={20} />} title={filter === 'open' ? 'ไม่มีบัญชีที่รออนุมัติ' : 'ไม่พบบัญชี'} /></li>}
          </ul>
        ) : (
          <ul className={`${card} divide-y divide-slate-100 dark:divide-slate-800`}>
            {requests.map(r => (
              <li key={r.id}>
                <button onClick={() => { setOpenId(r.id); setNote(r.staffNote || ''); }} className="w-full text-left p-4 flex flex-col sm:flex-row sm:items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900 dark:text-white">{r.name} <span className="font-mono font-normal text-xs text-slate-500">{r.studentId}</span></span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">{typeName(r.type, Language.TH)} · เทอม {r.data.term}/{r.data.academicYear} · {r.data.orgName}{r.files?.length ? ` · ไฟล์แนบ ${r.files.length}` : ''}</span>
                  </span>
                  <span className={`${pill} self-start sm:self-center ${REQUEST_STATUS[r.status].cls}`}>{REQUEST_STATUS[r.status].th}</span>
                </button>
              </li>
            ))}
            {!requests.length && <li><EmptyState icon={<ClipboardList size={20} />} title={filter === 'open' ? 'ไม่มีคำร้องที่รอดำเนินการ' : 'ไม่พบคำร้อง'} /></li>}
          </ul>
        )}

      <Modal open={!!open} onClose={() => setOpenId('')} size="lg" icon={<ClipboardList size={18} />}
        title={open ? `คำร้องขอ${typeName(open.type, Language.TH)} · ${open.name}` : ''}
        subtitle={open ? `รหัส ${open.studentId} · ${majorMeta(open.major as Major).full}` : ''}
        footer={decidable ? (
          <>
            <button disabled={!!busy} onClick={() => decide('rejected')} className={`${btn('ghost')} mr-auto`}>ไม่อนุมัติ</button>
            <button disabled={!!busy} onClick={() => decide('returned')} className={btn('secondary')}>ส่งกลับให้แก้ไข</button>
            <button disabled={!!busy} onClick={() => decide('approved')} className={`${btn('primary')} w-full order-first sm:w-auto sm:order-none`}>{busy === 'approved' ? <RefreshCw size={15} className="animate-spin" /> : <Check size={15} />} อนุมัติ</button>
          </>
        ) : <button onClick={() => setOpenId('')} className={btn('primary')}>ปิด</button>}>
        {open && (
          <div className="space-y-5">
            {fieldsFor(open.type).map(s => (
              <section key={s.en}>
                <h4 className="text-xs font-semibold text-slate-500 mb-2">{s.th}</h4>
                <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2.5">
                  {s.fields.map(f => (
                    <div key={f.key} className={f.wide ? 'sm:col-span-2' : ''}>
                      <dt className="text-xs text-slate-500">{f.th}</dt>
                      <dd className="text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words">{(f.kind === 'date' ? fmtDate(open.data[f.key], Language.TH) : open.data[f.key]) || '–'}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
            {!!open.files?.length && (
              <section>
                <h4 className="text-xs font-semibold text-slate-500 mb-2">เอกสารแนบ</h4>
                <Attachments files={open.files} load={loadFile} />
              </section>
            )}
            {decidable ? (
              <label className="block"><span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">ข้อความถึงนักศึกษา (ต้องกรอกเมื่อส่งกลับหรือไม่อนุมัติ)</span>
                <textarea value={note} onChange={e => setNote(e.target.value)} maxLength={1000} className={textareaCls} /></label>
            ) : open.staffNote ? <p className="text-sm text-slate-700 dark:text-slate-300 whitespace-pre-wrap">ข้อความถึงนักศึกษา: {open.staffNote}</p> : null}
          </div>
        )}
      </Modal>

      <Modal open={!!ask} onClose={() => setAsk(null)} size="sm" title={ask?.op === 'suspend' ? 'ระงับบัญชีนี้?' : 'ออกรหัสผ่านชั่วคราว?'} subtitle={ask?.name}
        footer={<>
          <button onClick={() => setAsk(null)} className={btn('secondary')}>ยกเลิก</button>
          <button disabled={!!busy} className={btn(ask?.op === 'suspend' ? 'danger' : 'primary')} onClick={async () => {
            if (!ask) return;
            const r = ask.op === 'suspend' ? await act(ask.id, 'setAccount', { studentId: ask.id, status: 'suspended' }, 'ระงับบัญชีแล้ว') : await act(ask.id, 'resetPassword', { studentId: ask.id }, '');
            if (r && ask.op === 'password') setTemp({ name: ask.name, password: r.password });
            setAsk(null);
          }}>{busy ? <RefreshCw size={15} className="animate-spin" /> : null}ยืนยัน</button>
        </>}>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{ask?.op === 'suspend' ? 'นักศึกษาจะออกจากระบบทันทีและเข้าใช้งานไม่ได้ จนกว่าจะเปิดใช้งานอีกครั้ง ข้อมูลเดิมยังอยู่ครบ' : 'รหัสผ่านเดิมจะใช้ไม่ได้ทันที นักศึกษาต้องเข้าด้วยรหัสชั่วคราวแล้วตั้งรหัสใหม่'}</p>
      </Modal>

      <Modal open={!!temp} onClose={() => setTemp(null)} size="sm" title="รหัสผ่านชั่วคราว" subtitle={temp?.name} footer={<button onClick={() => setTemp(null)} className={btn('primary')}>ปิด</button>}>
        <p className="text-center text-3xl font-mono font-bold tracking-widest select-all text-slate-900 dark:text-white">{temp?.password}</p>
        <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">แจ้งรหัสนี้กับเจ้าตัวเท่านั้น รหัสจะแสดงครั้งเดียว และระบบจะให้นักศึกษาตั้งรหัสใหม่เมื่อเข้าใช้งาน</p>
      </Modal>
    </div>
  );
};

export default InboxTab;
