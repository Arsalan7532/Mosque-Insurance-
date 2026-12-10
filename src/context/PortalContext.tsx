import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  UserProfile,
  MosqueRegistration,
  PersonInfo,
  BuildingInformation,
  TrusteesBoard,
  MosqueQuestionnaire,
  InsuranceCoverage,
  InsuranceRequest,
  InsuranceDocument,
  NotificationItem,
  RequestStatus,
  EndorsementRecord,
  EndorsementType,
} from '../types/insurance';
import { calculateBasePrice, calculateCoverages } from '../utils/calculator';
import { getTodayJalali, formatToJalali, formatDateTimeJalali, addDaysJalali } from '../utils/persianDate';
import { parseCurrentRoute, navigateTo, DJANGO_PATHS } from '../utils/router';
import { apiFetch, ensureCsrfToken, setCsrfToken, setAuthToken } from '../utils/api';

interface PortalContextType {
  currentUser: UserProfile | null;
  setCurrentUser: (user: UserProfile | null) => void;
  logout: () => void;

  // URL Routing
  currentPath: string;
  activeView: string;
  setActiveView: (view: string) => void;
  activeFormStep: number;
  setActiveFormStep: (step: number) => void;
  navigate: (path: string, params?: Record<string, string | number | boolean | undefined>, replace?: boolean) => void;

  // Mosque Management
  mosques: MosqueRegistration[];
  selectedMosqueId: string;
  setSelectedMosqueId: (id: string) => void;
  currentMosque: MosqueRegistration | undefined;
  isCreatingNewMosque: boolean;
  setIsCreatingNewMosque: (val: boolean) => void;
  startNewMosque: () => void;

  // Sub-data for current mosque
  persons: Record<string, PersonInfo[]>;
  buildings: Record<string, BuildingInformation>;
  trustees: Record<string, TrusteesBoard>;
  questionnaires: Record<string, MosqueQuestionnaire>;
  coverages: Record<string, InsuranceCoverage>;

  // Requests & Policies
  requests: InsuranceRequest[];
  currentRequest: InsuranceRequest | undefined;

  // Actions
  createMosque: (data: Omit<MosqueRegistration, 'id'>) => Promise<string>;
  saveMosque: (data: Partial<MosqueRegistration>, mosqueIdOverride?: string) => Promise<boolean>;
  savePersons: (mosqueId: string, persons: PersonInfo[]) => Promise<boolean>;
  saveBuilding: (mosqueId: string, building: BuildingInformation) => Promise<boolean>;
  saveTrustees: (mosqueId: string, trustees: TrusteesBoard) => Promise<boolean>;
  saveQuestionnaire: (mosqueId: string, q: MosqueQuestionnaire) => Promise<boolean>;
  saveCoverage: (
    mosqueId: string,
    coverage: InsuranceCoverage,
    submitRequest?: boolean
  ) => Promise<{ ok: boolean; insuranceId?: string; trackingCode?: string }>;

  submitInsuranceRequest: (mosqueId: string, coverageOverride?: InsuranceCoverage) => Promise<string>;
  uploadDocument: (requestId: string, doc: Omit<InsuranceDocument, 'id' | 'uploadedAt' | 'status'>) => void;
  deleteDocument: (requestId: string, docId: string) => void;
  verifyDocument: (requestId: string, docId: string, status: 'verified' | 'rejected', reason?: string) => void;

  updateRequestStatus: (requestId: string, status: RequestStatus, comment?: string) => void;
  processPayment: (requestId: string, paymentData: { cardMask: string; bankName: string }) => Promise<boolean>;
  requestEndorsement: (
    requestId: string,
    requestType: EndorsementType,
    details: string,
    attachedDocName?: string
  ) => void;
  reviewEndorsement: (
    requestId: string,
    endorsementId: string,
    status: 'approved' | 'rejected',
    adminNotes: string,
    premiumDifference?: number
  ) => void;
  payEndorsement: (
    requestId: string,
    endorsementId: string,
    paymentData?: { cardMask?: string; bankName?: string }
  ) => Promise<boolean>;

  // Notifications
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  sendNotification: (
    title: string,
    message: string,
    type: NotificationItem['type'],
    channel: NotificationItem['channel'],
    metadata?: NotificationItem['metadata']
  ) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Policy locks & conditions
  hasActivePolicy: (mosqueId: string) => boolean;
  getActivePolicy: (mosqueId: string) => InsuranceRequest | undefined;
  resetDemoData: () => void;

  // Slide-out Drawer Menu State
  isMenuOpen: boolean;
  setIsMenuOpen: (open: boolean) => void;
  toggleMenu: () => void;

  // Flash warning/info messages matching Django messages framework
  flashMessage: { type: 'warning' | 'error' | 'success' | 'info'; text: string } | null;
  setFlashMessage: (msg: { type: 'warning' | 'error' | 'success' | 'info'; text: string } | null) => void;
}

const defaultBuilding: BuildingInformation = {
  total_land_area: 500,
  total_bulding_area: 400,
  user_type: 'مذهبی و عبادی',
  structure_type: 'اسکلت بتنی',
  structure_age: 10,
  structure_meterage: 400,
};

const defaultTrustees: TrusteesBoard = {
  number_TrusteesBoard: 5,
  boss_fullname: '',
  boss_nationalcode: '',
  boss_phone: '',
  boss_birthday: '',
  secretary_fullname: '',
  secretary_nationalcode: '',
  secretary_phone: '',
  secretary_birthday: '',
};

const defaultQuestionnaire: MosqueQuestionnaire = {
  bimeHavades: false,
  dakhelRahn: false,
  dakhelVagozar: false,
  kharejMalek: false,
  fireExtinguishers: true,
  emergencyExit: true,
};

const defaultCoverage: InsuranceCoverage = {
  vahanele_motori: true,
  hazine_pezezhki: true,
  jange_az_sanavi: false,
  masouliat_ashkhas_sevom: true,
  tedad_diyat: true,
  masouliat_mojri: false,
  tabareh_66: true,
  tabareh_66_person: 500_000_000,
  tabareh_66_total: 2_000_000_000,
  mamooriat_kharej: true,
  mamooriat_kharej_person: 300_000_000,
  mamooriat_kharej_total: 1_200_000_000,
  gharamat_roozane: true,
  gharamat_roozane_person: 1_000_000,
  gharamat_roozane_total: 60_000_000,
  hazine_kargoshay: true,
  hazine_kargoshay_person: 50_000_000,
  hazine_kargoshay_total: 200_000_000,
  die_increase: true,
  die_increase_option: '2',
};

const PortalContext = createContext<PortalContextType | undefined>(undefined);

export const PortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Current logged in user (hydrated from localStorage and verified with backend session)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('mosque_current_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        localStorage.removeItem('mosque_current_user');
      }
    }
    return null;
  });

  // URL State
  const [routeState, setRouteState] = useState(() => parseCurrentRoute());
  const [activeView, setActiveViewRaw] = useState<string>(routeState.view);
  const [activeFormStep, setActiveFormStep] = useState<number>(routeState.step || 1);
  const [selectedMosqueId, setSelectedMosqueIdRaw] = useState<string>(routeState.mosqueId || '');
  const [isCreatingNewMosque, setIsCreatingNewMosque] = useState<boolean>(false);
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [flashMessage, setFlashMessage] = useState<{
    type: 'warning' | 'error' | 'success' | 'info';
    text: string;
  } | null>(null);

  const setSelectedMosqueId = useCallback((id: string) => {
    setIsCreatingNewMosque(false);
    setSelectedMosqueIdRaw(id);
  }, []);

  // Pre-warm CSRF token on initial load
  useEffect(() => {
    ensureCsrfToken().catch(() => {});
  }, []);

  // Sync route on popstate
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseCurrentRoute();
      setRouteState(parsed);
      setActiveViewRaw(parsed.view);
      if (parsed.step) setActiveFormStep(parsed.step);
      if (parsed.mosqueId) {
        setIsCreatingNewMosque(false);
        setSelectedMosqueIdRaw(parsed.mosqueId);
      }
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback(
    (path: string, params?: Record<string, string | number | boolean | undefined>, replace = false) => {
      navigateTo(path, params, replace);
      const parsed = parseCurrentRoute();
      setRouteState(parsed);
      setActiveViewRaw(parsed.view);
      if (parsed.step) setActiveFormStep(parsed.step);
      if (parsed.mosqueId) {
        setIsCreatingNewMosque(false);
        setSelectedMosqueIdRaw(parsed.mosqueId);
      }
    },
    []
  );

  const startNewMosque = useCallback(() => {
    setIsCreatingNewMosque(true);
    setActiveFormStep(1);
    navigate(DJANGO_PATHS.mainform);
  }, [navigate]);

  const setActiveView = useCallback(
    (view: string) => {
      setActiveViewRaw(view);
      const mosqueParam = selectedMosqueId ? { mosque_id: selectedMosqueId } : undefined;
      if (view === 'dashboard') navigate(DJANGO_PATHS.home);
      else if (view === 'forms') {
        const stepPaths = [
          DJANGO_PATHS.mainform,
          DJANGO_PATHS.personform,
          DJANGO_PATHS.buildform,
          DJANGO_PATHS.boardform,
          DJANGO_PATHS.questionform,
        ];
        const targetPath = stepPaths[activeFormStep - 1] || DJANGO_PATHS.mainform;
        navigate(targetPath, mosqueParam);
      } else if (view === 'coverage') navigate(DJANGO_PATHS.insurance, mosqueParam);
      else if (view === 'policies') navigate(DJANGO_PATHS.myinsurance);
      else if (view === 'documents') navigate(DJANGO_PATHS.documents, mosqueParam);
      else if (view === 'tracking') navigate(DJANGO_PATHS.tracking, mosqueParam);
      else if (view === 'payment') navigate(DJANGO_PATHS.pay, mosqueParam);
      else if (view === 'admin') navigate(DJANGO_PATHS.admin);
      else if (view === 'notifications') navigate(DJANGO_PATHS.notifications);
    },
    [activeFormStep, selectedMosqueId, navigate]
  );

  const toggleMenu = () => setIsMenuOpen((prev) => !prev);

  // State maps
  const [mosques, setMosques] = useState<MosqueRegistration[]>([]);
  const [persons, setPersons] = useState<Record<string, PersonInfo[]>>({});
  const [buildings, setBuildings] = useState<Record<string, BuildingInformation>>({});
  const [trustees, setTrustees] = useState<Record<string, TrusteesBoard>>({});
  const [questionnaires, setQuestionnaires] = useState<Record<string, MosqueQuestionnaire>>({});
  const [coverages, setCoverages] = useState<Record<string, InsuranceCoverage>>({});
  const [requests, setRequests] = useState<InsuranceRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  const showFlash = useCallback((type: 'warning' | 'error' | 'success' | 'info', text: string) => {
    setFlashMessage({ type, text });
    setTimeout(() => {
      setFlashMessage((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  // Load User Data from Backend API / SQLite using active server session
  const loadUserData = useCallback(async () => {
    try {
      const res = await apiFetch('/api/user-data/');
      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem('mosque_current_user');
        setAuthToken(null);
        setCurrentUser(null);
        return;
      }
      if (!res.ok) return;
      const data = await res.json();

      if (data.user) {
        localStorage.setItem('mosque_current_user', JSON.stringify(data.user));
        setCurrentUser((prev) =>
          prev && prev.id === data.user.id && prev.username === data.user.username ? prev : data.user
        );
      }

      if (Array.isArray(data.mosques) && data.mosques.length > 0) {
        setMosques(data.mosques);
        setSelectedMosqueIdRaw((prev) => {
          if (prev && data.mosques.some((m: MosqueRegistration) => m.id === prev)) return prev;
          return data.mosques[0].id;
        });
      } else {
        setMosques([]);
        setSelectedMosqueIdRaw('');
      }

      setPersons(data.persons || {});
      setBuildings(data.buildings || {});
      setTrustees(data.trustees || {});
      setQuestionnaires(data.questionnaires || {});
      setCoverages(data.coverages || {});

      if (data.rawInsurances && Array.isArray(data.rawInsurances)) {
        const mappedReqs: InsuranceRequest[] = data.rawInsurances.map((ins: any) => {
          const mId = String(ins.cov_mosque_id || (data.mosques?.[0] ? data.mosques[0].id : ''));
          const targetMosque = data.mosques?.find((m: any) => m.id === mId) || {
            id: mId,
            mosque_name: 'مسجدی ثبت نشده',
            mosque_id: '',
            mosque_Capacity: 0,
            mosque_postalcode: '',
            mosque_address: '',
            mosque_phone: '',
            created_phone: '',
            province: 'تهران',
            city: 'تهران',
            create_date: getTodayJalali(),
          };

          const bldg = data.buildings?.[mId] || defaultBuilding;
          const cov = data.coverages?.[mId] || defaultCoverage;
          const basePrice = calculateBasePrice(bldg);
          const { details, coverageTotal, finalTotal } = calculateCoverages(basePrice, cov);

          const createdAtJalali = ins.created_at
            ? formatDateTimeJalali(ins.created_at)
            : formatDateTimeJalali(new Date());
          const updatedAtJalali = ins.updated_at
            ? formatDateTimeJalali(ins.updated_at)
            : createdAtJalali;
          const issuedAtRaw = ins.issued_at || null;
          const policyIssueDate = issuedAtRaw ? formatToJalali(issuedAtRaw) : undefined;
          const policyStartDate = ins.start_date_jalali
            ? formatToJalali(ins.start_date_jalali)
            : issuedAtRaw
            ? addDaysJalali(issuedAtRaw, 1)
            : undefined;
          const policyExpiryDate = ins.valid_until_jalali
            ? formatToJalali(ins.valid_until_jalali)
            : issuedAtRaw
            ? addDaysJalali(issuedAtRaw, 365)
            : ins.valid_until
            ? formatToJalali(ins.valid_until)
            : undefined;

          return {
            id: `req-${ins.id}`,
            trackingCode: ins.tracking_code
              ? String(ins.tracking_code)
              : String(1_000_000 + Number(ins.id || 0)),
            userId: String(ins.signup_id),
            mosqueId: mId,
            status: (ins.status || 'pending_review') as RequestStatus,
            statusHistory: [
              {
                status: ins.status || 'pending_review',
                title: ins.status === 'issued' ? 'بیمه‌نامه رسمی فعال' : 'درخواست ثبت شده در سامانه',
                timestamp: createdAtJalali,
                comment: 'پرونده ثبت شده در سامانه جامع مساجد',
                author: 'سیستم ثبت مرکزی',
              },
            ],
            mosque: targetMosque,
            persons: data.persons?.[mId] || [],
            building: bldg,
            trustees: data.trustees?.[mId] || defaultTrustees,
            questionnaire: data.questionnaires?.[mId] || defaultQuestionnaire,
            coverage: cov,
            basePrice,
            coverageDetails: details,
            coverageTotal,
            finalTotal: Number(ins.premium_quote) || finalTotal,
            documents: [],
            createdAt: createdAtJalali,
            updatedAt: updatedAtJalali,
            policyIssueDate,
            policyStartDate,
            policyExpiryDate,
            policyFileUrl: (() => {
              const rawUrl = typeof ins.policy_image === 'string' ? ins.policy_image.trim() : '';
              if (!rawUrl) return undefined;
              if (
                (rawUrl.startsWith('/') && !rawUrl.startsWith('//')) ||
                /^https?:\/\//i.test(rawUrl) ||
                /^data:(application\/pdf|image\/(png|jpeg|jpg|webp));base64,/i.test(rawUrl)
              ) {
                return rawUrl;
              }
              return undefined;
            })(),
            policyFileName: ins.policy_file_name || (ins.policy_image ? 'بیمه‌نامه-رسمی-مسجد.pdf' : undefined),
          };
        });

        setRequests(mappedReqs);
      } else {
        setRequests([]);
      }
    } catch (e) {
      console.error('Error loading user data from backend:', e);
    }
  }, []);

  useEffect(() => {
    loadUserData();
  }, [currentUser?.id, loadUserData]);

  const currentMosque = mosques.find((m) => m.id === selectedMosqueId) || mosques[0];
  const currentRequest = requests.find((r) => r.mosqueId === selectedMosqueId) || requests[0];

  const unreadNotificationCount = notifications.filter((n) => !n.isRead).length;

  const isPaidOrIssuedStatus = (req: InsuranceRequest): boolean =>
    req.status === 'paid' ||
    req.status === 'issuing' ||
    req.status === 'payment_completed' ||
    req.status === 'issued' ||
    Boolean(req.payment);

  const hasActivePolicy = useCallback(
    (mosqueId: string): boolean => {
      if (!mosqueId) return false;
      return requests.some((r) => r.mosqueId === mosqueId && isPaidOrIssuedStatus(r));
    },
    [requests]
  );

  const getActivePolicy = useCallback(
    (mosqueId: string): InsuranceRequest | undefined => {
      if (!mosqueId) return undefined;
      return (
        requests.find((r) => r.mosqueId === mosqueId && r.status === 'issued') ||
        requests.find((r) => r.mosqueId === mosqueId && isPaidOrIssuedStatus(r))
      );
    },
    [requests]
  );

  const logout = async () => {
    try {
      await apiFetch('/account/logout/', { method: 'POST' });
    } catch {
      // ignore network error during logout
    }
    localStorage.removeItem('mosque_current_user');
    localStorage.removeItem('mosque_admin_auth');
    setAuthToken(null);
    setCsrfToken(null);
    setCurrentUser(null);
    setMosques([]);
    setPersons({});
    setBuildings({});
    setTrustees({});
    setQuestionnaires({});
    setCoverages({});
    setRequests([]);
    setSelectedMosqueIdRaw('');
    setIsCreatingNewMosque(false);
    navigate(DJANGO_PATHS.login);
  };

  const createMosque = async (data: Omit<MosqueRegistration, 'id'>): Promise<string> => {
    if (!currentUser) {
      showFlash('error', 'ابتدا وارد حساب کاربری خود شوید');
      return '';
    }

    try {
      const res = await apiFetch('/account/mainform/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success || !result.mosqueId) {
        showFlash('error', result.error || 'خطا در ثبت اطلاعات مسجد در پایگاه داده');
        return '';
      }

      const newId = String(result.mosqueId);
      const newMosque: MosqueRegistration = {
        ...data,
        id: newId,
        create_date: data.create_date || getTodayJalali(),
        mosque_id: result.mosque_id ? String(result.mosque_id) : data.mosque_id,
      };

      setIsCreatingNewMosque(false);
      setMosques((prev) => [newMosque, ...prev.filter((m) => m.id !== newId)]);
      setSelectedMosqueIdRaw(newId);

      setBuildings((prev) => (prev[newId] ? prev : { ...prev, [newId]: { ...defaultBuilding } }));
      setTrustees((prev) =>
        prev[newId]
          ? prev
          : {
              ...prev,
              [newId]: {
                ...defaultTrustees,
                boss_phone: data.created_phone || currentUser.phone,
              },
            }
      );
      setPersons((prev) => (prev[newId] ? prev : { ...prev, [newId]: [] }));
      setQuestionnaires((prev) => (prev[newId] ? prev : { ...prev, [newId]: { ...defaultQuestionnaire } }));
      setCoverages((prev) => (prev[newId] ? prev : { ...prev, [newId]: { ...defaultCoverage } }));

      showFlash('success', 'اطلاعات مسجد با موفقیت در پایگاه داده ثبت شد');
      return newId;
    } catch (e) {
      console.error('Failed to create mosque on server:', e);
      showFlash('error', 'خطا در ارتباط با سرور هنگام ثبت مسجد');
      return '';
    }
  };

  const saveMosque = async (
    data: Partial<MosqueRegistration>,
    mosqueIdOverride?: string
  ): Promise<boolean> => {
    const targetId = mosqueIdOverride || selectedMosqueId;
    if (!currentUser || !targetId) {
      showFlash('error', 'ابتدا مشخصات مسجد جدید را ثبت نمایید');
      return false;
    }

    try {
      const res = await apiFetch('/account/mainform/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mosqueId: targetId,
          ...data,
        }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) {
        showFlash('error', result.error || 'خطا در ذخیره‌سازی اطلاعات مسجد در پایگاه داده');
        return false;
      }

      setMosques((prev) =>
        prev.map((m) => (m.id === targetId ? { ...m, ...data } : m))
      );
      showFlash('success', 'مشخصات مسجد با موفقیت در پایگاه داده ذخیره شد');
      return true;
    } catch (e) {
      console.error('Save mosque error:', e);
      showFlash('error', 'خطا در ذخیره‌سازی اطلاعات مسجد در سامانه');
      return false;
    }
  };

  const savePersons = async (mosqueId: string, pList: PersonInfo[]): Promise<boolean> => {
    if (!mosqueId) {
      showFlash('error', 'ابتدا اطلاعات مسجد را ثبت نمایید');
      return false;
    }
    try {
      const res = await apiFetch('/account/personform/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mosqueId, persons: pList }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) {
        showFlash('error', result.error || 'خطا در ذخیره مشخصات خادمین در پایگاه داده');
        return false;
      }
      setPersons((prev) => ({ ...prev, [mosqueId]: pList }));
      showFlash('success', 'مشخصات خادمین با موفقیت در پایگاه داده ذخیره شد');
      return true;
    } catch (e) {
      console.error('Save person error:', e);
      showFlash('error', 'خطا در ذخیره مشخصات خادمین در سامانه');
      return false;
    }
  };

  const saveBuilding = async (mosqueId: string, bData: BuildingInformation): Promise<boolean> => {
    if (!mosqueId) {
      showFlash('error', 'ابتدا اطلاعات مسجد را ثبت نمایید');
      return false;
    }
    try {
      const res = await apiFetch('/account/buildform/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mosqueId, ...bData }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) {
        showFlash('error', result.error || 'خطا در ذخیره اطلاعات ساختمان در پایگاه داده');
        return false;
      }
      setBuildings((prev) => ({ ...prev, [mosqueId]: bData }));
      showFlash('success', 'اطلاعات ساختمان و سازه مسجد در پایگاه داده ذخیره شد');
      return true;
    } catch (e) {
      console.error('Save building error:', e);
      showFlash('error', 'خطا در ذخیره مشخصات ساختمان در سامانه');
      return false;
    }
  };

  const saveTrustees = async (mosqueId: string, tData: TrusteesBoard): Promise<boolean> => {
    if (!mosqueId) {
      showFlash('error', 'ابتدا اطلاعات مسجد را ثبت نمایید');
      return false;
    }
    try {
      const res = await apiFetch('/account/boardform/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mosqueId, ...tData }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) {
        showFlash('error', result.error || 'خطا در ذخیره اطلاعات هیأت امنا در پایگاه داده');
        return false;
      }
      setTrustees((prev) => ({ ...prev, [mosqueId]: tData }));
      showFlash('success', 'اطلاعات هیأت امنای مسجد در پایگاه داده ثبت گردید');
      return true;
    } catch (e) {
      console.error('Save trustees error:', e);
      showFlash('error', 'خطا در ذخیره هیأت امنا در سامانه');
      return false;
    }
  };

  const saveQuestionnaire = async (mosqueId: string, qData: MosqueQuestionnaire): Promise<boolean> => {
    if (!mosqueId) {
      showFlash('error', 'ابتدا اطلاعات مسجد را ثبت نمایید');
      return false;
    }
    try {
      const res = await apiFetch('/account/questionform/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mosqueId, ...qData }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) {
        showFlash('error', result.error || 'خطا در ثبت پرسشنامه ایمنی در پایگاه داده');
        return false;
      }
      setQuestionnaires((prev) => ({ ...prev, [mosqueId]: qData }));
      showFlash('success', 'پرسشنامه ایمنی مسجد با موفقیت در پایگاه داده ثبت شد');
      return true;
    } catch (e) {
      console.error('Save questionnaire error:', e);
      showFlash('error', 'خطا در ذخیره پرسشنامه ایمنی در سامانه');
      return false;
    }
  };

  const saveCoverage = async (
    mosqueId: string,
    cData: InsuranceCoverage,
    submitRequest = false
  ): Promise<{ ok: boolean; insuranceId?: string; trackingCode?: string }> => {
    if (!currentUser || !mosqueId) return { ok: false };

    if (hasActivePolicy(mosqueId)) {
      showFlash(
        'warning',
        'حق بیمه این مسجد پرداخت شده و پرونده در صف صدور یا فعال است. امکان افزودن پوشش جدید وجود ندارد؛ برای تغییرات از بخش الحاقیه اقدام فرمایید.'
      );
      return { ok: false };
    }

    setCoverages((prev) => ({ ...prev, [mosqueId]: cData }));

    try {
      const res = await apiFetch('/insurance/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mosqueId,
          coverage: cData,
          isEndorsement: hasActivePolicy(mosqueId),
          submitRequest,
        }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) {
        showFlash('error', result.error || 'خطا در ثبت پوشش‌های بیمه در پایگاه داده');
        return { ok: false };
      }

      if (submitRequest) {
        showFlash('success', 'تعهدات و محاسبات بیمه با فرمول مصوب در پایگاه داده ذخیره شد');
      }
      return {
        ok: true,
        insuranceId: result.insuranceId ? String(result.insuranceId) : undefined,
        trackingCode: result.trackingCode ? String(result.trackingCode) : undefined,
      };
    } catch (e) {
      console.error('Save coverage error:', e);
      showFlash('error', 'خطا در ثبت پوشش‌های بیمه در سامانه');
      return { ok: false };
    }
  };

  const submitInsuranceRequest = async (
    mosqueId: string,
    coverageOverride?: InsuranceCoverage
  ): Promise<string> => {
    if (!currentUser || !mosqueId) return '';
    const mosque = mosques.find((m) => m.id === mosqueId) || currentMosque;
    if (!mosque) return '';

    const bldg = buildings[mosqueId] || defaultBuilding;
    const pList = persons[mosqueId] || [];
    const trst = trustees[mosqueId] || defaultTrustees;
    const qData = questionnaires[mosqueId] || defaultQuestionnaire;
    const cov = coverageOverride || coverages[mosqueId] || defaultCoverage;

    const saveRes = await saveCoverage(mosqueId, cov, true);
    if (!saveRes.ok) return '';

    const basePrice = calculateBasePrice(bldg);
    const { details, coverageTotal, finalTotal } = calculateCoverages(basePrice, cov);

    const dbInsId = saveRes.insuranceId;
    const trackingCode =
      saveRes.trackingCode || String(Math.floor(1_000_000 + Math.random() * 9_000_000));
    const newReqId = dbInsId ? `req-${dbInsId}` : `req-${Date.now()}`;
    const nowDateTime = formatDateTimeJalali(new Date());

    const newRequest: InsuranceRequest = {
      id: newReqId,
      trackingCode,
      userId: currentUser.id,
      mosqueId,
      status: 'pending_review',
      statusHistory: [
        {
          status: 'pending_review',
          title: 'ثبت و ارسال پرونده به کارشناس',
          timestamp: nowDateTime,
          comment: 'اطلاعات مسجد، خادمین، بنا و سقف پوشش‌ها در سامانه ثبت شد.',
          author: currentUser.fullName,
        },
      ],
      mosque,
      persons: pList,
      building: bldg,
      trustees: trst,
      questionnaire: qData,
      coverage: cov,
      basePrice,
      coverageDetails: details,
      coverageTotal,
      finalTotal,
      documents: requests.find((r) => r.mosqueId === mosqueId)?.documents || [],
      createdAt: nowDateTime,
      updatedAt: nowDateTime,
    };

    setRequests((prev) => [newRequest, ...prev.filter((r) => r.mosqueId !== mosqueId)]);
    return newReqId;
  };

  const uploadDocument = (requestId: string, doc: Omit<InsuranceDocument, 'id' | 'uploadedAt' | 'status'>) => {
    const newDoc: InsuranceDocument = {
      id: `doc-${Date.now()}`,
      ...doc,
      uploadedAt: getTodayJalali(),
      status: 'pending',
    };

    setRequests((prev) =>
      prev.map((r) => (r.id === requestId ? { ...r, documents: [newDoc, ...r.documents] } : r))
    );
  };

  const deleteDocument = (requestId: string, docId: string) => {
    setRequests((prev) =>
      prev.map((r) =>
        r.id === requestId ? { ...r, documents: r.documents.filter((d) => d.id !== docId) } : r
      )
    );
  };

  const verifyDocument = (requestId: string, docId: string, status: 'verified' | 'rejected', reason?: string) => {
    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== requestId) return r;
        const updatedDocs = r.documents.map((d) =>
          d.id === docId ? { ...d, status, rejectionReason: reason } : d
        );
        return { ...r, documents: updatedDocs };
      })
    );
  };

  const updateRequestStatus = (requestId: string, status: RequestStatus) => {
    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== requestId) return r;
        return { ...r, status, updatedAt: getTodayJalali() };
      })
    );
  };

  const processPayment = async (
    requestId: string,
    paymentData: { cardMask: string; bankName: string }
  ): Promise<boolean> => {
    const targetReq = requests.find((r) => r.id === requestId);
    if (!targetReq) return false;

    const serial = Math.floor(100000 + Math.random() * 900000);
    const refId = `SHAP-${Math.floor(1000000 + Math.random() * 9000000)}`;
    const authority = `A000000000000000000000000000${serial}`;
    const today = getTodayJalali();

    try {
      const res = await apiFetch('/pay/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          insuranceId: targetReq.id.replace('req-', ''),
          mosqueId: targetReq.mosqueId,
          amount: targetReq.finalTotal,
          cardMask: paymentData.cardMask,
          bankName: paymentData.bankName,
        }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || result.success === false) {
        showFlash('error', result.error || 'خطا در ثبت تراکنش پرداخت در پایگاه داده');
        return false;
      }
    } catch (e) {
      console.error('Error posting payment:', e);
      showFlash('error', 'خطا در ارتباط با سرور پرداخت');
      return false;
    }

    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== requestId) return r;
        return {
          ...r,
          status: 'issuing',
          statusHistory: [
            ...r.statusHistory,
            {
              status: 'issuing',
              title: 'پرداخت موفق و در حال صدور',
              timestamp: today,
              comment:
                'حق بیمه واریز شد. وضعیت پرونده به «در حال صدور» تغییر یافت. منتظر صدور و بارگذاری فایل بیمه‌نامه توسط کارشناس باشید.',
              author: 'درگاه پرداخت شاپرک',
            },
          ],
          payment: {
            amount: targetReq.finalTotal,
            authority,
            refId,
            paidAt: today,
            cardMask: paymentData.cardMask,
            bankName: paymentData.bankName,
            trackingNumber: `TRK-${serial}`,
          },
        };
      })
    );

    showFlash('success', 'پرداخت با موفقیت انجام شد و وضعیت پرونده به «در حال صدور» تغییر یافت');
    return true;
  };

  const requestEndorsement = (
    requestId: string,
    requestType: EndorsementType,
    details: string,
    attachedDocName?: string
  ) => {
    const today = getTodayJalali();
    const newEndorsement: EndorsementRecord = {
      id: `end-${Date.now()}`,
      insuranceId: requestId,
      requestType,
      details,
      attachedDocName,
      status: 'pending',
      premiumDifference: 0,
      createdAt: today,
    };

    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== requestId) return r;
        return {
          ...r,
          endorsementRequested: true,
          endorsementNotes: details,
          endorsements: [newEndorsement, ...(r.endorsements || [])],
        };
      })
    );
  };

  const reviewEndorsement = (
    requestId: string,
    endorsementId: string,
    status: 'approved' | 'rejected',
    adminNotes: string,
    premiumDifference = 0
  ) => {
    const today = getTodayJalali();
    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== requestId) return r;
        const currentEndorsements = r.endorsements || [];
        const endorsementNumber =
          status === 'approved'
            ? `الحاقیه ${currentEndorsements.filter((e) => e.status === 'approved').length + 1} - ${r.trackingCode}`
            : undefined;

        const updatedEndorsements = currentEndorsements.map((e) =>
          e.id === endorsementId
            ? {
                ...e,
                status,
                adminNotes,
                premiumDifference,
                reviewedAt: today,
                endorsementNumber: endorsementNumber || e.endorsementNumber,
              }
            : e
        );

        return {
          ...r,
          endorsements: updatedEndorsements,
          finalTotal: status === 'approved' ? r.finalTotal + premiumDifference : r.finalTotal,
        };
      })
    );
  };

  const payEndorsement = async (
    requestId: string,
    endorsementId: string,
    paymentData?: { cardMask?: string; bankName?: string }
  ): Promise<boolean> => {
    const numericEndId = parseInt(endorsementId.replace('end-', ''), 10) || 1;
    try {
      const res = await apiFetch('/api/endorsement/pay/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endorsementId: numericEndId,
          cardMask: paymentData?.cardMask || '۶۰۳۷-۹۹**-****-۴۴۵۲',
          bankName: paymentData?.bankName || 'سامانه شاپرک',
        }),
      });
      if (!res.ok) return false;
    } catch (e) {
      console.error('Error paying endorsement:', e);
      return false;
    }

    const today = getTodayJalali();
    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== requestId) return r;
        const updatedEndorsements = (r.endorsements || []).map((e) =>
          e.id === endorsementId
            ? {
                ...e,
                status: 'payment_completed_pending_registration' as const,
                reviewedAt: today,
              }
            : e
        );
        return {
          ...r,
          endorsements: updatedEndorsements,
        };
      })
    );

    return true;
  };

  const sendNotification = (
    title: string,
    message: string,
    type: NotificationItem['type'],
    channel: NotificationItem['channel'],
    metadata?: NotificationItem['metadata']
  ) => {
    if (!currentUser) return;
    const newNotif: NotificationItem = {
      id: `notif-${Date.now()}`,
      userId: currentUser.id,
      title,
      message,
      type,
      channel,
      createdAt: getTodayJalali(),
      isRead: false,
      metadata,
    };
    setNotifications((prev) => [newNotif, ...prev]);
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  };

  const markAllNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  };

  const resetDemoData = () => {
    logout();
  };

  return (
    <PortalContext.Provider
      value={{
        currentUser,
        setCurrentUser,
        logout,
        currentPath: routeState.path,
        activeView,
        setActiveView,
        activeFormStep,
        setActiveFormStep,
        navigate,
        mosques,
        selectedMosqueId,
        setSelectedMosqueId,
        currentMosque,
        isCreatingNewMosque,
        setIsCreatingNewMosque,
        startNewMosque,
        persons,
        buildings,
        trustees,
        questionnaires,
        coverages,
        requests,
        currentRequest,
        createMosque,
        saveMosque,
        savePersons,
        saveBuilding,
        saveTrustees,
        saveQuestionnaire,
        saveCoverage,
        submitInsuranceRequest,
        uploadDocument,
        deleteDocument,
        verifyDocument,
        updateRequestStatus,
        processPayment,
        requestEndorsement,
        reviewEndorsement,
        payEndorsement,
        notifications,
        unreadNotificationCount,
        sendNotification,
        markNotificationRead,
        markAllNotificationsRead,
        hasActivePolicy,
        getActivePolicy,
        resetDemoData,
        isMenuOpen,
        setIsMenuOpen,
        toggleMenu,
        flashMessage,
        setFlashMessage,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
};

export const usePortal = () => {
  const context = useContext(PortalContext);
  if (!context) {
    throw new Error('usePortal must be used within a PortalProvider');
  }
  return context;
};
