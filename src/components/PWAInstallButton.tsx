import React, { useState } from 'react';
import { Download, Smartphone, Monitor, Share, MoreVertical, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, detectedOS, osLabel, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const isMobileOS = detectedOS === 'android' || detectedOS === 'ios';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        id="pwa-install-btn"
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
        title={`Install KRA PIN Checker App on ${osLabel}`}
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden xs:inline sm:inline">Install App</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 p-5 shadow-2xl border border-slate-200 dark:border-slate-800 space-y-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                  {isMobileOS ? (
                    <Smartphone className="w-4 h-4 text-[#F6821F]" />
                  ) : (
                    <Monitor className="w-4 h-4 text-[#F6821F]" />
                  )}
                  <span>Install on {osLabel}</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-500 cursor-pointer"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detectedOS === 'ios' && (
              <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#F6821F] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Open this page in <strong>Safari</strong> on your iPhone or iPad.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#F6821F] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-[#0BA4DB]" />{' '}
                    <strong>Share</strong> button in Safari&apos;s toolbar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#F6821F] font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    Scroll down, tap <PlusSquare className="w-3.5 h-3.5 inline mx-0.5 text-emerald-500" />{' '}
                    <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                  </span>
                </li>
              </ol>
            )}

            {detectedOS === 'android' && (
              <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#F6821F] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Open this site in <strong>Google Chrome</strong> and tap{' '}
                    <MoreVertical className="w-3.5 h-3.5 inline" /> <strong>Menu (⋮)</strong> at top right.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#F6821F] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#F6821F] font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <span>
                    Tap <strong>Install</strong> to add the app to your phone.
                  </span>
                </li>
              </ol>
            )}

            {detectedOS === 'mac' && (
              <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#F6821F] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    In <strong>Safari</strong>, click <strong>File &rarr; Add to Dock</strong> in the macOS menu bar.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#F6821F] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Or in <strong>Chrome / Edge</strong>, click the <strong>Install icon</strong> on the right side of your address bar.
                  </span>
                </li>
              </ol>
            )}

            {(detectedOS === 'windows' || detectedOS === 'linux') && (
              <ol className="space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#F6821F] font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <span>
                    Open KRA PIN Checker in <strong>Chrome</strong> or <strong>Microsoft Edge</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-[#F6821F] font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <span>
                    Click the <strong>Install App</strong> icon inside the right side of the browser address bar and confirm <strong>Install</strong>.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-xs cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
