import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Plus, Trash2, TrendingUp, IndianRupee, Calendar, BarChart3, Info, Calculator, RotateCcw, Download, Upload, FileSpreadsheet, CheckCircle2, AlertCircle, X, HelpCircle } from 'lucide-react';
import { MilestoneItem, TargetXIRRRow } from '../types';
import { formatIndianCurrency, formatLakhStr, formatDDMMYYYY, getUIDateString } from '../utils/formatters';
import { calculateRequiredSalePriceForXIRR } from '../utils/xirrSolver';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { generateFutureValuePDF } from './PDFReport';
import { LeadModal } from './LeadModal';

const generateMilestoneId = (prefix: string = 'ms'): string => {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
};

export const FutureValueCalculator: React.FC = () => {
  const initialMilestones: MilestoneItem[] = [
    {
      id: 'ms_init_1',
      name: 'Booking Allocation',
      amount: 3000000,
      percentage: 30,
      date: '2026-04-01',
    },
    {
      id: 'ms_init_2',
      name: 'Excavation Trigger',
      amount: 2000000,
      percentage: 20,
      date: '2026-12-15',
    },
    {
      id: 'ms_init_3',
      name: 'Superstructure Slab',
      amount: 5000000,
      percentage: 50,
      date: '2027-11-15',
    },
  ];

  // Spatial Inputs
  const [aptSize, setAptSize] = useState<number | ''>(2000);
  const [aptPsfRate, setAptPsfRate] = useState<number | ''>(5000);
  const [aptCost, setAptCost] = useState<number | ''>(10000000);

  // General Inputs
  const [possessionDate, setPossessionDate] = useState<string>('2028-12-31');
  const [globalRate, setGlobalRate] = useState<number | ''>(10); // % p.a.

  // Milestones
  const [milestones, setMilestones] = useState<MilestoneItem[]>(initialMilestones);

  // Target XIRR Sensitivity Rows
  const [targetRows, setTargetRows] = useState<TargetXIRRRow[]>([
    { label: 'Base XIRR minus 2%', ratePercent: 8, isBase: false },
    { label: 'Base XIRR', ratePercent: 10, isBase: true },
    { label: 'Base XIRR plus 2%', ratePercent: 12, isBase: false },
  ]);

  const [calcKey, setCalcKey] = useState<number>(0);
  const [isLeadModalOpen, setIsLeadModalOpen] = useState<boolean>(false);

  // CSV Import / Export States
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [csvStatus, setCsvStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [showCsvHelp, setShowCsvHelp] = useState<boolean>(false);

  const handleCalculate = () => {
    setCalcKey((prev) => prev + 1);
  };

  const handleReset = () => {
    setAptSize('');
    setAptPsfRate('');
    setAptCost('');
    setPossessionDate('');
    setGlobalRate('');
    setMilestones([
      {
        id: generateMilestoneId('reset'),
        name: '',
        amount: '' as any,
        percentage: '' as any,
        date: '',
      },
    ]);
    setTargetRows([
      { label: 'Base XIRR minus 2%', ratePercent: 8, isBase: false },
      { label: 'Base XIRR', ratePercent: 10, isBase: true },
      { label: 'Base XIRR plus 2%', ratePercent: 12, isBase: false },
    ]);
    setCsvStatus(null);
    setShowCsvHelp(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setCalcKey((prev) => prev + 1);
  };

  const getDynamicTargetLabel = (target: TargetXIRRRow) => {
    if (target.isBase) return 'Base XIRR';
    const baseRate = Number(globalRate) || 10;
    const numRate = Number(target.ratePercent);
    if (isNaN(numRate) || (target.ratePercent as any) === '') {
      return target.label;
    }
    const currentRate = numRate;
    const diff = Number((currentRate - baseRate).toFixed(2));
    if (Math.abs(diff) < 0.01) return 'Base XIRR';
    const absDiff = Math.abs(diff);
    const diffStr = absDiff % 1 === 0 ? absDiff.toFixed(0) : absDiff.toFixed(1);
    return diff < 0 ? `Base XIRR minus ${diffStr}%` : `Base XIRR plus ${diffStr}%`;
  };

  const handleGlobalRateChange = (val: number | '') => {
    setGlobalRate(val);
    const num = val === '' ? 10 : Number(val);
    setTargetRows([
      { label: 'Base XIRR minus 2%', ratePercent: Number((num - 2).toFixed(2)), isBase: false },
      { label: 'Base XIRR', ratePercent: num, isBase: true },
      { label: 'Base XIRR plus 2%', ratePercent: Number((num + 2).toFixed(2)), isBase: false },
    ]);
  };

  // Spatial Fields Sync
  const handleSizeChange = (val: number | '') => {
    setAptSize(val);
    const numSize = Number(val) || 0;
    const numRate = Number(aptPsfRate) || 0;
    if (numSize > 0 && numRate > 0) {
      setAptCost(Math.round(numSize * numRate));
    }
  };

  const handleRateChange = (val: number | '') => {
    setAptPsfRate(val);
    const numSize = Number(aptSize) || 0;
    const numRate = Number(val) || 0;
    if (numSize > 0 && numRate > 0) {
      setAptCost(Math.round(numSize * numRate));
    }
  };

  const handleCostChange = (val: number | '') => {
    setAptCost(val);
    const numSize = Number(aptSize) || 0;
    const numCost = Number(val) || 0;
    if (numCost > 0 && numSize > 0) {
      setAptPsfRate(Math.round(numCost / numSize));
    }
  };

  // Milestone Row Updates
  const handleMilestoneAmountChange = (id: string, amount: number | '') => {
    setMilestones((prev) =>
      prev.map((m) => {
        if (m.id === id) {
          const numAmt = Number(amount) || 0;
          const numCost = Number(aptCost) || 0;
          const pct = numCost > 0 && amount !== '' ? Number(((numAmt / numCost) * 100).toFixed(2)) : (amount === '' ? '' as any : 0);
          return { ...m, amount: amount as any, percentage: pct };
        }
        return m;
      })
    );
  };

  const handleMilestonePctChange = (id: string, percentage: number | '') => {
    setMilestones((prev) =>
      prev.map((m) => {
        if (m.id === id) {
          const numPct = Number(percentage) || 0;
          const numCost = Number(aptCost) || 0;
          const amt = numCost > 0 && percentage !== '' ? Math.round((numPct / 100) * numCost) : (percentage === '' ? '' as any : 0);
          return { ...m, percentage: percentage as any, amount: amt };
        }
        return m;
      })
    );
  };

  const handleMilestoneNameChange = (id: string, name: string) => {
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, name } : m)));
  };

  const handleMilestoneDateChange = (id: string, date: string) => {
    setMilestones((prev) => prev.map((m) => (m.id === id ? { ...m, date } : m)));
  };

  const handleAddMilestone = () => {
    const stageNum = milestones.length + 1;
    const newId = generateMilestoneId('stage');
    setMilestones((prev) => [
      ...prev,
      {
        id: newId,
        name: `Construction Stage ${stageNum}`,
        amount: '' as any,
        percentage: '' as any,
        date: possessionDate,
      },
    ]);
  };

  const handleRemoveMilestone = (id: string) => {
    if (milestones.length <= 1) {
      return;
    }
    setMilestones((prev) => prev.filter((m) => m.id !== id));
  };

  // Helper to parse dates commonly found in CSVs (YYYY-MM-DD or DD/MM/YYYY or DD-MM-YYYY)
  const parseCSVDate = (dateStr: string): string => {
    if (!dateStr) return '';
    const trimmed = dateStr.trim();

    // Check YYYY-MM-DD or YYYY/MM/DD
    const ymdMatch = trimmed.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
    if (ymdMatch) {
      const y = ymdMatch[1];
      const m = ymdMatch[2].padStart(2, '0');
      const d = ymdMatch[3].padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    // Check DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
    if (dmyMatch) {
      const p1 = parseInt(dmyMatch[1], 10);
      const p2 = parseInt(dmyMatch[2], 10);
      const y = dmyMatch[3];
      let d = p1;
      let m = p2;
      // If p1 > 12, p1 is day, p2 is month
      // If p2 > 12, p2 is day, p1 is month
      if (p2 > 12 && p1 <= 12) {
        m = p1;
        d = p2;
      }
      return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }

    const parsed = new Date(trimmed);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString().split('T')[0];
    }

    return '';
  };

  // Parse CSV text with quote handling and delimiter flexibility
  const parseCSVRows = (csvText: string): string[][] => {
    const text = csvText.replace(/^\uFEFF/, ''); // strip BOM
    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentField = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const char = text[i];
      const nextChar = text[i + 1];

      if (inQuotes) {
        if (char === '"' && nextChar === '"') {
          currentField += '"';
          i++;
        } else if (char === '"') {
          inQuotes = false;
        } else {
          currentField += char;
        }
      } else {
        if (char === '"') {
          inQuotes = true;
        } else if (char === ',' || char === ';' || char === '\t') {
          currentRow.push(currentField.trim());
          currentField = '';
        } else if (char === '\r') {
          // ignore CR
        } else if (char === '\n') {
          currentRow.push(currentField.trim());
          if (currentRow.some((f) => f.length > 0)) {
            rows.push(currentRow);
          }
          currentRow = [];
          currentField = '';
        } else {
          currentField += char;
        }
      }
    }

    if (currentField || currentRow.length > 0) {
      currentRow.push(currentField.trim());
      if (currentRow.some((f) => f.length > 0)) {
        rows.push(currentRow);
      }
    }

    return rows;
  };

  // Download Sample Payment Plan in CSV for standardization
  const handleDownloadSampleCSV = () => {
    const cost = Number(aptCost) > 0 ? Number(aptCost) : 10000000;

    const sampleStages = [
      { name: 'Booking Allocation', date: '2026-04-01', pct: 10, amt: Math.round(cost * 0.10) },
      { name: 'Excavation Trigger', date: '2026-10-15', pct: 10, amt: Math.round(cost * 0.10) },
      { name: 'Plinth Slab Completed', date: '2027-03-31', pct: 15, amt: Math.round(cost * 0.15) },
      { name: '1st Floor Slab Completed', date: '2027-08-31', pct: 15, amt: Math.round(cost * 0.15) },
      { name: 'Top Floor Slab Completed', date: '2028-01-31', pct: 15, amt: Math.round(cost * 0.15) },
      { name: 'Brickwork & Internal Plaster', date: '2028-06-30', pct: 15, amt: Math.round(cost * 0.15) },
      { name: 'Flooring & Finishing Works', date: '2028-10-31', pct: 10, amt: Math.round(cost * 0.10) },
      { name: 'Possession / Final Handover', date: '2028-12-31', pct: 10, amt: Math.round(cost * 0.10) },
    ];

    let csv = 'Stage Name,Due Date (YYYY-MM-DD),Percentage,Amount\r\n';
    sampleStages.forEach((s) => {
      csv += `"${s.name}",${s.date},${s.pct},${s.amt}\r\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'sample_payment_plan.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Import Payment Plan CSV
  const handleCSVImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = e.target?.result as string;
        if (!text || !text.trim()) {
          setCsvStatus({ type: 'error', message: 'The uploaded file is empty.' });
          return;
        }

        const rows = parseCSVRows(text);
        if (rows.length === 0) {
          setCsvStatus({ type: 'error', message: 'No valid data rows found in the CSV.' });
          return;
        }

        // Header detection
        const firstRow = rows[0];
        const normHeader = firstRow.map((c) => c.toLowerCase().replace(/[^a-z0-9%]/g, ''));

        let nameIdx = -1;
        let dateIdx = -1;
        let pctIdx = -1;
        let amtIdx = -1;

        normHeader.forEach((h, idx) => {
          if (h.includes('name') || h.includes('stage') || h.includes('milestone') || h.includes('particular') || h.includes('desc') || h.includes('item')) {
            if (nameIdx === -1) nameIdx = idx;
          } else if (h.includes('date') || h.includes('due') || h.includes('timeline') || h.includes('month') || h.includes('period')) {
            if (dateIdx === -1) dateIdx = idx;
          } else if (h.includes('percent') || h.includes('pct') || h.includes('%') || h.includes('share') || h.includes('ratio')) {
            if (pctIdx === -1) pctIdx = idx;
          } else if (h.includes('amount') || h.includes('outlay') || h.includes('cost') || h.includes('price') || h.includes('value') || h.includes('inr')) {
            if (amtIdx === -1) amtIdx = idx;
          }
        });

        const isHeaderRow = nameIdx !== -1 || dateIdx !== -1 || pctIdx !== -1 || amtIdx !== -1;
        const dataRows = isHeaderRow ? rows.slice(1) : rows;

        if (dataRows.length === 0) {
          setCsvStatus({ type: 'error', message: 'The CSV contains only headers without any milestone rows.' });
          return;
        }

        const finalNameIdx = nameIdx !== -1 ? nameIdx : 0;
        const finalDateIdx = dateIdx !== -1 ? dateIdx : 1;
        const finalPctIdx = pctIdx !== -1 ? pctIdx : 2;
        const finalAmtIdx = amtIdx !== -1 ? amtIdx : 3;

        const currentCost = Number(aptCost) || 0;
        let parsedMilestones: MilestoneItem[] = [];
        let totalImportedAmt = 0;
        let totalImportedPct = 0;

        dataRows.forEach((row, idx) => {
          const rawName = row[finalNameIdx] || `Stage ${idx + 1}`;
          const rawDate = row[finalDateIdx] || '';
          const rawPct = row[finalPctIdx] || '';
          const rawAmt = row[finalAmtIdx] || '';

          const cleanPct = rawPct ? parseFloat(rawPct.replace(/[^\d.-]/g, '')) : NaN;
          const cleanAmt = rawAmt ? parseFloat(rawAmt.replace(/[^\d.-]/g, '')) : NaN;

          let amount = !isNaN(cleanAmt) && cleanAmt > 0 ? Math.round(cleanAmt) : 0;
          let percentage = !isNaN(cleanPct) && cleanPct > 0 ? Number(cleanPct.toFixed(2)) : 0;

          // Compute reciprocal if one is provided and total cost is known
          if (amount > 0 && percentage === 0 && currentCost > 0) {
            percentage = Number(((amount / currentCost) * 100).toFixed(2));
          } else if (percentage > 0 && amount === 0 && currentCost > 0) {
            amount = Math.round((percentage / 100) * currentCost);
          }

          const parsedDate = parseCSVDate(rawDate) || possessionDate || '2027-01-01';

          totalImportedAmt += amount;
          totalImportedPct += percentage;

          parsedMilestones.push({
            id: generateMilestoneId(`csv_${idx + 1}`),
            name: rawName.trim() || `Stage ${idx + 1}`,
            amount: amount as any,
            percentage: percentage as any,
            date: parsedDate,
          });
        });

        if (parsedMilestones.length === 0) {
          setCsvStatus({ type: 'error', message: 'Could not extract valid milestones from CSV.' });
          return;
        }

        // If aptCost was not set and milestones have valid amounts, auto-populate apartment cost
        if ((aptCost === '' || Number(aptCost) === 0) && totalImportedAmt > 0) {
          setAptCost(totalImportedAmt);
          if (Number(aptSize) > 0) {
            setAptPsfRate(Math.round(totalImportedAmt / Number(aptSize)));
          }
          parsedMilestones = parsedMilestones.map((m) => {
            if ((!m.percentage || m.percentage === 0) && Number(m.amount) > 0) {
              return {
                ...m,
                percentage: Number(((Number(m.amount) / totalImportedAmt) * 100).toFixed(2)),
              };
            }
            return m;
          });
          totalImportedPct = 100;
        }

        setMilestones(parsedMilestones);
        setCsvStatus({
          type: 'success',
          message: `Imported ${parsedMilestones.length} milestones successfully (Total: ${formatIndianCurrency(totalImportedAmt)}, ${totalImportedPct.toFixed(1)}%).`,
        });
        setCalcKey((prev) => prev + 1);
      } catch (err: any) {
        setCsvStatus({
          type: 'error',
          message: `Failed to import CSV: ${err?.message || 'Invalid format'}. Please use the sample template.`,
        });
      } finally {
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };

    reader.onerror = () => {
      setCsvStatus({ type: 'error', message: 'Failed to read the file. Please try again.' });
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    };

    reader.readAsText(file);
  };

  // Perform Future Value calculations
  const calculatedMetrics = useMemo(() => {
    if (!possessionDate) {
      return null;
    }
    const possDateObj = new Date(possessionDate);
    if (isNaN(possDateObj.getTime())) {
      return null;
    }

    const rateDec = (Number(globalRate) || 10) / 100;
    const inflationRate = 0.05; // 5% p.a.
    const size = Number(aptSize) > 0 ? Number(aptSize) : 1;

    let totalPaid = 0;
    let totalFutureValue = 0;
    let totalFDValue = 0; // 7%
    let totalMFValue = 0; // 9%

    const dataPoints: { name: string; date: Date; amount: number; fv: number }[] = [];

    milestones.forEach((m) => {
      const amt = Number(m.amount) || 0;
      if (m.date && amt > 0) {
        const mDate = new Date(m.date);
        if (!isNaN(mDate.getTime())) {
          totalPaid += amt;
          const daysDiff = Math.round((possDateObj.getTime() - mDate.getTime()) / (1000 * 60 * 60 * 24));
          const t = Math.max(0, daysDiff / 365);

          const fvCustom = amt * Math.pow(1 + rateDec, t);
          const fvFD = amt * Math.pow(1 + 0.06, t);
          const fvMF = amt * Math.pow(1 + 0.09, t);

          totalFutureValue += fvCustom;
          totalFDValue += fvFD;
          totalMFValue += fvMF;

          dataPoints.push({
            name: m.name || 'Milestone',
            date: mDate,
            amount: amt,
            fv: fvCustom,
          });
        }
      }
    });

    if (totalPaid === 0) {
      return null;
    }

    dataPoints.sort((a, b) => a.date.getTime() - b.date.getTime());

    const opportunityCost = totalFutureValue - totalPaid;
    const firstDate = dataPoints.length > 0 ? dataPoints[0].date : possDateObj;
    const totalDaysHorizon = Math.round((possDateObj.getTime() - firstDate.getTime()) / (1000 * 60 * 60 * 24));
    const totalYearsHorizon = Math.max(0, totalDaysHorizon / 365);
    const realValue = totalFutureValue / Math.pow(1 + inflationRate, totalYearsHorizon);

    // Chart Dataset Generation
    let cumPaid = 0;
    let cumFV = 0;
    const chartData = dataPoints.map((pt) => {
      cumPaid += pt.amount;
      cumFV += pt.fv;
      return {
        name: pt.name.length > 20 ? `${pt.name.slice(0, 20)}...` : pt.name,
        fullName: pt.name,
        dateStr: getUIDateString(pt.date),
        'Cumulative Paid': cumPaid,
        'Cumulative Future Value': Math.round(cumFV),
        'Opportunity Future Value': Math.round(pt.fv),
      };
    });

    chartData.push({
      name: 'Possession Window',
      fullName: 'Possession Window / Final Handover',
      dateStr: getUIDateString(possDateObj),
      'Cumulative Paid': totalPaid,
      'Cumulative Future Value': Math.round(totalFutureValue),
      'Opportunity Future Value': Math.round(totalFutureValue),
    });

    return {
      totalPaid,
      opportunityCost,
      totalFutureValue,
      realValue: realValue || totalPaid,
      totalFDValue,
      totalMFValue,
      aptSize: size,
      chartData,
      possDateObj,
    };
  }, [milestones, possessionDate, globalRate, aptSize, calcKey]);

  // Update Base rate in Target XIRR Rows
  useEffect(() => {
    setTargetRows((prev) =>
      prev.map((r) => (r.isBase ? { ...r, ratePercent: globalRate || 10 } : r))
    );
  }, [globalRate]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="bg-emerald-950 text-white p-6 rounded-2xl shadow-lg border border-emerald-800">
        <p className="text-amber-400 font-semibold text-xs tracking-wider uppercase mb-1">
          Andlay Estates Advisory
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white">
          Real Estate - Investment Future Value
        </h1>
        <p className="text-emerald-200 text-xs sm:text-sm mt-2 max-w-3xl leading-relaxed">
          Evaluate the future compounding opportunity cost of your construction milestone payments against alternative investment benchmarks.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* INPUTS PANEL */}
        <div className="lg:col-span-5 space-y-6">
          {/* Spatial & Project Inputs */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center space-x-2">
              <IndianRupee className="w-4 h-4 text-emerald-800" />
              <span>Project & Spatial Parameters</span>
            </h2>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Size (Sq. Ft.)
                </label>
                <input
                  type="number"
                  value={aptSize === '' ? '' : aptSize}
                  onChange={(e) => handleSizeChange(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700"
                  placeholder="e.g. 2000"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Rate (₹/Sq. Ft.)
                </label>
                <input
                  type="number"
                  value={aptPsfRate === '' ? '' : aptPsfRate}
                  onChange={(e) => handleRateChange(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700"
                  placeholder="e.g. 5000"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Total Cost (₹)
                </label>
                <input
                  type="number"
                  value={aptCost === '' ? '' : aptCost}
                  onChange={(e) => handleCostChange(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 font-bold"
                  placeholder="e.g. 1,00,00,000"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs font-semibold text-red-600 mb-1">
                  Possession / Sale Date
                </label>
                <input
                  type="date"
                  value={possessionDate}
                  onChange={(e) => setPossessionDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-red-600 mb-1">
                  Expected Rate of Return (XIRR)(% p.a.)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={globalRate === '' ? '' : globalRate}
                  onChange={(e) => handleGlobalRateChange(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 font-bold"
                  placeholder="e.g. 10"
                />
              </div>
            </div>
          </div>

          {/* Payment Milestone Schedule */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-emerald-800" />
                  <span>Payment Schedule Milestones</span>
                </h2>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Import builder payment plan or standardize using CSV template
                </p>
              </div>

              <div className="flex items-center flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={handleDownloadSampleCSV}
                  title="Download standard sample CSV payment plan"
                  className="px-2.5 py-1 text-xs text-slate-700 hover:text-emerald-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 font-semibold rounded-lg flex items-center space-x-1.5 transition-colors shadow-2xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-slate-600" />
                  <span>Sample CSV</span>
                </button>

                <label
                  title="Import payment schedule milestones from CSV"
                  className="cursor-pointer px-2.5 py-1 text-xs text-emerald-900 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 font-semibold rounded-lg flex items-center space-x-1.5 transition-colors shadow-2xs"
                >
                  <Upload className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Import CSV</span>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,text/csv,application/vnd.ms-excel"
                    onChange={handleCSVImport}
                    className="hidden"
                  />
                </label>

                <button
                  type="button"
                  onClick={handleAddMilestone}
                  className="px-2.5 py-1 text-xs text-white bg-emerald-800 hover:bg-emerald-900 font-semibold rounded-lg flex items-center space-x-1 transition-colors shadow-2xs cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Stage</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowCsvHelp((prev) => !prev)}
                  title="Standardization format guide"
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100 transition-colors"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* CSV Standardization Guide / Help Box */}
            {showCsvHelp && (
              <div className="p-3 bg-amber-50/80 border border-amber-200 rounded-xl text-xs space-y-2 text-slate-800">
                <div className="flex items-center justify-between font-bold text-amber-950">
                  <span className="flex items-center space-x-1.5">
                    <FileSpreadsheet className="w-4 h-4 text-amber-700" />
                    <span>CSV Standardization Format Guide</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCsvHelp(false)}
                    className="text-amber-800 hover:text-amber-950 p-0.5"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Your CSV should contain the columns: <code className="bg-amber-100/90 text-amber-900 px-1 py-0.5 rounded font-mono text-[10px] font-bold">Stage Name, Due Date (YYYY-MM-DD), Percentage, Amount</code>.
                  Dates support <code className="bg-amber-100/90 text-amber-900 px-1 py-0.5 rounded font-mono text-[10px]">YYYY-MM-DD</code>, <code className="bg-amber-100/90 text-amber-900 px-1 py-0.5 rounded font-mono text-[10px]">DD/MM/YYYY</code>, or <code className="bg-amber-100/90 text-amber-900 px-1 py-0.5 rounded font-mono text-[10px]">DD-MM-YYYY</code>.
                  If either Percentage or Amount is left blank, it will automatically be calculated based on the Total Cost.
                </p>
                <div className="pt-0.5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleDownloadSampleCSV}
                    className="text-[11px] font-bold text-amber-900 hover:text-amber-950 underline flex items-center space-x-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download sample_payment_plan.csv</span>
                  </button>
                  <span className="text-[10px] text-amber-700">Encoding: UTF-8 (.csv)</span>
                </div>
              </div>
            )}

            {/* CSV Import Feedback Notification */}
            {csvStatus && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center justify-between transition-all ${
                  csvStatus.type === 'success'
                    ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                    : 'bg-red-50 text-red-800 border border-red-200'
                }`}
              >
                <div className="flex items-center space-x-2">
                  {csvStatus.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                  <span className="font-semibold">{csvStatus.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setCsvStatus(null)}
                  className="text-slate-400 hover:text-slate-600 p-0.5 ml-2 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Milestones Total Outlay / Allocation Summary Bar */}
            <div className="flex items-center justify-between px-3 py-1.5 bg-slate-100/70 border border-slate-200/80 rounded-lg text-[11px] text-slate-600">
              <span className="font-medium">
                Stages: <strong className="text-slate-900">{milestones.length}</strong>
              </span>
              <span className="font-medium">
                Total Outlay:{' '}
                <strong className="text-slate-900">
                  {formatIndianCurrency(milestones.reduce((sum, m) => sum + (Number(m.amount) || 0), 0))}
                </strong>
              </span>
              <span className="font-medium">
                Allocated:{' '}
                <strong
                  className={
                    Math.abs(milestones.reduce((sum, m) => sum + (Number(m.percentage) || 0), 0) - 100) < 0.1
                      ? 'text-emerald-700 font-bold'
                      : 'text-amber-700 font-bold'
                  }
                >
                  {milestones.reduce((sum, m) => sum + (Number(m.percentage) || 0), 0).toFixed(1)}%
                </strong>
              </span>
            </div>

            <div className="space-y-3">
              {milestones.map((m) => (
                <div key={m.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <input
                      type="text"
                      value={m.name}
                      onChange={(e) => handleMilestoneNameChange(m.id, e.target.value)}
                      className="font-semibold text-xs text-slate-900 bg-transparent border-b border-dashed border-slate-300 focus:outline-none w-3/4"
                      placeholder="e.g. Booking Allocation (30%)"
                    />
                    {milestones.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMilestone(m.id)}
                        className="text-slate-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="text-[10px] text-slate-500 block">Outlay (₹)</label>
                      <input
                        type="number"
                        value={m.amount === '' ? '' : m.amount}
                        onChange={(e) => handleMilestoneAmountChange(m.id, e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="e.g. 30,00,000"
                        className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white font-medium"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block">% Share</label>
                      <input
                        type="number"
                        step="0.1"
                        value={m.percentage === '' ? '' : m.percentage}
                        onChange={(e) => handleMilestonePctChange(m.id, e.target.value === '' ? '' : Number(e.target.value))}
                        placeholder="e.g. 30"
                        className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white font-medium"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-500 block">Due Date</label>
                      <input
                        type="date"
                        value={m.date}
                        onChange={(e) => handleMilestoneDateChange(m.id, e.target.value)}
                        className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                      />
                    </div>
                  </div>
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
                <span>Calculate Future Value</span>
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

        {/* RESULTS & DASHBOARD PANEL */}
        <div className="lg:col-span-7 space-y-6">
          {!calculatedMetrics && (
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-8 text-center space-y-3">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
                <Calculator className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">No Calculation Performed</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Enter your project parameters, possession/exit date, expected return rate, and milestone payments on the left, then click <strong>Calculate Future Value</strong>.
              </p>
            </div>
          )}
          {calculatedMetrics && (
            <>
              {/* Export PDF Action Bar */}
              <div className="bg-gradient-to-r from-emerald-950 to-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-md border border-emerald-800">
                <div>
                  <h3 className="text-sm font-bold text-white">Investment Future Value Analysis</h3>
                  <p className="text-xs text-emerald-200">
                    Compounded at {globalRate}% Expected Rate of Return (XIRR) up to {formatDDMMYYYY(possessionDate)}
                  </p>
                </div>
                <button
                  type="button"
                  id="fv-download-pdf-btn"
                  onClick={() => {
                    if (calculatedMetrics) {
                      setIsLeadModalOpen(true);
                    }
                  }}
                  className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center space-x-1.5 shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Report (PDF)</span>
                </button>
              </div>

              {/* Primary Metrics Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] uppercase text-slate-500 font-semibold">Total Paid Amount</p>
                  <p className="text-lg font-bold text-slate-900">
                    {formatIndianCurrency(calculatedMetrics.totalPaid)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatIndianCurrency(calculatedMetrics.totalPaid / calculatedMetrics.aptSize)} / Sq. Ft.
                  </p>
                </div>

                <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-1">
                  <p className="text-[11px] uppercase text-slate-500 font-semibold">Profit on Investment</p>
                  <p className="text-lg font-bold text-amber-600">
                    {formatIndianCurrency(calculatedMetrics.opportunityCost)}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {formatIndianCurrency(calculatedMetrics.opportunityCost / calculatedMetrics.aptSize)} / Sq. Ft.
                  </p>
                </div>

                <div className="bg-emerald-950 text-white p-4 rounded-xl shadow-md space-y-1 border border-emerald-800">
                  <p className="text-[11px] uppercase text-amber-300 font-semibold">Required Sale Value ({globalRate}%)</p>
                  <p className="text-lg font-extrabold text-white">
                    {formatIndianCurrency(calculatedMetrics.totalFutureValue)}
                  </p>
                  <p className="text-[11px] text-emerald-200">
                    {formatIndianCurrency(calculatedMetrics.totalFutureValue / calculatedMetrics.aptSize)} / Sq. Ft.
                  </p>
                </div>
              </div>

              {/* Final Sale Price & Per Sq. Ft. Rate Banner */}
              <div
                id="fv-final-sale-price-banner"
                className="bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 rounded-xl p-5 border border-emerald-800 shadow-md text-white"
              >
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 pb-3 mb-4 border-b border-emerald-800/80">
                  <div className="flex items-center space-x-2">
                    <span className="w-2 h-2 rounded-full bg-amber-400" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                      Property Sale Realization (At {globalRate}% Expected XIRR)
                    </h3>
                  </div>
                  <span className="text-[11px] text-emerald-300 font-medium">
                    Possession / Sale: {formatDDMMYYYY(possessionDate)}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 divide-y md:divide-y-0 md:divide-x divide-emerald-800/80">
                  {/* Final Sale Price */}
                  <div className="space-y-2 md:pr-4">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">
                        Required Sale Value
                      </p>
                    </div>
                    <div className="flex items-baseline space-x-2">
                      <p className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                        {formatIndianCurrency(calculatedMetrics.totalFutureValue)}
                      </p>
                    </div>
                    <div className="pt-1">
                      <p className="text-[11px] text-emerald-300 font-medium">
                        {formatLakhStr(calculatedMetrics.totalFutureValue)}
                      </p>
                    </div>
                  </div>

                  {/* Per Sq. Ft. Rate for Final Sale Value */}
                  <div className="space-y-2 pt-4 md:pt-0 md:pl-6">
                    <div className="flex items-center justify-between">
                      <p className="text-[11px] uppercase tracking-wider text-emerald-200 font-semibold">
                        Required Sale - Per Sq. Ft. Rate
                      </p>
                    </div>
                    <div className="flex items-baseline space-x-2">
                      <p className="text-2xl sm:text-3xl font-extrabold text-amber-300 tracking-tight">
                        {formatIndianCurrency(calculatedMetrics.totalFutureValue / calculatedMetrics.aptSize)}
                        <span className="text-sm font-semibold text-emerald-200 ml-1.5 font-sans">/ sq. ft.</span>
                      </p>
                    </div>
                    <div className="pt-1">
                      <p className="text-[11px] text-emerald-300 font-medium">
                        Based on {calculatedMetrics.aptSize.toLocaleString('en-IN')} sq. ft. super area
                      </p>
                    </div>
                  </div>
                </div>

                {/* Highlighted Property Sale Realization Takeaway */}
                {(() => {
                  const targetXirrVal = Number(globalRate) || 10;
                  const reqPsfVal = Math.round(calculatedMetrics.totalFutureValue / (calculatedMetrics.aptSize > 0 ? calculatedMetrics.aptSize : 1));
                  const purchasePsfVal = Number(aptPsfRate) || (Number(aptCost) && Number(aptSize) ? Math.round(Number(aptCost) / Number(aptSize)) : 0);
                  const diffPsfVal = reqPsfVal - purchasePsfVal;
                  const diffPctVal = purchasePsfVal > 0 ? (diffPsfVal / purchasePsfVal) * 100 : 0;
                  const isAbove = diffPsfVal >= 0;
                  const diffWord = isAbove ? 'above' : 'below';

                  return (
                    <div className="mt-4 pt-4 border-t border-emerald-800/80">
                      <div className="bg-amber-400 text-slate-950 p-3.5 sm:p-4 rounded-xl border-2 border-amber-300 shadow-sm flex items-start space-x-3">
                        <div className="w-8 h-8 rounded-lg bg-amber-500/30 flex items-center justify-center shrink-0 mt-0.5 border border-amber-500/40">
                          <TrendingUp className="w-4 h-4 text-slate-950" />
                        </div>
                        <div className="text-xs sm:text-[13px] leading-relaxed">
                          <p className="font-medium text-slate-900">
                            To achieve the target XIRR of <span className="font-extrabold text-slate-950 underline decoration-slate-950/40">{targetXirrVal}%</span>, you need to sell your property at <span className="font-extrabold text-slate-950 underline decoration-slate-950/40">{formatIndianCurrency(reqPsfVal)} / sq. ft.</span>, which is <span className="font-extrabold text-slate-950">{formatIndianCurrency(Math.abs(diffPsfVal))} per sq. ft.</span> (<span className="font-extrabold text-slate-950">{Math.abs(diffPctVal).toFixed(1)}%</span>) {diffWord} the purchase rate of <span className="font-extrabold text-slate-950">{formatIndianCurrency(purchasePsfVal)} / sq. ft.</span>.
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Asset Comparison Benchmarks */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Alternative Investment Comparison
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-center">
                    <p className="text-[11px] text-slate-500 font-semibold">Fixed Deposit @ 6.0% p.a.</p>
                    <p className="text-base font-bold text-slate-900 mt-0.5">
                      {formatIndianCurrency(calculatedMetrics.totalFDValue)}
                    </p>
                    <p className="text-[10px] text-slate-400">{formatLakhStr(calculatedMetrics.totalFDValue)}</p>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-center">
                    <p className="text-[11px] text-slate-500 font-semibold">Mutual Funds @ 9.0% p.a.</p>
                    <p className="text-base font-bold text-slate-900 mt-0.5">
                      {formatIndianCurrency(calculatedMetrics.totalMFValue)}
                    </p>
                    <p className="text-[10px] text-slate-400">{formatLakhStr(calculatedMetrics.totalMFValue)}</p>
                  </div>

                  <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-center">
                    <p className="text-[11px] text-emerald-800 font-semibold">Custom (XIRR) @ {globalRate}% p.a.</p>
                    <p className="text-base font-bold text-emerald-950 mt-0.5">
                      {formatIndianCurrency(calculatedMetrics.totalFutureValue)}
                    </p>
                    <p className="text-[10px] text-emerald-700">{formatLakhStr(calculatedMetrics.totalFutureValue)}</p>
                  </div>
                </div>
              </div>

              {/* Target XIRR Pricing Matrix Table */}
              <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
                  <span>Target XIRR Pricing Matrix</span>
                  <span className="text-[10px] text-slate-300 font-normal">Scenario Pricing Sensitivity</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 font-bold text-slate-800 border-b border-slate-200">
                      <tr>
                        <th className="p-3">Target % XIRR</th>
                        <th className="p-3 text-right">Required Sale Price</th>
                        <th className="p-3 text-right">Net Profit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {targetRows.map((target, idx) => {
                        const targetRate = Number(target.ratePercent) || 0;
                        const reqPrice = calculateRequiredSalePriceForXIRR(
                          targetRate / 100,
                          calculatedMetrics.possDateObj,
                          milestones.map((m) => ({ amount: m.amount, dateStr: m.date }))
                        );
                        const netProfit = reqPrice - calculatedMetrics.totalPaid;
                        return (
                          <tr key={idx} className={target.isBase ? 'bg-amber-50/60 font-semibold' : 'bg-white'}>
                            <td className="p-3">
                              <div className="flex items-center space-x-2">
                                <input
                                  type="number"
                                  step="0.5"
                                  disabled={target.isBase}
                                  value={target.ratePercent === '' ? '' : target.ratePercent}
                                  onChange={(e) => {
                                    const val = e.target.value === '' ? ('' as any) : Number(e.target.value);
                                    setTargetRows((prev) =>
                                      prev.map((r, i) => {
                                        if (i === idx) {
                                          const updated = { ...r, ratePercent: val };
                                          return {
                                            ...updated,
                                            label: getDynamicTargetLabel(updated),
                                          };
                                        }
                                        return r;
                                      })
                                    );
                                  }}
                                  className={`w-20 px-2 py-1 text-xs border rounded font-bold ${
                                    target.isBase
                                      ? 'bg-slate-200 text-slate-700 border-slate-300 cursor-not-allowed select-none'
                                      : 'bg-white text-slate-900 border-slate-300 focus:ring-2 focus:ring-emerald-700'
                                  }`}
                                />
                                <span className="text-slate-700 font-medium">
                                  % XIRR
                                </span>
                                <span
                                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold inline-flex items-center ${
                                    target.isBase
                                      ? 'bg-amber-100 text-amber-900 border border-amber-300'
                                      : 'bg-slate-100 text-slate-700 border border-slate-200'
                                  }`}
                                >
                                  {getDynamicTargetLabel(target)}
                                </span>
                              </div>
                            </td>
                            <td className="p-3 text-right font-bold text-slate-900">
                              {formatIndianCurrency(reqPrice)}
                              <span className="block text-[10px] text-slate-400 font-normal">
                                {formatIndianCurrency(reqPrice / calculatedMetrics.aptSize)} / Sq. Ft.
                              </span>
                            </td>
                            <td className="p-3 text-right font-bold text-emerald-700">
                              {formatIndianCurrency(netProfit)}
                              <span className="block text-[10px] text-emerald-600 font-normal">
                                {formatIndianCurrency(netProfit / calculatedMetrics.aptSize)} / Sq. Ft.
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Compounding Future Value Line Chart */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-xs font-bold uppercase text-slate-800 flex items-center space-x-2">
                    <BarChart3 className="w-4 h-4 text-emerald-800" />
                    <span>Compounding Opportunity Future Value Timeline</span>
                  </h3>
                  <span className="text-[10px] text-slate-500 font-medium">
                    Cumulative capital outlays vs. cumulative compounded future value
                  </span>
                </div>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={calculatedMetrics.chartData} margin={{ top: 10, right: 15, left: 10, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                      <YAxis
                        tick={{ fontSize: 10 }}
                        tickFormatter={(v) => {
                          if (v >= 10000000) return `₹${(v / 10000000).toFixed(2)} Cr`;
                          if (v >= 100000) return `₹${(v / 100000).toFixed(1)} L`;
                          return `₹${v.toLocaleString('en-IN')}`;
                        }}
                      />
                      <Tooltip
                        formatter={(val: any, name: any) => [formatIndianCurrency(Number(val)), name]}
                        labelFormatter={(label: any, payload: any) => {
                          if (payload && payload.length > 0 && payload[0].payload) {
                            const p = payload[0].payload;
                            return `${p.fullName || label} (${p.dateStr || ''})`;
                          }
                          return label;
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Line
                        type="monotone"
                        dataKey="Cumulative Paid"
                        stroke="#94a3b8"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={{ r: 3.5, strokeWidth: 1 }}
                        activeDot={{ r: 6 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="Opportunity Future Value"
                        stroke="#d97706"
                        strokeWidth={2}
                        dot={{ r: 3.5, strokeWidth: 1 }}
                        activeDot={{ r: 6 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="Cumulative Future Value"
                        stroke="#143e2e"
                        strokeWidth={3}
                        dot={{ r: 4, strokeWidth: 1 }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Lead Capture Modal for PDF Download */}
      {calculatedMetrics && (
        <LeadModal
          isOpen={isLeadModalOpen}
          onClose={() => setIsLeadModalOpen(false)}
          toolName="Investment Future Value Analysis"
          toolSubtitle="Compounding & Required Exit Realization Schedule"
          summaryDetails={{
            'Apartment Cost': formatIndianCurrency(aptCost),
            'Possession / Exit Date': formatDDMMYYYY(possessionDate),
            'Expected Return (XIRR)': `${globalRate}% p.a.`,
            'Total Paid Outlay': formatIndianCurrency(calculatedMetrics.totalPaid),
            'Profit on Capital Deployed': formatIndianCurrency(calculatedMetrics.opportunityCost),
            'Required Exit Value': formatIndianCurrency(calculatedMetrics.totalFutureValue),
            'Exit Per Sq. Ft. Rate': `${formatIndianCurrency(calculatedMetrics.totalFutureValue / calculatedMetrics.aptSize)} / sq. ft.`,
          }}
          onConfirmDownload={(leadInfo) => {
            return generateFutureValuePDF(
              {
                aptSize,
                aptPsfRate,
                aptCost,
                possessionDate,
                globalRate,
                milestones,
                metrics: calculatedMetrics,
                targetRows: targetRows.map((r) => ({
                  ...r,
                  label: getDynamicTargetLabel(r),
                })),
              },
              leadInfo
            );
          }}
        />
      )}
    </div>
  );
};
