import React, { useState, useMemo } from 'react';
import { Calculator, IndianRupee, Percent, Calendar, PieChart as ChartIcon, RotateCcw, Download } from 'lucide-react';
import { formatIndianCurrency, formatLakhStr, formatCrStr } from '../utils/formatters';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { generateEMIPDF } from './PDFReport';
import { LeadModal } from './LeadModal';

export const EMICalculator: React.FC = () => {
  const [loanAmount, setLoanAmount] = useState<number | ''>(5000000); // 50 Lacs
  const [interestRate, setInterestRate] = useState<number | ''>(8.5); // 8.5%
  const [tenureYears, setTenureYears] = useState<number | ''>(20); // 20 years

  const [calcKey, setCalcKey] = useState<number>(0);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState<boolean>(false);

  const handleCalculate = () => {
    setCalcKey((prev) => prev + 1);
  };

  const handleReset = () => {
    setLoanAmount('');
    setInterestRate('');
    setTenureYears('');
    setCalcKey((prev) => prev + 1);
  };

  // Quick Loan Presets
  const presets = [
    { label: '₹25 Lakhs', val: 2500000 },
    { label: '₹50 Lakhs', val: 5000000 },
    { label: '₹75 Lakhs', val: 7500000 },
    { label: '₹1 Crore', val: 10000000 },
    { label: '₹2 Crores', val: 20000000 },
  ];

  // Calculate EMI and Amortization
  const emiData = useMemo(() => {
    const P = Number(loanAmount) || 0;
    const rate = Number(interestRate) || 0;
    const tenure = Number(tenureYears) || 0;

    if (P <= 0 || rate <= 0 || tenure <= 0) return null;

    const r = rate / 12 / 100;
    const n = tenure * 12;

    const emi = (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    const totalPayment = emi * n;
    const totalInterest = totalPayment - P;

    // Amortization Schedule Breakdown per Year
    let balance = P;
    const yearlySchedule: {
      year: number;
      interestPaid: number;
      principalPaid: number;
      totalPaid: number;
      balance: number;
    }[] = [];

    for (let yr = 1; yr <= tenure; yr++) {
      let yrInterest = 0;
      let yrPrincipal = 0;

      for (let m = 1; m <= 12; m++) {
        const mInterest = balance * r;
        const mPrincipal = emi - mInterest;
        yrInterest += mInterest;
        yrPrincipal += mPrincipal;
        balance -= mPrincipal;
      }

      yearlySchedule.push({
        year: yr,
        interestPaid: yrInterest,
        principalPaid: yrPrincipal,
        totalPaid: yrInterest + yrPrincipal,
        balance: Math.max(0, balance),
      });
    }

    const pieData = [
      { name: 'Principal Amount', value: P, color: '#143e2e' },
      { name: 'Total Interest', value: totalInterest, color: '#d4af37' },
    ];

    return {
      emi,
      totalPayment,
      totalInterest,
      yearlySchedule,
      pieData,
    };
  }, [loanAmount, interestRate, tenureYears, calcKey]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="bg-emerald-950 text-white p-6 rounded-2xl shadow-lg border border-emerald-800">
        <p className="text-amber-400 font-semibold text-xs tracking-wider uppercase mb-1">
          Andlay Estates Advisory
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white">
          Home Loan EMI & Amortization Calculator
        </h1>
        <p className="text-emerald-200 text-xs sm:text-sm mt-2 max-w-3xl leading-relaxed">
          Plan your monthly housing mortgage installments, analyze total interest component, and review full year-by-year amortization.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* INPUTS PANEL */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-5">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
              Loan Structure Inputs
            </h2>

            {/* Quick Presets */}
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Quick Loan Presets
              </label>
              <div className="flex flex-wrap gap-1.5">
                {presets.map((preset) => (
                  <button
                    key={preset.val}
                    type="button"
                    onClick={() => setLoanAmount(preset.val)}
                    className={`px-2.5 py-1 text-xs rounded-full border font-semibold transition-colors ${
                      loanAmount === preset.val
                        ? 'bg-emerald-900 text-amber-300 border-emerald-800'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200 border-slate-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Loan Amount Slider & Input */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-slate-700">Loan Amount (₹)</label>
                <input
                  type="number"
                  value={loanAmount === '' ? '' : loanAmount}
                  onChange={(e) => setLoanAmount(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="e.g. 50,00,000"
                  className="w-36 px-2.5 py-1 text-xs border border-slate-300 rounded font-bold text-right text-emerald-900"
                />
              </div>
              <input
                type="range"
                min="500000"
                max="50000000"
                step="500000"
                value={Number(loanAmount) || 0}
                onChange={(e) => setLoanAmount(Number(e.target.value))}
                className="w-full accent-emerald-800 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>₹5 Lakhs</span>
                <span>₹5 Crores</span>
              </div>
            </div>

            {/* Interest Rate Slider & Input */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-slate-700">Interest Rate (% p.a.)</label>
                <input
                  type="number"
                  step="0.1"
                  value={interestRate === '' ? '' : interestRate}
                  onChange={(e) => setInterestRate(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="e.g. 8.5"
                  className="w-24 px-2.5 py-1 text-xs border border-slate-300 rounded font-bold text-right text-emerald-900"
                />
              </div>
              <input
                type="range"
                min="5"
                max="20"
                step="0.1"
                value={Number(interestRate) || 0}
                onChange={(e) => setInterestRate(Number(e.target.value))}
                className="w-full accent-emerald-800 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>5%</span>
                <span>20%</span>
              </div>
            </div>

            {/* Tenure Slider & Input */}
            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-xs font-semibold text-slate-700">Loan Tenure (Years)</label>
                <input
                  type="number"
                  value={tenureYears === '' ? '' : tenureYears}
                  onChange={(e) => setTenureYears(e.target.value === '' ? '' : Number(e.target.value))}
                  placeholder="e.g. 20"
                  className="w-20 px-2.5 py-1 text-xs border border-slate-300 rounded font-bold text-right text-emerald-900"
                />
              </div>
              <input
                type="range"
                min="1"
                max="30"
                step="1"
                value={Number(tenureYears) || 0}
                onChange={(e) => setTenureYears(Number(e.target.value))}
                className="w-full accent-emerald-800 h-1.5 bg-slate-200 rounded-lg cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>1 Year</span>
                <span>30 Years</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleCalculate}
                className="w-full py-2.5 bg-emerald-900 text-amber-300 hover:bg-emerald-950 font-bold rounded-lg shadow-md transition-all flex items-center justify-center space-x-2 text-xs sm:text-sm"
              >
                <Calculator className="w-4 h-4" />
                <span>Calculate EMI</span>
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

        {/* RESULTS & BREAKDOWN PANEL */}
        <div className="lg:col-span-7 space-y-6">
          {!emiData && (
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-8 text-center space-y-3">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
                <Calculator className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">No Calculation Performed</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Enter your loan amount, interest rate, and tenure on the left, then click <strong>Calculate EMI</strong>.
              </p>
            </div>
          )}
          {emiData && (
            <>
              {/* Export PDF Action Bar */}
              <div className="bg-gradient-to-r from-emerald-950 to-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-md border border-emerald-800">
                <div>
                  <h3 className="text-sm font-bold text-white">Home Loan EMI & Repayment Analysis</h3>
                  <p className="text-xs text-emerald-200">
                    Loan {formatIndianCurrency(loanAmount)} @ {interestRate}% for {tenureYears} Years
                  </p>
                </div>
                <button
                  type="button"
                  id="emi-download-pdf-btn"
                  onClick={() => {
                    if (emiData) {
                      setIsLeadModalOpen(true);
                    }
                  }}
                  className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center space-x-1.5 shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Report (PDF)</span>
                </button>
              </div>

              {/* Primary Scorecard */}
              <div className="bg-emerald-950 text-white rounded-2xl p-6 shadow-md border border-emerald-800 space-y-2">
                <p className="text-xs font-bold uppercase text-amber-400 tracking-wider">
                  Equated Monthly Installment (EMI)
                </p>
                <div className="flex items-baseline space-x-3">
                  <span className="text-3xl sm:text-4xl font-extrabold font-serif text-white">
                    {formatIndianCurrency(emiData.emi)}
                  </span>
                  <span className="text-xs text-emerald-200 font-medium">/ Month</span>
                </div>
              </div>

              {/* Summary Metrics */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] uppercase text-slate-500 font-semibold">Principal Loan</p>
                  <p className="text-lg font-bold text-slate-900">
                    {formatIndianCurrency(loanAmount)}
                  </p>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] uppercase text-amber-700 font-semibold">Total Interest Payable</p>
                  <p className="text-lg font-bold text-amber-600">
                    {formatIndianCurrency(emiData.totalInterest)}
                  </p>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] uppercase text-slate-500 font-semibold">Total Amount Payable</p>
                  <p className="text-lg font-bold text-emerald-900">
                    {formatIndianCurrency(emiData.totalPayment)}
                  </p>
                </div>
              </div>

              {/* Principal vs Interest Pie Chart */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
                <h3 className="text-xs font-bold uppercase text-slate-800 flex items-center space-x-2">
                  <ChartIcon className="w-4 h-4 text-emerald-800" />
                  <span>Breakdown: Principal vs Interest Component</span>
                </h3>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={emiData.pieData}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {emiData.pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: any) => [formatIndianCurrency(Number(val)), '']} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Yearly Amortization Schedule Table */}
              <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider">
                  Year-By-Year Amortization Schedule
                </div>
                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 font-bold text-slate-800 sticky top-0 border-b border-slate-200">
                      <tr>
                        <th className="p-3">Year</th>
                        <th className="p-3 text-right">Principal Paid</th>
                        <th className="p-3 text-right">Interest Paid</th>
                        <th className="p-3 text-right">Total Annual Payment</th>
                        <th className="p-3 text-right">Balance Principal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {emiData.yearlySchedule.map((row) => (
                        <tr key={row.year} className="hover:bg-slate-50">
                          <td className="p-3 font-semibold text-slate-900">Year {row.year}</td>
                          <td className="p-3 text-right font-medium text-emerald-800">
                            {formatIndianCurrency(row.principalPaid)}
                          </td>
                          <td className="p-3 text-right font-medium text-amber-700">
                            {formatIndianCurrency(row.interestPaid)}
                          </td>
                          <td className="p-3 text-right font-semibold text-slate-900">
                            {formatIndianCurrency(row.totalPaid)}
                          </td>
                          <td className="p-3 text-right text-slate-600 font-mono">
                            {formatIndianCurrency(row.balance)}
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
      {emiData && (
        <LeadModal
          isOpen={isLeadModalOpen}
          onClose={() => setIsLeadModalOpen(false)}
          toolName="Home Loan EMI & Repayment Analysis"
          toolSubtitle="Loan Amortization & Repayment Schedule"
          summaryDetails={{
            'Principal Loan Amount': formatIndianCurrency(loanAmount),
            'Interest Rate': `${interestRate}% p.a.`,
            'Loan Tenure': `${tenureYears} Years (${tenureYears * 12} Months)`,
            'Monthly EMI': formatIndianCurrency(emiData.emi),
            'Total Interest Payable': formatIndianCurrency(emiData.totalInterest),
            'Total Repayment': formatIndianCurrency(emiData.totalPayment),
          }}
          onConfirmDownload={(leadInfo) => {
            return generateEMIPDF(
              {
                loanAmount,
                interestRate,
                tenureYears,
                emiData,
              },
              leadInfo
            );
          }}
        />
      )}
    </div>
  );
};
