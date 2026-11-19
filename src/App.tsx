import React, { useState, useEffect, useCallback } from 'react';
import { CheckCircle2, AlertCircle, PackageCheck, Settings, X } from 'lucide-react';
import { Header } from './components/Header';
import { CreditsBanner } from './components/CreditsBanner';
import { TabNavigation, ActiveTab } from './components/TabNavigation';
import { IdToPinChecker } from './components/IdToPinChecker';
import { PinVerifier } from './components/PinVerifier';
import { BulkProcessor } from './components/BulkProcessor';
import { ActivityHistory } from './components/ActivityHistory';
import { ApiDocsAndSettingsModal } from './components/ApiDocsAndSettingsModal';
import { Auth0Modal } from './components/Auth0Modal';
import { PaystackModal } from './components/PaystackModal';
import { CloneLicenseModal } from './components/CloneLicenseModal';
import { SeoFooter } from './components/SeoFooter';
import { OfflineIndicator } from './components/OfflineIndicator';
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

  // Auth0 & Paystack Credits + Clone License state
  const [authConfig, setAuthConfig] = useState<PublicAuthConfig | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [credits, setCredits] = useState<CreditsSummary | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isPaystackModalOpen, setIsPaystackModalOpen] = useState<boolean>(false);
  const [isCloneModalOpen, setIsCloneModalOpen] = useState<boolean>(false);
  const [returnedLicense, setReturnedLicense] = useState<SiteLicenseRecord | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [redirectNotice, setRedirectNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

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
    } else if (authStatus === 'success') {
      setRedirectNotice({
        type: 'success',
        message: 'Logged in! Your account checks are ready.',
      });
    }

    if (paymentStatus === 'error') {
      setRedirectNotice({
        type: 'error',
        message: paymentError || 'Payment was not completed.',
      });
    } else if (paymentStatus === 'success') {
      if (purchaseType === 'site_license' && reference) {
        verifyPaystackPayment(reference)
          .then((res) => {
            if (res.license) {
              setReturnedLicense(res.license);
              setIsCloneModalOpen(true);
            }
          })
          .catch(() => {});
      } else {
        setRedirectNotice({
          type: 'success',
          message: `Payment confirmed! +${checksAdded || '1'} check(s) credited to your account.`,
        });
      }
    }

    void refreshSession();
  }, [refreshSession]);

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
  const setup = authConfig?.setupStatus;

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased transition-colors duration-200 overflow-x-hidden">
      <div className="max-w-4xl mx-auto px-3 sm:px-4 pt-4 sm:pt-6 md:py-8 pb-24 md:pb-8">
        {/* Top Header */}
        <Header
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode(!darkMode)}
          onOpenSettings={() => setIsSettingsOpen(true)}
          apiSettings={apiSettings}
          user={user}
          credits={credits}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onOpenPaystack={() => setIsPaystackModalOpen(true)}
          onOpenClone={() => setIsCloneModalOpen(true)}
          onLogout={handleLogout}
        />

        {redirectNotice && (
          <div
            className={`mb-4 p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs font-semibold ${
              redirectNotice.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-200'
                : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300'
            }`}
          >
            <div className="flex items-center gap-2">
              {redirectNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
              )}
              <span>{redirectNotice.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setRedirectNotice(null)}
              className="p-1 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Login & Credits Status Strip */}
        <CreditsBanner
          user={user}
          credits={credits}
          pricePerCheckKes={pricePerCheck}
          onOpenAuth={() => setIsAuthModalOpen(true)}
          onOpenPaystack={() => setIsPaystackModalOpen(true)}
        />

        {/* Tab Navigation */}
        <TabNavigation
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          bulkCount={bulkCount}
        />

        {/* Main Workspace Area */}
        <main className="transition-all duration-150">
          {activeTab === 'id-lookup' && (
            <IdToPinChecker
              apiSettings={apiSettings}
              onLogActivity={handleLogActivity}
              onSelectPinForVerify={handleSelectPinForVerify}
              onCreditsUpdated={handleCreditsUpdated}
              onRequireAuth={handleRequireAuth}
              onRequirePayment={handleRequirePayment}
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
            />
          )}

          {activeTab === 'history' && (
            <ActivityHistory
              logs={logs}
              onClearLogs={handleClearLogs}
            />
          )}

          {activeTab === 'docs' && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-sm border border-slate-200 dark:border-slate-800 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    KRA PIN Checker — Initial Setup &amp; Cloning
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Configure your Login &amp; Paystack Vercel environment variables, or purchase a commercial license to clone this site.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => setIsSettingsOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <Settings className="w-3.5 h-3.5 text-[#F6821F]" />
                    <span>Initial Setup Checklist</span>
                  </button>
                  <button
                    onClick={() => setIsCloneModalOpen(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-xs shadow-xs cursor-pointer flex items-center gap-1.5"
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    <span>Clone Site (KSh {licensePrice.toLocaleString()})</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 space-y-2">
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                    1. Login &amp; Paystack Keys Status
                  </h3>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span>Login Keys (AUTH0_DOMAIN / ID / SECRET)</span>
                      {setup?.auth0Domain && setup?.auth0ClientId && setup?.auth0ClientSecret ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
                          <AlertCircle className="w-3.5 h-3.5" /> Add in Env
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span>Paystack Key (PAYSTACK_SECRET_KEY)</span>
                      {setup?.paystackSecretKey ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
                          <AlertCircle className="w-3.5 h-3.5" /> Add in Env
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between">
                      <span>KRA Gateway Credentials</span>
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Saved
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 space-y-2">
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                    2. Pricing &amp; Clone Licensing
                  </h3>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                    <li>• User Login: <strong>10 Free Checks</strong> per account</li>
                    <li>• Paid Check: <strong>KSh {pricePerCheck} per check</strong> (with or without login)</li>
                    <li>• Site Clone License: <strong>KSh {licensePrice.toLocaleString()}</strong> one-time via Paystack</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Footer */}
        <SeoFooter
          onOpenClone={() => setIsCloneModalOpen(true)}
          siteLicensePriceKes={licensePrice}
        />

        {/* Auth0 Login Modal */}
        <Auth0Modal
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

        {/* Initial Setup & Gateway Preferences Modal */}
        <ApiDocsAndSettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          apiSettings={apiSettings}
          authConfig={authConfig}
          onUpdateSettings={setApiSettings}
        />

        <OfflineIndicator />
      </div>
    </div>
  );
}
