import React, { useState } from 'react';
import { X, ShieldCheck, LogIn, Sparkles, CreditCard, AlertCircle, Copy, Check, ExternalLink } from 'lucide-react';
import { PublicAuthConfig } from '../types';
import { getAuth0AuthorizeUrl } from '../services/authAndBilling';

interface Auth0ModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitchToPaystack: () => void;
  config: PublicAuthConfig | null;
  authError: string | null;
  onClearError: () => void;
}

export const Auth0Modal: React.FC<Auth0ModalProps> = ({
  isOpen,
  onClose,
  onSwitchToPaystack,
  config,
  authError,
  onClearError,
}) => {
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);

  if (!isOpen) return null;

  const currentOriginCallback = `${window.location.origin}/auth/callback`;
  const combinedError = localError || authError;
  const pricePerCheck = config?.pricing?.pricePerCheckKes ?? 10;

  const handleContinueWithAuth0 = async () => {
    setLoading(true);
    setLocalError(null);
    onClearError();

    try {
      const res = await getAuth0AuthorizeUrl(false);
      if (!res.url) {
        setLocalError(
          res.message ||
            'Auth0 keys (AUTH0_DOMAIN, AUTH0_CLIENT_ID, AUTH0_CLIENT_SECRET) are not configured on the server yet.'
        );
        setLoading(false);
        return;
      }

      const width = 520;
      const height = 680;
      const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
      const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));

      const popup = window.open(
        res.url,
        'kra_checker_auth0_login',
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
      );

      if (!popup) {
        setLocalError('Popup was blocked by your browser. Please allow popups for this site to sign in with Auth0.');
      }
    } catch (err: any) {
      setLocalError(err.message || 'Unable to start Auth0 login flow.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyCallback = () => {
    navigator.clipboard.writeText(currentOriginCallback);
    setCopiedCallback(true);
    setTimeout(() => setCopiedCallback(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-[#F6821F] to-[#E86C10] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/15 border border-white/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold leading-tight">Sign in to KRA PIN Checker</h3>
              <p className="text-xs text-white/90">Sign in with Auth0 or pay KSh {pricePerCheck} per check</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-colors cursor-pointer"
            aria-label="Close login modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Two Ways to Check */}
          <div className="grid grid-cols-2 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50">
              <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-300 mb-1">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auth0: 10 Free</span>
              </div>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-200/80">
                Sign in with Auth0 to get 10 free checks. After 10, pay KSh {pricePerCheck}/check.
              </p>
            </div>

            <div className="p-3 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200/70 dark:border-sky-900/50">
              <div className="flex items-center gap-1.5 font-bold text-[#0BA4DB] mb-1">
                <CreditCard className="w-3.5 h-3.5" />
                <span>Guest: KSh {pricePerCheck}/check</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Prefer not to log in? Pay KSh {pricePerCheck} per check directly via Paystack.
              </p>
            </div>
          </div>

          {combinedError && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <div>{combinedError}</div>
            </div>
          )}

          {config && !config.auth0Configured && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs space-y-1.5">
              <div className="font-bold text-amber-900 dark:text-amber-200">
                Initial Auth0 Setup Required
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                Add <code className="font-mono font-bold">AUTH0_DOMAIN</code>,{' '}
                <code className="font-mono font-bold">AUTH0_CLIENT_ID</code>, and{' '}
                <code className="font-mono font-bold">AUTH0_CLIENT_SECRET</code> in your server environment variables (see API &amp; Setup tab).
              </p>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleContinueWithAuth0}
              disabled={loading}
              id="auth0-continue-btn"
              className="w-full py-3 px-5 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 transition-all cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Opening Auth0 Login...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>
                    Sign In with Auth0 (10 Free Checks)
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onSwitchToPaystack();
              }}
              id="auth0-switch-paystack-btn"
              className="w-full py-2.5 px-5 rounded-xl bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 border border-sky-200 dark:border-sky-800 text-[#098EC0] dark:text-sky-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              <span>Skip Login — Pay KSh {pricePerCheck} per Check via Paystack</span>
            </button>
          </div>

          {/* Callback URL Reference for Auth0 Dashboard */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Auth0 Allowed Callback URL:</span>
              <button
                type="button"
                onClick={handleCopyCallback}
                className="text-[#F6821F] hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {copiedCallback ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedCallback ? 'Copied' : 'Copy URL'}</span>
              </button>
            </div>
            <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-[10px] text-slate-700 dark:text-slate-300 break-all">
              {currentOriginCallback}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
