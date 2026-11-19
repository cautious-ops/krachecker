import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Moon,
  Sun,
  Settings,
  PackageCheck,
  Radio,
  LogIn,
  LogOut,
  CreditCard,
  User,
} from 'lucide-react';
import { ApiSettings, AuthUser, CreditsSummary } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

const LOGO_URL =
  'https://mwashcyber.co.ke/wp-content/uploads/2026/05/cropped-cropped-mwash-logo-1-150x150.png';

interface HeaderProps {
  darkMode: boolean;
  onToggleDarkMode: () => void;
  onOpenSettings: () => void;
  apiSettings: ApiSettings;
  user: AuthUser | null;
  credits: CreditsSummary | null;
  onOpenAuth: () => void;
  onOpenPaystack: () => void;
  onOpenClone: () => void;
  onLogout: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  darkMode,
  onToggleDarkMode,
  onOpenSettings,
  apiSettings,
  user,
  credits,
  onOpenAuth,
  onOpenPaystack,
  onOpenClone,
  onLogout,
}) => {
  const [nairobiTime, setNairobiTime] = useState<string>('');
  const isAdmin = Boolean(user?.isAdmin);

  useEffect(() => {
    const updateTime = () => {
      try {
        const now = new Date();
        const timeStr = now.toLocaleTimeString('en-GB', {
          timeZone: 'Africa/Nairobi',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        });
        const dateStr = now.toLocaleDateString('en-GB', {
          timeZone: 'Africa/Nairobi',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
        setNairobiTime(`${dateStr} • ${timeStr} EAT`);
      } catch {
        setNairobiTime(new Date().toLocaleTimeString());
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="mb-5">
      {/* Top Banner with Brand Logo & Gradient */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#F6821F] via-[#E86C10] to-[#D95F07] p-3.5 sm:p-5 md:p-6 text-white shadow-lg shadow-orange-500/10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-4">
          <div className="flex items-center gap-3 sm:gap-4">
            {/* Mwash Cyber Brand Logo */}
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-2xl bg-white p-1.5 shadow-md shrink-0 flex items-center justify-center">
              <img
                src={LOGO_URL}
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = '/pwa-192x192.png';
                }}
                alt="Mwash Cyber KRA PIN Checker Logo"
                className="w-full h-full object-contain rounded-xl"
              />
            </div>

            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 text-[10px] sm:text-[11px] font-semibold tracking-wide uppercase mb-1">
                <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                <span>Mwash Cyber eServices</span>
              </div>

              <h1 className="text-lg sm:text-2xl md:text-3xl font-extrabold tracking-tight leading-tight">
                KRA PIN Checker
              </h1>
              <p className="text-white/90 text-xs sm:text-sm mt-0.5 max-w-xl font-medium hidden sm:block">
                Instant ID-to-PIN lookup, PIN verification, bulk Excel checks &amp; KRA online services.
              </p>
            </div>
          </div>

          {/* Clock & Admin-only Gateway Indicator */}
          <div className="hidden sm:flex flex-wrap md:flex-col items-start md:items-end gap-2 shrink-0">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-black/25 backdrop-blur-md text-xs font-mono border border-white/10 text-white/95">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>{nairobiTime || 'Nairobi (GMT+3)'}</span>
            </div>

            {isAdmin && (
              <button
                onClick={onOpenSettings}
                id="gateway-mode-indicator-btn"
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all border ${
                  apiSettings.mode === 'live'
                    ? 'bg-emerald-500/20 text-emerald-100 border-emerald-400/40 hover:bg-emerald-500/30'
                    : 'bg-amber-950/30 text-amber-100 border-amber-300/30 hover:bg-amber-950/40'
                }`}
              >
                <Radio className="w-3 h-3 text-current" />
                <span>Mode: {apiSettings.mode === 'live' ? 'Live' : 'Sandbox'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Action Bar: Clean User Controls + Admin Setup */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-400">
          <span className="inline-block w-2 h-2 rounded-full bg-[#F6821F]" />
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            Mwash Cyber • KRA PIN Checker
          </span>
          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline">•</span>
          <span className="hidden sm:inline">10 Free Checks (Login) • KSh 10 / Check</span>
        </div>

        <div className="flex items-center gap-2 ml-auto flex-wrap">
          {user ? (
            <>
              <button
                onClick={onOpenPaystack}
                id="header-credits-btn"
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer border ${
                  (credits?.totalRemaining ?? 0) <= 0
                    ? 'bg-red-100 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200 dark:border-red-900'
                    : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900'
                }`}
                title="View Balance or Buy Checks"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>{credits?.totalRemaining ?? 0} Checks</span>
              </button>

              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium"
                title={user.email}
              >
                {user.picture ? (
                  <img src={user.picture} alt={user.name} className="w-4 h-4 rounded-full object-cover" />
                ) : (
                  <User className="w-3.5 h-3.5 text-[#F6821F]" />
                )}
                <span className="max-w-[110px] truncate">{user.name || user.email}</span>
                {isAdmin && (
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold uppercase">
                    Admin
                  </span>
                )}
                <button
                  onClick={onLogout}
                  id="header-logout-btn"
                  className="ml-1 p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 hover:text-red-600 cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          ) : (
            <button
              onClick={onOpenAuth}
              id="header-login-signin-btn"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F6821F] hover:bg-[#E86C10] text-white text-xs font-bold transition-colors cursor-pointer shadow-xs"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Login</span>
            </button>
          )}

          <PWAInstallButton />

          {isAdmin && (
            <>
              <button
                onClick={onOpenClone}
                id="header-clone-site-btn"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white hover:bg-slate-800 dark:hover:bg-slate-700 text-xs font-semibold transition-colors cursor-pointer border border-slate-700"
                title="Clone Site License"
              >
                <PackageCheck className="w-3.5 h-3.5 text-[#F6821F]" />
                <span className="hidden sm:inline">Clone Site</span>
              </button>

              <button
                onClick={onOpenSettings}
                id="open-settings-btn"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium transition-colors cursor-pointer"
                title="Admin Setup & API Configuration"
              >
                <Settings className="w-3.5 h-3.5 text-[#F6821F]" />
                <span className="hidden sm:inline">Setup</span>
              </button>
            </>
          )}

          {/* Dark Mode Toggle */}
          <button
            onClick={onToggleDarkMode}
            id="theme-toggle-header-btn"
            className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600" />}
          </button>
        </div>
      </div>
    </header>
  );
};
