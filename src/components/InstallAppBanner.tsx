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
import { DetectedOS, usePWAInstall } from '../hooks/usePWAInstall';

const LOGO_URL =
  'https://mwashcyber.co.ke/wp-content/uploads/2026/05/cropped-cropped-mwash-logo-1-150x150.png';

function renderOSSteps(os: DetectedOS) {
  if (os === 'ios') {
    return (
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
    );
  }

  if (os === 'android') {
    return (
      <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-200">
        <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
            1
          </span>
          <span>
            Open in <strong>Google Chrome</strong> on Android and tap{' '}
            <MoreVertical className="w-3.5 h-3.5 inline text-slate-300" />{' '}
            <strong>Menu (⋮)</strong> at top right.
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
            Tap <strong>Install</strong> to place KRA PIN Checker in your Android app drawer.
          </span>
        </li>
      </ol>
    );
  }

  if (os === 'mac') {
    return (
      <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-200">
        <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
            1
          </span>
          <span>
            In <strong>Safari</strong>, click <strong>File &rarr; Add to Dock</strong> (or use <strong>Chrome / Edge</strong>).
          </span>
        </li>
        <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
            2
          </span>
          <span>
            In Chrome/Edge on macOS, click the <strong>Install icon</strong> on the right side of the address bar.
          </span>
        </li>
        <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
            3
          </span>
          <span>
            Confirm <strong>Add / Install</strong> to launch KRA PIN Checker directly from your Mac Dock.
          </span>
        </li>
      </ol>
    );
  }

  if (os === 'windows') {
    return (
      <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-200">
        <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
            1
          </span>
          <span>
            Open KRA PIN Checker in <strong>Chrome</strong> or <strong>Microsoft Edge</strong> on Windows.
          </span>
        </li>
        <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
            2
          </span>
          <span>
            Click the <strong>Install App icon</strong> inside the right edge of your address bar.
          </span>
        </li>
        <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
          <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
            3
          </span>
          <span>
            Click <strong>Install</strong> to pin it to your Windows Start Menu &amp; Taskbar.
          </span>
        </li>
      </ol>
    );
  }

  return (
    <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs text-slate-200">
      <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
        <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
          1
        </span>
        <span>
          Open KRA PIN Checker in <strong>Chrome</strong> or <strong>Chromium</strong>.
        </span>
      </li>
      <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
        <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
          2
        </span>
        <span>
          Click the <strong>Install App</strong> icon in the address bar (or Menu &rarr; Cast, save, and share &rarr; Install page as app).
        </span>
      </li>
      <li className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-start gap-2.5">
        <span className="w-5 h-5 rounded-full bg-[#F6821F] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
          3
        </span>
        <span>
          Click <strong>Install</strong> to add it to your desktop launcher.
        </span>
      </li>
    </ol>
  );
}

export const InstallAppBanner: React.FC = () => {
  const { isInstallable, isInstalled, detectedOS, osLabel, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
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

  const isMobileOS = detectedOS === 'android' || detectedOS === 'ios';

  return (
    <div className="mb-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-white p-3.5 sm:p-5 border border-slate-700/80 shadow-md">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white p-1.5 shadow-sm shrink-0 flex items-center justify-center">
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
              <span>Ready for {osLabel}</span>
            </div>
            <h2 className="text-sm sm:text-base font-extrabold text-white leading-snug">
              Install KRA PIN Checker App
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Add to your {isMobileOS ? 'Home Screen' : 'Desktop'} for 1-tap launch and offline access.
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
            <span>{isInstallable ? 'Install Now' : `Install on ${osLabel.split(' ')[0]}`}</span>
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

      {/* Expandable OS-Matched Step-by-Step Instructions */}
      {showInstructions && (
        <div className="mt-4 pt-3.5 border-t border-white/10 space-y-2.5">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#F6821F]/20 border border-[#F6821F]/40 text-orange-200 text-xs font-bold">
            {isMobileOS ? <Smartphone className="w-3.5 h-3.5" /> : <Monitor className="w-3.5 h-3.5" />}
            <span>Install Steps for {osLabel}</span>
          </div>

          {renderOSSteps(detectedOS)}
        </div>
      )}
    </div>
  );
};
