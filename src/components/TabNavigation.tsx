import React from 'react';
import { CreditCard, CheckCircle, Layers, History, Briefcase, ShieldCheck } from 'lucide-react';

export type ActiveTab = 'id-lookup' | 'pin-verify' | 'bulk' | 'services' | 'history' | 'admin';

interface TabNavigationProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  bulkCount?: number;
  isAdmin?: boolean;
}

export const TabNavigation: React.FC<TabNavigationProps> = ({
  activeTab,
  onChangeTab,
  bulkCount = 0,
  isAdmin = false,
}) => {
  const baseTabs = [
    {
      id: 'id-lookup' as ActiveTab,
      label: 'ID to PIN',
      mobileLabel: 'ID→PIN',
      icon: CreditCard,
      badge: null,
    },
    {
      id: 'pin-verify' as ActiveTab,
      label: 'Verify PIN',
      mobileLabel: 'Verify',
      icon: CheckCircle,
      badge: null,
    },
    {
      id: 'bulk' as ActiveTab,
      label: 'Bulk Processor',
      mobileLabel: 'Bulk',
      icon: Layers,
      badge: bulkCount > 0 ? `${bulkCount}` : 'Excel',
    },
    {
      id: 'services' as ActiveTab,
      label: 'KRA Services',
      mobileLabel: 'Services',
      icon: Briefcase,
      badge: '11',
    },
    {
      id: 'history' as ActiveTab,
      label: 'Activity Log',
      mobileLabel: 'History',
      icon: History,
      badge: null,
    },
  ];

  const tabs = isAdmin
    ? [
        ...baseTabs,
        {
          id: 'admin' as ActiveTab,
          label: 'Admin & Setup',
          mobileLabel: 'Admin',
          icon: ShieldCheck,
          badge: null,
        },
      ]
    : baseTabs;

  return (
    <>
      {/* Desktop / Tablet Top Pill Tabs */}
      <nav className="hidden md:block mb-6 overflow-x-auto scrollbar-none">
        <div className="flex p-1.5 gap-1.5 bg-slate-200/80 dark:bg-slate-800/90 rounded-2xl backdrop-blur-sm min-w-max border border-slate-300/40 dark:border-slate-700/50">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                id={`tab-btn-${tab.id}`}
                onClick={() => onChangeTab(tab.id)}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-all shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-white dark:bg-slate-900 text-[#F6821F] shadow-sm font-bold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-white/40 dark:hover:bg-slate-700/40'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-[#F6821F]' : 'text-slate-500 dark:text-slate-400'}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                      isActive
                        ? 'bg-orange-100 dark:bg-orange-950/60 text-[#F6821F]'
                        : 'bg-slate-300 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile Fixed Bottom App Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(0,0,0,0.06)]"
      >
        <div className={`grid h-16 ${isAdmin ? 'grid-cols-6' : 'grid-cols-5'}`}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                id={`mobile-tab-btn-${tab.id}`}
                onClick={() => onChangeTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 relative cursor-pointer transition-colors ${
                  isActive
                    ? 'text-[#F6821F] font-bold'
                    : 'text-slate-500 dark:text-slate-400 font-medium'
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 w-8 h-0.5 rounded-full bg-[#F6821F]" />
                )}
                <div className="relative">
                  <Icon className="w-5 h-5" />
                  {tab.id === 'bulk' && bulkCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 px-1 min-w-[16px] h-4 rounded-full bg-[#F6821F] text-white text-[9px] font-bold flex items-center justify-center">
                      {bulkCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] leading-none">{tab.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
};
