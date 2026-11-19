import React from 'react';
import { History, CheckCircle2, XCircle, Trash2, Download, CreditCard, MapPin, Layers, ShieldCheck } from 'lucide-react';
import { ActivityCheckLog } from '../types';
import { exportActivityLogsToCsv } from '../utils/exportUtils';

interface ActivityHistoryProps {
  logs: ActivityCheckLog[];
  onClearLogs: () => void;
}

export const ActivityHistory: React.FC<ActivityHistoryProps> = ({ logs, onClearLogs }) => {
  const total = logs.length;
  const successful = logs.filter((l) => l.success).length;
  const failed = total - successful;
  const successRate = total > 0 ? Math.round((successful / total) * 100) : 0;

  const idLookupsCount = logs.filter((l) => l.mode === 'id').length;
  const pinVerifiesCount = logs.filter((l) => l.mode === 'pin').length;
  const stationLookupsCount = logs.filter((l) => l.mode === 'station').length;
  const bulkChecksCount = logs.filter((l) => l.mode === 'bulk').length;

  const getModeIcon = (mode: string) => {
    switch (mode) {
      case 'id':
        return <CreditCard className="w-3.5 h-3.5 text-[#F6821F]" />;
      case 'pin':
        return <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />;
      case 'station':
        return <MapPin className="w-3.5 h-3.5 text-blue-500" />;
      case 'bulk':
        return <Layers className="w-3.5 h-3.5 text-purple-500" />;
      default:
        return <History className="w-3.5 h-3.5 text-slate-400" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold block uppercase tracking-wider">
            Total Queries
          </span>
          <span className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white mt-1 block">
            {total}
          </span>
          <span className="text-[11px] text-slate-400 mt-1 block">Lifetime session queries</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold block uppercase tracking-wider">
            Success Rate
          </span>
          <span className="text-2xl md:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-1 block">
            {successRate}%
          </span>
          <span className="text-[11px] text-slate-400 mt-1 block">{successful} valid records</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold block uppercase tracking-wider">
            ID to PINs
          </span>
          <span className="text-2xl md:text-3xl font-black text-[#F6821F] mt-1 block">
            {idLookupsCount}
          </span>
          <span className="text-[11px] text-slate-400 mt-1 block">National ID queries</span>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
          <span className="text-xs text-slate-500 dark:text-slate-400 font-semibold block uppercase tracking-wider">
            Stations & PINs
          </span>
          <span className="text-2xl md:text-3xl font-black text-blue-600 dark:text-blue-400 mt-1 block">
            {stationLookupsCount + pinVerifiesCount}
          </span>
          <span className="text-[11px] text-slate-400 mt-1 block">
            {stationLookupsCount} TSO / {pinVerifiesCount} PIN
          </span>
        </div>
      </div>

      {/* Log Feed Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 md:p-6 shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-4 h-4 text-[#F6821F]" />
              Session Verification History
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Audit log of all individual and bulk verifications during this browser session.
            </p>
          </div>

          {logs.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => exportActivityLogsToCsv(logs)}
                className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export Log (CSV)</span>
              </button>

              <button
                onClick={onClearLogs}
                className="px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 hover:bg-red-100 text-xs font-semibold text-red-600 dark:text-red-400 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            </div>
          )}
        </div>

        {logs.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <History className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              No activity recorded yet
            </div>
            <div className="text-xs text-slate-400 mt-1">
              Look up an ID or verify a PIN to populate your audit log.
            </div>
          </div>
        ) : (
          <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
            {logs.map((item) => (
              <div
                key={item.id}
                className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-800 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-800 shadow-2xs shrink-0">
                    {getModeIcon(item.mode)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-800 dark:text-slate-200 truncate flex items-center gap-2">
                      <span className="font-mono">{item.input}</span>
                      {item.resultTitle && (
                        <span className="text-slate-500 dark:text-slate-400 font-normal">
                          — {item.resultTitle}
                        </span>
                      )}
                    </div>
                    {item.resultDetail && (
                      <div className="text-[11px] text-slate-400 truncate">
                        {item.resultDetail}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  {item.success ? (
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Success</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-semibold">
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Failed</span>
                    </span>
                  )}
                  <span className="text-slate-400 font-mono text-[11px] hidden sm:inline">
                    {item.timestamp}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
