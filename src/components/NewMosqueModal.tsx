import React, { useState } from 'react';
import { usePortal } from '../context/PortalContext';
import { Building2, Plus, X, MapPin, Phone, Users, ShieldAlert, Sparkles } from 'lucide-react';
import { MosqueRegistration } from '../types/insurance';
import { getTodayJalali } from '../utils/persianDate';

interface NewMosqueModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const IRAN_PROVINCES = [
  'تهران',
  'خراسان رضوی',
  'اصفهان',
  'فارس',
  'خوزستان',
  'آذربایجان شرقی',
  'مازندران',
  'گیلان',
  'قم',
  'کرمان',
  'یزد',
  'البرز',
  'مرکزی',
  'همدان',
  'قزوین',
  'سمنان',
  'کرمانشاه',
  'سیستان و بلوچستان',
  'هرمزگان',
  'لرستان',
  'اردبیل',
  'زنجان',
  'گلستان',
  'بوشهر',
  'کردستان',
  'چهارمحال و بختیاری',
  'ایلام',
  'خراسان جنوبی',
  'خراسان شمالی',
  'کهگیلویه و بویراحمد',
];

export const NewMosqueModal: React.FC<NewMosqueModalProps> = ({ isOpen, onClose }) => {
  const { createMosque, currentUser } = usePortal();

  const [formData, setFormData] = useState({
    mosque_name: '',
    mosque_id: '',
    mosque_Capacity: 500,
    province: 'تهران',
    city: 'تهران',
    mosque_phone: '',
    created_phone: currentUser?.phone || '09121234567',
    mosque_postalcode: '',
    mosque_address: '',
  });

  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'mosque_Capacity' ? Number(value) : value,
    }));
    setError(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.mosque_name.trim()) {
      setError('لطفاً نام مسجد را وارد نمایید.');
      return;
    }

    if (!formData.created_phone.trim()) {
      setError('شماره تلفن همراه نماینده الزامی است.');
      return;
    }

    createMosque({
      mosque_name: formData.mosque_name.trim(),
      mosque_id: formData.mosque_id.trim() || String(Math.floor(100000 + Math.random() * 900000)),
      mosque_Capacity: formData.mosque_Capacity || 400,
      province: formData.province,
      city: formData.city.trim() || formData.province,
      mosque_phone: formData.mosque_phone.trim(),
      created_phone: formData.created_phone.trim(),
      mosque_postalcode: formData.mosque_postalcode.trim(),
      mosque_address: formData.mosque_address.trim(),
      create_date: getTodayJalali(),
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-xl w-full p-6 space-y-5 shadow-2xl border border-slate-300 text-right max-h-[90vh] flex flex-col animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-900 text-amber-300 flex items-center justify-center font-bold shadow-xs">
              <Building2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900">
                ثبت و ایجاد پرونده مسجد جدید
              </h2>
              <p className="text-[11px] text-slate-500">
                ایجاد پرونده الکترونیک برای درخواست بیمه و ثبت اطلاعات اماکن مذهبی
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center gap-2 shrink-0">
            <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs overflow-y-auto flex-1 pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                نام کامل مسجد / حسینیه / تکیه: <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                name="mosque_name"
                value={formData.mosque_name}
                onChange={handleChange}
                placeholder="مثال: مسجد امام رضا (ع) یا حسینیه اعظم"
                className="w-full p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                کد شناسایی یا شناسه اوقاف مسجد (اختیاری):
              </label>
              <input
                type="text"
                name="mosque_id"
                value={formData.mosque_id}
                onChange={handleChange}
                placeholder="در صورت خالی بودن خودکار تولید می‌شود"
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-emerald-700 focus:outline-none text-left"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                ظرفیت تقریبی نمازگزاران (نفر):
              </label>
              <input
                type="number"
                min="50"
                step="50"
                name="mosque_Capacity"
                value={formData.mosque_Capacity}
                onChange={handleChange}
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-emerald-700 focus:outline-none text-left"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                استان:
              </label>
              <select
                name="province"
                value={formData.province}
                onChange={handleChange}
                className="w-full p-2.5 border border-slate-300 rounded-xl bg-white font-medium focus:ring-2 focus:ring-emerald-700 focus:outline-none"
              >
                {IRAN_PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                شهر / منطقه:
              </label>
              <input
                type="text"
                required
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="مثال: تهران"
                className="w-full p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                شماره همراه نماینده / متقاضی: <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                name="created_phone"
                value={formData.created_phone}
                onChange={handleChange}
                placeholder="۰۹۱۲۱۲۳۴۵۶۷"
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-emerald-700 focus:outline-none text-left"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                شماره تلفن ثابت مسجد:
              </label>
              <input
                type="text"
                name="mosque_phone"
                value={formData.mosque_phone}
                onChange={handleChange}
                placeholder="۰۲۱۲۲۳۳۴۴۵۵"
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-emerald-700 focus:outline-none text-left"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                کد پستی ۱۰ رقمی مسجد:
              </label>
              <input
                type="text"
                name="mosque_postalcode"
                value={formData.mosque_postalcode}
                onChange={handleChange}
                placeholder="۱۹۸۳۹۴۵۱۲۳"
                maxLength={10}
                className="w-full p-2.5 border border-slate-300 rounded-xl font-mono focus:ring-2 focus:ring-emerald-700 focus:outline-none text-left"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                نشانی دقیق پستی:
              </label>
              <textarea
                rows={2}
                name="mosque_address"
                value={formData.mosque_address}
                onChange={handleChange}
                placeholder="استان، شهر، خیابان اصلی، کوچه، پلاک..."
                className="w-full p-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-700 focus:outline-none leading-relaxed"
              />
            </div>
          </div>

          <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200 text-[11px] text-emerald-950 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>
              پس از ایجاد، بلافاصله به گام‌های ثبت متراژ، خادمین، هیأت امنا و محاسبه حق بیمه هدایت خواهید شد.
            </span>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 text-slate-700 rounded-xl text-xs hover:bg-slate-50 transition"
            >
              انصراف
            </button>

            <button
              type="submit"
              className="flex items-center gap-2 px-6 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs font-bold transition shadow-xs"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>ایجاد پرونده مسجد و شروع تکمیل مشخصات</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
