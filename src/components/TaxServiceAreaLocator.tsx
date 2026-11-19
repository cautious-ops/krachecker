import React, { useState, useEffect } from 'react';
import {
  MapPin,
  Search,
  Eraser,
  AlertCircle,
  Building,
  Mail,
  Phone,
  Map,
  Copy,
  Check,
  Compass,
  ArrowRight,
  ExternalLink,
  Filter,
  CheckCircle2,
  Navigation,
  Globe
} from 'lucide-react';
import { StationLookupResult, ApiSettings, CreditsSummary } from '../types';
import { lookupKraStation, KraAuthRequiredError, KraPaymentRequiredError } from '../services/kraApi';
import { KRA_STATIONS } from '../utils/kraMockData';

interface TaxServiceAreaLocatorProps {
  initialPin?: string;
  apiSettings: ApiSettings;
  onLogActivity: (mode: 'id' | 'pin' | 'station' | 'bulk', input: string, success: boolean, title?: string, detail?: string) => void;
  onCreditsUpdated: (credits: CreditsSummary) => void;
  onRequireAuth: () => void;
  onRequirePayment: (credits?: CreditsSummary) => void;
}

export const TaxServiceAreaLocator: React.FC<TaxServiceAreaLocatorProps> = ({
  initialPin = '',
  apiSettings,
  onLogActivity,
  onCreditsUpdated,
  onRequireAuth,
  onRequirePayment,
}) => {
  const [searchInput, setSearchInput] = useState<string>(initialPin);
  const [inputType, setInputType] = useState<'pin' | 'id'>('pin');
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<StationLookupResult | null>(null);
  const [resolvedPin, setResolvedPin] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Directory filter state
  const [directorySearch, setDirectorySearch] = useState<string>('');
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'locator' | 'directory'>('locator');

  useEffect(() => {
    if (initialPin && initialPin !== searchInput) {
      setSearchInput(initialPin);
      setInputType('pin');
      handleLookup(initialPin, 'pin');
    }
  }, [initialPin]);

  const handleLookup = async (inputToUse?: string, typeToUse?: 'pin' | 'id') => {
    const raw = (inputToUse || searchInput).trim();
    const type = typeToUse || inputType;

    if (!raw) {
      setError('Please enter a KRA PIN or Kenyan National ID.');
      return;
    }

    const isId = type === 'id' || /^\d{6,10}$/.test(raw);
    if (!isId && !/^[AP]\d{9}[A-Z]$/.test(raw.toUpperCase())) {
      setError(`Invalid KRA PIN format (${raw.toUpperCase()}). Expected format: A012345678Z or P051234567X`);
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);
    setResolvedPin(null);

    try {
      const data = await lookupKraStation(raw, apiSettings, isId ? 'id' : 'pin');
      if (data._credits) {
        onCreditsUpdated(data._credits);
      }
      if (data.resolvedPin) {
        setResolvedPin(data.resolvedPin);
      }

      if (data.stationName) {
        setResult(data);
        onLogActivity('station', data.kraPin || raw, true, data.stationName, data.region || 'Assigned Tax Station');
      } else {
        setError('Station not found for this PIN in KRA jurisdiction registry.');
        onLogActivity('station', raw, false, 'Station Not Found', raw);
      }
    } catch (err: any) {
      if (err instanceof KraAuthRequiredError) {
        setError(err.message);
        onRequireAuth();
      } else if (err instanceof KraPaymentRequiredError) {
        setError(err.message);
        onRequirePayment(err.credits);
      } else {
        const msg = err.message || 'Error locating Tax Service Area.';
        setError(msg);
        onLogActivity('station', raw, false, 'Error', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Regions list for directory
  const allRegions = ['all', ...Array.from(new Set(KRA_STATIONS.map((s) => s.region)))];

  const filteredStations = KRA_STATIONS.filter((station) => {
    const matchesRegion = selectedRegion === 'all' || station.region === selectedRegion;
    const matchesSearch =
      directorySearch === '' ||
      station.name.toLowerCase().includes(directorySearch.toLowerCase()) ||
      station.county.toLowerCase().includes(directorySearch.toLowerCase()) ||
      station.location.toLowerCase().includes(directorySearch.toLowerCase()) ||
      station.code.toLowerCase().includes(directorySearch.toLowerCase());
    return matchesRegion && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Top Selector: Live Locator vs Directory */}
      <div className="flex items-center justify-between gap-2 p-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
        <button
          onClick={() => setViewMode('locator')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            viewMode === 'locator'
              ? 'bg-[#F6821F] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Compass className="w-4 h-4" />
          <span>PIN & ID Service Area Locator</span>
        </button>
        <button
          onClick={() => setViewMode('directory')}
          className={`flex-1 py-2.5 px-4 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
            viewMode === 'directory'
              ? 'bg-[#F6821F] text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Building className="w-4 h-4" />
          <span>KRA Tax Stations Directory ({KRA_STATIONS.length})</span>
        </button>
      </div>

      {viewMode === 'locator' ? (
        <>
          {/* Main Search Box */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 md:p-6 shadow-sm border border-slate-200 dark:border-slate-800">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#F6821F]" />
                  KRA Tax Service Area (TSO) Locator
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Find your assigned Domestic Taxes Department (DTD) tax office, station code, and contact info.
                </p>
              </div>

              {/* Mode Toggle: KRA PIN or National ID */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl shrink-0 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => setInputType('pin')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    inputType === 'pin'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  By KRA PIN
                </button>
                <button
                  type="button"
                  onClick={() => setInputType('id')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    inputType === 'id'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  By National ID
                </button>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleLookup();
              }}
              className="space-y-4"
            >
              <div>
                <label
                  htmlFor="stationPinInput"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1.5 uppercase tracking-wider"
                >
                  {inputType === 'pin' ? 'Enter KRA PIN' : 'Enter Kenyan National ID Number'}
                </label>
                <div className="relative">
                  <input
                    id="stationPinInput"
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder={inputType === 'pin' ? 'e.g. A012345678Z or P051234567X' : 'e.g. 28941052 or 31478905'}
                    maxLength={inputType === 'pin' ? 11 : 12}
                    className="w-full pl-4 pr-10 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 text-base font-mono uppercase focus:outline-none focus:ring-2 focus:ring-[#F6821F] focus:border-transparent transition-all"
                    autoComplete="off"
                  />
                  {searchInput && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchInput('');
                        setResult(null);
                        setError(null);
                        setResolvedPin(null);
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      title="Clear input"
                    >
                      <Eraser className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Sample PIN / ID Quick Chips */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
                  Try Sample {inputType === 'pin' ? 'PINs' : 'IDs'}:
                </span>
                {(inputType === 'pin'
                  ? ['A012345678Z', 'P051234567X', 'A009876543K', 'P059998887M']
                  : ['28941052', '31478905', '24890123', '33902145']
                ).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => {
                      setSearchInput(val);
                      handleLookup(val, inputType);
                    }}
                    className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-mono text-[11px] transition-colors cursor-pointer"
                  >
                    {val}
                  </button>
                ))}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="submit"
                  disabled={loading || !searchInput.trim()}
                  id="locate-station-btn"
                  className="flex-1 py-3 px-6 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] disabled:opacity-50 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-md shadow-orange-500/20 transition-all cursor-pointer"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Locating Tax Service Area...</span>
                    </>
                  ) : (
                    <>
                      <Search className="w-4 h-4" />
                      <span>Find Tax Station</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setResult(null);
                    setError(null);
                    setResolvedPin(null);
                  }}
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
                  <div className="font-bold">Station Search Notice</div>
                  <div className="text-xs sm:text-sm mt-0.5">{error}</div>
                </div>
              </div>
            )}
          </div>

          {/* Result Box */}
          {result && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 shadow-md border-l-4 border-l-[#F6821F] border border-slate-200 dark:border-slate-800 relative overflow-hidden animate-in fade-in duration-200">
              <div className="flex items-start justify-between gap-4 mb-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#F6821F] mb-1">
                    <Compass className="w-4 h-4" />
                    <span>Assigned Tax Service Office</span>
                  </div>
                  <h3 className="text-2xl font-black text-slate-900 dark:text-white">
                    {result.stationName}
                  </h3>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 flex flex-wrap items-center gap-2">
                    <span>
                      Station Code:{' '}
                      <strong className="font-mono text-slate-800 dark:text-slate-200">
                        {result.stationCode || 'DTD-STN'}
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      Region:{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {result.region || 'Domestic Taxes'}
                      </strong>
                    </span>
                    {result.county && (
                      <>
                        <span>•</span>
                        <span>
                          County:{' '}
                          <strong className="text-slate-800 dark:text-slate-200">
                            {result.county}
                          </strong>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-orange-100 dark:bg-orange-950/40 text-[#F6821F] shrink-0">
                  <Building className="w-6 h-6" />
                </div>
              </div>

              {resolvedPin && (
                <div className="mb-4 p-2.5 rounded-xl bg-orange-50 dark:bg-orange-950/30 border border-orange-200/70 dark:border-orange-900/50 text-xs flex items-center justify-between text-orange-900 dark:text-orange-200">
                  <span>
                    Linked Taxpayer PIN from National ID:{' '}
                    <strong className="font-mono font-bold">{resolvedPin}</strong>
                  </span>
                  <button
                    onClick={() => handleCopy(resolvedPin)}
                    className="p-1 hover:bg-orange-200/50 rounded cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                  <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 mb-1">
                    <Mail className="w-3.5 h-3.5 text-[#F6821F]" />
                    <span className="font-semibold">Station Direct Email</span>
                  </div>
                  <div className="font-mono font-medium text-slate-800 dark:text-slate-200 truncate">
                    <a
                      href={`mailto:${result.email || 'callcentre@kra.go.ke'}`}
                      className="hover:underline text-[#F6821F]"
                    >
                      {result.email || 'callcentre@kra.go.ke'}
                    </a>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
                  <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400 mb-1">
                    <Phone className="w-3.5 h-3.5 text-[#F6821F]" />
                    <span className="font-semibold">Helpline & Enquiries</span>
                  </div>
                  <div className="font-mono font-medium text-slate-800 dark:text-slate-200">
                    <a
                      href={`tel:${result.phone || '+254204999999'}`}
                      className="hover:underline"
                    >
                      {result.phone || '+254 20 4999 999'}
                    </a>
                  </div>
                </div>
              </div>

              {/* Bottom bar with PIN and Action */}
              <div className="p-3 rounded-xl bg-slate-100/70 dark:bg-slate-800/80 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Map className="w-4 h-4 text-slate-400" />
                  <span>
                    Taxpayer PIN:{' '}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {result.kraPin}
                    </strong>
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(result.kraPin)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700 hover:bg-slate-200 text-slate-700 dark:text-slate-200 font-medium cursor-pointer transition-colors"
                    title="Copy PIN"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy PIN</span>
                      </>
                    )}
                  </button>
                  <a
                    href={`https://maps.google.com/?q=KRA+${encodeURIComponent(result.stationName)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F6821F] text-white font-medium hover:bg-[#E86C10] transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>Get Directions</span>
                  </a>
                </div>
              </div>
            </div>
          )}
        </>
      ) : (
        /* KRA Tax Stations Directory Browser */
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 md:p-6 shadow-sm border border-slate-200 dark:border-slate-800 space-y-5">
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Building className="w-5 h-5 text-[#F6821F]" />
              Kenya Revenue Authority Tax Service Offices (TSO) Directory
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Browse all {KRA_STATIONS.length} Domestic Taxes Department physical branches across Kenya.
            </p>
          </div>

          {/* Search & Region Filter */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
                placeholder="Search station, county, building, or road..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-white cursor-pointer"
              >
                {allRegions.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg === 'all' ? 'All Regions (Nationwide)' : reg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 max-h-[520px] overflow-y-auto pr-1">
            {filteredStations.map((station) => (
              <div
                key={station.code}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:border-[#F6821F]/50 transition-colors space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-slate-900 dark:text-white text-sm">
                      {station.name}
                    </h4>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                      {station.code} • {station.region}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-orange-100 dark:bg-orange-950/60 text-[#F6821F]">
                    {station.county}
                  </span>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#F6821F] shrink-0 mt-0.5" />
                  <span>{station.location}</span>
                </div>

                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between text-xs">
                  <a
                    href={`https://maps.google.com/?q=KRA+${encodeURIComponent(station.name + ' ' + station.location)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#F6821F] hover:underline flex items-center gap-1 font-semibold text-[11px]"
                  >
                    <span>View on Map</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>

                  <button
                    onClick={() => {
                      setViewMode('locator');
                      setSearchInput('A012345678Z');
                      handleLookup('A012345678Z', 'pin');
                    }}
                    className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-medium text-[11px] cursor-pointer"
                  >
                    Lookup Test PIN →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
