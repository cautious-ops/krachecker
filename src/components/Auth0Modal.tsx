import React, { useEffect, useState } from 'react';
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

function isRunningInIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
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
  const [waitingPopup, setWaitingPopup] = useState(false);
  const [preloadedUrl, setPreloadedUrl] = useState<string | null>(null);
  const [popupBlockedUrl, setPopupBlockedUrl] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [copiedCallback, setCopiedCallback] = useState(false);

  // Pre-fetch authorize URL when modal opens so popup can launch synchronously on user tap
  useEffect(() => {
    if (!isOpen) {
      setWaitingPopup(false);
      setPopupBlockedUrl(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    getAuth0AuthorizeUrl(false)
      .then((res) => {
        if (!cancelled && res.url) {
          setPreloadedUrl(res.url);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const currentOriginCallback = `${window.location.origin}/auth/callback`;
  const combinedError = localError || authError;
  const pricePerCheck = config?.pricing?.pricePerCheckKes ?? 10;
  const isAdminConfigVisible = Boolean(config?.setupStatus);

  const launchAuthPopup = (targetUrl: string): boolean => {
    const width = Math.min(520, window.screen.availWidth - 24);
    const height = Math.min(680, window.screen.availHeight - 48);
    const left = Math.max(0, Math.round((window.screen.width - width) / 2));
    const top = Math.max(0, Math.round((window.screen.height - height) / 2));
    const popup = window.open(
      targetUrl,
      'kra_pin_checker_login',
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
    );
    if (!popup || popup.closed || typeof popup.closed === 'undefined') {
      return false;
    }
    popup.focus();
    return true;
  };

  const handleContinueWithLogin = async () => {
    setLocalError(null);
    setPopupBlockedUrl(null);
    onClearError();

    const inIframe = isRunningInIframe();

    // If running inside an iframe (e.g. AI Studio preview or embedded WebView),
    // Auth0 sends X-Frame-Options: DENY, so NEVER navigate the iframe directly.
    // Open Auth0 directly in a popup/new window so login.mwashcyber.co.ke connects cleanly.
    if (inIframe) {
      if (preloadedUrl) {
        const opened = launchAuthPopup(preloadedUrl);
        if (opened) {
          setWaitingPopup(true);
        } else {
          setPopupBlockedUrl(preloadedUrl);
        }
        return;
      }

      // Open synchronous placeholder popup immediately to preserve user gesture on iOS/mobile Safari
      const pendingPopup = window.open('about:blank', 'kra_pin_checker_login', 'width=520,height=680,scrollbars=yes,resizable=yes');
      setLoading(true);
      try {
        const res = await getAuth0AuthorizeUrl(false);
        if (!res.url) {
          if (pendingPopup && !pendingPopup.closed) pendingPopup.close();
          setLocalError(res.message || 'Login service is not configured on the server yet.');
          setLoading(false);
          return;
        }
        setPreloadedUrl(res.url);
        if (pendingPopup && !pendingPopup.closed) {
          pendingPopup.location.href = res.url;
          setWaitingPopup(true);
        } else {
          setPopupBlockedUrl(res.url);
        }
      } catch (err: any) {
        if (pendingPopup && !pendingPopup.closed) pendingPopup.close();
        setLocalError(err.message || 'Unable to start login flow.');
      } finally {
        setLoading(false);
      }
      return;
    }

    // Top-level browser / standalone mobile PWA: same-page redirect works natively
    setLoading(true);
    try {
      const targetUrl = preloadedUrl || (await getAuth0AuthorizeUrl(false)).url;
      if (!targetUrl) {
        setLocalError('Login service is not configured on the server yet.');
        setLoading(false);
        return;
      }
      window.location.assign(targetUrl);
    } catch (err: any) {
      setLocalError(err.message || 'Unable to start login flow.');
      setLoading(false);
    }
  };

  const handleCopyCallback = () => {
    navigator.clipboard.writeText(currentOriginCallback);
    setCopiedCallback(true);
    setTimeout(() => setCopiedCallback(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/70 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 rounded-t-2xl sm:rounded-2xl max-w-md w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150 pb-[env(safe-area-inset-bottom)]">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-[#F6821F] to-[#E86C10] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/15 border border-white/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold leading-tight">Login to KRA PIN Checker</h3>
              <p className="text-xs text-white/90">Login for 10 free checks or pay KSh {pricePerCheck} per check</p>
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
                <span>Login: 10 Free</span>
              </div>
              <p className="text-[11px] text-emerald-800/80 dark:text-emerald-200/80">
                Log in to get 10 free checks. After 10, pay KSh {pricePerCheck}/check via Paystack.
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

          {waitingPopup && (
            <div className="p-3.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-900/50 text-xs space-y-2">
              <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <div className="w-3.5 h-3.5 border-2 border-[#F6821F]/30 border-t-[#F6821F] rounded-full animate-spin" />
                <span>Complete login in the popup window...</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                Once you sign in, this page will update automatically with your 10 free checks.
              </p>
              {preloadedUrl && (
                <a
                  href={preloadedUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#F6821F] hover:underline"
                >
                  <span>Popup didn&apos;t appear? Open Login Window</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          {popupBlockedUrl && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs space-y-2">
              <div className="font-bold text-amber-900 dark:text-amber-200">
                Popup Blocked by Browser
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                Tap the button below to open the secure login window in a new tab:
              </p>
              <a
                href={popupBlockedUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setWaitingPopup(true)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-xs flex items-center justify-center gap-2"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open Login Window</span>
              </a>
            </div>
          )}

          {config && !config.auth0Configured && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs space-y-1.5">
              <div className="font-bold text-amber-900 dark:text-amber-200">
                Login Service Unavailable
              </div>
              <p className="text-[11px] text-amber-800 dark:text-amber-300">
                Login credentials are not configured on this server yet. You can still pay KSh {pricePerCheck} per check via Paystack below.
              </p>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={handleContinueWithLogin}
              disabled={loading}
              id="auth0-continue-btn"
              className="w-full min-h-[46px] py-3 px-5 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 transition-all cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Opening Login...</span>
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  <span>Login (10 Free Checks)</span>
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
              className="w-full min-h-[44px] py-2.5 px-5 rounded-xl bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100 dark:hover:bg-sky-900/50 border border-sky-200 dark:border-sky-800 text-[#098EC0] dark:text-sky-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <CreditCard className="w-4 h-4" />
              <span>Skip Login — Pay KSh {pricePerCheck} per Check via Paystack</span>
            </button>
          </div>

          {/* Admin-only Callback URL Reference */}
          {isAdminConfigVisible && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold">Allowed Login Callback URL:</span>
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
          )}
        </div>
      </div>
    </div>
  );
};
