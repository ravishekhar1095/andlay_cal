import React, { useState, useEffect, useRef } from 'react';
import {
  Coins,
  TrendingUp,
  LineChart,
  BarChart3,
  Calculator,
  Menu,
  X,
  Check,
  ChevronDown,
} from 'lucide-react';

export type TabType = 'ltgc' | 'fv' | 'xirr' | 'npv' | 'emi';

interface NavigationTabsProps {
  activeTab: TabType;
  setActiveTab: (tab: TabType) => void;
}

export const NavigationTabs: React.FC<NavigationTabsProps> = ({ activeTab, setActiveTab }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const tabs = [
    {
      id: 'ltgc' as TabType,
      label: 'Long Capital Gains Tax',
      shortLabel: 'LTCG Tax',
      tagline: 'Section 54 & Budget 2024 Dual-Regime',
      icon: Coins,
      isComingSoon: false,
    },
    {
      id: 'fv' as TabType,
      label: 'Investment Future Value',
      shortLabel: 'Future Value',
      tagline: 'Compounding & Opportunity Cost Model',
      icon: TrendingUp,
      isComingSoon: false,
    },
    {
      id: 'xirr' as TabType,
      label: 'XIRR',
      shortLabel: 'XIRR Calculator',
      tagline: 'Cash Flow Timing & Exit Yield',
      icon: LineChart,
      isComingSoon: false,
    },
    {
      id: 'npv' as TabType,
      label: 'Net Present Value',
      shortLabel: 'NPV Calculator',
      tagline: 'Discounted Cash Flow Feasibility',
      icon: BarChart3,
      isComingSoon: true,
    },
    {
      id: 'emi' as TabType,
      label: 'Equated Monthly Installment',
      shortLabel: 'EMI Calculator',
      tagline: 'Mortgage Repayment & Amortization Plan',
      icon: Calculator,
      isComingSoon: false,
    },
  ];

  const currentTab = tabs.find((t) => t.id === activeTab) || tabs[0];
  const CurrentIcon = currentTab.icon;

  // Close menu on click outside or escape key
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMobileMenuOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    }
    if (mobileMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const handleSelectTab = (tabId: TabType) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <div ref={menuRef} className="bg-slate-900 text-white border-b border-slate-800 shadow-md sticky top-16 z-40">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        {/* DESKTOP VIEW: Horizontal Tab Bar */}
        <nav className="hidden md:flex space-x-2 py-2 overflow-x-auto scrollbar-none" aria-label="Desktop Navigation Tabs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-btn-${tab.id}`}
                onClick={() => handleSelectTab(tab.id)}
                className={`flex items-center space-x-2 px-3.5 py-2.5 rounded-lg text-xs lg:text-sm font-semibold whitespace-nowrap transition-all duration-150 ${
                  isActive
                    ? 'bg-emerald-800 text-amber-300 shadow-inner border border-emerald-600'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-400' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
                {tab.isComingSoon && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                    isActive
                      ? 'bg-amber-400/20 text-amber-300 border border-amber-400/40'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}>
                    Coming Soon
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* MOBILE VIEW: Active Tool Left + Hamburger Menu Right */}
        <div className="md:hidden flex items-center justify-between py-2.5 min-h-[52px]">
          {/* Active Tool on Left */}
          <button
            id="mobile-active-tool-badge"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="flex items-center space-x-2.5 text-left focus:outline-none group active:opacity-80 py-1"
            aria-label="Toggle financial tools menu"
          >
            <div className="w-8 h-8 rounded-lg bg-emerald-800/90 border border-emerald-600/70 flex items-center justify-center text-amber-400 shrink-0 shadow-xs">
              <CurrentIcon className="w-4 h-4" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center space-x-1.5">
                <span className="text-xs font-bold text-white group-hover:text-amber-300 transition-colors line-clamp-1">
                  {currentTab.label}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
                    mobileMenuOpen ? 'rotate-180 text-amber-400' : ''
                  }`}
                />
              </div>
              <span className="text-[10px] text-emerald-400 font-medium tracking-tight">
                {currentTab.tagline}
              </span>
            </div>
          </button>

          {/* Hamburger Menu on Right */}
          <button
            id="mobile-hamburger-btn"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label="Open financial tools menu"
            className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all shrink-0 min-w-[44px] min-h-[44px] ${
              mobileMenuOpen
                ? 'bg-emerald-800 text-amber-300 border border-emerald-600'
                : 'text-slate-300 hover:text-white hover:bg-slate-800 bg-slate-800/50 border border-slate-700/60'
            }`}
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" />
            ) : (
              <Menu className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>

      {/* MOBILE EXPANDABLE MENU (All 5 Tools) */}
      {mobileMenuOpen && (
        <div
          id="mobile-dropdown-menu"
          className="md:hidden border-t border-slate-800 bg-slate-900/98 backdrop-blur-md shadow-2xl overflow-hidden transition-all duration-200"
        >
          <div className="px-3 pt-2.5 pb-4 space-y-1.5 animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 border-b border-slate-800/80">
              <span>Financial Advisory Tools (5)</span>
              <span className="text-amber-400 font-normal normal-case">Select a tool</span>
            </div>

            <div className="space-y-1 pt-1">
              {tabs.map((tab, idx) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    id={`mobile-menu-item-${tab.id}`}
                    onClick={() => handleSelectTab(tab.id)}
                    className={`w-full flex items-center justify-between p-2.5 rounded-xl text-left transition-all ${
                      isActive
                        ? 'bg-emerald-800/90 text-white border border-emerald-600/80 shadow-xs'
                        : 'text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-emerald-950 text-amber-400 border border-emerald-700/80'
                            : 'bg-slate-800 text-slate-400 border border-slate-700/50'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <span className={`text-xs font-semibold ${isActive ? 'text-amber-300' : 'text-white'}`}>
                            {tab.label}
                          </span>
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-slate-800/80 text-slate-400 font-mono">
                            0{idx + 1}
                          </span>
                          {tab.isComingSoon && (
                            <span className="text-[9px] px-1.5 py-0.2 rounded bg-amber-400/20 text-amber-300 font-semibold border border-amber-400/30">
                              Coming Soon
                            </span>
                          )}
                        </div>
                        <p className={`text-[10px] mt-0.5 ${isActive ? 'text-emerald-200' : 'text-slate-400'}`}>
                          {tab.tagline}
                        </p>
                      </div>
                    </div>

                    {isActive ? (
                      <div className="w-6 h-6 rounded-full bg-amber-400/20 text-amber-300 flex items-center justify-center shrink-0">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-500 font-medium">Switch</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
