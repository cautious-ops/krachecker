import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  Monitor,
  Share,
  MoreVertical,
  PlusSquare,
  ChevronDown,
  ChevronUp,
  X,
  CheckCircle2,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const LOGO_URL =
  'https://mwashcyber.co.ke/wp-content/uploads/2026/05/cropped-cropped-mwash-logo-1-150x150.png';

type GuidePlatform = 'android' | 'ios' | 'desktop';

export const InstallAppBanner: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [platform, setPlatform] = useState<GuidePlatform>(isIOS ? 'ios' : 'android');
  const [installing, setInstalling] = useState(false);

  if (isInstalled || dismissed) {
    return null;
  }

  const handleInstallNow = async () => {
    if (isInstallable) {
      setInstalling(true);
      try {
        await install();
      } finally {
        setInstalling(false);
      }
    } else {
      setShowInstructions(true);
    }
  };

  return (
    <div className="mb-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white p-4 sm:p-5 border border-slate-700/80 shadow-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-white p-1.5 shadow-sm shrink-0 flex items-center justify-center">
            <img
              src={LOGO_URL}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = '/pwa-192x192.png';
              }}
              alt="KRA PIN Checker App Icon"
              className="w-full h-full object-contain rounded-lg"
            />
          </div>

          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-400 mb-0.5">
              <CheckCircle2 className="w-3 h-3" />
              <span>Installable Mobile &amp; Desktop App</span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-white leading-snug">
              Install KRA PIN Checker on Your Device
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Get 1-tap access from your Home Screen, faster loading, and instant KRA PIN checks anytime.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleInstallNow}
            disabled={installing}
            id="install-banner-cta-btn"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-xs shadow-sm transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{isInstallable ? 'Install App Now' : 'How to Install App'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowInstructions((v) => !v)}
            className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-100 font-semibold text-xs transition-colors cursor-pointer"
          >
            <span>Steps</span>
            {showInstructions ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Dismiss install invitation"
            title="Dismiss"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Expandable Step-by-Step Instructions */}
      {showInstructions && (
        <div className="mt-4 pt-4 border-t border-white/10 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPlatform('android')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                platform === 'android'
                  ? 'bg-[#F6821F] text-white'
                  : 'bg-white/10 text-slate-300 hover:bg-white/15'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Android (Chrome)</span>
            </button>
            <button
              type="button"
              onClick={() => setPlatform('ios')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                platform === 'ios'
                  ? 'bg-[#F6821F] text-white'
                  : 'bg-white/10 text-slate-300 hover:bg-white/15'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>iPhone / iPad (Safari)</span>
            </button>
            <button
              type="button"
              onClick={() => setPlatform('desktop')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                platform === 'desktop'
                  ? 'bg-[#F6821F] text-white'
                  : 'bg-white/10 text-slate-300 hover:bg-white/15'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Windows / Mac</span>
            </button>
          </div>

          {platform === 'android' && (
            <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-200">
              <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </span>
                <span>
                  Open this site in <strong>Google Chrome</strong> on Android and tap{' '}
                  <MoreVertical className="w-3.5 h-3.5 inline text-slate-300" />{' '}
                  <strong>Menu (⋮)</strong> at the top right.
                </span>
              </li>
              <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </span>
                <span>
                  Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                </span>
              </li>
              <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                  3
                </span>
                <span>
                  Tap <strong>Install</strong> to add KRA PIN Checker to your phone app drawer.
                </span>
              </li>
            </ol>
          )}

          {platform === 'ios' && (
            <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-200">
              <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </span>
                <span>
                  Open this page in <strong>Safari</strong> on your iPhone or iPad.
                </span>
              </li>
              <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </span>
                <span>
                  Tap the <Share className="w-3.5 h-3.5 inline text-[#0BA4DB]" />{' '}
                  <strong>Share</strong> button at the bottom toolbar.
                </span>
              </li>
              <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                  3
                </span>
                <span>
                  Scroll down, tap <PlusSquare className="w-3.5 h-3.5 inline text-emerald-400" />{' '}
                  <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </span>
              </li>
            </ol>
          )}

          {platform === 'desktop' && (
            <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-200">
              <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                  1
                </span>
                <span>
                  Open KRA PIN Checker in <strong>Chrome</strong> or <strong>Microsoft Edge</strong>.
                </span>
              </li>
              <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                  2
                </span>
                <span>
                  Click the <strong>Install icon</strong> on the right side of your address bar.
                </span>
              </li>
              <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
                <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                  3
                </span>
                <span>
                  Click <strong>Install</strong> to launch it in its own standalone desktop window.
                </span>
              </li>
            </ol>
          )}
        </div>
      )}
    </div>
  );
};
