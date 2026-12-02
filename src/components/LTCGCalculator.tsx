import React, { useState, useEffect, useMemo } from 'react';
import { Plus, Trash2, Download, Info, CheckCircle2, AlertCircle, ArrowRight, Home, Landmark, Shield, Calculator, RotateCcw, FileText, ChevronDown, ChevronUp, BookOpen } from 'lucide-react';
import { ImprovementItem, LTCGResult } from '../types';
import { formatCurrency, formatIndianCurrency, formatPercent, holdingPeriodLabel, isValidDate, formatDDMMYYYY } from '../utils/formatters';
import { getCIIForDate, getFY } from '../utils/cii';
import { generateLTCGPDF } from './PDFReport';
import { LeadModal } from './LeadModal';
import { LTCGGuideModal } from './LTCGGuideModal';

export const LTCGCalculator: React.FC = () => {
  const today = useMemo(() => new Date().toISOString().split('T')[0], []);

  // Form State
  const [purchasePrice, setPurchasePrice] = useState<number | ''>(5000000);
  const [salePrice, setSalePrice] = useState<number | ''>(12000000);
  const [purchaseDate, setPurchaseDate] = useState<string>('2018-04-01');
  const [saleDate, setSaleDate] = useState<string>(today);
  const [purchaseExpenses, setPurchaseExpenses] = useState<number | ''>(50000);
  const [saleExpenses, setSaleExpenses] = useState<number | ''>(120000);
  const [sec54, setSec54] = useState<number | ''>(0);
  const [sec54ec, setSec54ec] = useState<number | ''>(0);
  const [annualIncome, setAnnualIncome] = useState<number>(0); // Surcharge rate %
  const [improvements, setImprovements] = useState<ImprovementItem[]>([
    { id: '1', amount: 0, date: today },
  ]);

  const [result, setResult] = useState<LTCGResult | null>(null);
  const [hasCalculated, setHasCalculated] = useState<boolean>(false);
  const [showNotes, setShowNotes] = useState<boolean>(true);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState<boolean>(false);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);

  const isPurchaseAfter22July2024 = useMemo(() => {
    if (!purchaseDate) return false;
    return purchaseDate > '2024-07-22';
  }, [purchaseDate]);

  const handlePurchaseDateChange = (newDate: string) => {
    setPurchaseDate(newDate);
    if (!newDate) return;

    const isPost22July = newDate > '2024-07-22';
    if (isPost22July) {
      // If saleDate is empty, or earlier/equal to new purchase date, default saleDate to 2 years ahead for LTCG eligibility
      if (!saleDate || saleDate <= newDate) {
        const p = new Date(newDate);
        if (!isNaN(p.getTime())) {
          p.setFullYear(p.getFullYear() + 2);
          const suggestedSaleDate = p.toISOString().split('T')[0];
          setSaleDate(suggestedSaleDate);
        }
      }
    } else {
      // If switched back to on or before 22 July 2024, and current saleDate is in the future, reset saleDate to today
      if (saleDate && saleDate > today) {
        setSaleDate(today);
      }
    }
  };

  const handleReset = () => {
    setPurchasePrice('');
    setSalePrice('');
    setPurchaseDate('');
    setSaleDate('');
    setPurchaseExpenses('');
    setSaleExpenses('');
    setSec54('');
    setSec54ec('');
    setAnnualIncome(0);
    setImprovements([{ id: '1', amount: '' as any, date: '' }]);
    setResult(null);
    setHasCalculated(false);
  };

  // Add Improvement Row
  const handleAddImprovement = () => {
    setImprovements([
      ...improvements,
      { id: Date.now().toString(), amount: '' as any, date: '' },
    ]);
  };

  // Remove Improvement Row
  const handleRemoveImprovement = (id: string) => {
    setImprovements(improvements.filter((imp) => imp.id !== id));
  };

  // Update Improvement
  const handleUpdateImprovement = (id: string, field: 'amount' | 'date', value: any) => {
    setImprovements(
      improvements.map((imp) => (imp.id === id ? { ...imp, [field]: value } : imp))
    );
  };

  // Main Calculation Logic
  const calculateLTCG = () => {
    const numPurchasePrice = Number(purchasePrice);
    const numSalePrice = Number(salePrice);
    if (!purchasePrice || numPurchasePrice <= 0) {
      alert('Please enter valid purchase price.');
      return;
    }
    if (!salePrice || numSalePrice <= 0) {
      alert('Please enter valid sale price.');
      return;
    }
    if (!purchaseDate || !saleDate) {
      alert('Please select valid purchase and sale dates.');
      return;
    }
    const pDate = new Date(purchaseDate);
    const sDate = new Date(saleDate);

    if (isNaN(pDate.getTime()) || isNaN(sDate.getTime())) {
      alert('Please select valid purchase and sale dates.');
      return;
    }

    if (sDate <= pDate) {
      alert('Sale date must be after purchase date.');
      return;
    }

    const isPost22July = purchaseDate > '2024-07-22';
    const todayEndOfDay = new Date(today + 'T23:59:59');

    if (!isPost22July && sDate > todayEndOfDay) {
      alert(
        'For properties acquired on or before 22nd July 2024, the sale date cannot be in the future. Future sale date is only allowed for properties purchased after 22nd July 2024.'
      );
      return;
    }

    const diffTime = Math.abs(sDate.getTime() - pDate.getTime());
    const diffYears = diffTime / (1000 * 60 * 60 * 24 * 365.25);
    const holdingPeriodYears = Math.floor(diffYears);

    if (holdingPeriodYears < 2) {
      alert(
        'Holding period is less than 2 years, therefore Long Term Capital Gain tax rates do not apply. Profit will be added to your annual income as Short Term Capital Gain.'
      );
      return;
    }

    // Check Sec 54 limits
    const safeSec54 = Math.min(Number(sec54) || 0, 100000000); // 10 Cr limit
    const safeSec54ec = Math.min(Number(sec54ec) || 0, 5000000); // 50 Lacs limit

    const finalSale = numSalePrice;
    const numPurchaseExpenses = Number(purchaseExpenses) || 0;
    const numSaleExpenses = Number(saleExpenses) || 0;

    // Cutoff date for indexation eligibility in India: 23 July 2024
    const cutoffDate = new Date('2024-07-23');

    // 1. OLD REGIME (With Indexation - available if purchased before 23 July 2024)
    let oldLtcg: number | null = null;
    let indexedPurchasePrice = 0;
    let indexedPurchaseExpenses = 0;
    let totalIndexedImprovementCost = 0;
    let totalImprovementCost = 0;
    let tax20 = 0;
    let surcharge20 = 0;
    let cess20 = 0;
    let oldTotalTax: number | null = null;
    const purchaseCII = getCIIForDate(purchaseDate);
    const saleCII = getCIIForDate(saleDate);

    if (pDate < cutoffDate) {
      indexedPurchasePrice = purchaseCII && saleCII ? (numPurchasePrice * saleCII) / purchaseCII : numPurchasePrice;
      indexedPurchaseExpenses = purchaseCII && saleCII ? (numPurchaseExpenses * saleCII) / purchaseCII : numPurchaseExpenses;

      improvements.forEach((imp) => {
        const amt = Number(imp.amount) || 0;
        totalImprovementCost += amt;
        if (amt > 0 && imp.date) {
          const impCII = getCIIForDate(imp.date);
          if (impCII && saleCII) {
            totalIndexedImprovementCost += (amt * saleCII) / impCII;
          } else {
            totalIndexedImprovementCost += amt;
          }
        }
      });

      const indexedDeductions =
        indexedPurchasePrice + indexedPurchaseExpenses + totalIndexedImprovementCost + numSaleExpenses;
      oldLtcg = finalSale - indexedDeductions;

      const exemptionOld = Math.min(Math.max(0, oldLtcg), safeSec54 + safeSec54ec);
      const taxableOld = Math.max(0, oldLtcg - exemptionOld);

      tax20 = taxableOld * 0.2; // 20% tax
      surcharge20 = tax20 * ((annualIncome || 0) / 100);
      cess20 = (tax20 + surcharge20) * 0.04; // 4% cess
      oldTotalTax = tax20 + surcharge20 + cess20;
    } else {
      // Improvements sum
      improvements.forEach((imp) => {
        totalImprovementCost += Number(imp.amount) || 0;
      });
    }

    // 2. NEW REGIME (Without Indexation @ 12.5%)
    const rawDeductions = numPurchasePrice + numPurchaseExpenses + totalImprovementCost + numSaleExpenses;
    const newLtcg = finalSale - rawDeductions;

    const exemptionNew = Math.min(Math.max(0, newLtcg), safeSec54 + safeSec54ec);
    const taxableNew = Math.max(0, newLtcg - exemptionNew);

    const tax12 = taxableNew * 0.125; // 12.5% tax
    const surcharge12 = tax12 * ((annualIncome || 0) / 100);
    const cess12 = (tax12 + surcharge12) * 0.04;
    const newTotalTax = tax12 + surcharge12 + cess12;

    const computedResult: LTCGResult = {
      purchasePrice: numPurchasePrice,
      indexedPurchasePrice,
      salePrice: numSalePrice,
      finalSale,
      expenses: numSaleExpenses,
      indexedPurchaseExpenses,
      purchaseExpenses: numPurchaseExpenses,
      totalImprovementCost,
      totalIndexedImprovementCost,
      oldLtcg,
      newLtcg,
      tax20,
      tax12,
      surcharge20,
      surcharge12,
      cess20,
      cess12,
      oldTotalTax,
      newTotalTax,
      sec54: safeSec54,
      sec54ec: safeSec54ec,
      annualIncome,
      diffYears,
      holdingLabel: holdingPeriodLabel(purchaseDate, saleDate),
      purchaseDate,
      saleDate,
      purchaseCII: pDate < cutoffDate ? purchaseCII : undefined,
      saleCII: getCIIForDate(saleDate),
      purchaseFY: getFY(pDate),
      saleFY: getFY(sDate),
    };

    setResult(computedResult);
    setHasCalculated(true);
  };

  useEffect(() => {
    calculateLTCG();
  }, []);

  // Recommendation calculations
  const recommendedRegime = useMemo(() => {
    if (!result) return 'New Regime';
    if (result.oldTotalTax !== null && result.oldTotalTax < result.newTotalTax) {
      return 'Old Regime';
    }
    return 'New Regime';
  }, [result]);

  const taxSaved = useMemo(() => {
    if (!result || result.oldTotalTax === null) return 0;
    return Math.abs(result.oldTotalTax - result.newTotalTax);
  }, [result]);

  const recommendedTax = useMemo(() => {
    if (!result) return 0;
    if (recommendedRegime === 'Old Regime' && result.oldTotalTax !== null) {
      return result.oldTotalTax;
    }
    return result.newTotalTax;
  }, [result, recommendedRegime]);

  const netAmountReceived = useMemo(() => {
    if (!result) return 0;
    return result.salePrice - result.expenses - recommendedTax;
  }, [result, recommendedTax]);

  const effectiveTaxRate = useMemo(() => {
    if (!result || result.salePrice <= 0) return 0;
    return (recommendedTax / result.salePrice) * 100;
  }, [result, recommendedTax]);

  // CAGR calculation
  const cagrValue = useMemo(() => {
    if (!result || !result.purchasePrice || !result.salePrice || !result.diffYears || result.diffYears <= 0) {
      return 'NIL';
    }
    const rate = (Math.pow(result.salePrice / result.purchasePrice, 1 / result.diffYears) - 1) * 100;
    if (isNaN(rate) || !isFinite(rate)) return 'NIL';
    return `${rate.toFixed(2)}% p.a.`;
  }, [result]);

  // Absolute Gain calculation
  const absoluteGainValue = useMemo(() => {
    if (!result || !result.salePrice || !result.purchasePrice) return 'NIL';
    const gain = result.salePrice - result.purchasePrice;
    if (gain <= 0) return 'NIL';
    const pct = ((gain / result.purchasePrice) * 100).toFixed(1);
    return `${formatIndianCurrency(gain)} (+${pct}%)`;
  }, [result]);

  // Tax Savings Breakdown for Section E
  const taxSavingsDetails = useMemo(() => {
    if (!result) return { sec54Saved: 0, sec54ecSaved: 0, totalSaved: 0 };
    const effectiveTaxFactor =
      (recommendedRegime === 'Old Regime' ? 0.20 : 0.125) * (1 + (annualIncome || 0) / 100) * 1.04;

    const ltcgVal = recommendedRegime === 'Old Regime' ? (result.oldLtcg || 0) : result.newLtcg;
    if (ltcgVal <= 0) return { sec54Saved: 0, sec54ecSaved: 0, totalSaved: 0 };

    const eligible54 = Math.min(result.sec54, ltcgVal);
    const sec54Saved = eligible54 * effectiveTaxFactor;

    const remainingLtcg = Math.max(0, ltcgVal - eligible54);
    const eligible54ec = Math.min(result.sec54ec, remainingLtcg);
    const sec54ecSaved = eligible54ec * effectiveTaxFactor;

    return {
      sec54Saved,
      sec54ecSaved,
      totalSaved: sec54Saved + sec54ecSaved,
    };
  }, [result, recommendedRegime, annualIncome]);

  const displayVal = (val: number | null | undefined, isCurrency = true) => {
    if (val === null || val === undefined || val === 0) return 'NIL';
    return isCurrency ? formatIndianCurrency(val) : val;
  };

  return (
    <div className="space-y-6">
      {/* Hero Header */}
      <div className="bg-emerald-950 text-white p-5 sm:p-6 rounded-2xl shadow-lg border border-emerald-800 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-amber-400 font-semibold text-xs tracking-wider uppercase mb-1">
            Andlay Estates Advisory
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white">
            Real Estate - Capital Gains Tax Planner
          </h1>
          <p className="text-emerald-200 text-xs sm:text-sm mt-1.5 max-w-3xl leading-relaxed">
            Calculate and compare your Long Term Capital Gains tax under <strong>OLD vs NEW</strong> regimes, then plan the net amount you actually receive after exemptions.
          </p>
        </div>
        <div className="shrink-0 flex items-center">
          <button
            type="button"
            id="open-ltcg-guide-btn"
            onClick={() => setIsGuideOpen(true)}
            className="w-full md:w-auto px-4 py-2.5 bg-amber-400 hover:bg-amber-300 active:scale-98 text-slate-950 text-xs sm:text-sm font-bold rounded-xl shadow-md transition-all flex items-center justify-center space-x-2 cursor-pointer border border-amber-300"
          >
            <BookOpen className="w-4 h-4 text-slate-950" />
            <span>How to Use Guide</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* INPUTS COLUMN */}
        <div className="lg:col-span-5 space-y-6">
          {/* Card A: Property & Transaction Details */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <span className="w-6 h-6 rounded-full bg-emerald-900 text-amber-300 font-bold text-xs flex items-center justify-center">
                A
              </span>
              <h2 className="text-base font-bold text-slate-900">Property & Transaction Details</h2>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Purchase Price (₹)
                </label>
                <input
                  type="number"
                  value={purchasePrice === '' ? '' : purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  placeholder="e.g. 50,00,000"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Sale Consideration (₹)
                </label>
                <input
                  type="number"
                  value={salePrice === '' ? '' : salePrice}
                  onChange={(e) => setSalePrice(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  placeholder="e.g. 1,20,00,000"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Purchase Date
                  </label>
                  <input
                    type="date"
                    value={purchaseDate}
                    max={today}
                    onChange={(e) => handlePurchaseDateChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400 block mt-1">
                    {isPurchaseAfter22July2024 ? 'Post-22 July 2024 (Budget 2024)' : 'Pre-23 July 2024 (Dual Regime)'}
                  </span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sale Date
                  </label>
                  <input
                    type="date"
                    value={saleDate}
                    min={purchaseDate || undefined}
                    max={isPurchaseAfter22July2024 ? undefined : today}
                    onChange={(e) => setSaleDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  />
                  {isPurchaseAfter22July2024 ? (
                    <span className="text-[10px] text-emerald-700 font-medium block mt-1">
                      Future sale date allowed
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400 block mt-1">
                      Max date: Today ({today})
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Purchase Expenses (₹)
                  </label>
                  <input
                    type="number"
                    value={purchaseExpenses === '' ? '' : purchaseExpenses}
                    onChange={(e) => setPurchaseExpenses(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                    placeholder="e.g. 50,000"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Sale Expenses (Brokerage) (₹)
                  </label>
                  <input
                    type="number"
                    value={saleExpenses === '' ? '' : saleExpenses}
                    onChange={(e) => setSaleExpenses(e.target.value === '' ? '' : Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                    placeholder="e.g. 1,20,000"
                  />
                </div>
              </div>

              {/* Moved: Applicable Surcharge Rate (%) under Section A */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Applicable Surcharge Rate (%) <span className="text-slate-400 font-normal">(0%, 10%, 15%)</span>
                </label>
                <select
                  value={annualIncome}
                  onChange={(e) => setAnnualIncome(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none bg-white"
                >
                  <option value={0}>0% (Income up to ₹50 Lakhs)</option>
                  <option value={10}>10% (Income ₹50 Lakhs - ₹1 Crore)</option>
                  <option value={15}>15% (Income above ₹1 Crore)</option>
                </select>
              </div>

              {/* Improvements Section */}
              <div className="pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-800">
                    Cost of Improvements (Construction/Renovation)
                  </label>
                  <button
                    type="button"
                    onClick={handleAddImprovement}
                    className="text-xs text-emerald-800 hover:text-emerald-900 font-semibold flex items-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Row</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {improvements.map((imp) => (
                    <div key={imp.id} className="flex items-center space-x-2 bg-slate-50 p-2 rounded-lg border border-slate-200">
                      <input
                        type="number"
                        value={imp.amount === '' || imp.amount === 0 ? (imp.amount === 0 ? '0' : '') : imp.amount}
                        onChange={(e) => handleUpdateImprovement(imp.id, 'amount', e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="Amount (₹) e.g. 5,00,000"
                        className="w-1/2 px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                      />
                      <input
                        type="date"
                        value={imp.date}
                        max={today}
                        onChange={(e) => handleUpdateImprovement(imp.id, 'date', e.target.value)}
                        className="w-1/2 px-2.5 py-1.5 text-xs border border-slate-300 rounded bg-white"
                      />
                      {improvements.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveImprovement(imp.id)}
                          className="text-slate-400 hover:text-red-600 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons: Calculate LTCG & Reset Form inside Section A */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3">
                <button
                  type="button"
                  onClick={calculateLTCG}
                  className="w-full py-2.5 bg-emerald-900 text-amber-300 hover:bg-emerald-950 font-bold rounded-lg shadow-md transition-all flex items-center justify-center space-x-2 text-xs sm:text-sm"
                >
                  <Calculator className="w-4 h-4" />
                  <span>Calculate LTCG</span>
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

          {/* Card B: Tax Exemptions */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <div className="flex items-center space-x-2 border-b border-slate-100 pb-3">
              <span className="w-6 h-6 rounded-full bg-emerald-900 text-amber-300 font-bold text-xs flex items-center justify-center">
                B
              </span>
              <h2 className="text-base font-bold text-slate-900">Tax Exemptions & Deductions</h2>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sec 54: Investment in Residential Property (₹) <span className="text-slate-400 font-normal">(Max 10 Cr)</span>
                </label>
                <input
                  type="number"
                  value={sec54 === '' ? '' : sec54}
                  onChange={(e) => setSec54(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  placeholder="e.g. 50,00,000"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sec 54EC: Investment in Bonds (₹) <span className="text-slate-400 font-normal">(Max 50 Lacs)</span>
                </label>
                <input
                  type="number"
                  value={sec54ec === '' ? '' : sec54ec}
                  onChange={(e) => setSec54ec(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 focus:outline-none"
                  placeholder="e.g. 50,00,000"
                />
              </div>

              <button
                type="button"
                onClick={calculateLTCG}
                className="w-full mt-2 py-2.5 bg-slate-800 text-slate-100 hover:bg-slate-900 font-semibold rounded-lg shadow-xs transition-all flex items-center justify-center space-x-2 text-xs"
              >
                <span>Apply Exemptions & Recalculate</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* RESULTS COLUMN */}
        <div className="lg:col-span-7 space-y-6">
          {/* KPI Banner */}
          <div className="bg-gradient-to-br from-slate-900 to-emerald-950 text-white rounded-2xl p-6 shadow-md border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <span className="text-xs uppercase tracking-wider text-amber-400 font-bold">
                  Calculated Recommendation
                </span>
                <h3 className="text-xl sm:text-2xl font-bold font-serif text-white">
                  {!result
                    ? 'Awaiting Calculation'
                    : recommendedRegime === 'Old Regime'
                    ? 'Old Regime (With Indexation)'
                    : result.oldTotalTax === null
                    ? 'New Regime (12.5% Flat - Mandatory)'
                    : 'New Regime (12.5% Flat)'}
                </h3>
              </div>
              <div className="bg-emerald-900/80 border border-emerald-700 text-emerald-200 text-xs px-3 py-1.5 rounded-full font-semibold">
                {!result
                  ? 'Enter details & calculate'
                  : result.oldTotalTax === null
                  ? 'Mandatory for Post-22 July 2024 Purchase'
                  : taxSaved > 0
                  ? `Saves ${formatIndianCurrency(taxSaved)}`
                  : 'Both Comparable'}
              </div>
            </div>

            {/* 3 Metric Cards: Sequence a) Total Tax, b) Tax Saved, c) Net Received */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700/80">
                <p className="text-[11px] text-slate-400 font-semibold uppercase">
                  Total Tax {!result ? '' : `(${recommendedRegime === 'Old Regime' ? 'Old Regime' : 'New Regime'})`}
                </p>
                <p className="text-lg font-bold text-amber-300 mt-0.5">
                  {!result ? '₹0' : formatIndianCurrency(recommendedTax)}
                </p>
                <p className="text-[10px] text-slate-400 mt-1">Recommended regime liability</p>
              </div>

              <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700/80">
                <p className="text-[11px] text-slate-400 font-semibold uppercase">Tax Saved</p>
                <p className="text-lg font-bold text-amber-400 mt-0.5">
                  {!result ? '₹0' : formatIndianCurrency(taxSaved)}
                </p>
                <p className="text-[10px] text-slate-400 mt-1">Compared to alternate regime</p>
              </div>

              <div className="bg-slate-800/80 p-3.5 rounded-xl border border-slate-700/80">
                <p className="text-[11px] text-slate-400 font-semibold uppercase">Net Received</p>
                <p className="text-lg font-bold text-emerald-300 mt-0.5">
                  {!result ? '₹0' : formatIndianCurrency(netAmountReceived)}
                </p>
                <p className="text-[10px] text-slate-400 mt-1">After tax & expenses</p>
              </div>
            </div>

            {/* Export PDF Button */}
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                id="ltcg-download-pdf-btn"
                onClick={() => {
                  if (result) {
                    setIsLeadModalOpen(true);
                  } else {
                    alert('Please enter details and click "Calculate LTCG" first.');
                  }
                }}
                disabled={!result}
                className={`px-4 py-2 font-bold text-xs rounded-lg transition-colors flex items-center space-x-1.5 shadow-xs ${
                  result
                    ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 cursor-pointer'
                    : 'bg-slate-700 text-slate-400 cursor-not-allowed opacity-60'
                }`}
              >
                <Download className="w-4 h-4" />
                <span>Download Calculation Report (PDF)</span>
              </button>
            </div>
          </div>

          {/* Prompt when not calculated */}
          {!result && (
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-8 text-center space-y-3">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
                <Calculator className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">No Calculation Performed</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Enter your property acquisition and sale parameters on the left and click <strong>Calculate LTCG</strong> to generate the comprehensive comparative tax regime analysis.
              </p>
            </div>
          )}

          {/* Micro Overview Breakdown */}
          {result && (
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2">
                Comparative Tax Regime Overview
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[10px] uppercase text-slate-500 font-semibold">LTCG (Old Regime)</p>
                  <p className="text-sm font-bold text-slate-800 mt-1">
                    {result.oldLtcg !== null ? formatIndianCurrency(result.oldLtcg) : 'N/A'}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[10px] uppercase text-slate-500 font-semibold">LTCG (New Regime)</p>
                  <p className="text-sm font-bold text-slate-800 mt-1">
                    {formatIndianCurrency(result.newLtcg)}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[10px] uppercase text-slate-500 font-semibold">Holding Period</p>
                  <p className="text-xs font-bold text-emerald-900 mt-1">
                    {result.holdingLabel}
                  </p>
                </div>
              </div>

              {/* Old vs New Comparison Bars */}
              <div className="pt-2 space-y-3">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>Tax Payable Comparison</span>
                  <span className="text-emerald-800">
                    {result.oldTotalTax === null
                      ? 'New Regime (12.5%) mandatory for post-22 July 2024 purchase'
                      : recommendedRegime === 'Old Regime'
                      ? 'Old Regime is cheaper'
                      : 'New Regime is cheaper'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  {/* Old Regime Bar */}
                  <div className="text-center space-y-2">
                    <p className="text-xs font-bold text-slate-700">Old Regime (20% tax)</p>
                    <div className="text-sm font-extrabold text-slate-900">
                      {result.oldTotalTax !== null ? formatIndianCurrency(result.oldTotalTax) : 'Not Available'}
                    </div>
                    {result.oldTotalTax !== null && (
                      <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            recommendedRegime === 'Old Regime' ? 'bg-emerald-600' : 'bg-slate-400'
                          }`}
                          style={{
                            width: `${Math.min(
                              100,
                              (result.oldTotalTax / Math.max(result.oldTotalTax, result.newTotalTax, 1)) * 100
                            )}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* New Regime Bar */}
                  <div className="text-center space-y-2">
                    <p className="text-xs font-bold text-slate-700">New Regime (12.5% tax)</p>
                    <div className="text-sm font-extrabold text-slate-900">
                      {formatIndianCurrency(result.newTotalTax)}
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-3 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          recommendedRegime === 'New Regime' ? 'bg-emerald-600' : 'bg-slate-400'
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            (result.newTotalTax / Math.max(result.oldTotalTax || 0, result.newTotalTax, 1)) * 100
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Detailed Line Item Comparison Table */}
          {result && (
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
              <div className="bg-slate-900 text-white px-5 py-3 font-bold text-xs uppercase tracking-wider flex justify-between items-center">
                <span>Detailed Tax Breakdown Comparison</span>
                <span className="text-amber-400 font-normal normal-case">Indian Income Tax Rules</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left text-slate-700">
                  <thead className="bg-slate-100 text-slate-900 font-bold border-b border-slate-200">
                    <tr>
                      <th className="p-3">Calculation Line Item</th>
                      <th className="p-3 text-right">Old Regime (20%)</th>
                      <th className="p-3 text-right">New Regime (12.5%)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="p-3 font-medium">Full Sale Consideration</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.salePrice)}</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.salePrice)}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Cost of Acquisition</td>
                      <td className="p-3 text-right">
                        {result.oldTotalTax !== null ? formatIndianCurrency(result.indexedPurchasePrice) : 'N/A'}
                        <span className="block text-[10px] text-slate-400">(Indexed)</span>
                      </td>
                      <td className="p-3 text-right">
                        {formatIndianCurrency(result.purchasePrice)}
                        <span className="block text-[10px] text-slate-400">(Actual)</span>
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Purchase Expenses</td>
                      <td className="p-3 text-right">
                        {result.oldTotalTax !== null ? formatIndianCurrency(result.indexedPurchaseExpenses) : 'N/A'}
                        <span className="block text-[10px] text-slate-400">(Indexed)</span>
                      </td>
                      <td className="p-3 text-right">
                        {formatIndianCurrency(result.purchaseExpenses)}
                        <span className="block text-[10px] text-slate-400">(Actual)</span>
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Cost of Improvement</td>
                      <td className="p-3 text-right">
                        {result.oldTotalTax !== null ? formatIndianCurrency(result.totalIndexedImprovementCost) : 'N/A'}
                        <span className="block text-[10px] text-slate-400">(Indexed)</span>
                      </td>
                      <td className="p-3 text-right">
                        {formatIndianCurrency(result.totalImprovementCost)}
                        <span className="block text-[10px] text-slate-400">(Actual)</span>
                      </td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Sale Expenses (Brokerage)</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.expenses)}</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.expenses)}</td>
                    </tr>
                    <tr className="bg-amber-50/50 font-bold">
                      <td className="p-3">Long Term Capital Gain (LTCG)</td>
                      <td className="p-3 text-right text-emerald-900">
                        {result.oldLtcg !== null ? formatIndianCurrency(result.oldLtcg) : 'N/A'}
                      </td>
                      <td className="p-3 text-right text-emerald-900">{formatIndianCurrency(result.newLtcg)}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Exemptions (Sec 54 + Sec 54EC)</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.sec54 + result.sec54ec)}</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.sec54 + result.sec54ec)}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Base Tax</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.tax20)}</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.tax12)}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Surcharge (@ {result.annualIncome}%)</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.surcharge20)}</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.surcharge12)}</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-medium">Health & Education Cess (4%)</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.cess20)}</td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.cess12)}</td>
                    </tr>
                    <tr className="bg-emerald-900 text-white font-extrabold text-sm">
                      <td className="p-3">Total Tax Payable</td>
                      <td className="p-3 text-right">
                        {result.oldTotalTax !== null ? formatIndianCurrency(result.oldTotalTax) : 'N/A'}
                      </td>
                      <td className="p-3 text-right">{formatIndianCurrency(result.newTotalTax)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 1. NET REALISATION SECTION (2-Column Table Layout) */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              NET REALISATION
            </h3>
            <div className="overflow-hidden border border-slate-200 rounded-lg">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-900 font-bold border-b border-slate-200">
                  <tr>
                    <th className="p-3">Description</th>
                    <th className="p-3 text-right">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  <tr>
                    <td className="p-3 font-medium">Full Sale Consideration / Sale Price</td>
                    <td className="p-3 text-right font-bold text-slate-900">
                      {displayVal(result?.salePrice)}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-medium text-slate-600">Less: Transfer / Sale Brokerage Expenses</td>
                    <td className="p-3 text-right font-semibold text-rose-700">
                      - {displayVal(result?.expenses)}
                    </td>
                  </tr>
                  <tr>
                    <td className="p-3 font-medium text-slate-600">
                      Less: Total Tax Payable ({recommendedRegime === 'Old Regime' ? 'Old Regime' : 'New Regime'})
                    </td>
                    <td className="p-3 text-right font-semibold text-rose-700">
                      - {displayVal(recommendedTax)}
                    </td>
                  </tr>
                  <tr className="bg-emerald-50 text-emerald-950 font-bold border-t-2 border-emerald-200">
                    <td className="p-3 text-xs sm:text-sm">Net Amount Received (Bankable Proceeds)</td>
                    <td className="p-3 text-right text-sm sm:text-base font-extrabold text-emerald-900">
                      {displayVal(netAmountReceived)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* 2. INVESTMENT PERFORMANCE SECTION */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              INVESTMENT PERFORMANCE
            </h3>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-0 divide-y md:divide-y-0 md:divide-x divide-slate-200 border border-slate-200 rounded-lg overflow-hidden bg-white text-left">
              <div className="p-3">
                <p className="text-[10px] text-slate-500 font-medium">Purchase Price</p>
                <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1">
                  {displayVal(result?.purchasePrice)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[10px] text-slate-500 font-medium">Sale Price</p>
                <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1">
                  {displayVal(result?.salePrice)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[10px] text-slate-500 font-medium">Absolute Gain</p>
                <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1">
                  {absoluteGainValue}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[10px] text-slate-500 font-medium">Holding Period</p>
                <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1">
                  {result?.holdingLabel || 'NIL'}
                </p>
              </div>
              <div className="p-3">
                <p className="text-[10px] text-slate-500 font-medium">CAGR</p>
                <p className="text-xs sm:text-sm font-bold text-slate-800 mt-1">
                  {cagrValue}
                </p>
              </div>
            </div>
          </div>

          {/* 3. E TAX SAVINGS SECTION (EXEMPTIONS & DEDUCTIONS) */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-3">
            <div className="flex items-center space-x-2">
              <span className="w-5 h-5 rounded-full bg-emerald-900 text-amber-300 font-bold text-xs flex items-center justify-center">
                E
              </span>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                TAX SAVINGS SECTION (EXEMPTIONS & DEDUCTIONS)
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-0 divide-y md:divide-y-0 md:divide-x divide-slate-200 border border-slate-200 rounded-lg overflow-hidden bg-white">
              {/* Box 1: New Property Investment */}
              <div className="p-4 space-y-2">
                <div className="flex items-center space-x-2">
                  <div className="p-1.5 rounded-full bg-emerald-100 text-emerald-800">
                    <Home className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-medium text-slate-600">New Property Investment</span>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    {displayVal(result?.sec54)}
                  </p>
                  <p className="text-[10px] text-slate-400 font-medium mt-1">Savings on Tax under Section 54</p>
                  <p className="text-xs font-bold text-emerald-800 mt-0.5">
                    {displayVal(taxSavingsDetails.sec54Saved)}
                  </p>
                </div>
              </div>

              {/* Box 2: Bonds */}
              <div className="p-4 space-y-2">
                <div className="flex items-center space-x-2">
                  <div className="p-1.5 rounded-full bg-emerald-100 text-emerald-800">
                    <Landmark className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-medium text-slate-600">Bonds</span>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    {displayVal(result?.sec54ec)}
                  </p>
                  <p className="text-[10px] text-slate-400 font-medium mt-1">Savings on Tax under Section 54EC</p>
                  <p className="text-xs font-bold text-emerald-800 mt-0.5">
                    {displayVal(taxSavingsDetails.sec54ecSaved)}
                  </p>
                </div>
              </div>

              {/* Box 3: Combined Investment */}
              <div className="p-4 space-y-2">
                <div className="flex items-center space-x-2">
                  <div className="p-1.5 rounded-full bg-emerald-100 text-emerald-800">
                    <Shield className="w-4 h-4" />
                  </div>
                  <span className="text-xs font-medium text-slate-600">Combined Investment</span>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    {displayVal((result?.sec54 || 0) + (result?.sec54ec || 0))}
                  </p>
                  <p className="text-[10px] text-slate-400 font-medium mt-1">Combined Savings on Tax</p>
                  <p className="text-xs font-bold text-emerald-800 mt-0.5">
                    {displayVal(taxSavingsDetails.totalSaved)}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 4. NOTES & ASSUMPTIONS SECTION */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowNotes(!showNotes)}
              className="w-full bg-slate-900 text-white px-5 py-3 font-bold text-xs uppercase tracking-wider flex justify-between items-center hover:bg-slate-800 transition-colors"
            >
              <div className="flex items-center space-x-2">
                <Info className="w-4 h-4 text-amber-400" />
                <span>Notes & Tax Assumptions (LTCG Rules & Calculation)</span>
              </div>
              {showNotes ? <ChevronUp className="w-4 h-4 text-slate-300" /> : <ChevronDown className="w-4 h-4 text-slate-300" />}
            </button>

            {showNotes && (
              <div className="p-5 text-xs text-slate-600 leading-relaxed space-y-3 bg-slate-50 border-t border-slate-200">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5 bg-white p-3 rounded-lg border border-slate-200">
                    <h4 className="font-bold text-slate-800 flex items-center space-x-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                      <span>1. Holding Period Requirement</span>
                    </h4>
                    <p className="text-slate-600">
                      For immovable property (land or building), a minimum holding period of <strong>24 months (2 years)</strong> is mandatory for capital gains to qualify as Long Term Capital Gains (LTCG). Holding under 24 months is treated as Short Term Capital Gain (STCG) and taxed at slab rates.
                    </p>
                  </div>

                  <div className="space-y-1.5 bg-white p-3 rounded-lg border border-slate-200">
                    <h4 className="font-bold text-slate-800 flex items-center space-x-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                      <span>2. Budget 2024 Dual-Tax Regime Option & Future Sales</span>
                    </h4>
                    <p className="text-slate-600">
                      Properties acquired <strong>before 23 July 2024</strong> offer resident taxpayers the choice between <strong>Old Regime</strong> (20% tax with CII indexation) and <strong>New Regime</strong> (12.5% flat tax without indexation), whichever is more beneficial. For properties acquired <strong>after 22 July 2024</strong>, only the New Regime (12.5% flat) applies, and future sale dates are supported for projecting upcoming capital gains.
                    </p>
                  </div>

                  <div className="space-y-1.5 bg-white p-3 rounded-lg border border-slate-200">
                    <h4 className="font-bold text-slate-800 flex items-center space-x-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                      <span>3. Indexation & CII Adjustment</span>
                    </h4>
                    <p className="text-slate-600">
                      Under Old Regime, purchase cost & construction improvements are inflated using official Cost Inflation Index (CII) notified by the Income Tax Department to adjust for historical inflation.
                    </p>
                  </div>

                  <div className="space-y-1.5 bg-white p-3 rounded-lg border border-slate-200">
                    <h4 className="font-bold text-slate-800 flex items-center space-x-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                      <span>4. Income Surcharge & Cess</span>
                    </h4>
                    <p className="text-slate-600">
                      Applicable Surcharge rate is 0% (income up to ₹50L), 10% (₹50L - ₹1Cr), or 15% (above ₹1Cr). A statutory <strong>4% Health & Education Cess</strong> is applied on the combined Base Tax + Surcharge amount.
                    </p>
                  </div>

                  <div className="space-y-1.5 bg-white p-3 rounded-lg border border-slate-200">
                    <h4 className="font-bold text-slate-800 flex items-center space-x-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                      <span>5. Section 54 Exemption</span>
                    </h4>
                    <p className="text-slate-600">
                      Exemption on capital gains re-invested in a new residential property in India within 1 year before or 2 years after sale (or 3 years for construction). Statutory capping is <strong>₹10 Crore</strong>.
                    </p>
                  </div>

                  <div className="space-y-1.5 bg-white p-3 rounded-lg border border-slate-200">
                    <h4 className="font-bold text-slate-800 flex items-center space-x-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                      <span>6. Section 54EC Exemption</span>
                    </h4>
                    <p className="text-slate-600">
                      Exemption on capital gains invested in specified capital gain bonds (NHAI, REC, PFC, IRFC) within 6 months of transfer date. Statutory capping is <strong>₹50 Lakhs</strong> per financial year.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Lead Capture Modal for PDF Download */}
      {result && (
        <LeadModal
          isOpen={isLeadModalOpen}
          onClose={() => setIsLeadModalOpen(false)}
          toolName="Long Term Capital Gains (LTCG) Tax Assessment"
          toolSubtitle="Section 54 / Budget 2024 Dual-Regime Calculation Sheet"
          summaryDetails={{
            'Purchase Price': formatIndianCurrency(purchasePrice),
            'Sale Price': formatIndianCurrency(salePrice),
            'Purchase Date': formatDDMMYYYY(purchaseDate),
            'Sale Date': formatDDMMYYYY(saleDate),
            'Indexed Acquisition Cost':
              result.oldTotalTax !== null && result.indexedPurchasePrice
                ? formatIndianCurrency(result.indexedPurchasePrice)
                : 'N/A (Post-July 2024)',
            'Estimated LTCG Tax (Old 20%)':
              result.oldTotalTax !== null ? formatIndianCurrency(result.oldTotalTax) : 'N/A (Mandatory New Regime)',
            'Estimated LTCG Tax (New 12.5%)': formatIndianCurrency(result.newTotalTax),
            'Recommended Option':
              result.oldTotalTax === null
                ? 'New Regime (12.5% Flat - Mandatory)'
                : result.oldTotalTax < result.newTotalTax
                ? 'Old Regime (20% with Indexation)'
                : 'New Regime (12.5% Flat)',
            'Net Amount Received': formatIndianCurrency(netAmountReceived),
          }}
          onConfirmDownload={(leadInfo) => {
            return generateLTCGPDF(result, leadInfo);
          }}
        />
      )}

      {/* Interactive How to Use Guide Modal */}
      <LTCGGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />
    </div>
  );
};

