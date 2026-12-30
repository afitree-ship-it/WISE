import { RequestStatus, RequestType } from '../../studentApi';
import { TERMS } from '../../constants';

/** Questions on the placement request. The keys match REQUEST_FIELDS in code.gs, which checks them again. */
export interface RequestField {
  key: string; th: string; en: string; required?: boolean; coopOnly?: boolean; wide?: boolean;
  kind?: 'text' | 'tel' | 'email' | 'date' | 'area' | 'select' | 'number'; options?: string[]; max?: number; min?: number; step?: string; limit?: number;
}

export const REQUEST_SECTIONS: { th: string; en: string; fields: RequestField[] }[] = [
  { th: 'การศึกษา', en: 'Studies', fields: [
    { key: 'term', th: 'ภาคเรียนที่ขอออกฝึก', en: 'Term', required: true, kind: 'select', options: TERMS },
    { key: 'academicYear', th: 'ปีการศึกษา (พ.ศ.)', en: 'Academic year (B.E.)', required: true, kind: 'number', min: 2500, max: 2599 },
    { key: 'studyYear', th: 'ชั้นปี', en: 'Year of study', required: true, kind: 'number', min: 1, max: 8 },
    { key: 'gpa', th: 'เกรดเฉลี่ยสะสม', en: 'GPA', required: true, kind: 'number', min: 0, max: 4, step: '0.01' },
    { key: 'credits', th: 'หน่วยกิตสะสม', en: 'Credits earned', required: true, coopOnly: true, kind: 'number', min: 0, max: 300 },
    { key: 'prepHours', th: 'ชั่วโมงอบรมเตรียมสหกิจศึกษา', en: 'Co-op preparation hours', required: true, coopOnly: true, kind: 'number', min: 0, max: 999 },
  ] },
  { th: 'ข้อมูลติดต่อ', en: 'Contact', fields: [
    { key: 'phone', th: 'เบอร์โทรศัพท์', en: 'Phone', required: true, kind: 'tel', limit: 30 },
    { key: 'email', th: 'อีเมล', en: 'Email', kind: 'email', limit: 120 },
    { key: 'address', th: 'ที่อยู่ปัจจุบัน', en: 'Current address', kind: 'area', wide: true, limit: 400 },
    { key: 'emergencyName', th: 'ผู้ติดต่อกรณีฉุกเฉิน', en: 'Emergency contact', limit: 150 },
    { key: 'emergencyPhone', th: 'เบอร์ผู้ติดต่อฉุกเฉิน', en: 'Emergency phone', kind: 'tel', limit: 30 },
  ] },
  { th: 'สถานประกอบการ', en: 'Workplace', fields: [
    { key: 'orgName', th: 'ชื่อสถานประกอบการ', en: 'Organisation', required: true, wide: true, limit: 200 },
    { key: 'orgAddress', th: 'ที่อยู่สถานประกอบการ', en: 'Address', required: true, kind: 'area', wide: true, limit: 400 },
    { key: 'orgContact', th: 'เรียนถึง (ชื่อผู้รับหนังสือ)', en: 'Letter addressed to', limit: 150 },
    { key: 'orgContactPosition', th: 'ตำแหน่งของผู้รับหนังสือ', en: 'Their position', limit: 150 },
    { key: 'orgPhone', th: 'เบอร์สถานประกอบการ', en: 'Workplace phone', kind: 'tel', limit: 30 },
    { key: 'orgEmail', th: 'อีเมลสถานประกอบการ', en: 'Workplace email', kind: 'email', limit: 120 },
  ] },
  { th: 'งานและช่วงเวลา', en: 'Work and dates', fields: [
    { key: 'position', th: 'ตำแหน่งหรือลักษณะงาน', en: 'Position', required: true, wide: true, limit: 150 },
    { key: 'startDate', th: 'วันเริ่ม', en: 'Start date', required: true, kind: 'date' },
    { key: 'endDate', th: 'วันสิ้นสุด', en: 'End date', required: true, kind: 'date' },
    { key: 'jobDetail', th: 'รายละเอียดงาน', en: 'Job details', kind: 'area', wide: true, limit: 2000 },
    { key: 'projectTopic', th: 'หัวข้อโครงงานที่สนใจ', en: 'Project topic', coopOnly: true, wide: true, limit: 500 },
    { key: 'note', th: 'หมายเหตุถึงเจ้าหน้าที่', en: 'Note to staff', kind: 'area', wide: true, limit: 1000 },
  ] },
];

export const fieldsFor = (type: RequestType) =>
  REQUEST_SECTIONS.map(s => ({ ...s, fields: s.fields.filter(f => type === 'coop' || !f.coopOnly) }));

export const REQUEST_STATUS: Record<RequestStatus, { th: string; en: string; cls: string }> = {
  submitted: { th: 'รอเจ้าหน้าที่พิจารณา', en: 'Waiting for staff', cls: 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300' },
  returned: { th: 'ส่งกลับให้แก้ไข', en: 'Changes needed', cls: 'bg-sky-50 text-sky-800 dark:bg-sky-500/10 dark:text-sky-300' },
  approved: { th: 'อนุมัติแล้ว', en: 'Approved', cls: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300' },
  rejected: { th: 'ไม่อนุมัติ', en: 'Not approved', cls: 'bg-rose-50 text-rose-800 dark:bg-rose-500/10 dark:text-rose-300' },
  cancelled: { th: 'ยกเลิกแล้ว', en: 'Cancelled', cls: 'bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300' },
};
