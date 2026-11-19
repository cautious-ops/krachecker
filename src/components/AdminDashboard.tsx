import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Users,
  ShoppingBag,
  CreditCard,
  Settings,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  PackageCheck,
} from 'lucide-react';
import { AdminOverviewResponse } from '../types';
import { fetchAdminOverview } from '../services/authAndBilling';

interface AdminDashboardProps {
  onOpenSettings: () => void;
  onOpenClone: () => void;
  licensePriceKes: number;
}

type AdminSubTab = 'orders' | 'users' | 'licenses' | 'setup';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onOpenSettings,
  onOpenClone,
  licensePriceKes,
}) => {
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<AdminSubTab>('orders');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminOverview();
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Failed to load administrator data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const stats = data?.overview.stats;
  const setup = data?.setupStatus;

  return (
    <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200 dark:border-slate-800 space-y-6">
      {/* Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 mb-0.5">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Administrator Console ({data?.adminEmail || 'martin.mbuco@gmail.com'})</span>
          </div>
          <h2 className="text-xl font-extrabold text-slate-900 dark:text-white">
            Users, Orders, Payments &amp; Setup
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold cursor-pointer border border-slate-700"
          >
            <Settings className="w-3.5 h-3.5 text-[#F6821F]" />
            <span>API &amp; Mode Setup</span>
          </button>

          <button
            type="button"
            onClick={onOpenClone}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white text-xs font-bold cursor-pointer"
          >
            <PackageCheck className="w-3.5 h-3.5" />
            <span>Clone License (KSh {licensePriceKes.toLocaleString()})</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Summary KPI Cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <Users className="w-3.5 h-3.5 text-[#F6821F]" />
              <span>Users / Guest Passes</span>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {stats.totalUsers}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {stats.registeredUsers} logged in • {stats.guestPasses} guest
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <ShoppingBag className="w-3.5 h-3.5 text-[#0BA4DB]" />
              <span>Total Orders</span>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {stats.totalOrders}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {stats.paidOrders} paid • {stats.pendingOrders} pending
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
              <CreditCard className="w-3.5 h-3.5" />
              <span>Paystack Revenue</span>
            </div>
            <div className="text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1">
              KSh {stats.totalRevenueKes.toLocaleString()}
            </div>
            <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400">
              {stats.totalLicenses} clone license(s)
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              <span>Total Checks Used</span>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
              {stats.totalChecksUsed}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Runtime: {data?.runtime || 'node'}
            </div>
          </div>
        </div>
      )}

      {/* Admin Sub-tabs */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl w-fit">
        {(
          [
            { id: 'orders', label: `Orders & Payments (${data?.overview.orders.length ?? 0})` },
            { id: 'users', label: `Users (${data?.overview.users.length ?? 0})` },
            { id: 'licenses', label: `Licenses (${data?.overview.licenses.length ?? 0})` },
            { id: 'setup', label: 'Setup & Keys' },
          ] as { id: AdminSubTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              subTab === t.id
                ? 'bg-white dark:bg-slate-900 text-[#F6821F] shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Orders & Payments Table */}
      {subTab === 'orders' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          {!data?.overview.orders.length ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No orders or Paystack payments recorded yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                <tr>
                  <th className="p-3">Reference</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Channel</th>
                  <th className="p-3">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {data.overview.orders.map((order) => (
                  <tr key={order.reference} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-3 font-mono font-semibold text-slate-900 dark:text-white">
                      {order.reference}
                    </td>
                    <td className="p-3 text-slate-700 dark:text-slate-300">{order.email}</td>
                    <td className="p-3">
                      {order.purchaseType === 'site_license'
                        ? `Clone License (${order.targetDomain || 'custom'})`
                        : `${order.checksCount} Check(s)`}
                    </td>
                    <td className="p-3 font-bold text-slate-900 dark:text-white">
                      KSh {order.amountKes.toLocaleString()}
                    </td>
                    <td className="p-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                          order.status === 'success'
                            ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                            : order.status === 'failed'
                            ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-300'
                            : 'bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="p-3 text-slate-500 dark:text-slate-400">
                      {order.channel || '—'}
                    </td>
                    <td className="p-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(order.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Users Table */}
      {subTab === 'users' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          {!data?.overview.users.length ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No user sessions recorded yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                <tr>
                  <th className="p-3">User</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Account</th>
                  <th className="p-3">Free Left</th>
                  <th className="p-3">Paid Left</th>
                  <th className="p-3">Used</th>
                  <th className="p-3">Last Active</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {data.overview.users.map((u) => (
                  <tr key={u.sub} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-3 font-semibold text-slate-900 dark:text-white">{u.name}</td>
                    <td className="p-3 text-slate-700 dark:text-slate-300">{u.email}</td>
                    <td className="p-3">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                          u.isGuest
                            ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-sky-300'
                            : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        }`}
                      >
                        {u.isGuest ? 'Guest Pass' : 'Logged In'}
                      </span>
                    </td>
                    <td className="p-3 font-mono">{u.freeChecksRemaining}</td>
                    <td className="p-3 font-mono">{u.paidChecksRemaining}</td>
                    <td className="p-3 font-mono font-bold">{u.totalChecksUsed}</td>
                    <td className="p-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(u.updatedAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Licenses Table */}
      {subTab === 'licenses' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          {!data?.overview.licenses.length ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No commercial clone licenses issued yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold">
                <tr>
                  <th className="p-3">License Key</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Domain</th>
                  <th className="p-3">Amount</th>
                  <th className="p-3">Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {data.overview.licenses.map((lic) => (
                  <tr key={lic.licenseKey} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="p-3 font-mono font-bold text-[#F6821F]">{lic.licenseKey}</td>
                    <td className="p-3">{lic.email}</td>
                    <td className="p-3 font-mono">{lic.targetDomain}</td>
                    <td className="p-3 font-bold">KSh {lic.amountKes.toLocaleString()}</td>
                    <td className="p-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(lic.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Setup & Env Keys Checklist */}
      {subTab === 'setup' && setup && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 space-y-2.5">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-[#F6821F]" />
              <span>Environment Variables Status</span>
            </h3>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span>Login Service (LOGIN_DOMAIN / ID / SECRET)</span>
                {setup.loginDomain && setup.loginClientId && setup.loginClientSecret ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
                    <AlertCircle className="w-3.5 h-3.5" /> Missing Env
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span>Paystack Secret (PAYSTACK_SECRET_KEY)</span>
                {setup.paystackSecretKey ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-amber-600 font-bold">
                    <AlertCircle className="w-3.5 h-3.5" /> Missing Env
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span>Paystack Public Key (PAYSTACK_PUBLIC_KEY)</span>
                {setup.paystackPublicKey ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-slate-500 font-semibold">
                    Optional
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between">
                <span>KRA GavaConnect Credentials</span>
                <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Saved
                </span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-700 space-y-2.5">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">
              Admin Controls &amp; Vercel Persistence Note
            </h3>
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              Only <strong>{data?.adminEmail}</strong> can view users, orders, Paystack transactions, and API/setup diagnostics. On Vercel serverless, records shown above reflect the active serverless instance&apos;s storage.
            </p>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-xs cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Open Full Initial Setup &amp; API Docs</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
