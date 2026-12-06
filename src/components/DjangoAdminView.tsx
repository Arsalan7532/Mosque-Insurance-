import React, { useState, useEffect } from 'react';
import { usePortal } from '../context/PortalContext';
import { DJANGO_PATHS } from '../utils/router';
import {
  ShieldAlert,
  CheckCircle,
  XCircle,
  Save,
  Search,
  ExternalLink,
  Lock,
  ArrowRight,
  RefreshCw,
  Plus,
  Trash2,
  FileCheck,
  CreditCard,
  Building,
  User,
  Users,
  AlertTriangle,
  FolderTree,
  ChevronLeft,
  ChevronRight,
  Home,
  ShieldCheck,
  FileText,
  Clock,
  SlidersHorizontal,
  FileUp,
  Download,
  KeyRound,
} from 'lucide-react';
import { toPersianDigits, formatToman } from '../utils/calculator';

interface ModelDef {
  app: 'FORMS' | 'INSURANCE' | 'PAYMENT';
  modelKey: string;
  tableName: string;
  verboseName: string;
  verboseNamePlural: string;
  idField: string;
}

const MODELS: ModelDef[] = [
  // FORMS
  { app: 'FORMS', modelKey: 'signup', tableName: 'forms_signup', verboseName: 'کاربر', verboseNamePlural: 'کاربران (Signups)', idField: 'id' },
  { app: 'FORMS', modelKey: 'mainregistration', tableName: 'forms_mainregistration', verboseName: 'مسجد', verboseNamePlural: 'لیست مساجد (Main Registration)', idField: 'id' },
  { app: 'FORMS', modelKey: 'personinfo', tableName: 'forms_personinfo', verboseName: 'خادم', verboseNamePlural: 'خادمین مسجد (Person Info)', idField: 'id' },
  { app: 'FORMS', modelKey: 'buildinginformation', tableName: 'forms_buildinginformation', verboseName: 'ساختمان', verboseNamePlural: 'مشخصات ساختمان (Building Information)', idField: 'id' },
  { app: 'FORMS', modelKey: 'trusteesboard', tableName: 'forms_trusteesboard', verboseName: 'عضو هیأت امنا', verboseNamePlural: 'اعضای هیأت امنا (Trustees Board)', idField: 'id' },
  { app: 'FORMS', modelKey: 'question', tableName: 'forms_question', verboseName: 'سوال پرسشنامه', verboseNamePlural: 'پرسشنامه‌ها و سوالات (Questions)', idField: 'id' },
  // INSURANCE
  { app: 'INSURANCE', modelKey: 'insurance', tableName: 'Insurance_insurance', verboseName: 'بیمه‌نامه', verboseNamePlural: 'بیمه‌نامه‌های مساجد (Insurances)', idField: 'id' },
  { app: 'INSURANCE', modelKey: 'coverage', tableName: 'Insurance_coverage', verboseName: 'پوشش', verboseNamePlural: 'پوشش‌ها و سقف تعهدات (Coverages)', idField: 'id' },
  { app: 'INSURANCE', modelKey: 'endorsementrequest', tableName: 'Insurance_endorsementrequest', verboseName: 'درخواست الحاقیه', verboseNamePlural: 'درخواست‌های الحاقیه (Endorsements)', idField: 'id' },
  { app: 'INSURANCE', modelKey: 'document', tableName: 'Insurance_document', verboseName: 'سند ضمیمه', verboseNamePlural: 'مدارک و اسناد (Documents)', idField: 'id' },
  { app: 'INSURANCE', modelKey: 'notification', tableName: 'Insurance_notification', verboseName: 'اعلان', verboseNamePlural: 'صندوق اعلان‌ها و پیامک‌ها (Notifications)', idField: 'id' },
  // PAYMENT
  { app: 'PAYMENT', modelKey: 'payment', tableName: 'payment_payment', verboseName: 'رسید پرداخت', verboseNamePlural: 'پرداخت‌ها و تراکنش‌ها (Payments)', idField: 'id' },
];

export const DjangoAdminView: React.FC = () => {
  const { currentUser, navigate, setCurrentUser } = usePortal();

  // Admin login credentials state
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isStaffAuthenticated, setIsStaffAuthenticated] = useState<boolean>(false);

  // Data state
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dbData, setDbData] = useState<Record<string, any[]>>({});
  const [selectedModel, setSelectedModel] = useState<ModelDef | null>(null);
  const [editingRecord, setEditingRecord] = useState<any | null>(null);
  const [filterQuery, setFilterQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Relational Inspector State (اگر مسجدی را انتخاب میکند یا بالعکس)
  const [inspectedMosqueId, setInspectedMosqueId] = useState<number | null>(null);
  const [inspectedUserId, setInspectedUserId] = useState<number | null>(null);
  const [activeMosqueTab, setActiveMosqueTab] = useState<'building' | 'persons' | 'trustees' | 'questions' | 'coverages' | 'insurances' | 'endorsements'>('building');

  // Role Management Modal State
  const [userRoleModal, setUserRoleModal] = useState<{ id: number; username: string; is_staff: boolean; role: string } | null>(null);

  // Reject Modal State
  const [rejectingItem, setRejectingItem] = useState<{ id: number; trackingCode?: string } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('عدم احراز شرایط فنی یا عدم تطابق مستندات سازه');

  // Endorsement Quote Modal State
  const [quotingEndorsement, setQuotingEndorsement] = useState<any | null>(null);
  const [quoteAmount, setQuoteAmount] = useState<number>(450000);
  const [quoteNotes, setQuoteNotes] = useState('الحاقیه تأیید شد. لطفاً مبلغ مابه‌التفاوت را پرداخت فرمایید.');

  // Endorsement Finalize Modal State
  const [finalizingEndorsement, setFinalizingEndorsement] = useState<any | null>(null);
  const [finalizeNotes, setFinalizeNotes] = useState('اطلاعات الحاقیه در سامانه ثبت و شماره الحاقیه رسمی صادر گردید.');
  const [finalizeArea, setFinalizeArea] = useState<string>('');

  // Policy File Upload Modal State
  const [uploadingPolicyItem, setUploadingPolicyItem] = useState<{ id: number; tracking_code?: string; status?: string; mosque_name?: string } | null>(null);
  const [policyFileBase64, setPolicyFileBase64] = useState<string>('');
  const [policyFileName, setPolicyFileName] = useState<string>('');
  const [newPolicyStatus, setNewPolicyStatus] = useState<string>('issued');
  const [isUploadingFile, setIsUploadingFile] = useState<boolean>(false);

  const [recentActions, setRecentActions] = useState<Array<{ text: string; time: string; type: 'reject' | 'approve' | 'edit' | 'staff' }>>([
    { text: 'ارتباط زنده با پایگاه‌داده جنگو (backend/db.sqlite3) برقرار است', time: 'هم‌اکنون', type: 'approve' },
  ]);

  // Check initial staff permission
  useEffect(() => {
    const isLocalAdmin = localStorage.getItem('mosque_admin_auth') === 'true';
    if (isLocalAdmin || currentUser?.is_staff || currentUser?.role === 'auditor') {
      setIsStaffAuthenticated(true);
    }
  }, [currentUser]);

  const [dbHealth, setDbHealth] = useState<{ status: string; counts?: any; timestamp?: string } | null>(null);

  // Load all DB data
  const fetchAllData = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      fetch('/api/health-db/')
        .then((r) => r.json())
        .then((h) => setDbHealth(h))
        .catch(() => {});

      const res = await fetch('/api/admin/all-data/');
      if (res.ok) {
        const json = await res.json();
        setDbData({
          signup: json.users || [],
          mainregistration: json.mosques || [],
          personinfo: json.persons || [],
          buildinginformation: json.buildings || [],
          trusteesboard: json.trustees || [],
          question: json.questions || [],
          insurance: json.insurances || [],
          coverage: json.coverages || [],
          endorsementrequest: json.endorsements || [],
          document: json.documents || [],
          notification: json.notifications || [],
          payment: json.payments || [],
        });
      } else {
        const errJson = await res.json().catch(() => ({}));
        setLoadError(errJson.error || 'خطا در بارخوانی اطلاعات از دیتابیس');
      }
    } catch (err: any) {
      console.error('Failed to load DB data:', err);
      setLoadError('خطا در برقراری ارتباط با سرور: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isStaffAuthenticated) {
      fetchAllData();
    }
  }, [isStaffAuthenticated]);

  // Handle Django Admin Login
  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    try {
      const res = await fetch('/account/login/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: adminUsername,
          password: adminPassword,
        }),
      });

      const data = await res.json();
      if (res.ok && data.user) {
        if (data.user.is_staff || data.user.role === 'auditor' || data.user.username === 'admin') {
          localStorage.setItem('mosque_admin_auth', 'true');
          setIsStaffAuthenticated(true);
          setCurrentUser({
            id: String(data.user.id),
            username: data.user.username,
            fullName: data.user.first_name ? `${data.user.first_name} ${data.user.last_name}` : data.user.username,
            phone: data.user.phone_number || '',
            email: data.user.email || '',
            role: 'auditor',
            is_staff: true,
          });
        } else {
          setLoginError('شما دسترسی کارمند یا مدیر ارشد (is_staff) برای ورود به این بخش را ندارید.');
        }
      } else {
        setLoginError(data.error || 'نام کاربری یا گذرواژه وارد شده نادرست است.');
      }
    } catch (err: any) {
      setLoginError(err.message || 'خطا در برقراری ارتباط با سرور جنگو');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('mosque_admin_auth');
    setIsStaffAuthenticated(false);
    navigate(DJANGO_PATHS.home);
  };

  // Instant Reject Insurance
  const handleConfirmReject = async () => {
    if (!rejectingItem) return;
    try {
      const res = await fetch('/api/admin/reject-insurance/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          insuranceId: rejectingItem.id,
          reason: rejectionReason,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSaveSuccessMsg(`بیمه‌نامه با شناسه #${rejectingItem.id} بلافاصله در دیتابیس به وضعیت «رد شده (rejected)» تغییر یافت.`);
        setRecentActions((prev) => [
          { text: `رد بیمه‌نامه شناسه #${rejectingItem.id} به دلیل «${rejectionReason}»`, time: 'هم‌اکنون', type: 'reject' },
          ...prev,
        ]);
        setRejectingItem(null);
        await fetchAllData();
        setTimeout(() => setSaveSuccessMsg(null), 4000);
      } else {
        alert(data.error || 'خطا در ثبت رد بیمه‌نامه');
      }
    } catch (err: any) {
      alert('خطا در ارتباط با سرور: ' + err.message);
    }
  };

  // Upload Policy File
  const handleConfirmUploadPolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadingPolicyItem || !policyFileBase64) {
      alert('لطفاً یک فایل بیمه‌نامه (PDF یا تصویر) انتخاب نمایید.');
      return;
    }

    setIsUploadingFile(true);
    try {
      const res = await fetch('/api/admin/upload-policy-file/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          insuranceId: uploadingPolicyItem.id,
          fileName: policyFileName || 'بیمه‌نامه-رسمی.pdf',
          fileDataUrl: policyFileBase64,
          status: newPolicyStatus,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSaveSuccessMsg(`فایل بیمه‌نامه با موفقیت بارگذاری شد و در کارتابل کاربر قرار گرفت ✅`);
        setRecentActions((prev) => [
          { text: `بارگذاری فایل بیمه‌نامه و تنظیم وضعیت به «${newPolicyStatus}» برای پرونده #${uploadingPolicyItem.id}`, time: 'هم‌اکنون', type: 'approve' },
          ...prev,
        ]);
        setUploadingPolicyItem(null);
        setPolicyFileBase64('');
        setPolicyFileName('');
        await fetchAllData();
        setTimeout(() => setSaveSuccessMsg(null), 4000);
      } else {
        alert(data.error || 'خطا در بارگذاری فایل');
      }
    } catch (err: any) {
      alert('خطا در ارتباط با سرور: ' + err.message);
    } finally {
      setIsUploadingFile(false);
    }
  };

  // Quick Change Status for auditor
  const handleQuickChangeStatus = async (insuranceId: number, status: string) => {
    try {
      const res = await fetch('/api/admin/change-policy-status/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ insuranceId, status }),
      });
      const data = await res.json();
      if (res.ok) {
        setSaveSuccessMsg(`وضعیت پرونده #${insuranceId} با موفقیت به «${status}» تغییر یافت ✅`);
        setRecentActions((prev) => [
          { text: `تغییر وضعیت بیمه‌نامه #${insuranceId} به ${status}`, time: 'هم‌اکنون', type: 'edit' },
          ...prev,
        ]);
        await fetchAllData();
        setTimeout(() => setSaveSuccessMsg(null), 4000);
      } else {
        alert(data.error || 'خطا در تغییر وضعیت');
      }
    } catch (err: any) {
      alert('خطا: ' + err.message);
    }
  };

  // Approve Endorsement Quote
  const handleApproveQuote = async () => {
    if (!quotingEndorsement) return;
    try {
      const res = await fetch('/api/admin/endorsement-approve-quote/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endorsementId: quotingEndorsement.id,
          premiumDifference: quoteAmount,
          adminNotes: quoteNotes,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSaveSuccessMsg('الحاقیه تأیید شد و مبلغ مابه‌التفاوت جهت پرداخت به کاربر اعلام شد.');
        setRecentActions((prev) => [
          { text: `اعلام مبلغ الحاقیه #${quotingEndorsement.id} (${formatToman(quoteAmount)})`, time: 'هم‌اکنون', type: 'approve' },
          ...prev,
        ]);
        setQuotingEndorsement(null);
        await fetchAllData();
        setTimeout(() => setSaveSuccessMsg(null), 4000);
      } else {
        alert(data.error || 'خطا در تأیید الحاقیه');
      }
    } catch (err: any) {
      alert('خطا در سرور: ' + err.message);
    }
  };

  // Finalize Endorsement
  const handleFinalizeEndorsement = async () => {
    if (!finalizingEndorsement) return;
    try {
      const res = await fetch('/api/admin/endorsement-finalize/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endorsementId: finalizingEndorsement.id,
          adminNotes: finalizeNotes,
          applyChanges: finalizeArea ? { buildingArea: finalizeArea } : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSaveSuccessMsg(`مشخصات الحاقیه ثبت شد و ${data.endorsementNumber} صادر گردید.`);
        setRecentActions((prev) => [
          { text: `صدور نهایی الحاقیه #${finalizingEndorsement.id}: ${data.endorsementNumber}`, time: 'هم‌اکنون', type: 'approve' },
          ...prev,
        ]);
        setFinalizingEndorsement(null);
        await fetchAllData();
        setTimeout(() => setSaveSuccessMsg(null), 4000);
      } else {
        alert(data.error || 'خطا در ثبت نهایی الحاقیه');
      }
    } catch (err: any) {
      alert('خطا در سرور: ' + err.message);
    }
  };

  // Change User Role and Permissions
  const handleSaveUserRole = async (userId: number, is_staff: boolean, role: string) => {
    try {
      const res = await fetch('/api/admin/set-user-role/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, is_staff, role }),
      });
      const data = await res.json();
      if (res.ok) {
        setSaveSuccessMsg(`سطح دسترسی کاربر با موفقیت به «${role === 'auditor' ? 'ارزیاب اوقاف' : role === 'admin' ? 'مدیر ارشد' : role === 'limited_admin' ? 'ادمین محدود' : 'کاربر عادی'}» تغییر یافت.`);
        setRecentActions((prev) => [
          { text: `تغییر سطح دسترسی کاربر #${userId} به ${role} (${is_staff ? 'کارمند ادمین' : 'عادی'})`, time: 'هم‌اکنون', type: 'staff' },
          ...prev,
        ]);
        setUserRoleModal(null);
        await fetchAllData();
        setTimeout(() => setSaveSuccessMsg(null), 3500);
      } else {
        alert(data.error || 'خطا در تغییر سطح دسترسی');
      }
    } catch (err: any) {
      alert('خطا در سرور: ' + err.message);
    }
  };

  // Save Record in ChangeForm
  const handleSaveRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModel || !editingRecord) return;

    try {
      const res = await fetch('/api/admin/update-record/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          table: selectedModel.tableName,
          id: editingRecord.id,
          data: editingRecord,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setSaveSuccessMsg(`تغییرات رکورد #${editingRecord.id} در جدول ${selectedModel.tableName} با موفقیت در دیتابیس ثبت شد.`);
        setRecentActions((prev) => [
          { text: `ویرایش رکورد #${editingRecord.id} در ${selectedModel.verboseName}`, time: 'هم‌اکنون', type: 'edit' },
          ...prev,
        ]);
        setEditingRecord(null);
        await fetchAllData();
        setTimeout(() => setSaveSuccessMsg(null), 3500);
      } else {
        alert(data.error || 'خطا در ذخیره رکورد');
      }
    } catch (err: any) {
      alert('خطا در ذخیره رکورد: ' + err.message);
    }
  };

  // Helper to open relational view of a mosque
  const handleInspectMosque = (mosqueId: number) => {
    setInspectedMosqueId(mosqueId);
    setInspectedUserId(null);
    setSelectedModel(null);
    setEditingRecord(null);
  };

  // Helper to open relational view of a user
  const handleInspectUser = (userId: number) => {
    setInspectedUserId(userId);
    setInspectedMosqueId(null);
    setSelectedModel(null);
    setEditingRecord(null);
  };

  // Render Login screen if not authenticated
  if (!isStaffAuthenticated) {
    return (
      <div className="min-h-screen bg-[#f8f9fa] flex flex-col justify-start items-center text-right font-sans" dir="rtl">
        {/* Django Admin Signature Header */}
        <div className="w-full bg-[#417690] text-white py-3.5 px-6 shadow-sm border-b border-[#264b5d] flex items-center justify-between">
          <div className="text-xl font-bold tracking-wide">مدیریت جنگو</div>
          <div className="text-xs text-emerald-100 font-mono">Django Administration v5.0 (SQLite Database)</div>
        </div>

        <div className="max-w-md w-full mt-14 p-8 bg-white border border-[#ccc] rounded-xs shadow-md">
          <div className="border-b border-[#eee] pb-4 mb-6">
            <h1 className="text-lg font-bold text-[#333]">ورود به سیستم مدیریت</h1>
            <p className="text-xs text-[#666] mt-1">
              جهت دسترسی به دیتابیس، کارتابل ارزیاب و تعیین سطح دسترسی کاربران، وارد شوید.
            </p>
          </div>

          {loginError && (
            <div className="mb-5 p-3 bg-[#f8d7da] border border-[#f5c6cb] text-[#721c24] text-xs rounded-xs">
              {loginError}
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4 text-xs text-[#333]">
            <div>
              <label className="block font-bold mb-1.5 text-[#555]">نام کاربری:</label>
              <input
                type="text"
                value={adminUsername}
                onChange={(e) => setAdminUsername(e.target.value)}
                required
                className="w-full p-2.5 border border-[#ccc] rounded-xs focus:border-[#417690] focus:ring-1 focus:ring-[#417690] outline-none font-mono text-sm"
                placeholder="admin"
              />
            </div>

            <div>
              <label className="block font-bold mb-1.5 text-[#555]">گذرواژه:</label>
              <input
                type="password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                required
                className="w-full p-2.5 border border-[#ccc] rounded-xs focus:border-[#417690] focus:ring-1 focus:ring-[#417690] outline-none font-mono text-sm"
                placeholder="admin1234"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full py-2.5 px-4 bg-[#417690] hover:bg-[#264b5d] text-white font-bold rounded-xs transition shadow-xs text-xs"
              >
                ورود به سیستم
              </button>
            </div>
          </form>

          <div className="mt-6 pt-4 border-t border-[#eee] text-[11px] text-[#777] flex items-center justify-between">
            <span>نام کاربری مدیر پیش‌فرض: <strong className="font-mono text-[#333]">admin</strong> / <strong className="font-mono text-[#333]">admin1234</strong></span>
            <button
              onClick={() => navigate(DJANGO_PATHS.home)}
              className="text-[#417690] hover:underline"
            >
              بازگشت به سایت
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Active Model Data List
  const currentModelData = selectedModel ? dbData[selectedModel.modelKey] || [] : [];
  const filteredModelData = currentModelData.filter((item) => {
    if (filterQuery.trim()) {
      const q = filterQuery.toLowerCase();
      const match = Object.values(item).some((v) => String(v).toLowerCase().includes(q));
      if (!match) return false;
    }
    if (statusFilter !== 'all' && item.status) {
      if (item.status !== statusFilter) return false;
    }
    return true;
  });

  // Inspected Mosque entity and children
  const currentInspectedMosque = inspectedMosqueId
    ? (dbData.mainregistration || []).find((m) => m.id === inspectedMosqueId)
    : null;

  const mosqueBuilding = inspectedMosqueId
    ? (dbData.buildinginformation || []).find((b) => b.registration_id === inspectedMosqueId)
    : null;

  const mosquePersons = inspectedMosqueId
    ? (dbData.personinfo || []).filter((p) => p.registration_id === inspectedMosqueId)
    : [];

  const mosqueTrustees = inspectedMosqueId
    ? (dbData.trusteesboard || []).filter((t) => t.registration_id === inspectedMosqueId)
    : [];

  const mosqueQuestions = inspectedMosqueId
    ? (dbData.question || []).filter((q) => q.registration_id === inspectedMosqueId)
    : [];

  const mosqueCoverages = inspectedMosqueId
    ? (dbData.coverage || []).filter((c) => c.mosque_id === inspectedMosqueId)
    : [];

  const mosqueInsurances = inspectedMosqueId
    ? (dbData.insurance || []).filter(
        (ins) => ins.cov_mosque_id === inspectedMosqueId || ins.mosque_id === inspectedMosqueId
      )
    : [];

  const mosqueEndorsements = inspectedMosqueId
    ? (dbData.endorsementrequest || []).filter((end) =>
        mosqueInsurances.some((ins) => ins.id === end.insurance_id)
      )
    : [];

  // Inspected User entity and children
  const currentInspectedUser = inspectedUserId
    ? (dbData.signup || []).find((u) => u.id === inspectedUserId)
    : null;

  const userMosques = inspectedUserId
    ? (dbData.mainregistration || []).filter((m) => m.registration_id === inspectedUserId)
    : [];

  const userInsurances = inspectedUserId
    ? (dbData.insurance || []).filter((ins) => ins.signup_id === inspectedUserId)
    : [];

  const userPayments = inspectedUserId
    ? (dbData.payment || []).filter((p) =>
        userInsurances.some((ins) => ins.id === p.insurance_data_id)
      )
    : [];

  return (
    <div className="min-h-screen bg-[#f8f9fa] flex flex-col text-right font-sans text-xs text-[#333]" dir="rtl">
      {/* 1. Authentic Django Admin Signature Top Header */}
      <header className="bg-[#417690] text-white px-6 py-3 shadow-sm border-b border-[#264b5d] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setSelectedModel(null);
              setEditingRecord(null);
              setInspectedMosqueId(null);
              setInspectedUserId(null);
            }}
            className="text-lg md:text-xl font-bold tracking-wide hover:text-emerald-100 transition"
          >
            مدیریت جنگو
          </button>
          {/* Visual Live Database Connection Badge */}
          <div className="flex items-center gap-2 bg-[#264b5d] text-emerald-200 px-3 py-1 rounded-xs border border-emerald-400/30">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block animate-pulse" />
            <span className="font-mono text-xs font-semibold">
              🟢 پایگاه‌داده متصل: SQLite (backend/db.sqlite3)
            </span>
            {dbHealth?.counts && (
              <span className="hidden sm:inline-block text-[11px] text-emerald-300/90 font-mono pr-2 border-r border-emerald-700">
                {toPersianDigits(dbHealth.counts.mosques)} مسجد · {toPersianDigits(dbHealth.counts.insurances)} بیمه‌نامه · {toPersianDigits(dbHealth.counts.users)} کاربر
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <span>
            خوش‌آمدید، <strong className="font-bold underline">{currentUser?.username || 'admin'}</strong>.
          </span>
          <button
            onClick={() => navigate(DJANGO_PATHS.home)}
            className="flex items-center gap-1 text-white hover:text-amber-200 transition"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>مشاهده وب‌گاه</span>
          </button>
          <span className="text-[#79aec8]">/</span>
          <button
            onClick={fetchAllData}
            title="به‌روزرسانی داده‌ها از دیتابیس"
            className="flex items-center gap-1 text-white hover:text-emerald-200 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>بازخوانی دیتابیس</span>
          </button>
          <span className="text-[#79aec8]">/</span>
          <button
            onClick={handleLogout}
            className="text-[#f8d7da] hover:text-white transition font-bold"
          >
            خروج از سیستم
          </button>
        </div>
      </header>

      {/* 2. Authentic Django Admin Breadcrumbs Bar */}
      <nav className="bg-[#79aec8] text-white px-6 py-2 text-xs border-b border-[#609ab6] flex flex-wrap items-center gap-2">
        <button
          onClick={() => {
            setSelectedModel(null);
            setEditingRecord(null);
            setInspectedMosqueId(null);
            setInspectedUserId(null);
          }}
          className="hover:underline font-bold"
        >
          شروع
        </button>
        {selectedModel && (
          <>
            <span>›</span>
            <button
              onClick={() => {
                setEditingRecord(null);
                setInspectedMosqueId(null);
                setInspectedUserId(null);
              }}
              className="hover:underline font-bold"
            >
              {selectedModel.app} › {selectedModel.verboseNamePlural}
            </button>
          </>
        )}
        {editingRecord && (
          <>
            <span>›</span>
            <span className="text-amber-100 font-mono">ویرایش رکورد #{editingRecord.id}</span>
          </>
        )}
        {inspectedMosqueId && (
          <>
            <span>›</span>
            <span className="text-emerald-100 font-bold flex items-center gap-1">
              <FolderTree className="w-3.5 h-3.5" />
              <span>پرونده جامع مسجد: {currentInspectedMosque?.mosque_name || `#${inspectedMosqueId}`}</span>
            </span>
          </>
        )}
        {inspectedUserId && (
          <>
            <span>›</span>
            <span className="text-amber-100 font-bold flex items-center gap-1">
              <User className="w-3.5 h-3.5" />
              <span>پرونده و مساجد متصل به کاربر: {currentInspectedUser?.username || `#${inspectedUserId}`}</span>
            </span>
          </>
        )}
      </nav>

      {/* 3. Global Notification Flash */}
      {saveSuccessMsg && (
        <div className="mx-6 mt-4 p-3 bg-[#d4edda] border border-[#c3e6cb] text-[#155724] rounded-xs flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-700" />
            <span className="font-bold">{saveSuccessMsg}</span>
          </div>
          <button onClick={() => setSaveSuccessMsg(null)} className="text-[#155724] font-bold">×</button>
        </div>
      )}

      {loadError && (
        <div className="mx-6 mt-4 p-3 bg-[#f8d7da] border border-[#f5c6cb] text-[#721c24] rounded-xs flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-700" />
            <span className="font-bold">{loadError}</span>
          </div>
          <button onClick={fetchAllData} className="px-3 py-1 bg-rose-700 text-white rounded-xs text-[11px] font-bold">
            تلاش مجدد
          </button>
        </div>
      )}

      {/* 4. Main Body Canvas */}
      <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
        {/* RELATIONAL VIEW A: INSPECT MOSQUE & ALL ITS CHILDREN (اطلاعات زیرمجموعه مسجد) */}
        {inspectedMosqueId && currentInspectedMosque ? (
          <div className="space-y-6">
            {/* Mosque Dossier Header */}
            <div className="bg-white border border-[#ccc] rounded-xs p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-[#417690] text-white rounded-xs font-mono text-[11px]">
                    کد شناسایی مسجد: {currentInspectedMosque.mosque_id}
                  </span>
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-900 rounded-xs font-mono text-[11px]">
                    شناسه دیتابیس (PK): #{currentInspectedMosque.id}
                  </span>
                </div>
                <h1 className="text-xl font-bold text-slate-900 mt-2 flex items-center gap-2">
                  <Building className="w-6 h-6 text-[#417690]" />
                  <span>پرونده جامع مسجد {currentInspectedMosque.mosque_name}</span>
                </h1>
                <p className="text-xs text-slate-600 mt-1">
                  آدرس: {currentInspectedMosque.mosque_address || 'ثبت نشده'} · تلفن: {currentInspectedMosque.created_phone || currentInspectedMosque.mosque_phone} · ظرفیت: {toPersianDigits(currentInspectedMosque.mosque_Capacity)} نفر
                </p>
                {currentInspectedMosque.creator_username && (
                  <div className="text-[11px] text-[#417690] mt-1.5 flex items-center gap-1.5 font-bold">
                    <span>کاربر ثبت‌کننده در سیستم:</span>
                    <button
                      onClick={() => handleInspectUser(currentInspectedMosque.registration_id)}
                      className="underline hover:text-emerald-800"
                    >
                      {currentInspectedMosque.creator_username} (کاربر #{currentInspectedMosque.registration_id})
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const mDef = MODELS.find((m) => m.modelKey === 'mainregistration');
                    if (mDef) {
                      setSelectedModel(mDef);
                      setEditingRecord(currentInspectedMosque);
                      setInspectedMosqueId(null);
                    }
                  }}
                  className="px-3.5 py-2 bg-[#417690] hover:bg-[#264b5d] text-white rounded-xs text-xs font-bold transition shadow-xs"
                >
                  ویرایش مشخصات این مسجد
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedMosqueId(null)}
                  className="px-3.5 py-2 border border-[#ccc] bg-[#f8f9fa] hover:bg-slate-200 rounded-xs text-xs font-bold text-slate-700"
                >
                  بازگشت به فهرست مساجد
                </button>
              </div>
            </div>

            {/* Sub-components / Children Tabs */}
            <div className="bg-white border border-[#ccc] rounded-xs shadow-xs overflow-hidden">
              <div className="bg-[#f0f0f0] border-b border-[#ddd] flex flex-wrap text-xs font-bold text-slate-700">
                <button
                  onClick={() => setActiveMosqueTab('building')}
                  className={`px-4 py-2.5 flex items-center gap-1.5 border-b-2 transition ${
                    activeMosqueTab === 'building' ? 'border-[#417690] bg-white text-[#417690]' : 'border-transparent hover:bg-slate-200'
                  }`}
                >
                  <Home className="w-3.5 h-3.5" />
                  <span>مشخصات ساختمان و بنا ({mosqueBuilding ? '۱' : '۰'})</span>
                </button>

                <button
                  onClick={() => setActiveMosqueTab('persons')}
                  className={`px-4 py-2.5 flex items-center gap-1.5 border-b-2 transition ${
                    activeMosqueTab === 'persons' ? 'border-[#417690] bg-white text-[#417690]' : 'border-transparent hover:bg-slate-200'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>خادمین مسجد ({toPersianDigits(mosquePersons.length)})</span>
                </button>

                <button
                  onClick={() => setActiveMosqueTab('trustees')}
                  className={`px-4 py-2.5 flex items-center gap-1.5 border-b-2 transition ${
                    activeMosqueTab === 'trustees' ? 'border-[#417690] bg-white text-[#417690]' : 'border-transparent hover:bg-slate-200'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>اعضای هیأت امنا ({toPersianDigits(mosqueTrustees.length)})</span>
                </button>

                <button
                  onClick={() => setActiveMosqueTab('insurances')}
                  className={`px-4 py-2.5 flex items-center gap-1.5 border-b-2 transition ${
                    activeMosqueTab === 'insurances' ? 'border-[#417690] bg-white text-[#417690]' : 'border-transparent hover:bg-slate-200'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>بیمه‌نامه‌ها و پرونده‌های صدور ({toPersianDigits(mosqueInsurances.length)})</span>
                </button>

                <button
                  onClick={() => setActiveMosqueTab('endorsements')}
                  className={`px-4 py-2.5 flex items-center gap-1.5 border-b-2 transition ${
                    activeMosqueTab === 'endorsements' ? 'border-[#417690] bg-white text-[#417690]' : 'border-transparent hover:bg-slate-200'
                  }`}
                >
                  <FileCheck className="w-3.5 h-3.5" />
                  <span>الحاقیه‌ها ({toPersianDigits(mosqueEndorsements.length)})</span>
                </button>

                <button
                  onClick={() => setActiveMosqueTab('coverages')}
                  className={`px-4 py-2.5 flex items-center gap-1.5 border-b-2 transition ${
                    activeMosqueTab === 'coverages' ? 'border-[#417690] bg-white text-[#417690]' : 'border-transparent hover:bg-slate-200'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>پوشش‌های انتخابی ({toPersianDigits(mosqueCoverages.length)})</span>
                </button>
              </div>

              {/* Tab 1: Building */}
              {activeMosqueTab === 'building' && (
                <div className="p-6">
                  {mosqueBuilding ? (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-50 p-4 border border-slate-200 rounded-xs">
                        <div>
                          <span className="text-[11px] text-slate-500 block">متراژ کل زمین:</span>
                          <strong className="text-sm font-mono text-slate-900">{toPersianDigits(mosqueBuilding.total_land_area)} مترمربع</strong>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">متراژ کل زیربنا:</span>
                          <strong className="text-sm font-mono text-emerald-800">{toPersianDigits(mosqueBuilding.total_bulding_area)} مترمربع</strong>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">نوع سازه:</span>
                          <strong className="text-sm text-slate-900">{mosqueBuilding.structure_type || 'اسکلت بتنی / فلزی'}</strong>
                        </div>
                        <div>
                          <span className="text-[11px] text-slate-500 block">قدمت سازه:</span>
                          <strong className="text-sm font-mono text-slate-900">{toPersianDigits(mosqueBuilding.structure_age)} سال</strong>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            const mDef = MODELS.find((m) => m.modelKey === 'buildinginformation');
                            if (mDef) {
                              setSelectedModel(mDef);
                              setEditingRecord(mosqueBuilding);
                              setInspectedMosqueId(null);
                            }
                          }}
                          className="px-4 py-1.5 bg-[#417690] text-white rounded-xs text-xs font-bold hover:bg-[#264b5d]"
                        >
                          ویرایش مشخصات ساختمان در دیتابیس
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-8 text-center text-slate-400">
                      هنوز اطلاعات ساختمانی برای این مسجد در دیتابیس ثبت نشده است.
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Persons (Khademin) */}
              {activeMosqueTab === 'persons' && (
                <div className="p-4">
                  {mosquePersons.length === 0 ? (
                    <div className="p-8 text-center text-slate-400">خادمی برای این مسجد ثبت نشده است.</div>
                  ) : (
                    <table className="w-full text-right border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-[#555] font-bold">
                          <th className="p-2.5">شناسه</th>
                          <th className="p-2.5">نام و نام خانوادگی خادم</th>
                          <th className="p-2.5">نقش فرد</th>
                          <th className="p-2.5">تعداد خادمین</th>
                          <th className="p-2.5 text-center">عملیات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {mosquePersons.map((p) => (
                          <tr key={p.id} className="hover:bg-slate-50">
                            <td className="p-2.5 font-mono text-slate-500">#{p.id}</td>
                            <td className="p-2.5 font-bold text-slate-900">{p.fullname_servan}</td>
                            <td className="p-2.5">{p.person_role}</td>
                            <td className="p-2.5 font-mono">{toPersianDigits(p.servan_number)}</td>
                            <td className="p-2.5 text-center">
                              <button
                                onClick={() => {
                                  const mDef = MODELS.find((m) => m.modelKey === 'personinfo');
                                  if (mDef) {
                                    setSelectedModel(mDef);
                                    setEditingRecord(p);
                                    setInspectedMosqueId(null);
                                  }
                                }}
                                className="text-[#417690] hover:underline font-bold"
                              >
                                ویرایش
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Tab 3: Trustees */}
              {activeMosqueTab === 'trustees' && (
                <div className="p-4">
                  {mosqueTrustees.length === 0 ? (
                    <div className="p-8 text-center text-slate-400">اطلاعات هیأت امنایی ثبت نشده است.</div>
                  ) : (
                    <div className="space-y-4">
                      {mosqueTrustees.map((t) => (
                        <div key={t.id} className="p-4 border border-slate-200 bg-slate-50 rounded-xs space-y-3">
                          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                            <span className="font-bold text-slate-900">هیأت امنای شناسه #{t.id} (تعداد اعضا: {t.number_TrusteesBoard})</span>
                            <button
                              onClick={() => {
                                const mDef = MODELS.find((m) => m.modelKey === 'trusteesboard');
                                if (mDef) {
                                  setSelectedModel(mDef);
                                  setEditingRecord(t);
                                  setInspectedMosqueId(null);
                                }
                              }}
                              className="text-xs text-[#417690] hover:underline font-bold"
                            >
                              ویرایش در دیتابیس
                            </button>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div className="p-3 bg-white border border-slate-200 rounded-xs">
                              <span className="text-[11px] font-bold text-emerald-800 block mb-1">رئیس هیأت امنا:</span>
                              <div>نام: {t.boss_fullname}</div>
                              <div>کد ملی: <span className="font-mono">{t.boss_nationalcode}</span></div>
                              <div>تلفن همراه: <span className="font-mono">{t.boss_phone}</span></div>
                            </div>
                            <div className="p-3 bg-white border border-slate-200 rounded-xs">
                              <span className="text-[11px] font-bold text-[#417690] block mb-1">دبیر هیأت امنا:</span>
                              <div>نام: {t.secretary_fullname}</div>
                              <div>کد ملی: <span className="font-mono">{t.secretary_nationalcode}</span></div>
                              <div>تلفن همراه: <span className="font-mono">{t.secretary_phone}</span></div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 4: Insurances */}
              {activeMosqueTab === 'insurances' && (
                <div className="p-4">
                  {mosqueInsurances.length === 0 ? (
                    <div className="p-8 text-center text-slate-400">بیمه‌نامه‌ای برای این مسجد صادر یا ثبت نشده است.</div>
                  ) : (
                    <table className="w-full text-right border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-[#555] font-bold">
                          <th className="p-2.5">شناسه بیمه</th>
                          <th className="p-2.5">کد رهگیری</th>
                          <th className="p-2.5">شماره بیمه‌نامه</th>
                          <th className="p-2.5">حق بیمه</th>
                          <th className="p-2.5">وضعیت</th>
                          <th className="p-2.5 text-center">عملیات ارزیاب</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {mosqueInsurances.map((ins) => (
                          <tr key={ins.id} className="hover:bg-slate-50">
                            <td className="p-2.5 font-mono text-slate-500">#{ins.id}</td>
                            <td className="p-2.5 font-bold font-mono text-[#417690]">{ins.tracking_code || `INS-${ins.id}`}</td>
                            <td className="p-2.5 font-mono">{ins.policy_number || 'هنوز صادر نشده'}</td>
                            <td className="p-2.5 font-mono">{formatToman(ins.premium_quote || 0)}</td>
                            <td className="p-2.5">
                              <span
                                className={`px-2 py-0.5 rounded-xs text-[11px] font-bold font-mono ${
                                  ins.status === 'issued'
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : ins.status === 'paid'
                                    ? 'bg-blue-100 text-blue-900'
                                    : ins.status === 'issuing'
                                    ? 'bg-purple-100 text-purple-900'
                                    : ins.status === 'rejected'
                                    ? 'bg-rose-100 text-rose-900'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {ins.status === 'paid'
                                  ? 'پرداخت شده (پرونده به جریان افتاده)'
                                  : ins.status === 'issuing'
                                  ? 'در حال صدور'
                                  : ins.status === 'issued'
                                  ? 'صادر شده'
                                  : ins.status}
                              </span>
                            </td>
                            <td className="p-2.5 text-center">
                              <div className="flex flex-wrap items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUploadingPolicyItem({
                                      id: ins.id,
                                      tracking_code: ins.tracking_code,
                                      status: ins.status,
                                      mosque_name: currentInspectedMosque?.mosque_name,
                                    });
                                    setNewPolicyStatus('issued');
                                  }}
                                  className="px-2 py-1 bg-[#417690] hover:bg-[#264b5d] text-white rounded-xs text-[11px] font-bold flex items-center gap-1"
                                >
                                  <FileUp className="w-3 h-3" />
                                  <span>{ins.policy_image ? 'جایگزینی فایل' : 'بارگذاری فایل بیمه‌نامه'}</span>
                                </button>

                                {ins.policy_image && (
                                  <a
                                    href={ins.policy_image}
                                    download={ins.policy_file_name || `bimeh-${ins.id}.pdf`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-2 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xs text-[11px] font-bold flex items-center gap-1"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>دانلود فایل</span>
                                  </a>
                                )}

                                {ins.status !== 'rejected' && (
                                  <button
                                    type="button"
                                    onClick={() => setRejectingItem({ id: ins.id, trackingCode: ins.tracking_code })}
                                    className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-xs text-[11px] font-bold"
                                  >
                                    رد
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}

              {/* Tab 5: Endorsements */}
              {activeMosqueTab === 'endorsements' && (
                <div className="p-4">
                  {mosqueEndorsements.length === 0 ? (
                    <div className="p-8 text-center text-slate-400">درخواست الحاقیه‌ای برای این مسجد ثبت نشده است.</div>
                  ) : (
                    <div className="space-y-3">
                      {mosqueEndorsements.map((end) => (
                        <div key={end.id} className="p-3.5 border border-slate-200 bg-slate-50 rounded-xs flex items-center justify-between gap-4">
                          <div>
                            <div className="font-bold text-slate-900">
                              الحاقیه #{end.id} - {end.request_type} {end.endorsement_number ? `(${end.endorsement_number})` : ''}
                            </div>
                            <div className="text-[11px] text-slate-600 mt-1">{end.details}</div>
                            <div className="text-[11px] font-mono text-slate-500 mt-1">مابه‌التفاوت: {formatToman(end.premium_difference || 0)}</div>
                          </div>
                          <div>
                            {end.status === 'pending' && (
                              <button
                                onClick={() => {
                                  setQuotingEndorsement(end);
                                  setQuoteAmount(450000);
                                }}
                                className="px-3 py-1.5 bg-[#417690] text-white rounded-xs text-xs font-bold"
                              >
                                تأیید و اعلام نرخ
                              </button>
                            )}
                            {end.status === 'payment_completed_pending_registration' && (
                              <button
                                onClick={() => {
                                  setFinalizingEndorsement(end);
                                  setFinalizeArea('');
                                }}
                                className="px-3 py-1.5 bg-emerald-800 text-white rounded-xs text-xs font-bold"
                              >
                                ثبت اطلاعات و صدور رسمی الحاقیه
                              </button>
                            )}
                            {end.status === 'approved' && (
                              <span className="text-emerald-700 font-bold text-xs">صادر گردید</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 6: Coverages */}
              {activeMosqueTab === 'coverages' && (
                <div className="p-4">
                  {mosqueCoverages.length === 0 ? (
                    <div className="p-8 text-center text-slate-400">اطلاعات پوشش برای این مسجد ثبت نشده است.</div>
                  ) : (
                    <div className="space-y-3">
                      {mosqueCoverages.map((cov) => (
                        <div key={cov.id} className="p-4 border border-slate-200 bg-slate-50 rounded-xs space-y-2">
                          <div className="font-bold text-slate-900">پوشش شناسه #{cov.id}</div>
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 text-[11px] text-slate-700">
                            <div>وسایل نقلیه موتوری: {cov.vahanele_motori ? '✓ دارد' : '✗ ندارد'}</div>
                            <div>هزینه‌های پزشکی: {cov.hazine_pezezhki ? '✓ دارد' : '✗ ندارد'}</div>
                            <div>تبصره ۶۶ تأمین اجتماعی: {cov.tabareh_66 ? '✓ دارد' : '✗ ندارد'}</div>
                            <div>اشخاص ثالث: {cov.masouliat_ashkhas_sevom ? '✓ دارد' : '✗ ندارد'}</div>
                            <div>تعدد دیات: {cov.tedad_diyat ? '✓ دارد' : '✗ ندارد'}</div>
                            <div>مأموریت خارج از مسجد: {cov.mamooriat_kharej ? '✓ دارد' : '✗ ندارد'}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : inspectedUserId && currentInspectedUser ? (
          /* RELATIONAL VIEW B: INSPECT USER & ALL THEIR MOSQUES & POLICIES (اطلاعات متصل به کاربر) */
          <div className="space-y-6">
            <div className="bg-white border border-[#ccc] rounded-xs p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-[#417690] text-white rounded-xs font-mono text-[11px]">
                    شناسه کاربر: #{currentInspectedUser.id}
                  </span>
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded-xs font-mono text-[11px]">
                    نقش: {currentInspectedUser.role || 'user'}
                  </span>
                  {currentInspectedUser.is_staff ? (
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-900 rounded-xs font-bold text-[11px]">
                      دسترسی کارمند ادمین (is_staff = 1)
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded-xs text-[11px]">
                      کاربر عادی
                    </span>
                  )}
                </div>
                <h1 className="text-xl font-bold text-slate-900 mt-2 flex items-center gap-2">
                  <User className="w-6 h-6 text-[#417690]" />
                  <span>پرونده کاربر: {currentInspectedUser.username}</span>
                </h1>
                <p className="text-xs text-slate-600 mt-1">
                  ایمیل: {currentInspectedUser.email || 'ثبت نشده'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUserRoleModal(currentInspectedUser)}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xs text-xs font-bold transition shadow-xs flex items-center gap-1.5"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>تعیین سطح دسترسی کاربر</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedUserId(null)}
                  className="px-3.5 py-2 border border-[#ccc] bg-[#f8f9fa] hover:bg-slate-200 rounded-xs text-xs font-bold text-slate-700"
                >
                  بازگشت
                </button>
              </div>
            </div>

            {/* User's Mosques */}
            <div className="bg-white border border-[#ccc] rounded-xs p-5 shadow-xs space-y-4">
              <h3 className="font-bold text-sm text-[#417690] flex items-center justify-between border-b border-slate-200 pb-2">
                <span>مساجد ثبت‌شده توسط این کاربر ({toPersianDigits(userMosques.length)})</span>
              </h3>

              {userMosques.length === 0 ? (
                <div className="p-8 text-center text-slate-400">این کاربر تاکنون مسجدی در سامانه ثبت نکرده است.</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {userMosques.map((m) => (
                    <div key={m.id} className="p-4 border border-slate-200 bg-slate-50 rounded-xs space-y-2 hover:border-[#417690] transition">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900 text-sm">{m.mosque_name}</span>
                        <span className="font-mono text-xs text-slate-500">کد: {m.mosque_id}</span>
                      </div>
                      <p className="text-xs text-slate-600 truncate">{m.mosque_address}</p>
                      <div className="pt-2 flex items-center justify-between border-t border-slate-200 text-xs">
                        <span className="text-slate-500">ظرفیت: {toPersianDigits(m.mosque_Capacity)} نفر</span>
                        <button
                          onClick={() => handleInspectMosque(m.id)}
                          className="px-3 py-1 bg-[#417690] hover:bg-[#264b5d] text-white rounded-xs text-[11px] font-bold flex items-center gap-1"
                        >
                          <FolderTree className="w-3.5 h-3.5" />
                          <span>مشاهده زیرمجموعه‌های این مسجد</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* User's Insurances */}
            <div className="bg-white border border-[#ccc] rounded-xs p-5 shadow-xs space-y-4">
              <h3 className="font-bold text-sm text-[#417690] border-b border-slate-200 pb-2">
                بیمه‌نامه‌های ثبت‌شده این کاربر ({toPersianDigits(userInsurances.length)})
              </h3>
              {userInsurances.length === 0 ? (
                <div className="p-8 text-center text-slate-400">بیمه‌نامه‌ای یافت نشد.</div>
              ) : (
                <table className="w-full text-right border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-600 font-bold">
                      <th className="p-2.5">شناسه</th>
                      <th className="p-2.5">کد رهگیری</th>
                      <th className="p-2.5">شماره بیمه‌نامه</th>
                      <th className="p-2.5">وضعیت</th>
                      <th className="p-2.5">مبلغ حق بیمه</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {userInsurances.map((ins) => (
                      <tr key={ins.id} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono text-slate-500">#{ins.id}</td>
                        <td className="p-2.5 font-mono font-bold text-[#417690]">{ins.tracking_code || `INS-${ins.id}`}</td>
                        <td className="p-2.5 font-mono">{ins.policy_number || 'هنوز صادر نشده'}</td>
                        <td className="p-2.5">
                          <span className="px-2 py-0.5 rounded-xs font-mono font-bold text-[11px] bg-slate-100">
                            {ins.status}
                          </span>
                        </td>
                        <td className="p-2.5 font-mono">{formatToman(ins.premium_quote || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        ) : editingRecord && selectedModel ? (
          /* VIEW 1: CHANGE FORM (Edit Record) */
          <div className="bg-white border border-[#ccc] rounded-xs p-6 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-[#eee] pb-4">
              <div>
                <h2 className="text-base font-bold text-[#333]">
                  تغییر {selectedModel.verboseName} (#{editingRecord.id})
                </h2>
                <p className="text-[11px] text-[#666]">
                  جدول دیتابیس: <code className="font-mono bg-slate-100 px-1 py-0.5">{selectedModel.tableName}</code>
                </p>
              </div>

              <div className="flex items-center gap-2">
                {/* Cross-linking to Mosque if foreign key exists */}
                {editingRecord.registration_id && (
                  <button
                    type="button"
                    onClick={() => handleInspectMosque(Number(editingRecord.registration_id))}
                    className="px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xs text-xs font-bold flex items-center gap-1.5"
                  >
                    <FolderTree className="w-3.5 h-3.5" />
                    <span>مشاهده پرونده کامل مسجد مربوطه</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="px-3 py-1.5 border border-[#ccc] bg-[#f8f9fa] hover:bg-[#e9ecef] rounded-xs text-xs font-bold"
                >
                  بازگشت به لیست
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveRecord} className="space-y-6">
              <fieldset className="border border-[#e0e0e0] p-4 rounded-xs bg-[#fafafa] space-y-4">
                <legend className="px-2 font-bold text-[#417690] text-xs">
                  مشخصات و فیلدهای رکورد
                </legend>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {Object.keys(editingRecord).map((key) => {
                    const val = editingRecord[key];
                    const isReadOnly = key === 'id';

                    // Special role and staff permission box for users
                    if (selectedModel.modelKey === 'signup' && key === 'role') {
                      return (
                        <div key={key} className="col-span-full p-4 bg-amber-50/80 border border-amber-300 rounded-xs space-y-3">
                          <div className="font-bold text-amber-950 flex items-center gap-2">
                            <KeyRound className="w-4 h-4 text-amber-800" />
                            <span>تعیین سطح دسترسی و اختیارات کاربر در سامانه (Permissions & Roles)</span>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div>
                              <label className="block font-bold mb-1 text-slate-800">نقش سازمانی کاربر:</label>
                              <select
                                value={String(val || 'user')}
                                onChange={(e) => setEditingRecord({ ...editingRecord, role: e.target.value })}
                                className="w-full p-2 border border-slate-300 rounded-xs bg-white font-bold"
                              >
                                <option value="admin">مدیر ارشد (Super Admin) - دسترسی کامل</option>
                                <option value="auditor">ارزیاب و کارشناس اوقاف - تأیید/رد و صدور الحاقیه</option>
                                <option value="limited_admin">ادمین محدود (Limited Admin) - ناظر</option>
                                <option value="user">کاربر عادی / متقاضی مسجد</option>
                              </select>
                            </div>

                            <div>
                              <label className="block font-bold mb-1 text-slate-800">وضعیت کارمندی (is_staff):</label>
                              <label className="flex items-center gap-2 mt-2 cursor-pointer font-bold">
                                <input
                                  type="checkbox"
                                  checked={Boolean(editingRecord.is_staff)}
                                  onChange={(e) => setEditingRecord({ ...editingRecord, is_staff: e.target.checked ? 1 : 0 })}
                                  className="w-4 h-4 text-[#417690] rounded-xs"
                                />
                                <span>دسترسی ورود به پنل مدیریت و ارزیابی (Django Admin Access)</span>
                              </label>
                            </div>
                          </div>
                        </div>
                      );
                    }

                    if (selectedModel.modelKey === 'signup' && key === 'is_staff') {
                      return null; // Handled in the role box above
                    }

                    // Status dropdown if status
                    if (key === 'status' && (selectedModel.modelKey === 'insurance' || selectedModel.modelKey === 'endorsementrequest')) {
                      return (
                        <div key={key}>
                          <label className="block font-bold mb-1 text-[#555]">{key}:</label>
                          <select
                            value={String(val || '')}
                            onChange={(e) => setEditingRecord({ ...editingRecord, [key]: e.target.value })}
                            className="w-full p-2 border border-[#ccc] bg-white rounded-xs font-mono text-xs focus:border-[#417690] outline-none"
                          >
                            <option value="pending">pending (در انتظار بررسی اولیه)</option>
                            <option value="under_review">under_review (در حال ارزیابی)</option>
                            <option value="approved">approved (تأیید شده / آماده پرداخت)</option>
                            <option value="approved_waiting_payment">approved_waiting_payment (الحاقیه: منتظر پرداخت مابه‌التفاوت)</option>
                            <option value="payment_completed_pending_registration">payment_completed_pending_registration (الحاقیه: پرداخت شده - آماده صدور)</option>
                            <option value="issued">issued (بیمه‌نامه صادر شده)</option>
                            <option value="rejected">rejected (رد شده توسط ارزیاب)</option>
                          </select>
                        </div>
                      );
                    }

                    return (
                      <div key={key} className={typeof val === 'string' && val.length > 50 ? 'col-span-full' : ''}>
                        <label className="block font-bold mb-1 text-[#555]">{key}:</label>
                        {typeof val === 'string' && val.length > 60 ? (
                          <textarea
                            rows={3}
                            value={String(val || '')}
                            onChange={(e) => setEditingRecord({ ...editingRecord, [key]: e.target.value })}
                            className="w-full p-2 border border-[#ccc] bg-white rounded-xs text-xs focus:border-[#417690] outline-none font-mono"
                          />
                        ) : (
                          <input
                            type="text"
                            disabled={isReadOnly}
                            value={String(val !== null && val !== undefined ? val : '')}
                            onChange={(e) => setEditingRecord({ ...editingRecord, [key]: e.target.value })}
                            className={`w-full p-2 border border-[#ccc] rounded-xs text-xs font-mono focus:border-[#417690] outline-none ${
                              isReadOnly ? 'bg-[#eee] text-[#777] cursor-not-allowed' : 'bg-white'
                            }`}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </fieldset>

              {/* Django Save Buttons Bar */}
              <div className="bg-[#f8f9fa] border-t border-[#e0e0e0] p-3 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="px-4 py-2 border border-[#ccc] bg-white hover:bg-slate-100 rounded-xs text-xs font-bold text-[#666]"
                >
                  انصراف
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#417690] hover:bg-[#264b5d] text-white rounded-xs text-xs font-bold shadow-xs transition"
                  >
                    ذخیره تغییرات در دیتابیس
                  </button>
                </div>
              </div>
            </form>
          </div>
        ) : selectedModel ? (
          /* VIEW 2: CHANGE LIST (Table View) */
          <div className="space-y-4">
            {/* Top Toolbar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 border border-[#ccc] rounded-xs shadow-xs">
              <div>
                <h2 className="text-base font-bold text-[#333] flex items-center gap-2">
                  <span>انتخاب {selectedModel.verboseName} برای تغییر و مشاهده</span>
                  <span className="text-xs font-normal text-[#666]">
                    ({toPersianDigits(filteredModelData.length)} رکورد موجود در دیتابیس)
                  </span>
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative">
                  <input
                    type="text"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    placeholder="جستجو در تمام فیلدها..."
                    className="p-2 pr-8 border border-[#ccc] rounded-xs text-xs focus:border-[#417690] outline-none w-56 font-mono"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute right-2.5 top-2.5" />
                </div>

                {(selectedModel.modelKey === 'insurance' || selectedModel.modelKey === 'endorsementrequest') && (
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="p-2 border border-[#ccc] rounded-xs text-xs bg-white font-mono"
                  >
                    <option value="all">همه وضعیت‌ها</option>
                    <option value="pending">pending (در انتظار)</option>
                    <option value="approved">approved (تأیید شده)</option>
                    <option value="approved_waiting_payment">approved_waiting_payment (منتظر پرداخت الحاقیه)</option>
                    <option value="payment_completed_pending_registration">payment_completed_pending_registration (پرداخت شده - آماده ثبت)</option>
                    <option value="issued">issued (صادر شده)</option>
                    <option value="rejected">rejected (رد شده)</option>
                  </select>
                )}
              </div>
            </div>

            {/* Django ChangeList Table */}
            <div className="bg-white border border-[#ccc] rounded-xs overflow-x-auto shadow-xs">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="bg-[#f2f2f2] border-b border-[#ddd] text-[#555] font-bold text-[11px]">
                    <th className="p-3 w-12 text-center">#</th>
                    {selectedModel.modelKey === 'signup' && (
                      <>
                        <th className="p-3">نام کاربری</th>
                        <th className="p-3">ایمیل</th>
                        <th className="p-3">نقش سازمانی</th>
                        <th className="p-3 text-center">دسترسی ادمین (is_staff)</th>
                        <th className="p-3 text-center">مساجد و پرونده‌ها</th>
                        <th className="p-3 text-center">عملیات</th>
                      </>
                    )}

                    {selectedModel.modelKey === 'mainregistration' && (
                      <>
                        <th className="p-3">نام مسجد</th>
                        <th className="p-3">کد شناسایی</th>
                        <th className="p-3">کاربر ثبت‌کننده</th>
                        <th className="p-3">زیرمجموعه‌ها (بنا / خادم / بیمه)</th>
                        <th className="p-3">ظرفیت</th>
                        <th className="p-3 text-center">پرونده جامع</th>
                        <th className="p-3 text-center">عملیات</th>
                      </>
                    )}

                    {selectedModel.modelKey === 'insurance' && (
                      <>
                        <th className="p-3">کد رهگیری</th>
                        <th className="p-3">مسجد مربوطه</th>
                        <th className="p-3">متقاضی (کاربر)</th>
                        <th className="p-3">وضعیت پرونده</th>
                        <th className="p-3">حق بیمه</th>
                        <th className="p-3 text-center">فایل رسمی بیمه‌نامه</th>
                        <th className="p-3 text-center">اقدام کارشناس</th>
                        <th className="p-3 text-center">ویرایش</th>
                      </>
                    )}

                    {selectedModel.modelKey === 'endorsementrequest' && (
                      <>
                        <th className="p-3">شناسه الحاقیه</th>
                        <th className="p-3">مسجد / بیمه</th>
                        <th className="p-3">موضوع الحاقیه</th>
                        <th className="p-3">وضعیت گردش کار</th>
                        <th className="p-3">مابه‌التفاوت</th>
                        <th className="p-3 text-center">چرخه تأیید، پرداخت و صدور</th>
                        <th className="p-3 text-center">عملیات</th>
                      </>
                    )}

                    {selectedModel.modelKey !== 'signup' &&
                      selectedModel.modelKey !== 'insurance' &&
                      selectedModel.modelKey !== 'endorsementrequest' &&
                      selectedModel.modelKey !== 'mainregistration' && (
                        <>
                          <th className="p-3">فیلد اصلی</th>
                          <th className="p-3">مسجد متصل</th>
                          <th className="p-3">اطلاعات تکمیلی</th>
                          <th className="p-3 text-center">پرونده مسجد</th>
                          <th className="p-3 text-center">عملیات</th>
                        </>
                      )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eee] text-xs">
                  {filteredModelData.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-[#999]">
                        رکوردی در این جدول یافت نشد.
                      </td>
                    </tr>
                  ) : (
                    filteredModelData.map((row, idx) => (
                      <tr key={row.id || idx} className="hover:bg-[#f8f9fa] transition">
                        <td className="p-3 text-center font-mono text-[#888]">{row.id}</td>

                        {/* SIGNUP MODEL COLUMNS */}
                        {selectedModel.modelKey === 'signup' && (
                          <>
                            <td className="p-3 font-bold font-mono text-[#417690]">
                              <button
                                onClick={() => setEditingRecord(row)}
                                className="hover:underline text-right"
                              >
                                {row.username}
                              </button>
                            </td>
                            <td className="p-3 font-mono">{row.email || '-'}</td>
                            <td className="p-3">
                              <span
                                className={`px-2 py-0.5 rounded-xs font-bold text-[11px] ${
                                  row.role === 'admin'
                                    ? 'bg-purple-100 text-purple-900 border border-purple-300'
                                    : row.role === 'auditor'
                                    ? 'bg-blue-100 text-blue-900 border border-blue-300'
                                    : row.role === 'limited_admin'
                                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                    : 'bg-slate-100 text-slate-700'
                                }`}
                              >
                                {row.role === 'admin'
                                  ? 'مدیر ارشد'
                                  : row.role === 'auditor'
                                  ? 'ارزیاب اوقاف'
                                  : row.role === 'limited_admin'
                                  ? 'ادمین محدود'
                                  : 'کاربر عادی'}
                              </span>
                            </td>
                            <td className="p-3 text-center">
                              <button
                                type="button"
                                onClick={() => setUserRoleModal(row)}
                                className={`px-2.5 py-1 rounded-xs text-[11px] font-bold border transition ${
                                  row.is_staff
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                    : 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                                }`}
                                title="کلیک کنید تا سطح دسترسی تغییر یابد"
                              >
                                {row.is_staff ? '✓ کارمند (is_staff = 1)' : '✗ کاربر عادی'}
                              </button>
                            </td>
                            <td className="p-3 text-center">
                              <button
                                onClick={() => handleInspectUser(row.id)}
                                className="px-2.5 py-1 bg-[#417690] hover:bg-[#264b5d] text-white rounded-xs text-[11px] font-bold flex items-center justify-center gap-1 mx-auto"
                              >
                                <FolderTree className="w-3.5 h-3.5" />
                                <span>{toPersianDigits(row.mosques_count || 0)} مسجد</span>
                              </button>
                            </td>
                            <td className="p-3 text-center">
                              <button
                                onClick={() => setEditingRecord(row)}
                                className="text-[#417690] hover:underline font-bold"
                              >
                                تغییر
                              </button>
                            </td>
                          </>
                        )}

                        {/* MAIN REGISTRATION COLUMNS */}
                        {selectedModel.modelKey === 'mainregistration' && (
                          <>
                            <td className="p-3 font-bold text-[#417690]">
                              <button
                                onClick={() => handleInspectMosque(row.id)}
                                className="hover:underline flex items-center gap-1"
                              >
                                <Building className="w-3.5 h-3.5 text-[#417690]" />
                                <span>{row.mosque_name}</span>
                              </button>
                            </td>
                            <td className="p-3 font-mono">{row.mosque_id}</td>
                            <td className="p-3">
                              {row.creator_username ? (
                                <button
                                  onClick={() => handleInspectUser(row.registration_id)}
                                  className="text-[#417690] hover:underline font-mono"
                                >
                                  {row.creator_username} (#{row.registration_id})
                                </button>
                              ) : (
                                <span className="font-mono text-slate-400">کاربر #{row.registration_id}</span>
                              )}
                            </td>
                            <td className="p-3 text-slate-600">
                              <div className="flex items-center gap-2 text-[11px] font-mono">
                                <span title="مشخصات بنا">{row.buildings_count ? 'بنا: ۱' : 'بنا: ۰'}</span>
                                <span>·</span>
                                <span title="خادمین">{toPersianDigits(row.persons_count || 0)} خادم</span>
                                <span>·</span>
                                <span title="بیمه‌نامه‌ها">{toPersianDigits(row.insurances_count || 0)} بیمه</span>
                              </div>
                            </td>
                            <td className="p-3 font-mono">{row.mosque_Capacity} نفر</td>
                            <td className="p-3 text-center">
                              <button
                                onClick={() => handleInspectMosque(row.id)}
                                className="px-2.5 py-1 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xs text-[11px] font-bold flex items-center justify-center gap-1 mx-auto"
                              >
                                <FolderTree className="w-3.5 h-3.5" />
                                <span>پرونده جامع</span>
                              </button>
                            </td>
                            <td className="p-3 text-center">
                              <button
                                onClick={() => setEditingRecord(row)}
                                className="text-[#417690] hover:underline font-bold"
                              >
                                تغییر
                              </button>
                            </td>
                          </>
                        )}

                        {/* INSURANCE MODEL COLUMNS */}
                        {selectedModel.modelKey === 'insurance' && (
                          <>
                            <td className="p-3 font-mono font-bold text-[#417690]">
                              <button
                                onClick={() => setEditingRecord(row)}
                                className="hover:underline"
                              >
                                {row.tracking_code || `INS-${row.id}`}
                              </button>
                            </td>
                            <td className="p-3">
                              {row.mosque_name ? (
                                <button
                                  onClick={() => handleInspectMosque(row.cov_mosque_id || row.mosque_id)}
                                  className="text-[#417690] hover:underline font-bold"
                                >
                                  {row.mosque_name}
                                </button>
                              ) : (
                                <span className="text-slate-400">پوشش #{row.coverage_id}</span>
                              )}
                            </td>
                            <td className="p-3 font-mono">
                              {row.username ? (
                                <button
                                  onClick={() => handleInspectUser(row.signup_id)}
                                  className="text-[#417690] hover:underline"
                                >
                                  {row.username}
                                </button>
                              ) : (
                                `کاربر #${row.signup_id}`
                              )}
                            </td>
                            <td className="p-3">
                              <span
                                className={`px-2 py-0.5 rounded-xs text-[11px] font-bold font-mono ${
                                  row.status === 'issued'
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : row.status === 'paid'
                                    ? 'bg-blue-100 text-blue-900'
                                    : row.status === 'issuing'
                                    ? 'bg-purple-100 text-purple-900'
                                    : row.status === 'rejected'
                                    ? 'bg-rose-100 text-rose-900 font-bold'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {row.status === 'paid'
                                  ? 'پرداخت شده (در جریان)'
                                  : row.status === 'issuing'
                                  ? 'درحال صدور'
                                  : row.status === 'issued'
                                  ? 'صادر شده'
                                  : row.status}
                              </span>
                            </td>
                            <td className="p-3 font-mono">{formatToman(row.premium_quote || 0)}</td>
                            {/* File Status & Upload */}
                            <td className="p-3 text-center">
                              {row.policy_image ? (
                                <div className="flex flex-col items-center gap-1">
                                  <a
                                    href={row.policy_image}
                                    download={row.policy_file_name || `bimeh-${row.id}.pdf`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 text-[11px] text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 px-2 py-0.5 rounded font-bold"
                                  >
                                    <Download className="w-3 h-3" />
                                    <span>دانلود فایل</span>
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setUploadingPolicyItem({
                                        id: row.id,
                                        tracking_code: row.tracking_code,
                                        status: row.status,
                                        mosque_name: row.mosque_name,
                                      });
                                      setNewPolicyStatus(row.status || 'issued');
                                    }}
                                    className="text-[10px] text-slate-500 hover:text-[#417690] underline"
                                  >
                                    جایگزینی
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUploadingPolicyItem({
                                      id: row.id,
                                      tracking_code: row.tracking_code,
                                      status: row.status,
                                      mosque_name: row.mosque_name,
                                    });
                                    setNewPolicyStatus('issued');
                                  }}
                                  className="inline-flex items-center gap-1 text-[11px] text-white bg-[#417690] hover:bg-[#264b5d] px-2 py-1 rounded shadow-2xs font-bold"
                                >
                                  <FileUp className="w-3 h-3" />
                                  <span>بارگذاری فایل</span>
                                </button>
                              )}
                            </td>
                            {/* Quick Auditor Actions */}
                            <td className="p-3 text-center">
                              <div className="flex flex-wrap items-center justify-center gap-1">
                                {row.status === 'paid' && (
                                  <button
                                    type="button"
                                    onClick={() => handleQuickChangeStatus(row.id, 'issuing')}
                                    className="px-2 py-0.5 bg-purple-700 hover:bg-purple-800 text-white rounded text-[10px] font-bold"
                                    title="تغییر به حالت در حال صدور"
                                  >
                                    تغییر به درحال صدور
                                  </button>
                                )}
                                {(row.status === 'paid' || row.status === 'issuing') && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setUploadingPolicyItem({
                                        id: row.id,
                                        tracking_code: row.tracking_code,
                                        status: row.status,
                                        mosque_name: row.mosque_name,
                                      });
                                      setNewPolicyStatus('issued');
                                    }}
                                    className="px-2 py-0.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded text-[10px] font-bold"
                                    title="بارگذاری فایل بیمه‌نامه و صدور رسمی"
                                  >
                                    صدور و بارگذاری
                                  </button>
                                )}
                                {row.status !== 'rejected' && (
                                  <button
                                    type="button"
                                    onClick={() => setRejectingItem({ id: row.id, trackingCode: row.tracking_code })}
                                    className="px-2 py-0.5 bg-rose-600 hover:bg-rose-700 text-white rounded text-[10px] font-bold"
                                  >
                                    رد
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="p-3 text-center">
                              <button
                                onClick={() => setEditingRecord(row)}
                                className="text-[#417690] hover:underline font-bold"
                              >
                                تغییر
                              </button>
                            </td>
                          </>
                        )}

                        {/* ENDORSEMENT MODEL COLUMNS */}
                        {selectedModel.modelKey === 'endorsementrequest' && (
                          <>
                            <td className="p-3 font-mono font-bold text-[#417690]">
                              <button
                                onClick={() => setEditingRecord(row)}
                                className="hover:underline"
                              >
                                #{row.id} {row.endorsement_number ? `(${row.endorsement_number})` : ''}
                              </button>
                            </td>
                            <td className="p-3">
                              <div className="font-bold text-slate-800">{row.mosque_name || `بیمه #${row.insurance_id}`}</div>
                              <div className="text-[11px] font-mono text-slate-400">{row.tracking_code}</div>
                            </td>
                            <td className="p-3">
                              <div className="font-bold text-slate-800">{row.request_type}</div>
                              <div className="text-[11px] text-[#666] truncate max-w-xs">{row.details}</div>
                            </td>
                            <td className="p-3">
                              <span
                                className={`px-2 py-0.5 rounded-xs text-[11px] font-bold font-mono ${
                                  row.status === 'approved'
                                    ? 'bg-emerald-100 text-emerald-900'
                                    : row.status === 'payment_completed_pending_registration'
                                    ? 'bg-purple-100 text-purple-900 font-bold animate-pulse'
                                    : row.status === 'approved_waiting_payment'
                                    ? 'bg-blue-100 text-blue-900'
                                    : row.status === 'rejected'
                                    ? 'bg-rose-100 text-rose-900'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {row.status}
                              </span>
                            </td>
                            <td className="p-3 font-mono">
                              {row.premium_difference ? formatToman(row.premium_difference) : '۰ تومان'}
                            </td>
                            <td className="p-3 text-center">
                              {row.status === 'pending' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuotingEndorsement(row);
                                    setQuoteAmount(450000);
                                  }}
                                  className="px-2.5 py-1 bg-[#417690] hover:bg-[#264b5d] text-white rounded-xs text-[11px] font-bold shadow-xs transition"
                                >
                                  تأیید و اعلام نرخ
                                </button>
                              )}

                              {row.status === 'approved_waiting_payment' && (
                                <span className="text-blue-800 font-bold text-[11px]">
                                  منتظر پرداخت متقاضی ({formatToman(row.premium_difference)})
                                </span>
                              )}

                              {row.status === 'payment_completed_pending_registration' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFinalizingEndorsement(row);
                                    setFinalizeArea('');
                                  }}
                                  className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xs text-[11px] font-bold shadow-xs transition"
                                >
                                  ثبت اطلاعات و صدور رسمی الحاقیه
                                </button>
                              )}

                              {row.status === 'approved' && (
                                <span className="text-emerald-800 font-bold text-[11px] flex items-center justify-center gap-1">
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  <span>صادر گردید</span>
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-center">
                              <button
                                onClick={() => setEditingRecord(row)}
                                className="text-[#417690] hover:underline font-bold"
                              >
                                تغییر
                              </button>
                            </td>
                          </>
                        )}

                        {/* GENERIC MODEL COLUMNS (Persons, Buildings, Trustees, Questions, Coverages) */}
                        {selectedModel.modelKey !== 'signup' &&
                          selectedModel.modelKey !== 'insurance' &&
                          selectedModel.modelKey !== 'endorsementrequest' &&
                          selectedModel.modelKey !== 'mainregistration' && (
                            <>
                              <td className="p-3 font-bold text-[#417690]">
                                <button
                                  onClick={() => setEditingRecord(row)}
                                  className="hover:underline"
                                >
                                  {row.name || row.fullname_servan || row.boss_fullname || row.title || row.authority || `رکورد #${row.id}`}
                                </button>
                              </td>
                              <td className="p-3">
                                {row.mosque_name ? (
                                  <button
                                    onClick={() => handleInspectMosque(row.registration_id || row.mosque_id)}
                                    className="text-[#417690] hover:underline font-bold"
                                  >
                                    {row.mosque_name} ({row.mosque_code || row.registration_id})
                                  </button>
                                ) : row.registration_id ? (
                                  <button
                                    onClick={() => handleInspectMosque(row.registration_id)}
                                    className="text-slate-500 hover:underline"
                                  >
                                    مسجد شناسه #{row.registration_id}
                                  </button>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                              <td className="p-3 text-[#555] truncate max-w-sm">
                                {row.doc_type || row.person_role || row.total_bulding_area ? `زیربنا: ${row.total_bulding_area} متر | زمین: ${row.total_land_area} متر` : row.message || row.amount ? `${row.amount ? formatToman(row.amount) : ''} ${row.ref_id || ''}` : JSON.stringify(row).slice(0, 50)}
                              </td>
                              <td className="p-3 text-center">
                                {(row.registration_id || row.mosque_id) && (
                                  <button
                                    onClick={() => handleInspectMosque(row.registration_id || row.mosque_id)}
                                    className="px-2 py-0.5 bg-emerald-100 text-emerald-900 rounded-xs font-bold text-[10px] hover:bg-emerald-200"
                                  >
                                    مشاهده مسجد
                                  </button>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                <button
                                  onClick={() => setEditingRecord(row)}
                                  className="text-[#417690] hover:underline font-bold"
                                >
                                  تغییر
                                </button>
                              </td>
                            </>
                          )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          /* VIEW 3: DJANGO ADMIN HOME (Apps & Models Grid + Recent Actions) */
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Apps & Models Column (3 Cols) */}
            <div className="lg:col-span-3 space-y-6">
              {['FORMS', 'INSURANCE', 'PAYMENT'].map((appName) => {
                const appModels = MODELS.filter((m) => m.app === appName);
                return (
                  <div key={appName} className="bg-white border border-[#ccc] rounded-xs shadow-xs overflow-hidden">
                    {/* Django App Title Bar */}
                    <div className="bg-[#417690] text-white px-4 py-2 font-bold text-xs flex items-center justify-between">
                      <span>برنامه: {appName}</span>
                      <span className="text-[11px] text-emerald-200">
                        {appName === 'FORMS' && 'جداول ثبت‌نام، مشخصات مسجد و هیأت امنا'}
                        {appName === 'INSURANCE' && 'بیمه‌نامه‌ها، کارتابل ارزیاب، الحاقیه‌ها و اسناد'}
                        {appName === 'PAYMENT' && 'تراکنش‌های بانکی و رسیدهای پرداختی شاپرک'}
                      </span>
                    </div>

                    {/* App Models Table */}
                    <table className="w-full text-right border-collapse text-xs">
                      <tbody className="divide-y divide-[#eee]">
                        {appModels.map((model) => {
                          const count = (dbData[model.modelKey] || []).length;
                          return (
                            <tr key={model.modelKey} className="hover:bg-[#f8f9fa] transition">
                              <td className="p-3.5 font-bold text-[#417690]">
                                <button
                                  onClick={() => {
                                    setSelectedModel(model);
                                    setEditingRecord(null);
                                    setFilterQuery('');
                                    setStatusFilter('all');
                                    setInspectedMosqueId(null);
                                    setInspectedUserId(null);
                                  }}
                                  className="hover:underline flex items-center gap-2"
                                >
                                  <span>{model.verboseNamePlural}</span>
                                  <span className="text-[11px] font-mono text-[#888]">
                                    ({toPersianDigits(count)} رکورد در دیتابیس)
                                  </span>
                                </button>
                              </td>
                              <td className="p-3.5 text-left text-xs">
                                <div className="flex items-center justify-end gap-3">
                                  <button
                                    onClick={() => {
                                      setSelectedModel(model);
                                      setEditingRecord(null);
                                      setInspectedMosqueId(null);
                                      setInspectedUserId(null);
                                    }}
                                    className="text-[#417690] hover:underline font-bold"
                                  >
                                    تغییر / مشاهده
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                );
              })}
            </div>

            {/* Sidebar Column: Recent Actions (1 Col) */}
            <div className="space-y-4">
              <div className="bg-white border border-[#ccc] rounded-xs shadow-xs p-4">
                <h3 className="font-bold text-[#417690] border-b border-[#eee] pb-2 text-xs flex items-center justify-between">
                  <span>عملیات و وضعیت سیستم</span>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                </h3>

                <div className="mt-3 space-y-3">
                  {recentActions.map((act, index) => (
                    <div key={index} className="text-[11px] border-b border-[#f5f5f5] pb-2 last:border-b-0">
                      <div className="flex items-center gap-1.5 font-semibold text-[#333]">
                        {act.type === 'reject' && <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
                        {act.type === 'approve' && <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                        {act.type === 'staff' && <ShieldAlert className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
                        {act.type === 'edit' && <Save className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                        <span>{act.text}</span>
                      </div>
                      <div className="text-[10px] text-[#888] font-mono mt-0.5">{act.time}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Info Box */}
              <div className="bg-[#e8f4f8] border border-[#b8daff] p-4 rounded-xs text-[#004085] space-y-2 text-xs">
                <div className="font-bold flex items-center gap-1.5">
                  <FolderTree className="w-4 h-4 text-[#417690]" />
                  <span>ناوبری رابطه‌ای (Relational Drilldown):</span>
                </div>
                <ul className="list-disc list-inside space-y-1 text-[11px] leading-relaxed text-[#002752]">
                  <li>با کلیک بر روی هر مسجد، کلیه اطلاعات زیرمجموعه آن (بنا، خادمین، هیأت امنا، بیمه‌نامه‌ها و الحاقیه‌ها) به طور یکپارچه قابل بررسی و ویرایش است.</li>
                  <li>با کلیک بر روی هر کاربر، مساجد ثبت‌شده توسط وی و سوابق بیمه‌ای نمایش داده می‌شود.</li>
                  <li>امکان تخصیص سطح دسترسی ارزیاب (`is_staff`) و نقش سازمانی برای تمام کاربران فعال است.</li>
                </ul>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* 5. Reject Insurance Confirmation Modal */}
      {rejectingItem && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full p-5 border border-[#ccc] rounded-xs shadow-lg space-y-4 text-right">
            <div className="font-bold text-rose-700 text-sm border-b border-[#eee] pb-2 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <span>رد قطعی پرونده بیمه #{rejectingItem.id}</span>
            </div>

            <p className="text-xs text-[#555] leading-relaxed">
              با تأیید این عملیات، وضعیت بیمه‌نامه در لحظه در دیتابیس به <strong className="text-rose-700">«رد شده (rejected)»</strong> تغییر پیدا کرده و پیامک/اعلان رسمی علت رد برای متقاضی صادر می‌گردد.
            </p>

            <div>
              <label className="block font-bold text-xs text-[#333] mb-1">علت رد پرونده توسط ارزیاب:</label>
              <textarea
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                className="w-full p-2 border border-[#ccc] rounded-xs text-xs focus:border-[#417690] outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#eee]">
              <button
                type="button"
                onClick={() => setRejectingItem(null)}
                className="px-3 py-1.5 border border-[#ccc] bg-[#f8f9fa] rounded-xs text-xs font-bold"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                className="px-4 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-xs text-xs font-bold"
              >
                ثبت رد پرونده در دیتابیس
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Policy File Upload Modal */}
      {uploadingPolicyItem && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full p-6 border border-[#ccc] rounded-xs shadow-xl space-y-4 text-right">
            <div className="font-bold text-[#417690] text-sm border-b border-[#eee] pb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileUp className="w-5 h-5 text-[#417690]" />
                <span>بارگذاری فایل رسمی بیمه‌نامه در کارتابل کاربر</span>
              </div>
              <button
                type="button"
                onClick={() => setUploadingPolicyItem(null)}
                className="text-slate-400 hover:text-slate-600 text-sm"
              >
                ✕
              </button>
            </div>

            <div className="text-xs text-[#555] bg-slate-50 p-3 rounded border border-slate-200 space-y-1">
              <div>
                <b>پرونده بیمه:</b> شناسه #{uploadingPolicyItem.id} {uploadingPolicyItem.tracking_code ? `(${uploadingPolicyItem.tracking_code})` : ''}
              </div>
              {uploadingPolicyItem.mosque_name && (
                <div>
                  <b>مسجد:</b> {uploadingPolicyItem.mosque_name}
                </div>
              )}
              <div className="text-emerald-800 font-semibold pt-1">
                این فایل مستقیماً در کارتابل کاربر («بیمه‌های من» و «پیشخوان») قرار می‌گیرد و متقاضی می‌تواند آن را دانلود فرماید.
              </div>
            </div>

            <form onSubmit={handleConfirmUploadPolicy} className="space-y-4 text-xs">
              <div>
                <label className="block font-bold text-[#333] mb-1">
                  انتخاب فایل بیمه‌نامه (PDF یا تصویر اسکن‌شده):
                </label>
                <input
                  type="file"
                  required
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      setPolicyFileName(file.name);
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        setPolicyFileBase64(ev.target?.result as string);
                      };
                      reader.readAsDataURL(file);
                    }
                  }}
                  className="w-full p-2 border border-[#ccc] rounded bg-white text-xs"
                />
                {policyFileName && (
                  <div className="text-[11px] text-emerald-800 font-mono mt-1">
                    فایل انتخاب شده: {policyFileName}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-bold text-[#333] mb-1">
                  وضعیت نهایی پرونده پس از بارگذاری:
                </label>
                <select
                  value={newPolicyStatus}
                  onChange={(e) => setNewPolicyStatus(e.target.value)}
                  className="w-full p-2 border border-[#ccc] rounded bg-white text-xs font-mono"
                >
                  <option value="issued">issued (بیمه‌نامه رسمی صادر شده و فعال)</option>
                  <option value="issuing">issuing (در حال صدور)</option>
                  <option value="paid">paid (پرداخت شده - در جریان)</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#eee]">
                <button
                  type="button"
                  onClick={() => setUploadingPolicyItem(null)}
                  className="px-3 py-2 border border-[#ccc] bg-[#f8f9fa] rounded text-xs font-bold"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={isUploadingFile || !policyFileBase64}
                  className="px-5 py-2 bg-[#417690] hover:bg-[#264b5d] text-white rounded text-xs font-bold transition flex items-center gap-1.5 disabled:opacity-50"
                >
                  <FileUp className="w-4 h-4" />
                  <span>{isUploadingFile ? 'در حال ارسال فایل...' : 'ثبت و بارگذاری در کارتابل کاربر'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. Quote Endorsement Modal */}
      {quotingEndorsement && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full p-5 border border-[#ccc] rounded-xs shadow-lg space-y-4 text-right">
            <div className="font-bold text-[#417690] text-sm border-b border-[#eee] pb-2 flex items-center gap-2">
              <FileCheck className="w-4 h-4 text-[#417690]" />
              <span>تأیید الحاقیه و اعلام مبلغ پرداختی #{quotingEndorsement.id}</span>
            </div>

            <div className="text-xs text-[#555] bg-slate-50 p-2.5 rounded-xs border border-slate-200">
              <b>شرح درخواست متقاضی:</b> {quotingEndorsement.details}
            </div>

            <div>
              <label className="block font-bold text-xs text-[#333] mb-1">
                مبلغ مابه‌التفاوت حق بیمه الحاقیه (تومان):
              </label>
              <input
                type="number"
                value={quoteAmount}
                onChange={(e) => setQuoteAmount(parseInt(e.target.value, 10) || 0)}
                className="w-full p-2 border border-[#ccc] rounded-xs text-xs font-mono focus:border-[#417690] outline-none"
              />
              <span className="text-[11px] text-[#777] font-mono mt-1 block">
                معادل: {formatToman(quoteAmount)}
              </span>
            </div>

            <div>
              <label className="block font-bold text-xs text-[#333] mb-1">توضیحات کارشناس برای متقاضی:</label>
              <textarea
                rows={2}
                value={quoteNotes}
                onChange={(e) => setQuoteNotes(e.target.value)}
                className="w-full p-2 border border-[#ccc] rounded-xs text-xs focus:border-[#417690] outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#eee]">
              <button
                type="button"
                onClick={() => setQuotingEndorsement(null)}
                className="px-3 py-1.5 border border-[#ccc] bg-[#f8f9fa] rounded-xs text-xs font-bold"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleApproveQuote}
                className="px-4 py-1.5 bg-[#417690] hover:bg-[#264b5d] text-white rounded-xs text-xs font-bold"
              >
                ارسال تأییدیه و اعلام مبلغ به متقاضی
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Finalize Endorsement Modal */}
      {finalizingEndorsement && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full p-5 border border-[#ccc] rounded-xs shadow-lg space-y-4 text-right">
            <div className="font-bold text-emerald-800 text-sm border-b border-[#eee] pb-2 flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-emerald-700" />
              <span>ثبت نهایی اطلاعات و صدور رسمی شماره الحاقیه #{finalizingEndorsement.id}</span>
            </div>

            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xs text-xs">
              متقاضی مابه‌التفاوت حق بیمه را با موفقیت در شاپرک پرداخت نموده است. اکنون می‌توانید اطلاعات ثبتی را تأیید و شماره الحاقیه رسمی صادر فرمایید.
            </div>

            <div>
              <label className="block font-bold text-xs text-[#333] mb-1">
                به‌روزرسانی متراژ زیربنا در پرونده مسجد (اختیاری):
              </label>
              <input
                type="number"
                value={finalizeArea}
                onChange={(e) => setFinalizeArea(e.target.value)}
                placeholder="مثلاً: 850"
                className="w-full p-2 border border-[#ccc] rounded-xs text-xs font-mono focus:border-[#417690] outline-none"
              />
            </div>

            <div>
              <label className="block font-bold text-xs text-[#333] mb-1">
                متن تأییدیه رسمی در گواهی بیمه‌نامه:
              </label>
              <textarea
                rows={3}
                value={finalizeNotes}
                onChange={(e) => setFinalizeNotes(e.target.value)}
                className="w-full p-2 border border-[#ccc] rounded-xs text-xs focus:border-[#417690] outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#eee]">
              <button
                type="button"
                onClick={() => setFinalizingEndorsement(null)}
                className="px-3 py-1.5 border border-[#ccc] bg-[#f8f9fa] rounded-xs text-xs font-bold"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={handleFinalizeEndorsement}
                className="px-4 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xs text-xs font-bold"
              >
                ثبت قطعی در دیتابیس و صدور رسمی الحاقیه
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 8. User Role & Permissions Assignment Modal */}
      {userRoleModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full p-5 border border-[#ccc] rounded-xs shadow-lg space-y-4 text-right">
            <div className="font-bold text-[#417690] text-sm border-b border-[#eee] pb-2 flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#417690]" />
              <span>تعیین سطح دسترسی کاربر: {userRoleModal.username}</span>
            </div>

            <p className="text-xs text-[#555] leading-relaxed">
              سطح دسترسی این کاربر را در سامانه مرکزی اوقاف مشخص فرمایید:
            </p>

            <div>
              <label className="block font-bold text-xs text-[#333] mb-1.5">نقش سازمانی:</label>
              <select
                value={userRoleModal.role || 'user'}
                onChange={(e) => setUserRoleModal({ ...userRoleModal, role: e.target.value })}
                className="w-full p-2 border border-[#ccc] rounded-xs text-xs bg-white font-bold"
              >
                <option value="admin">مدیر ارشد (Super Admin) - دسترسی کامل</option>
                <option value="auditor">ارزیاب و کارشناس اوقاف - تأیید/رد و صدور الحاقیه</option>
                <option value="limited_admin">ادمین محدود (Limited Admin) - ناظر</option>
                <option value="user">کاربر عادی / متقاضی مسجد</option>
              </select>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xs">
              <label className="flex items-center gap-2 cursor-pointer font-bold text-xs text-slate-800">
                <input
                  type="checkbox"
                  checked={userRoleModal.is_staff}
                  onChange={(e) => setUserRoleModal({ ...userRoleModal, is_staff: e.target.checked })}
                  className="w-4 h-4 text-[#417690] rounded-xs"
                />
                <span>وضعیت کارمند و ارزیاب (is_staff = 1)</span>
              </label>
              <p className="text-[11px] text-slate-500 mt-1 mr-6 leading-relaxed">
                با فعال‌سازی این تیک، کاربر می‌تواند به بخش `/admin/` وارد شده و پرونده‌ها را ارزیابی کند.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#eee]">
              <button
                type="button"
                onClick={() => setUserRoleModal(null)}
                className="px-3 py-1.5 border border-[#ccc] bg-[#f8f9fa] rounded-xs text-xs font-bold"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => handleSaveUserRole(userRoleModal.id, userRoleModal.is_staff, userRoleModal.role)}
                className="px-4 py-1.5 bg-[#417690] hover:bg-[#264b5d] text-white rounded-xs text-xs font-bold"
              >
                ذخیره دسترسی در دیتابیس
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
