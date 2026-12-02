import React, { useState, useMemo } from 'react';
import { Plus, Trash2, BarChart3, CheckCircle2, AlertTriangle, HelpCircle, ArrowRight, Calculator, RotateCcw, Download } from 'lucide-react';
import { CashFlowRow } from '../types';
import { formatIndianCurrency, formatLakhStr } from '../utils/formatters';
import { generateNPVPDF } from './PDFReport';
import { LeadModal } from './LeadModal';

export const NPVCalculator: React.FC = () => {
  const [initialInvestment, setInitialInvestment] = useState<number | ''>(5000000);
  const [discountRate, setDiscountRate] = useState<number | ''>(10); // % p.a.
  const [cashFlows, setCashFlows] = useState<CashFlowRow[]>([
    { id: '1', year: 1, inflow: 1500000 },
    { id: '2', year: 2, inflow: 2000000 },
    { id: '3', year: 3, inflow: 3000000 },
  ]);

  const [calcKey, setCalcKey] = useState<number>(0);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState<boolean>(false);

  const handleCalculate = () => {
    setCalcKey((prev) => prev + 1);
  };

  const handleReset = () => {
    setInitialInvestment('');
    setDiscountRate('');
    setCashFlows([
      { id: '1', year: 1, inflow: '' as any },
      { id: '2', year: 2, inflow: '' as any },
      { id: '3', year: 3, inflow: '' as any },
    ]);
    setCalcKey((prev) => prev + 1);
  };

  const handleAddRow = () => {
    const nextYear = cashFlows.length + 1;
    setCashFlows([
      ...cashFlows,
      { id: Date.now().toString(), year: nextYear, inflow: '' as any },
    ]);
  };

  const handleRemoveRow = (id: string) => {
    if (cashFlows.length <= 1) {
      alert('Minimum one prospective cashflow row required.');
      return;
    }
    const updated = cashFlows.filter((cf) => cf.id !== id);
    // Re-index year labels
    setCashFlows(updated.map((row, idx) => ({ ...row, year: idx + 1 })));
  };

  const handleInflowChange = (id: string, val: number | '') => {
    setCashFlows(
      cashFlows.map((row) => (row.id === id ? { ...row, inflow: val as any } : row))
    );
  };

  // Compute NPV
  const calculatedResult = useMemo(() => {
    const initInv = Number(initialInvestment) || 0;
    const disc = Number(discountRate) || 0;
    if (initInv <= 0 || disc <= 0) {
      return null;
    }

    const rateDec = disc / 100;
    let totalPVInflows = 0;
    let hasValidInflow = false;

    const rowDetails = cashFlows.map((cf) => {
      const inflowNum = Number(cf.inflow) || 0;
      if (inflowNum > 0) hasValidInflow = true;
      const pv = inflowNum / Math.pow(1 + rateDec, cf.year);
      totalPVInflows += pv;
      return {
        ...cf,
        inflow: inflowNum,
        pv,
      };
    });

    if (!hasValidInflow) return null;

    const absoluteNPV = totalPVInflows - initInv;

    let verdictType: 'positive' | 'negative' | 'zero' = 'zero';
    if (absoluteNPV > 0.01) verdictType = 'positive';
    else if (absoluteNPV < -0.01) verdictType = 'negative';

    return {
      initialInvestment: initInv,
      discountRate: disc,
      totalPVInflows,
      absoluteNPV,
      verdictType,
      rowDetails,
    };
  }, [initialInvestment, discountRate, cashFlows, calcKey]);

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <div className="bg-emerald-950 text-white p-6 rounded-2xl shadow-lg border border-emerald-800">
        <p className="text-amber-400 font-semibold text-xs tracking-wider uppercase mb-1">
          Andlay Estates Advisory
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white">
          Real Estate - Net Present Value (NPV) Calculator
        </h1>
        <p className="text-emerald-200 text-xs sm:text-sm mt-2 max-w-3xl leading-relaxed">
          Evaluate overall project financial viability by discounting future cash inflow streams back to present value using your hurdle rate / cost of capital.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* INPUTS PANEL */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              Capital Outflow & Discount Hurdle Rate
            </h2>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Initial Capital Outflow / Investment (₹)
                </label>
                <input
                  type="number"
                  value={initialInvestment === '' ? '' : initialInvestment}
                  onChange={(e) => setInitialInvestment(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 font-bold"
                  placeholder="e.g. 50,00,000"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Discount Rate / Hurdle Cost (% p.a.)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={discountRate === '' ? '' : discountRate}
                  onChange={(e) => setDiscountRate(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 font-bold"
                  placeholder="e.g. 10"
                />
              </div>
            </div>

            {/* Inflows Section */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900">
                  Expected Chronological Cash Inflows (₹)
                </h3>
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="text-xs text-emerald-800 hover:text-emerald-900 font-bold flex items-center space-x-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Year</span>
                </button>
              </div>

              <div className="space-y-2">
                {cashFlows.map((row) => (
                  <div key={row.id} className="flex items-center space-x-2 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                    <span className="w-16 font-bold text-xs text-slate-700 shrink-0">
                      Year {row.year}
                    </span>
                    <input
                      type="number"
                      value={row.inflow === '' ? '' : row.inflow}
                      onChange={(e) => handleInflowChange(row.id, e.target.value === '' ? '' : Number(e.target.value))}
                      placeholder="e.g. 15,00,000"
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white font-semibold"
                    />
                    {cashFlows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(row.id)}
                        className="text-slate-400 hover:text-red-600 p-1 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCalculate}
                  className="w-full py-2.5 bg-emerald-900 text-amber-300 hover:bg-emerald-950 font-bold rounded-lg shadow-md transition-all flex items-center justify-center space-x-2 text-xs sm:text-sm"
                >
                  <Calculator className="w-4 h-4" />
                  <span>Calculate NPV</span>
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg border border-slate-300 transition-all flex items-center justify-center space-x-2 text-xs sm:text-sm"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Reset Form</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* RESULTS & VERDICT PANEL */}
        <div className="lg:col-span-7 space-y-6">
          {!calculatedResult && (
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-8 text-center space-y-3">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
                <Calculator className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">No Calculation Performed</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Enter initial investment outflow, discount hurdle rate, and expected cash inflows on the left, then click <strong>Calculate NPV</strong>.
              </p>
            </div>
          )}
          {calculatedResult && (
            <>
              {/* Export PDF Action Bar */}
              <div className="bg-gradient-to-r from-emerald-950 to-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-md border border-emerald-800">
                <div>
                  <h3 className="text-sm font-bold text-white">Net Present Value (NPV) Analysis</h3>
                  <p className="text-xs text-emerald-200">
                    Discounted at {calculatedResult.discountRate}% p.a. | Initial Outflow {formatIndianCurrency(calculatedResult.initialInvestment)}
                  </p>
                </div>
                <button
                  type="button"
                  id="npv-download-pdf-btn"
                  onClick={() => {
                    if (calculatedResult) {
                      setIsLeadModalOpen(true);
                    }
                  }}
                  className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center space-x-1.5 shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Report (PDF)</span>
                </button>
              </div>

              {/* Primary Scorecard Card */}
              <div className="bg-emerald-950 text-white rounded-2xl p-6 shadow-md border border-emerald-800 space-y-3">
                <p className="text-xs font-bold uppercase text-amber-400 tracking-wider">
                  Net Present Value (NPV)
                </p>
                <div className="flex items-baseline space-x-3">
                  <span className="text-3xl sm:text-4xl font-extrabold font-serif text-white">
                    {formatIndianCurrency(calculatedResult.absoluteNPV)}
                  </span>
                  <span className="text-sm text-emerald-200 font-medium">
                    {formatLakhStr(calculatedResult.absoluteNPV)}
                  </span>
                </div>
                <p className="text-xs text-emerald-300">
                  Discounted at {calculatedResult.discountRate}% p.a. hurdle rate
                </p>
              </div>

              {/* Status Verdict Box */}
              <div
                className={`p-5 rounded-xl border ${
                  calculatedResult.verdictType === 'positive'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : calculatedResult.verdictType === 'negative'
                    ? 'bg-red-50 border-red-300 text-red-950'
                    : 'bg-amber-50 border-amber-300 text-amber-950'
                }`}
              >
                <div className="flex items-start space-x-3">
                  {calculatedResult.verdictType === 'positive' ? (
                    <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                  ) : calculatedResult.verdictType === 'negative' ? (
                    <AlertTriangle className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
                  ) : (
                    <HelpCircle className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
                  )}
                  <div className="space-y-1">
                    <h3 className="font-bold text-sm uppercase tracking-wide">
                      {calculatedResult.verdictType === 'positive'
                        ? 'VIABLE INVESTMENT (Positive NPV)'
                        : calculatedResult.verdictType === 'negative'
                        ? 'UNVIABLE INVESTMENT (Negative NPV)'
                        : 'BREAK-EVEN CONFIGURATION (Zero NPV)'}
                    </h3>
                    <p className="text-xs leading-relaxed opacity-90">
                      {calculatedResult.verdictType === 'positive'
                        ? 'This opportunity clears your hurdle rate and adds surplus present worth to capital reserves. Proceeding with project investment is recommended.'
                        : calculatedResult.verdictType === 'negative'
                        ? 'The projected cash returns fail to clear the targeted cost of capital. Proceeding with this structure destroys overall asset value.'
                        : 'The venture returns exact structural par alignment matching your preferred capital timeline demands.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Capital Breakdown Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] uppercase text-slate-500 font-semibold">Initial Outflow</p>
                  <p className="text-lg font-bold text-slate-900">
                    {formatIndianCurrency(calculatedResult.initialInvestment)}
                  </p>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] uppercase text-slate-500 font-semibold">PV of Inflows</p>
                  <p className="text-lg font-bold text-emerald-800">
                    {formatIndianCurrency(calculatedResult.totalPVInflows)}
                  </p>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] uppercase text-slate-500 font-semibold">Surplus Value</p>
                  <p className="text-lg font-bold text-amber-600">
                    {formatIndianCurrency(Math.max(0, calculatedResult.absoluteNPV))}
                  </p>
                </div>
              </div>

              {/* Year by Year Discounting Ledger */}
              <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider">
                  Chronological Present Value Discounting Ledger
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 font-bold text-slate-800 border-b border-slate-200">
                      <tr>
                        <th className="p-3">Timeline Step</th>
                        <th className="p-3 text-right">Expected Inflow (₹)</th>
                        <th className="p-3 text-right">Present Value (PV)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {calculatedResult.rowDetails.map((row) => (
                        <tr key={row.id}>
                          <td className="p-3 font-semibold text-slate-900">Year {row.year}</td>
                          <td className="p-3 text-right font-medium">{formatIndianCurrency(row.inflow)}</td>
                          <td className="p-3 text-right font-bold text-emerald-800">
                            {formatIndianCurrency(row.pv)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Lead Capture Modal for PDF Download */}
      {calculatedResult && (
        <LeadModal
          isOpen={isLeadModalOpen}
          onClose={() => setIsLeadModalOpen(false)}
          toolName="Net Present Value (NPV) Analysis"
          toolSubtitle="Discounted Cash Flow (DCF) Valuation Report"
          summaryDetails={{
            'Initial Outflow (Year 0)': formatIndianCurrency(calculatedResult.initialInvestment),
            'Discount Rate': `${calculatedResult.discountRate}% p.a.`,
            'Total Present Value (PV)': formatIndianCurrency(calculatedResult.totalPVInflows),
            'Net Present Value (NPV)': formatIndianCurrency(calculatedResult.absoluteNPV),
            'Investment Viability': calculatedResult.verdictType === 'positive' ? 'VIABLE (Positive NPV)' : 'NON-VIABLE (Negative NPV)',
          }}
          onConfirmDownload={(leadInfo) => {
            return generateNPVPDF(
              {
                initialInvestment: calculatedResult.initialInvestment,
                discountRate: calculatedResult.discountRate,
                cashFlows,
                result: calculatedResult,
              },
              leadInfo
            );
          }}
        />
      )}
    </div>
  );
};
