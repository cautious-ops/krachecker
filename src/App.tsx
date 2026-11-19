import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';
import { Header } from './components/Header';
import { CreditsBanner } from './components/CreditsBanner';
import { InstallAppBanner } from './components/InstallAppBanner';
import { TabNavigation, ActiveTab } from './components/TabNavigation';
import { IdToPinChecker } from './components/IdToPinChecker';
import { PinVerifier } from './components/PinVerifier';
import { BulkProcessor } from './components/BulkProcessor';
import { KraServicesShowcase } from './components/KraServicesShowcase';
import { ActivityHistory } from './components/ActivityHistory';
import { AdminDashboard } from './components/AdminDashboard';
import { ApiDocsAndSettingsModal } from './components/ApiDocsAndSettingsModal';
import { LoginModal } from './components/LoginModal';
import { PaystackModal } from './components/PaystackModal';
import { CloneLicenseModal } from './components/CloneLicenseModal';
import { SeoFooter } from './components/SeoFooter';
import { OfflineIndicator } from './components/OfflineIndicator';
import { BrandWatermark } from './components/BrandWatermark';
import { SmartToastItem, SmartToastStack } from './components/SmartToast';
import { ApiSettings, ActivityCheckLog, AuthUser, CreditsSummary, PublicAuthConfig, SiteLicenseRecord } from './types';
import { getStoredApiSettings } from './services/kraApi';
import {
  fetchPublicAuthConfig,
  fetchCurrentSession,
  setStoredSessionToken,
  verifyPaystackPayment,
  logoutSession,
} from './services/authAndBilling';

const LOGS_STORAGE_KEY = 'kra_checker_activity_logs';
const THEME_STORAGE_KEY = 'kra_checker_theme';

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved) return saved === 'dark';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  const [activeTab, setActiveTab] = useState<ActiveTab>('id-lookup');
  const [apiSettings, setApiSettings] = useState<ApiSettings>(getStoredApiSettings);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [bulkCount, setBulkCount] = useState<number>(0);

  // Auth & Paystack Credits + Clone License state
  const [authConfig, setAuthConfig] = useState<PublicAuthConfig | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [credits, setCredits] = useState<CreditsSummary | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isPaystackModalOpen, setIsPaystackModalOpen] = useState<boolean>(false);
  const [isCloneModalOpen, setIsCloneModalOpen] = useState<boolean>(false);
  const [returnedLicense, setReturnedLicense] = useState<SiteLicenseRecord | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<SmartToastItem[]>([]);

  const showToast = useCallback((toast: Omit<SmartToastItem, 'id'>) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [{ ...toast, id }, ...prev].slice(0, 3));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Cross-tab prefilled values
  const [targetPinForVerify, setTargetPinForVerify] = useState<string>('');

  // Activity logs stored in localStorage
  const [logs, setLogs] = useState<ActivityCheckLog[]>(() => {
    try {
      const saved = localStorage.getItem(LOGS_STORAGE_KEY);
      if (saved) return JSON.parse(saved);
    } catch (e) {
      console.warn('Failed to parse saved logs', e);
    }
    return [];
  });

  const isAdmin = Boolean(user?.isAdmin);

  // Ensure non-admins cannot remain on the admin tab
  useEffect(() => {
    if (!isAdmin && activeTab === 'admin') {
      setActiveTab('id-lookup');
    }
  }, [isAdmin, activeTab]);

  // Load Auth / Paystack config and current user session
  const refreshSession = useCallback(async () => {
    try {
      const [cfg, session] = await Promise.all([
        fetchPublicAuthConfig().catch(() => null),
        fetchCurrentSession(),
      ]);
      if (cfg) setAuthConfig(cfg);
      if (session.authenticated && session.user) {
        setUser(session.user);
        setCredits(session.credits);
      } else {
        setUser(null);
        setCredits(null);
      }
    } catch (err) {
      console.warn('Failed to load session:', err);
    }
  }, []);

  // Process same-page Login & Paystack redirect results on load
  useEffect(() => {
    let urlChanged = false;

    if (window.location.hash && window.location.hash.includes('auth_token=')) {
      const hashParams = new URLSearchParams(window.location.hash.slice(1));
      const token = hashParams.get('auth_token');
      if (token) {
        setStoredSessionToken(token);
      }
      urlChanged = true;
    }

    const searchParams = new URLSearchParams(window.location.search);
    const authStatus = searchParams.get('auth_status');
    const returnedAuthError = searchParams.get('auth_error');
    const paymentStatus = searchParams.get('payment_status');
    const purchaseType = searchParams.get('purchase_type');
    const checksAdded = searchParams.get('checks_added');
    const paymentError = searchParams.get('payment_error');
    const reference = searchParams.get('reference');

    if (authStatus || returnedAuthError || paymentStatus) {
      urlChanged = true;
    }

    if (urlChanged) {
      window.history.replaceState(null, '', window.location.pathname);
    }

    if (returnedAuthError) {
      setAuthError(returnedAuthError);
      setIsAuthModalOpen(true);
      showToast({
        type: 'error',
        title: 'Login Not Completed',
        message: returnedAuthError,
      });
    } else if (authStatus === 'success') {
      showToast({
        type: 'success',
        title: 'Login Successful',
        badge: '10 Free Checks',
        message: 'Your account is active and ready to verify KRA PINs.',
      });
    }

    if (paymentStatus === 'error') {
      showToast({
        type: 'error',
        title: 'Payment Not Completed',
        message: paymentError || 'Payment was not completed.',
      });
    } else if (paymentStatus === 'success') {
      if (purchaseType === 'site_license' && reference) {
        verifyPaystackPayment(reference)
          .then((res) => {
            if (res.license) {
              setReturnedLicense(res.license);
              setIsCloneModalOpen(true);
              showToast({
                type: 'success',
                title: 'Clone License Issued',
                badge: res.license.licenseKey,
                message: `Ready for ${res.license.targetDomain}`,
              });
            }
          })
          .catch(() => {});
      } else {
        showToast({
          type: 'success',
          title: 'Payment Confirmed',
          badge: `+${checksAdded || '1'} Check(s)`,
          message: 'Paystack credits have been added to your account.',
        });
      }
    }

    void refreshSession();
  }, [refreshSession, showToast]);

  // Listen for popup / WebView postMessage completions from /auth/callback and /payment/callback
  useEffect(() => {
    const isTrustedOrigin = (origin: string) => {
      if (!origin) return false;
      if (origin === window.location.origin) return true;
      try {
        const host = new URL(origin).hostname.toLowerCase();
        return (
          host === 'localhost' ||
          host === '127.0.0.1' ||
          host.endsWith('.run.app') ||
          host.endsWith('.vercel.app') ||
          host.endsWith('.mwashcyber.co.ke') ||
          host === 'mwashcyber.co.ke'
        );
      } catch {
        return false;
      }
    };

    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOrigin(event.origin)) return;
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'KRA_AUTH_SUCCESS') {
        if (data.token) {
          setStoredSessionToken(data.token);
        }
        if (data.user) setUser(data.user);
        if (data.credits) setCredits(data.credits);
        setAuthError(null);
        setIsAuthModalOpen(false);
        showToast({
          type: 'success',
          title: 'Login Successful',
          badge: `${data.credits?.totalRemaining ?? 10} Checks Ready`,
          message: `Signed in${data.user?.email ? ` as ${data.user.email}` : ''}.`,
        });
        void refreshSession();
      } else if (data.type === 'KRA_AUTH_ERROR') {
        setAuthError(data.error || 'Login was not completed.');
        setIsAuthModalOpen(true);
        showToast({
          type: 'error',
          title: 'Login Error',
          message: data.error || 'Login was not completed.',
        });
      } else if (data.type === 'KRA_PAYMENT_SUCCESS') {
        if (data.token) {
          setStoredSessionToken(data.token);
        }
        if (data.user) setUser(data.user);
        if (data.credits) setCredits(data.credits);

        if (data.purchaseType === 'site_license' && data.license) {
          setReturnedLicense(data.license);
          setIsCloneModalOpen(true);
          showToast({
            type: 'success',
            title: 'Clone License Ready',
            badge: data.license.licenseKey,
            message: 'Your site license & deployment kit are ready.',
          });
        } else {
          setIsPaystackModalOpen(false);
          showToast({
            type: 'success',
            title: 'Payment Confirmed',
            badge: `+${data.checksAdded || '1'} Check(s)`,
            message: 'Paystack credits added to your balance.',
          });
        }
        void refreshSession();
      } else if (data.type === 'KRA_PAYMENT_ERROR') {
        showToast({
          type: 'error',
          title: 'Payment Not Completed',
          message: data.error || 'Payment was not completed.',
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [refreshSession, showToast]);

  // Dark mode effect
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem(THEME_STORAGE_KEY, 'light');
    }
  }, [darkMode]);

  const handleLogout = async () => {
    await logoutSession();
    setUser(null);
    setCredits(null);
  };

  const handleCreditsUpdated = useCallback((updated: CreditsSummary) => {
    setCredits(updated);
  }, []);

  const handleSessionCreated = useCallback((newUser: AuthUser, newCredits: CreditsSummary) => {
    setUser(newUser);
    setCredits(newCredits);
  }, []);

  const handleRequireAuth = useCallback(() => {
    setIsAuthModalOpen(true);
  }, []);

  const handleRequirePayment = useCallback((latestCredits?: CreditsSummary) => {
    if (latestCredits) setCredits(latestCredits);
    setIsPaystackModalOpen(true);
  }, []);

  // Persist logs
  const handleLogActivity = (
    mode: 'id' | 'pin' | 'station' | 'bulk',
    input: string,
    success: boolean,
    title?: string,
    detail?: string
  ) => {
    const newLog: ActivityCheckLog = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      mode,
      input,
      success,
      resultTitle: title,
      resultDetail: detail,
      timestamp: new Date().toLocaleTimeString('en-GB', {
        timeZone: 'Africa/Nairobi',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };

    setLogs((prev) => {
      const updated = [newLog, ...prev.slice(0, 99)];
      try {
        localStorage.setItem(LOGS_STORAGE_KEY, JSON.stringify(updated));
      } catch (e) {
        console.warn('Failed to store logs', e);
      }
      return updated;
    });
  };

  const handleClearLogs = () => {
    setLogs([]);
    localStorage.removeItem(LOGS_STORAGE_KEY);
  };

  // Cross-tab actions
  const handleSelectPinForVerify = (pin: string) => {
    setTargetPinForVerify(pin);
    setActiveTab('pin-verify');
  };

  const pricePerCheck = authConfig?.pricing?.pricePerCheckKes ?? 10;
  const licensePrice = authConfig?.pricing?.siteLicensePriceKes ?? 5000;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased transition-colors duration-200 overflow-x-hidden relative">
      <BrandWatermark variant="page" />
      <div className="relative z-10 max-w-4xl mx-auto px-3 sm:px-4 pt-4 sm:pt-6 md:py-8 pb-24 md:pb-8">
        {/* Top Header */}
        <Header
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
          onOpenSettings={() => {
            if (isAdmin) setIsSettingsOpen(true);
          }}
          apiSettings={apiSettings}
          user={user}
          credits={credits}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onOpenPaystack={() => setIsPaystackModalOpen(true)}
          onOpenClone={() => setIsCloneModalOpen(true)}
          onLogout={handleLogout}
        />

        {/* Clear Install App Invitation & OS-Matched Instructions */}
        <InstallAppBanner />

        {/* Login & Credits Status Strip */}
        <CreditsBanner
          user={user}
          credits={credits}
          pricePerCheckKes={pricePerCheck}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onOpenPaystack={() => setIsPaystackModalOpen(true)}
        />

        {/* Tab Navigation (Top on Desktop, Fixed Bottom on Mobile) */}
        <TabNavigation
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          bulkCount={bulkCount}
          isAdmin={isAdmin}
        />

        {/* Main Workspace Area */}
        <main className="space-y-6 transition-all duration-150">
          {activeTab === 'id-lookup' && (
            <IdToPinChecker
              apiSettings={apiSettings}
              onLogActivity={handleLogActivity}
              onSelectPinForVerify={handleSelectPinForVerify}
              onCreditsUpdated={handleCreditsUpdated}
              onRequireAuth={handleRequireAuth}
              onRequirePayment={handleRequirePayment}
              onNotify={showToast}
            />
          )}

          {activeTab === 'pin-verify' && (
            <PinVerifier
              initialPin={targetPinForVerify}
              apiSettings={apiSettings}
              onLogActivity={handleLogActivity}
              onCreditsUpdated={handleCreditsUpdated}
              onRequireAuth={handleRequireAuth}
              onRequirePayment={handleRequirePayment}
              onNotify={showToast}
            />
          )}

          {activeTab === 'bulk' && (
            <BulkProcessor
              apiSettings={apiSettings}
              credits={credits}
              onLogActivity={handleLogActivity}
              onUpdateBulkCount={setBulkCount}
              onCreditsUpdated={handleCreditsUpdated}
              onRequireAuth={handleRequireAuth}
              onRequirePayment={handleRequirePayment}
              onNotify={showToast}
            />
          )}

          {activeTab === 'services' && <KraServicesShowcase />}

          {activeTab === 'history' && (
            <ActivityHistory
              logs={logs}
              onClearLogs={handleClearLogs}
            />
          )}

          {activeTab === 'admin' && isAdmin && (
            <AdminDashboard
              onOpenSettings={() => setIsSettingsOpen(true)}
              onOpenClone={() => setIsCloneModalOpen(true)}
              licensePriceKes={licensePrice}
            />
          )}

          {/* Featured KRA Services Strip on primary checker tabs */}
          {activeTab !== 'services' && activeTab !== 'admin' && (
            <KraServicesShowcase
              compact
              onViewAll={() => setActiveTab('services')}
            />
          )}
        </main>

        {/* Footer */}
        <SeoFooter
          onOpenClone={() => setIsCloneModalOpen(true)}
          siteLicensePriceKes={licensePrice}
        />

        {/* Login Modal */}
        <LoginModal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
          onSwitchToPaystack={() => setIsPaystackModalOpen(true)}
          config={authConfig}
          authError={authError}
          onClearError={() => setAuthError(null)}
        />

        {/* Paystack Checkout Modal */}
        <PaystackModal
          isOpen={isPaystackModalOpen}
          onClose={() => setIsPaystackModalOpen(false)}
          user={user}
          credits={credits}
          config={authConfig}
          onCreditsUpdated={handleCreditsUpdated}
          onSessionCreated={handleSessionCreated}
        />

        {/* Commercial Clone License Modal */}
        <CloneLicenseModal
          isOpen={isCloneModalOpen}
          onClose={() => setIsCloneModalOpen(false)}
          user={user}
          config={authConfig}
          initialLicense={returnedLicense}
        />

        {/* Admin-Only Initial Setup & Gateway Preferences Modal */}
        {isAdmin && (
          <ApiDocsAndSettingsModal
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            apiSettings={apiSettings}
            authConfig={authConfig}
            onUpdateSettings={setApiSettings}
          />
        )}

        <OfflineIndicator />
        <SmartToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>
    </div>
  );
}
