import React, { useEffect, useRef, useState } from 'react';
import { X, UserCircle, ArrowRight, RefreshCw, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { Language, Major } from '../../types';
import { StudentBundle, StudentSession, netText, studentCall } from '../../studentApi';
import { isTH, majorName } from './shared';

export type LoginMode = 'login' | 'register';

interface Props {
  mode: LoginMode | null; // null = closed
  lang: Language;
  onMode: (m: LoginMode) => void;
  onClose: () => void;
  onSuccess: (session: StudentSession, bundle: StudentBundle, keep: boolean) => void;
  note?: string; // why the student has to sign in again
}

const T = {
  th: {
    login: 'เข้าสู่ระบบ', register: 'สมัครสมาชิก',
    loginSub: 'ใช้รหัสนักศึกษาและรหัสผ่านที่ตั้งไว้ตอนสมัคร',
    registerSub: 'เจ้าหน้าที่ WISE จะตรวจสอบและอนุมัติบัญชีก่อนใช้งานครั้งแรก',
    id: 'รหัสนักศึกษา', name: 'ชื่อ-นามสกุล (มีคำนำหน้า)', major: 'สาขาวิชา', pickMajor: 'เลือกสาขาวิชา',
    phone: 'เบอร์โทรศัพท์', email: 'อีเมล (ถ้ามี)', pass: 'รหัสผ่าน', passHint: 'อย่างน้อย 8 ตัว และห้ามใช้รหัสนักศึกษา', pass2: 'ยืนยันรหัสผ่าน',
    show: 'แสดงรหัสผ่าน', hide: 'ซ่อนรหัสผ่าน', working: 'กำลังดำเนินการ…', close: 'ปิด',
    forgot: 'ลืมรหัสผ่าน ติดต่อเจ้าหน้าที่ WISE เพื่อขอรหัสชั่วคราว',
    doneTitle: 'ส่งใบสมัครแล้ว', doneText: 'รอเจ้าหน้าที่ WISE อนุมัติบัญชี เมื่ออนุมัติแล้วจะเข้าสู่ระบบด้วยรหัสนักศึกษาและรหัสผ่านที่ตั้งไว้ได้',
    mismatch: 'รหัสผ่านทั้งสองช่องไม่ตรงกัน',
    err: {
      wrong_login: 'รหัสนักศึกษาหรือรหัสผ่านไม่ถูกต้อง', locked: 'กรอกรหัสผิดหลายครั้ง กรุณารอ 15 นาทีแล้วลองใหม่',
      account_pending: 'บัญชีนี้ยังรอเจ้าหน้าที่อนุมัติ', account_rejected: 'บัญชีนี้ไม่ได้รับการอนุมัติ ตรวจสอบข้อมูลแล้วสมัครใหม่ได้',
      account_suspended: 'บัญชีนี้ถูกระงับ กรุณาติดต่อเจ้าหน้าที่ WISE', exists: 'รหัสนักศึกษานี้สมัครไว้แล้ว ถ้าคุณไม่ได้เป็นคนสมัคร กรุณาแจ้งเจ้าหน้าที่ WISE',
      id_format: 'รหัสนักศึกษาต้องเป็นตัวเลข 6 ถึง 15 หลัก', missing: 'กรุณากรอกชื่อเต็ม สาขา และเบอร์โทรที่มีอย่างน้อย 9 หลัก', email: 'รูปแบบอีเมลไม่ถูกต้อง',
      password_format: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัว', password_is_id: 'ห้ามใช้รหัสนักศึกษาเป็นรหัสผ่าน', busy: 'มีผู้ใช้งานพร้อมกันจำนวนมาก กรุณารอสักครู่แล้วลองใหม่',
      password_weak: 'รหัสผ่านนี้เดาง่ายเกินไป ห้ามใช้เบอร์โทรของคุณหรือเลขเรียงกัน',
    } as Record<string, string>,
    net: 'ดำเนินการไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    keep: 'จำการเข้าสู่ระบบไว้ 30 วัน', keepHint: 'อย่าเลือกถ้าเป็นเครื่องที่ใช้ร่วมกับคนอื่น',
  },
  en: {
    login: 'Sign in', register: 'Create account',
    loginSub: 'Use your student ID and the password you chose when registering',
    registerSub: 'WISE staff check and approve each account before its first use',
    id: 'Student ID', name: 'Full name', major: 'Major', pickMajor: 'Choose your major',
    phone: 'Phone number', email: 'Email (optional)', pass: 'Password', passHint: 'At least 8 characters, and not your student ID', pass2: 'Confirm password',
    show: 'Show password', hide: 'Hide password', working: 'Working…', close: 'Close',
    forgot: 'Forgot your password? Ask WISE staff for a temporary one.',
    doneTitle: 'Registration sent', doneText: 'WISE staff will review your account. Once approved, sign in with your student ID and password.',
    mismatch: 'The two passwords do not match',
    err: {
      wrong_login: 'Wrong student ID or password', locked: 'Too many wrong attempts. Please wait 15 minutes.',
      account_pending: 'This account is waiting for staff approval', account_rejected: 'This account was not approved. Check your details and register again.',
      account_suspended: 'This account is suspended. Please contact WISE staff.', exists: 'This student ID is already registered. If that was not you, tell WISE staff.',
      id_format: 'The student ID must be 6 to 15 digits', missing: 'Please enter your full name, major and a phone number of at least 9 digits', email: 'The email address is not valid',
      password_format: 'The password needs at least 8 characters', password_is_id: 'Your student ID cannot be your password', busy: 'Many people are using the system right now. Please wait a moment and try again.',
      password_weak: 'This password is too easy to guess. Do not use your phone number or a simple sequence.',
    } as Record<string, string>,
    net: 'That did not work. Please try again.',
    keep: 'Stay signed in for 30 days', keepHint: 'Leave this off on a shared device',
  },
};

const inp = 'w-full h-[50px] px-4 rounded-xl bg-white text-[#2a0114] text-[16px] placeholder:text-slate-400 outline-none ring-2 ring-transparent focus:ring-[#D4AF37] transition';
/** Thai digits and spaces are fine to type; the ID is stored as plain digits. */
const plainId = (s: string) => s.replace(/[๐-๙]/g, d => String(d.charCodeAt(0) - 0x0e50)).replace(/[\s-]/g, '');
const EMPTY = { studentId: '', name: '', major: '', phone: '', email: '', password: '', password2: '' };

const Row: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <label className="block">
    <span className="block text-[14px] font-medium text-white/90 mb-1.5">{label}</span>
    {children}
    {hint && <span className="block text-[13px] text-white/70 mt-1">{hint}</span>}
  </label>
);

const StudentLogin: React.FC<Props> = ({ mode, lang, onMode, onClose, onSuccess, note }) => {
  const L = isTH(lang) ? T.th : T.en;
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const [show, setShow] = useState(false);
  // On by default on phones and tablets, which are personal; off on computers, which may be shared
  const [keep, setKeep] = useState(() => window.matchMedia('(pointer: coarse)').matches);
  const first = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setErr(''); setSent(false); setShow(false);
    if (!mode) { setF(EMPTY); return; }
    setF(v => ({ ...v, password: '', password2: '' }));
    // On a phone the keyboard would cover half of the form before it is read
    const t = setTimeout(() => { if (!window.matchMedia('(pointer: coarse)').matches) first.current?.focus(); }, 80);
    return () => clearTimeout(t);
  }, [mode]);

  useEffect(() => {
    if (!mode) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, busy, onClose]);

  if (!mode) return null;
  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setF(v => ({ ...v, [k]: e.target.value })); setErr(''); };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    if (mode === 'register' && f.password !== f.password2) { setErr(L.mismatch); return; }
    setBusy(true); setErr('');
    try {
      const { password2, ...data } = f;
      const r = await studentCall(mode, mode === 'login' ? { studentId: plainId(f.studentId), password: f.password, remember: keep } : { ...data, studentId: plainId(f.studentId) });
      if (r?.status !== 'success') setErr(L.err[r?.message] || L.net);
      else if (mode === 'register') { setSent(true); setF(EMPTY); }
      else onSuccess({ token: r.token, studentId: r.bundle.studentId }, r.bundle, keep);
    } catch (x) { setErr(netText(x, isTH(lang))); } finally { setBusy(false); }
  };

  const passInput = (k: 'password' | 'password2') => (
    <span className="relative block">
      <input type={show ? 'text' : 'password'} name={k} value={f[k]} onChange={set(k)} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className={`${inp} pe-12`} />
      <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? L.hide : L.show} className="absolute end-[3px] top-[3px] w-11 h-11 flex items-center justify-center text-slate-500 hover:text-[#630330]">
        {show ? <EyeOff size={19} /> : <Eye size={19} />}
      </button>
    </span>
  );

  return (
    <div className="fixed inset-0 z-[300] flex items-end sm:items-center justify-center sm:p-6 bg-[#12000a]/80 backdrop-blur-xl wise-fade-in">
      <div role="dialog" aria-modal="true" aria-labelledby="st-login-title" className="wise-pop-in w-full sm:max-w-[460px] max-h-[94svh] overflow-y-auto rounded-t-[28px] sm:rounded-[28px] wp bg-[#2a0114] border border-white/10 px-5 pt-5 pb-[calc(24px+env(safe-area-inset-bottom))] sm:p-8 overscroll-contain">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 shrink-0 rounded-2xl bg-[#D4AF37]/20 text-[#E8CF7A] flex items-center justify-center"><UserCircle size={24} /></div>
          <div className="flex-1 min-w-0">
            <h3 id="st-login-title" className="text-[19px] font-medium text-white leading-tight">{L[mode]}</h3>
            <p className="text-[13.5px] text-white/75 mt-0.5 leading-relaxed">{mode === 'login' ? L.loginSub : L.registerSub}</p>
            {note && mode === 'login' && <p role="status" className="mt-1.5 text-[14px] leading-relaxed text-[#f3d98b]">{note}</p>}
          </div>
          <button onClick={onClose} disabled={busy} aria-label={L.close} className="w-11 h-11 -me-2 -mt-1 shrink-0 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 disabled:opacity-40"><X size={21} /></button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/10">
          {(['login', 'register'] as LoginMode[]).map(m => (
            <button key={m} type="button" onClick={() => onMode(m)} disabled={busy} aria-pressed={mode === m} className={`h-11 rounded-lg text-[15px] font-medium transition ${mode === m ? 'bg-white text-[#630330]' : 'text-white/75 hover:text-white'}`}>{L[m]}</button>
          ))}
        </div>

        {sent ? (
          <div className="mt-6 text-center text-white" role="status">
            <CheckCircle2 size={40} className="mx-auto text-emerald-300" />
            <p className="mt-3 text-[17px] font-semibold">{L.doneTitle}</p>
            <p className="mt-1.5 text-[14px] text-white/75 leading-relaxed">{L.doneText}</p>
            <button onClick={onClose} className="mt-6 w-full h-[52px] rounded-2xl bg-[#D4AF37] text-[#2a0114] text-[16px] font-semibold">{L.close}</button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <Row label={L.id}><input ref={first} name="studentId" value={f.studentId} onChange={set('studentId')} required inputMode="numeric" autoComplete="username" className={inp} /></Row>
            {mode === 'register' && (
              <>
                <Row label={L.name}><input name="name" value={f.name} onChange={set('name')} required autoComplete="name" className={inp} /></Row>
                <Row label={L.major}>
                  <select name="major" value={f.major} onChange={set('major')} required className={inp}>
                    <option value="">{L.pickMajor}</option>
                    {Object.values(Major).map(m => <option key={m} value={m}>{majorName(m, lang)}</option>)}
                  </select>
                </Row>
                <div className="grid sm:grid-cols-2 gap-4">
                  <Row label={L.phone}><input name="phone" value={f.phone} onChange={set('phone')} required type="tel" autoComplete="tel" className={inp} /></Row>
                  <Row label={L.email}><input name="email" value={f.email} onChange={set('email')} type="email" autoComplete="email" className={inp} /></Row>
                </div>
              </>
            )}
            <Row label={L.pass} hint={mode === 'register' ? L.passHint : undefined}>{passInput('password')}</Row>
            {mode === 'register' && <Row label={L.pass2}>{passInput('password2')}</Row>}
            {mode === 'login' && (
              <label className="flex items-center gap-3 min-h-[48px] text-white cursor-pointer">
                <input type="checkbox" name="keep" checked={keep} onChange={e => setKeep(e.target.checked)} className="wise-check !w-[22px] !h-[22px] shrink-0" />
                <span className="min-w-0"><span className="block text-[15px] leading-snug">{L.keep}</span><span className="block text-[13px] leading-snug text-white/70">{L.keepHint}</span></span>
              </label>
            )}
            {err && <div role="alert" className="flex items-start gap-2.5 text-[13.5px] text-rose-100 bg-rose-500/20 border border-rose-400/40 rounded-xl p-3"><AlertCircle size={17} className="shrink-0 mt-0.5" /><span>{err}</span></div>}
            <button type="submit" disabled={busy} className="w-full h-[52px] rounded-2xl bg-[#D4AF37] hover:bg-[#e3be42] text-[#2a0114] text-[16.5px] font-semibold flex items-center justify-center gap-2 transition disabled:opacity-60">
              {busy ? <RefreshCw size={18} className="animate-spin" /> : <ArrowRight size={18} />}{busy ? L.working : L[mode]}
            </button>
            {mode === 'login' && <p className="text-[13.5px] leading-relaxed text-white/75 text-center">{L.forgot}</p>}
          </form>
        )}
      </div>
    </div>
  );
};

export default StudentLogin;
