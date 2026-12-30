import React, { useState } from 'react';
import { KeyRound, RefreshCw } from 'lucide-react';
import { Language } from '../../types';
import { StudentBundle, StudentSession, netText, studentCall } from '../../studentApi';
import { Notice, btnMain, card, field, isTH, label } from './shared';

interface Props { lang: Language; token: string; forced: boolean; onDone: (s: StudentSession, b: StudentBundle) => void; onExpired: () => void }

/** Changing the password signs out every other device. Forced after staff hand out a temporary one. */
const PasswordForm: React.FC<Props> = ({ lang, token, forced, onDone, onExpired }) => {
  const th = isTH(lang);
  const [v, setV] = useState({ current: '', password: '', again: '' });
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (v.password !== v.again) { setMsg({ tone: 'error', text: th ? 'รหัสผ่านใหม่ทั้งสองช่องไม่ตรงกัน' : 'The new passwords do not match' }); return; }
    setBusy(true); setMsg(null);
    try {
      const r = await studentCall('changePassword', { token, current: v.current, password: v.password });
      if (r?.status === 'expired') return onExpired();
      if (r?.status === 'success') {
        setV({ current: '', password: '', again: '' });
        setMsg({ tone: 'ok', text: th ? 'เปลี่ยนรหัสผ่านแล้ว' : 'Password changed' });
        onDone({ token: r.token, studentId: r.bundle.studentId }, r.bundle);
        return;
      }
      const text: Record<string, string> = {
        wrong_password: th ? 'รหัสผ่านปัจจุบันไม่ถูกต้อง' : 'The current password is wrong',
        password_format: th ? 'รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัว' : 'The new password needs at least 8 characters',
        password_weak: th ? 'รหัสผ่านนี้เดาง่ายเกินไป ห้ามใช้เบอร์โทรของคุณหรือเลขเรียงกัน' : 'This password is too easy to guess. Do not use your phone number or a simple sequence.',
        password_is_id: th ? 'ห้ามใช้รหัสนักศึกษาเป็นรหัสผ่าน' : 'Your student ID cannot be your password',
      };
      setMsg({ tone: 'error', text: text[r?.message] || (th ? 'เปลี่ยนรหัสผ่านไม่สำเร็จ กรุณาลองใหม่' : 'Could not change the password. Please try again.') });
    } catch (x) { setMsg({ tone: 'error', text: netText(x, th) }); } finally { setBusy(false); }
  };

  const input = (k: keyof typeof v, text: string, auto: string) => (
    <label className="block"><span className={label}>{text}</span>
      <input type={show ? 'text' : 'password'} name={k} required autoComplete={auto} value={v[k]} onChange={e => setV({ ...v, [k]: e.target.value })} className={field} /></label>
  );

  return (
    <form onSubmit={submit} className={`${card} p-4 sm:p-6 space-y-4 max-w-xl`}>
      <h2 className="flex items-center gap-2.5 text-[18px] leading-snug font-medium text-[#2a0a17] dark:text-white"><KeyRound size={20} className="shrink-0" />{forced ? (th ? 'ตั้งรหัสผ่านใหม่ก่อนใช้งาน' : 'Set a new password to continue') : (th ? 'เปลี่ยนรหัสผ่าน' : 'Change password')}</h2>
      {input('current', forced ? (th ? 'รหัสชั่วคราวจากเจ้าหน้าที่' : 'Temporary password from staff') : (th ? 'รหัสผ่านปัจจุบัน' : 'Current password'), 'current-password')}
      {input('password', th ? 'รหัสผ่านใหม่ (อย่างน้อย 8 ตัว)' : 'New password (at least 8 characters)', 'new-password')}
      {input('again', th ? 'ยืนยันรหัสผ่านใหม่' : 'Confirm new password', 'new-password')}
      <label className="flex items-center gap-3 min-h-[44px] text-[14.5px] text-[#4a2a37] dark:text-slate-200 cursor-pointer"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} className="wise-check !w-[22px] !h-[22px]" />{th ? 'แสดงรหัสผ่าน' : 'Show passwords'}</label>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <button disabled={busy} className={`${btnMain} w-full sm:w-auto`}>{busy && <RefreshCw size={15} className="animate-spin" />}{th ? 'บันทึกรหัสผ่าน' : 'Save password'}</button>
    </form>
  );
};

export default PasswordForm;
