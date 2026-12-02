/**
 * Financial Tools TypeScript Definitions
 */

export interface ImprovementItem {
  id: string;
  amount: number;
  date: string;
}

export interface LTCGInput {
  purchasePrice: number;
  salePrice: number;
  purchaseDate: string;
  saleDate: string;
  stampValue: number;
  purchaseExpenses: number;
  saleExpenses: number;
  sec54: number;
  sec54ec: number;
  annualIncome: number; // Surcharge percentage slab
  improvements: ImprovementItem[];
}

export interface LTCGResult {
  purchasePrice: number;
  indexedPurchasePrice: number;
  salePrice: number;
  finalSale: number;
  expenses: number;
  indexedPurchaseExpenses: number;
  purchaseExpenses: number;
  totalImprovementCost: number;
  totalIndexedImprovementCost: number;
  oldLtcg: number | null;
  newLtcg: number;
  tax20: number;
  tax12: number;
  surcharge20: number;
  surcharge12: number;
  cess20: number;
  cess12: number;
  oldTotalTax: number | null;
  newTotalTax: number;
  sec54: number;
  sec54ec: number;
  annualIncome: number;
  diffYears: number;
  holdingLabel: string;
  purchaseDate?: string;
  saleDate?: string;
  purchaseCII?: number;
  saleCII?: number;
  purchaseFY?: string;
  saleFY?: string;
}

export interface MilestoneItem {
  id: string;
  name: string;
  type?: 'outflow' | 'inflow';
  amount: number;
  percentage: number;
  date: string;
}

export interface TargetXIRRRow {
  label: string;
  ratePercent: number;
  isBase: boolean;
}

export interface CashFlowRow {
  id: string;
  year: number;
  inflow: number;
}

/**
 * Basic user details stored in Excel and database
 */
export interface LeadRecord {
  id: string;
  timestamp: string;     // 1. Date & time stamp
  toolUsed: string;      // 2. Tool used
  name: string;          // 3. Name
  email: string;         // 4. Email address
  phone: string;         // 5. Phone number
  ipAddress: string;     // 6. IP address
  utmSource: string;     // 7. UTM Source
  utmParameters: string; // 8. UTM Parameters
  emailSentStatus?: 'sent' | 'logged' | 'failed';
}
