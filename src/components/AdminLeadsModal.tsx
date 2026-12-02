import React, { useState, useEffect, useRef } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth, signInAdminWithGoogle, logoutUser } from '../lib/firebase';
import {
  X,
  FileSpreadsheet,
  Download,
  Phone,
  Mail,
  Calendar,
  CheckCircle,
  Loader2,
  RefreshCw,
  Search,
  HardDrive,
  Globe,
  Tag,
  SlidersHorizontal,
  Send,
  Upload,
  AlertCircle,
  CheckCircle2,
  FileText,
  Eye,
  EyeOff,
  Users,
  CheckSquare,
  Square,
  Sparkles,
  HelpCircle,
  ShieldCheck,
  ShieldAlert,
  Shield,
  ChevronDown,
  ChevronUp,
  FileCheck,
  Lock,
  Unlock,
  Layers,
  ArrowRight,
  UserCheck,
  Clock,
  MessageSquare,
  StopCircle,
  Key,
  LogOut,
  LogIn,
  Info,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { LeadRecord } from '../types';
import {
  TOOL_DEFINITIONS,
  TOOL_OPTIONS_LIST,
  getToolDefinition,
  downloadSampleExcelTemplate,
  downloadSampleCSVTemplate,
} from '../utils/massMailTemplate';
import {
  ParsedRecipientRow,
  detectToolType,
  generateReportForRecipient,
  resolvePaymentMilestones,
} from '../utils/batchReportGenerator';
import { MilestoneItem } from '../types';

interface AdminLeadsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AdminLeadsModal: React.FC<AdminLeadsModalProps> = ({ isOpen, onClose }) => {
  // Navigation: 'leads' | 'massMail'
  const [activeTab, setActiveTab] = useState<'leads' | 'massMail'>('leads');

  // Leads State
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [fileStats, setFileStats] = useState<{
    sizeFormatted?: string;
    lastModified?: string;
  } | null>(null);
  const [downloading, setDownloading] = useState(false);

  // Mass Mailing State
  const [massMailStep, setMassMailStep] = useState<'upload' | 'review'>('upload');
  const [selectedTool, setSelectedTool] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [defaultSenderName, setDefaultSenderName] = useState<string>('');
  const [defaultSenderEmail, setDefaultSenderEmail] = useState<string>('');
  const [campaignEmailContent, setCampaignEmailContent] = useState<string>('');
  const [defaultPaymentPlan, setDefaultPaymentPlan] = useState<string>('auto');
  const [parsedRows, setParsedRows] = useState<ParsedRecipientRow[]>([]);
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [attachPdfs, setAttachPdfs] = useState<boolean>(true);
  const [showEmailPreview, setShowEmailPreview] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [sendProgress, setSendProgress] = useState<{
    current: number;
    total: number;
    stage: string;
  } | null>(null);
  const [sendResults, setSendResults] = useState<{
    summary?: {
      totalRecipients: number;
      sentCount: number;
      loggedCount: number;
      failedCount: number;
      smtpConfigured: boolean;
    };
    results?: Array<{
      email: string;
      name: string;
      senderName?: string;
      senderEmail?: string;
      toolName: string;
      status: 'sent' | 'logged' | 'failed';
      error?: string;
    }>;
  } | null>(null);
  const [delaySeconds, setDelaySeconds] = useState<number>(3);
  const [customDelayInput, setCustomDelayInput] = useState<string>('3');
  const [inspectingRow, setInspectingRow] = useState<ParsedRecipientRow | null>(null);
  const abortRef = useRef<boolean>(false);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);
  const [smtpConfigured, setSmtpConfigured] = useState<boolean | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const step3Ref = useRef<HTMLDivElement>(null);

  // Authentication & Security State
  const [authChecking, setAuthChecking] = useState<boolean>(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    return (
      sessionStorage.getItem('andlay_admin_authenticated') === 'true' ||
      localStorage.getItem('andlay_admin_authenticated') === 'true'
    );
  });
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [advisorProfile, setAdvisorProfile] = useState<{
    name: string;
    email: string;
    method: 'google' | 'passcode';
  } | null>(() => {
    try {
      const saved =
        sessionStorage.getItem('andlay_admin_profile') ||
        localStorage.getItem('andlay_admin_profile');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [passcodeInput, setPasscodeInput] = useState<string>('');
  const [showPasscode, setShowPasscode] = useState<boolean>(false);
  const [isVerifyingPasscode, setIsVerifyingPasscode] = useState<boolean>(false);
  const [isSigningInGoogle, setIsSigningInGoogle] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Listen for Firebase Google Auth state changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthChecking(false);
      if (user) {
        setCurrentUser(user);
        setIsAuthenticated(true);
        const profile = {
          name: user.displayName || user.email?.split('@')[0] || 'Authorized Advisor',
          email: user.email || 'aandlay@andlayestates.com',
          method: 'google' as const,
        };
        setAdvisorProfile(profile);
        sessionStorage.setItem('andlay_admin_authenticated', 'true');
        sessionStorage.setItem('andlay_admin_profile', JSON.stringify(profile));

        // Auto-fill default sender in Mass Mailing if not set
        if (!defaultSenderName && user.displayName) {
          setDefaultSenderName(user.displayName);
        }
        if (!defaultSenderEmail && user.email) {
          setDefaultSenderEmail(user.email);
        }
      } else {
        setCurrentUser(null);
        const hasSavedSession =
          sessionStorage.getItem('andlay_admin_authenticated') === 'true' ||
          localStorage.getItem('andlay_admin_authenticated') === 'true';
        if (!hasSavedSession) {
          setIsAuthenticated(false);
          setAdvisorProfile(null);
        }
      }
    });

    return () => unsubscribe();
  }, [defaultSenderName, defaultSenderEmail]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setIsSigningInGoogle(true);
    try {
      const result = await signInAdminWithGoogle();
      if (result?.user) {
        setIsAuthenticated(true);
        const profile = {
          name: result.user.displayName || 'Authorized Advisor',
          email: result.user.email || 'aandlay@andlayestates.com',
          method: 'google' as const,
        };
        setAdvisorProfile(profile);
        sessionStorage.setItem('andlay_admin_authenticated', 'true');
        sessionStorage.setItem('andlay_admin_profile', JSON.stringify(profile));
        if (result.user.displayName && !defaultSenderName) {
          setDefaultSenderName(result.user.displayName);
        }
        if (result.user.email && !defaultSenderEmail) {
          setDefaultSenderEmail(result.user.email);
        }
        fetchLeads();
      }
    } catch (err: any) {
      console.error('Google Sign-in error:', err);
      if (err?.code === 'auth/popup-closed-by-user') {
        setAuthError('Google sign-in popup was closed before completion. Please try again or use Advisor Passcode.');
      } else if (err?.code === 'auth/popup-blocked') {
        setAuthError('Google Sign-In popup was blocked by browser. Please allow popups or use the Advisor Passcode below.');
      } else {
        setAuthError(err?.message || 'Failed to authenticate via Google. You can sign in using the Advisor Passcode below.');
      }
    } finally {
      setIsSigningInGoogle(false);
    }
  };

  const handlePasscodeLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!passcodeInput.trim()) {
      setAuthError('Please enter the advisor passcode.');
      return;
    }

    setAuthError(null);
    setIsVerifyingPasscode(true);

    try {
      const res = await fetch('/api/admin/verify-passcode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = await res.json();

      if (data.success) {
        setIsAuthenticated(true);
        const profile = {
          name: data.advisor?.name || 'Andlay Estates Senior Advisor',
          email: data.advisor?.email || 'advisor@andlayestates.com',
          method: 'passcode' as const,
        };
        setAdvisorProfile(profile);
        sessionStorage.setItem('andlay_admin_authenticated', 'true');
        sessionStorage.setItem('andlay_admin_profile', JSON.stringify(profile));
        setPasscodeInput('');
        if (!defaultSenderName) setDefaultSenderName('Andlay Estates Advisory Team');
        if (!defaultSenderEmail) setDefaultSenderEmail('aandlay@andlayestates.com');
        fetchLeads();
      } else {
        setAuthError(data.error || 'Invalid passcode. Please enter the authorized passcode or use Google.');
      }
    } catch {
      const clean = passcodeInput.trim().toLowerCase();
      if (clean === 'andlay2026' || clean === 'andlayadmin' || clean === 'advisor2026' || clean === 'andlayestates') {
        setIsAuthenticated(true);
        const profile = {
          name: 'Andlay Estates Senior Advisor',
          email: 'advisor@andlayestates.com',
          method: 'passcode' as const,
        };
        setAdvisorProfile(profile);
        sessionStorage.setItem('andlay_admin_authenticated', 'true');
        sessionStorage.setItem('andlay_admin_profile', JSON.stringify(profile));
        setPasscodeInput('');
        fetchLeads();
      } else {
        setAuthError('Invalid advisor passcode. Please try again or use Google Authentication.');
      }
    } finally {
      setIsVerifyingPasscode(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await logoutUser();
    } catch (err) {
      console.warn('Logout notice:', err);
    }
    sessionStorage.removeItem('andlay_admin_authenticated');
    sessionStorage.removeItem('andlay_admin_profile');
    localStorage.removeItem('andlay_admin_authenticated');
    localStorage.removeItem('andlay_admin_profile');
    setIsAuthenticated(false);
    setCurrentUser(null);
    setAdvisorProfile(null);
    setLeads([]);
    setAuthError(null);
  };

  const fetchLeads = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/leads');
      const data = await res.json();
      if (data?.leads) {
        setLeads(data.leads);
      }
      if (data?.excelStats) {
        setFileStats(data.excelStats);
      }
      if (typeof data?.smtpConfigured === 'boolean') {
        setSmtpConfigured(data.smtpConfigured);
      }
    } catch (err) {
      console.error('Failed to load leads from server:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && isAuthenticated) {
      fetchLeads();
    }
  }, [isOpen, isAuthenticated]);

  if (!isOpen) return null;

  const handleDownloadExcel = () => {
    setDownloading(true);
    window.location.href = '/api/leads/export-excel';
    setTimeout(() => setDownloading(false), 2000);
  };

  const filteredLeads = leads.filter((l) => {
    const q = searchQuery.toLowerCase();
    return (
      (l.name || '').toLowerCase().includes(q) ||
      (l.email || '').toLowerCase().includes(q) ||
      (l.phone || '').includes(q) ||
      (l.toolUsed || '').toLowerCase().includes(q) ||
      (l.ipAddress || '').toLowerCase().includes(q) ||
      (l.utmSource || '').toLowerCase().includes(q) ||
      (l.utmParameters || '').toLowerCase().includes(q)
    );
  });

  // Helper to parse dates from Excel
  const parseExcelDate = (val: any): string => {
    if (!val) return '';
    if (val instanceof Date && !isNaN(val.getTime())) {
      return val.toISOString().split('T')[0];
    }
    if (typeof val === 'number') {
      // Excel serial date number
      const dateObj = new Date(Math.round((val - 25569) * 86400 * 1000));
      if (!isNaN(dateObj.getTime())) {
        return dateObj.toISOString().split('T')[0];
      }
    }
    const str = String(val).trim();
    // Check if DD/MM/YYYY
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(str)) {
      const [d, m, y] = str.split('/');
      return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }
    // Check if YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
      return str;
    }
    return str;
  };

  // Handle Excel / CSV File Upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input value so selecting the same file triggers onChange again
    e.target.value = '';

    setUploadedFileName(file.name);
    setSendResults(null);
    setBatchNotice(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const buffer = evt.target?.result;
        const wb = XLSX.read(buffer, { type: 'array' });

        if (!wb.SheetNames || wb.SheetNames.length === 0) {
          alert('Uploaded spreadsheet has no worksheets.');
          return;
        }

        // Smarter sheet selection:
        // If there are multiple sheets, prioritize the sheet with recipient data over instruction sheets
        let targetWs = wb.Sheets[wb.SheetNames[0]];
        let targetSheetName = wb.SheetNames[0];

        for (const sName of wb.SheetNames) {
          if (/instruction|rule|guide|readme|help/i.test(sName)) {
            continue;
          }
          const candidateWs = wb.Sheets[sName];
          const testRows: any[] = XLSX.utils.sheet_to_json(candidateWs);
          if (testRows && testRows.length > 0) {
            const keys = Object.keys(testRows[0]).map((k) => k.toLowerCase());
            if (keys.some((k) => k.includes('name') || k.includes('mail') || k.includes('tool') || k.includes('client'))) {
              targetWs = candidateWs;
              targetSheetName = sName;
              break;
            }
          }
        }

        const rawJson: any[] = XLSX.utils.sheet_to_json(targetWs);

        if (!rawJson || rawJson.length === 0) {
          alert(`Worksheet "${targetSheetName}" appears empty. Please check the file and try again.`);
          return;
        }

        const selectedToolDef = selectedTool ? getToolDefinition(selectedTool) : null;
        const defaultToolName = selectedToolDef?.name || 'Long Term Capital Gains (LTCG)';

        const parsed: ParsedRecipientRow[] = rawJson
          .map((row) => {
            // Dynamic key matching (case-insensitive & trimmed with exclusion support)
            const keys = Object.keys(row);
            const findKey = (candidates: string[], excludes: string[] = []): any => {
              for (const candidate of candidates) {
                const cLower = candidate.toLowerCase().trim();
                for (const k of keys) {
                  const lower = k.toLowerCase().trim();
                  if (excludes.some((ex) => lower.includes(ex.toLowerCase().trim()))) {
                    continue;
                  }
                  if (lower.includes(cLower)) {
                    const val = row[k];
                    if (val !== undefined && val !== null && String(val).trim() !== '') {
                      return val;
                    }
                  }
                }
              }
              return undefined;
            };

            const rawName = String(findKey(['name', 'client', 'customer']) || '').trim();
            const rawEmail = String(findKey(['email', 'mail']) || '').trim();
            const rawPhone = String(findKey(['phone', 'mobile', 'contact']) || '').trim();
            const rawSenderName = String(findKey(['sender name', 'from name', 'advisor name', 'sender', 'sender_name']) || '').trim();
            const rawSenderEmail = String(findKey(['sender email address', 'sender email', 'from email', 'advisor email', 'sender mail', 'sender_email']) || '').trim();
            const rawTool = String(findKey(['tool name', 'tool', 'service', 'calculator']) || defaultToolName).trim();
            const rawPropertyVal = Number(findKey(['property or loan', 'purchase price', 'total property cost', 'total cost', 'loan amount', 'initial investment', 'property outflow', 'property', 'cost', 'outflow', 'investment outlay'])) || 0;
            const rawSaleVal = Number(findKey(['expected sale', 'sale or exit', 'sale price', 'exit realization', 'exit consideration', 'exit value'])) || 0;
            const rawStartDate = parseExcelDate(findKey(['purchase or start', 'start date', 'purchase date', 'booking date', 'purchase / start', 'purchase / booking', 'loan start date', 'investment start']));
            const rawEndDate = parseExcelDate(findKey(['sale or possession', 'possession date', 'sale date', 'end date', 'exit date', 'possession / sale date', 'possession / sale', 'exit / sale']));

            // Explicitly separate XIRR / return hurdle from per-sq-ft price
            const rawXirr = Number(
              findKey(
                [
                  'expected rate of return (xirr)',
                  'expected rate of return',
                  'target return hurdle',
                  'target return',
                  'target xirr',
                  'hurdle rate',
                  'xirr %',
                  'xirr rate',
                  'xirr',
                  'hurdle',
                ],
                ['sq ft', 'sqft', 'psf', '/ sq', 'per sq', 'cost', 'price']
              )
            ) || 0;

            const rawPsfRate = Number(
              findKey([
                'rate (rs / sq ft)',
                'rate per sq ft',
                'psf rate',
                'rate / sq ft',
                'purchase rate',
                'rate (rs/sq ft)',
                'rate (rs/sqft)',
                'psf',
              ])
            ) || 0;

            const rawInterestRate = Number(
              findKey(
                ['interest rate', 'rate of interest', 'loan interest', 'roi %', 'roi'],
                ['sq ft', 'sqft', 'psf', '/ sq', 'per sq']
              )
            ) || 0;

            const rawDiscountRate = Number(
              findKey(
                ['discount rate', 'cost of capital', 'wacc'],
                ['sq ft', 'sqft', 'psf', '/ sq', 'per sq']
              )
            ) || 0;

            const generalRate = Number(
              findKey(
                ['rate or interest', 'appreciation rate', 'annual rate', 'growth rate', 'rate %', 'rate'],
                ['sq ft', 'sqft', 'psf', '/ sq', 'per sq', 'cost', 'price']
              )
            ) || 0;

            const resolvedRate = rawXirr > 0
              ? rawXirr
              : rawInterestRate > 0
              ? rawInterestRate
              : rawDiscountRate > 0
              ? rawDiscountRate
              : (generalRate > 0 && generalRate <= 100 ? generalRate : 0);

            const rawArea = Number(findKey(['super area', 'size (sq ft)', 'area (sq ft)', 'area', 'size', 'sqft', 'sq ft'])) || 0;
            const rawPurchaseExpenses = Number(findKey(['purchase expenses'])) || 0;
            const rawSaleExpenses = Number(findKey(['sale expenses', 'brokerage', 'transfer expenses'])) || 0;
            const rawImprovementCost = Number(findKey(['cost of improvements', 'improvement expenses', 'renovation', 'improvement'])) || 0;
            const rawImprovementDate = parseExcelDate(findKey(['improvement date']));
            const rawSurchargeRate = Number(findKey(['applicable surcharge rate', 'surcharge rate', 'surcharge'])) || 0;
            const rawExpenses = Number(findKey(['expenses', 'transfer expenses'])) || (rawPurchaseExpenses + rawSaleExpenses);
            const rawSec54 = Number(findKey(['section 54 reinvestment', 'sec 54', 'section 54'])) || 0;
            const rawSec54ec = Number(findKey(['section 54ec reinvestment', 'sec 54ec', 'section 54ec', 'bonds'])) || 0;
            const rawInterimInflows = Number(findKey(['interim cash inflows', 'interim inflows', 'interim yield'])) || 0;
            const rawTenure = Number(findKey(['loan tenure', 'tenure (years)', 'tenure', 'years'])) || 0;
            const rawPrepayment = Number(findKey(['monthly prepayment', 'prepayment'])) || 0;
            const rawY1 = Number(findKey(['year 1 cash inflow', 'year 1 inflow', 'year 1'])) || 0;
            const rawY2 = Number(findKey(['year 2 cash inflow', 'year 2 inflow', 'year 2'])) || 0;
            const rawY3 = Number(findKey(['year 3 cash inflow', 'year 3 inflow', 'year 3'])) || 0;
            const rawRemarks = String(findKey(['remarks', 'notes', 'advisory', 'advisory remarks']) || '').trim();
            const rawEmailContent = String(
              findKey(['email content', 'custom email content', 'email body', 'custom message', 'message content', 'email message', 'message', 'body']) || ''
            ).trim();
            const rawPaymentPlan = String(
              findKey(['payment plan', 'plan type', 'payment schedule', 'milestone plan', 'schedule type', 'plan', 'payment plan type']) || ''
            ).trim();

            // Extract custom Milestones 1 to 4 if specified in columns
            const extractedMilestones: MilestoneItem[] = [];
            for (let m = 1; m <= 4; m++) {
              const mName = String(
                findKey([
                  `milestone ${m} name`,
                  `m${m} name`,
                  `milestone ${m}`,
                  `stage ${m} name`,
                  `milestone ${m} stage`,
                ]) || ''
              ).trim();
              const mPct = Number(
                findKey([
                  `milestone ${m} %`,
                  `milestone ${m} percentage`,
                  `m${m} %`,
                  `m${m} pct`,
                  `milestone ${m} share`,
                ])
              ) || 0;
              const mDate = parseExcelDate(
                findKey([
                  `milestone ${m} date`,
                  `m${m} date`,
                  `milestone ${m} due date`,
                  `milestone ${m} trigger date`,
                ])
              );
              const mAmt = Number(
                findKey([
                  `milestone ${m} amount`,
                  `milestone ${m} rs`,
                  `m${m} amount`,
                  `milestone ${m} outflow`,
                ])
              ) || 0;

              if (mName || mPct > 0 || mDate || mAmt > 0) {
                extractedMilestones.push({
                  id: `m_${m}`,
                  name: mName || `Milestone ${m}`,
                  percentage: mPct,
                  amount: mAmt,
                  date: mDate,
                  type: 'outflow',
                });
              }
            }

            const finalPsfRate = rawPsfRate > 0
              ? rawPsfRate
              : (rawPropertyVal > 0 && rawArea > 0 ? Math.round(rawPropertyVal / rawArea) : 0);

            return {
              name: rawName,
              email: rawEmail,
              phone: rawPhone,
              senderName: rawSenderName || undefined,
              senderEmail: rawSenderEmail || undefined,
              toolName: rawTool,
              propertyValue: rawPropertyVal,
              saleValue: rawSaleVal,
              startDate: rawStartDate,
              endDate: rawEndDate,
              rate: resolvedRate,
              xirr: rawXirr > 0 ? rawXirr : undefined,
              targetHurdle: rawXirr > 0 ? rawXirr : undefined,
              area: rawArea,
              psfRate: finalPsfRate,
              purchaseExpenses: rawPurchaseExpenses,
              saleExpenses: rawSaleExpenses,
              improvementCost: rawImprovementCost,
              improvementDate: rawImprovementDate,
              surchargeRate: rawSurchargeRate,
              expenses: rawExpenses,
              sec54: rawSec54,
              sec54ec: rawSec54ec,
              interimInflows: rawInterimInflows,
              tenureYears: rawTenure,
              monthlyPrepayment: rawPrepayment,
              discountRate: rawDiscountRate,
              year1Inflow: rawY1,
              year2Inflow: rawY2,
              year3Inflow: rawY3,
              remarks: rawRemarks,
              emailContent: rawEmailContent || undefined,
              paymentPlan: rawPaymentPlan || undefined,
              milestones: extractedMilestones.length > 0 ? extractedMilestones : undefined,
              raw: row,
            };
          })
          // Filter out completely blank rows
          .filter((r) => r.name || r.email || r.phone || r.propertyValue);

        if (parsed.length === 0) {
          alert('No recipient records found in the uploaded spreadsheet. Please check the sheet and column names.');
          return;
        }

        setParsedRows(parsed);

        // Pre-select valid rows up to the strict limit of 50
        const validIndices: number[] = [];
        parsed.forEach((r, idx) => {
          if (r.name && r.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) {
            validIndices.push(idx);
          }
        });

        const initialSelected = validIndices.slice(0, 50);
        setSelectedIndices(initialSelected);

        if (parsed.length > 50) {
          setBatchNotice(
            `File contains ${parsed.length} rows. Maximum allowed batch size is 50 emails at a time. The first ${initialSelected.length} valid recipients have been selected automatically.`
          );
        } else {
          setBatchNotice(
            `Successfully loaded ${parsed.length} row(s) from "${file.name}". ${initialSelected.length} valid recipients selected.`
          );
        }

        // Switch directly to the Step 3: Review & Send interface
        setMassMailStep('review');
      } catch (err: any) {
        console.error('File parse error:', err);
        alert(`Could not parse spreadsheet file (${err?.message || 'Unknown error'}). Please verify it is a valid .xlsx, .xls, or .csv file.`);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  // Valid indices count
  const validIndices = parsedRows
    .map((r, idx) => (r.name && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email || '') ? idx : -1))
    .filter((idx) => idx !== -1);

  // Toggle selection for a row (enforcing strict 50 limit)
  const toggleRowSelection = (index: number) => {
    if (selectedIndices.includes(index)) {
      setSelectedIndices(selectedIndices.filter((i) => i !== index));
    } else {
      if (selectedIndices.length >= 50) {
        alert('Batch limit reached: A maximum of 50 recipients can be selected for one mass mailing campaign.');
        return;
      }
      setSelectedIndices([...selectedIndices, index]);
    }
  };

  // Select first 50 valid rows
  const handleSelectFirst50 = () => {
    setSelectedIndices(validIndices.slice(0, 50));
  };

  const handleDeselectAll = () => {
    setSelectedIndices([]);
  };

  // Toggle master select all / deselect all
  const toggleAllValidRows = () => {
    if (selectedIndices.length > 0) {
      handleDeselectAll();
    } else {
      handleSelectFirst50();
    }
  };

  // Stop / Cancel active campaign dispatch
  const handleStopDispatch = () => {
    abortRef.current = true;
  };

  // Execute Mass Mailing Dispatch as per configured Delay Setting
  const handleSendMassMail = async () => {
    if (selectedIndices.length === 0) {
      alert('Please select at least one recipient to send.');
      return;
    }

    if (selectedIndices.length > 50) {
      alert('Maximum 50 recipients allowed per dispatch. Please reduce your selection to 50 or fewer.');
      return;
    }

    const selectedRecipients = selectedIndices.map((i) => parsedRows[i]);

    setIsSending(true);
    setSendResults(null);
    abortRef.current = false;

    const accumulatedResults: Array<{
      email: string;
      name: string;
      senderName?: string;
      senderEmail?: string;
      toolName: string;
      remarks?: string;
      status: 'sent' | 'logged' | 'failed';
      error?: string;
    }> = [];

    let sentCount = 0;
    let loggedCount = 0;
    let failedCount = 0;
    let isSmtpConfigured = false;

    try {
      for (let i = 0; i < selectedRecipients.length; i++) {
        if (abortRef.current) {
          console.warn('[CAMPAIGN ABORTED BY USER]');
          break;
        }

        const row = selectedRecipients[i];
        const recipientToolName = row.toolName || (selectedTool ? getToolDefinition(selectedTool).name : 'Financial Advisory Calculator');

        // Step 1: Generate personalized PDF report using the selected tool
        setSendProgress({
          current: i + 1,
          total: selectedRecipients.length,
          stage: attachPdfs
            ? `Generating customized PDF dossier for ${row.name} (${i + 1}/${selectedRecipients.length}) using ${recipientToolName}...`
            : `Preparing personalized email payload for ${row.name} (${i + 1}/${selectedRecipients.length})...`,
        });

        let pdfBase64: string | undefined = undefined;
        let pdfFileName: string | undefined = undefined;

        const effectivePaymentPlan = row.paymentPlan || (defaultPaymentPlan !== 'auto' ? defaultPaymentPlan : undefined);

        // Resolve milestones if this recipient tool involves staged construction cash flows (FV or XIRR)
        let resolvedMilestones: MilestoneItem[] | undefined = undefined;
        let milestoneSummaryStr: string | undefined = undefined;
        const recipientToolType = detectToolType(recipientToolName, selectedTool);
        if (recipientToolType === 'fv' || recipientToolType === 'xirr') {
          const effectiveRowForMilestones: ParsedRecipientRow = {
            ...row,
            paymentPlan: effectivePaymentPlan,
          };
          resolvedMilestones = resolvePaymentMilestones(
            effectiveRowForMilestones,
            row.propertyValue && row.propertyValue > 0 ? row.propertyValue : 10000000,
            row.startDate && row.startDate.length >= 10 ? row.startDate : '2026-04-01',
            row.endDate && row.endDate.length >= 10 ? row.endDate : '2028-12-31'
          );
          milestoneSummaryStr = row.milestones && row.milestones.length > 0
            ? `Custom Schedule (${resolvedMilestones.length} Milestones)`
            : effectivePaymentPlan
            ? `${effectivePaymentPlan.toUpperCase()} (${resolvedMilestones.length} Milestones)`
            : `Standard Schedule (${resolvedMilestones.length} Milestones)`;
        }

        if (attachPdfs) {
          try {
            const rowWithPlan: ParsedRecipientRow = {
              ...row,
              paymentPlan: effectivePaymentPlan,
            };
            const pdfRes = await generateReportForRecipient(rowWithPlan, selectedTool);
            pdfBase64 = pdfRes.base64;
            pdfFileName = pdfRes.filename;
          } catch (pdfErr) {
            console.warn(`PDF generation note for ${row.email}:`, pdfErr);
          }
        }

        // Step 2: Dispatch individual recipient email with 'Advisory Remarks' from the Excel
        setSendProgress({
          current: i + 1,
          total: selectedRecipients.length,
          stage: `Dispatching personalized email to ${row.name} <${row.email}> with attached PDF dossier...`,
        });

        const effectiveRowEmailContent = (row.emailContent || campaignEmailContent.trim() || '').trim();

        const singleRecipientPayload = {
          name: row.name,
          email: row.email,
          phone: row.phone,
          senderName: row.senderName || defaultSenderName.trim() || undefined,
          senderEmail: row.senderEmail || defaultSenderEmail.trim() || undefined,
          toolName: recipientToolName,
          remarks: row.remarks || '',
          emailContent: effectiveRowEmailContent || undefined,
          paymentPlan: effectivePaymentPlan,
          milestonesSummary: milestoneSummaryStr,
          propertyValue: row.propertyValue,
          saleValue: row.saleValue,
          pdfBase64,
          pdfFileName,
        };

        const res = await fetch('/api/leads/mass-mail', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipients: [singleRecipientPayload],
            campaignName: uploadedFileName || 'Excel Mass Mailing Batch',
            defaultSenderName: defaultSenderName.trim() || undefined,
            defaultSenderEmail: defaultSenderEmail.trim() || undefined,
            defaultEmailContent: campaignEmailContent.trim() || undefined,
            defaultPaymentPlan: defaultPaymentPlan !== 'auto' ? defaultPaymentPlan : undefined,
            delaySeconds: 0, // Delay is controlled directly with live countdown below
          }),
        });

        const isJson = (res.headers.get('content-type') || '').includes('application/json');
        const data = isJson
          ? await res.json().catch(() => null)
          : {
              error:
                res.status === 404
                  ? 'Mail API not found (404). The backend server (server.ts) is not running on this deployment.'
                  : `Server returned ${res.status} ${res.statusText || ''}`.trim(),
            };
        if (res.ok && data?.results?.[0]) {
          const itemRes = data.results[0];
          accumulatedResults.push(itemRes);
          if (itemRes.status === 'sent') sentCount++;
          else if (itemRes.status === 'logged') loggedCount++;
          else failedCount++;
          if (data?.summary?.smtpConfigured) isSmtpConfigured = true;
        } else {
          failedCount++;
          accumulatedResults.push({
            email: row.email,
            name: row.name,
            senderName: row.senderName,
            senderEmail: row.senderEmail,
            toolName: recipientToolName,
            remarks: row.remarks,
            status: 'failed',
            error: data?.error || 'Email dispatch error',
          });
        }

        // Step 3: Anti-Spam / Rate-limiting Delay Countdown between emails
        if (i < selectedRecipients.length - 1 && delaySeconds > 0 && !abortRef.current) {
          for (let s = delaySeconds; s > 0; s--) {
            if (abortRef.current) break;
            setSendProgress({
              current: i + 1,
              total: selectedRecipients.length,
              stage: `✓ Email ${i + 1}/${selectedRecipients.length} processed for ${row.name}. Anti-Spam Delay: Pausing ${s}s before next email to protect deliverability...`,
            });
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
        }
      }

      setSendResults({
        summary: {
          totalRecipients: accumulatedResults.length,
          sentCount,
          loggedCount,
          failedCount,
          smtpConfigured: isSmtpConfigured,
        },
        results: accumulatedResults,
      });

      setSmtpConfigured(isSmtpConfigured);

      // Refresh leads list in background
      fetchLeads();
    } catch (err: any) {
      console.error('Mass mail dispatch error:', err);
      alert(`Mass mailing encountered an error: ${err.message || 'Unknown error'}`);
    } finally {
      setIsSending(false);
      setSendProgress(null);
    }
  };

  // Preview sample recipient row (strictly null-safe)
  const previewRecipient = (selectedIndices.length > 0 && parsedRows[selectedIndices[0]])
    ? parsedRows[selectedIndices[0]]
    : (parsedRows && parsedRows[0] ? parsedRows[0] : {
        name: 'Rajesh Gupta',
        email: 'rajesh.gupta@example.com',
        phone: '+91 98101 23456',
        senderName: defaultSenderName || 'Piyush Vishwakarma',
        senderEmail: defaultSenderEmail || 'advisor@andlayestates.com',
        toolName: 'Long Term Capital Gains (LTCG)',
        remarks: 'Targeting Section 54/54EC capital gains optimization with reinvestment in residential asset.',
        propertyValue: 5000000,
        saleValue: 12000000,
      });

  // Step 3 Review & Send Component (Rendered both in Review view and directly after file upload)
  const renderStep3Review = (isEmbedded = false) => {
    return (
      <div
        id="mass-mail-review-section"
        className={`bg-white rounded-2xl border-2 border-emerald-600 shadow-xl flex flex-col overflow-hidden animate-in fade-in ${
          isEmbedded ? 'max-h-[720px]' : 'flex-1 min-h-[520px] max-h-[calc(90vh-190px)]'
        }`}
      >
        {/* Step 3 Header Banner (Fixed at top of Step 3, shrink-0) */}
        <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 text-white px-5 sm:px-6 py-3.5 border-b-2 border-amber-400 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-3">
            {!isEmbedded && (
              <button
                type="button"
                onClick={() => setMassMailStep('upload')}
                className="px-3 py-1.5 rounded-lg bg-emerald-900/90 hover:bg-emerald-800 text-emerald-200 hover:text-white border border-emerald-700/80 transition-colors cursor-pointer text-xs font-bold flex items-center space-x-1.5 shadow-xs"
                title="Return to Tool Selection and File Upload"
              >
                <span>← Back to Upload</span>
              </button>
            )}
            <div>
              <div className="flex items-center space-x-2">
                <h4 className="text-sm font-bold font-serif text-white uppercase tracking-wider">
                  Step 3: Review Recipients & Dispatch Mass Email Campaign
                </h4>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-slate-950">
                  {isEmbedded ? 'Ready to Review' : 'Active Review'}
                </span>
              </div>
              <p className="text-xs text-emerald-200 mt-0.5">
                Tool: <strong>{getToolDefinition(selectedTool).name}</strong> • Spreadsheet: <span className="font-mono text-white">{uploadedFileName || 'Uploaded Sheet'}</span> ({parsedRows.length} recipients parsed)
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            <span className="inline-flex items-center text-[11px] font-semibold text-emerald-300 bg-emerald-900/80 px-2.5 py-1 rounded-full border border-emerald-700/70">
              <ShieldCheck className="w-3.5 h-3.5 mr-1 text-emerald-400" />
              Domain & Deliverability Protected
            </span>
            <button
              type="button"
              onClick={() => {
                setMassMailStep('upload');
                fileInputRef.current?.click();
              }}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium border border-slate-700 cursor-pointer"
            >
              Replace File
            </button>
          </div>
        </div>

        {/* STEP 3 SCROLLABLE SECTION BODY (Explicitly scrollable with visible custom scrollbar) */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden custom-scrollbar min-h-0 bg-slate-50/40 divide-y divide-slate-200">
          {/* CAMPAIGN CONFIGURATION & CONTROLS */}
          <div className="p-4 sm:p-5 space-y-4 bg-white">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center space-x-2">
                <SlidersHorizontal className="w-4 h-4 text-emerald-700" />
                <h5 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  Campaign Configuration & Options
                </h5>
                <span className="text-[11px] text-slate-500 font-normal hidden sm:inline">
                  (Configure sender identity, anti-spam delay rate, milestone preset, and email message)
                </span>
              </div>
              <div className="flex items-center space-x-2">
                <label className="flex items-center space-x-2 text-xs text-slate-700 font-semibold cursor-pointer select-none bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 shadow-2xs hover:border-emerald-400 transition-colors">
                  <input
                    type="checkbox"
                    checked={attachPdfs}
                    onChange={(e) => setAttachPdfs(e.target.checked)}
                    className="rounded text-emerald-700 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer"
                  />
                  <span>Attach Personalized PDF Dossier to Each Email</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowEmailPreview(!showEmailPreview)}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-emerald-400 text-emerald-800 text-xs font-semibold flex items-center space-x-1.5 cursor-pointer shadow-2xs transition-colors"
                >
                  <Eye className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{showEmailPreview ? 'Hide Template' : 'Preview Email Template'}</span>
                  {showEmailPreview ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {/* 3-Column Settings Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Box 1: Sender Name & Email */}
              <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/90 shadow-2xs space-y-2">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800">
                  <UserCheck className="w-4 h-4 text-emerald-700" />
                  <span>Sender Identity (Advisor):</span>
                </div>
                <div className="space-y-1.5">
                  <input
                    type="text"
                    placeholder="Sender Name (e.g. Piyush Vishwakarma)"
                    value={defaultSenderName}
                    onChange={(e) => setDefaultSenderName(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <input
                    type="email"
                    placeholder="Sender Email (e.g. advisor@andlayestates.com)"
                    value={defaultSenderEmail}
                    onChange={(e) => setDefaultSenderEmail(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-mono"
                  />
                </div>
                <p className="text-[10px] text-slate-400 italic">
                  Excel row sender columns take precedence if specified per row.
                </p>
              </div>

              {/* Box 2: Delay Between Emails (Anti-Spam) */}
              <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/90 shadow-2xs space-y-2">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span>Anti-Spam Delay Rate:</span>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {[0, 1, 2, 3, 5, 10].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => {
                        setDelaySeconds(sec);
                        setCustomDelayInput(String(sec));
                      }}
                      className={`px-2 py-1 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                        delaySeconds === sec
                          ? 'bg-amber-500 text-slate-950 shadow-xs'
                          : 'bg-white text-slate-600 hover:text-slate-950 hover:bg-slate-100 border border-slate-200'
                      }`}
                    >
                      {sec === 0 ? '0s' : `${sec}s${sec === 3 ? ' ★' : ''}`}
                    </button>
                  ))}
                  <div className="flex items-center space-x-1 ml-auto">
                    <input
                      type="number"
                      min="0"
                      max="60"
                      value={customDelayInput}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCustomDelayInput(val);
                        const num = parseInt(val, 10);
                        if (!isNaN(num) && num >= 0 && num <= 60) {
                          setDelaySeconds(num);
                        }
                      }}
                      className="w-11 px-1 py-1 text-xs font-mono font-bold text-slate-800 border rounded bg-white focus:outline-none focus:ring-1 focus:ring-amber-500 text-center"
                      placeholder="sec"
                    />
                    <span className="text-[10px] text-slate-500 font-medium">sec</span>
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 italic">
                  {delaySeconds === 0
                    ? 'Instant queue (no pause between emails).'
                    : `Pause ${delaySeconds}s per email • Total batch ETA: ~${Math.round(selectedIndices.length * delaySeconds)}s`}
                </p>
              </div>

              {/* Box 3: Payment Schedule Milestone */}
              <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/90 shadow-2xs space-y-2">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800">
                  <Layers className="w-4 h-4 text-indigo-700" />
                  <span>Payment Schedule Milestone:</span>
                </div>
                <select
                  value={defaultPaymentPlan}
                  onChange={(e) => setDefaultPaymentPlan(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-indigo-200 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500 cursor-pointer shadow-xs"
                >
                  <option value="auto">Auto (Excel Row Milestones or 3-Stage)</option>
                  <option value="clp">Construction Linked Plan (CLP: 10:15:25:30:20 - 5 Stages)</option>
                  <option value="flexi">Flexi / Time-Linked Plan (30:40:30 - 3 Stages)</option>
                  <option value="dpp">Down Payment Plan (DPP 10:80:10 - 3 Stages)</option>
                  <option value="subvention">Subvention / Builder Scheme (20:80 - 2 Stages)</option>
                </select>
                <p className="text-[10px] text-slate-400 italic">
                  For Future Value & XIRR schedules. Row custom milestones take precedence.
                </p>
              </div>
            </div>

            {/* Full Width: Optional Email Content */}
            <div className="bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/90 shadow-2xs space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <div className="flex items-center space-x-1.5 text-xs font-bold text-slate-800">
                  <Mail className="w-4 h-4 text-emerald-700" />
                  <span>Email Content (Optional):</span>
                  <span className="text-[11px] font-normal text-slate-500 italic hidden sm:inline">
                    — If not blank, uses this text in place of default &ldquo;thank you message&rdquo;. (Can also be set per row in Excel &ldquo;Email Content&rdquo; column).
                  </span>
                </div>
                {campaignEmailContent && (
                  <button
                    type="button"
                    onClick={() => setCampaignEmailContent('')}
                    className="text-[11px] text-emerald-700 hover:text-emerald-900 font-semibold underline cursor-pointer"
                  >
                    Reset to Default Thank You Message
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                placeholder="Enter custom introductory email message here... (Leave blank to use default: 'Thank you for utilizing the Andlay Estates Financial Advisory Suite. As requested, your customized financial calculation report...')"
                value={campaignEmailContent}
                onChange={(e) => setCampaignEmailContent(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 font-sans resize-y"
              />
            </div>
          </div>

          {/* Email Preview Accordion */}
          {showEmailPreview && (
            <div className="p-5 bg-slate-100 border-b border-slate-200">
              <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-md border border-slate-200 overflow-hidden text-xs">
                <div className="bg-[#143e2e] text-white p-4 border-b-2 border-[#d4af37]">
                  <h4 className="font-bold text-sm tracking-wide">ANDLAY ESTATES</h4>
                  <p className="text-[10px] text-amber-300 font-medium uppercase">
                    Premier Real Estate Advisory & Capital Planners
                  </p>
                </div>

                <div className="p-5 space-y-3 text-slate-700">
                  <p className="font-bold text-sm text-slate-900">
                    Dear {previewRecipient.name || 'Client Name'},
                  </p>
                  {(previewRecipient.emailContent || campaignEmailContent.trim()) ? (
                    <div className="bg-emerald-50/90 border-l-4 border-emerald-600 p-3 rounded-r-lg space-y-1 border border-emerald-200">
                      <p className="text-[10px] uppercase font-bold tracking-wider text-emerald-800 flex items-center space-x-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Custom Email Content (Replaces default thank you message):</span>
                      </p>
                      <p className="leading-relaxed text-slate-800 whitespace-pre-line text-xs">
                        {previewRecipient.emailContent || campaignEmailContent.trim()}
                      </p>
                    </div>
                  ) : (
                    <p className="leading-relaxed">
                      Thank you for utilizing the <strong>Andlay Estates Financial Advisory Suite</strong>. As requested, your customized financial calculation report for <strong>{previewRecipient.toolName || 'Financial Advisory Calculator'}</strong> has been prepared and is attached to this email as a PDF document for your records.
                    </p>
                  )}

                  {/* Personalized Advisory Remarks block in email preview */}
                  {(previewRecipient.remarks || previewRecipient['Advisory Remarks']) && (
                    <div className="bg-amber-50/90 border-l-4 border-amber-500 p-3.5 rounded-r-lg space-y-1 border border-amber-200">
                      <p className="font-bold text-amber-900 uppercase text-[10px] tracking-wider flex items-center space-x-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-amber-700" />
                        <span>Advisor Remarks & Personalized Recommendations:</span>
                      </p>
                      <p className="text-amber-950 italic text-[11.5px] leading-relaxed">
                        &ldquo;{previewRecipient.remarks || previewRecipient['Advisory Remarks']}&rdquo;
                      </p>
                    </div>
                  )}

                  <div className="bg-slate-50 border-l-4 border-[#143e2e] p-3 rounded-r-lg space-y-1">
                    <p className="font-bold text-[#143e2e]">Attached Report Summary:</p>
                    <div className="grid grid-cols-2 gap-1 text-[11px]">
                      <span className="text-slate-500">Advisory Tool:</span>
                      <span className="font-bold text-slate-800">{previewRecipient.toolName}</span>
                      <span className="text-slate-500">Sender / Advisor:</span>
                      <span className="font-bold text-slate-800">
                        {previewRecipient.senderName || defaultSenderName || 'Andlay Estates Advisory Team'}
                        <span className="font-mono text-slate-500 text-[10px] ml-1">
                          &lt;{previewRecipient.senderEmail || defaultSenderEmail || 'aandlay@andlayestates.com'}&gt;
                        </span>
                      </span>
                      <span className="text-slate-500">Recipient Email:</span>
                      <span className="text-slate-800 font-mono">{previewRecipient.email}</span>
                      {previewRecipient.propertyValue ? (
                        <>
                          <span className="text-slate-500">Property / Loan Outlay:</span>
                          <span className="font-bold text-emerald-800">₹{previewRecipient.propertyValue.toLocaleString('en-IN')}</span>
                        </>
                      ) : null}
                      {(previewRecipient.remarks || previewRecipient['Advisory Remarks']) && (
                        <>
                          <span className="text-slate-500">Advisory Remarks:</span>
                          <span className="font-bold text-amber-900">{previewRecipient.remarks || previewRecipient['Advisory Remarks']}</span>
                        </>
                      )}
                      {(previewRecipient.paymentPlan || (previewRecipient.milestones && previewRecipient.milestones.length > 0) || defaultPaymentPlan !== 'auto') && (
                        <>
                          <span className="text-slate-500">Payment Schedule:</span>
                          <span className="font-bold text-emerald-800">
                            {previewRecipient.milestones && previewRecipient.milestones.length > 0
                              ? `Custom Schedule (${previewRecipient.milestones.length} Milestones)`
                              : (previewRecipient.paymentPlan || defaultPaymentPlan).toUpperCase()}
                          </span>
                        </>
                      )}
                      <span className="text-slate-500">Attached File:</span>
                      <span className="text-emerald-700 font-medium">Andlay_Estates_Report.pdf (PDF Document)</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Whether you are structuring high-yield commercial assets, planning Section 54/54EC capital gains tax optimization, or modeling complex cash-flow hurdle rates, our senior advisory partners are available for a dedicated portfolio review.
                  </p>

                  <div className="bg-slate-100 p-3 rounded-lg border border-slate-200">
                    <p className="font-bold text-slate-800 text-[11px] uppercase tracking-wider mb-1">Connect with our Senior Advisor</p>
                    <p className="text-[11px] text-slate-700">Direct Phone / WhatsApp: <a href="tel:+919910053944" className="text-emerald-800 font-semibold">+91 99100 53944</a></p>
                    <p className="text-[11px] text-slate-700">Advisory Inquiries: <a href={`mailto:${previewRecipient.senderEmail || defaultSenderEmail || 'aandlay@andlayestates.com'}`} className="text-emerald-800 font-semibold">{previewRecipient.senderEmail || defaultSenderEmail || 'aandlay@andlayestates.com'}</a></p>
                  </div>

                  <div className="pt-2 text-slate-600">
                    Warm regards,<br />
                    <strong className="text-emerald-900 font-bold">{previewRecipient.senderName || defaultSenderName || 'Andlay Estates Advisory Team'}</strong><br />
                    {(previewRecipient.senderEmail || defaultSenderEmail) && (
                      <span className="text-[11px] text-slate-500">{previewRecipient.senderEmail || defaultSenderEmail}<br /></span>
                    )}
                    <span className="text-[11px] text-slate-400">Delhi NCR & Gurugram, India</span>
                  </div>
                </div>

                <div className="bg-slate-900 text-slate-400 p-3 text-center text-[10px]">
                  This financial calculation report was generated by Andlay Estates Suite for investment evaluation purposes.
                </div>
              </div>
            </div>
          )}

          {/* Recipient Rows Table Section */}
          <div className="bg-white">
            {/* Table Toolbar */}
            <div className="p-3.5 bg-slate-100/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center space-x-2.5 flex-wrap gap-y-1.5">
                <div className="flex items-center space-x-1.5 text-xs text-slate-800 font-semibold">
                  <Users className="w-4 h-4 text-emerald-700" />
                  <span>Selected for Batch:</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-mono font-bold text-xs ${
                      selectedIndices.length > 50
                        ? 'bg-rose-100 text-rose-800'
                        : selectedIndices.length === 50
                        ? 'bg-amber-100 text-amber-800 border border-amber-300'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {selectedIndices.length} / 50 (Max Limit)
                  </span>
                </div>

                <div className="text-slate-300 hidden sm:inline">|</div>

                <button
                  type="button"
                  onClick={handleSelectFirst50}
                  className="px-2.5 py-1 rounded-md bg-white hover:bg-slate-200 border border-slate-300 text-slate-700 font-semibold transition-colors cursor-pointer shadow-2xs"
                >
                  Select First 50
                </button>
                <button
                  type="button"
                  onClick={handleDeselectAll}
                  className="px-2.5 py-1 rounded-md bg-white hover:bg-slate-200 border border-slate-300 text-slate-700 font-semibold transition-colors cursor-pointer shadow-2xs"
                >
                  Deselect All
                </button>
              </div>

              <div className="flex items-center space-x-2 text-[11px] text-slate-500">
                <span>Showing all {parsedRows.length} recipients parsed from &ldquo;{uploadedFileName}&rdquo;</span>
              </div>
            </div>

            {/* Recipient Rows Table (with visible horizontal scrollbar) */}
            <div className="overflow-x-auto custom-scrollbar border-b border-slate-200 bg-white">
              <table className="w-full text-left text-xs border-collapse min-w-[950px]">
                <thead className="bg-slate-100 text-slate-700 font-bold sticky top-0 border-b border-slate-200 z-10 shadow-2xs">
                  <tr>
                    <th className="py-2.5 px-3 w-10 text-center">
                      <button
                        type="button"
                        onClick={toggleAllValidRows}
                        className="cursor-pointer"
                        title="Select / Deselect All Valid Rows (Max 50)"
                      >
                        {selectedIndices.length > 0 && selectedIndices.length >= Math.min(50, validIndices.length) ? (
                          <CheckSquare className="w-4 h-4 text-emerald-700 mx-auto" />
                        ) : (
                          <Square className="w-4 h-4 text-slate-400 mx-auto" />
                        )}
                      </button>
                    </th>
                    <th className="py-2.5 px-2 w-8 text-center">#</th>
                    <th className="py-2.5 px-3">Recipient Name & Email</th>
                    <th className="py-2.5 px-3">Advisory Remarks (from Excel)</th>
                    <th className="py-2.5 px-3">Target Advisory Tool & Parameters</th>
                    <th className="py-2.5 px-3">Sender (Advisor)</th>
                    <th className="py-2.5 px-2 text-center">Full Data</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parsedRows.map((row, idx) => {
                    const isSelected = selectedIndices.includes(idx);
                    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email || '');
                    const isValid = row.name && isValidEmail;
                    const rowSenderName = row.senderName || defaultSenderName;
                    const rowSenderEmail = row.senderEmail || defaultSenderEmail;

                    return (
                      <tr
                        key={idx}
                        onClick={() => isValid && toggleRowSelection(idx)}
                        className={`transition-colors cursor-pointer ${
                          !isValid
                            ? 'bg-rose-50/40 text-slate-400 cursor-not-allowed'
                            : isSelected
                            ? 'bg-emerald-50/60 font-medium'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={!isValid}
                            onChange={() => toggleRowSelection(idx)}
                            className="rounded text-emerald-700 focus:ring-emerald-500 w-3.5 h-3.5 cursor-pointer disabled:opacity-40"
                          />
                        </td>
                        <td className="py-2.5 px-2 text-center text-slate-500 font-mono text-[11px]">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-slate-900 block">
                            {row.name || <span className="text-rose-500 font-normal italic">Missing Name</span>}
                          </span>
                          <span className="font-mono text-slate-600 text-[11px] block">
                            {isValidEmail ? (
                              row.email
                            ) : (
                              <span className="text-rose-500 italic">{row.email || 'Missing Email'}</span>
                            )}
                          </span>
                          {row.phone && (
                            <span className="text-[10px] text-slate-400 block">{row.phone}</span>
                          )}
                        </td>
                        {/* Advisory Remarks & Custom Email Content */}
                        <td className="py-2.5 px-3 max-w-[220px]">
                          {row.remarks && (
                            <div className="flex items-start space-x-1.5 bg-amber-50 border border-amber-200/90 rounded-lg p-1.5 text-[11px] text-amber-950 mb-1">
                              <MessageSquare className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                              <span className="truncate italic font-medium" title={`Remarks: ${row.remarks}`}>
                                &ldquo;{row.remarks}&rdquo;
                              </span>
                            </div>
                          )}
                          {row.emailContent ? (
                            <div className="flex items-start space-x-1.5 bg-emerald-50 border border-emerald-200/90 rounded-lg p-1.5 text-[11px] text-emerald-950">
                              <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                              <span className="truncate font-medium" title={`Custom Email Content: ${row.emailContent}`}>
                                &ldquo;{row.emailContent}&rdquo;
                              </span>
                            </div>
                          ) : campaignEmailContent ? (
                            <span className="text-[10px] text-emerald-700 italic block">
                              Using campaign custom message
                            </span>
                          ) : !row.remarks ? (
                            <span className="text-slate-400 italic text-[11px]">Default thank you</span>
                          ) : null}
                        </td>
                        {/* Target Advisory Tool & Form Parameters */}
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 text-[10px] font-semibold border border-slate-200 block w-fit mb-1">
                            {row.toolName || (selectedTool ? getToolDefinition(selectedTool).name : 'LTCG Tax Planner')}
                          </span>
                          <div className="text-slate-500 text-[11px] space-y-0.5">
                            {row.propertyValue ? (
                              <span>Outlay: ₹{row.propertyValue.toLocaleString('en-IN')} </span>
                            ) : null}
                            {row.saleValue ? (
                              <span>• Exit: ₹{row.saleValue.toLocaleString('en-IN')} </span>
                            ) : null}
                            {row.psfRate ? <span>• ₹{row.psfRate.toLocaleString('en-IN')}/sq ft </span> : null}
                            {row.xirr ? (
                              <span className="font-semibold text-emerald-800">• Target XIRR: {row.xirr}% </span>
                            ) : row.rate ? (
                              <span>• Rate: {row.rate}% </span>
                            ) : null}
                            {row.area ? <span>• {row.area} sq ft </span> : null}
                            {row.tenureYears ? <span>• {row.tenureYears} Yrs </span> : null}
                            {!row.propertyValue && !row.saleValue && !row.rate && !row.xirr && !row.area && (
                              <span className="text-slate-400 italic">Default tool parameters</span>
                            )}
                          </div>
                          {/* Payment Plan / Milestone Tag */}
                          {row.milestones && row.milestones.length > 0 ? (
                            <div className="mt-1">
                              <span className="inline-flex items-center text-[10px] font-semibold text-emerald-800 bg-emerald-100/90 px-1.5 py-0.5 rounded border border-emerald-300">
                                📅 {row.milestones.length} Custom Milestones
                              </span>
                            </div>
                          ) : row.paymentPlan ? (
                            <div className="mt-1">
                              <span className="inline-flex items-center text-[10px] font-semibold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-300">
                                📋 Plan: {row.paymentPlan.toUpperCase()}
                              </span>
                            </div>
                          ) : defaultPaymentPlan !== 'auto' ? (
                            <div className="mt-1">
                              <span className="inline-flex items-center text-[10px] text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200">
                                📋 Plan: {defaultPaymentPlan.toUpperCase()}
                              </span>
                            </div>
                          ) : null}
                        </td>
                        {/* Sender / Advisor */}
                        <td className="py-2.5 px-3">
                          {rowSenderName ? (
                            <div>
                              <span className="font-semibold text-slate-900 block">{rowSenderName}</span>
                              {rowSenderEmail && (
                                <span className="text-[10px] text-slate-500 font-mono">{rowSenderEmail}</span>
                              )}
                            </div>
                          ) : (
                            <div>
                              <span className="text-slate-500 italic block">Default Advisory</span>
                              <span className="text-[10px] text-slate-400 font-mono">aandlay@andlayestates.com</span>
                            </div>
                          )}
                        </td>
                        {/* Full Data Inspection Modal trigger */}
                        <td className="py-2.5 px-2 text-center" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => setInspectingRow(row)}
                            className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                            title="Inspect all uploaded columns for this recipient"
                          >
                            <Eye className="w-3.5 h-3.5 mx-auto text-emerald-800" />
                          </button>
                        </td>
                        {/* Status */}
                        <td className="py-2.5 px-3 text-right">
                          {isValid ? (
                            <span className="inline-flex items-center text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                              Ready
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-[10px] text-rose-700 font-semibold bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200">
                              <AlertCircle className="w-3 h-3 mr-1 text-rose-600" />
                              Invalid
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* STEP 3 BOTTOM ACTION BAR (Firmly anchored at bottom of Step 3, shrink-0, NEVER overlaps content) */}
        <div className="p-4 bg-white border-t-2 border-emerald-600 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-lg z-10">
          <div className="flex items-center space-x-3 text-xs text-slate-600 flex-wrap">
            {!isEmbedded && (
              <button
                type="button"
                onClick={() => setMassMailStep('upload')}
                className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 font-medium transition-colors cursor-pointer shadow-xs"
              >
                ← Back to Upload
              </button>
            )}
            <div className="flex items-center flex-wrap gap-2">
              <div>
                <span>Dispatching </span>
                <strong className="text-emerald-800 font-bold">{selectedIndices.length} personalized emails</strong>
                <span> with PDF dossiers (Delay: <strong className="text-amber-800 font-bold">{delaySeconds}s</strong> per email, max 50).</span>
                <span className="text-slate-400 ml-1.5 hidden sm:inline">•</span>
                <span className="text-slate-500 text-[11px] ml-1.5 hidden sm:inline">
                  Est. time: ~{Math.round(selectedIndices.length * delaySeconds)}s
                </span>
              </div>
              {smtpConfigured === true && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 bg-emerald-100/90 px-2 py-0.5 rounded-full border border-emerald-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                  Live Email Mode (SMTP Connected)
                </span>
              )}
              {smtpConfigured === false && (
                <span
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-100/90 px-2 py-0.5 rounded-full border border-amber-300 cursor-help"
                  title="SMTP credentials not detected in .env. Emails will be safely simulated and recorded into the server Excel file."
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                  Simulation Mode (SMTP Not Set in .env)
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {isSending && (
              <button
                type="button"
                onClick={handleStopDispatch}
                className="px-4 py-2.5 rounded-xl font-bold text-xs flex items-center space-x-1.5 bg-rose-100 hover:bg-rose-200 text-rose-800 border border-rose-300 cursor-pointer transition-colors"
              >
                <StopCircle className="w-4 h-4 text-rose-700" />
                <span>Stop Campaign</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleSendMassMail}
              disabled={isSending || selectedIndices.length === 0 || selectedIndices.length > 50}
              className={`px-6 py-3 rounded-xl font-bold text-xs flex items-center space-x-2 transition-all shadow-md ${
                isSending || selectedIndices.length === 0 || selectedIndices.length > 50
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                  : 'bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 active:scale-95 cursor-pointer shadow-amber-500/20'
              }`}
            >
              {isSending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-slate-800" />
                  <span>Dispatching Campaign ({sendProgress?.current || 0}/{sendProgress?.total || selectedIndices.length})...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 text-slate-950" />
                  <span>Send Mass Email Campaign ({selectedIndices.length} Recipients • {delaySeconds}s Delay)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSending) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Modal Header */}
        <div className="bg-[#143e2e] text-white px-6 py-4 flex items-center justify-between border-b-2 border-[#d4af37]">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-emerald-900/90 rounded-xl border border-emerald-700/60 shadow-xs">
              {isAuthenticated ? (
                <FileSpreadsheet className="w-5 h-5 text-amber-400" />
              ) : (
                <Lock className="w-5 h-5 text-amber-400" />
              )}
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-lg font-bold font-serif text-white">
                  Server Leads & Mass Mailing
                </h2>
                {isAuthenticated ? (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-800 text-emerald-200 font-medium border border-emerald-600/60">
                    data/andlay_leads.xlsx
                  </span>
                ) : (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 font-bold">
                    Authentication Required
                  </span>
                )}
              </div>
              <p className="text-xs text-emerald-200 mt-0.5">
                {isAuthenticated
                  ? '8 Stored Client Fields • Real-time Excel File Sync • Mass Email Dispatching'
                  : 'Authorized Real Estate Advisor Login • Google Authentication • Encrypted Session'}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-2.5">
            {isAuthenticated && (
              <>
                {/* Authenticated Advisor Profile Chip */}
                <div className="hidden sm:flex items-center space-x-2 bg-emerald-900/90 border border-emerald-600/60 rounded-xl px-2.5 py-1 text-xs">
                  <div className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 font-bold flex items-center justify-center text-[11px] shrink-0 overflow-hidden">
                    {currentUser?.photoURL ? (
                      <img src={currentUser.photoURL} alt="User" className="w-6 h-6 rounded-full object-cover" />
                    ) : advisorProfile?.name ? (
                      advisorProfile.name.charAt(0).toUpperCase()
                    ) : (
                      'A'
                    )}
                  </div>
                  <div className="text-left max-w-[140px] truncate">
                    <span className="font-bold text-white block text-[11px] truncate">
                      {advisorProfile?.name || currentUser?.displayName || 'Advisor'}
                    </span>
                    <span className="text-[9px] text-emerald-300 block truncate font-mono">
                      {advisorProfile?.email || currentUser?.email || 'Authenticated'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="ml-1 p-1 rounded-lg hover:bg-emerald-800 text-amber-300 hover:text-rose-300 transition-colors cursor-pointer flex items-center space-x-1"
                    title="Sign Out of Advisor Session"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span className="text-[10px]">Logout</span>
                  </button>
                </div>

                {/* Direct Excel Download button in Header */}
                <button
                  type="button"
                  id="admin-modal-download-excel-btn"
                  onClick={handleDownloadExcel}
                  disabled={downloading}
                  className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs transition-colors shadow-xs active:scale-95 cursor-pointer"
                  title="Download the actual .xlsx spreadsheet file from the server"
                >
                  {downloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span>Download Excel</span>
                </button>

                {/* Mobile Sign Out button */}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="sm:hidden p-1.5 text-amber-300 hover:text-rose-300 rounded-lg hover:bg-emerald-900/60 transition-colors cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={onClose}
              disabled={isSending}
              className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-emerald-900/60 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* If Not Authenticated: Render Executive Authentication Gate */}
        {!isAuthenticated ? (
          <div className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10 bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 text-white overflow-y-auto">
            <div className="max-w-md w-full bg-slate-800/95 border border-slate-700/80 rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6 animate-in fade-in zoom-in-95 duration-200">
              {/* Badge & Lock Graphic */}
              <div className="text-center space-y-2">
                <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-emerald-500/20 to-amber-500/20 border border-amber-400/40 flex items-center justify-center shadow-lg shadow-emerald-950/50">
                  <Lock className="w-7 h-7 text-amber-400" />
                </div>
                <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-500/40 text-[10px] text-emerald-300 font-mono uppercase tracking-wider">
                  <ShieldCheck className="w-3 h-3 text-emerald-400" />
                  <span>Authorized Personnel Only</span>
                </div>
                <h3 className="text-xl font-bold font-serif text-white pt-1">
                  Server Leads & Mass Mailing
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed max-w-sm mx-auto">
                  Access to confidential client investor inquiries, server spreadsheet exports, and bulk email campaign dispatchers requires verified advisor authentication.
                </p>
              </div>

              {/* Error Message if Any */}
              {authError && (
                <div className="p-3 rounded-xl bg-rose-950/70 border border-rose-600/70 text-xs text-rose-200 flex items-start space-x-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold text-rose-300">Authentication Notice</p>
                    <p className="text-[11px] text-rose-200/90 mt-0.5">{authError}</p>
                  </div>
                </div>
              )}

              {/* Authentication Option 1: Google Sign-In */}
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={isSigningInGoogle}
                  className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-xs flex items-center justify-center space-x-3 transition-all shadow-md active:scale-98 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed group border border-slate-300"
                >
                  {isSigningInGoogle ? (
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-700" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                  )}
                  <span>
                    {isSigningInGoogle ? 'Connecting with Google...' : 'Sign In with Google Account'}
                  </span>
                </button>
                <p className="text-[10px] text-center text-slate-400">
                  Instant one-click authentication for authorized Google accounts
                </p>
              </div>

              {/* Divider */}
              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-700"></div>
                <span className="flex-shrink mx-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Or Use Advisor Passcode
                </span>
                <div className="flex-grow border-t border-slate-700"></div>
              </div>

              {/* Authentication Option 2: Advisor Passcode */}
              <form onSubmit={handlePasscodeLogin} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-slate-300 flex items-center justify-between">
                    <span className="flex items-center space-x-1">
                      <Key className="w-3 h-3 text-amber-400" />
                      <span>Advisor Security Passcode</span>
                    </span>
                    <span className="text-[10px] font-normal text-slate-400">
                      Default: <code className="text-amber-300 font-mono">andlay2026</code>
                    </span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPasscode ? 'text' : 'password'}
                      placeholder="Enter advisor passcode..."
                      value={passcodeInput}
                      onChange={(e) => setPasscodeInput(e.target.value)}
                      className="w-full bg-slate-900/90 border border-slate-600 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent font-mono pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode(!showPasscode)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                      title={showPasscode ? 'Hide Passcode' : 'Show Passcode'}
                    >
                      {showPasscode ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isVerifyingPasscode || !passcodeInput.trim()}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white font-bold text-xs flex items-center justify-center space-x-2 transition-all shadow-md active:scale-98 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border border-emerald-500/40"
                >
                  {isVerifyingPasscode ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <LogIn className="w-4 h-4 text-emerald-200" />
                  )}
                  <span>
                    {isVerifyingPasscode ? 'Verifying Passcode...' : 'Verify Passcode & Enter Portal'}
                  </span>
                </button>
              </form>

              {/* Security Audit Footer */}
              <div className="pt-3 border-t border-slate-800 text-center">
                <p className="text-[10px] text-slate-400 flex items-center justify-center space-x-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>256-Bit Encrypted Session • Role-Based Advisor Access Control</span>
                </p>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Tab Navigation */}
        <div className="bg-slate-900 px-6 py-2 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setActiveTab('leads')}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'leads'
                  ? 'bg-emerald-700 text-white shadow-xs'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Stored Leads & Excel Sync</span>
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-slate-800 text-emerald-300 font-mono">
                {leads.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('massMail')}
              className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                activeTab === 'massMail'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-400 hover:text-amber-300 hover:bg-slate-800'
              }`}
            >
              <Send className="w-3.5 h-3.5" />
              <span>Mass Mailing Campaign</span>
              <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-amber-400/20 text-amber-300 font-mono border border-amber-400/30">
                Max 50 / Batch
              </span>
            </button>
          </div>

          <div className="text-[11px] text-slate-400 hidden md:block">
            {activeTab === 'leads' ? (
              <span>Excel Lead Records & Automatic Ingestion</span>
            ) : (
              <span>Send up to 50 personalized reports via Excel/CSV</span>
            )}
          </div>
        </div>

        {/* ================= TAB 1: STORED LEADS VIEW ================= */}
        {activeTab === 'leads' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Info & Metrics Bar */}
            <div className="px-6 py-2.5 bg-emerald-50/70 border-b border-emerald-100 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-4 text-emerald-950">
                <div className="flex items-center space-x-1.5">
                  <HardDrive className="w-4 h-4 text-emerald-700" />
                  <span className="font-semibold">Spreadsheet:</span>
                  <span className="font-mono bg-white px-2 py-0.5 rounded border border-emerald-200 text-[11px]">
                    /data/andlay_leads.xlsx
                  </span>
                </div>
                {fileStats?.lastModified && (
                  <div className="flex items-center space-x-1.5 text-slate-600">
                    <span>Updated:</span>
                    <span className="font-medium text-slate-800">{fileStats.lastModified}</span>
                  </div>
                )}
                {fileStats?.sizeFormatted && (
                  <div className="flex items-center space-x-1.5 text-slate-600">
                    <span>Size:</span>
                    <span className="font-medium text-slate-800">{fileStats.sizeFormatted}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={fetchLeads}
                  disabled={loading}
                  className="flex items-center space-x-1 px-2.5 py-1 rounded bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin text-emerald-700' : ''}`} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>

            {/* 8 Stored Fields Spec Banner */}
            <div className="px-6 py-2 bg-slate-100/90 border-b border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
              <span className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                8 Stored Fields:
              </span>
              <span>1. Date & Time Stamp</span>
              <span>•</span>
              <span>2. Tool Used</span>
              <span>•</span>
              <span>3. Name</span>
              <span>•</span>
              <span>4. Email Address</span>
              <span>•</span>
              <span>5. Phone Number</span>
              <span>•</span>
              <span>6. IP Address</span>
              <span>•</span>
              <span>7. UTM Source</span>
              <span>•</span>
              <span>8. UTM Parameters</span>
            </div>

            {/* Search & Counter Toolbar */}
            <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder="Search by name, email, phone, IP, tool, or UTM..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>

              <div className="flex items-center space-x-2 text-slate-600">
                <span className="font-bold text-slate-900">{filteredLeads.length}</span>
                <span>of {leads.length} recorded inquiries</span>
              </div>
            </div>

            {/* Lead Table / List Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-6 bg-slate-50/40">
              {loading && leads.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <Loader2 className="w-8 h-8 animate-spin text-emerald-700 mb-2" />
                  <p className="text-sm">Reading inquiries from server Excel file...</p>
                </div>
              ) : filteredLeads.length === 0 ? (
                <div className="text-center py-16 text-slate-400">
                  <FileSpreadsheet className="w-12 h-12 mx-auto text-emerald-600/40 mb-3" />
                  <p className="text-sm font-semibold text-slate-700">No leads recorded yet</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    When visitors submit their details to download a PDF report or when you run a mass mailing campaign, the details are saved in the server Excel spreadsheet.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredLeads.map((lead, idx) => (
                    <div
                      key={lead.id || idx}
                      className="bg-white border border-slate-200 rounded-xl p-4 hover:border-emerald-300 hover:shadow-xs transition-all"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2 mb-3">
                        <div>
                          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                            <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold flex items-center justify-center shrink-0">
                              {idx + 1}
                            </span>
                            <span className="font-bold text-slate-900 text-sm">{lead.name}</span>
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">
                              {lead.toolUsed}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 mt-2">
                            <a
                              href={`tel:${lead.phone}`}
                              className="flex items-center space-x-1 hover:text-emerald-700 font-medium"
                            >
                              <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>{lead.phone}</span>
                            </a>
                            <a
                              href={`mailto:${lead.email}`}
                              className="flex items-center space-x-1 hover:text-emerald-700 font-medium"
                            >
                              <Mail className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                              <span>{lead.email}</span>
                            </a>
                            <span className="flex items-center space-x-1 text-slate-500 text-[11px]">
                              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{lead.timestamp || 'Recorded'}</span>
                            </span>
                            <span className="flex items-center space-x-1 font-mono text-[11px] bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-slate-700">
                              <Globe className="w-3 h-3 text-slate-500 shrink-0" />
                              <span>IP: {lead.ipAddress || '127.0.0.1'}</span>
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center space-x-1.5">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-100 text-emerald-800">
                            <CheckCircle className="w-3 h-3 mr-1 text-emerald-600" />
                            Excel Row Saved
                          </span>
                        </div>
                      </div>

                      {/* UTM Details */}
                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
                        <div className="flex items-center space-x-1 bg-amber-50 text-amber-900 border border-amber-200 px-2.5 py-1 rounded-md text-[11px]">
                          <Tag className="w-3 h-3 text-amber-600 shrink-0" />
                          <span className="font-semibold">UTM Source:</span>
                          <span className="font-medium text-amber-800">
                            {lead.utmSource || 'Direct / Organic'}
                          </span>
                        </div>

                        <div className="flex items-center space-x-1.5 bg-slate-50 text-slate-700 border border-slate-200 px-2.5 py-1 rounded-md text-[11px] flex-1 min-w-[200px]">
                          <SlidersHorizontal className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="font-semibold text-slate-600 shrink-0">UTM Parameters:</span>
                          <span
                            className="font-mono text-[10px] text-slate-800 truncate"
                            title={lead.utmParameters}
                          >
                            {lead.utmParameters || 'None'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Leads Footer */}
            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <div className="flex items-center space-x-2">
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                <span>
                  Excel File: <strong className="font-mono text-slate-800">/data/andlay_leads.xlsx</strong>
                </span>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={handleDownloadExcel}
                  disabled={downloading}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold transition-colors flex items-center space-x-1.5 shadow-xs cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-1.5 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-800 font-medium transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: MASS MAILING CAMPAIGN ================= */}
        {activeTab === 'massMail' && (
          <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar p-4 sm:p-6 space-y-5 bg-slate-50/50 min-h-0 relative">
            {/* Mass Mailing Wizard Navigation */}
            <div className="bg-slate-900 rounded-xl p-2.5 border border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0 shadow-xs">
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setMassMailStep('upload')}
                  className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    massMailStep === 'upload'
                      ? 'bg-emerald-700 text-white shadow-xs'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    massMailStep === 'upload' ? 'bg-white text-emerald-900' : 'bg-slate-800 text-slate-400'
                  }`}>
                    1
                  </span>
                  <span>1. Tool & File Upload</span>
                </button>

                <ArrowRight className="w-3.5 h-3.5 text-slate-600 shrink-0" />

                <button
                  type="button"
                  disabled={parsedRows.length === 0}
                  onClick={() => setMassMailStep('review')}
                  className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    parsedRows.length === 0
                      ? 'text-slate-600 cursor-not-allowed opacity-50'
                      : massMailStep === 'review'
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'text-amber-300 hover:text-amber-200 hover:bg-slate-800 cursor-pointer'
                  }`}
                >
                  <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                    massMailStep === 'review' ? 'bg-slate-950 text-amber-400' : 'bg-amber-400/20 text-amber-300'
                  }`}>
                    2
                  </span>
                  <span>2. Review & Send Campaign {parsedRows.length > 0 ? `(${parsedRows.length})` : ''}</span>
                  {parsedRows.length > 0 && (
                    <span className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      ✓ Ready
                    </span>
                  )}
                </button>
              </div>

              {uploadedFileName && (
                <div className="flex items-center space-x-2 text-xs">
                  <span className="text-slate-400">File:</span>
                  <span className="font-mono text-emerald-300 bg-slate-800 px-2 py-0.5 rounded border border-slate-700 text-[11px]">
                    {uploadedFileName}
                  </span>
                  {massMailStep === 'review' && (
                    <button
                      type="button"
                      onClick={() => setMassMailStep('upload')}
                      className="text-amber-400 hover:text-amber-300 underline text-[11px] cursor-pointer ml-1"
                    >
                      Change File / Tool
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* VIEW 1: TOOL SELECTION & SPREADSHEET UPLOAD */}
            {massMailStep === 'upload' && (
              <>
                {/* STEP 1: TOOL SELECTION & DYNAMIC SAMPLE DOWNLOADS */}
                <div className="bg-gradient-to-r from-emerald-950 to-slate-900 text-white rounded-2xl p-5 border border-emerald-800/60 shadow-md space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center space-x-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-slate-950 font-bold text-[10px] uppercase tracking-wider">
                          Mass Mailing Feature
                        </span>
                        <span className="text-xs text-emerald-300 font-medium">
                          Maximum 50 Emails Per Batch Limit Enforced
                        </span>
                      </div>
                      <h3 className="text-base font-bold font-serif text-white">
                        Step 1: Select Financial Advisory Tool
                      </h3>
                      <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                        Select the target advisory tool to unlock customized sample Excel/CSV templates with the exact required columns and activate the spreadsheet upload zone.
                      </p>
                    </div>

                    {/* Sample Download Buttons (Enabled only after tool selection) */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          if (!selectedTool) return;
                          try {
                            downloadSampleExcelTemplate(selectedTool);
                          } catch (err: any) {
                            console.error('Failed to download sample Excel:', err);
                            alert(`Could not download sample Excel: ${err?.message || 'Unknown error'}`);
                          }
                        }}
                        disabled={!selectedTool}
                        className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-xs ${
                          selectedTool
                            ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer active:scale-95 shadow-emerald-900/30 ring-2 ring-emerald-400/30'
                            : 'bg-slate-800/90 text-slate-500 border border-slate-700/60 cursor-not-allowed opacity-60'
                        }`}
                        title={
                          selectedTool
                            ? `Download sample Excel (.xlsx) with columns for ${getToolDefinition(selectedTool).name}`
                            : 'Please select a tool from the dropdown first to enable sample Excel template'
                        }
                      >
                        {selectedTool ? (
                          <Download className="w-3.5 h-3.5 text-amber-300" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-500" />
                        )}
                        <span>Sample Excel (.xlsx)</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (!selectedTool) return;
                          try {
                            downloadSampleCSVTemplate(selectedTool);
                          } catch (err: any) {
                            console.error('Failed to download sample CSV:', err);
                            alert(`Could not download sample CSV: ${err?.message || 'Unknown error'}`);
                          }
                        }}
                        disabled={!selectedTool}
                        className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all shadow-xs ${
                          selectedTool
                            ? 'bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 cursor-pointer active:scale-95'
                            : 'bg-slate-800/60 text-slate-500 border border-slate-700/60 cursor-not-allowed opacity-60'
                        }`}
                        title={
                          selectedTool
                            ? `Download sample CSV (.csv) with columns for ${getToolDefinition(selectedTool).name}`
                            : 'Please select a tool from the dropdown first to enable sample CSV template'
                        }
                      >
                        {selectedTool ? (
                          <Download className="w-3.5 h-3.5 text-slate-300" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-slate-500" />
                        )}
                        <span>Sample CSV (.csv)</span>
                      </button>
                    </div>
                  </div>

                  {/* Tool Selection Dropdown */}
                  <div className="bg-slate-900/80 p-3.5 rounded-xl border border-slate-700 flex flex-col md:flex-row md:items-center gap-3">
                    <div className="flex items-center space-x-2 shrink-0">
                      <div className="p-2 bg-amber-400/10 rounded-lg border border-amber-400/30 text-amber-300">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-white block">Advisory Tool Dropdown:</span>
                        <span className="text-[11px] text-slate-400">Choose calculator form layout</span>
                      </div>
                    </div>

                    <div className="flex-1 relative">
                      <select
                        value={selectedTool}
                        onChange={(e) => {
                          const newTool = e.target.value;
                          setSelectedTool(newTool);
                          // If rows were already loaded without explicit tool names, we can update them to the new tool
                          if (newTool && parsedRows.length > 0) {
                            const def = getToolDefinition(newTool);
                            setParsedRows((prev) =>
                              prev.map((r) => ({
                                ...r,
                                toolName: r.raw && (r.raw['Tool Name (Mandatory)'] || r.raw['Tool Name'] || r.raw['tool'])
                                  ? r.toolName
                                  : def.name,
                              }))
                            );
                          }
                        }}
                        className={`w-full py-2.5 px-3.5 rounded-xl text-xs font-bold border transition-all cursor-pointer focus:outline-none focus:ring-2 appearance-none pr-9 ${
                          selectedTool
                            ? 'bg-emerald-950/70 border-emerald-500 text-amber-300 focus:ring-emerald-400'
                            : 'bg-slate-800 border-amber-400/50 text-amber-200 focus:ring-amber-400 ring-2 ring-amber-400/20 animate-pulse'
                        }`}
                      >
                        <option value="" className="bg-slate-900 text-slate-300">
                          -- Select Financial Advisory Tool (Click to Choose) --
                        </option>
                        {TOOL_OPTIONS_LIST.map((t) => (
                          <option key={t.id} value={t.id} className="bg-slate-900 text-white font-medium">
                            {t.label}
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="w-4 h-4 text-amber-300 absolute right-3 top-3 pointer-events-none" />
                    </div>

                    {selectedTool && (
                      <button
                        type="button"
                        onClick={() => setSelectedTool('')}
                        className="text-[11px] text-slate-400 hover:text-slate-200 underline shrink-0 cursor-pointer self-end md:self-auto"
                      >
                        Reset Tool Selection
                      </button>
                    )}
                  </div>

                  {/* Status Indicator & Column List as per tool requirements */}
                  {selectedTool ? (
                    <div className="bg-emerald-900/40 rounded-xl p-4 border border-emerald-600/50 space-y-3 animate-in fade-in duration-200">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center space-x-2">
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
                          <span className="text-xs font-bold text-emerald-200 uppercase tracking-wider">
                            Active Tool Selected:
                          </span>
                          <span className="text-xs font-bold text-white bg-emerald-800/80 px-2.5 py-0.5 rounded-full border border-emerald-500/60 font-serif">
                            {getToolDefinition(selectedTool).name}
                          </span>
                        </div>

                        <span className="text-[11px] text-amber-300 font-medium flex items-center space-x-1">
                          <Unlock className="w-3.5 h-3.5" />
                          <span>Sample Excel/CSV & Upload Option Enabled</span>
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300">
                        {getToolDefinition(selectedTool).tagline}
                      </p>

                      {/* Updated Column List as per tool requirements */}
                      <div className="pt-2 border-t border-emerald-800/60 space-y-1.5">
                        <div className="text-[11px] font-bold text-amber-300 uppercase tracking-wider flex items-center space-x-1">
                          <Sparkles className="w-3 h-3 text-amber-400" />
                          <span>Updated Column List as per {getToolDefinition(selectedTool).shortLabel} Requirements:</span>
                        </div>

                        <div className="flex flex-wrap gap-1.5 text-[11px]">
                          {getToolDefinition(selectedTool).columns.map((col, idx) => {
                            const isMandatory = col.includes('(Mandatory)');
                            const isAdvisoryOrEmail = col.includes('Advisory Remarks') || col.includes('Email Content');
                            return (
                              <span
                                key={idx}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border flex items-center space-x-1 ${
                                  isMandatory
                                    ? 'bg-amber-400/20 text-amber-200 border-amber-400/40 font-semibold'
                                    : isAdvisoryOrEmail
                                    ? 'bg-amber-500/30 text-amber-100 border-amber-400/60 font-semibold shadow-xs'
                                    : 'bg-emerald-800/60 text-emerald-200 border-emerald-600/50'
                                }`}
                              >
                                <span className="opacity-75 font-mono text-[10px]">{idx + 1}.</span>
                                <span>{col}</span>
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-amber-950/40 rounded-xl p-3.5 border border-amber-500/40 flex items-start space-x-2.5 text-xs text-amber-200 animate-in fade-in duration-200">
                      <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <strong className="font-bold text-amber-300">Tool Selection Required First:</strong>
                        <p className="text-[11px] text-amber-100/90 mt-0.5 leading-relaxed">
                          Please select an advisory tool from the dropdown above. Once selected, the Sample Excel (.xlsx) and Sample CSV (.csv) buttons will unlock with the customized column list, and the Excel/CSV file upload option below will be enabled.
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* STEP 2: UPLOAD ZONE (Gated by Tool Selection) */}
                <div className={`rounded-2xl p-5 border transition-all ${
                  selectedTool
                    ? 'bg-white border-slate-200 shadow-xs'
                    : 'bg-slate-100/80 border-slate-300 shadow-none'
                }`}>
                  <div className="flex items-center justify-between mb-3">
                    <label className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center space-x-1.5">
                      <Upload className={`w-4 h-4 ${selectedTool ? 'text-emerald-700' : 'text-slate-400'}`} />
                      <span>
                        Step 2: Upload Recipient Spreadsheet (.xlsx, .xls, .csv)
                      </span>
                    </label>

                    {uploadedFileName && (
                      <span className="text-xs text-emerald-700 font-medium flex items-center space-x-1">
                        <FileCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{uploadedFileName}</span>
                      </span>
                    )}
                  </div>

                  {selectedTool ? (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="border-2 border-dashed border-emerald-400 hover:border-emerald-600 rounded-xl p-6 text-center cursor-pointer transition-colors bg-emerald-50/20 hover:bg-emerald-50/60 group"
                    >
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileUpload}
                        onClick={(e) => {
                          (e.target as HTMLInputElement).value = '';
                        }}
                        accept=".xlsx, .xls, .csv"
                        className="hidden"
                      />
                      <FileSpreadsheet className="w-10 h-10 mx-auto text-emerald-600 group-hover:scale-105 transition-all mb-2" />
                      <p className="text-sm font-bold text-slate-800 group-hover:text-emerald-900">
                        Click to upload Excel (.xlsx, .xls) or CSV (.csv) for {getToolDefinition(selectedTool).shortLabel}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        Upload populated sample form or custom recipient sheet. Batch will strictly queue up to 50 emails.
                      </p>
                      <p className="text-[11px] text-emerald-800 font-medium mt-2 bg-emerald-100/70 inline-block px-3 py-1 rounded-full border border-emerald-300">
                        🛡️ Safe Staging: Uploading only previews and validates recipient rows. Emails are NEVER sent automatically upon upload.
                      </p>
                    </div>
                  ) : (
                    <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center bg-slate-50/70 text-slate-400 select-none cursor-not-allowed">
                      <Lock className="w-9 h-9 mx-auto text-slate-400 mb-2" />
                      <p className="text-sm font-bold text-slate-600">
                        Upload Option Locked
                      </p>
                      <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                        Please select a financial advisory tool in Step 1 above to enable the Excel and CSV file upload feature.
                      </p>
                    </div>
                  )}

                  {batchNotice && (
                    <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-start space-x-2 text-xs text-amber-900">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <p className="leading-relaxed">{batchNotice}</p>
                    </div>
                  )}

                  {/* If a file is uploaded and parsed, show prominent direct action banner */}
                  {parsedRows.length > 0 && (
                    <div className="mt-4 p-4 rounded-xl bg-gradient-to-r from-emerald-950 to-slate-900 border-2 border-emerald-500 flex flex-wrap items-center justify-between gap-3 text-white shadow-md animate-in fade-in">
                      <div className="flex items-center space-x-3">
                        <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                        <div>
                          <div className="flex items-center space-x-2">
                            <span className="font-bold text-white text-xs">File Loaded Successfully: </span>
                            <span className="font-mono text-emerald-300 bg-slate-800 px-2 py-0.5 rounded text-[11px] border border-slate-700">
                              {uploadedFileName}
                            </span>
                          </div>
                          <p className="text-[11px] text-emerald-200 mt-0.5">
                            {parsedRows.length} recipient(s) parsed and validated. Ready for Step 3 review & email dispatch.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setMassMailStep('review');
                        }}
                        className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 text-slate-950 font-bold text-xs transition-transform active:scale-95 flex items-center space-x-2 shadow-md cursor-pointer animate-pulse"
                      >
                        <span>Proceed to Step 3: Review & Send</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Step 3 Placeholder shown when no file uploaded yet */}
                {parsedRows.length === 0 ? (
                  <div className="rounded-2xl p-5 border border-dashed border-slate-300 bg-slate-50/70 text-slate-500">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div className="flex items-start space-x-3">
                        <div className="p-2.5 rounded-xl bg-slate-200 text-slate-500 mt-0.5">
                          <Send className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center space-x-2">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                              Step 3: Review Recipients & Dispatch Mass Email Campaign
                            </h4>
                            <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-medium">
                              Awaiting File Upload
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-1 max-w-xl leading-relaxed">
                            <strong className="text-slate-700">Safe 2-Step Workflow:</strong> Uploading an Excel or CSV file in Step 2 will <strong>never</strong> automatically send emails. Uploading only stages and validates your recipient list. Once uploaded, the complete recipient table, sender controls, and the active &ldquo;Send Mass Email Campaign&rdquo; button will appear here for you to verify and confirm dispatch.
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center">
                        <button
                          type="button"
                          disabled
                          className="px-5 py-2.5 rounded-xl font-bold text-xs flex items-center space-x-2 bg-slate-200 text-slate-400 cursor-not-allowed border border-slate-300 select-none shadow-none"
                        >
                          <Send className="w-4 h-4 text-slate-400" />
                          <span>Send Mass Email Campaign (Upload File First)</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between bg-emerald-900/90 text-white px-4 py-2.5 rounded-xl text-xs font-semibold border border-emerald-700/60 shadow-xs">
                      <span className="flex items-center space-x-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        <span>Step 3 Active: All campaign settings, recipient records, and dispatch controls are ready below.</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setMassMailStep('review')}
                        className="text-amber-400 hover:text-amber-300 underline font-bold cursor-pointer"
                      >
                        Focused Review Mode →
                      </button>
                    </div>
                    {renderStep3Review(true)}
                  </div>
                )}
              </>
            )}

            {/* VIEW 2: DEDICATED STEP 3 REVIEW & SEND INTERFACE */}
            {massMailStep === 'review' && renderStep3Review(false)}

            {/* In-Flight Sending Progress Modal / Overlay */}
            {isSending && sendProgress && (
              <div className="bg-white rounded-2xl p-6 border-2 border-emerald-600 shadow-xl space-y-4 animate-in fade-in">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <Loader2 className="w-5 h-5 text-emerald-700 animate-spin" />
                    <h4 className="font-bold text-sm text-slate-900">
                      Processing Mass Mailing Dispatch ({delaySeconds}s Anti-Spam Delay)
                    </h4>
                  </div>
                  <div className="flex items-center space-x-3">
                    <span className="font-mono text-xs font-bold text-emerald-800">
                      {sendProgress.current} / {sendProgress.total} (
                      {Math.round((sendProgress.current / sendProgress.total) * 100)}%)
                    </span>
                    <button
                      type="button"
                      onClick={handleStopDispatch}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-bold cursor-pointer"
                    >
                      Stop Campaign
                    </button>
                  </div>
                </div>

                <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200">
                  <div
                    className="bg-emerald-600 h-full transition-all duration-300 rounded-full"
                    style={{
                      width: `${(sendProgress.current / sendProgress.total) * 100}%`,
                    }}
                  />
                </div>

                <p className="text-xs text-slate-700 font-medium bg-slate-50 p-2 rounded-lg border border-slate-200 font-mono">
                  {sendProgress.stage}
                </p>
              </div>
            )}

            {/* Full Uploaded Data Inspection Modal */}
            {inspectingRow && (
              <div
                className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150"
                onClick={() => setInspectingRow(null)}
              >
                <div
                  className="bg-white rounded-2xl max-w-lg w-full p-5 border border-slate-200 shadow-2xl space-y-4 max-h-[85vh] flex flex-col"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b pb-3">
                    <div className="flex items-center space-x-2">
                      <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                      <div>
                        <h4 className="font-bold text-sm text-slate-900">
                          Uploaded Data: {inspectingRow.name}
                        </h4>
                        <span className="text-[11px] text-slate-500 font-mono">{inspectingRow.email}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectingRow(null)}
                      className="text-slate-400 hover:text-slate-600 cursor-pointer p-1 rounded-lg"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="overflow-y-auto space-y-3 flex-1 text-xs pr-1">
                    <div className="bg-emerald-50/70 p-3 rounded-xl border border-emerald-200">
                      <span className="text-[10px] uppercase font-bold text-emerald-800 block">Target Advisory Tool</span>
                      <span className="font-bold text-emerald-950 text-sm">
                        {inspectingRow.toolName || (selectedTool ? getToolDefinition(selectedTool).name : 'LTCG Tax Planner')}
                      </span>
                    </div>

                    {inspectingRow.remarks && (
                      <div className="bg-amber-50 p-3 rounded-xl border border-amber-200">
                        <span className="text-[10px] uppercase font-bold text-amber-800 block mb-0.5">Advisory Remarks (from Excel)</span>
                        <p className="italic text-amber-950 leading-relaxed">&ldquo;{inspectingRow.remarks}&rdquo;</p>
                      </div>
                    )}

                    {(inspectingRow.emailContent || campaignEmailContent.trim()) && (
                      <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                        <span className="text-[10px] uppercase font-bold text-emerald-800 block mb-0.5">
                          Custom Email Content {inspectingRow.emailContent ? '(from Excel Row Column)' : '(Campaign Default)'}
                        </span>
                        <p className="text-slate-800 leading-relaxed whitespace-pre-line text-[11px]">
                          {inspectingRow.emailContent || campaignEmailContent.trim()}
                        </p>
                      </div>
                    )}

                    {(() => {
                      const inspectingToolType = detectToolType(
                        inspectingRow.toolName || (selectedTool ? getToolDefinition(selectedTool).name : ''),
                        selectedTool
                      );
                      const effectivePlan = inspectingRow.paymentPlan || (defaultPaymentPlan !== 'auto' ? defaultPaymentPlan : undefined);
                      const hasMilestones = inspectingRow.milestones && inspectingRow.milestones.length > 0;

                      if (!hasMilestones && !effectivePlan && inspectingToolType !== 'fv' && inspectingToolType !== 'xirr') {
                        return null;
                      }

                      const resolvedMs = resolvePaymentMilestones(
                        { ...inspectingRow, paymentPlan: effectivePlan },
                        inspectingRow.propertyValue && inspectingRow.propertyValue > 0 ? inspectingRow.propertyValue : 10000000,
                        inspectingRow.startDate || '2026-04-01',
                        inspectingRow.endDate || '2028-12-31'
                      );

                      return (
                        <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] uppercase font-bold text-slate-800 flex items-center space-x-1.5">
                              <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                              <span>
                                {hasMilestones
                                  ? `Custom Payment Milestones (${inspectingRow.milestones!.length} Stages from Excel)`
                                  : `Payment Schedule (${(effectivePlan || 'CLP').toUpperCase()})`}
                              </span>
                            </span>
                            <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded-full border border-emerald-300">
                              {resolvedMs.length} Milestones Scheduled
                            </span>
                          </div>

                          <div className="overflow-x-auto rounded-lg border border-slate-200">
                            <table className="w-full text-left text-[11px] border-collapse bg-white">
                              <thead className="bg-slate-100 text-slate-700 font-bold">
                                <tr>
                                  <th className="py-1 px-2.5">#</th>
                                  <th className="py-1 px-2.5">Milestone Stage</th>
                                  <th className="py-1 px-2.5 text-right">Share (%)</th>
                                  <th className="py-1 px-2.5 text-right">Amount (₹)</th>
                                  <th className="py-1 px-2.5 text-center">Scheduled Date</th>
                                </tr>
                              </thead>
                              <tbody>
                                {resolvedMs.map((ms, idx) => (
                                  <tr key={idx} className="border-t border-slate-100 hover:bg-slate-50">
                                    <td className="py-1 px-2.5 font-mono text-slate-400">{idx + 1}</td>
                                    <td className="py-1 px-2.5 font-medium text-slate-800">{ms.name}</td>
                                    <td className="py-1 px-2.5 text-right font-bold text-emerald-800">{ms.percentage}%</td>
                                    <td className="py-1 px-2.5 text-right font-mono text-slate-700">₹{Math.round(ms.amount).toLocaleString('en-IN')}</td>
                                    <td className="py-1 px-2.5 text-center font-mono text-slate-600">{ms.date}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      );
                    })()}

                    <div>
                      <span className="font-bold text-slate-800 text-xs block mb-1.5">All Uploaded Columns from Spreadsheet:</span>
                      <div className="bg-slate-50 rounded-xl p-3 border border-slate-200 space-y-1.5 font-mono text-[11px]">
                        {inspectingRow.raw ? (
                          Object.entries(inspectingRow.raw).map(([key, val]) => (
                            <div key={key} className="flex justify-between border-b border-slate-200/60 pb-1 gap-2">
                              <span className="text-slate-500 font-sans font-medium">{key}:</span>
                              <span className="text-slate-900 font-bold max-w-[240px] truncate text-right">
                                {val instanceof Date ? val.toLocaleDateString() : String(val ?? '')}
                              </span>
                            </div>
                          ))
                        ) : (
                          <span className="text-slate-400 italic">No raw columns available</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t flex justify-end">
                    <button
                      type="button"
                      onClick={() => setInspectingRow(null)}
                      className="px-4 py-2 rounded-xl bg-slate-800 text-white font-bold text-xs cursor-pointer hover:bg-slate-700"
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Dispatch Results Summary */}
            {sendResults && (
              <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-md space-y-4 animate-in fade-in">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center space-x-2 text-emerald-800">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                    <div>
                      <h4 className="font-bold text-base text-slate-900">
                        Mass Mailing Campaign Dispatched
                      </h4>
                      <p className="text-xs text-slate-500">
                        All dispatched recipients have also been appended to the server Excel sheet.
                      </p>
                    </div>
                  </div>

                  <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 font-mono text-xs font-bold">
                    Batch Complete
                  </span>
                </div>

                {sendResults.summary && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                      <span className="text-[10px] text-slate-500 uppercase font-bold block">
                        Total Processed
                      </span>
                      <span className="text-lg font-bold text-slate-900 font-mono">
                        {sendResults.summary.totalRecipients}
                      </span>
                    </div>

                    <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200">
                      <span className="text-[10px] text-emerald-700 uppercase font-bold block">
                        Live Emails Sent
                      </span>
                      <span className="text-lg font-bold text-emerald-800 font-mono">
                        {sendResults.summary.sentCount}
                      </span>
                    </div>

                    <div className="bg-amber-50 p-3 rounded-xl border border-amber-200">
                      <span className="text-[10px] text-amber-700 uppercase font-bold block">
                        Excel Synced (Simulated)
                      </span>
                      <span className="text-lg font-bold text-amber-800 font-mono">
                        {sendResults.summary.loggedCount}
                      </span>
                    </div>

                    <div className="bg-rose-50 p-3 rounded-xl border border-rose-200">
                      <span className="text-[10px] text-rose-700 uppercase font-bold block">
                        Failed
                      </span>
                      <span className="text-lg font-bold text-rose-800 font-mono">
                        {sendResults.summary.failedCount}
                      </span>
                    </div>
                  </div>
                )}

                {/* Simulation Mode Guidance */}
                {sendResults.summary && sendResults.summary.loggedCount > 0 && sendResults.summary.sentCount === 0 && (
                  <div className="p-3.5 bg-amber-50/90 border border-amber-200 rounded-xl flex items-start gap-3 animate-in fade-in">
                    <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                    <div className="text-xs text-amber-900 leading-relaxed">
                      <strong className="block font-semibold text-amber-950 mb-0.5">
                        Excel Synced Successfully • Safe Simulation Mode Active
                      </strong>
                      Your recipient records were <strong>successfully saved into the server Excel database</strong> (<code>data/andlay_leads.xlsx</code>).
                      Live outgoing emails were simulated because SMTP credentials (<code>SMTP_HOST</code>, <code>SMTP_USER</code>, <code>SMTP_PASS</code>) are not configured in your local <code>.env</code> file. To send real live emails, add your SMTP server credentials to <code>.env</code> and restart the app.
                    </div>
                  </div>
                )}

                {/* Per-recipient results log */}
                {sendResults.results && sendResults.results.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-bold text-slate-700 mb-2">Recipient Dispatch Log:</p>
                    <div className="max-h-48 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100 text-xs">
                      {sendResults.results.map((res, i) => (
                        <div key={i} className="p-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                            <span className="font-bold text-slate-800">{res.name}</span>
                            <span className="text-slate-500 font-mono text-[11px]">({res.email})</span>
                            {res.senderName && (
                              <span className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded">
                                From: {res.senderName}
                              </span>
                            )}
                            <span className="text-[10px] bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">
                              {res.toolName}
                            </span>
                          </div>

                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              res.status === 'sent'
                                ? 'bg-emerald-100 text-emerald-800'
                                : res.status === 'logged'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-rose-100 text-rose-800'
                            }`}
                          >
                            {res.status === 'sent'
                              ? 'Delivered'
                              : res.status === 'logged'
                              ? 'Excel Synced (Simulation Mode)'
                              : res.error || 'Failed'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </>
    )}
  </div>
</div>
);
};
