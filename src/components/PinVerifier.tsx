import React, { useState, useEffect } from 'react';
import { CheckCircle2, Eraser, Copy, Check, AlertCircle, FileCheck, ShieldCheck } from 'lucide-react';
import { PinVerifyResult, ApiSettings, CreditsSummary } from '../types';
import { verifyKraPin, KraAuthRequiredError, KraPaymentRequiredError } from '../services/kraApi';
import { BrandWatermark } from './BrandWatermark';

import { SmartToastItem } from './SmartToast';

interface PinVerifierProps {
  initialPin?: string;
  apiSettings: ApiSettings;
  onLogActivity: (mode: 'id' | 'pin' | 'station' | 'bulk', input: string, success: boolean, title?: string, detail?: string) => void;
  onCreditsUpdated: (credits: CreditsSummary) => void;
  onRequireAuth: () => void;
  onRequirePayment: (credits?: CreditsSummary) => void;
  onNotify: (toast: Omit<SmartToastItem, 'id'>) => void;
}

export const PinVerifier: React.FC<PinVerifierProps> = ({
  initialPin = '',
  apiSettings,
  onLogActivity,
  onCreditsUpdated,
  onRequireAuth,
  onRequirePayment,
  onNotify,
}) => {
  const [pin, setPin] = useState<string>(initialPin);
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<PinVerifyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  useEffect(() => {
    if (initialPin && initialPin !== pin) {
      setPin(initialPin);
      handleVerifyPin(initialPin);
    }
  }, [initialPin]);

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onNotify({
      type: 'info',
      title: 'KRA PIN Copied',
      badge: text,
      message: 'Copied to clipboard.',
      durationMs: 3200,
    });
  };

  const handleVerifyPin = async (pinToVerify?: string) => {
    const targetPin = (pinToVerify || pin).trim().toUpperCase();

    if (!targetPin) {
      const msg = 'Please enter a KRA PIN (e.g. A012345678Z).';
      setError(msg);
      onNotify({ type: 'warning', title: 'KRA PIN Required', message: msg });
      return;
    }

    if (!/^[AP]\d{9}[A-Z]$/.test(targetPin)) {
      const msg =
        'Invalid KRA PIN format. PIN must start with A (Individual) or P (Company), followed by 9 digits and 1 letter (e.g., A012345678Z).';
      setError(msg);
      onNotify({ type: 'warning', title: 'Invalid PIN Format', message: msg });
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await verifyKraPin(targetPin, apiSettings);
      if (data._credits) {
        onCreditsUpdated(data._credits);
      }

      if (data.ErrorCode || (data.StatusOfPIN && data.StatusOfPIN.toLowerCase().includes('invalid'))) {
        const msg = data.Message || 'KRA PIN verification failed or PIN is not active.';
        setError(msg);
        onLogActivity('pin', targetPin, false, 'PIN Verification Failed', msg);
        onNotify({
          type: 'error',
          title: 'PIN Not Active / Invalid',
          badge: targetPin,
          message: msg,
        });
      } else {
        setResult(data);
        onLogActivity('pin', targetPin, true, `Status: ${data.StatusOfPIN}`, data.Name);
        onNotify({
          type: 'success',
          title: `PIN Verified (${data.StatusOfPIN || 'Active'})`,
          badge: data.KRAPIN,
          message: `${data.Name} — ${data.TaxpayerType || 'Taxpayer'}`,
          meta:
            data.Obligations && data.Obligations.length > 0
              ? `Obligations: ${data.Obligations.join(', ')}`
              : undefined,
          actions: [
            {
              label: 'Copy PIN',
              variant: 'primary',
              onClick: () => handleCopy(data.KRAPIN),
            },
          ],
        });
      }
    } catch (err: any) {
      if (err instanceof KraAuthRequiredError) {
        setError(err.message);
        onNotify({ type: 'warning', title: 'Login or Pay KSh 10', message: err.message });
        onRequireAuth();
      } else if (err instanceof KraPaymentRequiredError) {
        setError(err.message);
        onNotify({ type: 'warning', title: 'Checks Used Up', message: err.message });
        onRequirePayment(err.credits);
      } else {
        const msg = err.message || 'Unable to connect to KRA verification gateway.';
        setError(msg);
        onLogActivity('pin', targetPin, false, 'Error', msg);
        onNotify({ type: 'error', title: 'Verification Error', message: msg });
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Verify Input Box */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 md:p-6 shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#F6821F]" />
              Verify KRA PIN & Tax Obligations
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Confirm taxpayer registration status, compliance obligations, and registered names.
            </p>
          </div>
          <span className="hidden sm:inline-flex text-xs font-mono px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
            Format: A012345678Z
          </span>
        </div>

        <form onSubmit={(e) => { e.preventDefault(); handleVerifyPin(); }} className="space-y-4">
          <div>
            <label htmlFor="kraPinVerifyInput" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
              KRA PIN (11 Characters)
            </label>
            <div className="relative">
              <input
                id="kraPinVerifyInput"
                type="text"
                value={pin}
                onChange={(e) => setPin(e.target.value.toUpperCase())}
                placeholder="e.g. A012345678Z or P051234567M"
                maxLength={11}
                className="w-full pl-4 pr-10 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 text-base font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#F6821F] focus:border-transparent transition-all"
                autoComplete="off"
              />
              {pin && (
                <button
                  type="button"
                  onClick={() => { setPin(''); setResult(null); setError(null); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  title="Clear input"
                >
                  <Eraser className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              disabled={loading || !pin.trim()}
              id="verify-pin-btn"
              className="flex-1 py-3 px-6 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] disabled:opacity-50 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 transition-all cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Verifying PIN Records...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Verify KRA PIN</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => { setPin(''); setResult(null); setError(null); }}
              className="px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm transition-colors cursor-pointer"
            >
              Clear
            </button>
          </div>
        </form>

        {error && (
          <div className="mt-5 p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 flex items-start gap-3 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-500" />
            <div>
              <div className="font-bold">Verification Error</div>
              <div>{error}</div>
            </div>
          </div>
        )}
      </div>

      {/* Result Card with Mwash Cyber Watermark */}
      {result && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-6 shadow-md border-2 border-emerald-500/30 dark:border-emerald-500/40 relative overflow-hidden">
          <BrandWatermark variant="card" />
          <div className="relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-xs">
                <Check className="w-3.5 h-3.5" />
                Status: {result.StatusOfPIN || 'Active'}
              </span>
              <h3 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white mt-2 break-words">
                {result.Name}
              </h3>
            </div>

            <div className="sm:text-right">
              <div className="text-xs text-slate-400 uppercase font-mono">Taxpayer Entity</div>
              <div className="font-bold text-sm text-slate-700 dark:text-slate-300">{result.TaxpayerType || 'Resident'}</div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4 mb-5">
            <div>
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Validated KRA PIN
              </div>
              <div className="text-2xl font-mono font-black text-[#F6821F] tracking-wider mt-0.5">
                {result.KRAPIN}
              </div>
            </div>

            <button
              onClick={() => handleCopy(result.KRAPIN)}
              className="px-4 py-2 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy PIN'}</span>
            </button>
          </div>

          {/* Obligations List */}
          <div className="mb-5">
            <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2 flex items-center gap-1.5">
              <FileCheck className="w-4 h-4 text-[#F6821F]" />
              Active Registered Tax Obligations
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(result.Obligations && result.Obligations.length > 0
                ? result.Obligations
                : ['Income Tax - Resident Individual']
              ).map((obl, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200/50 dark:border-emerald-900/40 text-xs font-semibold text-emerald-900 dark:text-emerald-200 flex items-center gap-2"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span>{obl}</span>
                </div>
              ))}
            </div>
          </div>
          </div>
        </div>
      )}
    </div>
  );
};
