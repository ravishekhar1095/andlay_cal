/**
 * Currency & Number Formatting Utilities
 */

export function formatCurrency(amount: number): string {
  if (!isFinite(amount) || isNaN(amount)) return 'NIL';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function formatIndianCurrency(num: number): string {
  if (!isFinite(num) || isNaN(num)) return '₹0';
  const rounded = Math.round(num);
  const sign = rounded < 0 ? '-' : '';
  const absNum = Math.abs(rounded);
  const x = absNum.toString();
  let lastThree = x.substring(x.length - 3);
  const otherBits = x.substring(0, x.length - 3);
  if (otherBits !== '') lastThree = ',' + lastThree;
  return sign + '₹' + otherBits.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
}

export function formatPDFCurrency(num: number): string {
  if (!isFinite(num) || isNaN(num)) return 'Rs. 0';
  const rounded = Math.round(num);
  const sign = rounded < 0 ? '-' : '';
  const absNum = Math.abs(rounded);
  const x = absNum.toString();
  let lastThree = x.substring(x.length - 3);
  const otherBits = x.substring(0, x.length - 3);
  if (otherBits !== '') lastThree = ',' + lastThree;
  return sign + 'Rs. ' + otherBits.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + lastThree;
}

export function formatLakhStr(num: number): string {
  if (!isFinite(num) || isNaN(num)) return '(₹0.00 Lakh)';
  const lakhs = num / 100000;
  return `(₹${lakhs.toFixed(2)} Lakh)`;
}

export function formatPDFLakhStr(num: number): string {
  if (!isFinite(num) || isNaN(num)) return '(Rs. 0.00 Lakh)';
  const lakhs = num / 100000;
  return `(Rs. ${lakhs.toFixed(2)} Lakh)`;
}

export function formatCrStr(num: number): string {
  if (!isFinite(num) || isNaN(num)) return '₹0.00 Cr';
  const cr = num / 10000000;
  return `₹${cr.toFixed(2)} Cr`;
}

export function formatPDFCrStr(num: number): string {
  if (!isFinite(num) || isNaN(num)) return 'Rs. 0.00 Cr';
  const cr = num / 10000000;
  return `Rs. ${cr.toFixed(2)} Cr`;
}

export function formatPercent(value: number): string {
  if (!isFinite(value) || isNaN(value)) {
    return 'NIL';
  }
  return value.toFixed(2) + '%';
}

export function isValidDate(dateString: string): boolean {
  if (!dateString) return false;
  const date = new Date(dateString);
  return date instanceof Date && !isNaN(date.getTime());
}

export function formatDDMMYYYY(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return '';
  if (typeof dateInput === 'string') {
    const match = dateInput.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const [, y, m, d] = match;
      return `${d}/${m}/${y}`;
    }
  }
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return typeof dateInput === 'string' ? dateInput : '';
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
}

export function getUIDateString(dateInput: Date | string): string {
  return formatDDMMYYYY(dateInput);
}

export function holdingPeriodLabel(purchaseDateStr: string, saleDateStr: string): string {
  const start = new Date(purchaseDateStr);
  const end = new Date(saleDateStr);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return 'Invalid dates';

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    days += new Date(end.getFullYear(), end.getMonth(), 0).getDate();
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return `${years} Years ${months} Months ${days} Days`;
}

export function getTimeHorizonLabel(startDate: Date | string, endDate: Date | string): string {
  const start = typeof startDate === 'string' ? new Date(startDate) : startDate;
  const end = typeof endDate === 'string' ? new Date(endDate) : endDate;
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return '-';

  let years = end.getFullYear() - start.getFullYear();
  let months = end.getMonth() - start.getMonth();
  let days = end.getDate() - start.getDate();

  if (days < 0) {
    months -= 1;
    days += new Date(end.getFullYear(), end.getMonth(), 0).getDate();
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const parts: string[] = [];
  if (years > 0) parts.push(`${years} ${years === 1 ? 'Year' : 'Years'}`);
  if (months > 0) parts.push(`${months} ${months === 1 ? 'Month' : 'Months'}`);
  if (days > 0 || parts.length === 0) parts.push(`${days} ${days === 1 ? 'Day' : 'Days'}`);

  return parts.join(', ');
}

