import React, { useState, useMemo, useRef } from 'react';
import {
  Plus,
  Trash2,
  LineChart as ChartIcon,
  Calendar,
  IndianRupee,
  Calculator,
  RotateCcw,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  X,
  HelpCircle,
  ArrowDownRight,
  ArrowUpRight,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { MilestoneItem } from '../types';
import { formatIndianCurrency, formatDDMMYYYY, getUIDateString, getTimeHorizonLabel } from '../utils/formatters';
import { calculateXIRR } from '../utils/xirrSolver';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { generateXIRRPDF } from './PDFReport';
import { LeadModal } from './LeadModal';

const generateMilestoneId = (prefix: string = 'xirr_ms'): string => {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
};

export const XIRRCalculator: React.FC = () => {
  const initialMilestones: MilestoneItem[] = [
    { id: 'xirr_init_1', name: 'Booking Allocation (30%)', type: 'outflow', amount: 3000000, percentage: 30, date: '2026-04-01' },
    { id: 'xirr_init_2', name: 'Excavation Trigger (20%)', type: 'outflow', amount: 2000000, percentage: 20, date: '2026-12-15' },
    { id: 'xirr_init_3', name: 'Interim Yield / Rental (5%)', type: 'inflow', amount: 500000, percentage: 5, date: '2027-06-30' },
    { id: 'xirr_init_4', name: 'Superstructure Slab (50%)', type: 'outflow', amount: 5000000, percentage: 50, date: '2027-11-15' },
  ];

  // Spatial Inputs
  const [aptSize, setAptSize] = useState<number | ''>(2000);
  const [aptPsfRate, setAptPsfRate] = useState<number | ''>(5000);
  const [aptCost, setAptCost] = useState<number | ''>(10000000);

  // General Inputs
  const [possessionDate, setPossessionDate] = useState<string>('2028-12-31');
  const [exitPrice, setExitPrice] = useState<number | ''>(15000000);

  // Payment Inflows and Outflows Milestones
  const [milestones, setMilestones] = useState<MilestoneItem[]>(initialMilestones);

  // Scenario Exit Prices: Row 1 (Base - 2%), Row 3 (Base + 2%)
  const [scenarioMinus2, setScenarioMinus2] = useState<number | ''>(14700000); // 15000000 * 0.98
  const [scenarioPlus2, setScenarioPlus2] = useState<number | ''>(15300000); // 15000000 * 1.02
  const [isLeadModalOpen, setIsLeadModalOpen] = useState<boolean>(false);

  const [calcKey, setCalcKey] = useState<number>(0);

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
    setExitPrice('');
    setScenarioMinus2('');
    setScenarioPlus2('');
    setMilestones([
      {
        id: generateMilestoneId('reset'),
        name: 'Initial Investment Outflow',
        type: 'outflow',
        amount: '' as any,
        percentage: '' as any,
        date: '',
      },
    ]);
    setScenarioMinus2('');
    setScenarioPlus2('');
    setCsvStatus(null);
    setShowCsvHelp(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setCalcKey((prev) => prev + 1);
  };

  const handleExitPriceChange = (val: number | '') => {
    setExitPrice(val);
    if (val !== '' && Number(val) > 0) {
      const num = Number(val);
      setScenarioMinus2(Math.round(num * 0.98));
      setScenarioPlus2(Math.round(num * 1.02));
    } else {
      setScenarioMinus2('');
      setScenarioPlus2('');
    }
  };

  // Sync spatial fields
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

  // Milestone row listeners
  const handleMilestoneTypeChange = (id: string, type: 'outflow' | 'inflow') => {
    setMilestones((prev) =>
      prev.map((m) => (m.id === id ? { ...m, type } : m))
    );
  };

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

  const handleAddMilestone = (type: 'outflow' | 'inflow' = 'outflow') => {
    const stageNum = milestones.length + 1;
    const newId = generateMilestoneId('tx');
    const typeLabel = type === 'inflow' ? 'Inflow' : 'Outflow';
    setMilestones((prev) => [
      ...prev,
      {
        id: newId,
        name: `Payment ${typeLabel} ${stageNum}`,
        type,
        amount: '' as any,
        percentage: '' as any,
        date: possessionDate || '2028-12-31',
      },
    ]);
  };

  const handleRemoveMilestone = (id: string) => {
    if (milestones.length <= 1) {
      return;
    }
    setMilestones((prev) => prev.filter((m) => m.id !== id));
  };

  // Date parsing helper
  const parseCSVDate = (dateStr: string): string => {
    if (!dateStr) return '';
    const trimmed = dateStr.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    const dmyMatch = trimmed.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
    if (dmyMatch) {
      const p1 = parseInt(dmyMatch[1], 10);
      const p2 = parseInt(dmyMatch[2], 10);
      const y = dmyMatch[3];
      let d = p1;
      let m = p2;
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
    const text = csvText.replace(/^\uFEFF/, '');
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
      { name: 'Booking Allocation (Outflow)', type: 'Outflow', date: '2026-04-01', pct: 30, amt: Math.round(cost * 0.30) },
      { name: 'Excavation Trigger (Outflow)', type: 'Outflow', date: '2026-12-15', pct: 20, amt: Math.round(cost * 0.20) },
      { name: 'Interim Yield / Rental Distribution (Inflow)', type: 'Inflow', date: '2027-06-30', pct: 5, amt: Math.round(cost * 0.05) },
      { name: 'Superstructure Slab (Outflow)', type: 'Outflow', date: '2027-11-15', pct: 50, amt: Math.round(cost * 0.50) },
    ];

    let csv = 'Transaction Name,Flow Type (Outflow/Inflow),Due Date (YYYY-MM-DD),Percentage,Amount\r\n';
    sampleStages.forEach((s) => {
      csv += `"${s.name}",${s.type},${s.date},${s.pct},${s.amt}\r\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'sample_payment_inflow_outflow.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Import Payment Plan CSV with Inflow/Outflow awareness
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
        let typeIdx = -1;
        let dateIdx = -1;
        let pctIdx = -1;
        let amtIdx = -1;

        normHeader.forEach((h, idx) => {
          if (h.includes('flow') || h.includes('type') || h.includes('nature') || h.includes('direction') || h.includes('category') || h.includes('kind') || h.includes('inout')) {
            if (typeIdx === -1) typeIdx = idx;
          } else if (h.includes('name') || h.includes('stage') || h.includes('milestone') || h.includes('particular') || h.includes('desc') || h.includes('item') || h.includes('trans')) {
            if (nameIdx === -1) nameIdx = idx;
          } else if (h.includes('date') || h.includes('due') || h.includes('timeline') || h.includes('month') || h.includes('period')) {
            if (dateIdx === -1) dateIdx = idx;
          } else if (h.includes('percent') || h.includes('pct') || h.includes('%') || h.includes('share') || h.includes('ratio')) {
            if (pctIdx === -1) pctIdx = idx;
          } else if (h.includes('amount') || h.includes('outlay') || h.includes('cost') || h.includes('price') || h.includes('value') || h.includes('inr')) {
            if (amtIdx === -1) amtIdx = idx;
          }
        });

        const isHeaderRow = nameIdx !== -1 || typeIdx !== -1 || dateIdx !== -1 || pctIdx !== -1 || amtIdx !== -1;
        const dataRows = isHeaderRow ? rows.slice(1) : rows;

        if (dataRows.length === 0) {
          setCsvStatus({ type: 'error', message: 'The CSV contains only headers without any data rows.' });
          return;
        }

        const finalNameIdx = nameIdx !== -1 ? nameIdx : 0;
        const finalTypeIdx = typeIdx;
        const finalDateIdx = dateIdx !== -1 ? dateIdx : (typeIdx !== -1 ? 2 : 1);
        const finalPctIdx = pctIdx !== -1 ? pctIdx : (typeIdx !== -1 ? 3 : 2);
        const finalAmtIdx = amtIdx !== -1 ? amtIdx : (typeIdx !== -1 ? 4 : 3);

        const currentCost = Number(aptCost) || 0;
        let parsedMilestones: MilestoneItem[] = [];
        let totalImportedOutflows = 0;
        let totalImportedInflows = 0;

        dataRows.forEach((row, idx) => {
          const rawName = row[finalNameIdx] || `Transaction ${idx + 1}`;
          const rawType = finalTypeIdx !== -1 && row[finalTypeIdx] ? row[finalTypeIdx].toLowerCase().trim() : '';
          const rawDate = row[finalDateIdx] || '';
          const rawPct = row[finalPctIdx] || '';
          const rawAmt = row[finalAmtIdx] || '';

          const cleanPct = rawPct ? parseFloat(rawPct.replace(/[^\d.-]/g, '')) : NaN;
          const cleanAmt = rawAmt ? parseFloat(rawAmt.replace(/[^\d.-]/g, '')) : NaN;

          let amount = !isNaN(cleanAmt) ? Math.round(Math.abs(cleanAmt)) : 0;
          let percentage = !isNaN(cleanPct) && cleanPct > 0 ? Number(cleanPct.toFixed(2)) : 0;

          // Determine Inflow vs Outflow
          let type: 'outflow' | 'inflow' = 'outflow';
          if (rawType.includes('in') || rawType.includes('credit') || rawType.includes('+') || rawType.includes('receipt') || rawType.includes('return') || rawType.includes('yield') || rawType.includes('dividend') || rawType.includes('exit')) {
            type = 'inflow';
          } else if (rawType.includes('out') || rawType.includes('debit') || rawType.includes('-') || rawType.includes('expense') || rawType.includes('payment') || rawType.includes('outlay')) {
            type = 'outflow';
          } else if (cleanAmt < 0) {
            type = 'outflow';
          } else if (rawName.toLowerCase().includes('inflow') || rawName.toLowerCase().includes('rental') || rawName.toLowerCase().includes('dividend') || rawName.toLowerCase().includes('yield') || rawName.toLowerCase().includes('exit') || rawName.toLowerCase().includes('proceeds')) {
            type = 'inflow';
          }

          if (amount > 0 && percentage === 0 && currentCost > 0) {
            percentage = Number(((amount / currentCost) * 100).toFixed(2));
          } else if (percentage > 0 && amount === 0 && currentCost > 0) {
            amount = Math.round((percentage / 100) * currentCost);
          }

          const parsedDate = parseCSVDate(rawDate) || possessionDate || '2027-01-01';

          if (type === 'inflow') {
            totalImportedInflows += amount;
          } else {
            totalImportedOutflows += amount;
          }

          parsedMilestones.push({
            id: generateMilestoneId(`csv_${idx + 1}`),
            name: rawName.trim() || `Transaction ${idx + 1}`,
            type,
            amount: amount as any,
            percentage: percentage as any,
            date: parsedDate,
          });
        });

        if (parsedMilestones.length === 0) {
          setCsvStatus({ type: 'error', message: 'Could not extract valid milestones from CSV.' });
          return;
        }

        if ((aptCost === '' || Number(aptCost) === 0) && totalImportedOutflows > 0) {
          setAptCost(totalImportedOutflows);
          if (Number(aptSize) > 0) {
            setAptPsfRate(Math.round(totalImportedOutflows / Number(aptSize)));
          }
        }

        setMilestones(parsedMilestones);
        setCsvStatus({
          type: 'success',
          message: `Imported ${parsedMilestones.length} payment transactions successfully (Outflows: ${formatIndianCurrency(totalImportedOutflows)}, Inflows: ${formatIndianCurrency(totalImportedInflows)}).`,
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

  // Compute Performance Metrics based on Payment Inflows & Outflows
  const calculatedMetrics = useMemo(() => {
    const size = Number(aptSize) > 0 ? Number(aptSize) : 1;
    const numExitPrice = Number(exitPrice) || 0;
    const exitDateObj = possessionDate ? new Date(possessionDate) : null;
    const hasValidExitDate = exitDateObj instanceof Date && !isNaN(exitDateObj.getTime());

    let totalOutflows = 0;
    let totalInflowsMilestones = 0;

    const rawList: {
      id: string;
      name: string;
      type: 'outflow' | 'inflow';
      dateObj: Date;
      dateStr: string;
      amount: number;
      cashFlow: number;
    }[] = [];

    milestones.forEach((m) => {
      const amt = Number(m.amount) || 0;
      if (m.date && amt > 0) {
        const mDate = new Date(m.date);
        if (!isNaN(mDate.getTime())) {
          const type: 'outflow' | 'inflow' = m.type === 'inflow' ? 'inflow' : 'outflow';
          if (type === 'inflow') {
            totalInflowsMilestones += amt;
            rawList.push({
              id: m.id,
              name: m.name || 'Payment Inflow',
              type: 'inflow',
              dateObj: mDate,
              dateStr: getUIDateString(mDate),
              amount: amt,
              cashFlow: amt, // Positive inflow
            });
          } else {
            totalOutflows += amt;
            rawList.push({
              id: m.id,
              name: m.name || 'Payment Outflow',
              type: 'outflow',
              dateObj: mDate,
              dateStr: getUIDateString(mDate),
              amount: amt,
              cashFlow: -amt, // Negative outflow
            });
          }
        }
      }
    });

    // Check terminal exit realization from top card
    const hasTerminalExit = numExitPrice > 0 && hasValidExitDate;
    const totalInflows = totalInflowsMilestones + (hasTerminalExit ? numExitPrice : 0);

    // Validation: Need at least one outflow and at least one inflow
    if (rawList.length === 0 || totalOutflows === 0 || totalInflows === 0) {
      return null;
    }

    // Build complete cash flows array including terminal exit if provided
    const allItems = [...rawList];
    if (hasTerminalExit && exitDateObj) {
      allItems.push({
        id: 'terminal-exit',
        name: 'Terminal Exit / Sale Realisation',
        type: 'inflow',
        dateObj: exitDateObj,
        dateStr: getUIDateString(exitDateObj),
        amount: numExitPrice,
        cashFlow: numExitPrice,
      });
    }

    // Strict chronological sort by payment due / transaction date
    allItems.sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());
    const initialDate = allItems[0].dateObj;
    const terminalDate = allItems[allItems.length - 1].dateObj;

    const totalDays = Math.max(1, Math.round((terminalDate.getTime() - initialDate.getTime()) / (1000 * 60 * 60 * 24)));
    const totalYearsHorizon = Math.max(0.05, totalDays / 365);
    const timeHorizonLabel = getTimeHorizonLabel(initialDate, terminalDate);

    // Build arrays for calculateXIRR
    const allCFs: number[] = allItems.map((item) => item.cashFlow);
    const allDates: Date[] = allItems.map((item) => item.dateObj);

    // Compute Global XIRR
    const globalXIRR = calculateXIRR(allCFs, allDates);
    const netProfit = totalInflows - totalOutflows;
    const globalROI = totalOutflows > 0 ? (netProfit / totalOutflows) * 100 : 0;
    const globalCAGR = totalOutflows > 0 && totalInflows > 0 ? (Math.pow(totalInflows / totalOutflows, 1 / totalYearsHorizon) - 1) * 100 : 0;
    const moic = totalOutflows > 0 ? totalInflows / totalOutflows : 1;

    // Build Chronological Ledger Rows with Compounded Exit Valuation
    let cumInvested = 0;
    let cumOutflows = 0;
    let cumInflows = 0;
    const chartData: any[] = [];

    const ledgerRows = allItems.map((item, idx) => {
      const daysToTerminal = Math.max(0, Math.round((terminalDate.getTime() - item.dateObj.getTime()) / (1000 * 60 * 60 * 24)));
      const t = daysToTerminal / 365;

      // Compounded future value at exit horizon
      const valAtExit = item.type === 'outflow'
        ? Math.round(item.amount * Math.pow(1 + Math.max(-0.99, globalXIRR), t))
        : Math.round(item.amount);

      const segROI = item.type === 'outflow' && item.amount > 0 ? ((valAtExit - item.amount) / item.amount) * 100 : 0;
      const segCAGR = t > 0 && item.type === 'outflow' ? (Math.pow(valAtExit / item.amount, 1 / t) - 1) * 100 : 0;

      if (item.type === 'outflow') {
        cumOutflows += item.amount;
        cumInvested += item.amount;
      } else {
        cumInflows += item.amount;
        cumInvested -= item.amount;
      }

      // Calculate mathematically exact Asset Growth Vector at this milestone date:
      // Each past outflow (k <= idx) compounded from its transaction date to this milestone date at globalXIRR,
      // minus each prior interim inflow (k < idx) compounded to this milestone date.
      const tI = item.dateObj.getTime();
      const r = Math.max(-0.99, globalXIRR);
      let assetGrowthVal = 0;

      for (let k = 0; k <= idx; k++) {
        const prev = allItems[k];
        const daysDiff = Math.max(0, Math.round((tI - prev.dateObj.getTime()) / (1000 * 60 * 60 * 24)));
        const tYears = daysDiff / 365;
        const factor = Math.pow(1 + r, tYears);

        if (prev.type === 'outflow') {
          assetGrowthVal += prev.amount * factor;
        } else if (k < idx) {
          // Prior distributed inflow: subtracted because it was taken out of the investment
          assetGrowthVal -= prev.amount * factor;
        }
      }

      chartData.push({
        name: item.name.length > 18 ? `${item.name.slice(0, 18)}...` : item.name,
        fullName: item.name,
        dateStr: item.dateStr,
        'Cumulative Outflows': cumOutflows,
        'Cumulative Inflows': cumInflows,
        'Net Capital Deployed': Math.max(0, cumInvested),
        'Asset Growth Vector': Math.max(0, Math.round(assetGrowthVal)),
      });

      return {
        ...item,
        valAtExit,
        segROI,
        segCAGR,
        cumInvested,
      };
    });

    return {
      totalOutflows,
      totalInflows,
      netProfit,
      exitPrice: numExitPrice,
      globalXIRR: globalXIRR * 100,
      globalROI,
      globalCAGR,
      moic,
      totalYearsHorizon,
      timeHorizonLabel,
      initialDate,
      terminalDate,
      terminalDateStr: getUIDateString(terminalDate),
      aptSize: size,
      ledgerRows,
      chartData,
      allCFs,
      allDates,
      rawList,
      hasTerminalExit,
    };
  }, [milestones, possessionDate, exitPrice, aptSize, calcKey]);

  // Overall milestone totals for UI summary bar
  const summaryOutflows = milestones.reduce((sum, m) => sum + (m.type !== 'inflow' ? Number(m.amount) || 0 : 0), 0);
  const summaryInflows = milestones.reduce((sum, m) => sum + (m.type === 'inflow' ? Number(m.amount) || 0 : 0), 0);
  const summaryAllocPct = milestones.reduce((sum, m) => sum + (m.type !== 'inflow' ? Number(m.percentage) || 0 : 0), 0);

  // Helper for computing sensitivity scenario row metrics
  const getScenarioRowData = (scenarioVal: number | '', fallbackLabel: string) => {
    const num = Number(scenarioVal) || 0;
    const base = Number(calculatedMetrics?.exitPrice || exitPrice || 0);

    let label = fallbackLabel;
    if (num > 0 && base > 0) {
      const pct = ((num - base) / base) * 100;
      if (Math.abs(pct) < 0.01) {
        label = 'Base Case';
      } else {
        const absPct = Math.abs(pct);
        const diffStr = Number(absPct.toFixed(2)) % 1 === 0 ? absPct.toFixed(0) : absPct.toFixed(1);
        label = pct < 0 ? `Base Case minus ${diffStr}%` : `Base Case plus ${diffStr}%`;
      }
    }

    if (num <= 0 || !calculatedMetrics) {
      return {
        num: 0,
        label,
        psfRateStr: '-',
        totalInflowStr: '-',
        netProfitStr: '-',
        netProfitNum: 0,
        xirrStr: '-',
        roiStr: '-',
        cagrStr: '-',
      };
    }
    const scheduleOutflows = calculatedMetrics.totalOutflows;
    const scheduleInflowsMilestones = calculatedMetrics.rawList.reduce(
      (sum, m) => sum + (m.type === 'inflow' ? m.amount : 0),
      0
    );
    const scenarioTotalInflows = scheduleInflowsMilestones + num;
    const scenarioNetProfit = scenarioTotalInflows - scheduleOutflows;
    const scenarioROI = scheduleOutflows > 0 ? (scenarioNetProfit / scheduleOutflows) * 100 : 0;
    const scenarioCAGR =
      scheduleOutflows > 0 && scenarioTotalInflows > 0
        ? (Math.pow(scenarioTotalInflows / scheduleOutflows, 1 / calculatedMetrics.totalYearsHorizon) - 1) * 100
        : 0;

    const targetCF = calculatedMetrics.rawList.map((m) => m.cashFlow);
    const targetDates = calculatedMetrics.rawList.map((m) => m.dateObj);
    targetCF.push(num);
    targetDates.push(calculatedMetrics.terminalDate);

    const targetXIRR = calculateXIRR(targetCF, targetDates) * 100;

    return {
      num,
      label,
      psfRateStr: formatIndianCurrency(num / calculatedMetrics.aptSize),
      totalInflowStr: formatIndianCurrency(scenarioTotalInflows),
      netProfitStr: formatIndianCurrency(scenarioNetProfit),
      netProfitNum: scenarioNetProfit,
      xirrStr: `${targetXIRR.toFixed(2)}%`,
      roiStr: `${scenarioROI.toFixed(2)}%`,
      cagrStr: `${scenarioCAGR.toFixed(2)}%`,
    };
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="bg-emerald-950 text-white p-6 rounded-2xl shadow-lg border border-emerald-800">
        <p className="text-amber-400 font-semibold text-xs tracking-wider uppercase mb-1">
          Andlay Estates Advisory
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold font-serif text-white">
          Real Estate - Return & Performance Calculator (XIRR)
        </h1>
        <p className="text-emerald-200 text-xs sm:text-sm mt-2 max-w-3xl leading-relaxed">
          Compute your Extended Internal Rate of Return (XIRR), absolute profit, ROI %, and CAGR across multi-stage payment inflows and outflows.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* INPUTS PANEL */}
        <div className="lg:col-span-5 space-y-6">
          {/* Spatial & Exit Price Inputs */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-2 flex items-center space-x-2">
              <IndianRupee className="w-4 h-4 text-emerald-800" />
              <span>Investment & Exit Valuation</span>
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
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Exit / Sale Date
                </label>
                <input
                  type="date"
                  value={possessionDate}
                  onChange={(e) => setPossessionDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Exit Consideration (₹)
                </label>
                <input
                  type="number"
                  value={exitPrice === '' ? '' : exitPrice}
                  onChange={(e) => handleExitPriceChange(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-700 font-bold text-emerald-900"
                  placeholder="e.g. 1,50,00,000"
                />
              </div>
            </div>
            <p className="text-[10px] text-slate-500 italic">
              Note: You can specify the terminal exit consideration here, or add interim/final inflows directly in the schedule below.
            </p>
          </div>

          {/* Payment Inflow and Outflow Schedule */}
          <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center space-x-2">
                  <Calendar className="w-4 h-4 text-emerald-800" />
                  <span>Payment Inflow and Outflow</span>
                </h2>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Track construction disbursements (outflows) & interim yields/proceeds (inflows)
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
                  onClick={() => setShowCsvHelp((prev) => !prev)}
                  title="Standardization format guide"
                  className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100 transition-colors"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Quick Add Buttons for Outflow & Inflow */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleAddMilestone('outflow')}
                className="flex-1 py-1.5 px-2 text-xs font-semibold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg flex items-center justify-center space-x-1.5 transition-colors cursor-pointer shadow-2xs"
              >
                <ArrowDownRight className="w-3.5 h-3.5 text-rose-600" />
                <span>+ Add Outflow (-)</span>
              </button>
              <button
                type="button"
                onClick={() => handleAddMilestone('inflow')}
                className="flex-1 py-1.5 px-2 text-xs font-semibold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-lg flex items-center justify-center space-x-1.5 transition-colors cursor-pointer shadow-2xs"
              >
                <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                <span>+ Add Inflow (+)</span>
              </button>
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
                    className="text-amber-800 hover:text-amber-950 p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Your CSV can contain columns: <code className="bg-amber-100/90 text-amber-900 px-1 py-0.5 rounded font-mono text-[10px] font-bold">Transaction Name, Flow Type, Due Date, Percentage, Amount</code>.
                  Flow Type supports <code className="bg-amber-100/90 text-amber-900 px-1 py-0.5 rounded font-mono text-[10px]">Outflow</code> (disbursements/calls) or <code className="bg-amber-100/90 text-amber-900 px-1 py-0.5 rounded font-mono text-[10px]">Inflow</code> (dividends/rentals/exit).
                  Dates support <code className="bg-amber-100/90 text-amber-900 px-1 py-0.5 rounded font-mono text-[10px]">YYYY-MM-DD</code> or <code className="bg-amber-100/90 text-amber-900 px-1 py-0.5 rounded font-mono text-[10px]">DD/MM/YYYY</code>.
                </p>
                <div className="pt-0.5 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleDownloadSampleCSV}
                    className="text-[11px] font-bold text-amber-900 hover:text-amber-950 underline flex items-center space-x-1 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    <span>Download sample_payment_inflow_outflow.csv</span>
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

            {/* Payment Inflow & Outflow Summary Bar */}
            <div className="grid grid-cols-3 gap-2 px-3 py-2 bg-slate-100/80 border border-slate-200 rounded-lg text-[11px]">
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-semibold">Total Outflows (-)</span>
                <span className="font-bold text-rose-700">{formatIndianCurrency(summaryOutflows)}</span>
                <span className="text-[10px] text-slate-400 block">{summaryAllocPct.toFixed(1)}% of cost</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-semibold">Schedule Inflows (+)</span>
                <span className="font-bold text-emerald-700">{formatIndianCurrency(summaryInflows)}</span>
                <span className="text-[10px] text-slate-400 block">{milestones.filter((m) => m.type === 'inflow').length} transactions</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-semibold">Net Invested</span>
                <span className="font-bold text-slate-900">{formatIndianCurrency(Math.max(0, summaryOutflows - summaryInflows))}</span>
                <span className="text-[10px] text-slate-400 block">{milestones.length} total items</span>
              </div>
            </div>

            {/* Milestones List */}
            <div className="space-y-3">
              {milestones.map((m) => {
                const isInflow = m.type === 'inflow';
                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl border transition-all space-y-2.5 ${
                      isInflow
                        ? 'bg-emerald-50/50 border-emerald-200'
                        : 'bg-slate-50/80 border-slate-200'
                    }`}
                  >
                    {/* Header: Name, Flow Type Toggle, Delete */}
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={m.name}
                        onChange={(e) => handleMilestoneNameChange(m.id, e.target.value)}
                        className="font-semibold text-xs text-slate-900 bg-transparent border-b border-dashed border-slate-300 focus:outline-none flex-1"
                        placeholder={isInflow ? 'e.g. Interim Rental Yield' : 'e.g. Booking Allocation (30%)'}
                      />

                      {/* Inflow / Outflow Toggle Badge */}
                      <div className="flex items-center rounded-lg border border-slate-300 overflow-hidden text-[10px] font-bold shrink-0">
                        <button
                          type="button"
                          onClick={() => handleMilestoneTypeChange(m.id, 'outflow')}
                          className={`px-2 py-0.5 cursor-pointer transition-colors ${
                            !isInflow
                              ? 'bg-rose-700 text-white shadow-xs'
                              : 'bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          Outflow (-)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMilestoneTypeChange(m.id, 'inflow')}
                          className={`px-2 py-0.5 cursor-pointer transition-colors ${
                            isInflow
                              ? 'bg-emerald-700 text-white shadow-xs'
                              : 'bg-white text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          Inflow (+)
                        </button>
                      </div>

                      {milestones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveMilestone(m.id)}
                          className="text-slate-400 hover:text-red-600 p-1 cursor-pointer"
                          title="Delete transaction"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="text-[10px] font-semibold text-slate-600 block">
                          {isInflow ? 'Inflow (₹)' : 'Outflow (₹)'}
                        </label>
                        <input
                          type="number"
                          value={m.amount === '' ? '' : m.amount}
                          onChange={(e) => handleMilestoneAmountChange(m.id, e.target.value === '' ? '' : Number(e.target.value))}
                          placeholder={isInflow ? 'e.g. 5,00,000' : 'e.g. 30,00,000'}
                          className={`w-full px-2 py-1 text-xs border rounded font-semibold bg-white ${
                            isInflow ? 'border-emerald-300 text-emerald-900' : 'border-slate-300 text-slate-900'
                          }`}
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-semibold text-slate-600 block">% Share</label>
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
                        <label className="text-[10px] font-semibold text-slate-600 block">Due / Value Date</label>
                        <input
                          type="date"
                          value={m.date}
                          onChange={(e) => handleMilestoneDateChange(m.id, e.target.value)}
                          className="w-full px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={handleCalculate}
                className="w-full py-2.5 bg-emerald-900 text-amber-300 hover:bg-emerald-950 font-bold rounded-lg shadow-md transition-all flex items-center justify-center space-x-2 text-xs sm:text-sm cursor-pointer"
              >
                <Calculator className="w-4 h-4" />
                <span>Calculate XIRR</span>
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg border border-slate-300 transition-all flex items-center justify-center space-x-2 text-xs sm:text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset Form</span>
              </button>
            </div>
          </div>
        </div>

        {/* RESULTS & SCORECARDS PANEL */}
        <div className="lg:col-span-7 space-y-6">
          {!calculatedMetrics && (
            <div className="bg-white rounded-xl shadow-xs border border-slate-200 p-8 text-center space-y-3">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-800 rounded-full flex items-center justify-center mx-auto">
                <Calculator className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Awaiting Calculation Input</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Provide at least one <strong>Payment Outflow (-)</strong> and one <strong>Payment Inflow (+)</strong> (or an Exit Consideration above), then click <strong>Calculate XIRR</strong> to view annualized returns.
              </p>
            </div>
          )}
          {calculatedMetrics && (
            <>
              {/* Export PDF Action Bar */}
              <div className="bg-gradient-to-r from-emerald-950 to-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-md border border-emerald-800">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center space-x-2">
                    <TrendingUp className="w-4 h-4 text-amber-400" />
                    <span>XIRR Performance Analysis</span>
                  </h3>
                  <p className="text-xs text-emerald-200 mt-0.5">
                    Invested Outflows {formatIndianCurrency(calculatedMetrics.totalOutflows)} → Realised Inflows {formatIndianCurrency(calculatedMetrics.totalInflows)}
                  </p>
                </div>
                <button
                  type="button"
                  id="xirr-download-pdf-btn"
                  onClick={() => setIsLeadModalOpen(true)}
                  className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs rounded-lg transition-colors flex items-center space-x-1.5 shadow-xs cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Report (PDF)</span>
                </button>
              </div>

              {/* Total Portfolio Cash Flow Summary - Dedicated Section */}
              <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Wallet className="w-4 h-4 text-emerald-400" />
                    <span className="text-xs font-bold uppercase tracking-wider">
                      Total Portfolio Cash Flow Summary
                    </span>
                  </div>
                  <span className="text-[10px] text-emerald-300 font-semibold bg-emerald-950 px-2 py-0.5 rounded-full border border-emerald-800">
                    Consolidated Portfolio Performance
                  </span>
                </div>

                <div className="p-4 sm:p-5">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                    {/* 1. Duration */}
                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                      <p className="text-[11px] uppercase text-slate-500 font-semibold">Duration</p>
                      <p className="text-base sm:text-lg font-extrabold text-slate-900 leading-tight">
                        {calculatedMetrics.timeHorizonLabel}
                      </p>
                      <p className="text-[10px] text-slate-500 font-medium">
                        {calculatedMetrics.totalYearsHorizon.toFixed(2)} Yrs ({formatDDMMYYYY(calculatedMetrics.initialDate)} to {formatDDMMYYYY(calculatedMetrics.terminalDate)})
                      </p>
                    </div>

                    {/* 2. Total Outflow */}
                    <div className="bg-rose-50/60 p-3.5 rounded-xl border border-rose-200 space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] uppercase text-rose-800 font-semibold">Total Outflow</p>
                        <span className="w-2 h-2 rounded-full bg-rose-500 inline-block"></span>
                      </div>
                      <p className="text-base sm:text-lg font-extrabold text-rose-700">
                        -{formatIndianCurrency(calculatedMetrics.totalOutflows)}
                      </p>
                      <p className="text-[10px] text-rose-600 font-medium">Invested Capital Outflow</p>
                    </div>

                    {/* 3. Total Inflow */}
                    <div className="bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-200 space-y-1">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] uppercase text-emerald-800 font-semibold">Total Inflow</p>
                        <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                      </div>
                      <p className="text-base sm:text-lg font-extrabold text-emerald-700">
                        +{formatIndianCurrency(calculatedMetrics.totalInflows)}
                      </p>
                      <p className="text-[10px] text-emerald-600 font-medium">Realised Cash Inflow</p>
                    </div>

                    {/* 4. Net Profit */}
                    <div className={`p-3.5 rounded-xl border space-y-1 ${
                      calculatedMetrics.netProfit >= 0 ? 'bg-emerald-50/90 border-emerald-300' : 'bg-rose-50/90 border-rose-300'
                    }`}>
                      <p className={`text-[11px] uppercase font-semibold ${
                        calculatedMetrics.netProfit >= 0 ? 'text-emerald-800' : 'text-rose-800'
                      }`}>
                        Net Profit
                      </p>
                      <p className={`text-base sm:text-lg font-extrabold ${
                        calculatedMetrics.netProfit >= 0 ? 'text-emerald-900' : 'text-rose-900'
                      }`}>
                        {formatIndianCurrency(calculatedMetrics.netProfit)}
                      </p>
                      <p className={`text-[10px] font-medium ${
                        calculatedMetrics.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}>
                        Net Capital Gain / Realisation
                      </p>
                    </div>

                    {/* 5. XIRR */}
                    <div className="bg-emerald-950 text-white p-3.5 rounded-xl border border-emerald-800 space-y-1 shadow-xs">
                      <p className="text-[11px] uppercase text-amber-300 font-semibold">XIRR</p>
                      <p className="text-xl sm:text-2xl font-extrabold text-white">
                        {calculatedMetrics.globalXIRR.toFixed(2)}%
                      </p>
                      <p className="text-[10px] text-emerald-200">Annualized Internal Rate of Return</p>
                    </div>

                    {/* 6. ROI */}
                    <div className="bg-amber-50/60 p-3.5 rounded-xl border border-amber-200 space-y-1">
                      <p className="text-[11px] uppercase text-amber-900 font-semibold">ROI</p>
                      <p className="text-xl sm:text-2xl font-extrabold text-amber-950">
                        {calculatedMetrics.globalROI.toFixed(2)}%
                      </p>
                      <p className="text-[10px] text-amber-800 font-medium">Total Return on Outflow</p>
                    </div>

                    {/* 7. CAGR */}
                    <div className="bg-teal-50/60 p-3.5 rounded-xl border border-teal-200 space-y-1">
                      <p className="text-[11px] uppercase text-teal-900 font-semibold">CAGR</p>
                      <p className="text-xl sm:text-2xl font-extrabold text-teal-950">
                        {calculatedMetrics.globalCAGR.toFixed(2)}%
                      </p>
                      <p className="text-[10px] text-teal-800 font-medium">Compound Annual Growth Rate</p>
                    </div>

                    {/* 8. Multiple (MOIC) */}
                    <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-1">
                      <p className="text-[11px] uppercase text-slate-600 font-semibold">Multiple (MOIC)</p>
                      <p className="text-xl sm:text-2xl font-extrabold text-slate-900">
                        {calculatedMetrics.moic.toFixed(2)}x
                      </p>
                      <p className="text-[10px] text-slate-500 font-medium">Money Multiple Realised</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Exit Price Scenario Sensitivity Matrix */}
              <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
                  <span>Exit Price Scenario Sensitivity Matrix</span>
                  <span className="text-[10px] text-slate-300 font-normal">Base Case minus / plus 2% Scenario Sensitivity</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 font-bold text-slate-800 border-b border-slate-200">
                      <tr>
                        <th className="p-3">Exit Scenario Valuation (₹)</th>
                        <th className="p-3 text-right">Rate / Sq. Ft.</th>
                        <th className="p-3 text-right">Total Inflow</th>
                        <th className="p-3 text-right">Net Profit</th>
                        <th className="p-3 text-right">% XIRR</th>
                        <th className="p-3 text-right">% ROI</th>
                        <th className="p-3 text-right">% CAGR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {/* Row 1: Editable, Base Case less 2% value */}
                      {(() => {
                        const r1 = getScenarioRowData(scenarioMinus2, 'Base Case minus 2%');
                        return (
                          <tr className="bg-white">
                            <td className="p-3">
                              <div className="flex items-center space-x-2">
                                <input
                                  type="number"
                                  value={scenarioMinus2 === '' ? '' : scenarioMinus2}
                                  onChange={(e) => setScenarioMinus2(e.target.value === '' ? '' : Number(e.target.value))}
                                  className="w-32 px-2 py-1 text-xs border border-slate-300 rounded font-bold text-slate-900 bg-white focus:ring-2 focus:ring-emerald-700"
                                  placeholder="e.g. 1,47,00,000"
                                />
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                                  {r1.label}
                                </span>
                              </div>
                            </td>
                            <td className="p-3 text-right">{r1.psfRateStr}</td>
                            <td className="p-3 text-right font-medium text-slate-800">{r1.totalInflowStr}</td>
                            <td className={`p-3 text-right font-bold ${r1.netProfitNum >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {r1.netProfitStr}
                            </td>
                            <td className="p-3 text-right font-bold text-slate-900">{r1.xirrStr}</td>
                            <td className="p-3 text-right">{r1.roiStr}</td>
                            <td className="p-3 text-right">{r1.cagrStr}</td>
                          </tr>
                        );
                      })()}

                      {/* Row 2: Non-editable, Base Case */}
                      <tr className="bg-amber-50/60 font-semibold">
                        <td className="p-3 font-bold text-slate-900">
                          <div className="flex items-center space-x-2">
                            <input
                              type="number"
                              disabled
                              value={calculatedMetrics.exitPrice}
                              className="w-32 px-2 py-1 text-xs border border-slate-300 rounded font-bold bg-slate-200 text-slate-700 border-slate-300 cursor-not-allowed select-none"
                            />
                            <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                              Base Case
                            </span>
                          </div>
                        </td>
                        <td className="p-3 text-right">
                          {formatIndianCurrency((calculatedMetrics.exitPrice || calculatedMetrics.totalInflows) / calculatedMetrics.aptSize)}
                        </td>
                        <td className="p-3 text-right text-slate-900">
                          {formatIndianCurrency(calculatedMetrics.totalInflows)}
                        </td>
                        <td className="p-3 text-right text-emerald-800 font-bold">
                          {formatIndianCurrency(calculatedMetrics.netProfit)}
                        </td>
                        <td className="p-3 text-right text-emerald-900 font-extrabold">
                          {calculatedMetrics.globalXIRR.toFixed(2)}%
                        </td>
                        <td className="p-3 text-right">{calculatedMetrics.globalROI.toFixed(2)}%</td>
                        <td className="p-3 text-right">{calculatedMetrics.globalCAGR.toFixed(2)}%</td>
                      </tr>

                      {/* Row 3: Editable, Base Case add 2% value */}
                      {(() => {
                        const r3 = getScenarioRowData(scenarioPlus2, 'Base Case plus 2%');
                        return (
                          <tr className="bg-white">
                            <td className="p-3">
                              <div className="flex items-center space-x-2">
                                <input
                                  type="number"
                                  value={scenarioPlus2 === '' ? '' : scenarioPlus2}
                                  onChange={(e) => setScenarioPlus2(e.target.value === '' ? '' : Number(e.target.value))}
                                  className="w-32 px-2 py-1 text-xs border border-slate-300 rounded font-bold text-slate-900 bg-white focus:ring-2 focus:ring-emerald-700"
                                  placeholder="e.g. 1,53,00,000"
                                />
                                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                                  {r3.label}
                                </span>
                              </div>
                            </td>
                            <td className="p-3 text-right">{r3.psfRateStr}</td>
                            <td className="p-3 text-right font-medium text-slate-800">{r3.totalInflowStr}</td>
                            <td className={`p-3 text-right font-bold ${r3.netProfitNum >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {r3.netProfitStr}
                            </td>
                            <td className="p-3 text-right font-bold text-slate-900">{r3.xirrStr}</td>
                            <td className="p-3 text-right">{r3.roiStr}</td>
                            <td className="p-3 text-right">{r3.cagrStr}</td>
                          </tr>
                        );
                      })()}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Chronological Payment Inflow & Outflow Performance Ledger Table */}
              <div className="bg-white rounded-xl shadow-xs border border-slate-200 overflow-hidden">
                <div className="bg-slate-900 text-white px-4 py-2.5 text-xs font-bold uppercase tracking-wider flex items-center justify-between">
                  <span>Payment Inflow & Outflow Chronological Ledger</span>
                  <span className="text-[10px] text-slate-300 font-normal">All milestones & disbursements</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-100 font-bold text-slate-800 border-b border-slate-200">
                      <tr>
                        <th className="p-3">Transaction / Milestone</th>
                        <th className="p-3 text-center">Flow Type</th>
                        <th className="p-3">Due / Transaction Date</th>
                        <th className="p-3 text-right">Cash Flow (₹)</th>
                        <th className="p-3 text-right">Compounded Exit Value</th>
                        <th className="p-3 text-right">ROI %</th>
                        <th className="p-3 text-right">CAGR %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {calculatedMetrics.ledgerRows.map((row, idx) => {
                        const isInflow = row.type === 'inflow';
                        return (
                          <tr key={idx} className={isInflow ? 'bg-emerald-50/30' : 'bg-white'}>
                            <td className="p-3 font-medium text-slate-900">{row.name}</td>
                            <td className="p-3 text-center">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center space-x-1 ${
                                  isInflow
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {isInflow ? (
                                  <>
                                    <ArrowUpRight className="w-3 h-3" />
                                    <span>Inflow (+)</span>
                                  </>
                                ) : (
                                  <>
                                    <ArrowDownRight className="w-3 h-3" />
                                    <span>Outflow (-)</span>
                                  </>
                                )}
                              </span>
                            </td>
                            <td className="p-3 text-slate-600">{row.dateStr}</td>
                            <td className={`p-3 text-right font-bold ${isInflow ? 'text-emerald-700' : 'text-rose-700'}`}>
                              {isInflow ? `+${formatIndianCurrency(row.amount)}` : `-${formatIndianCurrency(row.amount)}`}
                              <span className="block text-[10px] text-slate-400 font-normal">
                                {formatIndianCurrency(row.amount / calculatedMetrics.aptSize)}/sqft
                              </span>
                            </td>
                            <td className="p-3 text-right font-bold text-slate-900">
                              {formatIndianCurrency(row.valAtExit)}
                            </td>
                            <td className="p-3 text-right font-semibold text-emerald-700">
                              {row.type === 'outflow' ? `${row.segROI.toFixed(2)}%` : '-'}
                            </td>
                            <td className="p-3 text-right">
                              {row.type === 'outflow' ? `${row.segCAGR.toFixed(2)}%` : '-'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Growth Timeline Chart */}
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-xs font-bold uppercase text-slate-800 flex items-center space-x-2">
                    <ChartIcon className="w-4 h-4 text-emerald-800" />
                    <span>Asset Growth & Cash Flow Tracking Vector Chart</span>
                  </h3>
                  <span className="text-[10px] text-slate-500 font-medium">
                    Tracking timeline across all payment outlays, inflows & compounded asset value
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
                        dataKey="Cumulative Outflows"
                        stroke="#e11d48"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        dot={{ r: 3.5, strokeWidth: 1 }}
                        activeDot={{ r: 6 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="Cumulative Inflows"
                        stroke="#059669"
                        strokeWidth={2}
                        dot={{ r: 3.5, strokeWidth: 1 }}
                        activeDot={{ r: 6 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="Asset Growth Vector"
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
          toolName="XIRR Performance Analysis"
          toolSubtitle="Payment Inflow & Outflow Yield Assessment"
          summaryDetails={{
            'Total Capital Outflow': formatIndianCurrency(calculatedMetrics.totalOutflows),
            'Total Capital Inflow': formatIndianCurrency(calculatedMetrics.totalInflows),
            'Net Portfolio Profit': formatIndianCurrency(calculatedMetrics.netProfit),
            'MOIC (Money Multiple)': `${calculatedMetrics.moic.toFixed(2)}x`,
            'Annualized XIRR Return': `${calculatedMetrics.globalXIRR.toFixed(2)}%`,
            'Time Horizon': calculatedMetrics.timeHorizonLabel,
          }}
          onConfirmDownload={(leadInfo) => {
            return generateXIRRPDF(
              {
                aptSize: Number(aptSize) || 2000,
                aptPsfRate: Number(aptPsfRate) || 5000,
                aptCost: Number(aptCost) || 10000000,
                possessionDate: possessionDate || calculatedMetrics.terminalDateStr,
                exitPrice: Number(exitPrice) || 0,
                milestones,
                metrics: {
                  totalPaid: calculatedMetrics.totalOutflows,
                  totalOutflows: calculatedMetrics.totalOutflows,
                  totalInflows: calculatedMetrics.totalInflows,
                  globalXIRR: calculatedMetrics.globalXIRR,
                  globalROI: calculatedMetrics.globalROI,
                  globalCAGR: calculatedMetrics.globalCAGR,
                  totalProfit: calculatedMetrics.netProfit,
                  timeHorizonLabel: calculatedMetrics.timeHorizonLabel,
                  totalYearsHorizon: calculatedMetrics.totalYearsHorizon,
                  ledgerRows: calculatedMetrics.ledgerRows.map((r) => ({
                    name: r.name,
                    type: r.type,
                    dateStr: r.dateStr,
                    principal: r.amount,
                    valAtExit: r.valAtExit,
                  })),
                },
                scenarioExitPrices: [
                  Number(scenarioMinus2) || 0,
                  calculatedMetrics.exitPrice,
                  Number(scenarioPlus2) || 0,
                ].filter((p) => p > 0),
              },
              leadInfo
            );
          }}
        />
      )}
    </div>
  );
};
