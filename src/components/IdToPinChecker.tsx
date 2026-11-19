import React, { useState } from 'react';
import { Search, Eraser, Copy, Check, UserCheck, AlertCircle, Building2, User, Globe, ArrowRight } from 'lucide-react';
import { TaxpayerType, IdLookupResult, ApiSettings, CreditsSummary } from '../types';
import { lookupIdToPin, KraAuthRequiredError, KraPaymentRequiredError } from '../services/kraApi';
import { BrandWatermark } from './BrandWatermark';

import { SmartToastItem } from './SmartToast';

interface IdToPinCheckerProps {
  apiSettings: ApiSettings;
  onLogActivity: (mode: 'id' | 'pin' | 'station' | 'bulk', input: string, success: boolean, title?: string, detail?: string) => void;
  onSelectPinForVerify: (pin: string) => void;
  onCreditsUpdated: (credits: CreditsSummary) => void;
  onRequireAuth: () => void;
  onRequirePayment: (credits?: CreditsSummary) => void;
  onNotify: (toast: Omit<SmartToastItem, 'id'>) => void;
}

export const IdToPinChecker: React.FC<IdToPinCheckerProps> = ({
  apiSettings,
  onLogActivity,
  onSelectPinForVerify,
  onCreditsUpdated,
  onRequireAuth,
  onRequirePayment,
  onNotify,
}) => {
  const [taxpayerType, setTaxpayerType] = useState<TaxpayerType>('KE');
  const [idNumber, setIdNumber] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<IdLookupResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  const taxpayerOptions = [
    { code: 'KE' as TaxpayerType, label: 'Kenyan Resident', icon: User, desc: 'National ID Number' },
    { code: 'NKE' as TaxpayerType, label: 'Non-Kenyan Resident', icon: Globe, desc: 'Alien Card / Work Permit' },
    { code: 'NKENR' as TaxpayerType, label: 'Non-Resident Alien', icon: Globe, desc: 'Passport Number' },
    { code: 'COMP' as TaxpayerType, label: 'Company / Business', icon: Building2, desc: 'Registration / Certificate No.' },
  ];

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

  const handleLookup = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanId = idNumber.trim();

    if (!cleanId) {
      const msg = 'Please enter a valid National ID or registration number.';
      setError(msg);
      onNotify({ type: 'warning', title: 'ID Required', message: msg });
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const data = await lookupIdToPin(cleanId, taxpayerType, apiSettings);
      if (data._credits) {
        onCreditsUpdated(data._credits);
      }

      if (data.ErrorCode || data.ErrorMessage) {
        const msg = data.ErrorMessage || 'Record not found for this ID in KRA database.';
        setError(msg);
        onLogActivity('id', cleanId, false, 'ID to PIN Lookup Failed', msg);
        onNotify({
          type: 'error',
          title: 'ID Lookup Failed',
          badge: `ID: ${cleanId}`,
          message: msg,
        });
      } else if (data.TaxpayerPIN) {
        setResult(data);
        onLogActivity('id', cleanId, true, `PIN: ${data.TaxpayerPIN}`, data.TaxpayerName);
        onNotify({
          type: 'success',
          title: 'KRA PIN Found',
          badge: data.TaxpayerPIN,
          message: `${data.TaxpayerName || 'Verified Taxpayer'} (ID ${data.TaxpayerID})`,
          meta: data.StationName ? `Station: ${data.StationName}` : undefined,
          actions: [
            {
              label: 'Copy PIN',
              variant: 'primary',
              onClick: () => handleCopy(data.TaxpayerPIN),
            },
            {
              label: 'Verify PIN',
              variant: 'secondary',
              onClick: () => onSelectPinForVerify(data.TaxpayerPIN),
            },
          ],
        });
      } else {
        const msg = 'Unexpected response from KRA gateway.';
        setError(msg);
        onLogActivity('id', cleanId, false, 'Invalid Response', 'No PIN returned');
        onNotify({ type: 'error', title: 'Lookup Failed', message: msg });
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
        const msg = err.message || 'Failed to communicate with KRA gateway.';
        setError(msg);
        onLogActivity('id', cleanId, false, 'Error', msg);
        onNotify({ type: 'error', title: 'Lookup Error', message: msg });
      }
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setIdNumber('');
    setResult(null);
    setError(null);
  };

  return (
    <div className="space-y-6">
      {/* Lookup Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 md:p-6 shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-[#F6821F]" />
              Retrieve KRA PIN by National ID
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Query taxpayer records registered in Kenya Revenue Authority e-ITax portal.
            </p>
          </div>
          {apiSettings.mode === 'sandbox' && (
            <span className="hidden sm:inline-flex text-[11px] font-medium bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full border border-amber-200/50 dark:border-amber-800/50">
              Sandbox Test Mode
            </span>
          )}
        </div>

        {/* Taxpayer Type Radio Selector */}
        <div className="mb-5">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2 uppercase tracking-wider">
            Taxpayer Category
          </label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {taxpayerOptions.map((opt) => {
              const Icon = opt.icon;
              const isSelected = taxpayerType === opt.code;
              return (
                <button
                  key={opt.code}
                  type="button"
                  id={`taxpayer-type-btn-${opt.code}`}
                  onClick={() => setTaxpayerType(opt.code)}
                  className={`p-3 rounded-xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                    isSelected
                      ? 'border-[#F6821F] bg-orange-50/50 dark:bg-orange-950/20 text-[#F6821F] ring-2 ring-[#F6821F]/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between w-full mb-1">
                    <Icon className={`w-4 h-4 ${isSelected ? 'text-[#F6821F]' : 'text-slate-400'}`} />
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200/60 dark:bg-slate-700/60 text-slate-700 dark:text-slate-300">
                      {opt.code}
                    </span>
                  </div>
                  <div>
                    <div className={`text-xs font-bold ${isSelected ? 'text-slate-900 dark:text-white' : ''}`}>
                      {opt.label}
                    </div>
                    <div className="text-[10px] text-slate-400 dark:text-slate-500 truncate">
                      {opt.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Input Form */}
        <form onSubmit={handleLookup} className="space-y-4">
          <div>
            <label htmlFor="idNumberInput" className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
              {taxpayerType === 'COMP' ? 'Registration / Certificate Number' : 'Kenyan ID / Document Number'}
            </label>
            <div className="relative">
              <input
                id="idNumberInput"
                type="text"
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                placeholder={taxpayerType === 'COMP' ? 'e.g. CPR/2021/12345' : 'e.g. 28941052'}
                className="w-full pl-4 pr-10 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 text-base font-mono focus:outline-none focus:ring-2 focus:ring-[#F6821F] focus:border-transparent transition-all"
                autoComplete="off"
              />
              {idNumber && (
                <button
                  type="button"
                  onClick={handleClear}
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
              disabled={loading || !idNumber.trim()}
              id="lookup-pin-btn"
              className="flex-1 py-3 px-6 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] disabled:opacity-50 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 transition-all cursor-pointer"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Querying KRA Database...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Retrieve KRA PIN</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="px-4 py-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm transition-colors cursor-pointer"
            >
              Clear
            </button>
          </div>
        </form>

        {/* Error Alert */}
        {error && (
          <div className="mt-5 p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 flex items-start gap-3 text-sm">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-500" />
            <div>
              <div className="font-bold">Lookup Error</div>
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
            <div className="mb-3 sm:mb-0 sm:absolute sm:top-0 sm:right-0 inline-flex px-3 py-1 bg-emerald-500 text-white text-[11px] font-bold rounded-lg sm:rounded-none sm:rounded-bl-xl tracking-wider uppercase items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>Verified KRA Taxpayer Record</span>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 sm:pt-4">
              <div>
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  Taxpayer Legal Name
                </div>
                <h3 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white mt-0.5 break-words">
                  {result.TaxpayerName}
                </h3>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                  <span>Category: <strong className="text-slate-700 dark:text-slate-300">{result.TaxpayerType}</strong></span>
                  <span>•</span>
                  <span>ID / No: <strong className="text-slate-700 dark:text-slate-300">{result.TaxpayerID}</strong></span>
                </div>
              </div>
            </div>

          {/* Prominent Monospace PIN Card */}
          <div className="p-4 rounded-xl bg-amber-50 dark:bg-slate-800/90 border border-amber-200/70 dark:border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4 mb-5">
            <div>
              <div className="text-xs font-bold text-amber-800 dark:text-amber-300 uppercase tracking-wider">
                Assigned KRA PIN
              </div>
              <div className="text-2xl md:text-3xl font-mono font-black text-[#F6821F] tracking-wider mt-0.5">
                {result.TaxpayerPIN}
              </div>
            </div>

            <button
              onClick={() => handleCopy(result.TaxpayerPIN)}
              id="copy-retrieved-pin-btn"
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>PIN Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy KRA PIN</span>
                </>
              )}
            </button>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40">
              <span className="text-slate-500 dark:text-slate-400 block font-medium">Status</span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                {result.Status || 'Active Taxpayer'}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40">
              <span className="text-slate-500 dark:text-slate-400 block font-medium">Registered Station / TSO</span>
              <span className="font-bold text-slate-800 dark:text-slate-200 text-sm truncate block">
                {result.StationName || 'West of Nairobi TSO'}
              </span>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40">
              <span className="text-slate-500 dark:text-slate-400 block font-medium">Registration Date</span>
              <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                {result.RegisteredDate || 'Active on iTax'}
              </span>
            </div>
          </div>

          {/* Connected Next Action Links */}
          <div className="flex flex-wrap gap-2 pt-4 mt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={() => onSelectPinForVerify(result.TaxpayerPIN)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer"
            >
              <span>Verify PIN Obligations</span>
              <ArrowRight className="w-3.5 h-3.5 text-[#F6821F]" />
            </button>
          </div>
          </div>
        </div>
      )}
    </div>
  );
};
