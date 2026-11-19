import React, { useState } from 'react';
import { X, Key, Radio, Shield, Copy, Check, Terminal, ExternalLink, Code2, Server } from 'lucide-react';
import { ApiSettings } from '../types';
import { saveApiSettings } from '../services/kraApi';

interface ApiDocsAndSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiSettings: ApiSettings;
  onUpdateSettings: (newSettings: ApiSettings) => void;
}

export const ApiDocsAndSettingsModal: React.FC<ApiDocsAndSettingsModalProps> = ({
  isOpen,
  onClose,
  apiSettings,
  onUpdateSettings,
}) => {
  const [formData, setFormData] = useState<ApiSettings>({ ...apiSettings });
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'gateway' | 'vercel' | 'api-docs'>('gateway');

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveApiSettings(formData);
    onUpdateSettings(formData);
    setSavedToast(true);
    setTimeout(() => {
      setSavedToast(false);
      onClose();
    }, 1200);
  };

  const handleCopyText = (text: string, sectionId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(sectionId);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const sampleEnvText = `APP_URL="${formData.appUrl || 'https://krachecker.mwashcyber.co.ke'}"
APP_DOMAIN="${formData.domain || 'krachecker.mwashcyber.co.ke'}"

# KRA ID to PIN API Credentials
KRA_ID_CONSUMER_KEY="${formData.idConsumerKey || 'coj6mZALLuwJXAHNcZ3nXKxCdymRndlMoQoxX7YmAJWDnZ5w'}"
KRA_ID_CONSUMER_SECRET="${formData.idConsumerSecret || 'cCjQ6zoDwQBjRMdQ1A3ZHq79HvCjDkULMsq40U3PfAUdHgEQfISAMIZqZTZPGodZ'}"

# KRA PIN Verification API Credentials
KRA_PIN_CONSUMER_KEY="${formData.pinConsumerKey || 'lCogU8wvW7EcjFdCTWt6xZGtLCZIpyi50fAIBIjUUZ9rwfBj'}"
KRA_PIN_CONSUMER_SECRET="${formData.pinConsumerSecret || 'gvXDXZJRKmNqWqrte4NrQAaG0ibxogvhoRTsHMv8CHrqShKbjKoWvz0VkxJ3nlwt'}"

# KRA Office / DTD Station API Credentials
KRA_OFFICE_CONSUMER_KEY="${formData.officeConsumerKey || 'wGfmzC7zmNntk1aMZFaJ7oHsh76DIlRyKvRlwZKfS3202VZQ'}"
KRA_OFFICE_CONSUMER_SECRET="${formData.officeConsumerSecret || 'A7WdLmgDOlxoenjYdIjUYjyFXxToBLjWXoyVQts6zlkGxiQoZ9GMWHIs9vpPt0Ga'}"

# Auth0 Authentication Credentials
AUTH0_DOMAIN="login.mwashcyber.co.ke"
AUTH0_CLIENT_ID="your_auth0_client_id"
AUTH0_CLIENT_SECRET="your_auth0_client_secret"
SESSION_SECRET="your_random_session_secret"

# Paystack Payment Gateway (KSh 20 for 2 Checks)
PAYSTACK_SECRET_KEY="sk_live_or_test_your_paystack_secret_key"
PAYSTACK_PUBLIC_KEY="pk_live_or_test_your_paystack_public_key"
`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-[#F6821F] to-[#E86C10] text-white flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Key className="w-5 h-5" />
              <span>Gateway Settings & Open Source Setup</span>
            </h3>
            <p className="text-xs text-white/90 mt-0.5">
              Configure KRA Developer credentials, Vercel deployments, or explore endpoints.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Inner Navigation Tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-4 pt-2 gap-2 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('gateway')}
            className={`px-3.5 py-2.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'gateway'
                ? 'border-[#F6821F] text-[#F6821F]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Gateway Mode & Keys
          </button>
          <button
            onClick={() => setActiveTab('vercel')}
            className={`px-3.5 py-2.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'vercel'
                ? 'border-[#F6821F] text-[#F6821F]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            Deploy on Vercel
          </button>
          <button
            onClick={() => setActiveTab('api-docs')}
            className={`px-3.5 py-2.5 border-b-2 transition-all cursor-pointer ${
              activeTab === 'api-docs'
                ? 'border-[#F6821F] text-[#F6821F]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200'
            }`}
          >
            API Endpoints & cURL
          </button>
        </div>

        {/* Tab Content Body */}
        <div className="p-5 overflow-y-auto flex-1 text-xs">
          {activeTab === 'gateway' && (
            <form onSubmit={handleSave} className="space-y-4">
              {/* Gateway Mode Switch */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <label className="block font-bold text-slate-900 dark:text-white uppercase tracking-wider mb-2">
                  Operating Mode
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, mode: 'sandbox' })}
                    className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                      formData.mode === 'sandbox'
                        ? 'border-[#F6821F] bg-orange-50/50 dark:bg-orange-950/20 text-[#F6821F] ring-2 ring-[#F6821F]/20'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Radio className="w-4 h-4 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">High-Fidelity Sandbox</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Zero setup. Generates valid deterministic Kenyan PINs and stations.
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, mode: 'live' })}
                    className={`p-3 rounded-xl border text-left flex items-start gap-2.5 transition-all cursor-pointer ${
                      formData.mode === 'live'
                        ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/20 text-emerald-600 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Radio className="w-4 h-4 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">Live KRA Gateway API</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Connects directly to official KRA OAuth endpoints with your developer credentials.
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Custom Domain Configuration */}
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-[11px] font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                    Custom Domain / Host URL
                  </label>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold">
                    Saved & Connected
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                      Production Domain
                    </label>
                    <input
                      type="text"
                      value={formData.domain || ''}
                      onChange={(e) => setFormData({ ...formData, domain: e.target.value })}
                      placeholder="krachecker.mwashcyber.co.ke"
                      className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-500 dark:text-slate-400 mb-0.5">
                      Base App URL
                    </label>
                    <input
                      type="text"
                      value={formData.appUrl || ''}
                      onChange={(e) => setFormData({ ...formData, appUrl: e.target.value })}
                      placeholder="https://krachecker.mwashcyber.co.ke"
                      className="w-full px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>

              {/* Developer Keys Inputs */}
              <div className="space-y-3">
                <div className="font-bold text-slate-900 dark:text-white flex items-center justify-between">
                  <span>KRA Developer API Credentials (Saved)</span>
                  <a
                    href="https://api.kra.go.ke"
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#F6821F] hover:underline flex items-center gap-1 text-[11px]"
                  >
                    <span>KRA Developer Portal</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                {/* ID-to-PIN Keys */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <div className="font-semibold text-slate-800 dark:text-slate-200 text-[11px]">
                    1. ID to PIN Endpoint API Key
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                        Consumer Key
                      </label>
                      <input
                        type="text"
                        value={formData.idConsumerKey}
                        onChange={(e) => setFormData({ ...formData, idConsumerKey: e.target.value })}
                        placeholder="coj6mZALLuwJXAHNcZ3nX..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                        Consumer Secret
                      </label>
                      <input
                        type="password"
                        value={formData.idConsumerSecret}
                        onChange={(e) => setFormData({ ...formData, idConsumerSecret: e.target.value })}
                        placeholder="cCjQ6zoDwQBjRMdQ1A3..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* PIN Verification Keys */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <div className="font-semibold text-slate-800 dark:text-slate-200 text-[11px]">
                    2. PIN-by-PIN Verification API Key
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                        PIN Consumer Key
                      </label>
                      <input
                        type="text"
                        value={formData.pinConsumerKey}
                        onChange={(e) => setFormData({ ...formData, pinConsumerKey: e.target.value })}
                        placeholder="lCogU8wvW7EcjFdCTWt6..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                        PIN Consumer Secret
                      </label>
                      <input
                        type="password"
                        value={formData.pinConsumerSecret}
                        onChange={(e) => setFormData({ ...formData, pinConsumerSecret: e.target.value })}
                        placeholder="gvXDXZJRKmNqWqrte4..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Station API Keys */}
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/80 space-y-2">
                  <div className="font-semibold text-slate-800 dark:text-slate-200 text-[11px]">
                    3. Tax Service Area / Station API Key
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                        Office Consumer Key
                      </label>
                      <input
                        type="text"
                        value={formData.officeConsumerKey}
                        onChange={(e) => setFormData({ ...formData, officeConsumerKey: e.target.value })}
                        placeholder="wGfmzC7zmNntk1aMZFa..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                        Office Consumer Secret
                      </label>
                      <input
                        type="password"
                        value={formData.officeConsumerSecret}
                        onChange={(e) => setFormData({ ...formData, officeConsumerSecret: e.target.value })}
                        placeholder="A7WdLmgDOlxoenjYdIj..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 font-mono text-xs text-slate-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  id="save-api-settings-btn"
                  className="px-5 py-2 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  {savedToast ? <Check className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                  <span>{savedToast ? 'Saved!' : 'Save Preferences'}</span>
                </button>
              </div>
            </form>
          )}

          {activeTab === 'vercel' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <h4 className="font-bold text-slate-900 dark:text-white text-sm mb-1 flex items-center gap-2">
                  <Server className="w-4 h-4 text-[#F6821F]" />
                  1-Click Vercel Deployment Instructions
                </h4>
                <p className="text-slate-600 dark:text-slate-400">
                  OpenKRA comes pre-configured with <code className="bg-slate-200 dark:bg-slate-700 px-1 py-0.5 rounded font-mono">vercel.json</code>. You can deploy it to Vercel in seconds.
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <a
                    href="https://vercel.com/new"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-black text-white dark:bg-white dark:text-black font-bold text-xs shadow-xs"
                  >
                    <span>Import into Vercel</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-bold text-slate-700 dark:text-slate-300">
                    Vercel Project Environment Variables
                  </span>
                  <button
                    onClick={() => handleCopyText(sampleEnvText, 'env')}
                    className="text-[#F6821F] hover:underline flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                  >
                    {copiedSection === 'env' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedSection === 'env' ? 'Copied' : 'Copy All'}</span>
                  </button>
                </div>

                <pre className="p-3 rounded-xl bg-slate-900 text-slate-200 font-mono text-[11px] overflow-x-auto">
                  {sampleEnvText}
                </pre>
              </div>
            </div>
          )}

          {activeTab === 'api-docs' && (
            <div className="space-y-4">
              <div>
                <h4 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5 mb-1">
                  <Terminal className="w-4 h-4 text-[#F6821F]" />
                  API Endpoints
                </h4>
                <p className="text-slate-600 dark:text-slate-400">
                  The local and hosted backend offers REST proxy endpoints for automated integrations.
                </p>
              </div>

              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-2 font-mono font-bold text-slate-900 dark:text-white mb-1">
                    <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[10px]">POST</span>
                    <span>/api/kra/id-lookup</span>
                  </div>
                  <pre className="p-2 rounded bg-slate-900 text-slate-200 font-mono text-[10px] overflow-x-auto">
{`curl -X POST https://your-domain.vercel.app/api/kra/id-lookup \\
  -H "Content-Type: application/json" \\
  -d '{"idNumber": "28941052", "taxpayerType": "KE"}'`}
                  </pre>
                </div>

                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="flex items-center gap-2 font-mono font-bold text-slate-900 dark:text-white mb-1">
                    <span className="px-1.5 py-0.5 rounded bg-blue-600 text-white text-[10px]">POST</span>
                    <span>/api/kra/station-locator</span>
                  </div>
                  <pre className="p-2 rounded bg-slate-900 text-slate-200 font-mono text-[10px] overflow-x-auto">
{`curl -X POST https://your-domain.vercel.app/api/kra/station-locator \\
  -H "Content-Type: application/json" \\
  -d '{"pin": "A012345678Z"}'`}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
