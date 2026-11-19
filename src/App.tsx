import React, { useState, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { CreditsBanner } from './components/CreditsBanner';
import { TabNavigation, ActiveTab } from './components/TabNavigation';
import { IdToPinChecker } from './components/IdToPinChecker';
import { PinVerifier } from './components/PinVerifier';
import { TaxServiceAreaLocator } from './components/TaxServiceAreaLocator';
import { BulkProcessor } from './components/BulkProcessor';
import { ActivityHistory } from './components/ActivityHistory';
import { ApiDocsAndSettingsModal } from './components/ApiDocsAndSettingsModal';
import { Auth0Modal } from './components/Auth0Modal';
import { PaystackModal } from './components/PaystackModal';
import { SeoFooter } from './components/SeoFooter';
import { ApiSettings, ActivityCheckLog, AuthUser, CreditsSummary, PublicAuthConfig } from './types';
import { getStoredApiSettings } from './services/kraApi';
import {
  fetchPublicAuthConfig,
  fetchCurrentSession,
  setStoredSessionToken,
  logoutSession,
} from './services/authAndBilling';

const LOGS_STORAGE_KEY = 'openkra_activity_logs';
const THEME_STORAGE_KEY = 'openkra_theme';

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

  // Auth0 & Paystack Credits state
  const [authConfig, setAuthConfig] = useState<PublicAuthConfig | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [credits, setCredits] = useState<CreditsSummary | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isPaystackModalOpen, setIsPaystackModalOpen] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Cross-tab prefilled values
  const [targetPinForVerify, setTargetPinForVerify] = useState<string>('');
  const [targetPinForStation, setTargetPinForStation] = useState<string>('');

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

  // Load Auth0 / Paystack config and current user session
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

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  // Listen for Auth0 OAuth popup postMessage
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost') && origin !== window.location.origin) {
        return;
      }

      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        if (event.data.token) {
          setStoredSessionToken(event.data.token);
        }
        if (event.data.user) {
          setUser(event.data.user);
        }
        if (event.data.credits) {
          setCredits(event.data.credits);
        }
        setAuthError(null);
        setIsAuthModalOpen(false);
        void refreshSession();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        setAuthError(event.data.error || 'Auth0 sign-in failed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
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

  const handleSelectPinForStation = (pin: string) => {
    setTargetPinForStation(pin);
    setActiveTab('station-locator');
  };

  return (
    <div className="min-h-screen bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-slate-100 antialiased transition-colors duration-200">
      <div className="max-w-4xl mx-auto px-3 sm:px-4 py-6 md:py-8">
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
          onLogout={handleLogout}
        />

        {/* Auth0 & Credits Status Strip */}
        <CreditsBanner
          user={user}
          credits={credits}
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
              onSelectPinForStation={handleSelectPinForStation}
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
              onSelectPinForStation={handleSelectPinForStation}
              onCreditsUpdated={handleCreditsUpdated}
              onRequireAuth={handleRequireAuth}
              onRequirePayment={handleRequirePayment}
            />
          )}

          {activeTab === 'station-locator' && (
            <TaxServiceAreaLocator
              initialPin={targetPinForStation}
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
              <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Open Source Developer Docs & Setup
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Everything you need to clone, run locally, customize, or deploy to Vercel.
                  </p>
                </div>
                <button
                  onClick={() => setIsSettingsOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-xs shadow-xs cursor-pointer"
                >
                  Configure API Keys
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700">
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-2">
                    1. Clone & Run Locally
                  </h3>
                  <pre className="p-3 rounded-lg bg-slate-900 text-slate-200 font-mono text-[11px] overflow-x-auto">
{`git clone https://github.com/your-org/openkra.git
cd openkra
npm install
npm run dev`}
                  </pre>
                  <p className="mt-2 text-slate-500 dark:text-slate-400">
                    Runs at <code className="text-slate-700 dark:text-slate-300 font-mono">http://localhost:3000</code>.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700">
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm mb-2">
                    2. Deploy on Vercel
                  </h3>
                  <pre className="p-3 rounded-lg bg-slate-900 text-slate-200 font-mono text-[11px] overflow-x-auto">
{`npm i -g vercel
vercel`}
                  </pre>
                  <p className="mt-2 text-slate-500 dark:text-slate-400">
                    Or link your GitHub repo directly in the Vercel dashboard. Zero configuration needed!
                  </p>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* SEO & Educational Footer */}
        <SeoFooter />

        {/* Auth0 Login Modal */}
        <Auth0Modal
          isOpen={isAuthModalOpen}
          onClose={() => setIsAuthModalOpen(false)}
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
        />

        {/* Settings & API Playground Modal */}
        <ApiDocsAndSettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          apiSettings={apiSettings}
          onUpdateSettings={setApiSettings}
        />
      </div>
    </div>
  );
}
