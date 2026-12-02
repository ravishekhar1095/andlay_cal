import jsPDF from 'jspdf';
import { LTCGResult, MilestoneItem, TargetXIRRRow, CashFlowRow } from '../types';
import { formatPDFCurrency, formatPercent, formatPDFLakhStr, formatDDMMYYYY } from '../utils/formatters';
import { LOGO_BANNER_BASE64, LOGO_SQUARE_BASE64 } from '../utils/logoData';
import { calculateRequiredSalePriceForXIRR, calculateXIRR } from '../utils/xirrSolver';

export interface GeneratedPDFResult {
  doc: jsPDF;
  filename: string;
  base64: string;
}

export interface ClientLeadInfo {
  name?: string;
  phone?: string;
  email?: string;
  remarks?: string;
}

// Brand Colors
const COLOR_FOREST_GREEN: [number, number, number] = [20, 62, 46]; // #143E2E
const COLOR_GOLD: [number, number, number] = [212, 175, 55]; // #D4AF37
const COLOR_EMERALD: [number, number, number] = [5, 150, 105]; // #059669
const COLOR_AMBER: [number, number, number] = [217, 119, 6]; // #D97706
const COLOR_RED: [number, number, number] = [185, 28, 28]; // #B91C1C
const COLOR_TEXT_DARK: [number, number, number] = [30, 41, 59]; // #1E293B
const COLOR_TEXT_MUTED: [number, number, number] = [100, 116, 139]; // #64748B
const COLOR_BG_LIGHT: [number, number, number] = [248, 250, 252]; // #F8FAFC
const COLOR_BG_HIGHLIGHT: [number, number, number] = [254, 249, 235]; // Light gold tint

// Helper for subtle page watermark
function drawPDFWatermark(doc: jsPDF) {
  try {
    if (typeof (doc as any).setGState === 'function' && (doc as any).GState) {
      (doc as any).saveGraphicsState();
      (doc as any).setGState(new (doc as any).GState({ opacity: 0.07 }));
      doc.addImage(LOGO_SQUARE_BASE64, 'JPEG', 55, 95, 100, 100);
      (doc as any).restoreGraphicsState();
    } else {
      doc.addImage(LOGO_SQUARE_BASE64, 'JPEG', 55, 95, 100, 100);
    }
  } catch {
    // Graceful fallback if image rendering fails
  }
}

// Vector icon helper: Crisp WhatsApp Icon
function drawWhatsAppVectorIcon(
  doc: jsPDF,
  cx: number,
  cy: number,
  r: number,
  fgColor: [number, number, number] = [255, 255, 255],
  bgColor: [number, number, number] = [37, 211, 102]
) {
  // WhatsApp brand circle background
  doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
  doc.circle(cx, cy, r, 'F');

  // Speech bubble pointer at ~7 o'clock
  doc.setFillColor(fgColor[0], fgColor[1], fgColor[2]);
  doc.triangle(
    cx - r * 0.65,
    cy + r * 0.65,
    cx - r * 0.15,
    cy + r * 0.35,
    cx - r * 0.45,
    cy + r * 0.08,
    'F'
  );

  // White inner speech bubble
  doc.circle(cx + r * 0.04, cy - r * 0.04, r * 0.60, 'F');

  // Green receiver glyph inside bubble
  doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
  doc.circle(cx + r * 0.16, cy - r * 0.20, r * 0.15, 'F'); // Earpiece
  doc.circle(cx - r * 0.20, cy + r * 0.16, r * 0.15, 'F'); // Mouthpiece
  doc.setDrawColor(bgColor[0], bgColor[1], bgColor[2]);
  doc.setLineWidth(r * 0.18);
  doc.line(cx - r * 0.16, cy + r * 0.12, cx + r * 0.12, cy - r * 0.16);
}

// Vector icon helper: Crisp Phone Handset Icon
function drawPhoneVectorIcon(
  doc: jsPDF,
  cx: number,
  cy: number,
  r: number,
  fgColor: [number, number, number] = [255, 255, 255],
  bgColor: [number, number, number] = [20, 62, 46]
) {
  // Circular badge background
  doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
  doc.circle(cx, cy, r, 'F');

  // Phone receiver in fgColor
  doc.setFillColor(fgColor[0], fgColor[1], fgColor[2]);
  doc.circle(cx + r * 0.20, cy - r * 0.20, r * 0.18, 'F'); // Earpiece
  doc.circle(cx - r * 0.20, cy + r * 0.20, r * 0.18, 'F'); // Mouthpiece
  doc.setDrawColor(fgColor[0], fgColor[1], fgColor[2]);
  doc.setLineWidth(r * 0.22);
  doc.line(cx - r * 0.16, cy + r * 0.16, cx + r * 0.16, cy - r * 0.16);
}

// Helper for prominent, readable, clickable WhatsApp button with Icon
function drawWhatsAppButton(
  doc: jsPDF,
  x: number,
  y: number,
  w: number = 38,
  h: number = 8,
  isDarkTheme: boolean = false,
  iconOnly: boolean = false
) {
  // WhatsApp brand green: #25D366
  doc.setFillColor(37, 211, 102);
  doc.roundedRect(x, y, w, h, 1.5, 1.5, 'F');
  doc.setDrawColor(22, 163, 74);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 1.5, 1.5, 'S');

  if (iconOnly) {
    drawWhatsAppVectorIcon(doc, x + w / 2, y + h / 2, Math.min(w, h) * 0.42, [255, 255, 255], [37, 211, 102]);
  } else {
    // Icon on left + Phone Number on right
    const iconR = (h - 2.4) / 2;
    const iconX = x + 2.2 + iconR;
    const iconY = y + h / 2;
    drawWhatsAppVectorIcon(doc, iconX, iconY, iconR, [255, 255, 255], [37, 211, 102]);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(255, 255, 255);
    const numText = '+91 99100 53944';
    doc.text(numText, iconX + iconR + 2.2, y + h / 2 + 1.2);
  }

  const waUrl =
    'https://wa.me/919910053944?text=' +
    encodeURIComponent('Hello Andlay Estates, I reviewed my calculation report and would like expert advisory.');
  doc.link(x, y, w, h, { url: waUrl });
}

// Helper for prominent, readable, clickable Call Us button with Icon
function drawCallUsButton(
  doc: jsPDF,
  x: number,
  y: number,
  w: number = 38,
  h: number = 8,
  isDarkTheme: boolean = false,
  iconOnly: boolean = false
) {
  const bgColor: [number, number, number] = isDarkTheme ? [212, 175, 55] : [20, 62, 46];
  const fgColor: [number, number, number] = isDarkTheme ? [20, 62, 46] : [255, 255, 255];
  const borderColor: [number, number, number] = isDarkTheme ? [245, 158, 11] : [212, 175, 55];

  doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
  doc.roundedRect(x, y, w, h, 1.5, 1.5, 'F');
  doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
  doc.setLineWidth(0.28);
  doc.roundedRect(x, y, w, h, 1.5, 1.5, 'S');

  if (iconOnly) {
    drawPhoneVectorIcon(doc, x + w / 2, y + h / 2, Math.min(w, h) * 0.42, fgColor, bgColor);
  } else {
    // Icon on left + Phone Number on right
    const iconR = (h - 2.4) / 2;
    const iconX = x + 2.2 + iconR;
    const iconY = y + h / 2;
    drawPhoneVectorIcon(doc, iconX, iconY, iconR, fgColor, bgColor);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(fgColor[0], fgColor[1], fgColor[2]);
    const numText = '+91 99100 53944';
    doc.text(numText, iconX + iconR + 2.2, y + h / 2 + 1.2);
  }

  const telUrl = 'tel:+919910053944';
  doc.link(x, y, w, h, { url: telUrl });
}

// Helper for personalized greeting banner: 2 columns in 3:1 ratio, strictly separated text and buttons, no phone/email
function drawPersonalizedBanner(
  doc: jsPDF,
  startY: number,
  clientInfo?: string | ClientLeadInfo,
  reportTitle?: string
): number {
  const margin = 14;
  const rightMargin = 210 - margin;
  const contentWidth = rightMargin - margin;

  let resolvedName = '';
  if (typeof clientInfo === 'string') {
    resolvedName = clientInfo.trim();
  } else if (clientInfo && typeof clientInfo === 'object') {
    resolvedName = (clientInfo.name || '').trim();
  }

  const greetingName = resolvedName ? `Dear ${resolvedName},` : 'Dear Valued Investor,';

  // 3:1 Column split ratio: Left Column 75% width, Right Column 25% width
  const col1W = contentWidth * 0.75; // 136.5mm
  const col2W = contentWidth * 0.25; // 45.5mm
  const cardHeight = 26; // Generous height to comfortably house wrapped paragraphs and buttons

  // Background: Pristine pearl fill with gold border
  doc.setFillColor(250, 252, 250);
  doc.roundedRect(margin, startY, contentWidth, cardHeight, 1.8, 1.8, 'F');
  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, startY, contentWidth, cardHeight, 1.8, 1.8, 'S');

  // Left solid Forest Green vertical brand stripe
  doc.setFillColor(20, 62, 46);
  doc.roundedRect(margin, startY, 3, cardHeight, 1.4, 1.4, 'F');

  // ================= COLUMN 1 (75% Ratio - Text Area) =================
  const textLeft = margin + 6;
  const textMaxW = col1W - 10; // 126.5mm strict boundary completely prevents overlap with buttons or divider

  // 1. Personalized Greeting
  let textY = startY + 5.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(20, 62, 46);
  doc.text(greetingName, textLeft, textY);

  // 2. Thank you message with clickable link in para 1
  textY += 4.8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);

  const thankYouPrefix = 'Thank you for using our Financial Tools at ';
  doc.text(thankYouPrefix, textLeft, textY);

  const toolsUrl = 'https://andlayestates.com/financial-tools/';
  const prefixW = doc.getTextWidth(thankYouPrefix);
  const toolsUrlX = textLeft + prefixW;

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(5, 150, 105); // Emerald Green
  doc.textWithLink(toolsUrl, toolsUrlX, textY, { url: toolsUrl });

  // Subtle link underline for tools URL
  const toolsUrlW = doc.getTextWidth(toolsUrl);
  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.25);
  doc.line(toolsUrlX, textY + 0.6, toolsUrlX + toolsUrlW, textY + 0.6);
  doc.link(toolsUrlX, textY - 3.2, toolsUrlW, 4.5, { url: toolsUrl });

  // Second line of thank you message
  textY += 4.1;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  doc.text('We are pleased to provide your personalized assessment below.', textLeft, textY);

  // Generous margin below the paragraph to avoid any collision
  textY += 4.2;

  // 3. Complete Clickable URL message with safe width wrapping
  const portalLabel = 'For bespoke advisory & site visits: ';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(51, 65, 85);
  doc.text(portalLabel, textLeft, textY);

  const websiteUrl = 'https://andlayestates.com';
  const labelW = doc.getTextWidth(portalLabel);
  const urlX = textLeft + labelW;
  const urlY = textY;

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(5, 150, 105); // Emerald Green
  doc.textWithLink(websiteUrl, urlX, urlY, { url: websiteUrl });

  // Subtle link underline
  const urlW = doc.getTextWidth(websiteUrl);
  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(0.25);
  doc.line(urlX, urlY + 0.6, urlX + urlW, urlY + 0.6);
  doc.link(urlX, urlY - 3.2, urlW, 4.5, { url: websiteUrl });

  // Subtle vertical divider separating 75% Text Column from 25% Buttons Column
  const divX = margin + col1W;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.35);
  doc.line(divX, startY + 2.5, divX, startY + cardHeight - 2.5);

  // ================= COLUMN 2 (25% Ratio - Icon Action Buttons) =================
  const btnW = 39;
  const btnH = 8.5;
  const btnX = margin + col1W + (col2W - btnW) / 2;
  const btnY1 = startY + 3.2;
  const btnY2 = startY + 13.8;

  drawWhatsAppButton(doc, btnX, btnY1, btnW, btnH);
  drawCallUsButton(doc, btnX, btnY2, btnW, btnH);

  return startY + cardHeight + 13; // Generous 13mm margin below client personalized card
}

// Helper to format holding period into 2 distinct lines (Years/Months and Days)
function splitHoldingPeriod(label: string): [string, string] {
  if (!label || label === 'N/A' || label === 'NIL') return [label || 'N/A', ''];
  const m = label.match(/^(\d+\s*Years?(?:\s*,\s*|\s+)\d+\s*Months?)(.*)$/i);
  if (m && m[1] && m[2].trim()) {
    return [m[1].trim(), m[2].trim()];
  }
  const m1 = label.match(/^(\d+\s*Years?)(.*)$/i);
  if (m1 && m1[1] && m1[2].trim()) {
    return [m1[1].trim(), m1[2].trim()];
  }
  const m2 = label.match(/^(\d+\s*Months?)(.*)$/i);
  if (m2 && m2[1] && m2[2].trim()) {
    return [m2[1].trim(), m2[2].trim()];
  }
  if (label.includes('(')) {
    const parts = label.split('(');
    return [parts[0].trim(), `(${parts[1]}`];
  }
  return [label, ''];
}

// Helper for elegant section headers with comfortable vertical spacing
function drawSectionHeader(doc: jsPDF, title: string, y: number): number {
  doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(title, 14, y);
  return y + 5.5; // Generous 5.5mm breathing room between title and box/table
}

// Helper for rendering wrapped bullet notes / paragraphs with zero overlap and ample margins
function drawNotesBlock(
  doc: jsPDF,
  headerTitle: string,
  notes: string[],
  startY: number,
  contentWidth: number = 182,
  margin: number = 14
): number {
  let y = drawSectionHeader(doc, headerTitle, startY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);

  const lineHeight = 3.9;
  const paragraphMargin = 2.6; // Generous margin below each paragraph / bullet point

  notes.forEach((note) => {
    // Explicit wrap text using splitTextToSize to guarantee zero overflow/overlap
    const lines = doc.splitTextToSize(note, contentWidth);
    doc.text(lines, margin, y);
    y += lines.length * lineHeight + paragraphMargin;
  });

  return y + 6; // Generous margin below the entire notes paragraph block
}

// Advisory CTA helper: Now cleanly integrated into drawPDFFooter across all pages
function drawAdvisoryContactCTA(doc: jsPDF, y: number): number {
  // Retained for backward compatibility; rendering is handled automatically inside drawPDFFooter
  return y;
}

// Helper for shared header banner with clear typography & pagination
function drawPDFHeader(
  doc: jsPDF,
  subtitle: string,
  rightTag: string,
  pageNum?: number,
  totalPages?: number
) {
  const pageWidth = 210;
  const margin = 14;
  const rightMargin = pageWidth - margin;

  doc.setFillColor(20, 62, 46); // #143E2E
  doc.rect(0, 0, pageWidth, 24, 'F');

  // Brand Logo Container
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, 2.5, 54, 11.5, 1.5, 1.5, 'F');
  try {
    doc.addImage(LOGO_BANNER_BASE64, 'JPEG', margin + 1.5, 3.2, 51, 10);
  } catch {
    doc.setTextColor(20, 62, 46);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('ANDLAY ESTATES', margin + 3.5, 10);
  }
  doc.link(margin, 2.5, 54, 11.5, { url: 'https://andlayestates.com' });

  // Subtitle in rich gold
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(212, 175, 55);
  doc.text(subtitle, margin, 18.8);

  // Top Right Contact & Advisory Info
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`Advisory: +91 99100 53944`, rightMargin, 8.5, { align: 'right' });
  doc.link(rightMargin - 48, 4, 48, 6, { url: 'tel:+919910053944' });

  doc.setTextColor(203, 213, 225);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.text(rightTag, rightMargin, 14, { align: 'right' });

  const dateStr = `Date: ${formatDDMMYYYY(new Date())}`;
  const pageStr = pageNum && totalPages ? `  |  Page ${pageNum} of ${totalPages}` : '';
  doc.text(`${dateStr}${pageStr}`, rightMargin, 19, { align: 'right' });
}

// Helper for shared footer with integrated Bespoke Property Advisory CTA, interactive links, page numbers & clean readable disclaimer
function drawPDFFooter(
  doc: jsPDF,
  pageNum?: number,
  totalPages?: number,
  customDisclaimer?: string
) {
  const margin = 14;
  const rightMargin = 210 - margin;
  const contentWidth = rightMargin - margin;

  // ================= INTEGRATED BESPOKE PROPERTY ADVISORY BANNER =================
  const advY = 262;
  const advH = 14.5;
  doc.setFillColor(20, 62, 46); // Forest Green
  doc.roundedRect(margin, advY, contentWidth, advH, 1.8, 1.8, 'F');
  doc.setDrawColor(212, 175, 55); // Rich Gold border
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, advY, contentWidth, advH, 1.8, 1.8, 'S');

  // Left 75% Text Area
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(251, 191, 36); // Amber-400
  doc.text('HAVE QUESTIONS OR NEED BESPOKE PROPERTY ADVISORY?', margin + 5, advY + 5.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(226, 232, 240);
  const footerCtaMsg =
    'Connect directly with Senior Advisors at Andlay Estates for tax structuring, transaction advisory & site visits.';
  const footerCtaMaxW = 106; // Guarantees 8mm margin before WhatsApp button at x=129
  const footerCtaLines = doc.splitTextToSize(footerCtaMsg, footerCtaMaxW);
  doc.text(footerCtaLines, margin + 5, advY + 10.2);

  // Right 25% Action Buttons with Icons
  const btnW = 32;
  const btnH = 7.8;
  const btnY = advY + 3.2;
  const waBtnX = rightMargin - (btnW * 2 + 3);
  const callBtnX = rightMargin - btnW - 1.5;

  drawWhatsAppButton(doc, waBtnX, btnY, btnW, btnH, true);
  drawCallUsButton(doc, callBtnX, btnY, btnW, btnH, true);

  // Subtle separator line below Advisory Banner
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(margin, 279.5, rightMargin, 279.5);

  // Line 1: Interactive Links Bar & Pagination (y=283.5)
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(20, 62, 46);
  doc.text('Andlay Estates Advisory Desk:', margin, 283.5);

  const siteUrl = 'https://andlayestates.com';
  doc.setTextColor(5, 150, 105); // Emerald Green
  doc.textWithLink(siteUrl, margin + 41, 283.5, { url: siteUrl });
  doc.link(margin + 41, 281, 32, 4, { url: siteUrl });

  if (pageNum && totalPages) {
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.text(`Page ${pageNum} of ${totalPages}`, rightMargin, 283.5, { align: 'right' });
  }

  // Line 2: Statutory Disclaimer with wrapped lines
  doc.setFontSize(6.8);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(100, 116, 139);
  const disclaimerText =
    customDisclaimer ||
    'Disclaimer: This calculation sheet is generated for planning and advisory purposes by Andlay Estates (+91 99100 53944). Values are estimates based on standard financial formulas and CBDT guidelines. Please consult your Chartered Accountant or financial advisor before committing to investment decisions.';
  const disclaimerLines = doc.splitTextToSize(disclaimerText, contentWidth);
  doc.text(disclaimerLines, margin, 287.5);
}

// ----------------------------------------------------
// 1. LTCG TAX REPORT PDF (Executive 2-Page Dossier)
// ----------------------------------------------------
export function generateLTCGPDF(
  result: LTCGResult,
  clientInfo?: string | ClientLeadInfo,
  options?: { skipBrowserDownload?: boolean }
): GeneratedPDFResult {
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = 210;
  const margin = 14;
  const rightMargin = pageWidth - margin;
  const contentWidth = rightMargin - margin;

  const isPostJuly2024 = result.oldTotalTax === null;
  const recommendedRegime =
    isPostJuly2024
      ? 'New Regime (12.5% Flat - Mandatory)'
      : result.oldTotalTax !== null && result.oldTotalTax < result.newTotalTax
      ? 'Old Regime (20% with Indexation)'
      : 'New Regime (12.5% Flat)';

  const recommendedTax =
    recommendedRegime.startsWith('Old') && result.oldTotalTax !== null
      ? result.oldTotalTax
      : result.newTotalTax;

  const taxSaved =
    result.oldTotalTax !== null
      ? Math.abs(result.oldTotalTax - result.newTotalTax)
      : 0;

  const netAmountReceived = result.salePrice - result.expenses - recommendedTax;

  const cagrValue =
    result.purchasePrice && result.salePrice && result.diffYears && result.diffYears > 0
      ? `${((Math.pow(result.salePrice / result.purchasePrice, 1 / result.diffYears) - 1) * 100).toFixed(2)}% p.a.`
      : 'NIL';

  const absoluteGain = result.salePrice - result.purchasePrice;
  const absoluteGainPct =
    result.purchasePrice > 0 ? ((absoluteGain / result.purchasePrice) * 100).toFixed(1) : '0';
  const absoluteGainStr = `${formatPDFCurrency(absoluteGain)} (+${absoluteGainPct}%)`;

  const effectiveTaxFactor =
    (recommendedRegime.startsWith('Old') ? 0.2 : 0.125) * (1 + (result.annualIncome || 0) / 100) * 1.04;
  const ltcgVal = recommendedRegime.startsWith('Old') ? (result.oldLtcg || 0) : result.newLtcg;
  const eligible54 = Math.min(result.sec54 || 0, Math.max(0, ltcgVal));
  const sec54Saved = eligible54 * effectiveTaxFactor;
  const remainingLtcg = Math.max(0, ltcgVal - eligible54);
  const eligible54ec = Math.min(result.sec54ec || 0, remainingLtcg);
  const sec54ecSaved = eligible54ec * effectiveTaxFactor;
  const totalTaxSaved = sec54Saved + sec54ecSaved;

  // ================= PAGE 1: Executive Strategic Overview =================
  drawPDFWatermark(doc);
  drawPDFHeader(doc, 'Real Estate Capital Gains & Tax Advisory Dossier', 'Executive Strategy & Net Realisation', 1, 2);

  // Personalized Client Greeting Banner (includes generous 11mm bottom margin)
  let y = drawPersonalizedBanner(doc, 32, clientInfo, 'Capital Gains Tax Assessment');

  // Section 1: Property & Transaction Parameters
  y = drawSectionHeader(doc, 'PROPERTY & TRANSACTION PARAMETERS', y);

  const pBoxHeight = 18;
  doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
  doc.roundedRect(margin, y, contentWidth, pBoxHeight, 1.8, 1.8, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentWidth, pBoxHeight, 1.8, 1.8, 'S');

  const pColWidth = contentWidth / 5;
  const p1R = margin + pColWidth - 3;
  const p2R = margin + pColWidth * 2 - 3;
  const p3R = margin + pColWidth * 3 - 3;
  const p4R = margin + pColWidth * 4 - 3;
  const p5R = rightMargin - 3;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
  doc.text('Purchase Date & FY', p1R, y + 4.8, { align: 'right' });
  doc.text('Purchase CII', p2R, y + 4.8, { align: 'right' });
  doc.text('Sale Date & FY', p3R, y + 4.8, { align: 'right' });
  doc.text('Sale CII', p4R, y + 4.8, { align: 'right' });
  doc.text('Holding Period', p5R, y + 4.8, { align: 'right' });

  // Value Line 1 (Primary Values)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  const pDateLine1 = result.purchaseDate ? formatDDMMYYYY(result.purchaseDate) : 'N/A';
  const pDateLine2 = result.purchaseFY ? `(${result.purchaseFY})` : '';
  const sDateLine1 = result.saleDate ? formatDDMMYYYY(result.saleDate) : 'N/A';
  const sDateLine2 = result.saleFY ? `(${result.saleFY})` : '';
  const [holdingLine1, holdingLine2] = splitHoldingPeriod(result.holdingLabel || 'N/A');

  doc.text(pDateLine1, p1R, y + 10.0, { align: 'right' });
  doc.text(result.purchaseCII ? `CII ${result.purchaseCII}` : 'N/A', p2R, y + 10.0, { align: 'right' });
  doc.text(sDateLine1, p3R, y + 10.0, { align: 'right' });
  doc.text(result.saleCII ? `CII ${result.saleCII}` : 'CII 384', p4R, y + 10.0, { align: 'right' });
  doc.text(holdingLine1, p5R, y + 10.0, { align: 'right' });

  // Value Line 2 (Financial Year / Qualifying Details in 2 lines as requested)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
  if (pDateLine2) doc.text(pDateLine2, p1R, y + 14.5, { align: 'right' });
  doc.text(result.purchaseCII ? '(Base 2001-02)' : '(Post-July 2024)', p2R, y + 14.5, { align: 'right' });
  if (sDateLine2) doc.text(sDateLine2, p3R, y + 14.5, { align: 'right' });
  doc.text('(CBDT Notified)', p4R, y + 14.5, { align: 'right' });
  if (holdingLine2) doc.text(holdingLine2, p5R, y + 14.5, { align: 'right' });

  // Generous 12mm margin below section
  y += pBoxHeight + 12;

  // Section 2: Recommended Tax Strategy Hero Box
  y = drawSectionHeader(doc, 'RECOMMENDED TAX OPTIMIZATION STRATEGY', y);

  doc.setFillColor(COLOR_BG_HIGHLIGHT[0], COLOR_BG_HIGHLIGHT[1], COLOR_BG_HIGHLIGHT[2]);
  doc.roundedRect(margin, y, contentWidth, 21, 2, 2, 'F');
  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, contentWidth, 21, 2, 2, 'S');

  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('OPTIMAL TAX REGIME RECOMMENDATION:', margin + 5, y + 6.2);
  doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.setFontSize(11);
  doc.text(recommendedRegime, margin + 5, y + 14);

  // 3 Key Metrics on the right side of recommendation
  const kpi1Right = 118;
  const kpi2Right = 154;
  const kpi3Right = rightMargin - 4;

  doc.setFontSize(7.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
  doc.text('Total Tax Payable', kpi1Right, y + 6, { align: 'right' });
  doc.text('Tax Advantage', kpi2Right, y + 6, { align: 'right' });
  doc.text('Net Bankable Proceeds', kpi3Right, y + 6, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(COLOR_AMBER[0], COLOR_AMBER[1], COLOR_AMBER[2]);
  doc.text(formatPDFCurrency(recommendedTax), kpi1Right, y + 14.5, { align: 'right' });

  doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.text(isPostJuly2024 ? 'Mandatory' : formatPDFCurrency(taxSaved), kpi2Right, y + 14.5, { align: 'right' });

  doc.setTextColor(COLOR_EMERALD[0], COLOR_EMERALD[1], COLOR_EMERALD[2]);
  doc.text(formatPDFCurrency(netAmountReceived), kpi3Right, y + 14.5, { align: 'right' });

  // Generous 12mm margin below section
  y += 21 + 12;

  // Section 3: Net Realisation (Bankable Proceeds)
  y = drawSectionHeader(doc, 'NET REALISATION (BANKABLE PROCEEDS BREAKDOWN)', y);

  const nrRows: [string, string, boolean][] = [
    ['Gross Sale Consideration / Property Sale Price', formatPDFCurrency(result.salePrice), false],
    ['Less: Transfer, Legal & Sale Brokerage Expenses', `- ${formatPDFCurrency(result.expenses)}`, false],
    [`Less: Applicable Income Tax Payable (${recommendedRegime.startsWith('Old') ? 'Old Regime' : 'New Regime'})`, `- ${formatPDFCurrency(recommendedTax)}`, false],
    ['Net In-Hand Realisation (Bankable Proceeds)', formatPDFCurrency(netAmountReceived), true],
  ];

  // Header row
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 7, 'S');

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text('Transaction Component Description', margin + 4, y + 4.8);
  doc.text('Amount (Rs.)', rightMargin - 4, y + 4.8, { align: 'right' });

  y += 7;

  nrRows.forEach(([desc, val, isTotal]) => {
    if (isTotal) {
      doc.setFillColor(236, 253, 245); // Emerald-50
      doc.rect(margin, y, contentWidth, 8, 'F');
      doc.setDrawColor(167, 243, 208);
      doc.rect(margin, y, contentWidth, 8, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(6, 95, 70); // Deep emerald
      doc.text(desc, margin + 4, y + 5.3);
      doc.text(val, rightMargin - 4, y + 5.3, { align: 'right' });
      y += 8;
    } else {
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y + 7, rightMargin, y + 7);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
      doc.text(desc, margin + 4, y + 4.8);

      doc.setFont('helvetica', 'bold');
      doc.text(val, rightMargin - 4, y + 4.8, { align: 'right' });
      y += 7;
    }
  });

  // Generous 12mm margin below section
  y += 12;

  // Section 4: Investment Performance & Wealth Appreciation
  y = drawSectionHeader(doc, 'INVESTMENT PERFORMANCE & COMPOUNDED GROWTH', y);

  const ipHeight = 18;
  doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
  doc.roundedRect(margin, y, contentWidth, ipHeight, 1.8, 1.8, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, ipHeight, 1.8, 1.8, 'S');

  const ipColWidth = contentWidth / 5;
  const ipCol1Right = margin + ipColWidth - 3;
  const ipCol2Right = margin + ipColWidth * 2 - 3;
  const ipCol3Right = margin + ipColWidth * 3 - 3;
  const ipCol4Right = margin + ipColWidth * 4 - 3;
  const ipCol5Right = rightMargin - 3;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
  doc.text('Purchase Outlay', ipCol1Right, y + 4.8, { align: 'right' });
  doc.text('Sale Realisation', ipCol2Right, y + 4.8, { align: 'right' });
  doc.text('Absolute Gain', ipCol3Right, y + 4.8, { align: 'right' });
  doc.text('Holding Duration', ipCol4Right, y + 4.8, { align: 'right' });
  doc.text('Annualized CAGR', ipCol5Right, y + 4.8, { align: 'right' });

  // Value Line 1
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text(formatPDFCurrency(result.purchasePrice), ipCol1Right, y + 10.0, { align: 'right' });
  doc.text(formatPDFCurrency(result.salePrice), ipCol2Right, y + 10.0, { align: 'right' });
  doc.text(formatPDFCurrency(absoluteGain), ipCol3Right, y + 10.0, { align: 'right' });
  doc.text(holdingLine1, ipCol4Right, y + 10.0, { align: 'right' });
  doc.setTextColor(COLOR_EMERALD[0], COLOR_EMERALD[1], COLOR_EMERALD[2]);
  doc.text(cagrValue, ipCol5Right, y + 10.0, { align: 'right' });

  // Value Line 2 (Absolute Gain percentage & Holding Duration detail in 2 lines as requested)
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.4);
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
  doc.text('(Principal)', ipCol1Right, y + 14.5, { align: 'right' });
  doc.text('(Gross Value)', ipCol2Right, y + 14.5, { align: 'right' });

  doc.setTextColor(COLOR_EMERALD[0], COLOR_EMERALD[1], COLOR_EMERALD[2]);
  doc.setFont('helvetica', 'bold');
  doc.text(`(+${absoluteGainPct}%)`, ipCol3Right, y + 14.5, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
  if (holdingLine2) {
    doc.text(holdingLine2, ipCol4Right, y + 14.5, { align: 'right' });
  } else {
    doc.text('(LTCG Period)', ipCol4Right, y + 14.5, { align: 'right' });
  }
  doc.text('(Compounded)', ipCol5Right, y + 14.5, { align: 'right' });

  // Generous 12mm margin below section
  y += ipHeight + 12;

  // Interactive Advisory Contact CTA on Page 1
  y = drawAdvisoryContactCTA(doc, y);

  // Page 1 Continuation Callout
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(margin, y, contentWidth, 8.5, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.text(
    'Detailed Line-by-Line Statutory Comparison (Old vs. New Regime), Exemptions & Notes on Page 2 ->',
    margin + 4,
    y + 5.5
  );

  drawPDFFooter(doc, 1, 2);

  // ================= PAGE 2: Statutory Audit & Reinvestment Breakdown =================
  doc.addPage();
  drawPDFWatermark(doc);
  drawPDFHeader(doc, 'Real Estate Capital Gains & Tax Advisory Dossier', 'Detailed Statutory Regime Audit', 2, 2);

  y = 33;

  // Section 1: Detailed Statutory Regime Comparison Table
  y = drawSectionHeader(doc, 'DETAILED STATUTORY REGIME COMPARISON (BUDGET 2024 AUDIT)', y);

  const colOldRight = 132;
  const colNewRight = rightMargin - 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 7, 'S');

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text('Calculation Statutory Line Item', margin + 4, y + 4.8);
  doc.text('Old Regime (20% with Indexation)', colOldRight, y + 4.8, { align: 'right' });
  doc.text('New Regime (12.5% Flat)', colNewRight, y + 4.8, { align: 'right' });

  y += 7;

  const indexedCostLabel =
    result.purchaseCII && result.saleCII
      ? `Cost of Acquisition (Indexed CII ${result.saleCII}/${result.purchaseCII})`
      : 'Cost of Acquisition (Indexed / Actual)';

  const rows: [string, string, string][] = [
    ['Gross Sale Consideration', formatPDFCurrency(result.salePrice), formatPDFCurrency(result.salePrice)],
    [indexedCostLabel, result.oldTotalTax !== null ? formatPDFCurrency(result.indexedPurchasePrice) : 'N/A (Mandatory New)', formatPDFCurrency(result.purchasePrice)],
    ['Purchase Expenses (Indexed / Actual)', result.oldTotalTax !== null ? formatPDFCurrency(result.indexedPurchaseExpenses) : 'N/A', formatPDFCurrency(result.purchaseExpenses)],
    ['Cost of Improvement (Indexed / Actual)', result.oldTotalTax !== null ? formatPDFCurrency(result.totalIndexedImprovementCost) : 'N/A', formatPDFCurrency(result.totalImprovementCost)],
    ['Less: Sale Brokerage & Transfer Expenses', formatPDFCurrency(result.expenses), formatPDFCurrency(result.expenses)],
    ['Gross Long Term Capital Gain (LTCG)', result.oldLtcg !== null ? formatPDFCurrency(result.oldLtcg) : 'N/A', formatPDFCurrency(result.newLtcg)],
    ['Exemptions Claimed (Sec 54 + Sec 54EC)', formatPDFCurrency(result.sec54 + result.sec54ec), formatPDFCurrency(result.sec54 + result.sec54ec)],
    ['Net Taxable Capital Gain', result.oldTotalTax !== null ? formatPDFCurrency(Math.max(0, (result.oldLtcg || 0) - (result.sec54 + result.sec54ec))) : 'N/A', formatPDFCurrency(Math.max(0, result.newLtcg - (result.sec54 + result.sec54ec)))],
    ['Base Income Tax Liability', formatPDFCurrency(result.tax20), formatPDFCurrency(result.tax12)],
    ['Statutory Surcharge', formatPDFCurrency(result.surcharge20), formatPDFCurrency(result.surcharge12)],
    ['Health & Education Cess (4%)', formatPDFCurrency(result.cess20), formatPDFCurrency(result.cess12)],
    ['Total Net Tax Payable', result.oldTotalTax !== null ? formatPDFCurrency(result.oldTotalTax) : 'N/A', formatPDFCurrency(result.newTotalTax)],
  ];

  const rowHeight = 6.4;

  rows.forEach(([item, oldVal, newVal], idx) => {
    const isLast = idx === rows.length - 1;

    if (isLast) {
      doc.setFillColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
      doc.rect(margin, y, contentWidth, 8, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.text(item, margin + 4, y + 5.2);
      doc.text(oldVal, colOldRight, y + 5.2, { align: 'right' });
      doc.text(newVal, colNewRight, y + 5.2, { align: 'right' });
      y += 8;
    } else {
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y, contentWidth, rowHeight, 'F');
      }
      doc.setDrawColor(241, 245, 249);
      doc.line(margin, y + rowHeight, rightMargin, y + rowHeight);

      doc.setFont('helvetica', idx === 5 || idx === 7 ? 'bold' : 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
      doc.text(item, margin + 4, y + 4.6);

      doc.text(oldVal, colOldRight, y + 4.6, { align: 'right' });
      doc.text(newVal, colNewRight, y + 4.6, { align: 'right' });
      y += rowHeight;
    }
  });

  // Generous 13mm margin below section
  y += 13;

  // Section 2: Tax Exemptions & Statutory Savings (Sec 54 / 54EC)
  y = drawSectionHeader(doc, 'TAX SAVINGS & REINVESTMENT EXEMPTIONS (SEC 54 / 54EC)', y);

  const tsHeight = 22;
  doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
  doc.roundedRect(margin, y, contentWidth, tsHeight, 1.8, 1.8, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, contentWidth, tsHeight, 1.8, 1.8, 'S');

  const tsColWidth = contentWidth / 3;

  // Subtle vertical column dividers
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.3);
  doc.line(margin + tsColWidth, y + 2.5, margin + tsColWidth, y + tsHeight - 2.5);
  doc.line(margin + tsColWidth * 2, y + 2.5, margin + tsColWidth * 2, y + tsHeight - 2.5);

  const exemptionCols = [
    {
      title: 'New Residential House (Sec 54)',
      outlayLabel: 'Reinvested Outlay:',
      outlayVal: formatPDFCurrency(result.sec54),
      taxLabel: 'Statutory Tax Saved:',
      taxVal: formatPDFCurrency(sec54Saved),
    },
    {
      title: 'Capital Gain Bonds (Sec 54EC)',
      outlayLabel: 'Bonds Subscription:',
      outlayVal: formatPDFCurrency(result.sec54ec),
      taxLabel: 'Statutory Tax Saved:',
      taxVal: formatPDFCurrency(sec54ecSaved),
    },
    {
      title: 'Combined Total Exemptions',
      outlayLabel: 'Total Eligible Outlay:',
      outlayVal: formatPDFCurrency(result.sec54 + result.sec54ec),
      taxLabel: 'Total Tax Shielded:',
      taxVal: formatPDFCurrency(totalTaxSaved),
    },
  ];

  exemptionCols.forEach((col, i) => {
    const colLeft = margin + i * tsColWidth + 4;
    const colRight = margin + (i + 1) * tsColWidth - 4;

    // Line 1: Exemption Title (Dedicated line across top of column)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(20, 62, 46); // Forest Green
    doc.text(col.title, colLeft, y + 5.5);

    // Line 2: Invested Outlay (Label on left, value on right)
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
    doc.text(col.outlayLabel, colLeft, y + 11.2);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
    doc.text(col.outlayVal, colRight, y + 11.2, { align: 'right' });

    // Line 3: Tax Saved / Shielded (Label on left, value on right)
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
    doc.text(col.taxLabel, colLeft, y + 17.0);

    doc.setFontSize(8.8);
    doc.setTextColor(COLOR_EMERALD[0], COLOR_EMERALD[1], COLOR_EMERALD[2]);
    doc.text(col.taxVal, colRight, y + 17.0, { align: 'right' });
  });

  // Generous 13mm margin below section
  y += tsHeight + 13;

  // Section 3: Notes & Statutory Assumptions
  // Section 3: Notes & Statutory Assumptions
  const notes = [
    '• Holding Period: Immovable property held for >24 months qualifies as a Long Term Capital Asset under Section 2(42A).',
    '• Budget 2024 Rule: For properties acquired prior to 23 July 2024, resident taxpayers can choose between 20% (with indexation) and 12.5% (without indexation). For properties acquired on or after 23 July 2024, the New Regime (12.5% flat) is mandatory.',
    '• Cost Inflation Index (CII): FY 2026-2027 CII is taken as 384 (FY 2025-26: 376; FY 2024-25: 363; FY 2023-24: 348) as notified by CBDT.',
    '• Section 54 / 54EC Reinvestment: Exemption capped up to Rs 10 Crore under Section 54 (new residential house) and up to Rs 50 Lakhs under Section 54EC (specified capital gain bonds).',
    '• Surcharge & Cess: Surcharge is computed at 0%, 10%, or 15% based on total taxable income slab. 4% Health & Education Cess is mandatory across all tax liabilities.',
  ];

  y = drawNotesBlock(
    doc,
    'NOTES & STATUTORY PROVISIONS (INCOME TAX ACT, 1961)',
    notes,
    y,
    contentWidth,
    margin
  );

  // Final Interactive Advisory CTA Banner
  drawAdvisoryContactCTA(doc, y);
  drawPDFFooter(doc, 2, 2);

  const resolvedName = typeof clientInfo === 'string' ? clientInfo : clientInfo?.name || '';
  const cleanNameSuffix = resolvedName ? `_${resolvedName.trim().replace(/[^a-zA-Z0-9]/g, '_')}` : '';
  const filename = `Andlay_Estates_LTCG_Tax_Report${cleanNameSuffix}_${new Date().toISOString().split('T')[0]}.pdf`;
  if (!options?.skipBrowserDownload) {
    doc.save(filename);
  }
  const dataUri = doc.output('datauristring');
  const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
  return { doc, filename, base64 };
}

// ----------------------------------------------------
// 2. FUTURE VALUE REPORT PDF (Executive 2-Page Dossier)
// ----------------------------------------------------
export interface FutureValuePDFParams {
  aptSize: number;
  aptPsfRate: number;
  aptCost: number;
  possessionDate: string;
  globalRate: number;
  milestones: MilestoneItem[];
  metrics: {
    totalPaid: number;
    opportunityCost: number;
    totalFutureValue: number;
    realValue: number;
    totalFDValue: number;
    totalMFValue: number;
  };
  targetRows: TargetXIRRRow[];
}

export function generateFutureValuePDF(
  params: FutureValuePDFParams,
  clientInfo?: string | ClientLeadInfo,
  options?: { skipBrowserDownload?: boolean }
): GeneratedPDFResult {
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = 210;
  const margin = 14;
  const rightMargin = pageWidth - margin;
  const contentWidth = rightMargin - margin;

  // ================= PAGE 1 =================
  drawPDFWatermark(doc);
  drawPDFHeader(doc, 'Real Estate Future Value & Exit Realization Assessment', 'Compounding & Staged Outlays', 1, 2);

  let y = drawPersonalizedBanner(doc, 32, clientInfo, 'Future Value & Compounding Analysis');

  // Spatial Parameters & Primary Outlay Box
  doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
  doc.roundedRect(margin, y, contentWidth, 17, 1.8, 1.8, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentWidth, 17, 1.8, 1.8, 'S');

  const pColWidth = contentWidth / 5;
  const p1R = margin + pColWidth - 3;
  const p2R = margin + pColWidth * 2 - 3;
  const p3R = margin + pColWidth * 3 - 3;
  const p4R = margin + pColWidth * 4 - 3;
  const p5R = rightMargin - 3;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
  doc.text('Apartment Size', p1R, y + 5.2, { align: 'right' });
  doc.text('Base Rate (Rs./sq.ft)', p2R, y + 5.2, { align: 'right' });
  doc.text('Total Project Cost', p3R, y + 5.2, { align: 'right' });
  doc.text('Possession / Sale Date', p4R, y + 5.2, { align: 'right' });
  doc.text('Target Return (XIRR)', p5R, y + 5.2, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text(`${params.aptSize.toLocaleString('en-IN')} Sq. Ft.`, p1R, y + 11.8, { align: 'right' });
  doc.text(formatPDFCurrency(params.aptPsfRate), p2R, y + 11.8, { align: 'right' });
  doc.text(formatPDFCurrency(params.aptCost), p3R, y + 11.8, { align: 'right' });
  doc.text(formatDDMMYYYY(params.possessionDate), p4R, y + 11.8, { align: 'right' });
  doc.setTextColor(COLOR_EMERALD[0], COLOR_EMERALD[1], COLOR_EMERALD[2]);
  doc.text(`${params.globalRate.toFixed(1)}% p.a.`, p5R, y + 11.8, { align: 'right' });

  y += 17 + 10; // Margin below parameters

  // Section 2: PROJECTED EXIT REALIZATION HERO BANNER (MOVED TO PAGE 1)
  const heroBannerH = 37.5;
  doc.setFillColor(20, 62, 46);
  doc.roundedRect(margin, y, contentWidth, heroBannerH, 2, 2, 'F');
  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(0.4);
  doc.roundedRect(margin, y, contentWidth, heroBannerH, 2, 2, 'S');

  // Title bar inside hero banner
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(251, 191, 36); // Amber
  doc.text(`PROJECTED EXIT REALIZATION (AT ${params.globalRate}% TARGET XIRR)`, margin + 5, y + 5.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(167, 243, 208);
  doc.text(`Target Exit Date: ${formatDDMMYYYY(params.possessionDate)}`, rightMargin - 5, y + 5.8, { align: 'right' });

  // Divider inside banner
  doc.setDrawColor(30, 80, 60);
  doc.setLineWidth(0.25);
  doc.line(margin + 4, y + 8.2, rightMargin - 4, y + 8.2);

  // Left Column: Final Sale Price
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(209, 250, 229);
  doc.text('REQUIRED EXIT REALIZATION', margin + 5, y + 12.8);

  doc.setFontSize(12.5);
  doc.setTextColor(255, 255, 255);
  doc.text(formatPDFCurrency(params.metrics.totalFutureValue), margin + 5, y + 19.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(167, 243, 208);
  doc.text(formatPDFLakhStr(params.metrics.totalFutureValue), margin + 60, y + 19.2);

  // Vertical Divider in banner
  doc.setDrawColor(30, 80, 60);
  doc.line(margin + contentWidth / 2, y + 9.2, margin + contentWidth / 2, y + 21.5);

  // Right Column: Per Sq. Ft. Rate for Final Sale Value
  const col2Left = margin + contentWidth / 2 + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(209, 250, 229);
  doc.text('REQUIRED SALE PER SQ. FT. RATE', col2Left, y + 12.8);

  doc.setFontSize(12.5);
  doc.setTextColor(251, 191, 36);
  doc.text(`${formatPDFCurrency(params.metrics.totalFutureValue / params.aptSize)} / sq.ft`, col2Left, y + 19.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(167, 243, 208);
  doc.text(`Based on ${params.aptSize.toLocaleString('en-IN')} sq. ft.`, rightMargin - 5, y + 19.2, { align: 'right' });

  // Divider above highlighted insight box
  doc.setDrawColor(30, 80, 60);
  doc.line(margin + 4, y + 22.8, rightMargin - 4, y + 22.8);

  // Highlighted Target Realization Insight Box (Warm Amber Highlight with Bold Text)
  const pdfTargetXirr = params.globalRate;
  const pdfReqPsf = Math.round(params.metrics.totalFutureValue / (params.aptSize > 0 ? params.aptSize : 1));
  const pdfPurchasePsf = params.aptPsfRate > 0 ? params.aptPsfRate : (params.aptSize > 0 ? Math.round(params.aptCost / params.aptSize) : 0);
  const pdfDiffPsf = pdfReqPsf - pdfPurchasePsf;
  const pdfDiffPct = pdfPurchasePsf > 0 ? (pdfDiffPsf / pdfPurchasePsf) * 100 : 0;
  const pdfIsAbove = pdfDiffPsf >= 0;
  const pdfDiffWord = pdfIsAbove ? 'above' : 'below';

  const insightMsg = `To achieve the target XIRR of ${pdfTargetXirr}%, you need to sell your property at ${formatPDFCurrency(pdfReqPsf)} / sq. ft., which is ${formatPDFCurrency(Math.abs(pdfDiffPsf))} per sq. ft. (${Math.abs(pdfDiffPct).toFixed(1)}%) ${pdfDiffWord} the purchase rate of ${formatPDFCurrency(pdfPurchasePsf)} / sq. ft.`;

  const boxY = y + 24.8;
  const boxH = 10.5;
  doc.setFillColor(254, 243, 199); // Amber-100 highlight fill
  doc.roundedRect(margin + 3.5, boxY, contentWidth - 7, boxH, 1.4, 1.4, 'F');
  doc.setDrawColor(245, 158, 11); // Amber-500 border
  doc.setLineWidth(0.35);
  doc.roundedRect(margin + 3.5, boxY, contentWidth - 7, boxH, 1.4, 1.4, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(120, 53, 15); // Deep Amber-900 text for high-contrast legibility
  const wrappedInsight = doc.splitTextToSize(insightMsg, contentWidth - 14);
  if (wrappedInsight.length === 1) {
    doc.text(wrappedInsight, margin + 7, boxY + 6.5);
  } else {
    doc.text(wrappedInsight, margin + 7, boxY + 4.5);
  }

  y += heroBannerH + 10; // Margin below hero banner

  // Section 3: Key Valuation KPI Cards
  y = drawSectionHeader(doc, 'FUTURE VALUE & CAPITAL DEPLOYED SUMMARY', y);

  const kpiHeight = 16;
  const kpiW = (contentWidth - 6) / 3;

  const kpis = [
    { label: 'Total Capital Outflow', val: formatPDFCurrency(params.metrics.totalPaid), sub: `${formatPDFCurrency(params.metrics.totalPaid / params.aptSize)} / sq.ft`, color: COLOR_TEXT_DARK },
    { label: 'Gain Over Capital', val: formatPDFCurrency(params.metrics.opportunityCost), sub: `${formatPDFCurrency(params.metrics.opportunityCost / params.aptSize)} / sq.ft`, color: COLOR_AMBER },
    { label: `Required Exit Value (${params.globalRate}%)`, val: formatPDFCurrency(params.metrics.totalFutureValue), sub: `${formatPDFCurrency(params.metrics.totalFutureValue / params.aptSize)} / sq.ft`, color: COLOR_FOREST_GREEN },
  ];

  kpis.forEach((kpi, i) => {
    const kx = margin + i * (kpiW + 3);
    doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
    doc.roundedRect(kx, y, kpiW, kpiHeight, 1.8, 1.8, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(kx, y, kpiW, kpiHeight, 1.8, 1.8, 'S');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
    doc.text(kpi.label, kx + kpiW - 4, y + 4.5, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.text(kpi.val, kx + kpiW - 4, y + 9.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
    doc.text(kpi.sub, kx + kpiW - 4, y + 13.8, { align: 'right' });
  });

  // Generous 16mm margin above BENCHMARK ASSET COMPARISON heading as requested
  y += kpiHeight + 16;

  // Section 4: Benchmark Asset Comparison Box
  y = drawSectionHeader(doc, 'BENCHMARK ASSET COMPARISON (AT POSSESSION / SALE)', y);

  const bW = (contentWidth - 6) / 3;
  const benchmarks = [
    { label: 'Bank Fixed Deposit @ 6.0% p.a.', val: formatPDFCurrency(params.metrics.totalFDValue), sub: formatPDFLakhStr(params.metrics.totalFDValue), color: COLOR_TEXT_DARK },
    { label: 'Equity Mutual Funds @ 9.0% p.a.', val: formatPDFCurrency(params.metrics.totalMFValue), sub: formatPDFLakhStr(params.metrics.totalMFValue), color: COLOR_TEXT_DARK },
    { label: `Real Estate Target @ ${params.globalRate}% p.a.`, val: formatPDFCurrency(params.metrics.totalFutureValue), sub: formatPDFLakhStr(params.metrics.totalFutureValue), color: COLOR_EMERALD },
  ];

  benchmarks.forEach((b, i) => {
    const bx = margin + i * (bW + 3);
    doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
    doc.roundedRect(bx, y, bW, 16, 1.8, 1.8, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(bx, y, bW, 16, 1.8, 1.8, 'S');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
    doc.text(b.label, bx + bW - 4, y + 4.8, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(b.color[0], b.color[1], b.color[2]);
    doc.text(b.val, bx + bW - 4, y + 9.8, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
    doc.text(b.sub, bx + bW - 4, y + 13.8, { align: 'right' });
  });

  y += 16 + 10;

  // Page 1 Continuation Callout
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(margin, y, contentWidth, 8, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.text(
    'Detailed Construction Milestone Schedule, Pricing Sensitivity Matrix & Methodology on Page 2 ->',
    margin + 4,
    y + 5.2
  );

  drawPDFFooter(doc, 1, 2);

  // ================= PAGE 2 =================
  doc.addPage();
  drawPDFWatermark(doc);
  drawPDFHeader(doc, 'Real Estate Future Value & Exit Realization Assessment', 'Milestones & Target Exit Matrix', 2, 2);

  y = 33;

  // Section 1: Milestone Payment Schedule Table (on Page 2)
  y = drawSectionHeader(doc, 'CONSTRUCTION MILESTONE OUTLAY & COMPOUNDING SCHEDULE', y);

  const colMDateR = 98;
  const colMOutlayR = 133;
  const colMPctR = 158;
  const colMFVR = rightMargin - 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 7, 'S');

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text('Milestone Construction Stage', margin + 4, y + 4.8);
  doc.text('Due Date', colMDateR, y + 4.8, { align: 'right' });
  doc.text('Outlay (Rs.)', colMOutlayR, y + 4.8, { align: 'right' });
  doc.text('% Share', colMPctR, y + 4.8, { align: 'right' });
  doc.text(`Future Value @ ${params.globalRate}%`, colMFVR, y + 4.8, { align: 'right' });

  y += 7;

  const possDateObj = new Date(params.possessionDate);
  const rateDec = params.globalRate / 100;
  const mRowHeight = 6.4;

  params.milestones.forEach((m, idx) => {
    const mDate = new Date(m.date);
    const daysDiff = Math.round((possDateObj.getTime() - mDate.getTime()) / (1000 * 60 * 60 * 24));
    const t = Math.max(0, daysDiff / 365);
    const fv = m.amount * Math.pow(1 + rateDec, t);

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, mRowHeight, 'F');
    }
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + mRowHeight, rightMargin, y + mRowHeight);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
    doc.text(m.name || `Stage ${idx + 1}`, margin + 4, y + 4.5);

    doc.text(formatDDMMYYYY(m.date), colMDateR, y + 4.5, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatPDFCurrency(m.amount), colMOutlayR, y + 4.5, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.text(`${m.percentage.toFixed(1)}%`, colMPctR, y + 4.5, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
    doc.text(formatPDFCurrency(fv), colMFVR, y + 4.5, { align: 'right' });

    y += mRowHeight;
  });

  // Table Total Row
  doc.setFillColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.rect(margin, y, contentWidth, 7.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Total Outlays & Compounded Sum', margin + 4, y + 5);
  doc.text(formatPDFCurrency(params.metrics.totalPaid), colMOutlayR, y + 5, { align: 'right' });
  doc.text('100.0%', colMPctR, y + 5, { align: 'right' });
  doc.text(formatPDFCurrency(params.metrics.totalFutureValue), colMFVR, y + 5, { align: 'right' });

  // Generous margin above TARGET XIRR PRICING & PROFIT SENSITIVITY MATRIX heading (7.5mm row height + 16mm separation)
  y += 7.5 + 16;

  // Target XIRR Pricing Matrix Table
  y = drawSectionHeader(doc, 'TARGET XIRR PRICING & PROFIT SENSITIVITY MATRIX', y);

  const colT2R = margin + 82;
  const colT3R = margin + 118;
  const colT4R = margin + 154;
  const colT5R = rightMargin - 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 7, 'S');

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text('Target % XIRR', margin + 4, y + 4.8);
  doc.text('Required Sale Price', colT2R, y + 4.8, { align: 'right' });
  doc.text('Sale Rate (Rs./sq.ft)', colT3R, y + 4.8, { align: 'right' });
  doc.text('Net Profit', colT4R, y + 4.8, { align: 'right' });
  doc.text('Profit / Sq. Ft.', colT5R, y + 4.8, { align: 'right' });

  y += 7;

  const milestoneClean = params.milestones.map((m) => ({ amount: m.amount, dateStr: m.date }));
  const tRowH = 7;

  params.targetRows.forEach((target, idx) => {
    const reqPrice = calculateRequiredSalePriceForXIRR(
      target.ratePercent / 100,
      possDateObj,
      milestoneClean
    );
    const netProfit = reqPrice - params.metrics.totalPaid;
    const psfSale = reqPrice / params.aptSize;
    const psfProfit = netProfit / params.aptSize;

    if (target.isBase) {
      doc.setFillColor(254, 243, 199); // Amber-100 highlight
      doc.rect(margin, y, contentWidth, tRowH, 'F');
    } else if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, tRowH, 'F');
    }
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + tRowH, rightMargin, y + tRowH);

    doc.setFont('helvetica', target.isBase ? 'bold' : 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
    doc.text(`${target.ratePercent.toFixed(1)}% p.a. (${target.label})`, margin + 4, y + 4.8);

    doc.setFont('helvetica', 'bold');
    doc.text(formatPDFCurrency(reqPrice), colT2R, y + 4.8, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.text(`${formatPDFCurrency(psfSale)}`, colT3R, y + 4.8, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(COLOR_EMERALD[0], COLOR_EMERALD[1], COLOR_EMERALD[2]);
    doc.text(formatPDFCurrency(netProfit), colT4R, y + 4.8, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.text(`${formatPDFCurrency(psfProfit)}`, colT5R, y + 4.8, { align: 'right' });

    y += tRowH;
  });

  y += 12; // 12mm section margin

  // Section: Methodology & Compounding Principles
  const fvNotes = [
    '• Exact Compounding Formula: Compounded annually using exact day-count fraction from each milestone date to possession date: FV = Outlay x (1 + r)^t where t = (Possession Date - Payment Date) / 365.',
    '• Mathematical XIRR Alignment: The required exit realisation corresponds to the exact cash-flow date discounting schedule for the targeted Extended Internal Rate of Return (XIRR).',
    '• Benchmark Hurdle Assets: Bank Fixed Deposit is modeled at 6.0% p.a. and Mutual Funds at 9.0% p.a. compounded across identical milestone timing.',
  ];

  y = drawNotesBlock(
    doc,
    'METHODOLOGY & COMPOUNDING PRINCIPLES',
    fvNotes,
    y,
    contentWidth,
    margin
  );
  drawAdvisoryContactCTA(doc, y);
  drawPDFFooter(doc, 2, 2);

  const resolvedName = typeof clientInfo === 'string' ? clientInfo : clientInfo?.name || '';
  const cleanNameSuffix = resolvedName ? `_${resolvedName.trim().replace(/[^a-zA-Z0-9]/g, '_')}` : '';
  const filename = `Andlay_Estates_Future_Value_Report${cleanNameSuffix}_${new Date().toISOString().split('T')[0]}.pdf`;
  if (!options?.skipBrowserDownload) {
    doc.save(filename);
  }
  const dataUri = doc.output('datauristring');
  const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
  return { doc, filename, base64 };
}

// ----------------------------------------------------
// 3. XIRR REPORT PDF (Executive 2-Page Yield Audit)
// ----------------------------------------------------
export interface XIRRPDFParams {
  aptSize: number;
  aptPsfRate: number;
  aptCost: number;
  possessionDate: string;
  exitPrice: number;
  milestones: MilestoneItem[];
  metrics: {
    totalPaid: number;
    totalOutflows?: number;
    totalInflows?: number;
    globalXIRR: number;
    globalROI: number;
    globalCAGR: number;
    totalProfit: number;
    timeHorizonLabel?: string;
    totalYearsHorizon?: number;
    ledgerRows: { name: string; type?: 'outflow' | 'inflow'; dateStr: string; principal: number; valAtExit: number }[];
  };
  scenarioExitPrices: number[];
}

export function generateXIRRPDF(
  params: XIRRPDFParams,
  clientInfo?: string | ClientLeadInfo,
  options?: { skipBrowserDownload?: boolean }
): GeneratedPDFResult {
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = 210;
  const margin = 14;
  const rightMargin = pageWidth - margin;
  const contentWidth = rightMargin - margin;

  const xirrPercent =
    Math.abs(params.metrics.globalXIRR) <= 1 && params.metrics.globalXIRR !== 0
      ? params.metrics.globalXIRR * 100
      : params.metrics.globalXIRR;

  const totalInvested = params.metrics.totalOutflows || params.metrics.totalPaid;
  const totalReceived = params.metrics.totalInflows || (params.metrics.totalPaid + params.metrics.totalProfit);

  // ================= PAGE 1 =================
  drawPDFWatermark(doc);
  drawPDFHeader(doc, 'Real Estate Internal Rate of Return (XIRR) Yield Audit', 'Cash Flow Timeline & Performance', 1, 2);

  let y = drawPersonalizedBanner(doc, 32, clientInfo, 'XIRR Performance & Yield Analysis');

  // Project Parameters & Terminal Exit Box
  doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
  doc.roundedRect(margin, y, contentWidth, 18, 1.8, 1.8, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentWidth, 18, 1.8, 1.8, 'S');

  const pColWidth = contentWidth / 5;
  const p1R = margin + pColWidth - 3;
  const p2R = margin + pColWidth * 2 - 3;
  const p3R = margin + pColWidth * 3 - 3;
  const p4R = margin + pColWidth * 4 - 3;
  const p5R = rightMargin - 3;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
  doc.text('Apartment Size', p1R, y + 5.5, { align: 'right' });
  doc.text('Purchase Cost', p2R, y + 5.5, { align: 'right' });
  doc.text('Terminal Exit Price', p3R, y + 5.5, { align: 'right' });
  doc.text('Exit Date / Window', p4R, y + 5.5, { align: 'right' });
  doc.text('Net Portfolio Gain', p5R, y + 5.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text(`${params.aptSize.toLocaleString('en-IN')} Sq. Ft.`, p1R, y + 12.5, { align: 'right' });
  doc.text(formatPDFCurrency(params.aptCost), p2R, y + 12.5, { align: 'right' });
  doc.text(formatPDFCurrency(params.exitPrice), p3R, y + 12.5, { align: 'right' });
  doc.text(formatDDMMYYYY(params.possessionDate), p4R, y + 12.5, { align: 'right' });
  doc.setTextColor(COLOR_EMERALD[0], COLOR_EMERALD[1], COLOR_EMERALD[2]);
  doc.text(formatPDFCurrency(params.metrics.totalProfit), p5R, y + 12.5, { align: 'right' });

  y += 18 + 12; // 12mm section margin

  // Primary XIRR & Yield Metrics (4 Large Cards)
  y = drawSectionHeader(doc, 'INVESTMENT YIELD & RETURNS DASHBOARD', y);

  const kpiHeight = 18;
  const kpiW = (contentWidth - 9) / 4;

  const kpis = [
    { label: 'Total Capital Outflows', val: formatPDFCurrency(totalInvested), sub: `${formatPDFCurrency(totalInvested / (params.aptSize || 1))} / sq.ft`, color: COLOR_TEXT_DARK },
    { label: 'Annualized XIRR (% p.a.)', val: `${xirrPercent.toFixed(2)}%`, sub: 'Time-weighted return', color: COLOR_FOREST_GREEN },
    { label: 'Absolute ROI (%)', val: `${params.metrics.globalROI.toFixed(1)}%`, sub: `Gain: ${formatPDFCurrency(params.metrics.totalProfit)}`, color: COLOR_AMBER },
    { label: 'Annualized CAGR (%)', val: `${params.metrics.globalCAGR.toFixed(2)}%`, sub: 'Point-to-point CAGR', color: COLOR_EMERALD },
  ];

  kpis.forEach((kpi, i) => {
    const kx = margin + i * (kpiW + 3);
    doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
    doc.roundedRect(kx, y, kpiW, kpiHeight, 1.8, 1.8, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(kx, y, kpiW, kpiHeight, 1.8, 1.8, 'S');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
    doc.text(kpi.label, kx + kpiW - 4, y + 4.8, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.text(kpi.val, kx + kpiW - 4, y + 10.8, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
    doc.text(kpi.sub, kx + kpiW - 4, y + 15, { align: 'right' });
  });

  y += kpiHeight + 12; // 12mm section margin

  // Payment Inflow & Outflow Timeline Breakdown
  y = drawSectionHeader(doc, 'PAYMENT INFLOW & OUTFLOW TIMELINE BREAKDOWN', y);

  const colTypeR = 85;
  const colDateR = 115;
  const colAmountR = 150;
  const colFVR = rightMargin - 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 7, 'S');

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text('Payment Transaction / Milestone', margin + 4, y + 4.8);
  doc.text('Flow Type', colTypeR, y + 4.8, { align: 'right' });
  doc.text('Due Date', colDateR, y + 4.8, { align: 'right' });
  doc.text('Cash Flow (Rs.)', colAmountR, y + 4.8, { align: 'right' });
  doc.text('Compounded Value (Rs.)', colFVR, y + 4.8, { align: 'right' });

  y += 7;

  const ledgerH = 6.6;
  params.metrics.ledgerRows.forEach((row, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, ledgerH, 'F');
    }
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + ledgerH, rightMargin, y + ledgerH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
    doc.text(row.name, margin + 4, y + 4.6);

    const isInflow = row.type === 'inflow';
    doc.setFont('helvetica', 'bold');
    if (isInflow) {
      doc.setTextColor(COLOR_EMERALD[0], COLOR_EMERALD[1], COLOR_EMERALD[2]);
      doc.text('Inflow (+)', colTypeR, y + 4.6, { align: 'right' });
      doc.text(`+${formatPDFCurrency(row.principal)}`, colAmountR, y + 4.6, { align: 'right' });
    } else {
      doc.setTextColor(COLOR_RED[0], COLOR_RED[1], COLOR_RED[2]);
      doc.text('Outflow (-)', colTypeR, y + 4.6, { align: 'right' });
      doc.text(`-${formatPDFCurrency(row.principal)}`, colAmountR, y + 4.6, { align: 'right' });
    }

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
    doc.text(formatDDMMYYYY(row.dateStr), colDateR, y + 4.6, { align: 'right' });

    doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
    doc.setFont('helvetica', 'bold');
    doc.text(formatPDFCurrency(row.valAtExit), colFVR, y + 4.6, { align: 'right' });

    y += ledgerH;
  });

  // Dedicated Total Portfolio Cash Flow Summary Banner
  y += 8; // 8mm margin
  doc.setFillColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.rect(margin, y, contentWidth, 7.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('TOTAL PORTFOLIO CASH FLOW SUMMARY', margin + 4, y + 5);
  doc.text(`Holding Horizon: ${params.metrics.timeHorizonLabel || '-'}`, rightMargin - 4, y + 5, { align: 'right' });

  y += 7.5;
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, contentWidth, 9.5, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 9.5, 'S');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
  const sW = contentWidth / 6;
  doc.text('Total Outflow', margin + sW * 1 - 3, y + 3.8, { align: 'right' });
  doc.text('Total Inflow', margin + sW * 2 - 3, y + 3.8, { align: 'right' });
  doc.text('Net Profit', margin + sW * 3 - 3, y + 3.8, { align: 'right' });
  doc.text('XIRR', margin + sW * 4 - 3, y + 3.8, { align: 'right' });
  doc.text('ROI', margin + sW * 5 - 3, y + 3.8, { align: 'right' });
  doc.text('CAGR', rightMargin - 3, y + 3.8, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(COLOR_RED[0], COLOR_RED[1], COLOR_RED[2]);
  doc.text(`-${formatPDFCurrency(totalInvested)}`, margin + sW * 1 - 3, y + 7.8, { align: 'right' });
  doc.setTextColor(COLOR_EMERALD[0], COLOR_EMERALD[1], COLOR_EMERALD[2]);
  doc.text(`+${formatPDFCurrency(totalReceived)}`, margin + sW * 2 - 3, y + 7.8, { align: 'right' });
  doc.setTextColor(params.metrics.totalProfit >= 0 ? COLOR_EMERALD[0] : COLOR_RED[0], params.metrics.totalProfit >= 0 ? COLOR_EMERALD[1] : COLOR_RED[1], params.metrics.totalProfit >= 0 ? COLOR_EMERALD[2] : COLOR_RED[2]);
  doc.text(formatPDFCurrency(params.metrics.totalProfit), margin + sW * 3 - 3, y + 7.8, { align: 'right' });
  doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.text(`${xirrPercent.toFixed(2)}%`, margin + sW * 4 - 3, y + 7.8, { align: 'right' });
  doc.text(`${params.metrics.globalROI.toFixed(1)}%`, margin + sW * 5 - 3, y + 7.8, { align: 'right' });
  doc.text(`${params.metrics.globalCAGR.toFixed(2)}%`, rightMargin - 3, y + 7.8, { align: 'right' });

  drawPDFFooter(doc, 1, 2);

  // ================= PAGE 2 =================
  doc.addPage();
  drawPDFWatermark(doc);
  drawPDFHeader(doc, 'Real Estate Internal Rate of Return (XIRR) Yield Audit', 'Scenario Returns & Capital Audit', 2, 2);

  y = 33;

  // Section: Scenario Valuations & Sensitivity Table
  y = drawSectionHeader(doc, 'SCENARIO EXIT VALUATIONS & RETURN SENSITIVITY AUDIT', y);

  const colScenExitR = margin + 55;
  const colScenProfitR = margin + 105;
  const colScenRoiR = margin + 145;
  const colScenXirrR = rightMargin - 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 7, 'S');

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text('Exit Price Scenario', margin + 4, y + 4.8);
  doc.text('Gross Sale Value (Rs.)', colScenExitR, y + 4.8, { align: 'right' });
  doc.text('Net Profit (Rs.)', colScenProfitR, y + 4.8, { align: 'right' });
  doc.text('Absolute ROI (%)', colScenRoiR, y + 4.8, { align: 'right' });
  doc.text('Annualized XIRR', colScenXirrR, y + 4.8, { align: 'right' });

  y += 7;

  // Generate 5-6 scenarios around terminal exit price
  const baseExit = params.exitPrice;
  const testPrices = params.scenarioExitPrices && params.scenarioExitPrices.length > 0
    ? params.scenarioExitPrices
    : [baseExit * 0.8, baseExit * 0.9, baseExit, baseExit * 1.1, baseExit * 1.25, baseExit * 1.4];

  const scenRowH = 7;
  testPrices.slice(0, 6).forEach((scenPrice, idx) => {
    const isBase = Math.abs(scenPrice - baseExit) < 100;
    const scenProfit = scenPrice - totalInvested;
    const scenRoi = totalInvested > 0 ? (scenProfit / totalInvested) * 100 : 0;

    // Calculate actual XIRR for this scenario exit price
    const cfList = params.milestones.map((m) => -m.amount);
    cfList.push(scenPrice);
    const dateList = params.milestones.map((m) => new Date(m.date));
    dateList.push(new Date(params.possessionDate));
    const scenXirrRaw = calculateXIRR(cfList, dateList);
    const scenXirr = scenXirrRaw * 100;

    if (isBase) {
      doc.setFillColor(254, 243, 199); // Amber-100 highlight
      doc.rect(margin, y, contentWidth, scenRowH, 'F');
    } else if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, scenRowH, 'F');
    }
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + scenRowH, rightMargin, y + scenRowH);

    doc.setFont('helvetica', isBase ? 'bold' : 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
    const label = isBase ? 'Base Target Case' : `Scenario ${idx + 1} (${((scenPrice / baseExit - 1) * 100).toFixed(0)}%)`;
    doc.text(label, margin + 4, y + 4.8);

    doc.setFont('helvetica', 'bold');
    doc.text(formatPDFCurrency(scenPrice), colScenExitR, y + 4.8, { align: 'right' });

    doc.setTextColor(scenProfit >= 0 ? COLOR_EMERALD[0] : COLOR_RED[0], scenProfit >= 0 ? COLOR_EMERALD[1] : COLOR_RED[1], scenProfit >= 0 ? COLOR_EMERALD[2] : COLOR_RED[2]);
    doc.text(formatPDFCurrency(scenProfit), colScenProfitR, y + 4.8, { align: 'right' });

    doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
    doc.text(`${scenRoi.toFixed(1)}%`, colScenRoiR, y + 4.8, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
    doc.text(`${scenXirr.toFixed(2)}% p.a.`, colScenXirrR, y + 4.8, { align: 'right' });

    y += scenRowH;
  });

  y += 12; // 12mm section margin

  // Section: Methodology & Standards
  const xirrNotes = [
    '• XIRR (Extended Internal Rate of Return): Calculates the true annualized return for irregular, non-periodic construction-linked cash flows, accounting for exact day-count discounting.',
    '• Cash Flow Sign Convention: Outflows represent invested equity or milestone disbursements (negative flows); Inflows represent rental distributions or terminal exit realization (positive flows).',
    '• Mathematical Optimization: Uses dual-solver Newton-Raphson iteration with Bisection fallback, strictly conforming to Microsoft Excel and CFA Institute financial standards.',
    '• Point-to-Point Metrics: Absolute Return on Investment (ROI) and Compound Annual Growth Rate (CAGR) quantify aggregate growth across the entire investment lifecycle.',
  ];

  y = drawNotesBlock(
    doc,
    'XIRR CALCULATION METHODOLOGY & FINANCIAL STANDARDS',
    xirrNotes,
    y,
    contentWidth,
    margin
  );
  drawAdvisoryContactCTA(doc, y);
  drawPDFFooter(doc, 2, 2);

  const resolvedName = typeof clientInfo === 'string' ? clientInfo : clientInfo?.name || '';
  const cleanNameSuffix = resolvedName ? `_${resolvedName.trim().replace(/[^a-zA-Z0-9]/g, '_')}` : '';
  const filename = `Andlay_Estates_XIRR_Report${cleanNameSuffix}_${new Date().toISOString().split('T')[0]}.pdf`;
  if (!options?.skipBrowserDownload) {
    doc.save(filename);
  }
  const dataUri = doc.output('datauristring');
  const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
  return { doc, filename, base64 };
}

// ----------------------------------------------------
// 4. NPV REPORT PDF (Discounted Cash Flow Feasibility)
// ----------------------------------------------------
export interface NPVPDFParams {
  initialInvestment: number;
  discountRate: number;
  cashFlows: CashFlowRow[];
  result: {
    totalPVInflows: number;
    absoluteNPV: number;
    verdictType: 'positive' | 'negative' | 'zero';
    rowDetails: { id: string; year: number; inflow: number; pv: number }[];
  };
}

export function generateNPVPDF(
  params: NPVPDFParams,
  clientInfo?: string | ClientLeadInfo,
  options?: { skipBrowserDownload?: boolean }
): GeneratedPDFResult {
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = 210;
  const margin = 14;
  const rightMargin = pageWidth - margin;
  const contentWidth = rightMargin - margin;

  drawPDFWatermark(doc);
  drawPDFHeader(doc, 'Real Estate Net Present Value (NPV) Feasibility Audit', 'Discounted Cash Flow (DCF) Model');

  let y = drawPersonalizedBanner(doc, 32, clientInfo, 'NPV & Cash Flow Feasibility Analysis');

  // Feasibility Verdict Banner
  const isPositive = params.result.verdictType === 'positive';
  doc.setFillColor(isPositive ? 236 : 254, isPositive ? 253 : 242, isPositive ? 245 : 242);
  doc.roundedRect(margin, y, contentWidth, 22, 2, 2, 'F');
  doc.setDrawColor(isPositive ? 167 : 254, isPositive ? 243 : 202, isPositive ? 208 : 202);
  doc.roundedRect(margin, y, contentWidth, 22, 2, 2, 'S');

  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('PROJECT FEASIBILITY VERDICT:', margin + 5, y + 6.5);

  doc.setTextColor(isPositive ? 5 : 185, isPositive ? 150 : 28, isPositive ? 105 : 28);
  doc.setFontSize(11);
  doc.text(
    isPositive ? 'Financially Viable (Value Accretive)' : 'Unviable at Hurdle Rate (Value Dilutive)',
    margin + 5,
    y + 14.5
  );

  const k1R = 120;
  const k2R = 155;
  const k3R = rightMargin - 4;

  doc.setFontSize(7.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
  doc.text('Initial Outflow', k1R, y + 6.5, { align: 'right' });
  doc.text('PV of Inflows', k2R, y + 6.5, { align: 'right' });
  doc.text('Net Present Value (NPV)', k3R, y + 6.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text(formatPDFCurrency(params.initialInvestment), k1R, y + 14.5, { align: 'right' });
  doc.text(formatPDFCurrency(params.result.totalPVInflows), k2R, y + 14.5, { align: 'right' });

  doc.setTextColor(isPositive ? 5 : 185, isPositive ? 150 : 28, isPositive ? 105 : 28);
  doc.setFontSize(11.5);
  doc.text(formatPDFCurrency(params.result.absoluteNPV), k3R, y + 14.5, { align: 'right' });

  y += 22 + 11; // 11mm section margin

  // Key DCF Parameters Cards
  y = drawSectionHeader(doc, 'DISCOUNTED CASH FLOW (DCF) PARAMETERS', y);

  const dW = (contentWidth - 6) / 3;
  const dcfParams = [
    { label: 'Discount Rate / Cost of Capital', val: `${params.discountRate.toFixed(1)}% p.a.`, sub: 'Required Hurdle Rate' },
    { label: 'Initial Capital Investment', val: formatPDFCurrency(params.initialInvestment), sub: formatPDFLakhStr(params.initialInvestment) },
    { label: 'Profitability Index (PI)', val: params.initialInvestment > 0 ? (params.result.totalPVInflows / params.initialInvestment).toFixed(2) : '1.00', sub: 'PV Inflows / Initial Outflow' },
  ];

  dcfParams.forEach((dp, i) => {
    const dx = margin + i * (dW + 3);
    doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
    doc.roundedRect(dx, y, dW, 17, 1.8, 1.8, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(dx, y, dW, 17, 1.8, 1.8, 'S');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
    doc.text(dp.label, dx + dW - 4, y + 5, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
    doc.text(dp.val, dx + dW - 4, y + 10.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
    doc.text(dp.sub, dx + dW - 4, y + 14.5, { align: 'right' });
  });

  y += 17 + 11; // 11mm section margin

  // Chronological Cash Flow Discounting Table
  y = drawSectionHeader(doc, 'ANNUAL CASH INFLOW DISCOUNTING SCHEDULE', y);

  const colInflowR = 95;
  const colFactorR = 140;
  const colPVR = rightMargin - 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 7, 'S');

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text('Chronological Timeline Period', margin + 4, y + 4.8);
  doc.text('Expected Inflow (Rs.)', colInflowR, y + 4.8, { align: 'right' });
  doc.text(`Discount Factor [ 1/(1+r)^t ]`, colFactorR, y + 4.8, { align: 'right' });
  doc.text('Present Value (PV Rs.)', colPVR, y + 4.8, { align: 'right' });

  y += 7;

  const rDec = params.discountRate / 100;
  const npvRowH = 6.6;

  params.result.rowDetails.forEach((row, idx) => {
    const factor = 1 / Math.pow(1 + rDec, row.year);

    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, npvRowH, 'F');
    }
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + npvRowH, rightMargin, y + npvRowH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
    doc.text(`Year ${row.year} Future Inflow`, margin + 4, y + 4.6);

    doc.setFont('helvetica', 'bold');
    doc.text(formatPDFCurrency(row.inflow), colInflowR, y + 4.6, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.text(factor.toFixed(4), colFactorR, y + 4.6, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
    doc.text(formatPDFCurrency(row.pv), colPVR, y + 4.6, { align: 'right' });

    y += npvRowH;
  });

  // Table Total Row
  doc.setFillColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.rect(margin, y, contentWidth, 7.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Total Present Value of Cash Inflows', margin + 4, y + 5);
  doc.text(formatPDFCurrency(params.result.totalPVInflows), colPVR, y + 5, { align: 'right' });

  y += 11; // 11mm section margin

  // Section: Notes
  const npvNotes = [
    '• Net Present Value (NPV) = Present Value of Future Cash Inflows - Initial Investment Outlay.',
    '• Decision Criterion: If NPV > 0, the project generates returns in excess of hurdle discount rate and adds net economic value.',
    '• Profitability Index (PI): Ratios greater than 1.0 indicate favorable return on investment capital.',
    '• Discount Rate: Reflects the opportunity cost of capital or minimum acceptable hurdle rate for commercial real estate development.',
  ];

  y = drawNotesBlock(
    doc,
    'NPV DECISION RULE & METHODOLOGY',
    npvNotes,
    y,
    contentWidth,
    margin
  );
  drawAdvisoryContactCTA(doc, y);
  drawPDFFooter(doc);

  const resolvedName = typeof clientInfo === 'string' ? clientInfo : clientInfo?.name || '';
  const cleanNameSuffix = resolvedName ? `_${resolvedName.trim().replace(/[^a-zA-Z0-9]/g, '_')}` : '';
  const filename = `Andlay_Estates_NPV_Report${cleanNameSuffix}_${new Date().toISOString().split('T')[0]}.pdf`;
  if (!options?.skipBrowserDownload) {
    doc.save(filename);
  }
  const dataUri = doc.output('datauristring');
  const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
  return { doc, filename, base64 };
}

// ----------------------------------------------------
// 5. EMI REPORT PDF (Executive 2-Page Amortization Plan)
// ----------------------------------------------------
export interface EMIPDFParams {
  loanAmount: number;
  interestRate: number;
  tenureYears: number;
  emiData: {
    emi: number;
    totalPayment: number;
    totalInterest: number;
    yearlySchedule: {
      year: number;
      interestPaid: number;
      principalPaid: number;
      totalPaid: number;
      balance: number;
    }[];
  };
}

export function generateEMIPDF(
  params: EMIPDFParams,
  clientInfo?: string | ClientLeadInfo,
  options?: { skipBrowserDownload?: boolean }
): GeneratedPDFResult {
  const doc = new jsPDF('p', 'mm', 'a4');
  const pageWidth = 210;
  const margin = 14;
  const rightMargin = pageWidth - margin;
  const contentWidth = rightMargin - margin;

  const totalYears = params.emiData.yearlySchedule.length;
  const splitIndex = Math.min(10, Math.ceil(totalYears / 2));
  const page1Schedule = params.emiData.yearlySchedule.slice(0, splitIndex);
  const page2Schedule = params.emiData.yearlySchedule.slice(splitIndex);

  // ================= PAGE 1 =================
  drawPDFWatermark(doc);
  drawPDFHeader(doc, 'Real Estate Mortgage & Home Loan EMI Schedule', 'Amortization Plan & Outlays', 1, 2);

  let y = drawPersonalizedBanner(doc, 32, clientInfo, 'Home Loan EMI & Repayment Analysis');

  // Loan Summary Overview Box
  doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
  doc.roundedRect(margin, y, contentWidth, 18, 1.8, 1.8, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin, y, contentWidth, 18, 1.8, 1.8, 'S');

  const pColWidth = contentWidth / 4;
  const p1R = margin + pColWidth - 3;
  const p2R = margin + pColWidth * 2 - 3;
  const p3R = margin + pColWidth * 3 - 3;
  const p4R = rightMargin - 3;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
  doc.text('Principal Loan Amount', p1R, y + 5.5, { align: 'right' });
  doc.text('Annual Interest Rate', p2R, y + 5.5, { align: 'right' });
  doc.text('Loan Tenure', p3R, y + 5.5, { align: 'right' });
  doc.text('Total Installments', p4R, y + 5.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text(formatPDFCurrency(params.loanAmount), p1R, y + 12.5, { align: 'right' });
  doc.text(`${params.interestRate.toFixed(2)}% p.a.`, p2R, y + 12.5, { align: 'right' });
  doc.text(`${params.tenureYears} Years`, p3R, y + 12.5, { align: 'right' });
  doc.setTextColor(COLOR_EMERALD[0], COLOR_EMERALD[1], COLOR_EMERALD[2]);
  doc.text(`${params.tenureYears * 12} Monthly EMIs`, p4R, y + 12.5, { align: 'right' });

  y += 18 + 12; // 12mm section margin

  // Monthly EMI & Financial Highlights Cards
  y = drawSectionHeader(doc, 'LOAN REPAYMENT FINANCIAL HIGHLIGHTS', y);

  const kpiHeight = 18;
  const kpiW = (contentWidth - 9) / 4;

  const kpis = [
    { label: 'Monthly EMI Installment', val: formatPDFCurrency(params.emiData.emi), sub: 'Principal + Interest', color: COLOR_EMERALD },
    { label: 'Total Interest Payable', val: formatPDFCurrency(params.emiData.totalInterest), sub: formatPDFLakhStr(params.emiData.totalInterest), color: COLOR_AMBER },
    { label: 'Total Loan Repayment', val: formatPDFCurrency(params.emiData.totalPayment), sub: 'Principal + Interest', color: COLOR_FOREST_GREEN },
    { label: 'Interest to Principal Ratio', val: `${((params.emiData.totalInterest / params.loanAmount) * 100).toFixed(1)}%`, sub: 'Interest cost share', color: COLOR_TEXT_DARK },
  ];

  kpis.forEach((kpi, i) => {
    const kx = margin + i * (kpiW + 3);
    doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
    doc.roundedRect(kx, y, kpiW, kpiHeight, 1.8, 1.8, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(kx, y, kpiW, kpiHeight, 1.8, 1.8, 'S');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
    doc.text(kpi.label, kx + kpiW - 4, y + 4.8, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(kpi.color[0], kpi.color[1], kpi.color[2]);
    doc.text(kpi.val, kx + kpiW - 4, y + 10.8, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(COLOR_TEXT_MUTED[0], COLOR_TEXT_MUTED[1], COLOR_TEXT_MUTED[2]);
    doc.text(kpi.sub, kx + kpiW - 4, y + 15, { align: 'right' });
  });

  y += kpiHeight + 12; // 12mm section margin

  // Year-wise Loan Amortization Schedule (Part 1)
  y = drawSectionHeader(doc, `YEAR-WISE LOAN AMORTIZATION SCHEDULE (YEAR 1 - YEAR ${page1Schedule.length})`, y);

  const colPrinR = 75;
  const colIntR = 115;
  const colTotR = 155;
  const colBalR = rightMargin - 4;

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 7, 'S');

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text('Amortization Year', margin + 4, y + 4.8);
  doc.text('Principal Repaid (Rs.)', colPrinR, y + 4.8, { align: 'right' });
  doc.text('Interest Paid (Rs.)', colIntR, y + 4.8, { align: 'right' });
  doc.text('Total Installments (Rs.)', colTotR, y + 4.8, { align: 'right' });
  doc.text('Closing Balance (Rs.)', colBalR, y + 4.8, { align: 'right' });

  y += 7;

  const emiRowH = 6.6;
  page1Schedule.forEach((row, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, emiRowH, 'F');
    }
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + emiRowH, rightMargin, y + emiRowH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
    doc.text(`Year ${row.year}`, margin + 4, y + 4.6);

    doc.text(formatPDFCurrency(row.principalPaid), colPrinR, y + 4.6, { align: 'right' });
    doc.text(formatPDFCurrency(row.interestPaid), colIntR, y + 4.6, { align: 'right' });
    doc.text(formatPDFCurrency(row.totalPaid), colTotR, y + 4.6, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatPDFCurrency(row.balance), colBalR, y + 4.6, { align: 'right' });

    y += emiRowH;
  });

  if (page2Schedule.length > 0) {
    y += 6; // 6mm margin before continuation banner
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(margin, y, contentWidth, 8.5, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
    doc.text(
      `Remaining Amortization (Years ${page2Schedule[0].year} to ${params.tenureYears}) & Tax Benefits on Page 2 ->`,
      margin + 4,
      y + 5.5
    );
  }

  drawPDFFooter(doc, 1, 2);

  // ================= PAGE 2 =================
  doc.addPage();
  drawPDFWatermark(doc);
  drawPDFHeader(doc, 'Real Estate Mortgage & Home Loan EMI Schedule', 'Amortization to Maturity & Tax Deductions', 2, 2);

  y = 33;

  // Year-wise Loan Amortization Schedule (Part 2)
  y = drawSectionHeader(doc, `YEAR-WISE LOAN AMORTIZATION SCHEDULE (TO MATURITY)`, y);

  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, contentWidth, 7, 'F');
  doc.setDrawColor(203, 213, 225);
  doc.rect(margin, y, contentWidth, 7, 'S');

  doc.setFontSize(8.2);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  doc.text('Amortization Year', margin + 4, y + 4.8);
  doc.text('Principal Repaid (Rs.)', colPrinR, y + 4.8, { align: 'right' });
  doc.text('Interest Paid (Rs.)', colIntR, y + 4.8, { align: 'right' });
  doc.text('Total Installments (Rs.)', colTotR, y + 4.8, { align: 'right' });
  doc.text('Closing Balance (Rs.)', colBalR, y + 4.8, { align: 'right' });

  y += 7;

  page2Schedule.forEach((row, idx) => {
    if (idx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, contentWidth, emiRowH, 'F');
    }
    doc.setDrawColor(241, 245, 249);
    doc.line(margin, y + emiRowH, rightMargin, y + emiRowH);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
    doc.text(`Year ${row.year}`, margin + 4, y + 4.6);

    doc.text(formatPDFCurrency(row.principalPaid), colPrinR, y + 4.6, { align: 'right' });
    doc.text(formatPDFCurrency(row.interestPaid), colIntR, y + 4.6, { align: 'right' });
    doc.text(formatPDFCurrency(row.totalPaid), colTotR, y + 4.6, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatPDFCurrency(row.balance), colBalR, y + 4.6, { align: 'right' });

    y += emiRowH;
  });

  // Amortization Lifetime Total Row
  doc.setFillColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.rect(margin, y, contentWidth, 7.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Lifetime Total Loan Repayment', margin + 4, y + 5);
  doc.text(formatPDFCurrency(params.loanAmount), colPrinR, y + 5, { align: 'right' });
  doc.text(formatPDFCurrency(params.emiData.totalInterest), colIntR, y + 5, { align: 'right' });
  doc.text(formatPDFCurrency(params.emiData.totalPayment), colTotR, y + 5, { align: 'right' });
  doc.text('NIL (Paid Off)', colBalR, y + 5, { align: 'right' });

  y += 12; // 12mm section margin

  // Section: Tax Benefits & Deductions
  y = drawSectionHeader(doc, 'TAX DEDUCTIONS & STATUTORY PROVISIONS (INCOME TAX ACT)', y);

  const taxColW = (contentWidth - 4) / 2;
  const taxH = 17;

  // Card 1: Section 24(b)
  doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
  doc.roundedRect(margin, y, taxColW, taxH, 1.8, 1.8, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, taxColW, taxH, 1.8, 1.8, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.text('Section 24(b) - Home Loan Interest', margin + 4, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  const sec24Lines = doc.splitTextToSize(
    'Deduction up to Rs 2,00,000 per financial year on interest paid for self-occupied residential property.',
    taxColW - 8
  );
  doc.text(sec24Lines, margin + 4, y + 9.8);

  // Card 2: Section 80C
  const card2X = margin + taxColW + 4;
  doc.setFillColor(COLOR_BG_LIGHT[0], COLOR_BG_LIGHT[1], COLOR_BG_LIGHT[2]);
  doc.roundedRect(card2X, y, taxColW, taxH, 1.8, 1.8, 'F');
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(card2X, y, taxColW, taxH, 1.8, 1.8, 'S');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(COLOR_FOREST_GREEN[0], COLOR_FOREST_GREEN[1], COLOR_FOREST_GREEN[2]);
  doc.text('Section 80C - Principal Repayment', card2X + 4, y + 5.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(COLOR_TEXT_DARK[0], COLOR_TEXT_DARK[1], COLOR_TEXT_DARK[2]);
  const sec80cLines = doc.splitTextToSize(
    'Principal portion eligible for deduction up to Rs 1,50,000 within the overall Section 80C annual ceiling.',
    taxColW - 8
  );
  doc.text(sec80cLines, card2X + 4, y + 9.8);

  y += 17 + 12; // 12mm section margin

  // Notes & Advisory Advice
  const emiNotes = [
    '• Reducing Balance Formula: EMI = [P x r x (1+r)^n] / [(1+r)^n - 1] where r = monthly interest rate and n = total monthly tenure.',
    '• Early Prepayment Advantage: Accelerated principal prepayments in initial loan years exponentially reduce lifetime interest compounding.',
    '• Joint Ownership Advantage: Co-borrowers can both independently claim up to Rs 2 Lakhs (Sec 24b) and Rs 1.5 Lakhs (Sec 80C) subject to ownership ratio.',
  ];

  y = drawNotesBlock(
    doc,
    'MORTGAGE METHODOLOGY & REPAYMENT STRATEGY',
    emiNotes,
    y,
    contentWidth,
    margin
  );
  drawAdvisoryContactCTA(doc, y);
  drawPDFFooter(doc, 2, 2);

  const resolvedName = typeof clientInfo === 'string' ? clientInfo : clientInfo?.name || '';
  const cleanNameSuffix = resolvedName ? `_${resolvedName.trim().replace(/[^a-zA-Z0-9]/g, '_')}` : '';
  const filename = `Andlay_Estates_EMI_Schedule${cleanNameSuffix}_${new Date().toISOString().split('T')[0]}.pdf`;
  if (!options?.skipBrowserDownload) {
    doc.save(filename);
  }
  const dataUri = doc.output('datauristring');
  const base64 = dataUri.includes(',') ? dataUri.split(',')[1] : dataUri;
  return { doc, filename, base64 };
}
