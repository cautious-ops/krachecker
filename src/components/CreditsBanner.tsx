import React from 'react';
import { ShieldCheck, LogIn, CreditCard, Sparkles, AlertTriangle } from 'lucide-react';
import { AuthUser, CreditsSummary } from '../types';

interface CreditsBannerProps {
  user: AuthUser | null;
  credits: CreditsSummary | null;
  pricePerCheckKes?: number;
  onOpenAuth: () => void;
  onOpenPaystack: () => void;
}

export const CreditsBanner: React.FC<CreditsBannerProps> = ({
  user,
  credits,
  pricePerCheckKes = 10,
  onOpenAuth,
  onOpenPaystack,
}) => {
  if (!user) {
    return (
      <div className="mb-5 p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-slate-900 border border-orange-200 dark:border-orange-900/50 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3">
          <div className="p-2 rounded-xl bg-orange-100 dark:bg-orange-950/50 text-[#F6821F] shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              Sign in with Auth0 (10 Free Checks) or Pay KSh {pricePerCheckKes} per Check
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Logged-in users get 10 free checks; after 10 checks, all others are KSh {pricePerCheckKes} each via Paystack. Or skip login and pay per check.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenAuth}
            id="banner-auth0-signin-btn"
            className="px-3.5 py-2 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-colors"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In (10 Free)</span>
          </button>

          <button
            type="button"
            onClick={onOpenPaystack}
            id="banner-guest-pay-btn"
            className="px-3.5 py-2 rounded-xl bg-[#0BA4DB] hover:bg-[#098EC0] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-colors"
          >
            <CreditCard className="w-3.5 h-3.5" />
            <span>Pay KSh {pricePerCheckKes} / Check</span>
          </button>
        </div>
      </div>
    );
  }

  const remaining = credits?.totalRemaining ?? 0;
  const freeRem = credits?.freeChecksRemaining ?? 0;
  const paidRem = credits?.paidChecksRemaining ?? 0;
  const freeAllowance = credits?.freeAllowance ?? 10;
  const isGuest = Boolean(user.isGuest);
  const isOut = remaining <= 0;
  const isLow = remaining > 0 && remaining <= 3;

  return (
    <div
      className={`mb-5 p-3.5 rounded-2xl border shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        isOut
          ? 'bg-red-50/80 dark:bg-red-950/20 border-red-200 dark:border-red-900/50'
          : isLow
          ? 'bg-amber-50/80 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/50'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <div
          className={`p-2 rounded-xl shrink-0 ${
            isOut
              ? 'bg-red-100 dark:bg-red-950/50 text-red-600 dark:text-red-400'
              : isLow
              ? 'bg-amber-100 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400'
              : 'bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400'
          }`}
        >
          {isOut ? <AlertTriangle className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-bold text-slate-900 dark:text-white">
            <span>
              {isOut
                ? 'Checks exhausted — Pay KSh 10 per check to continue'
                : `${remaining} Check${remaining === 1 ? '' : 's'} Remaining`}
            </span>
            <span className="text-[11px] font-mono font-normal text-slate-500 dark:text-slate-400">
              {isGuest
                ? `(Paid Pass: ${paidRem} • Or sign in for 10 free)`
                : `(Free: ${freeRem}/${freeAllowance} • Paid: ${paidRem})`}
            </span>
          </div>

          <div className="mt-1.5 w-full max-w-xs h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isOut ? 'bg-red-500' : isLow ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{
                width: `${Math.min(100, Math.round((remaining / Math.max(freeAllowance || 1, remaining || 1)) * 100))}%`,
              }}
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isGuest && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="px-3 py-2 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-xs cursor-pointer transition-colors"
          >
            Sign In (10 Free)
          </button>
        )}
        <button
          type="button"
          onClick={onOpenPaystack}
          id="banner-buy-checks-btn"
          className={`px-3.5 py-2 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-colors ${
            isOut
              ? 'bg-[#0BA4DB] hover:bg-[#098EC0] text-white'
              : 'bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white border border-slate-700'
          }`}
        >
          <CreditCard className="w-3.5 h-3.5" />
          <span>Buy Checks • KSh {pricePerCheckKes}/check</span>
        </button>
      </div>
    </div>
  );
};
