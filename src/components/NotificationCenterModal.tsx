import React, { useState } from 'react';
import { usePortal } from '../context/PortalContext';
import {
  Bell,
  Mail,
  Smartphone,
  CheckCircle2,
  Calendar,
  X,
  Clock,
  Filter,
} from 'lucide-react';
import { NotificationType } from '../types/insurance';
import { toPersianDigits } from '../utils/calculator';

interface NotificationCenterModalProps {
  onClose: () => void;
}

export const NotificationCenterModal: React.FC<NotificationCenterModalProps> = ({ onClose }) => {
  const {
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = usePortal();

  const [activeChannelTab, setActiveChannelTab] = useState<'all' | 'sms' | 'email' | 'in_app'>('all');
  const [filterType, setFilterType] = useState<string>('all');

  const filteredNotifications = notifications.filter((item) => {
    if (activeChannelTab !== 'all') {
      if (item.channel !== activeChannelTab && item.channel !== 'all') return false;
    }
    if (filterType !== 'all') {
      if (item.type !== filterType) return false;
    }
    return true;
  });

  const getTypeLabel = (type: NotificationType) => {
    switch (type) {
      case 'status_change':
        return { label: 'تغییر وضعیت درخواست', color: 'text-emerald-800 bg-emerald-50 border-emerald-200' };
      case 'expiry_reminder':
        return { label: 'یادآوری انقضای بیمه‌نامه', color: 'text-amber-800 bg-amber-50 border-amber-200' };
      case 'special_offer':
        return { label: 'اطلاعیه و بخشنامه ویژه', color: 'text-purple-800 bg-purple-50 border-purple-200' };
      case 'payment':
        return { label: 'تراکنش مالی و صدور', color: 'text-blue-800 bg-blue-50 border-blue-200' };
      default:
        return { label: 'پیام سیستم', color: 'text-slate-800 bg-slate-100 border-slate-200' };
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-3xl w-full p-6 space-y-5 shadow-2xl border border-slate-200 text-right max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-4 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center border border-emerald-200">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-bold text-base text-slate-900">
                صندوق اعلان‌ها و پیام‌های رسمی
              </h2>
              <p className="text-xs text-slate-500">
                پیامک‌های اطلاع‌رسانی وضعیت، یادآوری تمدید و اطلاعیه‌های رسمی مساجد
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={markAllNotificationsRead}
              className="text-xs text-emerald-800 hover:underline font-semibold px-2 py-1"
            >
              علامت‌گذاری همه به عنوان خوانده شده
            </button>
            <button onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Channels Filter Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3 shrink-0 text-xs">
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-lg">
            <button
              onClick={() => setActiveChannelTab('all')}
              className={`px-3 py-1.5 rounded-md font-medium transition ${
                activeChannelTab === 'all' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600'
              }`}
            >
              همه ({toPersianDigits(notifications.length)})
            </button>
            <button
              onClick={() => setActiveChannelTab('sms')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md font-medium transition ${
                activeChannelTab === 'sms' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-800" />
              <span>پیامک‌ها</span>
            </button>
            <button
              onClick={() => setActiveChannelTab('email')}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md font-medium transition ${
                activeChannelTab === 'email' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600'
              }`}
            >
              <Mail className="w-3.5 h-3.5 text-blue-700" />
              <span>ایمیل‌ها</span>
            </button>
            <button
              onClick={() => setActiveChannelTab('in_app')}
              className={`px-3 py-1.5 rounded-md font-medium transition ${
                activeChannelTab === 'in_app' ? 'bg-white text-slate-900 shadow-2xs font-bold' : 'text-slate-600'
              }`}
            >
              <span>اعلانات سامانه</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="p-1.5 border border-slate-200 rounded-lg bg-white text-xs text-slate-700 focus:outline-none focus:border-emerald-700"
            >
              <option value="all">همه دسته‌ها</option>
              <option value="status_change">تغییر وضعیت پرونده</option>
              <option value="expiry_reminder">یادآوری تمدید</option>
              <option value="special_offer">بخشنامه‌ها</option>
              <option value="payment">امور مالی</option>
            </select>
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto space-y-3 pr-1">
          {filteredNotifications.length === 0 ? (
            <div className="text-center py-12 text-slate-400">
              <Bell className="w-10 h-10 mx-auto text-slate-300 mb-2 opacity-50" />
              <p className="text-sm">هیچ پیامی در این دسته‌بندی وجود ندارد.</p>
            </div>
          ) : (
            filteredNotifications.map((item) => {
              const typeMeta = getTypeLabel(item.type);
              return (
                <div
                  key={item.id}
                  onClick={() => markNotificationRead(item.id)}
                  className={`p-4 rounded-xl border transition-all cursor-pointer text-right space-y-2 relative ${
                    item.isRead
                      ? 'bg-white border-slate-200 text-slate-700 opacity-85'
                      : 'bg-emerald-50/40 border-emerald-200 text-slate-900 shadow-2xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] px-2 py-0.5 rounded-full border font-semibold ${typeMeta.color}`}>
                        {typeMeta.label}
                      </span>
                      <span className="font-bold text-sm text-slate-900">
                        {item.title}
                      </span>
                      {!item.isRead && (
                        <span className="w-2 h-2 rounded-full bg-emerald-600 inline-block" />
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className="flex items-center gap-1 font-mono text-[11px]">
                        <Clock className="w-3 h-3" />
                        {item.createdAt}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">
                    {item.message}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400">
                    <div className="flex items-center gap-3 font-mono">
                      {item.channel === 'sms' && (
                        <span className="flex items-center gap-1 text-slate-600">
                          <Smartphone className="w-3 h-3 text-emerald-800" />
                          پیامک ارسالی به شماره همراه نماینده
                        </span>
                      )}
                      {item.channel === 'email' && (
                        <span className="flex items-center gap-1 text-slate-600">
                          <Mail className="w-3 h-3 text-blue-700" />
                          ایمیل رسمی
                        </span>
                      )}
                      {item.channel === 'all' && (
                        <span className="text-slate-600">پیامک و اطلاعیه سامانه</span>
                      )}
                    </div>

                    <span className="text-[10px] text-slate-400">
                      {item.isRead ? 'خوانده شده' : 'جدید'}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>اطلاع‌رسانی پیامکی و الکترونیکی به شماره ثبت‌شده نماینده فعال است.</span>
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold transition"
          >
            بستن پنجره
          </button>
        </div>
      </div>
    </div>
  );
};
