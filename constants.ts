import { Language, Translation } from './types';

export const TRANSLATIONS: Record<Language, Translation> = {
  [Language.TH]: {
    title: "หน่วยจัดการศึกษาวิทยาศาสตร์บูรณาการกับการทำงาน (วบง.)",
    landingHeading: "การฝึกประสบการณ์และสหกิจศึกษา",
    logout: "ออกจากระบบ",
    internshipSites: "สถานประกอบการ",
    halalMajor: "วิจัยและพัฒนาผลิตภัณฑ์อาหารฮาลาล",
    digitalMajor: "เทคโนโลยีและวิทยาการดิจิทัล",
    infoTechMajor: "เทคโนโลยีสารสนเทศ",
    dataScienceMajor: "วิทยาการข้อมูลและการวิเคราะห์",
    allMajors: "ทุกสาขาวิชา",
    activeSites: "เปิดรับสมัคร",
    pastSites: "ประวัติการฝึก",
    seniorVisitedSites: "รุ่นพี่เคยไป",
    appForms: "เอกสารก่อนออกฝึก",
    monitoringForms: "เอกสารระหว่างฝึก",
    visitWebsite: "ไปที่เว็บไซต์",
    searchPlaceholder: "ค้นหาชื่อ ตำแหน่ง หรือจังหวัด",
    docHubTitle: "แบบฟอร์มและเอกสาร"
  },
  [Language.EN]: {
    title: "Work-Integrated Science Education Unit (WISE)",
    landingHeading: "Internship & Co-operative Education",
    logout: "Logout",
    internshipSites: "Placement sites",
    halalMajor: "Research and Development of Halal Food Product",
    digitalMajor: "Technology and Digital Science",
    infoTechMajor: "Information Technology",
    dataScienceMajor: "Data Science and Analytics",
    allMajors: "All majors",
    activeSites: "Open now",
    pastSites: "Past sites",
    seniorVisitedSites: "Seniors went",
    appForms: "Before the placement",
    monitoringForms: "During the placement",
    visitWebsite: "Visit website",
    searchPlaceholder: "Search name, position or province",
    docHubTitle: "Forms and documents"
  },
  [Language.AR]: {
    title: "وحدة تعليم العلوم المتكاملة مع العمل (WISE)",
    landingHeading: "التدريب الميداني والتعليم التعاوني",
    logout: "تسجيل الخروج",
    internshipSites: "قاعدة بيانات التدريب",
    halalMajor: "بحوث وتطوير المنتجات الحلال",
    digitalMajor: "التكنولوجيا والعلوم الرقمية",
    infoTechMajor: "تكنولوجيا المعلومات",
    dataScienceMajor: "علم البيانات والتحليلات",
    allMajors: "جميع التخصصات",
    activeSites: "متاح الآن",
    pastSites: "السجل السابق",
    seniorVisitedSites: "ذهب إليها السابقون",
    appForms: "نماذج التقديم",
    monitoringForms: "نماذج المتابعة",
    visitWebsite: "زيارة الموقع",
    searchPlaceholder: "البحث عن اسم أو مكان...",
    docHubTitle: "تحميل النماذج والوثائق الهامة"
  },
  [Language.MS]: {
    title: "Unit Pendidikan Sains Bersepadu Kerja (WISE)",
    landingHeading: "Latihan Industri & Pendidikan Ko-operatif",
    logout: "Log Keluar",
    internshipSites: "Pangkalan Data Latihan",
    halalMajor: "Penyelidikan dan Pembangunan Produk Halal",
    digitalMajor: "Teknologi dan Sains Digital",
    infoTechMajor: "Teknologi Maklumat",
    dataScienceMajor: "Sains Data dan Analitis",
    allMajors: "Semua Bidang",
    activeSites: "Sedang Dibuka",
    pastSites: "Rekod Lepas",
    seniorVisitedSites: "Senior pernah pergi",
    appForms: "Borang Permohonan",
    monitoringForms: "Borang Pemantauan",
    visitWebsite: "Layari Laman Web",
    searchPlaceholder: "Cari nama, jawatan, atau tempat...",
    docHubTitle: "Muat Turun Borang & Dokumen Penting"
  }
};

// ภาคเรียนที่ใช้ทั้งเว็บ ถ้าวันหนึ่งมีภาคฤดูร้อน ให้เพิ่มที่นี่ ที่ cleanRequest ใน code.gs และที่ TERM_CHOICES ใน report.gs
export const TERMS = ['1', '2'];
