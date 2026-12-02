import React from 'react';
import { TabType } from './NavigationTabs';
import {
  Clock,
  TrendingUp,
  LineChart,
  BarChart3,
  Coins,
  Calculator,
  Phone,
  ArrowRight,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';

interface ComingSoonSectionProps {
  tabType: TabType;
  onSwitchTab: (tab: TabType) => void;
}

interface ToolMeta {
  title: string;
  subtitle: string;
  tagline: string;
  icon: React.ComponentType<{ className?: string }>;
  description: string;
  features: string[];
}

const toolsMeta: Record<'fv' | 'xirr' | 'npv', ToolMeta> = {
  fv: {
    title: 'Investment Future Value Calculator',
    subtitle: 'Compound Growth & Opportunity Cost Engine',
    tagline: 'Multi-Milestone Under-Construction Cash Flow Projections',
    icon: TrendingUp,
    description:
      'This module is undergoing mathematical modeling enhancements to provide advanced multi-stage compounding, inflation-adjusted cost escalations, and automated target XIRR matrix benchmarking.',
    features: [
      'Construction milestone-linked payment schedules',
      'Opportunity cost vs. alternative asset classes (MF, Debt, Equity)',
      'Adjustable inflation deflators & real purchasing power',
      'Target IRR sensitivity matrices per square foot',
    ],
  },
  xirr: {
    title: 'XIRR & Realized Yield Analyzer',
    subtitle: 'Cash Flow Timing & Exit Valuation Model',
    tagline: 'Accurate Internal Rate of Return for Irregular Construction Tranches',
    icon: LineChart,
    description:
      'We are upgrading this tool with custom Newton-Raphson cash flow solvers, sensitivity stress-testing against fluctuating possession timelines, and multi-scenario exit pricing tables.',
    features: [
      'Exact irregular date cash flow ledger modeling',
      'Comparison against CAGR and absolute ROI metrics',
      'Exit scenario matrices (Base, Optimistic, Conservative)',
      'Institutional-grade investor yield summary reports',
    ],
  },
  npv: {
    title: 'Net Present Value (NPV) Decision Tool',
    subtitle: 'Discounted Cash Flow Feasibility & Hurdle Benchmark',
    tagline: 'Time-Value-of-Money Capital Allocation Assessment',
    icon: BarChart3,
    description:
      'This module is being fine-tuned to incorporate weighted average cost of capital (WACC) hurdle calculators, risk-adjusted discount rates, and dynamic profitability indices for real estate developments.',
    features: [
      'Annualized & sub-annual discounted cash flow streams',
      'Configurable cost-of-capital & risk hurdle benchmarks',
      'Viability scorecard & capital allocation verdict',
      'Multi-year present value contribution breakdowns',
    ],
  },
};

export const ComingSoonSection: React.FC<ComingSoonSectionProps> = ({
  tabType,
  onSwitchTab,
}) => {
  const meta =
    tabType === 'fv' || tabType === 'xirr' || tabType === 'npv'
      ? toolsMeta[tabType]
      : toolsMeta.fv;

  const Icon = meta.icon;

  return (
    <div className="max-w-4xl mx-auto space-y-6 py-4 animate-in fade-in duration-200">
      {/* Main Coming Soon Banner Card */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-white rounded-2xl p-6 sm:p-10 shadow-xl border border-slate-700/80 relative overflow-hidden">
        {/* Subtle decorative background glow */}
        <div className="absolute -right-16 -top-16 w-64 h-64 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute -left-16 -bottom-16 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 space-y-6">
          {/* Status Badge */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-semibold">
              <Clock className="w-3.5 h-3.5 animate-pulse" />
              <span>Coming Soon • Under Active Enhancement</span>
            </div>
            <div className="inline-flex items-center space-x-1.5 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Andlay Estates Analytics Suite</span>
            </div>
          </div>

          {/* Heading with Icon */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-3 sm:space-y-0 sm:space-x-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-900/80 border border-emerald-600/80 text-amber-400 flex items-center justify-center shrink-0 shadow-md">
              <Icon className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold font-serif tracking-tight text-white">
                {meta.title}
              </h2>
              <p className="text-sm font-medium text-emerald-300 mt-0.5">
                {meta.subtitle}
              </p>
            </div>
          </div>

          {/* Descriptive text */}
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            {meta.description}
          </p>

          {/* Upcoming Features Grid */}
          <div className="bg-slate-900/80 rounded-xl p-5 border border-slate-700/80 space-y-3">
            <div className="flex items-center space-x-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <Sparkles className="w-4 h-4" />
              <span>Upcoming Capabilities in this Release</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {meta.features.map((feature, idx) => (
                <div key={idx} className="flex items-start space-x-2 text-xs text-slate-300">
                  <span className="text-emerald-400 font-bold mt-0.5">•</span>
                  <span>{feature}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Action Row */}
          <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <button
              id="switch-to-ltcg-btn"
              onClick={() => onSwitchTab('ltgc')}
              className="flex-1 px-4 py-3 bg-amber-400 hover:bg-amber-300 text-slate-950 rounded-xl text-xs sm:text-sm font-bold transition-all shadow-md flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              <span>Open Capital Gains Tax (LTCG) Planner</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              id="switch-to-emi-btn"
              onClick={() => onSwitchTab('emi')}
              className="flex-1 px-4 py-3 bg-emerald-800 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-bold transition-all border border-emerald-600 shadow-md flex items-center justify-center space-x-2 cursor-pointer"
            >
              <Calculator className="w-4 h-4" />
              <span>Open Home Loan EMI Calculator</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Advisory Assistance Contact Box */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="space-y-1 text-center sm:text-left">
          <h4 className="text-sm font-bold text-slate-900">
            Need a customized property investment valuation right now?
          </h4>
          <p className="text-xs text-slate-500">
            Our real estate financial analysts can model complex payment schedules and dual-regime tax positions for your transactions.
          </p>
        </div>
        <div className="flex items-center space-x-2 shrink-0">
          <a
            href="tel:+919910053944"
            className="px-3.5 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors flex items-center space-x-1.5"
          >
            <Phone className="w-3.5 h-3.5 text-emerald-800" />
            <span>+91 99100 53944</span>
          </a>
          <a
            href="https://wa.me/919910053944?text=Hello%20Andlay%20Estates%20team%2C%20I%20would%20like%20financial%20advisory%20assistance%20on%20my%20property%20investment."
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-bold transition-colors flex items-center space-x-1.5"
          >
            <span>WhatsApp Us</span>
          </a>
        </div>
      </div>
    </div>
  );
};
