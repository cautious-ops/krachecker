import React from 'react';
import { CreditCard, CheckCircle, MapPin, Layers, History, Code2 } from 'lucide-react';

export type ActiveTab = 'id-lookup' | 'pin-verify' | 'station-locator' | 'bulk' | 'history' | 'docs';

interface TabNavigationProps {
  activeTab: ActiveTab;
  onChangeTab: (tab: ActiveTab) => void;
  bulkCount?: number;
}

export const TabNavigation: React.FC<TabNavigationProps> = ({
  activeTab,
  onChangeTab,
  bulkCount = 0,
}) => {
  const tabs = [
    {
      id: 'id-lookup' as ActiveTab,
      label: 'ID to PIN',
      icon: CreditCard,
      badge: null,
    },
    {
      id: 'pin-verify' as ActiveTab,
      label: 'Verify PIN',
      icon: CheckCircle,
      badge: null,
    },
    {
      id: 'station-locator' as ActiveTab,
      label: 'Tax Service Area',
      icon: MapPin,
      badge: null,
    },
    {
      id: 'bulk' as ActiveTab,
      label: 'Bulk Processor',
      icon: Layers,
      badge: bulkCount > 0 ? `${bulkCount}` : 'Excel',
    },
    {
      id: 'history' as ActiveTab,
      label: 'Activity Log',
      icon: History,
      badge: null,
    },
    {
      id: 'docs' as ActiveTab,
      label: 'API & Setup',
      icon: Code2,
      badge: null,
    },
  ];

  return (
    <nav className="mb-6 overflow-x-auto scrollbar-none">
      <div className="flex p-1.5 gap-1.5 bg-slate-200/80 dark:bg-slate-800/90 rounded-2xl backdrop-blur-sm min-w-max border border-slate-300/40 dark:border-slate-700/50">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;

          return (
            <button
              key={tab.id}
              id={`tab-btn-${tab.id}`}
              onClick={() => onChangeTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all shrink-0 cursor-pointer ${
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
  );
};
