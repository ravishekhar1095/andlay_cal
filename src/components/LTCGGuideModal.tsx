import React, { useState } from 'react';
import {
  X,
  BookOpen,
  CheckCircle2,
  Calendar,
  Percent,
  ShieldCheck,
  Building,
  HelpCircle,
  FileText,
  AlertTriangle,
  Lightbulb,
  ArrowRight,
  TrendingDown,
} from 'lucide-react';

interface LTCGGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LTCGGuideModal: React.FC<LTCGGuideModalProps> = ({ isOpen, onClose }) => {
  const [activeSection, setActiveSection] = useState<
    'quickstart' | 'regimes' | 'exemptions' | 'example' | 'faqs'
  >('quickstart');

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-900 text-white p-5 sm:p-6 flex items-start justify-between border-b border-emerald-800 shrink-0">
          <div className="space-y-1">
            <div className="inline-flex items-center space-x-1.5 text-xs font-semibold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2.5 py-0.5 rounded-full border border-amber-400/20">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Comprehensive User Manual</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold font-serif text-white">
              How to Use the Capital Gains (LTCG) Planner
            </h2>
            <p className="text-xs sm:text-sm text-emerald-200 max-w-2xl">
              Step-by-step guidance for calculating capital gains, evaluating Budget 2024 dual regimes, and legally maximizing exemptions under Section 54 & 54EC.
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors shrink-0 ml-3"
            aria-label="Close Guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="bg-slate-100 px-5 border-b border-slate-200 flex space-x-1 overflow-x-auto shrink-0 py-2 scrollbar-none">
          {[
            { id: 'quickstart', label: '1. Quick Start Guide', icon: CheckCircle2 },
            { id: 'regimes', label: '2. Old vs New Regime Rules', icon: Percent },
            { id: 'exemptions', label: '3. Section 54 & 54EC Planning', icon: ShieldCheck },
            { id: 'example', label: '4. Case Study & Formulas', icon: FileText },
            { id: 'faqs', label: '5. Key FAQs & Warnings', icon: HelpCircle },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSection === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSection(tab.id as any)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-all flex items-center space-x-1.5 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-white text-emerald-950 shadow-xs border border-slate-200 font-bold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-700' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-6 overflow-y-auto space-y-6 text-slate-700 text-xs sm:text-sm leading-relaxed">
          {/* SECTION 1: QUICK START */}
          {activeSection === 'quickstart' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-emerald-950 space-y-1">
                <h3 className="font-bold text-sm flex items-center space-x-2">
                  <Lightbulb className="w-4 h-4 text-emerald-700" />
                  <span>Overview & Primary Purpose</span>
                </h3>
                <p className="text-xs text-emerald-800">
                  This tool calculates the taxable long-term capital gain on sale of residential and commercial immovable properties. It compares tax liabilities under both the <strong>Old Regime (20% with indexation)</strong> and the <strong>New Regime (12.5% without indexation)</strong> enacted under Union Budget 2024, and factors in statutory reinvestment exemptions.
                </p>
              </div>

              <div className="space-y-4">
                <h4 className="text-sm font-bold text-slate-900 uppercase tracking-wider">
                  Step-by-Step Instructions
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-2">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-full bg-emerald-900 text-amber-300 font-bold text-xs flex items-center justify-center">
                        A
                      </span>
                      <h5 className="font-bold text-slate-900 text-xs">Step 1: Property & Dates</h5>
                    </div>
                    <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                      <li>
                        <strong>Purchase Price:</strong> Enter the original registered purchase value or stamp duty value paid.
                      </li>
                      <li>
                        <strong>Sale Price:</strong> Total gross sale consideration agreed in the conveyance deed.
                      </li>
                      <li>
                        <strong>Purchase Date:</strong> Date of acquisition/possession deed.
                      </li>
                      <li>
                        <strong>Sale Date:</strong> Date of sale agreement or projected future transfer date.
                      </li>
                    </ul>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-2">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-full bg-emerald-900 text-amber-300 font-bold text-xs flex items-center justify-center">
                        B
                      </span>
                      <h5 className="font-bold text-slate-900 text-xs">Step 2: Transfer Expenses</h5>
                    </div>
                    <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                      <li>
                        <strong>Brokerage & Commission:</strong> Fee paid to agents or listing platforms.
                      </li>
                      <li>
                        <strong>Legal & Documentation:</strong> Attorney fees, drafting charges, or title verification.
                      </li>
                      <li>
                        <strong>Advertising & Other:</strong> Marketing costs directly incurred to execute the sale.
                      </li>
                      <li>These expenses are fully deducted from the gross sale price under both tax regimes.</li>
                    </ul>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-2">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-full bg-emerald-900 text-amber-300 font-bold text-xs flex items-center justify-center">
                        C
                      </span>
                      <h5 className="font-bold text-slate-900 text-xs">Step 3: Improvement Costs</h5>
                    </div>
                    <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                      <li>
                        Add historical capital improvements (e.g. floor addition, major renovation, boundary wall).
                      </li>
                      <li>Specify the year of improvement to apply the correct historical CII inflation factor.</li>
                      <li>Routine maintenance and repairs are not eligible capital improvements.</li>
                    </ul>
                  </div>

                  <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-2">
                    <div className="flex items-center space-x-2">
                      <span className="w-6 h-6 rounded-full bg-emerald-900 text-amber-300 font-bold text-xs flex items-center justify-center">
                        D
                      </span>
                      <h5 className="font-bold text-slate-900 text-xs">Step 4: Exemption Planning</h5>
                    </div>
                    <ul className="text-xs text-slate-600 space-y-1.5 list-disc list-inside">
                      <li>
                        <strong>Section 54:</strong> Capital gain reinvested in a new residential house (capped at ₹10 Cr).
                      </li>
                      <li>
                        <strong>Section 54EC:</strong> Capital gain invested in 5-year capital gains bonds (REC, PFC, NHAI, IRFC - capped at ₹50 Lakhs).
                      </li>
                      <li>The calculator updates the net taxable capital gain and final tax savings in real time.</li>
                    </ul>
                  </div>
                </div>

                {/* Calculation Trigger */}
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <p className="font-bold text-amber-950">Ready to compute?</p>
                    <p className="text-amber-800">
                      Click the green <strong>"Calculate LTCG"</strong> button at the bottom of the form to generate the comparison matrix, CAGR yields, and printable PDF audit report.
                    </p>
                  </div>
                  <button
                    onClick={onClose}
                    className="px-3 py-1.5 bg-emerald-900 text-white rounded-lg font-bold hover:bg-emerald-800 shrink-0 ml-3"
                  >
                    Go to Form
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 2: REGIMES */}
          {activeSection === 'regimes' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <div className="space-y-2">
                <h3 className="font-bold text-sm text-slate-900">
                  Budget 2024 Dual-Tax Framework for Real Estate
                </h3>
                <p className="text-xs text-slate-600">
                  Finance Act (No. 2) 2024 rationalized capital gains tax rates for immovable property. The government introduced an important grandfathering relaxation for resident individuals and HUFs.
                </p>
              </div>

              {/* Matrix Table */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-900 text-white">
                      <th className="p-3 font-semibold">Parameter</th>
                      <th className="p-3 font-semibold text-emerald-300">Properties Acquired BEFORE 23 July 2024</th>
                      <th className="p-3 font-semibold text-amber-300">Properties Acquired AFTER 22 July 2024</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">Tax Options Available</td>
                      <td className="p-3 text-slate-700 font-medium bg-emerald-50/40">
                        <strong>Dual-Regime Choice:</strong> Taxpayer can pick between 20% (with indexation) or 12.5% (flat), whichever results in lower tax.
                      </td>
                      <td className="p-3 text-slate-700 font-medium bg-amber-50/40">
                        <strong>Single Mandatory Regime:</strong> 12.5% flat tax without indexation benefit.
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">Indexation Benefit (CII)</td>
                      <td className="p-3 text-emerald-800 font-semibold bg-emerald-50/40">
                        Available under Old Regime option
                      </td>
                      <td className="p-3 text-red-700 font-semibold bg-amber-50/40">
                        Not Available
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">Statutory Tax Rate</td>
                      <td className="p-3 bg-emerald-50/40">
                        20% (Old) or 12.5% (New) + Surcharge + 4% Cess
                      </td>
                      <td className="p-3 bg-amber-50/40">
                        12.5% Flat + Surcharge + 4% Cess
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">Future Sale Date Support</td>
                      <td className="p-3 bg-emerald-50/40 text-slate-600">
                        Restricted up to Today (actual historical execution)
                      </td>
                      <td className="p-3 bg-amber-50/40 text-emerald-800 font-bold">
                        Future dates allowed (projecting upcoming capital gains)
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-semibold text-slate-900">Minimum Holding Period</td>
                      <td className="p-3 bg-emerald-50/40">24 months for Long Term (LTCG)</td>
                      <td className="p-3 bg-amber-50/40">24 months for Long Term (LTCG)</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Rule of thumb */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
                <h4 className="font-bold text-xs text-slate-900 uppercase tracking-wider flex items-center space-x-1.5">
                  <Lightbulb className="w-4 h-4 text-amber-500" />
                  <span>Rule of Thumb: When is Old Regime better vs New Regime?</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-emerald-100/50 border border-emerald-200 text-emerald-950">
                    <p className="font-bold mb-1">Old Regime (20% with Indexation) wins when:</p>
                    <p className="text-slate-600">
                      The property was held for a long duration (10+ years) and capital appreciation was modest or moderate (below 8–9% CAGR). Here, CII indexation inflates your cost basis significantly, shrinking the taxable gain to near zero.
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-amber-100/50 border border-amber-200 text-amber-950">
                    <p className="font-bold mb-1">New Regime (12.5% Flat) wins when:</p>
                    <p className="text-slate-600">
                      The property had massive rapid appreciation (e.g. 15%+ CAGR in 3–5 years). The 7.5% lower tax rate (12.5% vs 20%) outweighs the inflation adjustment.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 3: EXEMPTIONS */}
          {activeSection === 'exemptions' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <div className="space-y-1">
                <h3 className="font-bold text-sm text-slate-900">
                  Tax Exemption Framework: Sections 54 & 54EC
                </h3>
                <p className="text-xs text-slate-600">
                  You can legally bring your LTCG tax liability down to ZERO by strategically utilizing Income Tax Act exemptions.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Sec 54 */}
                <div className="bg-white p-4 rounded-xl border border-emerald-300 shadow-xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div className="flex items-center space-x-2">
                      <Building className="w-4 h-4 text-emerald-800" />
                      <h4 className="font-bold text-slate-900 text-sm">Section 54 (New House)</h4>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                      Cap: ₹10 Crore
                    </span>
                  </div>

                  <ul className="text-xs text-slate-600 space-y-2">
                    <li>
                      <strong>Asset Sold:</strong> Must be a residential house property held for &gt; 24 months.
                    </li>
                    <li>
                      <strong>Asset Purchased:</strong> One residential house property in India (or two houses if LTCG ≤ ₹2 Crore, once in a lifetime).
                    </li>
                    <li>
                      <strong>Purchase Timeline:</strong> Within <strong>1 year before</strong> or <strong>2 years after</strong> the date of sale transfer.
                    </li>
                    <li>
                      <strong>Construction Timeline:</strong> Must complete construction within <strong>3 years</strong> of sale date.
                    </li>
                    <li>
                      <strong>Lock-in Period:</strong> The new house property cannot be sold for <strong>3 years</strong> from acquisition date.
                    </li>
                    <li>
                      <strong>Capital Gains Account Scheme (CGAS):</strong> If the new property is not acquired before filing the tax return (due date July 31), the unutilized amount must be deposited in a scheduled bank CGAS account.
                    </li>
                  </ul>
                </div>

                {/* Sec 54EC */}
                <div className="bg-white p-4 rounded-xl border border-amber-300 shadow-xs space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div className="flex items-center space-x-2">
                      <ShieldCheck className="w-4 h-4 text-amber-700" />
                      <h4 className="font-bold text-slate-900 text-sm">Section 54EC (Capital Gain Bonds)</h4>
                    </div>
                    <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">
                      Cap: ₹50 Lakhs
                    </span>
                  </div>

                  <ul className="text-xs text-slate-600 space-y-2">
                    <li>
                      <strong>Eligible Assets:</strong> Long-term land, building, or both.
                    </li>
                    <li>
                      <strong>Permitted Bonds:</strong> Specifically notified 5-year bonds issued by <strong>REC, PFC, NHAI, or IRFC</strong>.
                    </li>
                    <li>
                      <strong>Investment Deadline:</strong> Must invest within <strong>6 months</strong> from the date of property transfer (strictly enforced).
                    </li>
                    <li>
                      <strong>Statutory Ceiling:</strong> Maximum exemption is <strong>₹50 Lakhs per financial year</strong> per taxpayer.
                    </li>
                    <li>
                      <strong>Lock-in Period:</strong> <strong>5 years</strong> (cannot be transferred, pledged, or borrowed against).
                    </li>
                    <li>
                      <strong>Interest:</strong> Fixed annual coupon interest (currently ~5.25% p.a.), which is taxable under 'Income from Other Sources'.
                    </li>
                  </ul>
                </div>
              </div>

              {/* Stacking Rule */}
              <div className="p-3.5 bg-slate-900 text-white rounded-xl space-y-1.5 text-xs">
                <p className="font-bold text-amber-400 flex items-center space-x-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Can You Claim Both Section 54 AND 54EC Simultaneously?</span>
                </p>
                <p className="text-slate-300">
                  <strong>YES.</strong> You can invest part of your long-term capital gain in a new house under Section 54 (up to ₹10 Crore) and the remainder in 54EC bonds (up to ₹50 Lakhs) to wipe out the remaining taxable gain completely. The calculator models this stacking sequence automatically.
                </p>
              </div>
            </div>
          )}

          {/* SECTION 4: EXAMPLE & FORMULAS */}
          {activeSection === 'example' && (
            <div className="space-y-5 animate-in fade-in duration-150">
              <div className="space-y-1">
                <h3 className="font-bold text-sm text-slate-900">
                  Mathematical Formulas & Numerical Example
                </h3>
                <p className="text-xs text-slate-600">
                  Inspect the exact underlying formulas used by the calculator.
                </p>
              </div>

              {/* Formulas */}
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3 text-xs font-mono">
                <div>
                  <span className="text-slate-500 block">1. Net Sale Consideration</span>
                  <span className="font-bold text-slate-900">
                    Net Consideration = Full Sale Price − Transfer Expenses (Brokerage + Legal)
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">2. Indexed Cost of Acquisition (Old Regime)</span>
                  <span className="font-bold text-slate-900">
                    Indexed Cost = Purchase Price × (CII of Sale Year / CII of Purchase Year)
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">3. Capital Gains</span>
                  <span className="font-bold text-slate-900">
                    Old LTCG = Net Consideration − (Indexed Cost + Indexed Improvements)<br />
                    New LTCG = Net Consideration − (Purchase Price + Improvement Costs)
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">4. Total Tax Liability</span>
                  <span className="font-bold text-slate-900">
                    Base Tax = Net Taxable Gain × (20% or 12.5%)<br />
                    Total Tax = (Base Tax + Surcharge) × 1.04 (Health & Education Cess)
                  </span>
                </div>
              </div>

              {/* Concrete Illustration */}
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                  Live Illustration Case: Gurugram Apartment
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-slate-500 block text-[10px]">Purchase (2012)</span>
                    <span className="font-bold text-slate-800">₹40,00,000</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-slate-500 block text-[10px]">Sale (2024)</span>
                    <span className="font-bold text-slate-800">₹1,10,00,000</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-slate-500 block text-[10px]">Brokerage</span>
                    <span className="font-bold text-slate-800">₹1,00,000</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-slate-500 block text-[10px]">CII Factor</span>
                    <span className="font-bold text-slate-800">363 / 200 = 1.815</span>
                  </div>
                </div>

                <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-lg text-xs space-y-1.5 text-emerald-950">
                  <div className="flex justify-between">
                    <span>Indexed Cost Basis:</span>
                    <span className="font-bold">₹40L × 1.815 = ₹72,60,000</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Old Regime Tax (20% + Cess on ₹36.4L):</span>
                    <span className="font-bold text-slate-800">₹7,57,120</span>
                  </div>
                  <div className="flex justify-between">
                    <span>New Regime Tax (12.5% + Cess on ₹69L):</span>
                    <span className="font-bold text-slate-800">₹8,97,000</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-emerald-300 font-bold text-emerald-900">
                    <span>Recommendation Outcome:</span>
                    <span>Old Regime saves ₹1,39,880 in tax</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SECTION 5: FAQS */}
          {activeSection === 'faqs' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <h3 className="font-bold text-sm text-slate-900">
                Frequently Asked Questions & Expert Guidance
              </h3>

              <div className="space-y-3">
                <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <h4 className="font-bold text-slate-900 text-xs">
                    Q: What if holding period is less than 24 months?
                  </h4>
                  <p className="text-xs text-slate-600">
                    If sold within 24 months of purchase, the gain is categorized as <strong>Short Term Capital Gain (STCG)</strong>. It gets added to your total annual taxable income and is taxed according to your individual income tax slab rates (which can go up to 30% + surcharge + cess). Neither indexation nor Sections 54/54EC exemptions apply.
                  </p>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <h4 className="font-bold text-slate-900 text-xs">
                    Q: Why does the calculator allow future sale dates for purchases after 22 July 2024?
                  </h4>
                  <p className="text-xs text-slate-600">
                    Under Finance Act 2024, properties purchased on or after 23rd July 2024 strictly follow the flat 12.5% rate without indexation. Because indexation rates do not need to be published for future years to calculate flat tax, investors and developers can project their upcoming sale taxes years in advance (e.g. 2026, 2027, 2028).
                  </p>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <h4 className="font-bold text-slate-900 text-xs">
                    Q: How is TDS (Tax Deducted at Source) handled on sale of property?
                  </h4>
                  <p className="text-xs text-slate-600">
                    Under Section 194-IA, the buyer must deduct <strong>1% TDS</strong> if the sale price exceeds ₹50 Lakhs. This 1% is credited against your total capital gains tax liability when you file your ITR.
                  </p>
                </div>

                <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <h4 className="font-bold text-slate-900 text-xs">
                    Q: How do I export or save this calculation?
                  </h4>
                  <p className="text-xs text-slate-600">
                    Click the <strong>"Export PDF Report"</strong> button on the top right of the calculation scorecards. It generates a branded, printable, multi-page audit report with all legal citations and breakdown tables.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-slate-100 p-4 px-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] text-slate-500 text-center sm:text-left">
            Need bespoke tax advice? Consult an Andlay Estates advisor at <strong>+91 99100 53944</strong>
          </p>
          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Close Guide
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
