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
import { getTodayJalali, calculateExpiryDate } from '../utils/persianDate';
import { parseCurrentRoute, navigateTo, DJANGO_PATHS } from '../utils/router';

const STORAGE_KEY = 'mosque_insurance_portal_v3';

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
  saveMosque: (data: Partial<MosqueRegistration>) => Promise<void>;
  savePersons: (mosqueId: string, persons: PersonInfo[]) => Promise<void>;
  saveBuilding: (mosqueId: string, building: BuildingInformation) => Promise<void>;
  saveTrustees: (mosqueId: string, trustees: TrusteesBoard) => Promise<void>;
  saveQuestionnaire: (mosqueId: string, q: MosqueQuestionnaire) => Promise<void>;
  saveCoverage: (mosqueId: string, coverage: InsuranceCoverage) => Promise<void>;
  
  submitInsuranceRequest: (mosqueId: string) => Promise<string>;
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
  total_land_area: 850,
  total_bulding_area: 600,
  user_type: 'مذهبی و عبادی',
  structure_type: 'اسکلت بتنی',
  structure_age: 8,
  structure_meterage: 600,
};

const defaultTrustees: TrusteesBoard = {
  number_TrusteesBoard: 5,
  boss_fullname: 'حاج محمدحسین رضایی',
  boss_nationalcode: '0058491234',
  boss_phone: '09121234567',
  boss_birthday: '۱۳۴۲/۰۵/۱۰',
  secretary_fullname: 'علی‌اکبر محمدی',
  secretary_nationalcode: '0069482711',
  secretary_phone: '09129876543',
  secretary_birthday: '۱۳۵۵/۰۹/۲۰',
};

const defaultPersons: PersonInfo[] = [
  {
    id: 'p1',
    servan_number: 1,
    fullname_servan: 'حسن کریمی',
    person_role: 'خادم ثابت و امور اداری',
    phone: '09351234567',
    national_id: '0071239845',
  },
  {
    id: 'p2',
    servan_number: 2,
    fullname_servan: 'سید جواد حسینی',
    person_role: 'موذن و امور فنی و تأسیساتی',
    phone: '09362345678',
    national_id: '0089876543',
  },
];

const defaultQuestionnaire: MosqueQuestionnaire = {
  bimeHavades: true,
  dakhelRahn: false,
  dakhelVagozar: false,
  kharejMalek: true,
  fireExtinguishers: true,
  emergencyExit: true,
};

const defaultCoverage: InsuranceCoverage = {
  vahanele_motori: true,
  hazine_pezezhki: true,
  jange_az_sanavi: false,
  masouliat_ashkhas_sevom: true,
  tedad_diyat: true,
  masouliat_mojri: true,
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
  // Current logged in user (isolated per user)
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem('mosque_current_user');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        // ignore
      }
    }
    // Default initial user
    return {
      id: '10',
      username: 'admin',
      fullName: 'مدیریت و کارشناس ارشد اوقاف',
      phone: '09121234567',
      email: 'admin2@gmail.com',
      role: 'auditor',
    };
  });

  // URL State
  const [routeState, setRouteState] = useState(() => parseCurrentRoute());
  const [activeView, setActiveViewRaw] = useState<string>(routeState.view);
  const [activeFormStep, setActiveFormStep] = useState<number>(routeState.step || 1);
  const [selectedMosqueId, setSelectedMosqueId] = useState<string>(routeState.mosqueId || '');
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [flashMessage, setFlashMessage] = useState<{ type: 'warning' | 'error' | 'success' | 'info'; text: string } | null>(null);

  // Sync route on popstate
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseCurrentRoute();
      setRouteState(parsed);
      setActiveViewRaw(parsed.view);
      if (parsed.step) setActiveFormStep(parsed.step);
      if (parsed.mosqueId) setSelectedMosqueId(parsed.mosqueId);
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
      if (parsed.mosqueId) setSelectedMosqueId(parsed.mosqueId);
    },
    []
  );

  const setActiveView = useCallback(
    (view: string) => {
      setActiveViewRaw(view);
      if (view === 'dashboard') navigate(DJANGO_PATHS.home);
      else if (view === 'forms') {
        const stepPaths = ['/account/mainform/', '/account/personform/', '/account/buildform/', '/account/boardform/'];
        const targetPath = stepPaths[activeFormStep - 1] || DJANGO_PATHS.mainform;
        navigate(targetPath, { mosque_id: selectedMosqueId });
      } else if (view === 'coverage') navigate(DJANGO_PATHS.insurance, { mosque_id: selectedMosqueId });
      else if (view === 'policies') navigate(DJANGO_PATHS.myinsurance);
      else if (view === 'documents') navigate(DJANGO_PATHS.documents, { mosque_id: selectedMosqueId });
      else if (view === 'tracking') navigate(DJANGO_PATHS.tracking, { mosque_id: selectedMosqueId });
      else if (view === 'payment') navigate(DJANGO_PATHS.pay, { mosque_id: selectedMosqueId });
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

  // Load User Data from Backend API / SQLite
  const loadUserData = useCallback(async (user: UserProfile) => {
    try {
      const res = await fetch(`/api/user-data/?userId=${user.id}&username=${user.username}`);
      if (!res.ok) return;
      const data = await res.json();

      if (data.mosques && data.mosques.length > 0) {
        setMosques(data.mosques);
        setSelectedMosqueId((prev) => {
          if (prev && data.mosques.some((m: any) => m.id === prev)) return prev;
          return data.mosques[0].id;
        });
      } else {
        // If brand new user with no mosques yet
        setMosques([]);
      }

      if (data.persons) setPersons(data.persons);
      if (data.buildings) setBuildings(data.buildings);
      if (data.trustees) setTrustees(data.trustees);
      if (data.questionnaires) setQuestionnaires(data.questionnaires);
      if (data.coverages) setCoverages(data.coverages);

      // Transform raw insurances into rich InsuranceRequest array
      if (data.rawInsurances && Array.isArray(data.rawInsurances)) {
        const mappedReqs: InsuranceRequest[] = data.rawInsurances.map((ins: any) => {
          const mId = String(ins.cov_mosque_id || (data.mosques[0] ? data.mosques[0].id : '1'));
          const targetMosque = data.mosques.find((m: any) => m.id === mId) || {
            id: mId,
            mosque_name: 'مسجد ثبت شده',
            mosque_id: '1000',
            mosque_Capacity: 300,
            mosque_postalcode: '1111111111',
            mosque_address: 'تهران',
            mosque_phone: '021000000',
            created_phone: '09120000000',
            province: 'تهران',
            city: 'تهران',
            create_date: '۱۴۰۳/۰۴/۱۲',
          };

          return {
            id: `req-${ins.id}`,
            trackingCode: `MQ-1403-${ins.id + 1000}`,
            userId: String(ins.signup_id),
            mosqueId: mId,
            status: ins.status as RequestStatus,
            statusHistory: [
              {
                status: ins.status,
                title: ins.status === 'issued' ? 'بیمه‌نامه رسمی فعال' : 'درخواست ثبت شده در سامانه',
                timestamp: '۱۴۰۳/۰۴/۱۲',
                comment: 'پرونده ثبت شده در سامانه جامع مساجد',
                author: 'سیستم ثبت مرکزی',
              },
            ],
            mosque: targetMosque,
            persons: data.persons[mId] || defaultPersons,
            building: data.buildings[mId] || defaultBuilding,
            trustees: data.trustees[mId] || defaultTrustees,
            questionnaire: data.questionnaires[mId] || defaultQuestionnaire,
            coverage: data.coverages[mId] || defaultCoverage,
            basePrice: 2000000,
            coverageDetails: {},
            coverageTotal: 3795000,
            finalTotal: ins.premium_quote || 5795000,
            documents: [],
            createdAt: '۱۴۰۳/۰۴/۱۲',
            updatedAt: '۱۴۰۳/۰۴/۱۲',
            policyNumber: ins.policy_number || (ins.status === 'issued' ? `۱۲/۱۴۰۳/${ins.id}8421` : undefined),
            policyIssueDate: ins.issued_at ? ins.issued_at.split('T')[0] : '۱۴۰۳/۰۴/۱۲',
            policyExpiryDate: ins.valid_until ? ins.valid_until.split('T')[0] : '۱۴۰۴/۰۴/۱۲',
            policyFileUrl: ins.policy_image || undefined,
            policyFileName: ins.policy_file_name || (ins.policy_image ? 'بیمه‌نامه-رسمی-مسجد.pdf' : undefined),
          };
        });

        setRequests(mappedReqs);
      }
    } catch (e) {
      console.error('Error loading user data from backend:', e);
    }
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadUserData(currentUser);
    }
  }, [currentUser, loadUserData]);

  const currentMosque = mosques.find((m) => m.id === selectedMosqueId) || mosques[0];
  const currentRequest = requests.find((r) => r.mosqueId === selectedMosqueId) || requests[0];

  const unreadNotificationCount = notifications.filter((n) => !n.isRead).length;

  const hasActivePolicy = useCallback(
    (mosqueId: string): boolean => {
      // فقط بیمه‌نامه‌هایی که تایید صدور خورده‌اند (status === 'issued') معتبر و فعال هستند
      return requests.some(
        (r) => r.mosqueId === mosqueId && r.status === 'issued'
      );
    },
    [requests]
  );

  const getActivePolicy = useCallback(
    (mosqueId: string): InsuranceRequest | undefined => {
      return (
        requests.find((r) => r.mosqueId === mosqueId && r.status === 'issued') ||
        requests.find((r) => r.mosqueId === mosqueId && (r.status === 'issuing' || r.status === 'paid'))
      );
    },
    [requests]
  );

  const logout = () => {
    localStorage.removeItem('mosque_current_user');
    localStorage.removeItem('mosque_admin_auth');
    setCurrentUser(null);
    navigate(DJANGO_PATHS.login);
  };

  const createMosque = async (data: Omit<MosqueRegistration, 'id'>): Promise<string> => {
    if (!currentUser) return '';

    try {
      const res = await fetch('/account/mainform/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          ...data,
        }),
      });
      const result = await res.json();
      const newId = result.mosqueId || `m-${Date.now()}`;

      const newMosque: MosqueRegistration = {
        ...data,
        id: String(newId),
        create_date: data.create_date || getTodayJalali(),
        mosque_id: data.mosque_id || String(Math.floor(100000 + Math.random() * 900000)),
      };

      setMosques((prev) => [newMosque, ...prev]);
      setSelectedMosqueId(String(newId));

      setBuildings((prev) => ({
        ...prev,
        [newId]: { ...defaultBuilding },
      }));

      setTrustees((prev) => ({
        ...prev,
        [newId]: {
          ...defaultTrustees,
          boss_phone: data.created_phone || currentUser.phone,
        },
      }));

      setPersons((prev) => ({ ...prev, [newId]: [] }));
      setQuestionnaires((prev) => ({ ...prev, [newId]: { ...defaultQuestionnaire } }));
      setCoverages((prev) => ({ ...prev, [newId]: { ...defaultCoverage } }));

      navigate(DJANGO_PATHS.mainform, { mosque_id: newId });
      return String(newId);
    } catch (e) {
      console.error('Failed to create mosque on server:', e);
      return '';
    }
  };

  const showFlash = useCallback((type: 'warning' | 'error' | 'success' | 'info', text: string) => {
    setFlashMessage({ type, text });
    setTimeout(() => {
      setFlashMessage((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  }, []);

  const saveMosque = async (data: Partial<MosqueRegistration>) => {
    if (!currentUser || !selectedMosqueId) return;

    setMosques((prev) =>
      prev.map((m) => (m.id === selectedMosqueId ? { ...m, ...data } : m))
    );

    try {
      const res = await fetch('/account/mainform/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          mosqueId: selectedMosqueId,
          ...data,
        }),
      });
      if (res.ok) {
        showFlash('success', 'مشخصات مسجد با موفقیت در سامانه ذخیره شد ✅');
      }
    } catch (e) {
      console.error('Save mosque error:', e);
      showFlash('error', 'خطا در ذخیره‌سازی اطلاعات مسجد در سامانه');
    }
  };

  const savePersons = async (mosqueId: string, pList: PersonInfo[]) => {
    setPersons((prev) => ({ ...prev, [mosqueId]: pList }));
    try {
      const res = await fetch('/account/personform/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mosqueId, persons: pList }),
      });
      if (res.ok) {
        showFlash('success', 'مشخصات خادمین در سامانه به‌روزرسانی شد ✅');
      }
    } catch (e) {
      console.error('Save person error:', e);
      showFlash('error', 'خطا در ذخیره مشخصات خادمین در سامانه');
    }
  };

  const saveBuilding = async (mosqueId: string, bData: BuildingInformation) => {
    setBuildings((prev) => ({ ...prev, [mosqueId]: bData }));
    try {
      const res = await fetch('/account/buildform/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mosqueId, ...bData }),
      });
      if (res.ok) {
        showFlash('success', 'اطلاعات ساختمان و سازه مسجد در سامانه ذخیره شد ✅');
      }
    } catch (e) {
      console.error('Save building error:', e);
      showFlash('error', 'خطا در ذخیره مشخصات ساختمان در سامانه');
    }
  };

  const saveTrustees = async (mosqueId: string, tData: TrusteesBoard) => {
    setTrustees((prev) => ({ ...prev, [mosqueId]: tData }));
    try {
      const res = await fetch('/account/boardform/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mosqueId, ...tData }),
      });
      if (res.ok) {
        showFlash('success', 'اطلاعات هیأت امنای مسجد در سامانه ثبت گردید ✅');
      }
    } catch (e) {
      console.error('Save trustees error:', e);
      showFlash('error', 'خطا در ذخیره هیأت امنا در سامانه');
    }
  };

  const saveQuestionnaire = async (mosqueId: string, qData: MosqueQuestionnaire) => {
    setQuestionnaires((prev) => ({ ...prev, [mosqueId]: qData }));
    showFlash('success', 'پرسشنامه ایمنی مسجد با موفقیت ثبت شد ✅');
  };

  const saveCoverage = async (mosqueId: string, cData: InsuranceCoverage) => {
    setCoverages((prev) => ({ ...prev, [mosqueId]: cData }));
    if (!currentUser) return;

    try {
      const res = await fetch('/insurance/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          mosqueId,
          coverage: cData,
          isEndorsement: hasActivePolicy(mosqueId),
        }),
      });
      if (res.ok) {
        showFlash('success', 'تعهدات و محاسبات بیمه با فرمول مصوب در سامانه ذخیره شد ✅');
      }
    } catch (e) {
      console.error('Save coverage error:', e);
      showFlash('error', 'خطا در ثبت پوشش‌های بیمه در سامانه');
    }
  };

  const submitInsuranceRequest = async (mosqueId: string): Promise<string> => {
    if (!currentUser) return '';
    const mosque = mosques.find((m) => m.id === mosqueId) || currentMosque;
    if (!mosque) return '';

    const bldg = buildings[mosqueId] || defaultBuilding;
    const pList = persons[mosqueId] || defaultPersons;
    const trst = trustees[mosqueId] || defaultTrustees;
    const qData = questionnaires[mosqueId] || defaultQuestionnaire;
    const cov = coverages[mosqueId] || defaultCoverage;

    const basePrice = calculateBasePrice(bldg);
    const { details, coverageTotal, finalTotal } = calculateCoverages(basePrice, cov);

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const trackingCode = `MQ-1403-${randomSuffix}`;
    const newReqId = `req-${Date.now()}`;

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
          timestamp: getTodayJalali(),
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
      createdAt: getTodayJalali(),
      updatedAt: getTodayJalali(),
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

  const updateRequestStatus = (requestId: string, status: RequestStatus, comment?: string) => {
    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== requestId) return r;
        return { ...r, status, updatedAt: getTodayJalali() };
      })
    );
  };

  const processPayment = async (requestId: string, paymentData: { cardMask: string; bankName: string }): Promise<boolean> => {
    const targetReq = requests.find((r) => r.id === requestId);
    if (!targetReq) return false;

    const serial = Math.floor(100000 + Math.random() * 900000);
    const refId = `SHAP-${Math.floor(1000000 + Math.random() * 9000000)}`;
    const authority = `A000000000000000000000000000${serial}`;
    const policyNumber = `۱۲/۱۴۰۳/${serial}`;
    const today = getTodayJalali();

    try {
      await fetch('/pay/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          insuranceId: targetReq.id.replace('req-', ''),
          amount: targetReq.finalTotal,
          cardMask: paymentData.cardMask,
          bankName: paymentData.bankName,
        }),
      });
    } catch (e) {
      console.error('Error posting payment:', e);
    }

    setRequests((prev) =>
      prev.map((r) => {
        if (r.id !== requestId) return r;
        return {
          ...r,
          status: 'issuing', // پس از پرداخت به درحال صدور تغییر پیدا می‌کند
          statusHistory: [
            ...r.statusHistory,
            {
              status: 'issuing',
              title: 'پرداخت موفق و در حال صدور',
              timestamp: today,
              comment: 'حق بیمه واریز شد. وضعیت پرونده به «در حال صدور» تغییر یافت. منتظر صدور و بارگذاری فایل بیمه‌نامه توسط کارشناس باشید.',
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

    showFlash('success', 'پرداخت با موفقیت انجام شد و وضعیت پرونده به «در حال صدور» تغییر یافت ✅');

    return true;
  };

  const requestEndorsement = (requestId: string, requestType: EndorsementType, details: string, attachedDocName?: string) => {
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
            ? `الحاقیه ${currentEndorsements.filter((e) => e.status === 'approved').length + 1} - ${r.policyNumber || r.trackingCode}`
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
      await fetch('/api/endorsement/pay/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          endorsementId: numericEndId,
          cardMask: paymentData?.cardMask || '۶۰۳۷-۹۹**-****-۴۴۵۲',
          bankName: paymentData?.bankName || 'سامانه شاپرک',
        }),
      });
    } catch (e) {
      console.error('Error paying endorsement:', e);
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
    localStorage.removeItem('mosque_current_user');
    localStorage.removeItem('mosque_admin_auth');
    window.location.href = DJANGO_PATHS.home;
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
