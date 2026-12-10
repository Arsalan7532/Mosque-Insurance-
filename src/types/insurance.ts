export interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  phone: string;
  email: string;
  role: 'user' | 'auditor' | 'limited_admin';
  is_staff?: boolean;
}

export interface MosqueRegistration {
  id: string;
  mosque_name: string;
  mosque_id: string; // کد شناسایی مسجد
  mosque_Capacity: number; // ظرفیت نمازگزار
  mosque_postalcode: string; // کدپستی
  mosque_address: string; // آدرس
  mosque_phone: string; // تلفن ثابت
  created_phone: string; // موبایل نماینده
  province: string;
  city: string;
  create_date: string;
}

export interface PersonInfo {
  id: string;
  servan_number: number;
  fullname_servan: string;
  person_role: string;
  phone?: string;
  national_id?: string;
}

export interface BuildingInformation {
  total_land_area: number; // متراژ کل زمین
  total_bulding_area: number; // متراژ کل زیربنا
  user_type: string; // نوع کاربری
  structure_type: string; // نوع سازه (بتنی، اسکلت فلزی، سنتی، بنایی)
  structure_age: number; // قدمت سازه (سال)
  structure_meterage: number; // متراژ تحت پوشش
}

export interface TrusteesBoard {
  number_TrusteesBoard: number;
  boss_fullname: string;
  boss_nationalcode: string;
  boss_phone: string;
  boss_birthday: string;
  secretary_fullname: string;
  secretary_nationalcode: string;
  secretary_phone: string;
  secretary_birthday: string;
}

export interface MosqueQuestionnaire {
  bimeHavades: boolean; // بیمه حوادث قبلی؟
  dakhelRahn: boolean; // بنا در رهن؟
  dakhelVagozar: boolean; // بنا در واگذاری؟
  kharejMalek: boolean; // مالک فضای خارجی؟
  fireExtinguishers: boolean; // کپسول و تجهیزات اطفاء حریق
  emergencyExit: boolean; // درب خروج اضطراری استاندارد
}

export interface InsuranceCoverage {
  vahanele_motori: boolean; // وسایل نقلیه موتوری در محوطه (5%)
  hazine_pezezhki: boolean; // جبران هزینه‌های پزشکی (7%)
  jange_az_sanavi: boolean; // خسارت ناشی از جنگ و آشوب (3%)
  masouliat_ashkhas_sevom: boolean; // مسئولیت در قبال اشخاص ثالث و نمازگزاران (6%)
  tedad_diyat: boolean; // تعدد دیات و دیات غیرمسری (4%)
  masouliat_mojri: boolean; // مسئولیت مجری ذیصلاح ساختمانی (2%)
  tabareh_66: boolean; // تبصره 1 ماده 66 تامین اجتماعی
  tabareh_66_person: number;
  tabareh_66_total: number;
  mamooriat_kharej: boolean; // ماموریت خارج و اردوها
  mamooriat_kharej_person: number;
  mamooriat_kharej_total: number;
  gharamat_roozane: boolean; // غرامت دستمزد روزانه خادم
  gharamat_roozane_person: number;
  gharamat_roozane_total: number;
  hazine_kargoshay: boolean; // هزینه کارشناسی و دادرسی
  hazine_kargoshay_person: number;
  hazine_kargoshay_total: number;
  die_increase: boolean; // افزایش ریالی دیه سال‌های آتی
  die_increase_option: '1' | '2' | '3'; // 1=3%, 2=5%, 3=8%
}

export type DocumentType =
  | 'mosque_deed' // سند مالکیت / وقف‌نامه
  | 'national_card_boss' // کارت ملی رئیس هیات امنا
  | 'national_card_secretary' // کارت ملی دبیر هیات امنا
  | 'endorsment_letter' // معرفی‌نامه ستاد مساجد یا اوقاف
  | 'building_photos' // تصاویر نمای ساختمان و فضاهای ایمنی
  | 'servant_decree'; // احکام خادمین و بیمه تامین اجتماعی

export interface InsuranceDocument {
  id: string;
  requestId: string;
  name: string;
  type: DocumentType;
  fileSize: string;
  fileUrl?: string;
  dataUrl?: string; // base64 preview
  uploadedAt: string;
  status: 'pending' | 'verified' | 'rejected';
  rejectionReason?: string;
}

export type RequestStatus =
  | 'pending_review' // در انتظار بررسی کارشناس
  | 'action_required' // نیاز به اصلاح اطلاعات
  | 'approved' // تأیید شده (آماده پرداخت)
  | 'paid' // پرداخت شده (پرونده در جریان)
  | 'issuing' // در حال صدور توسط کارشناس
  | 'issued' // بیمه‌نامه رسمی فعال و صادر شده
  | 'payment_completed' // پرداخت شد (در صف صدور)
  | 'rejected'; // رد شده

export interface StatusHistoryStep {
  status: RequestStatus;
  title: string;
  timestamp: string;
  comment?: string;
  author: string;
}

export interface PaymentRecord {
  amount: number;
  authority: string;
  refId: string;
  paidAt: string;
  cardMask: string;
  bankName: string;
  trackingNumber: string;
}

export interface InsuranceRequest {
  id: string;
  trackingCode: string; // کد رهگیری عددی یکتا (۷ رقمی)
  userId: string;
  mosqueId: string;
  status: RequestStatus;
  statusHistory: StatusHistoryStep[];
  
  // Mosque Snapshot
  mosque: MosqueRegistration;
  persons: PersonInfo[];
  building: BuildingInformation;
  trustees: TrusteesBoard;
  questionnaire: MosqueQuestionnaire;
  coverage: InsuranceCoverage;
  
  // Financial
  basePrice: number;
  coverageDetails: Record<string, number>;
  coverageTotal: number;
  finalTotal: number;
  
  // Documents
  documents: InsuranceDocument[];
  
  // Dates & Policy
  createdAt: string;
  updatedAt: string;
  payment?: PaymentRecord;
  policyIssueDate?: string; // تاریخ تأیید و صدور (فقط روز، ماه و سال شمسی)
  policyStartDate?: string; // تاریخ شروع اعتبار (۱ روز پس از تأییدیه ادمین)
  policyExpiryDate?: string; // تاریخ انقضای اعتبار (۳۶۵ روز پس از روز تأیید)
  
  // Official Policy File uploaded by Admin/Auditor
  policyFileUrl?: string; // base64 or file URL
  policyFileName?: string; // e.g. "بیمه‌نامه-رسمی.pdf"
  
  // Endorsement
  endorsementRequested?: boolean;
  endorsementNotes?: string;
  endorsements?: EndorsementRecord[];
}

export type EndorsementType =
  | 'area_increase'
  | 'servants_update'
  | 'coverage_increase'
  | 'trustees_change'
  | 'other';

export type EndorsementStatus =
  | 'pending'
  | 'approved_waiting_payment'
  | 'payment_completed_pending_registration'
  | 'approved'
  | 'rejected';

export interface EndorsementRecord {
  id: string;
  insuranceId: string;
  endorsementNumber?: string;
  requestType: EndorsementType;
  details: string;
  attachedDocName?: string;
  status: EndorsementStatus;
  adminNotes?: string;
  premiumDifference: number;
  createdAt: string;
  reviewedAt?: string;
}

export type NotificationType =
  | 'status_change'
  | 'expiry_reminder'
  | 'special_offer'
  | 'payment'
  | 'system';

export type NotificationChannel = 'sms' | 'email' | 'in_app' | 'all';

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: NotificationType;
  channel: NotificationChannel;
  createdAt: string;
  isRead: boolean;
  actionUrl?: string;
  metadata?: {
    requestId?: string;
    trackingCode?: string;
    smsNumber?: string;
    emailAddress?: string;
    sender?: string;
  };
}
