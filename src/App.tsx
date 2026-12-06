import React, { useState } from 'react';
import { PortalProvider, usePortal } from './context/PortalContext';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { MosqueDataForms } from './components/MosqueDataForms';
import { CoverageCalculatorView } from './components/CoverageCalculatorView';
import { DocumentUploadView } from './components/DocumentUploadView';
import { TrackingStatusView } from './components/TrackingStatusView';
import { PaymentGatewayView } from './components/PaymentGatewayView';
import { ActivePoliciesView } from './components/ActivePoliciesView';
import { PolicyCertificateModal } from './components/PolicyCertificateModal';
import { NotificationCenterModal } from './components/NotificationCenterModal';
import { DjangoAdminView } from './components/DjangoAdminView';
import { NewMosqueModal } from './components/NewMosqueModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { ChatbotWidget } from './features/chatbot/ChatbotWidget';
import { AuthView } from './components/AuthView';
import { DJANGO_PATHS } from './utils/router';

const MainPortalContent: React.FC = () => {
  const { currentPath, activeView, currentUser, navigate, flashMessage, setFlashMessage } = usePortal();

  // Modals state
  const [certificateReqId, setCertificateReqId] = useState<string | null>(null);
  const [showNotificationCenter, setShowNotificationCenter] = useState<boolean>(false);
  const [showNewMosqueModal, setShowNewMosqueModal] = useState<boolean>(false);

  const handleOpenCertificate = (reqId: string) => {
    setCertificateReqId(reqId);
  };

  const handlePaymentSuccess = (reqId: string) => {
    navigate(DJANGO_PATHS.myinsurance);
    setCertificateReqId(reqId);
  };

  // If path is /admin/, show dedicated authentic Django Admin View directly
  if (currentPath.startsWith('/admin/') || activeView === 'admin') {
    return <DjangoAdminView />;
  }

  // If user is not authenticated, show AuthView (/account/login/ or /account/signin/)
  if (!currentUser) {
    const isSignin = currentPath === DJANGO_PATHS.signin;
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center py-10 px-4">
        <AuthView initialMode={isSignin ? 'signin' : 'login'} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col text-slate-800 relative">
      {/* Top Header with Drawer Menu Trigger & User badge */}
      <Header
        onOpenNotifications={() => setShowNotificationCenter(true)}
        onOpenNewMosque={() => setShowNewMosqueModal(true)}
      />

      {/* Slide-out Navigation Drawer (Housed exclusively here) */}
      <Sidebar
        onOpenNewMosque={() => setShowNewMosqueModal(true)}
      />

      {/* Main Workspace Canvas */}
      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <main className="flex-1 p-3 sm:p-6 lg:p-8 overflow-y-auto pb-24 md:pb-8 w-full">
          {/* Flash Database Sync Feedback Banner */}
          {flashMessage && (
            <div
              className={`mb-6 p-4 rounded-xl border flex items-center justify-between gap-3 text-sm transition-all shadow-xs ${
                flashMessage.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : flashMessage.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="font-semibold">{flashMessage.text}</span>
              </div>
              <button
                onClick={() => setFlashMessage(null)}
                className="text-xs opacity-70 hover:opacity-100 px-2 py-1 font-bold"
              >
                ✕
              </button>
            </div>
          )}

          {/* Explicit Path-Matched View Rendering */}
          {activeView === 'auth_login' || activeView === 'auth_signin' ? (
            <AuthView initialMode={activeView === 'auth_signin' ? 'signin' : 'login'} />
          ) : activeView === 'forms' ? (
            <MosqueDataForms />
          ) : activeView === 'coverage' || activeView === 'endorsement_request' ? (
            <CoverageCalculatorView />
          ) : activeView === 'policies' ? (
            <ActivePoliciesView
              onOpenCertificate={handleOpenCertificate}
              onOpenNewMosque={() => setShowNewMosqueModal(true)}
            />
          ) : activeView === 'documents' ? (
            <DocumentUploadView />
          ) : activeView === 'tracking' ? (
            <TrackingStatusView onOpenCertificate={handleOpenCertificate} />
          ) : activeView === 'payment' ? (
            <PaymentGatewayView onPaymentSuccess={handlePaymentSuccess} />
          ) : activeView === 'notifications' ? (
            <div className="max-w-4xl mx-auto">
              <div className="bg-white p-6 rounded-2xl border border-slate-200">
                <div className="flex items-center justify-between mb-4">
                  <h1 className="text-xl font-bold text-slate-900">صندوق پیام‌ها و اعلان‌ها</h1>
                  <button
                    onClick={() => setShowNotificationCenter(true)}
                    className="px-4 py-2 bg-emerald-800 text-white rounded-xl text-xs font-bold"
                  >
                    باز کردن پنجره کامل اعلان‌ها
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  جهت مشاهده جزئیات پیامک‌ها و اطلاعیه‌های رسمی ارسالی، دکمه بالا را کلیک فرمایید.
                </p>
              </div>
            </div>
          ) : (
            <DashboardView
              onOpenCertificate={handleOpenCertificate}
              onOpenNewMosque={() => setShowNewMosqueModal(true)}
            />
          )}
        </main>
      </div>

      {/* Official Certificate Modal */}
      {certificateReqId && (
        <PolicyCertificateModal
          requestId={certificateReqId}
          onClose={() => setCertificateReqId(null)}
        />
      )}

      {/* Multi-channel Notification Center Modal */}
      {showNotificationCenter && (
        <NotificationCenterModal
          onClose={() => setShowNotificationCenter(false)}
        />
      )}

      {/* New Mosque Modal */}
      {showNewMosqueModal && (
        <NewMosqueModal
          isOpen={showNewMosqueModal}
          onClose={() => setShowNewMosqueModal(false)}
        />
      )}

      {/* Modern Thumb-Friendly Mobile Bottom Navigation Bar */}
      <MobileBottomNav />

      {/* Modular Smart Chatbot Widget */}
      <ChatbotWidget />
    </div>
  );
};

export default function App() {
  return (
    <PortalProvider>
      <MainPortalContent />
    </PortalProvider>
  );
}
