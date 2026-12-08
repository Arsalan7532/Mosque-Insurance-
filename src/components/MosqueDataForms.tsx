import React, { useState, useEffect } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  Building2,
  Users,
  Home,
  UserCheck,
  HelpCircle,
  Save,
  CheckCircle2,
  AlertTriangle,
  Lock,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  FileSignature,
  Edit,
} from 'lucide-react';
import {
  BuildingInformation,
  MosqueQuestionnaire,
  MosqueRegistration,
  PersonInfo,
  TrusteesBoard,
} from '../types/insurance';
import { getTodayJalali } from '../utils/persianDate';
import { DJANGO_PATHS } from '../utils/router';

const EMPTY_MOSQUE: MosqueRegistration = {
  id: '',
  mosque_name: '',
  mosque_id: '',
  mosque_Capacity: 100,
  mosque_postalcode: '',
  mosque_address: '',
  mosque_phone: '',
  created_phone: '',
  province: 'تهران',
  city: 'تهران',
  create_date: '',
};

const EMPTY_BUILDING: BuildingInformation = {
  total_land_area: 500,
  total_bulding_area: 400,
  user_type: 'مذهبی و عبادی',
  structure_type: 'اسکلت بتنی',
  structure_age: 10,
  structure_meterage: 400,
};

const EMPTY_TRUSTEES: TrusteesBoard = {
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

const EMPTY_QUESTIONNAIRE: MosqueQuestionnaire = {
  bimeHavades: false,
  dakhelRahn: false,
  dakhelVagozar: false,
  kharejMalek: false,
  fireExtinguishers: true,
  emergencyExit: true,
};

const FORM_STEPS = [
  { step: 1, label: 'اطلاعات اصلی مسجد', path: DJANGO_PATHS.mainform, icon: Building2 },
  { step: 2, label: 'خادمین و خدمتگزاران', path: DJANGO_PATHS.personform, icon: Users },
  { step: 3, label: 'مشخصات ساختمان و زیربنا', path: DJANGO_PATHS.buildform, icon: Home },
  { step: 4, label: 'اعضای هیأت امنا', path: DJANGO_PATHS.boardform, icon: UserCheck },
  { step: 5, label: 'پرسشنامه ایمنی و وضعیت حقوقی', path: DJANGO_PATHS.questionform, icon: HelpCircle },
];

export const MosqueDataForms: React.FC = () => {
  const {
    currentUser,
    currentMosque,
    selectedMosqueId,
    isCreatingNewMosque,
    startNewMosque,
    persons,
    buildings,
    trustees,
    questionnaires,
    hasActivePolicy,
    getActivePolicy,
    requests,
    createMosque,
    saveMosque,
    savePersons,
    saveBuilding,
    saveTrustees,
    saveQuestionnaire,
    activeFormStep,
    setActiveFormStep,
    navigate,
    requestEndorsement,
    setFlashMessage,
  } = usePortal();

  const isLocked = !isCreatingNewMosque && hasActivePolicy(selectedMosqueId);
  const urlParams = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
  const isEditParam = urlParams.get('edit') === 'true';

  const [isEditing, setIsEditing] = useState<boolean>(isCreatingNewMosque || isEditParam || !isLocked);
  const [mosqueState, setMosqueState] = useState<MosqueRegistration>(() =>
    !isCreatingNewMosque && currentMosque
      ? currentMosque
      : { ...EMPTY_MOSQUE, create_date: getTodayJalali(), created_phone: currentUser?.phone || '' }
  );
  const [buildingState, setBuildingState] = useState<BuildingInformation>(
    buildings[selectedMosqueId] || EMPTY_BUILDING
  );
  const [trusteesState, setTrusteesState] = useState<TrusteesBoard>(
    trustees[selectedMosqueId] || EMPTY_TRUSTEES
  );
  const [personsState, setPersonsState] = useState<PersonInfo[]>(persons[selectedMosqueId] || []);
  const [questionState, setQuestionState] = useState<MosqueQuestionnaire>(
    questionnaires[selectedMosqueId] || EMPTY_QUESTIONNAIRE
  );

  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [lockWarning, setLockWarning] = useState<string | null>(null);
  const [showEndorsementModal, setShowEndorsementModal] = useState(false);
  const [endorsementText, setEndorsementText] = useState('');

  // Split effects with stable dependencies so typing is never overwritten
  useEffect(() => {
    if (isCreatingNewMosque || !currentMosque) {
      setMosqueState({
        ...EMPTY_MOSQUE,
        create_date: getTodayJalali(),
        created_phone: currentUser?.phone || '',
      });
    } else {
      setMosqueState(currentMosque);
    }
  }, [isCreatingNewMosque, currentMosque, currentUser?.phone]);

  useEffect(() => {
    if (isCreatingNewMosque || !selectedMosqueId) {
      setBuildingState(EMPTY_BUILDING);
    } else {
      setBuildingState(buildings[selectedMosqueId] || EMPTY_BUILDING);
    }
  }, [isCreatingNewMosque, selectedMosqueId, buildings]);

  useEffect(() => {
    if (isCreatingNewMosque || !selectedMosqueId) {
      setTrusteesState(EMPTY_TRUSTEES);
    } else {
      setTrusteesState(trustees[selectedMosqueId] || EMPTY_TRUSTEES);
    }
  }, [isCreatingNewMosque, selectedMosqueId, trustees]);

  useEffect(() => {
    if (isCreatingNewMosque || !selectedMosqueId) {
      setPersonsState([]);
    } else {
      setPersonsState(persons[selectedMosqueId] || []);
    }
  }, [isCreatingNewMosque, selectedMosqueId, persons]);

  useEffect(() => {
    if (isCreatingNewMosque || !selectedMosqueId) {
      setQuestionState(EMPTY_QUESTIONNAIRE);
    } else {
      setQuestionState(questionnaires[selectedMosqueId] || EMPTY_QUESTIONNAIRE);
    }
  }, [isCreatingNewMosque, selectedMosqueId, questionnaires]);

  useEffect(() => {
    setIsEditing(isCreatingNewMosque || isEditParam || !isLocked);
  }, [isCreatingNewMosque, isEditParam, isLocked]);

  const handleRequestEdit = () => {
    if (isLocked) {
      setLockWarning(
        'بدلیل داشتن بیمه نامه فعال شما مجاز به تغییر اطلاعات خود نیستید مگر آن که درخواست الحاقیه کنید.'
      );
      setTimeout(() => {
        navigate(DJANGO_PATHS.requestEndorsement, { mosque_id: selectedMosqueId });
      }, 1500);
      return;
    }
    setIsEditing(true);
    navigate(window.location.pathname, {
      mosque_id: selectedMosqueId || undefined,
      edit: true,
    });
  };

  const handleSaveCurrentStep = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isLocked) {
      setLockWarning(
        'بدلیل داشتن بیمه نامه فعال شما مجاز به تغییر اطلاعات خود نیستید مگر آن که درخواست الحاقیه کنید.'
      );
      setShowEndorsementModal(true);
      return;
    }

    setIsSaving(true);
    try {
      if (activeFormStep === 1) {
        if (isCreatingNewMosque || !selectedMosqueId) {
          const { id: _ignored, ...payload } = mosqueState;
          const newId = await createMosque(payload);
          if (!newId) return;
          setSaveSuccess(true);
          setTimeout(() => setSaveSuccess(false), 2000);
          setActiveFormStep(2);
          navigate(DJANGO_PATHS.personform, { mosque_id: newId });
          return;
        }
        const ok = await saveMosque(mosqueState);
        if (!ok) return;
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
        setActiveFormStep(2);
        navigate(DJANGO_PATHS.personform, { mosque_id: selectedMosqueId });
        return;
      }

      if (!selectedMosqueId) {
        setFlashMessage({
          type: 'error',
          text: 'ابتدا اطلاعات اصلی مسجد را در مرحله ۱ ثبت نمایید',
        });
        setActiveFormStep(1);
        navigate(DJANGO_PATHS.mainform);
        return;
      }

      if (activeFormStep === 2) {
        const ok = await savePersons(selectedMosqueId, personsState);
        if (!ok) return;
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
        setActiveFormStep(3);
        navigate(DJANGO_PATHS.buildform, { mosque_id: selectedMosqueId });
      } else if (activeFormStep === 3) {
        const ok = await saveBuilding(selectedMosqueId, buildingState);
        if (!ok) return;
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
        setActiveFormStep(4);
        navigate(DJANGO_PATHS.boardform, { mosque_id: selectedMosqueId });
      } else if (activeFormStep === 4) {
        const ok = await saveTrustees(selectedMosqueId, trusteesState);
        if (!ok) return;
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
        setActiveFormStep(5);
        navigate(DJANGO_PATHS.questionform, { mosque_id: selectedMosqueId });
      } else if (activeFormStep === 5) {
        const ok = await saveQuestionnaire(selectedMosqueId, questionState);
        if (!ok) return;
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
        navigate(DJANGO_PATHS.insurance, { mosque_id: selectedMosqueId });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const addPersonRow = () => {
    const newPerson: PersonInfo = {
      id: `p-${Date.now()}`,
      servan_number: personsState.length + 1,
      fullname_servan: '',
      person_role: 'خادم افتخاری',
      phone: '',
      national_id: '',
    };
    setPersonsState([...personsState, newPerson]);
  };

  const removePersonRow = (index: number) => {
    setPersonsState(personsState.filter((_, i) => i !== index));
  };

  const handleStepChange = (targetStep: number) => {
    setActiveFormStep(targetStep);
    const targetPath = FORM_STEPS[targetStep - 1]?.path || DJANGO_PATHS.mainform;
    navigate(targetPath, {
      mosque_id: !isCreatingNewMosque && selectedMosqueId ? selectedMosqueId : undefined,
      edit: isEditing ? 'true' : undefined,
    });
  };

  const isFieldDisabled = isLocked || !isEditing;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header and Step Navigation */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">فرم‌های تکمیل اطلاعات مسجد</h1>
            <p className="text-xs text-slate-500 mt-1">
              ثبت و ویرایش اطلاعات مورد نیاز جهت ارزیابی فنی و محاسبه نرخ بیمه‌نامه
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
              {!isCreatingNewMosque && currentMosque?.mosque_name
                ? currentMosque.mosque_name
                : 'مسجدی ثبت نشده'}
            </span>
            <button
              type="button"
              onClick={startNewMosque}
              className="flex items-center gap-1.5 px-3 py-1 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-bold transition shadow-xs"
            >
              <Plus className="w-3.5 h-3.5 text-amber-300" />
              <span>ثبت مسجد جدید</span>
            </button>
          </div>
        </div>

        {/* Lock Notice if active policy exists */}
        {isLocked && (
          <div className="mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <div className="font-bold">قفل ویرایش به دلیل داشتن بیمه‌نامه رسمی فعال:</div>
              <p className="leading-relaxed text-amber-800">
                بدلیل داشتن بیمه نامه فعال شما مجاز به تغییر اطلاعات خود نیستید مگر آن که درخواست الحاقیه کنید. (طبق شروط رسمی ماده ۲۸ آیین‌نامه اجرایی بیمه مساجد)
              </p>
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowEndorsementModal(true)}
                  className="text-xs font-bold text-emerald-900 bg-white px-3 py-1.5 rounded-lg border border-amber-300 hover:bg-amber-100/50 transition flex items-center gap-1.5"
                >
                  <FileSignature className="w-3.5 h-3.5 text-amber-700" />
                  <span>ثبت درخواست الحاقیه بیمه‌نامه</span>
                </button>
                <button
                  type="button"
                  onClick={handleRequestEdit}
                  className="text-xs font-semibold text-slate-700 bg-slate-100 px-3 py-1.5 rounded-lg hover:bg-slate-200 transition"
                >
                  درخواست ویرایش (هدایت به الحاقیه)
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Lock Warning Flash Message */}
        {lockWarning && (
          <div className="mt-4 p-3 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl text-xs font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{lockWarning}</span>
          </div>
        )}

        {/* Stepper Tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-6">
          {FORM_STEPS.map((s) => {
            const Icon = s.icon;
            const isActive = activeFormStep === s.step;
            return (
              <button
                key={s.step}
                type="button"
                onClick={() => handleStepChange(s.step)}
                className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all ${
                  isActive
                    ? 'border-emerald-800 bg-emerald-50 text-emerald-900 font-bold shadow-2xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-4 h-4 mb-1.5 ${isActive ? 'text-emerald-800' : 'text-slate-400'}`} />
                <span className="text-xs leading-tight">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Save feedback alert */}
      {saveSuccess && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>اطلاعات با موفقیت در پایگاه داده ثبت و ذخیره گردید</span>
        </div>
      )}

      {/* Main Form Body */}
      <form onSubmit={handleSaveCurrentStep} className="bg-white p-6 rounded-2xl border border-slate-200 space-y-6">
        {/* Step 1: Main Mosque Info */}
        {activeFormStep === 1 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div className="font-bold text-slate-900 text-base">
                ۱. مشخصات عمومی و ثبتی مسجد
              </div>
              {!isEditing && !isLocked && (
                <button
                  type="button"
                  onClick={handleRequestEdit}
                  className="flex items-center gap-1.5 px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-bold"
                >
                  <Edit className="w-3.5 h-3.5" />
                  <span>ویرایش فرم</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  نام کامل مسجد <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={isFieldDisabled}
                  required
                  value={mosqueState.mosque_name}
                  onChange={(e) => setMosqueState({ ...mosqueState, mosque_name: e.target.value })}
                  placeholder="مثال: مسجد جامع حضرت ولیعصر (عج)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  کد شناسایی مسجد (سامانه اوقاف) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={isFieldDisabled}
                  required
                  value={mosqueState.mosque_id}
                  onChange={(e) => setMosqueState({ ...mosqueState, mosque_id: e.target.value })}
                  placeholder="مثال: 102030"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none disabled:bg-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  ظرفیت نمازگزار (نفر) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  min="10"
                  disabled={isFieldDisabled}
                  required
                  value={mosqueState.mosque_Capacity}
                  onChange={(e) => setMosqueState({ ...mosqueState, mosque_Capacity: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none disabled:bg-slate-100 tabular-nums"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  کدپستی ۱۰ رقمی مسجد <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={10}
                  disabled={isFieldDisabled}
                  required
                  value={mosqueState.mosque_postalcode}
                  onChange={(e) => setMosqueState({ ...mosqueState, mosque_postalcode: e.target.value })}
                  placeholder="مثال: 1234567890"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none disabled:bg-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">تلفن ثابت مسجد</label>
                <input
                  type="text"
                  disabled={isFieldDisabled}
                  value={mosqueState.mosque_phone}
                  onChange={(e) => setMosqueState({ ...mosqueState, mosque_phone: e.target.value })}
                  placeholder="مثال: 02133445566"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none disabled:bg-slate-100 font-mono"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  تلفن همراه نماینده (دریافت پیامک‌ها) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  disabled={isFieldDisabled}
                  required
                  value={mosqueState.created_phone}
                  onChange={(e) => setMosqueState({ ...mosqueState, created_phone: e.target.value })}
                  placeholder="مثال: 09121234567"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none disabled:bg-slate-100 font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">
                  آدرس دقیق مسجد <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  disabled={isFieldDisabled}
                  required
                  value={mosqueState.mosque_address}
                  onChange={(e) => setMosqueState({ ...mosqueState, mosque_address: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none disabled:bg-slate-100"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 2: Servants (personform) */}
        {activeFormStep === 2 && (
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <div>
                <div className="font-bold text-slate-900 text-base">
                  ۲. اطلاعات خادمین و خدمتگزاران مسجد
                </div>
                <div className="text-xs text-slate-500">
                  جهت برقراری پوشش بیمه حوادث و غرامت دستمزد روزانه خادمین
                </div>
              </div>
              {!isFieldDisabled && (
                <button
                  type="button"
                  onClick={addPersonRow}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-lg text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>افزودن خادم جدید</span>
                </button>
              )}
            </div>

            {personsState.length === 0 ? (
              <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-300 rounded-xl text-xs text-slate-500 space-y-2">
                <p>هنوز خادمی ثبت نشده است. برای افزودن خادم روی «افزودن خادم جدید» کلیک کنید یا برای رفتن به مرحله بعد دکمه ذخیره را بزنید.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {personsState.map((person, idx) => (
                  <div
                    key={person.id || idx}
                    className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
                  >
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">نام و نام خانوادگی خادم</label>
                      <input
                        type="text"
                        disabled={isFieldDisabled}
                        value={person.fullname_servan}
                        onChange={(e) => {
                          const updated = [...personsState];
                          updated[idx] = { ...updated[idx], fullname_servan: e.target.value };
                          setPersonsState(updated);
                        }}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                      />
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">نقش فرد در مسجد</label>
                      <select
                        disabled={isFieldDisabled}
                        value={person.person_role}
                        onChange={(e) => {
                          const updated = [...personsState];
                          updated[idx] = { ...updated[idx], person_role: e.target.value };
                          setPersonsState(updated);
                        }}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                      >
                        <option value="خادم ثابت و سرایدار">خادم ثابت و سرایدار</option>
                        <option value="موذن و امور فرهنگی">موذن و امور فرهنگی</option>
                        <option value="امور فنی و تأسیساتی">امور فنی و تأسیساتی</option>
                        <option value="خادم افتخاری">خادم افتخاری</option>
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">شماره همراه خادم</label>
                      <input
                        type="text"
                        disabled={isFieldDisabled}
                        value={person.phone || ''}
                        onChange={(e) => {
                          const updated = [...personsState];
                          updated[idx] = { ...updated[idx], phone: e.target.value };
                          setPersonsState(updated);
                        }}
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono disabled:bg-slate-100"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex-1">
                        <label className="block font-medium text-slate-700 mb-1">کد ملی</label>
                        <input
                          type="text"
                          disabled={isFieldDisabled}
                          value={person.national_id || ''}
                          onChange={(e) => {
                            const updated = [...personsState];
                            updated[idx] = { ...updated[idx], national_id: e.target.value };
                            setPersonsState(updated);
                          }}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono disabled:bg-slate-100"
                        />
                      </div>
                      {!isFieldDisabled && (
                        <button
                          type="button"
                          onClick={() => removePersonRow(idx)}
                          className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Step 3: Building Information (buildform) */}
        {activeFormStep === 3 && (
          <div className="space-y-5">
            <div className="border-b border-slate-100 pb-2">
              <div className="font-bold text-slate-900 text-base">
                ۳. مشخصات ساختمان و زیربنا
              </div>
              <div className="text-xs text-slate-500">
                توجه: فرمول نرخ پایه بیمه مساجد در جدول مصوب مستقیماً بر اساس «متراژ کل زیربنا» محاسبه می‌شود.
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">متراژ کل زمین (مترمربع)</label>
                <input
                  type="number"
                  disabled={isFieldDisabled}
                  min={50}
                  max={10000}
                  required
                  value={buildingState.total_land_area}
                  onChange={(e) =>
                    setBuildingState({ ...buildingState, total_land_area: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 disabled:bg-slate-100 tabular-nums"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  متراژ کل زیربنا (مترمربع) <span className="text-emerald-800 font-bold">(مبنای حق بیمه پایه)</span>
                </label>
                <input
                  type="number"
                  disabled={isFieldDisabled}
                  min={50}
                  max={10000}
                  required
                  value={buildingState.total_bulding_area}
                  onChange={(e) =>
                    setBuildingState({
                      ...buildingState,
                      total_bulding_area: Number(e.target.value),
                      structure_meterage: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 disabled:bg-slate-100 tabular-nums font-bold"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">نوع سازه ساختمان</label>
                <select
                  disabled={isFieldDisabled}
                  value={buildingState.structure_type}
                  onChange={(e) => setBuildingState({ ...buildingState, structure_type: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100"
                >
                  <option value="اسکلت بتنی">اسکلت بتنی مقاوم</option>
                  <option value="اسکلت فلزی">اسکلت فلزی استاندارد</option>
                  <option value="مصالح بنایی و سنتی">مصالح بنایی و سنتی</option>
                  <option value="ترکیبی">ترکیبی / بازسازی شده</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">قدمت بنا (سال)</label>
                <input
                  type="number"
                  disabled={isFieldDisabled}
                  min={0}
                  max={500}
                  value={buildingState.structure_age}
                  onChange={(e) =>
                    setBuildingState({ ...buildingState, structure_age: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg disabled:bg-slate-100 tabular-nums"
                />
              </div>
            </div>
          </div>
        )}

        {/* Step 4: Trustees Board (boardform) */}
        {activeFormStep === 4 && (
          <div className="space-y-5">
            <div className="border-b border-slate-100 pb-2">
              <div className="font-bold text-slate-900 text-base">
                ۴. اعضای هیأت امنای مسجد
              </div>
              <div className="text-xs text-slate-500">
                مشخصات رئیس و دبیر هیأت امنا مطابق حکم مصوب اوقاف
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">تعداد اعضای هیأت امنا</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  disabled={isFieldDisabled}
                  value={trusteesState.number_TrusteesBoard}
                  onChange={(e) =>
                    setTrusteesState({
                      ...trusteesState,
                      number_TrusteesBoard: Number(e.target.value) || 1,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100 tabular-nums"
                />
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-4 text-xs">
              <div className="font-bold text-slate-800 text-sm">رئیس هیأت امنا</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">نام و نام خانوادگی رئیس</label>
                  <input
                    type="text"
                    disabled={isFieldDisabled}
                    value={trusteesState.boss_fullname}
                    onChange={(e) => setTrusteesState({ ...trusteesState, boss_fullname: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">کد ملی رئیس هیأت امنا</label>
                  <input
                    type="text"
                    maxLength={10}
                    disabled={isFieldDisabled}
                    value={trusteesState.boss_nationalcode}
                    onChange={(e) => setTrusteesState({ ...trusteesState, boss_nationalcode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">شماره همراه رئیس</label>
                  <input
                    type="text"
                    disabled={isFieldDisabled}
                    value={trusteesState.boss_phone}
                    onChange={(e) => setTrusteesState({ ...trusteesState, boss_phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">تاریخ تولد رئیس</label>
                  <input
                    type="text"
                    placeholder="مثال: 1350/05/15"
                    disabled={isFieldDisabled}
                    value={trusteesState.boss_birthday}
                    onChange={(e) => setTrusteesState({ ...trusteesState, boss_birthday: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono disabled:bg-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-4 text-xs">
              <div className="font-bold text-slate-800 text-sm">دبیر هیأت امنا</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">نام و نام خانوادگی دبیر</label>
                  <input
                    type="text"
                    disabled={isFieldDisabled}
                    value={trusteesState.secretary_fullname}
                    onChange={(e) => setTrusteesState({ ...trusteesState, secretary_fullname: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">کد ملی دبیر هیأت امنا</label>
                  <input
                    type="text"
                    maxLength={10}
                    disabled={isFieldDisabled}
                    value={trusteesState.secretary_nationalcode}
                    onChange={(e) =>
                      setTrusteesState({ ...trusteesState, secretary_nationalcode: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">شماره همراه دبیر</label>
                  <input
                    type="text"
                    disabled={isFieldDisabled}
                    value={trusteesState.secretary_phone}
                    onChange={(e) => setTrusteesState({ ...trusteesState, secretary_phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">تاریخ تولد دبیر</label>
                  <input
                    type="text"
                    placeholder="مثال: 1360/08/20"
                    disabled={isFieldDisabled}
                    value={trusteesState.secretary_birthday}
                    onChange={(e) =>
                      setTrusteesState({ ...trusteesState, secretary_birthday: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white font-mono disabled:bg-slate-100"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 5: Questionnaire */}
        {activeFormStep === 5 && (
          <div className="space-y-5">
            <div className="border-b border-slate-100 pb-2">
              <div className="font-bold text-slate-900 text-base">
                ۵. پرسشنامه وضعیت ایمنی و حقوقی مسجد
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <label className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                <span className="font-medium text-slate-800">
                  آیا مسجد قبلاً دارای بیمه‌نامه حوادث یا آتش‌سوزی معتبر بوده است؟
                </span>
                <input
                  type="checkbox"
                  disabled={isFieldDisabled}
                  checked={questionState.bimeHavades}
                  onChange={(e) => setQuestionState({ ...questionState, bimeHavades: e.target.checked })}
                  className="w-4 h-4 text-emerald-800 rounded"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                <span className="font-medium text-slate-800">
                  آیا بخشی از ساختمان در رهن قرار دارد؟
                </span>
                <input
                  type="checkbox"
                  disabled={isFieldDisabled}
                  checked={questionState.dakhelRahn}
                  onChange={(e) => setQuestionState({ ...questionState, dakhelRahn: e.target.checked })}
                  className="w-4 h-4 text-emerald-800 rounded"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                <span className="font-medium text-slate-800">
                  آیا بخشی از ساختمان به غیر واگذار شده است؟
                </span>
                <input
                  type="checkbox"
                  disabled={isFieldDisabled}
                  checked={questionState.dakhelVagozar}
                  onChange={(e) => setQuestionState({ ...questionState, dakhelVagozar: e.target.checked })}
                  className="w-4 h-4 text-emerald-800 rounded"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                <span className="font-medium text-slate-800">
                  آیا بخش‌هایی در خارج از محدوده مالکیت مسجد مورد استفاده قرار می‌گیرد؟
                </span>
                <input
                  type="checkbox"
                  disabled={isFieldDisabled}
                  checked={questionState.kharejMalek}
                  onChange={(e) => setQuestionState({ ...questionState, kharejMalek: e.target.checked })}
                  className="w-4 h-4 text-emerald-800 rounded"
                />
              </label>

              <label className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
                <span className="font-medium text-slate-800">
                  آیا کپسول‌های آتش‌نشانی استاندارد و شارژ شده در ساختمان نصب هستند؟
                </span>
                <input
                  type="checkbox"
                  disabled={isFieldDisabled}
                  checked={questionState.fireExtinguishers}
                  onChange={(e) => setQuestionState({ ...questionState, fireExtinguishers: e.target.checked })}
                  className="w-4 h-4 text-emerald-800 rounded"
                />
              </label>
            </div>
          </div>
        )}

        {/* Buttons Row */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-slate-100">
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {activeFormStep > 1 && (
              <button
                type="button"
                onClick={() => handleStepChange(activeFormStep - 1)}
                className="flex items-center gap-1.5 px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
              >
                <ArrowRight className="w-4 h-4" />
                <span>مرحله قبل</span>
              </button>
            )}

            {activeFormStep < 5 && (
              <button
                type="button"
                onClick={() => handleStepChange(activeFormStep + 1)}
                className="flex items-center gap-1.5 px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold hover:bg-slate-50 transition"
              >
                <span>مرحله بعد</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {!isFieldDisabled ? (
              <button
                type="submit"
                disabled={isSaving}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 disabled:opacity-60 text-white rounded-xl text-xs font-bold transition shadow-xs"
              >
                <Save className="w-4 h-4" />
                <span>
                  {isSaving
                    ? 'در حال ذخیره...'
                    : activeFormStep < 5
                    ? 'ذخیره و رفتن به مرحله بعد'
                    : 'ذخیره و ثبت نهایی اطلاعات'}
                </span>
              </button>
            ) : isLocked ? (
              <button
                type="button"
                onClick={() => setShowEndorsementModal(true)}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold transition shadow-xs"
              >
                <FileSignature className="w-4 h-4" />
                <span>درخواست الحاقیه تغییرات</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRequestEdit}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-xs"
              >
                <Edit className="w-4 h-4" />
                <span>ویرایش اطلاعات</span>
              </button>
            )}
          </div>
        </div>
      </form>

      {/* Endorsement Modal */}
      {showEndorsementModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-200 text-right">
            <div className="font-bold text-slate-900 text-base flex items-center gap-2">
              <FileSignature className="w-5 h-5 text-emerald-800" />
              <span>ثبت درخواست الحاقیه بیمه‌نامه رسمی</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              با توجه به اینکه بیمه‌نامه مسجد «{currentMosque?.mosque_name}» فعال است، تغییر در مشخصات منوط به تأیید کارشناس و صدور الحاقیه رسمی است. شرح تغییرات خود را وارد فرمایید:
            </p>
            <textarea
              rows={4}
              value={endorsementText}
              onChange={(e) => setEndorsementText(e.target.value)}
              placeholder="مثال: افزایش زیربنای شبستان، تغییر در اعضای هیأت امنا یا افزودن خادم جدید..."
              className="w-full p-3 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-emerald-700 focus:outline-none"
            />
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowEndorsementModal(false)}
                className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  if (endorsementText.trim()) {
                    const req =
                      getActivePolicy(selectedMosqueId) ||
                      requests.find((r) => r.mosqueId === selectedMosqueId);
                    if (req) {
                      requestEndorsement(req.id, 'other', endorsementText.trim());
                    }
                    setShowEndorsementModal(false);
                    setEndorsementText('');
                    setFlashMessage({
                      type: 'success',
                      text: 'درخواست الحاقیه شما با موفقیت ثبت شد و به کارتابل پشتیبانی ارسال گردید.',
                    });
                  }
                }}
                className="px-5 py-2 bg-emerald-800 text-white rounded-lg text-xs font-bold hover:bg-emerald-900 transition"
              >
                ارسال درخواست الحاقیه
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
