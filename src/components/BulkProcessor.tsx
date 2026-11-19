import React, { useState, useRef } from 'react';
import { Layers, Play, Square, Trash2, FileSpreadsheet, Copy, Check, Upload, Search, AlertCircle, CheckCircle2, XCircle } from 'lucide-react';
import { TaxpayerType, BulkItemResult, ApiSettings, CreditsSummary } from '../types';
import { lookupIdToPin, KraAuthRequiredError, KraPaymentRequiredError } from '../services/kraApi';
import { exportBulkToCsv } from '../utils/exportUtils';
import { SAMPLE_KENYAN_IDS } from '../utils/kraMockData';

interface BulkProcessorProps {
  apiSettings: ApiSettings;
  credits: CreditsSummary | null;
  onLogActivity: (mode: 'id' | 'pin' | 'station' | 'bulk', input: string, success: boolean, title?: string, detail?: string) => void;
  onUpdateBulkCount: (count: number) => void;
  onCreditsUpdated: (credits: CreditsSummary) => void;
  onRequireAuth: () => void;
  onRequirePayment: (credits?: CreditsSummary) => void;
}

export const BulkProcessor: React.FC<BulkProcessorProps> = ({
  apiSettings,
  credits,
  onLogActivity,
  onUpdateBulkCount,
  onCreditsUpdated,
  onRequireAuth,
  onRequirePayment,
}) => {
  const [inputText, setInputText] = useState<string>('');
  const [taxpayerType, setTaxpayerType] = useState<TaxpayerType>('KE');
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [progress, setProgress] = useState<{ current: number; total: number; currentId: string }>({
    current: 0,
    total: 0,
    currentId: '',
  });
  const [results, setResults] = useState<BulkItemResult[]>([]);
  const [filterMode, setFilterMode] = useState<'all' | 'success' | 'failed'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedAll, setCopiedAll] = useState<boolean>(false);
  const [notice, setNotice] = useState<string | null>(null);

  const isCancelledRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleStartBulk = async () => {
    setNotice(null);
    const rawLines = inputText.split(/\r?\n/);
    const parsedIds: string[] = [];

    for (const line of rawLines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      parsedIds.push(trimmed);
    }

    if (parsedIds.length === 0) {
      setNotice('Please enter at least one ID or document number (one per line).');
      return;
    }

    if (parsedIds.length > 1000) {
      setNotice('Maximum 1,000 IDs per batch recommended for optimal rate limiting.');
      return;
    }

    if (!credits) {
      setNotice('Please sign in with Auth0 (10 free checks) or pay KSh 10 per check via Paystack.');
      onRequireAuth();
      return;
    }

    if (credits.totalRemaining <= 0) {
      setNotice('You have 0 check credits remaining. Pay KSh 10 per check via Paystack to continue.');
      onRequirePayment(credits);
      return;
    }

    setIsProcessing(true);
    isCancelledRef.current = false;
    setResults([]);
    setProgress({ current: 0, total: parsedIds.length, currentId: parsedIds[0] });

    const newResults: BulkItemResult[] = [];

    for (let i = 0; i < parsedIds.length; i++) {
      if (isCancelledRef.current) {
        break;
      }

      const id = parsedIds[i];
      setProgress({ current: i + 1, total: parsedIds.length, currentId: id });

      try {
        const res = await lookupIdToPin(id, taxpayerType, apiSettings);
        if (res._credits) {
          onCreditsUpdated(res._credits);
        }

        if (res.TaxpayerPIN) {
          const item: BulkItemResult = {
            id,
            taxpayerType,
            success: true,
            pin: res.TaxpayerPIN,
            name: res.TaxpayerName || 'N/A',
            station: res.StationName || 'N/A',
            timestamp: new Date().toLocaleTimeString(),
          };
          newResults.push(item);
        } else {
          const item: BulkItemResult = {
            id,
            taxpayerType,
            success: false,
            pin: '',
            name: '',
            error: res.ErrorMessage || 'ID record not found',
            timestamp: new Date().toLocaleTimeString(),
          };
          newResults.push(item);
        }
      } catch (err: any) {
        if (err instanceof KraAuthRequiredError) {
          setNotice(err.message);
          onRequireAuth();
          break;
        }
        if (err instanceof KraPaymentRequiredError) {
          setNotice(
            `Batch paused after ${newResults.length} check(s) because your check balance reached 0. Top up via Paystack to check the remaining ${parsedIds.length - i} ID(s).`
          );
          onRequirePayment(err.credits);
          break;
        }

        const item: BulkItemResult = {
          id,
          taxpayerType,
          success: false,
          pin: '',
          name: '',
          error: err.message || 'Network lookup error',
          timestamp: new Date().toLocaleTimeString(),
        };
        newResults.push(item);
      }

      // Update state incrementally so user sees live rows streaming in
      setResults([...newResults]);
      onUpdateBulkCount(newResults.length);

      // Brief interval to avoid hammering UI
      await new Promise((r) => setTimeout(r, 200));
    }

    setIsProcessing(false);
    const successCount = newResults.filter((r) => r.success).length;
    const failCount = newResults.length - successCount;

    if (newResults.length > 0) {
      onLogActivity(
        'bulk',
        `${newResults.length} IDs processed`,
        successCount > 0,
        `Bulk Check Completed: ${successCount} Succeeded`,
        `${failCount} failed`
      );
    }
  };

  const handleStopBulk = () => {
    isCancelledRef.current = true;
    setIsProcessing(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        // Extract lines
        const lines = content
          .split(/[\r\n,]+/)
          .map((l) => l.replace(/["']/g, '').trim())
          .filter((l) => l.length > 0 && !isNaN(Number(l)));
        setInputText(lines.join('\n'));
      }
    };
    reader.readAsText(file);
  };

  const handleLoadSample = () => {
    setInputText(SAMPLE_KENYAN_IDS.join('\n'));
  };

  const handleClear = () => {
    setInputText('');
    setResults([]);
    onUpdateBulkCount(0);
    setProgress({ current: 0, total: 0, currentId: '' });
  };

  const handleExportExcel = () => {
    if (results.length === 0) return;
    exportBulkToCsv(results);
  };

  const handleCopyAllPins = () => {
    const validPins = results.filter((r) => r.success && r.pin).map((r) => `${r.id}\t${r.pin}\t${r.name}`).join('\n');
    if (!validPins) return;
    navigator.clipboard.writeText(validPins);
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2000);
  };

  const filteredResults = results.filter((r) => {
    if (filterMode === 'success' && !r.success) return false;
    if (filterMode === 'failed' && r.success) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        r.id.toLowerCase().includes(q) ||
        r.pin.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        (r.error && r.error.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const successCount = results.filter((r) => r.success).length;
  const failCount = results.length - successCount;
  const percentage = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Bulk Setup Box */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 md:p-6 shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#F6821F]" />
              Bulk ID to KRA PIN Processor
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Enter or upload up to 1,000 Kenyan National IDs for sequential automated verification with Excel export.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLoadSample}
              id="load-sample-bulk-btn"
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-[#F6821F] border border-orange-200 dark:border-orange-900/40 hover:bg-orange-100 transition-colors cursor-pointer"
            >
              Load Sample IDs
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload CSV / TXT</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              className="hidden"
              onChange={handleFileUpload}
            />
          </div>
        </div>

        {/* Taxpayer Category Selector */}
        <div className="mb-4">
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider">
            Batch Taxpayer Category
          </label>
          <select
            value={taxpayerType}
            onChange={(e) => setTaxpayerType(e.target.value as TaxpayerType)}
            className="w-full max-w-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#F6821F]"
          >
            <option value="KE">Kenyan Resident (KE)</option>
            <option value="NKE">Non-Kenyan Resident (NKE)</option>
            <option value="NKENR">Non-Resident Alien (NKENR)</option>
            <option value="COMP">Company / Corporation (COMP)</option>
          </select>
        </div>

        {/* Text Area */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
              ID Numbers List (One ID per line)
            </label>
            <span className="text-xs text-slate-400 font-mono">
              {inputText.split(/\r?\n/).filter((l) => l.trim()).length} IDs entered
            </span>
          </div>

          <textarea
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            disabled={isProcessing}
            rows={6}
            placeholder={`28941052\n31478905\n24890123\n33902145\n27654321...`}
            className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-[#F6821F] focus:border-transparent transition-all"
          />
        </div>

        {/* Progress Display when active */}
        {isProcessing && (
          <div className="mb-5 p-4 rounded-xl bg-orange-50/50 dark:bg-orange-950/20 border border-orange-200/60 dark:border-orange-900/40">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
              <span className="flex items-center gap-1.5 text-[#F6821F]">
                <span className="w-2 h-2 rounded-full bg-[#F6821F] animate-ping" />
                Processing ID: <strong className="font-mono">{progress.currentId}</strong>
              </span>
              <span>
                {progress.current} / {progress.total} ({percentage}%)
              </span>
            </div>

            <div className="w-full h-3 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#F6821F] to-[#E86C10] transition-all duration-300 rounded-full"
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>
        )}

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {!isProcessing ? (
            <button
              onClick={handleStartBulk}
              disabled={!inputText.trim()}
              id="start-bulk-check-btn"
              className="py-3 px-6 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] disabled:opacity-50 text-white font-bold text-sm flex items-center gap-2 shadow-md shadow-orange-500/20 transition-all cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Start Bulk Check</span>
            </button>
          ) : (
            <button
              onClick={handleStopBulk}
              className="py-3 px-6 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm flex items-center gap-2 shadow-md transition-all cursor-pointer"
            >
              <Square className="w-4 h-4 fill-current" />
              <span>Stop Processing</span>
            </button>
          )}

          <button
            onClick={handleClear}
            disabled={isProcessing}
            className="py-3 px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear</span>
          </button>

          {results.length > 0 && (
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={handleCopyAllPins}
                className="py-2.5 px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
              >
                {copiedAll ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedAll ? 'Copied Data' : 'Copy All Results'}</span>
              </button>

              <button
                onClick={handleExportExcel}
                id="export-bulk-excel-btn"
                className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Export to Excel (CSV)</span>
              </button>
            </div>
          )}
        </div>

        {notice && (
          <div className="mt-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-200 flex items-start gap-2.5 text-xs">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
            <div>{notice}</div>
          </div>
        )}
      </div>

      {/* Results Section */}
      {results.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 md:p-6 shadow-sm border border-slate-200 dark:border-slate-800">
          {/* Summary Badges & Search Filter */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="px-3 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-300">
                Total: {results.length}
              </div>
              <div className="px-3 py-1 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Success: {successCount}</span>
              </div>
              <div className="px-3 py-1 rounded-lg bg-red-100 dark:bg-red-950/60 text-xs font-bold text-red-700 dark:text-red-300 flex items-center gap-1">
                <XCircle className="w-3.5 h-3.5" />
                <span>Failed: {failCount}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by ID, PIN, name..."
                  className="pl-8 pr-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-[#F6821F]"
                />
              </div>

              {/* Status Filter Buttons */}
              <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-xs font-semibold">
                <button
                  onClick={() => setFilterMode('all')}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    filterMode === 'all' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs' : 'text-slate-500'
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setFilterMode('success')}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    filterMode === 'success' ? 'bg-white dark:bg-slate-900 text-emerald-600 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Success
                </button>
                <button
                  onClick={() => setFilterMode('failed')}
                  className={`px-2.5 py-1 rounded-md transition-all ${
                    filterMode === 'failed' ? 'bg-white dark:bg-slate-900 text-red-600 shadow-xs' : 'text-slate-500'
                  }`}
                >
                  Failed
                </button>
              </div>
            </div>
          </div>

          {/* Results Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 max-h-[460px] overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F6821F] text-white font-bold sticky top-0 z-10">
                <tr>
                  <th className="p-3">#</th>
                  <th className="p-3">National ID</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">KRA PIN</th>
                  <th className="p-3">Taxpayer Name</th>
                  <th className="p-3">Tax Office (TSO)</th>
                  <th className="p-3">Remarks / Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-medium">
                {filteredResults.map((item, idx) => (
                  <tr
                    key={idx}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <td className="p-3 text-slate-400 font-mono">{idx + 1}</td>
                    <td className="p-3 font-mono font-bold text-slate-900 dark:text-white">
                      {item.id}
                    </td>
                    <td className="p-3">
                      {item.success ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[11px]">
                          ✓ SUCCESS
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300 font-bold text-[11px]">
                          ✗ FAILED
                        </span>
                      )}
                    </td>
                    <td className="p-3 font-mono font-bold text-[#F6821F]">
                      {item.pin || '—'}
                    </td>
                    <td className="p-3 font-semibold text-slate-800 dark:text-slate-200">
                      {item.name || '—'}
                    </td>
                    <td className="p-3 text-slate-600 dark:text-slate-400 truncate max-w-[180px]">
                      {item.station || '—'}
                    </td>
                    <td className="p-3 text-red-600 dark:text-red-400">
                      {item.error || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
