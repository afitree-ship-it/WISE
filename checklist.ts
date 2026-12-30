import { LocalizedString } from './types';

/** What a checklist step's shortcut button points at in the student portal. */
export type StepLink = '' | 'sites' | 'app' | 'monitor' | 'deadline';

/** One step of the student checklist; editable by admins, stored in the Settings sheet as JSON. */
export interface ChecklistStep {
  id: string;
  group: 0 | 1 | 2; // 0 = before, 1 = during, 2 = after the placement
  title: Partial<LocalizedString>;
  hint: Partial<LocalizedString>;
  link: StepLink;
}

export const CHECKLIST_GROUPS_TH = ['ก่อนออกฝึก', 'ระหว่างฝึก', 'หลังฝึก'];

export const STEP_LINK_LABELS: Record<StepLink, string> = {
  '': 'ไม่มีปุ่มลัด',
  sites: 'ปุ่ม "ดูที่ฝึก"',
  app: 'ปุ่มเอกสารก่อนออกฝึก',
  monitor: 'ปุ่มเอกสารระหว่างฝึก',
  deadline: 'แสดงวันกำหนดการถัดไป',
};

export const DEFAULT_CHECKLIST: ChecklistStep[] = [
  { id: 'pick', group: 0, link: 'sites',
    title: { th: 'เลือกสถานประกอบการ', en: 'Choose a placement', ar: 'اختر جهة التدريب', ms: 'Pilih tempat latihan' },
    hint: { th: 'ดูที่เปิดรับ หรือที่รุ่นพี่เคยไป', en: 'Browse open sites or where seniors went', ar: 'المتاحة أو التي ذهب إليها السابقون', ms: 'Lihat yang dibuka atau tempat senior pernah pergi' } },
  { id: 'advisor', group: 0, link: '',
    title: { th: 'ปรึกษาอาจารย์ที่ปรึกษา', en: 'Meet your advisor', ar: 'استشر المرشد الأكاديمي', ms: 'Jumpa penasihat' },
    hint: { th: 'ยืนยันสถานที่และช่วงเวลาฝึก', en: 'Confirm the site and dates', ar: 'تأكيد الجهة والمدة', ms: 'Sahkan tempat dan tarikh' } },
  { id: 'form', group: 0, link: 'deadline',
    title: { th: 'ส่งคำร้องขอฝึกงานหรือสหกิจศึกษา', en: 'Send your placement request', ar: 'أرسل طلب التدريب', ms: 'Hantar permohonan latihan' },
    hint: { th: 'เข้าสู่ระบบ แล้วเปิดเมนูคำร้อง แนบไฟล์ได้', en: 'Sign in and open Requests. You can attach files.', ar: 'سجّل الدخول ثم افتح قسم Requests، ويمكنك إرفاق الملفات', ms: 'Log masuk dan buka Requests. Fail boleh dilampirkan.' } },
  { id: 'submit', group: 0, link: 'app',
    title: { th: 'ส่งเอกสารให้เจ้าหน้าที่ WISE', en: 'Give WISE staff your documents', ar: 'سلّم الوثائق لوحدة WISE', ms: 'Hantar dokumen kepada WISE' },
    hint: { th: 'เฉพาะเอกสารที่เจ้าหน้าที่แจ้งให้ส่งเพิ่ม', en: 'Only the documents staff ask you for', ar: 'الوثائق التي يطلبها الموظفون فقط', ms: 'Hanya dokumen yang diminta oleh kakitangan' } },
  { id: 'reply', group: 0, link: '',
    title: { th: 'รอผลการตอบรับ', en: 'Wait for the reply', ar: 'انتظر الرد', ms: 'Tunggu jawapan' },
    hint: { th: 'ติดตามได้ที่เมนูคำร้อง หลังเข้าสู่ระบบ', en: 'Follow it under Requests after signing in', ar: 'تابعه في قسم Requests بعد تسجيل الدخول', ms: 'Semak di Requests selepas log masuk' } },
  { id: 'orient', group: 0, link: '',
    title: { th: 'เข้าร่วมปฐมนิเทศ', en: 'Attend orientation', ar: 'احضر اللقاء التعريفي', ms: 'Hadiri orientasi' },
    hint: { th: 'ก่อนออกฝึก', en: 'Before you start', ar: 'قبل بدء التدريب', ms: 'Sebelum bermula' } },
  { id: 'weekly', group: 1, link: 'monitor',
    title: { th: 'ลงเวลาและเขียนบันทึกการฝึก', en: 'Clock in and write your log', ar: 'سجّل الحضور واكتب سجل التدريب', ms: 'Rekod kehadiran dan tulis log latihan' },
    hint: { th: 'ทำในเว็บได้ทุกวัน หลังเข้าสู่ระบบ', en: 'On this site every day, after signing in', ar: 'يوميًا على هذا الموقع بعد تسجيل الدخول', ms: 'Setiap hari di laman ini selepas log masuk' } },
  { id: 'visit', group: 1, link: '',
    title: { th: 'รับการนิเทศจากอาจารย์', en: 'Supervisor visit', ar: 'زيارة المشرف', ms: 'Lawatan penyelia' },
    hint: { th: 'อาจารย์นิเทศจะนัดหมายล่วงหน้า', en: 'Your supervisor will schedule it', ar: 'سيحدد المشرف الموعد', ms: 'Penyelia akan menetapkan tarikh' } },
  { id: 'report', group: 2, link: '',
    title: { th: 'ส่งรายงานและแบบประเมิน', en: 'Submit report and evaluation', ar: 'سلّم التقرير والتقييم', ms: 'Hantar laporan dan penilaian' },
    hint: { th: 'ส่งลิงก์ประเมินให้พี่เลี้ยงได้ที่เมนูประเมิน', en: 'Send the evaluation link to your mentor from Evaluation', ar: 'أرسل رابط التقييم إلى مشرف الجهة من قسم Evaluation', ms: 'Hantar pautan penilaian kepada mentor dari Evaluation' } },
];

/** Reads the checklist stored in the Settings sheet; returns undefined when unset or invalid. */
export const parseChecklist = (raw: unknown): ChecklistStep[] | undefined => {
  try {
    const arr = typeof raw === 'string' ? (raw.trim() ? JSON.parse(raw) : null) : raw;
    if (!Array.isArray(arr)) return undefined;
    const steps = arr
      .filter(s => s && typeof s.id === 'string' && s.title)
      .map(s => ({
        id: String(s.id),
        group: ([0, 1, 2].includes(Number(s.group)) ? Number(s.group) : 0) as 0 | 1 | 2,
        title: typeof s.title === 'string' ? { th: s.title } : s.title,
        hint: typeof s.hint === 'string' ? { th: s.hint } : (s.hint || {}),
        link: (['', 'sites', 'app', 'monitor', 'deadline'].includes(s.link) ? s.link : '') as StepLink,
      }));
    return steps.length ? steps : undefined;
  } catch {
    return undefined;
  }
};
