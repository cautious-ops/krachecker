import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Receipt,
  Sparkles,
  Smartphone,
} from 'lucide-react';
import { AuthUser, CreditsSummary, PaymentTransaction, PublicAuthConfig } from '../types';
import {
  initializePaystackPayment,
  verifyPaystackPayment,
  fetchPaymentHistory,
} from '../services/authAndBilling';

interface PaystackModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: AuthUser | null;
  credits: CreditsSummary | null;
  config: PublicAuthConfig | null;
  onCreditsUpdated: (credits: CreditsSummary, transactions?: PaymentTransaction[]) => void;
}

const PACK_OPTIONS = [
  { packs: 1, checks: 2, amountKes: 20, label: 'Starter Pack', badge: 'KSh 20 for 2 Checks' },
  { packs: 3, checks: 6, amountKes: 60, label: 'Standard', badge: '6 Checks' },
  { packs: 5, checks: 10, amountKes: 100, label: 'Value Pack', badge: '10 Checks' },
  { packs: 10, checks: 20, amountKes: 200, label: 'Bulk Pack', badge: '20 Checks' },
];

export const PaystackModal: React.FC<PaystackModalProps> = ({
  isOpen,
  onClose,
  user,
  credits,
  config,
  onCreditsUpdated,
}) => {
  const [selectedPacks, setSelectedPacks] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'buy' | 'history'>('buy');
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingTx, setPendingTx] = useState<{
    reference: string;
    authorization_url: string;
    amountKes: number;
    checksToCredit: number;
  } | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<PaymentTransaction[]>([]);

  useEffect(() => {
    if (!isOpen || !user) return;
    fetchPaymentHistory()
      .then((data) => {
        setTransactions(data.transactions || []);
        if (data.credits) onCreditsUpdated(data.credits, data.transactions);
      })
      .catch(() => {});
  }, [isOpen, user?.sub]);

  useEffect(() => {
    if (!isOpen) return;
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin;
      if (!origin.endsWith('.run.app') && !origin.includes('localhost') && origin !== window.location.origin) {
        return;
      }
      if (event.data?.type === 'PAYSTACK_PAYMENT_SUCCESS') {
        setPendingTx(null);
        setError(null);
        setSuccessNotice(
          `Payment confirmed! +${event.data.checksAdded || selectedPacks * 2} checks credited to your account.`
        );
        if (event.data.credits) {
          onCreditsUpdated(event.data.credits);
        }
        fetchPaymentHistory()
          .then((d) => {
            setTransactions(d.transactions || []);
            if (d.credits) onCreditsUpdated(d.credits, d.transactions);
          })
          .catch(() => {});
      } else if (event.data?.type === 'PAYSTACK_PAYMENT_ERROR') {
        setError(event.data.error || 'Paystack payment could not be completed.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [isOpen, selectedPacks, onCreditsUpdated]);

  if (!isOpen) return null;

  const pricePerPack = config?.pricing?.pricePerPackKes ?? 20;
  const checksPerPack = config?.pricing?.checksPerPack ?? 2;
  const totalKes = selectedPacks * pricePerPack;
  const totalChecks = selectedPacks * checksPerPack;

  const openCheckoutPopup = (url: string) => {
    const width = 500;
    const height = 720;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - width) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - height) / 2));
    const popup = window.open(
      url,
      'openkra_paystack_checkout',
      `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`
    );
    if (!popup) {
      setError('Popup was blocked. Use the "Open Paystack Checkout" link below to complete payment.');
    }
  };

  const handleStartCheckout = async () => {
    setLoading(true);
    setError(null);
    setSuccessNotice(null);

    try {
      const data = await initializePaystackPayment(selectedPacks);
      setPendingTx({
        reference: data.reference,
        authorization_url: data.authorization_url,
        amountKes: data.amountKes,
        checksToCredit: data.checksToCredit,
      });
      openCheckoutPopup(data.authorization_url);
    } catch (err: any) {
      setError(err.message || 'Failed to start Paystack payment.');
    } finally {
      setLoading(false);
    }
  };

  const handleManualVerify = async () => {
    if (!pendingTx) return;
    setVerifying(true);
    setError(null);

    try {
      const res = await verifyPaystackPayment(pendingTx.reference);
      if (res.ok) {
        setSuccessNotice(
          `Payment verified! +${res.checksAdded || pendingTx.checksToCredit} checks added to your balance.`
        );
        setPendingTx(null);
        if (res.credits) {
          onCreditsUpdated(res.credits);
        }
        fetchPaymentHistory()
          .then((d) => {
            setTransactions(d.transactions || []);
            if (d.credits) onCreditsUpdated(d.credits, d.transactions);
          })
          .catch(() => {});
      }
    } catch (err: any) {
      setError(err.message || 'Payment not confirmed yet. Complete checkout in Paystack and try again.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="bg-white dark:bg-slate-900 rounded-2xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl border border-slate-200 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 bg-gradient-to-r from-[#0BA4DB] via-[#098EC0] to-[#0776A0] text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-white/15 border border-white/20">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold leading-tight">Buy Check Credits via Paystack</h3>
              <p className="text-xs text-white/90">
                KSh {pricePerPack} for {checksPerPack} checks • M-Pesa, Visa & Mastercard
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-black/20 hover:bg-black/30 text-white transition-colors cursor-pointer"
            aria-label="Close payment modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="flex border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-5 pt-2 gap-3 text-xs font-semibold">
          <button
            onClick={() => setActiveTab('buy')}
            className={`px-3 py-2 border-b-2 transition-all cursor-pointer ${
              activeTab === 'buy'
                ? 'border-[#0BA4DB] text-[#0BA4DB]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Top Up Checks
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-3 py-2 border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
              activeTab === 'history'
                ? 'border-[#0BA4DB] text-[#0BA4DB]'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Receipts ({transactions.length})</span>
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* Current Balance Strip */}
          {credits && (
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Signed in as <strong className="text-slate-800 dark:text-slate-200">{user?.email}</strong>
                </div>
                <div className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                  {credits.totalRemaining} Checks Remaining
                </div>
              </div>
              <div className="text-right text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                <div>Free: {credits.freeChecksRemaining}/{credits.freeAllowance}</div>
                <div>Paid: {credits.paidChecksRemaining}</div>
              </div>
            </div>
          )}

          {successNotice && (
            <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-500" />
              <div className="space-y-1">
                <div className="font-bold">{successNotice}</div>
                <button
                  onClick={onClose}
                  className="text-xs font-bold underline text-emerald-700 dark:text-emerald-300 cursor-pointer"
                >
                  Return to OpenKRA Checker →
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-500" />
              <div>{error}</div>
            </div>
          )}

          {activeTab === 'buy' ? (
            <>
              {config && !config.paystackConfigured && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 text-xs space-y-1.5">
                  <div className="font-bold text-amber-900 dark:text-amber-200">
                    Paystack Secret Key Required
                  </div>
                  <p className="text-[11px] text-amber-800 dark:text-amber-300">
                    Set <code className="font-mono font-bold">PAYSTACK_SECRET_KEY</code> (from your Paystack Dashboard) in server environment variables to process KES payments.
                  </p>
                </div>
              )}

              {/* Pack Selector */}
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                  Select Check Bundle (KSh {pricePerPack} per {checksPerPack} Checks)
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {PACK_OPTIONS.map((opt) => {
                    const isSelected = selectedPacks === opt.packs;
                    return (
                      <button
                        key={opt.packs}
                        type="button"
                        disabled={Boolean(pendingTx)}
                        onClick={() => setSelectedPacks(opt.packs)}
                        className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[#0BA4DB] bg-sky-50/70 dark:bg-sky-950/30 ring-2 ring-[#0BA4DB]/25'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-800/40 hover:border-slate-300 dark:hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-bold text-slate-900 dark:text-white text-sm">
                            {opt.checks} Checks
                          </span>
                          {opt.packs === 1 && (
                            <span className="px-1.5 py-0.5 rounded bg-[#F6821F]/15 text-[#F6821F] text-[10px] font-bold">
                              Base Rate
                            </span>
                          )}
                        </div>
                        <div className="text-base font-black text-[#0BA4DB]">
                          KSh {opt.amountKes}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {opt.label} • KSh 10 / check
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pending Checkout State */}
              {pendingTx ? (
                <div className="p-4 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sky-900 dark:text-sky-200 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-[#0BA4DB]" />
                      <span>Checkout Initialized</span>
                    </span>
                    <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 text-slate-600 dark:text-slate-300">
                      {pendingTx.reference}
                    </span>
                  </div>
                  <p className="text-[11px] text-sky-800 dark:text-sky-300">
                    Complete payment of <strong>KSh {pendingTx.amountKes}</strong> for{' '}
                    <strong>{pendingTx.checksToCredit} checks</strong> in the Paystack window (M-Pesa STK Push or Card).
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openCheckoutPopup(pendingTx.authorization_url)}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-white dark:bg-slate-800 border border-sky-300 dark:border-sky-700 text-sky-700 dark:text-sky-300 font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Open Paystack Window</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleManualVerify}
                      disabled={verifying}
                      className="flex-1 py-2.5 px-3 rounded-xl bg-[#0BA4DB] hover:bg-[#098EC0] text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${verifying ? 'animate-spin' : ''}`} />
                      <span>{verifying ? 'Verifying...' : 'Verify Payment Now'}</span>
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleStartCheckout}
                  disabled={loading}
                  id="paystack-pay-btn"
                  className="w-full py-3.5 px-5 rounded-xl bg-[#0BA4DB] hover:bg-[#098EC0] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-sky-500/20 transition-all cursor-pointer"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Connecting to Paystack...</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-4 h-4" />
                      <span>
                        Pay KSh {totalKes} for {totalChecks} Checks via Paystack
                      </span>
                    </>
                  )}
                </button>
              )}

              <div className="text-center text-[11px] text-slate-500 dark:text-slate-400">
                Secured by Paystack • Credits never expire and stack onto your account balance.
              </div>
            </>
          ) : (
            <div className="space-y-2.5">
              {transactions.length === 0 ? (
                <div className="p-6 text-center text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl">
                  No Paystack transactions yet.
                </div>
              ) : (
                transactions.map((tx) => (
                  <div
                    key={tx.reference}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        +{tx.checksToCredit} Check Credits — KSh {tx.amountKes}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        {tx.reference} {tx.channel ? `• ${tx.channel}` : ''}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        tx.status === 'success'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : tx.status === 'failed'
                          ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {tx.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
