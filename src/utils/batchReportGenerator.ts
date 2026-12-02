import { LTCGResult, MilestoneItem, TargetXIRRRow, CashFlowRow } from '../types';
import { getCIIForDate } from './cii';
import { calculateXIRR } from './xirrSolver';
import {
  generateLTCGPDF,
  generateFutureValuePDF,
  generateXIRRPDF,
  generateEMIPDF,
  generateNPVPDF,
  GeneratedPDFResult,
} from '../components/PDFReport';

export interface ParsedRecipientRow {
  name: string;
  email: string;
  phone?: string;
  senderName?: string;
  senderEmail?: string;
  toolName: string;
  propertyValue?: number;
  saleValue?: number;
  startDate?: string;
  endDate?: string;
  rate?: number;
  xirr?: number;
  area?: number;
  psfRate?: number;
  purchaseExpenses?: number;
  saleExpenses?: number;
  improvementCost?: number;
  improvementDate?: string;
  surchargeRate?: number;
  expenses?: number;
  sec54?: number;
  sec54ec?: number;
  interimInflows?: number;
  targetHurdle?: number;
  tenureYears?: number;
  monthlyPrepayment?: number;
  discountRate?: number;
  year1Inflow?: number;
  year2Inflow?: number;
  year3Inflow?: number;
  remarks?: string;
  emailContent?: string;
  paymentPlan?: string;
  milestones?: MilestoneItem[];
  raw?: Record<string, any>;
}

/**
 * Resolves or interpolates payment schedule milestones based on custom row milestones or payment plan preset
 */
export function resolvePaymentMilestones(
  row: ParsedRecipientRow,
  aptCost: number,
  startDate: string,
  possessionDate: string
): MilestoneItem[] {
  // 1. If row already has parsed custom milestones:
  if (row.milestones && row.milestones.length > 0) {
    return row.milestones.map((m, idx) => {
      let pct = m.percentage;
      let amt = m.amount;
      if ((!amt || amt <= 0) && pct && pct > 0) {
        amt = Math.round((pct / 100) * aptCost);
      } else if (amt && amt > 0 && (!pct || pct <= 0) && aptCost > 0) {
        pct = Number(((amt / aptCost) * 100).toFixed(1));
      }
      return {
        id: m.id || `m_${idx + 1}`,
        name: m.name || `Milestone ${idx + 1}`,
        type: m.type || 'outflow',
        amount: amt > 0 ? amt : Math.round(aptCost / row.milestones!.length),
        percentage: pct > 0 ? pct : Number((100 / row.milestones!.length).toFixed(1)),
        date: m.date && m.date.length >= 10 ? m.date : startDate,
      };
    });
  }

  // Date interpolation helper between startDate and possessionDate
  const pDate = new Date(startDate && startDate.length >= 10 ? startDate : '2026-04-01');
  const sDate = new Date(possessionDate && possessionDate.length >= 10 ? possessionDate : '2028-12-31');
  const totalMs = Math.max(86400000, sDate.getTime() - pDate.getTime());

  const interpolateDate = (fraction: number): string => {
    const targetMs = pDate.getTime() + Math.round(totalMs * fraction);
    const d = new Date(targetMs);
    return !isNaN(d.getTime()) ? d.toISOString().split('T')[0] : startDate;
  };

  const plan = (row.paymentPlan || '').toLowerCase().trim();

  // 2. Construction Linked Plan (CLP) - 5 Stages
  if (plan.includes('clp') || plan.includes('construction')) {
    return [
      { id: 'm1', name: 'Booking & Token Allotment (10%)', amount: Math.round(aptCost * 0.10), percentage: 10, date: startDate },
      { id: 'm2', name: 'Excavation & Raft Casting (15%)', amount: Math.round(aptCost * 0.15), percentage: 15, date: interpolateDate(0.20) },
      { id: 'm3', name: 'Mid-Structure / 5th Floor Slab (25%)', amount: Math.round(aptCost * 0.25), percentage: 25, date: interpolateDate(0.45) },
      { id: 'm4', name: 'Superstructure Top Slab (30%)', amount: Math.round(aptCost * 0.30), percentage: 30, date: interpolateDate(0.75) },
      { id: 'm5', name: 'Notice of Possession & Handover (20%)', amount: Math.round(aptCost * 0.20), percentage: 20, date: possessionDate },
    ];
  }

  // 3. Flexi / Time-Linked (30:40:30)
  if (plan.includes('flexi') || plan.includes('30:40:30') || plan.includes('time')) {
    return [
      { id: 'm1', name: 'Booking Allocation (30%)', amount: Math.round(aptCost * 0.30), percentage: 30, date: startDate },
      { id: 'm2', name: 'Mid-Construction Milestone (40%)', amount: Math.round(aptCost * 0.40), percentage: 40, date: interpolateDate(0.50) },
      { id: 'm3', name: 'Final Possession & Handover (30%)', amount: Math.round(aptCost * 0.30), percentage: 30, date: possessionDate },
    ];
  }

  // 4. Down Payment Plan (DPP - 10:80:10)
  if (plan.includes('down') || plan.includes('dpp') || plan.includes('10:80:10')) {
    const dppDate = new Date(pDate.getTime() + 60 * 86400000).toISOString().split('T')[0];
    return [
      { id: 'm1', name: 'Booking & Token Allotment (10%)', amount: Math.round(aptCost * 0.10), percentage: 10, date: startDate },
      { id: 'm2', name: 'Down Payment within 60 Days (80%)', amount: Math.round(aptCost * 0.80), percentage: 80, date: dppDate },
      { id: 'm3', name: 'Final Possession Balance (10%)', amount: Math.round(aptCost * 0.10), percentage: 10, date: possessionDate },
    ];
  }

  // 5. Subvention / 20:80 or 10:90 Scheme
  if (plan.includes('subvention') || plan.includes('20:80') || plan.includes('10:90')) {
    const bookingPct = plan.includes('10:90') ? 10 : 20;
    const possPct = 100 - bookingPct;
    return [
      { id: 'm1', name: `Booking Amount (${bookingPct}%)`, amount: Math.round(aptCost * (bookingPct / 100)), percentage: bookingPct, date: startDate },
      { id: 'm2', name: `Balance on Possession (${possPct}%)`, amount: Math.round(aptCost * (possPct / 100)), percentage: possPct, date: possessionDate },
    ];
  }

  // Default Standard Real Estate Staged Schedule (30:20:50)
  return [
    { id: 'm1', name: 'Booking Allocation (30%)', amount: Math.round(aptCost * 0.30), percentage: 30, date: startDate },
    { id: 'm2', name: 'Excavation Trigger (20%)', amount: Math.round(aptCost * 0.20), percentage: 20, date: interpolateDate(0.30) },
    { id: 'm3', name: 'Superstructure Slab (50%)', amount: Math.round(aptCost * 0.50), percentage: 50, date: interpolateDate(0.75) },
  ];
}

export function detectToolType(toolStr: string, fallbackToolKey?: string): 'ltcg' | 'fv' | 'xirr' | 'emi' | 'npv' {
  const s = (toolStr || '').toLowerCase();
  if (s.includes('ltcg') || s.includes('capital') || s.includes('gains') || s.includes('tax')) {
    return 'ltcg';
  }
  if (s.includes('fv') || s.includes('future') || s.includes('compound') || s.includes('exit planner')) {
    return 'fv';
  }
  if (s.includes('xirr') || s.includes('irr') || s.includes('internal rate') || s.includes('hurdle')) {
    return 'xirr';
  }
  if (s.includes('emi') || s.includes('loan') || s.includes('mortgage') || s.includes('installment')) {
    return 'emi';
  }
  if (s.includes('npv') || s.includes('present value') || s.includes('dcf') || s.includes('discounted')) {
    return 'npv';
  }
  if (fallbackToolKey) {
    const fb = fallbackToolKey.toLowerCase();
    if (fb.includes('fv') || fb.includes('future')) return 'fv';
    if (fb.includes('xirr') || fb.includes('irr')) return 'xirr';
    if (fb.includes('emi') || fb.includes('loan')) return 'emi';
    if (fb.includes('npv') || fb.includes('present')) return 'npv';
    if (fb.includes('ltcg') || fb.includes('tax')) return 'ltcg';
  }
  return 'ltcg'; // Default fallback
}

/**
 * Generates an executive personalized PDF report for a batch recipient row
 */
export async function generateReportForRecipient(
  row: ParsedRecipientRow,
  fallbackToolKey?: string
): Promise<GeneratedPDFResult> {
  const toolType = detectToolType(row.toolName, fallbackToolKey);
  const clientInfo = {
    name: row.name,
    phone: row.phone || '',
    email: row.email,
    remarks: row.remarks || '',
  };
  const today = new Date().toISOString().split('T')[0];

  if (toolType === 'ltcg') {
    const purchasePrice = row.propertyValue && row.propertyValue > 0 ? row.propertyValue : 5000000;
    const salePrice = row.saleValue && row.saleValue > 0 ? row.saleValue : 12000000;
    const purchaseDate = row.startDate && row.startDate.length >= 10 ? row.startDate : '2018-04-01';
    const saleDate = row.endDate && row.endDate.length >= 10 ? row.endDate : today;
    const purchaseExpenses = row.purchaseExpenses ?? 50000;
    const saleExpenses = row.saleExpenses ?? (row.expenses ? row.expenses - 50000 : 120000);
    const expenses = purchaseExpenses + saleExpenses;
    const improvementCost = row.improvementCost || 0;
    const improvementDate = row.improvementDate || '';
    const surchargeRate = row.surchargeRate ?? 0;
    const sec54 = row.sec54 || 0;
    const sec54ec = row.sec54ec || 0;

    const pCII = getCIIForDate(purchaseDate) || 280;
    const sCII = getCIIForDate(saleDate) || 384;
    const indexedPurchase = (purchasePrice * sCII) / pCII;
    const indexedPurchaseExpenses = (purchaseExpenses * sCII) / pCII;

    let totalIndexedImprovementCost = 0;
    if (improvementCost > 0 && improvementDate) {
      const impCII = getCIIForDate(improvementDate);
      if (impCII && sCII) {
        totalIndexedImprovementCost = (improvementCost * sCII) / impCII;
      } else {
        totalIndexedImprovementCost = improvementCost;
      }
    } else if (improvementCost > 0) {
      totalIndexedImprovementCost = improvementCost;
    }

    const oldLtcg = Math.max(0, salePrice - (indexedPurchase + indexedPurchaseExpenses + totalIndexedImprovementCost + saleExpenses));
    const newLtcg = Math.max(0, salePrice - (purchasePrice + purchaseExpenses + improvementCost + saleExpenses));

    const totalExemptions = sec54 + sec54ec;
    const oldTaxable = Math.max(0, oldLtcg - totalExemptions);
    const newTaxable = Math.max(0, newLtcg - totalExemptions);

    const oldSurchargeMult = 1 + surchargeRate / 100;
    const newSurchargeMult = 1 + surchargeRate / 100;

    const oldTax = oldTaxable * 0.20 * oldSurchargeMult * 1.04;
    const newTax = newTaxable * 0.125 * newSurchargeMult * 1.04;

    const pDate = new Date(purchaseDate);
    const sDate = new Date(saleDate);
    const diffYears = Math.max(2, (sDate.getTime() - pDate.getTime()) / (1000 * 60 * 60 * 24 * 365.25));

    const result: LTCGResult = {
      purchasePrice,
      salePrice,
      finalSale: salePrice,
      purchaseDate,
      saleDate,
      purchaseExpenses,
      expenses,
      sec54,
      sec54ec,
      annualIncome: surchargeRate,
      diffYears,
      holdingLabel: `${Math.floor(diffYears)} Years`,
      indexedPurchasePrice: indexedPurchase,
      indexedPurchaseExpenses,
      totalImprovementCost: improvementCost,
      totalIndexedImprovementCost,
      oldLtcg,
      newLtcg,
      tax20: oldTaxable * 0.20,
      tax12: newTaxable * 0.125,
      surcharge20: oldTaxable * 0.20 * (surchargeRate / 100),
      surcharge12: newTaxable * 0.125 * (surchargeRate / 100),
      cess20: oldTaxable * 0.20 * oldSurchargeMult * 0.04,
      cess12: newTaxable * 0.125 * newSurchargeMult * 0.04,
      oldTotalTax: oldTax,
      newTotalTax: newTax,
    };

    return generateLTCGPDF(result, clientInfo, { skipBrowserDownload: true });
  }

  if (toolType === 'fv') {
    const aptCost = row.propertyValue && row.propertyValue > 0 ? row.propertyValue : 10000000;
    const aptSize = row.area && row.area > 0 ? row.area : 2000;
    const aptPsfRate = row.psfRate && row.psfRate > 0 ? row.psfRate : Math.round(aptCost / aptSize);
    const possessionDate = row.endDate && row.endDate.length >= 10 ? row.endDate : '2028-12-31';
    const startDate = row.startDate && row.startDate.length >= 10 ? row.startDate : '2026-04-01';

    // Prioritize explicit XIRR % over generic rate, and never allow a per-sq-ft price (e.g. 5000) to be used as rate
    const globalRate = (row.xirr !== undefined && row.xirr > 0)
      ? row.xirr
      : (row.targetHurdle !== undefined && row.targetHurdle > 0)
      ? row.targetHurdle
      : (row.rate !== undefined && row.rate > 0 && row.rate <= 100)
      ? row.rate
      : 10;

    const milestones = resolvePaymentMilestones(row, aptCost, startDate, possessionDate);

    const possDateObj = new Date(possessionDate);
    const rateDec = globalRate / 100;
    let totalPaid = 0;
    let totalFV = 0;
    let totalFDValue = 0;
    let totalMFValue = 0;

    milestones.forEach((m) => {
      const mDate = new Date(m.date);
      const daysDiff = Math.max(0, Math.round((possDateObj.getTime() - mDate.getTime()) / (1000 * 60 * 60 * 24)));
      const t = daysDiff / 365;
      totalPaid += m.amount;
      totalFV += m.amount * Math.pow(1 + rateDec, t);
      totalFDValue += m.amount * Math.pow(1 + 0.06, t);
      totalMFValue += m.amount * Math.pow(1 + 0.09, t);
    });

    const oppCost = totalFV - totalPaid;

    const targetRows: TargetXIRRRow[] = [
      { label: `Base Target minus 2% (${(globalRate - 2).toFixed(1)}%)`, ratePercent: globalRate - 2, isBase: false },
      { label: `Target XIRR (${globalRate.toFixed(1)}%)`, ratePercent: globalRate, isBase: true },
      { label: `Base Target plus 2% (${(globalRate + 2).toFixed(1)}%)`, ratePercent: globalRate + 2, isBase: false },
    ];

    return generateFutureValuePDF(
      {
        aptSize,
        aptPsfRate,
        aptCost,
        possessionDate,
        globalRate,
        milestones,
        metrics: {
          totalPaid,
          opportunityCost: oppCost,
          totalFutureValue: totalFV,
          realValue: totalFV,
          totalFDValue,
          totalMFValue,
        },
        targetRows,
      },
      clientInfo,
      { skipBrowserDownload: true }
    );
  }

  if (toolType === 'xirr') {
    const aptCost = row.propertyValue && row.propertyValue > 0 ? row.propertyValue : 10000000;
    const exitPrice = row.saleValue && row.saleValue > 0 ? row.saleValue : 16500000;
    const aptSize = row.area && row.area > 0 ? row.area : 2000;
    const aptPsfRate = row.psfRate && row.psfRate > 0 ? row.psfRate : Math.round(aptCost / aptSize);
    const possessionDate = row.endDate && row.endDate.length >= 10 ? row.endDate : '2028-12-31';
    const startDate = row.startDate && row.startDate.length >= 10 ? row.startDate : '2026-04-01';
    const interimInflow = row.interimInflows || 0;

    const baseMilestones = resolvePaymentMilestones(row, aptCost, startDate, possessionDate);
    const milestones: MilestoneItem[] = baseMilestones.map((m) => ({
      ...m,
      type: 'outflow' as const,
    }));
    if (interimInflow > 0) {
      milestones.splice(Math.max(1, Math.floor(milestones.length / 2)), 0, {
        id: 'x_int',
        name: 'Interim Yield / Rental Proceed',
        type: 'inflow',
        amount: interimInflow,
        percentage: Number(((interimInflow / aptCost) * 100).toFixed(1)),
        date: milestones[Math.floor(milestones.length / 2)]?.date || startDate,
      });
    }

    const totalOutflows = aptCost;
    const totalInflows = exitPrice + interimInflow;
    const profit = totalInflows - totalOutflows;
    const roi = (profit / totalOutflows) * 100;

    const pDate = new Date(startDate);
    const sDate = new Date(possessionDate);
    const totalDays = Math.max(1, Math.round((sDate.getTime() - pDate.getTime()) / (1000 * 60 * 60 * 24)));
    const years = Math.max(0.05, totalDays / 365);
    const cagr = (Math.pow(totalInflows / totalOutflows, 1 / years) - 1) * 100;

    // Calculate mathematically exact cashflow XIRR from payment milestones
    const cfs: number[] = [];
    const dates: Date[] = [];
    milestones.forEach((m) => {
      cfs.push(m.type === 'inflow' ? m.amount : -m.amount);
      dates.push(new Date(m.date && m.date.length >= 10 ? m.date : startDate));
    });
    cfs.push(exitPrice);
    dates.push(new Date(possessionDate));

    let solvedXirr = calculateXIRR(cfs, dates);
    // If cash flows couldn't converge or user specified explicit target XIRR hurdle
    if (solvedXirr === 0 && (row.xirr || row.targetHurdle || (row.rate && row.rate <= 100))) {
      solvedXirr = ((row.xirr || row.targetHurdle || row.rate)!) / 100;
    } else if (solvedXirr === 0) {
      solvedXirr = 0.105;
    }

    const ledgerRows = [
      ...milestones.map((m) => {
        const mDate = new Date(m.date && m.date.length >= 10 ? m.date : startDate);
        const mYears = Math.max(0, (sDate.getTime() - mDate.getTime()) / (1000 * 60 * 60 * 24 * 365));
        return {
          name: m.name,
          type: (m.type || 'outflow') as 'outflow' | 'inflow',
          dateStr: m.date,
          principal: m.amount,
          valAtExit: m.amount * Math.pow(1 + solvedXirr, mYears),
        };
      }),
      {
        name: 'Terminal Exit Realization',
        type: 'inflow' as const,
        dateStr: possessionDate,
        principal: exitPrice,
        valAtExit: exitPrice,
      },
    ];

    return generateXIRRPDF(
      {
        aptSize,
        aptPsfRate,
        aptCost,
        possessionDate,
        exitPrice,
        milestones,
        metrics: {
          totalPaid: aptCost,
          totalOutflows,
          totalInflows,
          globalXIRR: solvedXirr,
          globalROI: roi,
          globalCAGR: cagr,
          totalProfit: profit,
          timeHorizonLabel: `${Math.floor(years)} Years ${Math.round((years % 1) * 12)} Months`,
          totalYearsHorizon: years,
          ledgerRows,
        },
        scenarioExitPrices: [exitPrice * 0.9, exitPrice, exitPrice * 1.1],
      },
      clientInfo,
      { skipBrowserDownload: true }
    );
  }

  if (toolType === 'npv') {
    const initialInvestment = row.propertyValue && row.propertyValue > 0 ? row.propertyValue : 5000000;
    const discountRate = row.discountRate || row.rate || 10;
    const y1 = row.year1Inflow && row.year1Inflow > 0 ? row.year1Inflow : 1500000;
    const y2 = row.year2Inflow && row.year2Inflow > 0 ? row.year2Inflow : 2000000;
    const y3 = row.year3Inflow && row.year3Inflow > 0 ? row.year3Inflow : 3000000;

    const rDec = discountRate / 100;
    const pv1 = y1 / Math.pow(1 + rDec, 1);
    const pv2 = y2 / Math.pow(1 + rDec, 2);
    const pv3 = y3 / Math.pow(1 + rDec, 3);
    const totalPVInflows = pv1 + pv2 + pv3;
    const absoluteNPV = totalPVInflows - initialInvestment;
    const verdictType = absoluteNPV > 0 ? 'positive' : absoluteNPV < 0 ? 'negative' : 'zero';

    const cashFlows: CashFlowRow[] = [
      { id: '1', year: 1, inflow: y1 },
      { id: '2', year: 2, inflow: y2 },
      { id: '3', year: 3, inflow: y3 },
    ];

    const rowDetails = [
      { id: '1', year: 1, inflow: y1, pv: pv1 },
      { id: '2', year: 2, inflow: y2, pv: pv2 },
      { id: '3', year: 3, inflow: y3, pv: pv3 },
    ];

    return generateNPVPDF(
      {
        initialInvestment,
        discountRate,
        cashFlows,
        result: {
          totalPVInflows,
          absoluteNPV,
          verdictType,
          rowDetails,
        },
      },
      clientInfo,
      { skipBrowserDownload: true }
    );
  }

  // EMI Calculator (toolType === 'emi')
  const loanAmount = row.propertyValue && row.propertyValue > 0 ? row.propertyValue : 5000000;
  const interestRate = row.rate && row.rate > 0 ? row.rate : 8.5;
  const tenureYears = row.tenureYears && row.tenureYears > 0 ? row.tenureYears : 20;

  const r = interestRate / 12 / 100;
  const n = tenureYears * 12;
  const emi = (loanAmount * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  const totalPayment = emi * n;
  const totalInterest = totalPayment - loanAmount;

  // Build sample 20-year yearly schedule
  let balance = loanAmount;
  const yearlySchedule = [];
  for (let y = 1; y <= Math.min(20, tenureYears); y++) {
    let yearInterest = 0;
    let yearPrincipal = 0;
    for (let m = 1; m <= 12; m++) {
      const intPart = balance * r;
      const prinPart = emi - intPart;
      yearInterest += intPart;
      yearPrincipal += prinPart;
      balance = Math.max(0, balance - prinPart);
    }
    yearlySchedule.push({
      year: y,
      principalPaid: Math.round(yearPrincipal),
      interestPaid: Math.round(yearInterest),
      totalPaid: Math.round(yearPrincipal + yearInterest),
      balance: Math.round(balance),
    });
  }

  return generateEMIPDF(
    {
      loanAmount,
      interestRate,
      tenureYears,
      emiData: {
        emi: Math.round(emi),
        totalInterest: Math.round(totalInterest),
        totalPayment: Math.round(totalPayment),
        yearlySchedule,
      },
    },
    clientInfo,
    { skipBrowserDownload: true }
  );
}
