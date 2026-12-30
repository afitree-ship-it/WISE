
import React, { useState, useEffect, useRef } from 'react';
import { Language, Major, StudentStatusRecord, Translation } from './types';
import LanguageSwitcher from './components/LanguageSwitcher';
import { useFitLockup } from './useFitLockup';
import { NetError, loadSession, netText } from './studentApi';
import { academicYearBE } from './dateUtils';
import { device } from './store';
import { X, ChevronRight, LockKeyhole, UserCircle, ShieldCheck, AlertTriangle, Lock, Check, ShieldAlert, RefreshCw, Eye, EyeOff, KeyRound } from 'lucide-react';

interface LandingPageProps {
  lang: Language;
  setLang: (lang: Language) => void;
  currentT: Translation;
  isRtl: boolean;
  onEnterDashboard: () => void;
  onStudentLogin: () => void;
  onStudentRegister: () => void;
  onAdminLogin: (password: string) => Promise<boolean>;
  studentStatuses: StudentStatusRecord[];
  logo?: string;
  favicon?: string;
  heroEmblem?: string;
  sitesCount?: number;
  nextEvent?: { label: string; date: string } | null;
}

const LandingPage: React.FC<LandingPageProps> = ({ 
  lang, 
  setLang, 
  currentT, 
  isRtl, 
  onEnterDashboard, 
  onStudentLogin,
  onStudentRegister,
  onAdminLogin,
  studentStatuses,
  logo,
  favicon,
  heroEmblem,
  sitesCount = 0,
  nextEvent = null
}) => {
  const [signedIn] = useState(() => !!loadSession()); // this device still has a student session
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminPassInput, setAdminPassInput] = useState('');
  const [loginError, setLoginError] = useState(false);
  const [loginNote, setLoginNote] = useState(''); // why sign-in failed, when it was not a wrong password
  const [loginSuccess, setLoginSuccess] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [capsOn, setCapsOn] = useState(false);
  const [shake, setShake] = useState(false);

  const [failedAttempts, setFailedAttempts] = useState(() => {
    const lockedUntil = parseInt(device.get('wise_locked_until') || '0');
    const savedAttempts = parseInt(device.get('wise_failed_attempts') || '0');
    if ((lockedUntil > 0 && lockedUntil <= Date.now()) || (savedAttempts >= 5 && lockedUntil <= Date.now())) {
      device.del('wise_locked_until');
      device.set('wise_failed_attempts', '0');
      return 0;
    }
    return savedAttempts;
  });
  const [lockoutTimeLeft, setLockoutTimeLeft] = useState(() => {
    const lockedUntil = parseInt(device.get('wise_locked_until') || '0');
    const now = Date.now();
    if (lockedUntil > 0 && lockedUntil <= now) {
      device.del('wise_locked_until');
      device.set('wise_failed_attempts', '0');
      return 0;
    }
    return lockedUntil > now ? Math.ceil((lockedUntil - now) / 1000) : 0;
  });

  const facultyName = lang === Language.TH ? 'คณะวิทยาศาสตร์และเทคโนโลยี' : lang === Language.AR ? 'كلية العلوم والتكنولوجيا' : lang === Language.MS ? 'Fakulti Sains dan Teknologi' : 'Faculty of Science and Technology';
  const universityName = lang === Language.TH ? 'มหาวิทยาลัยฟาฏอนี' : lang === Language.AR ? 'جامعة فطاني' : lang === Language.MS ? 'Universiti Fatoni' : 'Fatoni University';
  const t3 = {
    [Language.TH]: { register: 'สมัครสมาชิก', login: 'เข้าสู่ระบบ', browse: 'ดูกำหนดการ เอกสาร และที่ฝึก โดยไม่ต้องเข้าสู่ระบบ', staff: 'เจ้าหน้าที่', sites: 'สถานประกอบการ', students: 'นักศึกษาปีนี้' },
    [Language.EN]: { register: 'Create account', login: 'Sign in', browse: 'Browse dates, forms and sites without signing in', staff: 'Staff', sites: 'partner sites', students: 'students this year' },
    [Language.AR]: { register: 'إنشاء حساب', login: 'تسجيل الدخول', browse: 'تصفح المواعيد والنماذج وأماكن التدريب دون تسجيل الدخول', staff: 'الموظفون', sites: 'جهة تدريب', students: 'طالب هذا العام' },
    [Language.MS]: { register: 'Daftar akaun', login: 'Log masuk', browse: 'Lihat jadual, borang dan tempat latihan tanpa log masuk', staff: 'Kakitangan', sites: 'tempat latihan', students: 'pelajar tahun ini' },
  }[lang] || { register: 'สมัครสมาชิก', login: 'เข้าสู่ระบบ', browse: 'ดูข้อมูลทั่วไปโดยไม่ต้องเข้าสู่ระบบ', staff: 'เจ้าหน้าที่', sites: 'สถานประกอบการ', students: 'นักศึกษาปีนี้' };
  const emblem = favicon || logo;
  const archEmblem = heroEmblem || emblem;

  // Rotating tagline under the heading
  const taglines = {
    [Language.TH]: ['ค้นหาสถานประกอบการที่ใช่สำหรับคุณ', 'ส่งคำร้องและแนบเอกสารจากมือถือได้เลย', 'ติดตามสถานะได้ทุกที่ ทุกเวลา'],
    [Language.EN]: ['Find the right placement for you', 'Send your request and documents from your phone', 'Track your status anytime, anywhere'],
    [Language.AR]: ['اعثر على جهة التدريب المناسبة لك', 'أرسل طلبك ووثائقك من هاتفك', 'تابع حالتك في أي وقت ومن أي مكان'],
    [Language.MS]: ['Cari tempat latihan yang sesuai', 'Hantar permohonan dan dokumen dari telefon', 'Semak status anda bila-bila masa'],
  }[lang] || [];
  const [taglineIdx, setTaglineIdx] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTaglineIdx(i => i + 1), 3200);
    return () => clearInterval(id);
  }, []);

  // Fit the EN and TH lockup lines (and the divider) to the exact width of the word WISE
  const lockupRef = useRef<HTMLDivElement>(null);
  useFitLockup(lockupRef);

  // Thai heading breaks before "และ" for a balanced two-line title
  const headingLines = lang === Language.TH && currentT.landingHeading.includes('และ')
    ? [currentT.landingHeading.slice(0, currentT.landingHeading.indexOf('และ')).trim(), currentT.landingHeading.slice(currentT.landingHeading.indexOf('และ'))]
    : [currentT.landingHeading.replace(/-/g, '‑')];

  const locale = lang === Language.TH ? 'th-TH' : lang === Language.AR ? 'ar' : lang === Language.MS ? 'ms-MY' : 'en-US';
  const shortDate = (s: string) => {
    const d = new Date(s);
    return isNaN(d.getTime()) ? s : d.toLocaleDateString(locale, { day: 'numeric', month: 'short' });
  };
  const eventCountdown = (() => {
    const d = nextEvent ? new Date(nextEvent.date) : null;
    if (!d || isNaN(d.getTime())) return '';
    const days = Math.ceil((d.setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
    const label = { [Language.TH]: 'กำหนดการถัดไป', [Language.EN]: 'Next up', [Language.AR]: 'الموعد القادم', [Language.MS]: 'Seterusnya' }[lang] || 'Next up';
    if (days <= 0) return `${label} · ${lang === Language.TH ? 'วันนี้' : 'today'}`;
    return `${label} · ${lang === Language.TH ? `อีก ${days} วัน` : `in ${days} days`}`;
  })();

  // Background pattern: brighter around the cursor
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--wl-mx', `${e.clientX}px`);
        el.style.setProperty('--wl-my', `${e.clientY}px`);
        el.style.setProperty('--wl-spot', '1');
      });
    };
    const onLeave = () => el.style.setProperty('--wl-spot', '0');
    window.addEventListener('pointermove', onMove);
    document.documentElement.addEventListener('mouseleave', onLeave);
    return () => { window.removeEventListener('pointermove', onMove); document.documentElement.removeEventListener('mouseleave', onLeave); cancelAnimationFrame(raf); };
  }, []);

  // Subtle parallax of the arch following the cursor (desktop only)
  const archRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const x = (e.clientX / window.innerWidth - 0.5) * 14;
        const y = (e.clientY / window.innerHeight - 0.5) * 10;
        if (archRef.current) archRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      });
    };
    window.addEventListener('mousemove', onMove);
    return () => { window.removeEventListener('mousemove', onMove); cancelAnimationFrame(raf); };
  }, []);

  const thisYear = React.useMemo(() => {
    const be = academicYearBE();
    return studentStatuses.filter(s => String(s.academicYear || '').trim() === be);
  }, [studentStatuses]);
  const studentsThisYear = thisYear.length;
  const majorShare = ([[Major.HALAL_FOOD, '#eb6834'], [Major.DIGITAL_TECH, '#2a78d6'], [Major.INFO_TECH, '#4a3aa7'], [Major.DATA_SCIENCE, '#1baf7a']] as const)
    .map(([m, color]) => [color, thisYear.filter(s => s.major === m).length] as const);

  const maxAttempts = 5;
  const lockoutDuration = 60; // seconds
  const AL = lang === Language.TH ? {
    title: 'เข้าสู่ระบบเจ้าหน้าที่', sub: 'สำหรับเจ้าหน้าที่ WISE และอาจารย์ที่ได้รับสิทธิ์', label: 'รหัสผ่าน', placeholder: 'กรอกรหัสผ่าน',
    show: 'แสดงรหัสผ่าน', hide: 'ซ่อนรหัสผ่าน', submit: 'เข้าสู่ระบบ', checking: 'กำลังตรวจสอบ...', entering: 'กำลังเข้าสู่ระบบ...',
    success: 'ยืนยันตัวตนสำเร็จ', successSub: 'กำลังพาไปยังหน้าจัดการ', wrong: 'รหัสผ่านไม่ถูกต้อง', caps: 'Caps Lock เปิดอยู่',
    left: (n: number) => `เหลืออีก ${n} ครั้ง`, lockedTitle: 'ระงับการเข้าสู่ระบบชั่วคราว', lockedSub: 'กรอกรหัสผิดครบ 5 ครั้ง',
    tryAgainIn: 'ลองใหม่ได้ในอีก', foot: 'ผิดครบ 5 ครั้ง ระบบจะล็อกไว้ 1 นาที',
  } : {
    title: 'Staff sign in', sub: 'For administrators and authorised staff', label: 'Password', placeholder: 'Enter password',
    show: 'Show password', hide: 'Hide password', submit: 'Sign in', checking: 'Checking...', entering: 'Signing in...',
    success: 'Verified', successSub: 'Opening the admin panel', wrong: 'Incorrect password.', caps: 'Caps Lock is on',
    left: (n: number) => `${n} attempt${n === 1 ? '' : 's'} left`, lockedTitle: 'Sign-in paused', lockedSub: 'Too many incorrect attempts',
    tryAgainIn: 'Try again in', foot: 'After 5 wrong attempts, sign-in is locked for 1 minute',
  };

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(/iPhone|iPad|iPod|Android/i.test(navigator.userAgent));
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    // The Apps Script backend is woken by App's capability probe
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    let timer: any;
    if (lockoutTimeLeft > 0) {
      timer = setInterval(() => {
        setLockoutTimeLeft(prev => {
          const next = prev - 1;
          if (next <= 0) {
            device.del('wise_locked_until');
            setFailedAttempts(0);
            device.set('wise_failed_attempts', '0');
          }
          return next;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [lockoutTimeLeft]);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (lockoutTimeLeft > 0 || isVerifying || loginSuccess) return;

    setIsVerifying(true);
    setLoginError(false);
    setLoginNote('');
    
    try {
      const success = await onAdminLogin(adminPassInput);
      if (success) {
        setFailedAttempts(0);
        device.del('wise_failed_attempts');
        device.del('wise_locked_until');
        setLoginSuccess(true);
        setIsVerifying(false);
        return;
      }

      setIsVerifying(false);
      const newAttempts = failedAttempts + 1;
      setFailedAttempts(newAttempts);
      device.set('wise_failed_attempts', newAttempts.toString());
      setLoginError(true);
      setAdminPassInput('');
      setShake(true);
      setTimeout(() => setShake(false), 450);

      if (newAttempts >= maxAttempts) {
        const lockedUntil = Date.now() + (lockoutDuration * 1000);
        device.set('wise_locked_until', lockedUntil.toString());
        setLockoutTimeLeft(lockoutDuration);
      }
    } catch (err: any) {
      const th = lang === Language.TH;
      const code = String(err?.message || '');
      setLoginNote(
        code === 'locked' ? (th ? 'มีการกรอกรหัสผิดหลายครั้ง กรุณารอ 10 นาทีแล้วลองใหม่' : 'Too many wrong attempts. Please try again in 10 minutes.')
        : code === 'no_admins' ? (th ? 'ยังไม่มีรหัสผ่านในแท็บ รหัสผ่านเจ้าหน้าที่ ของ Google Sheet กรุณาเพิ่มก่อนเข้าใช้งาน' : 'The staff password tab of the Google Sheet has no password yet.')
        : err instanceof NetError ? netText(err, th)
        : code === 'busy' ? (th ? 'มีผู้ใช้งานพร้อมกันหลายคน กรุณาลองใหม่' : 'The system is busy. Please try again.')
        : (th ? 'เชื่อมต่อระบบไม่ได้ กรุณาลองใหม่' : 'Could not connect. Please try again.'));
      setIsVerifying(false);
      setLoginError(true);
    }
  };

  return (
    <div ref={rootRef} className={`wl fixed inset-0 w-full h-full overflow-y-auto overflow-x-hidden touch-auto ${isRtl ? 'rtl' : ''}`} dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="wl-pattern wl-bg wl-bg-base" aria-hidden="true" />
      <div className="wl-pattern wl-bg wl-bg-spot" aria-hidden="true" />
      {/* Floating pill nav: faculty logo + staff access */}
      <header className="wise-rise sticky top-[max(12px,env(safe-area-inset-top))] z-30 mx-auto mt-3 sm:mt-5 w-[calc(100%-24px)] sm:w-[min(1180px,calc(100%-48px))] flex items-center justify-between gap-3 p-1.5 sm:p-2 ps-2 sm:ps-2.5 rounded-full bg-white/75 backdrop-blur-xl border border-[#efe4d2] shadow-[0_14px_34px_-22px_rgba(99,3,48,0.35)]">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-full bg-[#630330] overflow-hidden flex items-center justify-center">
            {emblem ? (
              <img src={emblem} alt="" className={`w-full h-full bg-white ${favicon ? 'object-contain p-0.5' : 'object-cover object-left'}`} />
            ) : (
              <span className="wl-latin text-[10px] font-extrabold text-[#e8cf7a]">FST</span>
            )}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-[14px] font-medium text-[#630330]">{facultyName}</span>
            <span className="ar-accent hidden sm:block truncate text-[11.5px] font-light text-[#8b7380]">{universityName}</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onStudentLogin}
            className="shrink-0 hidden sm:flex items-center justify-center gap-1.5 h-11 px-4 rounded-full bg-[#630330] text-white text-[13px] font-semibold hover:bg-[#7a0b3d] shadow-sm transition active:scale-95"
            title={lang === Language.TH ? 'เข้าสู่ระบบนักศึกษา' : 'Student Sign In'}
          >
            <UserCircle size={16} />
            <span>{lang === Language.TH ? 'เข้าสู่ระบบนักศึกษา' : 'Student Sign In'}</span>
          </button>
          <button
            onClick={() => { setLoginError(false); setLoginSuccess(false); setShowAdminLogin(true); }}
            className="shrink-0 flex items-center justify-center gap-1.5 h-11 w-11 sm:w-auto sm:px-4 rounded-full bg-white border border-[#e5d6c0] text-[13px] font-medium text-[#630330] hover:bg-[#630330] hover:text-white hover:border-[#630330] transition"
            title={t3.staff}
            aria-label={t3.staff}
          >
            <LockKeyhole size={17} />
            <span className="hidden sm:inline">{t3.staff}</span>
          </button>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-[720px] lg:max-w-none lg:w-[min(1180px,calc(100%-48px))] px-[22px] sm:px-10 lg:px-0 pt-8 sm:pt-14 pb-[calc(48px+env(safe-area-inset-bottom))] lg:py-0 lg:min-h-[calc(100svh-90px)] grid lg:grid-cols-[1.1fr_0.9fr] gap-10 lg:gap-16 items-center">
        <div className="min-w-0 flex flex-col items-start">
          {/* Lockup: EN and TH lines are fitted to the exact width of the word WISE */}
          <div ref={lockupRef} className="wl-lockup" dir="ltr">
            <h2 className="wl-wise wise-rise select-none" style={{ animationDelay: '120ms' }}>
              <span data-fit-target className="inline-block">WISE</span><em>.</em>
            </h2>
            <div className="wl-line wl-en wise-rise" style={{ animationDelay: '260ms' }}>
              <span data-fit>Work-Integrated Science Education Unit</span>
            </div>
            <div className="wl-rule" data-fit-rule><i /></div>
            <div className="wl-line wl-th wise-rise" style={{ animationDelay: '380ms' }}>
              <span data-fit>หน่วยจัดการศึกษาวิทยาศาสตร์บูรณาการกับการทำงาน</span>
            </div>
          </div>

          <h1 className={`wise-rise mt-7 sm:mt-8 font-medium leading-[1.25] text-[#2a0a17] [text-wrap:balance] ${
            lang === Language.MS ? 'text-[26px] sm:text-[clamp(28px,2.8vw,40px)]' : 'text-[30px] sm:text-[clamp(30px,3.2vw,46px)]'
          }`} style={{ animationDelay: '480ms' }}>
            {headingLines.map((line, i) => <React.Fragment key={i}>{i > 0 && <br />}{line}</React.Fragment>)}
          </h1>

          {/* Rotating tagline */}
          <div className="wise-rise mt-2.5 h-7 flex items-center overflow-hidden" style={{ animationDelay: '560ms' }} aria-live="polite">
            <span key={`${lang}-${taglineIdx}`} className="ar-accent wise-tagline inline-flex items-center gap-2 text-[14px] sm:text-[16px] font-light text-[#7d6470]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37] shrink-0" />
              {taglines[taglineIdx % taglines.length]}
            </span>
          </div>

          {signedIn ? (
          <button
            onClick={onStudentLogin}
            className="wise-rise mt-6 h-[56px] w-full max-w-[460px] rounded-2xl bg-[#630330] text-white font-medium text-[17px] flex items-center justify-center gap-2 shadow-[0_16px_34px_-14px_rgba(99,3,48,0.6)] hover:bg-[#7a0b3d] active:scale-[0.99] transition"
            style={{ animationDelay: '640ms' }}
          >
            <UserCircle size={20} />{lang === Language.TH ? 'ไปที่หน้าของฉัน' : 'Go to my page'}<ChevronRight size={20} className={isRtl ? 'rotate-180' : ''} />
          </button>
          ) : (
          <div className="wise-rise mt-6 grid grid-cols-2 gap-2.5 sm:gap-3 w-full max-w-[460px]" style={{ animationDelay: '640ms' }}>
            <button
              onClick={onStudentRegister}
              className="group h-[56px] rounded-2xl bg-[#630330] text-white font-medium text-[16.5px] flex items-center justify-center gap-2 shadow-[0_16px_34px_-14px_rgba(99,3,48,0.6)] hover:bg-[#7a0b3d] hover:-translate-y-0.5 active:translate-y-0 transition"
            >
              {t3.register}
              <ChevronRight size={18} className={`transition-transform group-hover:translate-x-1 ${isRtl ? 'rotate-180 group-hover:-translate-x-1' : ''}`} />
            </button>
            <button
              onClick={onStudentLogin}
              className="wise-sheen group relative overflow-hidden h-[56px] rounded-2xl bg-gradient-to-b from-[#f0d78a] to-[#cfa73a] text-[#2A0114] font-medium text-[16.5px] flex items-center justify-center gap-2 shadow-[0_14px_34px_-12px_rgba(212,175,55,0.6)] hover:-translate-y-0.5 active:translate-y-0 transition"
            >
              <UserCircle size={17} className="group-hover:scale-110 transition-transform" />
              {t3.login}
            </button>
          </div>
          )}
          <button
            onClick={onEnterDashboard}
            className="wise-rise mt-2.5 w-full max-w-[460px] min-h-[52px] px-4 py-2 rounded-2xl border border-[#e0cfb4] bg-white/60 flex items-center justify-center text-center text-[14.5px] leading-snug [text-wrap:balance] text-[#630330] hover:bg-white transition"
            style={{ animationDelay: '720ms' }}
          >
            {t3.browse}
          </button>
          <div className="wise-rise mt-5" style={{ animationDelay: '800ms' }}>
            <LanguageSwitcher currentLang={lang} onLanguageChange={setLang} className="!bg-white !border-[#ecdfcc] shadow-[0_8px_20px_-10px_rgba(99,3,48,0.25)]" />
          </div>
        </div>

        {/* Double arch */}
        <div className="wise-rise min-w-0" style={{ animationDelay: '300ms' }} aria-hidden="true">
          <div ref={archRef} className="wl-arches transition-transform duration-700 ease-out will-change-transform" dir="ltr">
            <div className="wl-back" />
            <div className="wl-arch">
              <div className="wl-pattern" /><div className="in" /><div className="in2" />
              {archEmblem ? <div className="emb"><img src={archEmblem} alt="" /></div> : <div className="wm">WISE</div>}
            </div>
            <div className="wl-seal">
              <svg viewBox="0 0 120 120">
                <defs><path id="wl-circ" d="M60 60 m-48 0 a48 48 0 1 1 96 0 a48 48 0 1 1 -96 0" /></defs>
                <circle cx="60" cy="60" r="58" fill="#fff" stroke="#e8cf7a" />
                <text fontFamily="Plus Jakarta Sans" fontSize="10.5" fontWeight="700" letterSpacing="3.2" fill="#630330">
                  <textPath href="#wl-circ">{`WISE · FST · FATONI · ${new Date().getFullYear() + 543} · WISE · FST ·`}</textPath>
                </text>
              </svg>
              <i>W</i>
            </div>
            {nextEvent && nextEvent.date && (
              <div className="wl-float wl-float--a" dir={isRtl ? 'rtl' : 'ltr'}>
                <small className="ar-accent block text-[12px] text-[#8b7380]">{eventCountdown}</small>
                <div className="n my-2">{shortDate(nextEvent.date)}</div>
                <b className="block text-[14px] sm:text-[14.5px] font-medium leading-snug line-clamp-2">{nextEvent.label}</b>
              </div>
            )}
            {sitesCount > 0 && (
              <div className="wl-float wl-float--b" dir={isRtl ? 'rtl' : 'ltr'}>
                <div className="n">{sitesCount}</div>
                <b className="block mt-1 text-[14px] sm:text-[14.5px] font-medium">{t3.sites}</b>
                {studentsThisYear > 0 && <small className="ar-accent block text-[12px] text-[#8b7380] mt-0.5">{studentsThisYear} {t3.students}</small>}
                {/* this year's students by major */}
                {studentsThisYear > 0 && <div className="flex gap-[3px] mt-2.5 h-1.5 rounded-full overflow-hidden">
                  {majorShare.map(([color, n]) => (n > 0 ? <i key={color} className="block" style={{ flex: n, background: color }} /> : null))}
                </div>}
              </div>
            )}
          </div>
        </div>
      </main>

      {showAdminLogin && (
        <div
          className="fixed inset-0 z-[101] flex items-end sm:items-center justify-center sm:p-6 bg-[#12000a]/80 backdrop-blur-xl wise-fade-in touch-auto"
          onMouseDown={() => { if (!isVerifying && !loginSuccess) setShowAdminLogin(false); }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-login-title"
            onMouseDown={(e) => e.stopPropagation()}
            className={`wise-pop-in w-full sm:max-w-[420px] max-h-[92svh] overflow-y-auto custom-scrollbar rounded-t-[28px] sm:rounded-[28px] bg-[#2a0114]/95 border shadow-[0_40px_100px_-20px_rgba(0,0,0,0.8)] relative transition-colors ${loginSuccess ? 'border-emerald-400/40' : lockoutTimeLeft > 0 ? 'border-rose-400/30' : 'border-white/10'} ${shake ? 'animate-shake' : ''}`}
          >
            <div className="pointer-events-none absolute inset-0 rounded-[inherit] overflow-hidden">
              <div className="absolute -top-24 -right-16 w-72 h-72 rounded-full bg-[#D4AF37]/15 blur-3xl" />
              <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-[#7A0B3D]/60 blur-3xl" />
            </div>

            <div className="relative p-6 sm:p-8">
              <div className="flex items-start gap-3 sm:gap-4">
                <div className={`w-12 h-12 shrink-0 rounded-2xl border flex items-center justify-center transition-colors ${loginSuccess ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300' : lockoutTimeLeft > 0 ? 'bg-rose-500/15 border-rose-400/30 text-rose-300' : 'bg-[#D4AF37]/15 border-[#D4AF37]/30 text-[#E8CF7A]'}`}>
                  {loginSuccess ? <ShieldCheck size={22} /> : lockoutTimeLeft > 0 ? <Lock size={22} /> : <LockKeyhole size={22} />}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 id="admin-login-title" className="text-lg sm:text-xl font-bold text-white leading-tight">
                    {loginSuccess ? AL.success : lockoutTimeLeft > 0 ? AL.lockedTitle : AL.title}
                  </h3>
                  <p className="text-[13px] text-white/55 mt-0.5">
                    {loginSuccess ? AL.successSub : lockoutTimeLeft > 0 ? AL.lockedSub : AL.sub}
                  </p>
                </div>
                <button onClick={() => setShowAdminLogin(false)} disabled={isVerifying || loginSuccess} className="w-11 h-11 -me-1.5 -mt-1 shrink-0 rounded-full flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 transition disabled:opacity-30" aria-label="close">
                  <X size={18} />
                </button>
              </div>

              {lockoutTimeLeft > 0 ? (
                <div className="mt-6 rounded-2xl bg-rose-500/10 border border-rose-400/25 p-5 text-center">
                  <p className="text-[12px] text-rose-200/80">{AL.tryAgainIn}</p>
                  <p className="mt-1 text-4xl font-bold tabular-nums text-white">
                    {Math.floor(lockoutTimeLeft / 60)}:{String(lockoutTimeLeft % 60).padStart(2, '0')}
                  </p>
                  <div className="mt-4 h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div className="h-full bg-rose-400 transition-[width] duration-1000 ease-linear" style={{ width: `${(lockoutTimeLeft / lockoutDuration) * 100}%` }} />
                  </div>
                </div>
              ) : (
                <form onSubmit={handleAdminSubmit} className="mt-6 space-y-4">
                  <div>
                    <label htmlFor="admin-pass" className="block text-[12px] font-medium text-white/70 mb-1.5">{AL.label}</label>
                    <div className={`flex items-center gap-1 p-1.5 rounded-2xl bg-white shadow-[0_20px_50px_-15px_rgba(0,0,0,0.6)] ring-2 transition ${loginSuccess ? 'ring-emerald-400' : loginError ? 'ring-rose-400' : 'ring-transparent focus-within:ring-[#D4AF37]'}`}>
                      <KeyRound size={18} className="ml-2.5 text-slate-300 shrink-0" />
                      <input
                        id="admin-pass"
                        type={showPass ? 'text' : 'password'}
                        autoFocus={!isMobile}
                        autoComplete="current-password"
                        disabled={isVerifying || loginSuccess}
                        placeholder={AL.placeholder}
                        value={adminPassInput}
                        onChange={e => { setAdminPassInput(e.target.value); if (loginError) setLoginError(false); }}
                        onKeyUp={e => setCapsOn(e.getModifierState && e.getModifierState('CapsLock'))}
                        onKeyDown={e => setCapsOn(e.getModifierState && e.getModifierState('CapsLock'))}
                        className="flex-1 min-w-0 h-11 sm:h-12 px-1 bg-transparent outline-none text-base font-semibold text-[#2a0114] placeholder:text-slate-400 placeholder:font-normal disabled:opacity-60"
                      />
                      <button type="button" onClick={() => setShowPass(v => !v)} className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition" aria-label={showPass ? AL.hide : AL.show} title={showPass ? AL.hide : AL.show}>
                        {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>

                    <div className="min-h-[20px] mt-2 text-[12px]">
                      {loginError ? (
                        <p className="flex items-center gap-1.5 text-rose-300"><ShieldAlert size={14} /> {loginNote || `${AL.wrong} ${AL.left(maxAttempts - failedAttempts)}`}</p>
                      ) : capsOn ? (
                        <p className="flex items-center gap-1.5 text-amber-300"><AlertTriangle size={14} /> {AL.caps}</p>
                      ) : failedAttempts > 0 ? (
                        <p className="text-white/45">{AL.left(maxAttempts - failedAttempts)}</p>
                      ) : null}
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={!adminPassInput || isVerifying || loginSuccess}
                    className={`w-full h-12 rounded-2xl text-[15px] font-semibold flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:cursor-not-allowed ${loginSuccess ? 'bg-emerald-500 text-white' : 'bg-[#630330] hover:bg-[#7a0b3d] text-white disabled:bg-white/10 disabled:text-white/40'}`}
                  >
                    {loginSuccess ? <><Check size={18} /> {AL.entering}</> : isVerifying ? <><RefreshCw size={17} className="animate-spin" /> {AL.checking}</> : <><ChevronRight size={18} /> {AL.submit}</>}
                  </button>

                  {failedAttempts > 0 && !loginSuccess && (
                    <div className="flex items-center justify-center gap-1.5" aria-hidden="true">
                      {Array.from({ length: maxAttempts }).map((_, i) => (
                        <span key={i} className={`w-1.5 h-1.5 rounded-full ${i < failedAttempts ? 'bg-rose-400' : 'bg-white/20'}`} />
                      ))}
                    </div>
                  )}
                </form>
              )}

              <p className="mt-6 pt-4 border-t border-white/10 text-[11px] text-white/40 flex items-center gap-1.5">
                <ShieldCheck size={13} className="shrink-0" /> {AL.foot}
              </p>
            </div>
          </div>
        </div>
      )}

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-10px); }
          75% { transform: translateX(10px); }
        }
        .animate-shake {
          animation: shake 0.2s ease-in-out 0s 2;
        }
        @keyframes loading-line-dynamic {
          0% { stroke-dashoffset: 280; transform: rotate(0deg); }
          50% { stroke-dashoffset: 75; transform: rotate(180deg); }
          100% { stroke-dashoffset: 280; transform: rotate(720deg); }
        }
        .animate-loading-line-dynamic {
          animation: loading-line-dynamic 2.5s cubic-bezier(0.4, 0, 0.2, 1) infinite;
          transform-origin: center;
        }
        @keyframes spin-slow {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .animate-spin-slow {
          animation: spin-slow 8s linear infinite;
        }
        @keyframes scan-beam-slow {
          0% { transform: translateX(-100%); opacity: 0; }
          50% { opacity: 1; }
          100% { transform: translateX(100%); opacity: 0; }
        }
        .animate-scan-beam-slow {
          animation: scan-beam-slow 2s ease-in-out infinite;
        }
        @keyframes pulse-soft {
          0%, 100% { opacity: 0.1; transform: scale(1); }
          50% { opacity: 0.3; transform: scale(1.05); }
        }
        .animate-pulse-soft {
          animation: pulse-soft 3s ease-in-out infinite;
        }
        .shadow-mangosteen {
          box-shadow: 0 10px 30px -5px rgba(99, 3, 48, 0.4);
        }
      `}</style>
    </div>
  );
};

export default LandingPage;
