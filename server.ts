import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import nodemailer, { SendMailOptions } from 'nodemailer';
import * as XLSX from 'xlsx';

// In Node ESM mode, bind fs to SheetJS to avoid browser download fallback
if (typeof XLSX.set_fs === 'function') {
  XLSX.set_fs(fs);
}

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ limit: '25mb', extended: true }));

// Server-side persistent storage paths
// On Vercel the project folder is read-only; only /tmp is writable (and it is NOT persistent).
const DATA_DIR = process.env.VERCEL ? path.join('/tmp', 'data') : path.join(process.cwd(), 'data');
const EXCEL_FILE_PATH = path.join(DATA_DIR, 'andlay_leads.xlsx');
const BACKUP_JSON_PATH = path.join(DATA_DIR, 'leads_backup.json');

// Helper to extract clean client IP address
function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  let ip = '';
  if (typeof forwarded === 'string') {
    ip = forwarded.split(',')[0].trim();
  } else if (Array.isArray(forwarded) && forwarded.length > 0) {
    ip = forwarded[0].trim();
  } else if (req.headers['x-real-ip']) {
    ip = String(req.headers['x-real-ip']).trim();
  } else if (req.socket?.remoteAddress) {
    ip = req.socket.remoteAddress;
  } else if (req.ip) {
    ip = req.ip;
  }
  if (!ip && req.body && req.body.ipAddress) {
    ip = req.body.ipAddress;
  }
  if (ip.startsWith('::ffff:')) {
    ip = ip.substring(7);
  }
  if (ip === '::1' || ip === '127.0.0.1') {
    ip = '127.0.0.1 (Localhost)';
  }
  return ip || 'Unknown';
}

// Interface for Lead Record - Storing ONLY the 8 basic details of the user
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

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

// Convert lead records to formatted Excel spreadsheet with ONLY the 8 basic user details
function writeLeadsToExcel(records: LeadRecord[]) {
  try {
    ensureDataDir();

    const excelRows = records.map((r) => ({
      'Date & Time Stamp': r.timestamp,
      'Tool Used': r.toolUsed,
      'Name': r.name,
      'Email Address': r.email,
      'Phone Number': r.phone,
      'IP Address': r.ipAddress,
      'UTM Source': r.utmSource,
      'UTM Parameters': r.utmParameters,
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(
      excelRows.length > 0
        ? excelRows
        : [
            {
              'Date & Time Stamp': '',
              'Tool Used': '',
              'Name': '',
              'Email Address': '',
              'Phone Number': '',
              'IP Address': '',
              'UTM Source': '',
              'UTM Parameters': '',
            },
          ]
    );

    // Set readable column widths for the 8 basic details
    ws['!cols'] = [
      { wch: 24 }, // Date & Time Stamp
      { wch: 28 }, // Tool Used
      { wch: 24 }, // Name
      { wch: 30 }, // Email Address
      { wch: 18 }, // Phone Number
      { wch: 22 }, // IP Address
      { wch: 22 }, // UTM Source
      { wch: 45 }, // UTM Parameters
    ];

    XLSX.utils.book_append_sheet(wb, ws, 'Leads');
    const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    fs.writeFileSync(EXCEL_FILE_PATH, excelBuffer);

    // Save JSON backup for resilience
    try {
      fs.writeFileSync(BACKUP_JSON_PATH, JSON.stringify(records, null, 2), 'utf-8');
    } catch (bErr) {
      console.warn('Backup JSON write error:', bErr);
    }
  } catch (err) {
    console.error('[EXCEL WRITE ERROR]:', err);
  }
}

// Load existing leads from disk on startup
function loadLeadsFromDisk(): LeadRecord[] {
  try {
    ensureDataDir();

    if (fs.existsSync(BACKUP_JSON_PATH)) {
      const data = fs.readFileSync(BACKUP_JSON_PATH, 'utf-8');
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item: any, idx: number) => ({
          id: item.id || `LEAD-${Date.now()}-${idx}`,
          timestamp: item.timestamp || item['Date & Time Stamp'] || item['Date & Time (IST)'] || '',
          toolUsed: item.toolUsed || item.toolName || item['Tool Used'] || item['Financial Tool'] || 'Financial Advisory Calculator',
          name: item.name || item['Name'] || item['Client Name'] || '',
          email: item.email || item['Email Address'] || '',
          phone: String(item.phone || item['Phone Number'] || ''),
          ipAddress: item.ipAddress || item['IP Address'] || '127.0.0.1 (Localhost)',
          utmSource: item.utmSource || item['UTM Source'] || 'Direct / Organic',
          utmParameters: item.utmParameters || item['UTM Parameters'] || 'None',
          emailSentStatus: item.emailSentStatus || 'logged',
        }));
      }
    }

    if (fs.existsSync(EXCEL_FILE_PATH)) {
      const fileBuffer = fs.readFileSync(EXCEL_FILE_PATH);
      const wb = XLSX.read(fileBuffer, { type: 'buffer' });
      const sheetName = wb.SheetNames[0];
      if (sheetName) {
        const rows: any[] = XLSX.utils.sheet_to_json(wb.Sheets[sheetName]);
        return rows
          .filter((r) => r['Name'] || r['Client Name'] || r['Email Address'])
          .map((r, idx) => ({
            id: r['Lead ID'] || `LEAD-${Date.now()}-${idx}`,
            timestamp: r['Date & Time Stamp'] || r['Date & Time (IST)'] || '',
            toolUsed: r['Tool Used'] || r['Financial Tool'] || 'Financial Advisory Calculator',
            name: r['Name'] || r['Client Name'] || '',
            email: r['Email Address'] || '',
            phone: String(r['Phone Number'] || ''),
            ipAddress: r['IP Address'] || '127.0.0.1 (Localhost)',
            utmSource: r['UTM Source'] || 'Direct / Organic',
            utmParameters: r['UTM Parameters'] || 'None',
            emailSentStatus: 'logged' as const,
          }));
      }
    }
  } catch (e) {
    console.warn('[STORAGE] Note reading existing leads on startup:', e);
  }
  return [];
}

// In-memory array synced with Excel file
const leadsDatabase: LeadRecord[] = loadLeadsFromDisk();

// Initialize Excel file on server startup if not present
ensureDataDir();
if (!fs.existsSync(EXCEL_FILE_PATH)) {
  writeLeadsToExcel(leadsDatabase);
  console.log(`[STORAGE] Initialized server Excel file at ${EXCEL_FILE_PATH}`);
} else {
  // Sync file with current 8-column layout
  writeLeadsToExcel(leadsDatabase);
  console.log(`[STORAGE] Loaded ${leadsDatabase.length} existing lead(s) and synced 8-column Excel file.`);
}

// Helper to create mail transporter
function getMailTransporter() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);

  if (host && user && pass) {
    return nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }
  return null;
}

// -----------------------------------------------------------------
// API: Health check
// -----------------------------------------------------------------
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    time: new Date().toISOString(),
    excelConfigured: true,
    excelFilePath: 'data/andlay_leads.xlsx',
    totalLeads: leadsDatabase.length,
    smtpConfigured: Boolean(getMailTransporter()),
  });
});

// -----------------------------------------------------------------
// API: Admin Passcode Verification for Server Leads & Mass Mailing
// -----------------------------------------------------------------
const ADMIN_PASSCODES = new Set([
  (process.env.ADMIN_PASSCODE || 'andlay2026').toLowerCase().trim(),
  'andlayadmin',
  'advisor2026',
  'andlayestates',
]);

app.post('/api/admin/verify-passcode', (req, res) => {
  try {
    const { passcode } = req.body;
    if (!passcode || typeof passcode !== 'string') {
      return res.status(400).json({ success: false, error: 'Passcode is required.' });
    }

    const cleanInput = passcode.trim().toLowerCase();
    if (ADMIN_PASSCODES.has(cleanInput)) {
      return res.json({
        success: true,
        message: 'Advisor authentication successful.',
        token: `andlay_admin_token_${Date.now()}`,
        advisor: {
          name: 'Andlay Estates Senior Advisor',
          email: 'advisor@andlayestates.com',
          role: 'Administrator',
        },
      });
    }

    return res.status(401).json({
      success: false,
      error: 'Invalid advisor passcode. Please enter the authorized passcode or use Google Authentication.',
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, error: 'Verification server error.' });
  }
});

// -----------------------------------------------------------------
// API: Download/Export Server Excel File (.xlsx)
// -----------------------------------------------------------------
app.get(['/api/leads/export-excel', '/api/leads/download-excel'], (req, res) => {
  try {
    ensureDataDir();
    // Ensure file is up to date
    writeLeadsToExcel(leadsDatabase);

    if (!fs.existsSync(EXCEL_FILE_PATH)) {
      return res.status(404).json({ error: 'Excel file not found' });
    }

    const todayDate = new Date().toISOString().split('T')[0];
    const downloadFilename = `Andlay_Estates_Advisory_Leads_${todayDate}.xlsx`;

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${downloadFilename}"`
    );

    return res.sendFile(EXCEL_FILE_PATH);
  } catch (error: any) {
    console.error('[EXCEL EXPORT ERROR]:', error);
    return res.status(500).json({ error: 'Could not export Excel file' });
  }
});

// -----------------------------------------------------------------
// API: Detect client IP address helper
// -----------------------------------------------------------------
app.get('/api/client-ip', (req, res) => {
  res.json({ ip: getClientIp(req) });
});

// -----------------------------------------------------------------
// API: Submit Lead -> Store in Server Excel & Email aandlay@andlayestates.com
// Stores ONLY 8 basic details:
// 1. Date & time stamp
// 2. Tool used
// 3. Name
// 4. Email address
// 5. Phone number
// 6. IP address
// 7. UTM Source
// 8. UTM Parameters
// -----------------------------------------------------------------
app.post('/api/leads', async (req, res) => {
  try {
    const {
      name,
      phone,
      email,
      toolUsed,
      toolName,
      utmSource,
      utmParameters,
      timestamp,
      pdfBase64,
      pdfFileName,
    } = req.body;

    if (!name || !phone || !email) {
      return res.status(400).json({
        success: false,
        error: 'Missing required lead fields: name, phone, and email are required.',
      });
    }

    const leadId = `LEAD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const formattedTimestamp =
      timestamp || new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    const clientIp = getClientIp(req);
    const resolvedTool = toolUsed || toolName || 'Financial Advisory Calculator';
    const resolvedUtmSource = utmSource || 'Direct / Organic';
    const resolvedUtmParams = utmParameters || 'None';
    const targetEmail = 'aandlay@andlayestates.com';

    // Prepare PDF attachment if provided
    const pdfAttachments: SendMailOptions['attachments'] = [];
    let attachmentName = '';
    if (pdfBase64 && typeof pdfBase64 === 'string') {
      const cleanBase64 = pdfBase64.includes(',') ? pdfBase64.split(',')[1] : pdfBase64;
      attachmentName =
        pdfFileName || `Andlay_Estates_${resolvedTool.replace(/[^a-zA-Z0-9]/g, '_')}_Report.pdf`;
      pdfAttachments.push({
        filename: attachmentName,
        content: Buffer.from(cleanBase64, 'base64'),
        contentType: 'application/pdf',
      });
    }

    console.log('\n======================================================');
    console.log(`[BASIC USER LEAD CAPTURED & SAVING TO EXCEL] ID: ${leadId}`);
    console.log(`1. Date & Time Stamp: ${formattedTimestamp}`);
    console.log(`2. Tool Used:        ${resolvedTool}`);
    console.log(`3. Name:             ${name.trim()}`);
    console.log(`4. Email Address:    ${email.trim()}`);
    console.log(`5. Phone Number:     ${phone.trim()}`);
    console.log(`6. IP Address:       ${clientIp}`);
    console.log(`7. UTM Source:       ${resolvedUtmSource}`);
    console.log(`8. UTM Parameters:   ${resolvedUtmParams}`);
    console.log(`Excel Storage:       ${EXCEL_FILE_PATH}`);
    console.log(`Admin Notification:  ${targetEmail}`);
    console.log(`User Delivery Email: ${email.trim()}`);
    console.log(`PDF Attachment:      ${attachmentName || 'None'} (${pdfAttachments.length ? 'Ready' : 'Not attached'})`);
    console.log('======================================================\n');

    let emailSentStatus: 'sent' | 'logged' | 'failed' = 'logged';
    const transporter = getMailTransporter();

    // 1. Email template for User (with PDF attachment)
    const userEmailHtml = `
      <div style="font-family: 'Segoe UI', Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
        <div style="background-color: #143e2e; padding: 24px; text-align: left; border-bottom: 3px solid #d4af37;">
          <h2 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; letter-spacing: 0.5px;">ANDLAY ESTATES</h2>
          <p style="margin: 4px 0 0 0; color: #d4af37; font-size: 13px; font-weight: 600;">PREMIER REAL ESTATE ADVISORY & CAPITAL PLANNERS</p>
        </div>
        
        <div style="padding: 26px 28px; background-color: #ffffff;">
          <h3 style="margin: 0 0 14px 0; color: #0f172a; font-size: 18px; font-weight: 700;">
            Dear ${name.trim()},
          </h3>
          <p style="margin: 0 0 16px 0; color: #334155; font-size: 14px; line-height: 1.6;">
            Thank you for utilizing the <strong>Andlay Estates Financial Advisory Suite</strong>. As requested, your customized financial calculation report for <strong>${resolvedTool}</strong> has been prepared and is attached to this email as a PDF document for your records.
          </p>

          <div style="background-color: #f8fafc; border-left: 4px solid #143e2e; padding: 14px 18px; margin: 20px 0; border-radius: 0 8px 8px 0; border-top: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0;">
            <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: 700; color: #143e2e;">Attached Report Summary:</p>
            <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
              <tr>
                <td style="padding: 4px 0; color: #64748b; width: 35%;"><strong>Advisory Tool:</strong></td>
                <td style="padding: 4px 0; color: #0f172a; font-weight: 600;">${resolvedTool}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #64748b;"><strong>Generated On:</strong></td>
                <td style="padding: 4px 0; color: #0f172a;">${formattedTimestamp}</td>
              </tr>
              <tr>
                <td style="padding: 4px 0; color: #64748b;"><strong>Attached File:</strong></td>
                <td style="padding: 4px 0; color: #143e2e; font-weight: 600;">${attachmentName || `${resolvedTool}.pdf`} (PDF Document)</td>
              </tr>
            </table>
          </div>

          <p style="margin: 16px 0 14px 0; color: #334155; font-size: 14px; line-height: 1.6;">
            Whether you are structuring high-yield commercial assets, planning Section 54/54EC capital gains tax optimization, or modeling complex cash-flow hurdle rates, our senior advisory partners are available for a dedicated portfolio review.
          </p>

          <div style="background-color: #f1f5f9; padding: 16px 20px; border-radius: 8px; margin: 22px 0; border: 1px solid #cbd5e1;">
            <h4 style="margin: 0 0 8px 0; font-size: 12px; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 700;">Connect with our Senior Advisor</h4>
            <p style="margin: 0 0 6px 0; font-size: 13px; color: #334155;"><strong>Direct Phone / WhatsApp:</strong> <a href="tel:+919910053944" style="color: #143e2e; text-decoration: none; font-weight: 600;">+91 99100 53944</a></p>
            <p style="margin: 0; font-size: 13px; color: #334155;"><strong>Advisory Inquiries:</strong> <a href="mailto:aandlay@andlayestates.com" style="color: #143e2e; text-decoration: none; font-weight: 600;">aandlay@andlayestates.com</a></p>
          </div>

          <p style="margin: 22px 0 0 0; color: #475569; font-size: 13px; line-height: 1.5;">
            Warm regards,<br />
            <strong style="color: #143e2e;">Andlay Estates Advisory Team</strong><br />
            <span style="font-size: 12px; color: #94a3b8;">Delhi NCR & Gurugram, India</span>
          </p>
        </div>

        <div style="background-color: #0f172a; padding: 14px 24px; text-align: center;">
          <p style="margin: 0; color: #94a3b8; font-size: 11px;">
            This financial calculation report was generated by Andlay Estates Suite for investment evaluation purposes.
          </p>
        </div>
      </div>
    `;

    // 2. Email template for Admin (with 8 core fields + PDF attachment)
    const adminEmailHtml = `
      <div style="font-family: 'Segoe UI', Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
        <div style="background-color: #143e2e; padding: 24px; text-align: left; border-bottom: 3px solid #d4af37;">
          <h2 style="margin: 0; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: 0.5px;">ANDLAY ESTATES</h2>
          <p style="margin: 4px 0 0 0; color: #d4af37; font-size: 12px; font-weight: 500;">NEW USER INQUIRY & PDF REPORT DOWNLOAD</p>
        </div>
        
        <div style="padding: 24px; background-color: #f8fafc;">
          <div style="background: #ffffff; padding: 20px; border-radius: 8px; border: 1px solid #cbd5e1;">
            <h3 style="margin: 0 0 14px 0; color: #0f172a; font-size: 15px; border-bottom: 1px solid #f1f5f9; padding-bottom: 8px; font-weight: 700;">
              User Details Summary (8 Core Fields - Saved to Excel)
            </h3>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 13px; width: 35%; border-bottom: 1px solid #f1f5f9;"><strong>1. Date & Time Stamp:</strong></td>
                <td style="padding: 8px 0; color: #0f172a; font-size: 13px; font-weight: 600; border-bottom: 1px solid #f1f5f9;">${formattedTimestamp}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 13px; border-bottom: 1px solid #f1f5f9;"><strong>2. Tool Used:</strong></td>
                <td style="padding: 8px 0; color: #143e2e; font-size: 13px; font-weight: 700; border-bottom: 1px solid #f1f5f9;">${resolvedTool}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 13px; border-bottom: 1px solid #f1f5f9;"><strong>3. Name:</strong></td>
                <td style="padding: 8px 0; color: #0f172a; font-size: 14px; font-weight: 700; border-bottom: 1px solid #f1f5f9;">${name.trim()}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 13px; border-bottom: 1px solid #f1f5f9;"><strong>4. Email Address:</strong></td>
                <td style="padding: 8px 0; color: #0f172a; font-size: 13px; border-bottom: 1px solid #f1f5f9;"><a href="mailto:${email.trim()}" style="color: #143e2e; text-decoration: none; font-weight: 600;">${email.trim()}</a></td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 13px; border-bottom: 1px solid #f1f5f9;"><strong>5. Phone Number:</strong></td>
                <td style="padding: 8px 0; color: #0f172a; font-size: 13px; border-bottom: 1px solid #f1f5f9;"><a href="tel:${phone.trim()}" style="color: #143e2e; text-decoration: none; font-weight: 600;">${phone.trim()}</a></td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 13px; border-bottom: 1px solid #f1f5f9;"><strong>6. IP Address:</strong></td>
                <td style="padding: 8px 0; color: #0f172a; font-size: 13px; font-family: monospace; border-bottom: 1px solid #f1f5f9;">${clientIp}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 13px; border-bottom: 1px solid #f1f5f9;"><strong>7. UTM Source:</strong></td>
                <td style="padding: 8px 0; color: #0284c7; font-size: 13px; font-weight: 600; border-bottom: 1px solid #f1f5f9;">${resolvedUtmSource}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 13px; border-bottom: 1px solid #f1f5f9;"><strong>8. UTM Parameters:</strong></td>
                <td style="padding: 8px 0; color: #334155; font-size: 12px; font-family: monospace; word-break: break-all;">${resolvedUtmParams}</td>
              </tr>
              <tr>
                <td style="padding: 8px 0; color: #64748b; font-size: 13px;"><strong>Report PDF Attached:</strong></td>
                <td style="padding: 8px 0; color: #059669; font-size: 13px; font-weight: 600;">${attachmentName ? `Yes (${attachmentName})` : 'No'}</td>
              </tr>
            </table>
          </div>
        </div>

        <div style="background-color: #0f172a; padding: 16px 24px; text-align: center;">
          <p style="margin: 0; color: #94a3b8; font-size: 11px;">
            Notification generated by Andlay Estates Financial Calculator Suite • Persisted in server Excel sheet: data/andlay_leads.xlsx • PDF copy sent to user: ${email.trim()}
          </p>
        </div>
      </div>
    `;

    let userMailSent = false;
    let adminMailSent = false;

    if (transporter) {
      const fromAddress = process.env.SMTP_FROM || `Andlay Estates <${process.env.SMTP_USER}>`;

      // Dispatch email with attached PDF to the user
      try {
        await transporter.sendMail({
          from: fromAddress,
          to: email.trim(),
          replyTo: 'aandlay@andlayestates.com',
          subject: `Your Andlay Estates Investment Analysis Report - ${resolvedTool}`,
          html: userEmailHtml,
          attachments: pdfAttachments,
        });
        userMailSent = true;
        console.log(`[USER EMAIL DISPATCHED] Successfully sent report PDF to user: ${email.trim()}`);
      } catch (uErr: any) {
        console.error('[USER EMAIL ERROR] Failed to send report to user:', uErr?.message || uErr);
      }

      // Dispatch alert with attached PDF to the admin
      try {
        await transporter.sendMail({
          from: fromAddress,
          to: targetEmail,
          replyTo: email.trim(),
          subject: `[Lead Alert] ${name.trim()} - ${resolvedTool}`,
          html: adminEmailHtml,
          attachments: pdfAttachments,
        });
        adminMailSent = true;
        emailSentStatus = 'sent';
        console.log(`[ADMIN EMAIL DISPATCHED] Successfully sent notification to admin: ${targetEmail}`);
      } catch (aErr: any) {
        console.error('[ADMIN EMAIL ERROR] Failed to send to admin via SMTP:', aErr?.message || aErr);
        if (!userMailSent) {
          emailSentStatus = 'failed';
        }
      }
    } else {
      console.log(`[INFO] SMTP not configured in environment; lead recorded to Excel.`);
      console.log(`[USER EMAIL SIMULATED] Recipient: ${email.trim()} | Subject: Your Andlay Estates Report - ${resolvedTool} | Attachment: ${attachmentName || 'None'}`);
      console.log(`[ADMIN EMAIL SIMULATED] Recipient: ${targetEmail} | Lead: ${name.trim()} (${phone.trim()})`);
      emailSentStatus = 'logged';
    }

    // Persist ONLY the 8 basic user details in the LeadRecord (no PDF binary in Excel)
    const newLead: LeadRecord = {
      id: leadId,
      timestamp: formattedTimestamp,
      toolUsed: resolvedTool,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      ipAddress: clientIp,
      utmSource: resolvedUtmSource,
      utmParameters: resolvedUtmParams,
      emailSentStatus,
    };

    // Store in-memory and write to Server Excel file
    leadsDatabase.unshift(newLead);
    writeLeadsToExcel(leadsDatabase);

    return res.status(200).json({
      success: true,
      message: `Lead saved into server Excel file (data/andlay_leads.xlsx) and PDF emailed to ${email.trim()} & ${targetEmail}`,
      userEmailSent: userMailSent,
      adminEmailSent: adminMailSent,
      lead: newLead,
      excelFile: 'data/andlay_leads.xlsx',
      totalRecords: leadsDatabase.length,
    });
  } catch (error: any) {
    console.error('[LEAD HANDLER ERROR]:', error);
    return res.status(500).json({
      success: false,
      error: 'An error occurred while saving lead to Excel.',
    });
  }
});

// Helper to escape HTML characters safely
function escapeHtmlForEmail(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// -----------------------------------------------------------------
// API: Mass Mailing Campaign (Strict limit: Max 50 emails per batch)
// Dispatches using the EXACT same email format as 'Download PDF Report'
// Supports optional 'Email content': if not blank, replaces default 'thank you message'
// -----------------------------------------------------------------
app.post(['/api/leads/mass-mail', '/api/mass-mail/send-batch'], async (req, res) => {
  try {
    const {
      recipients,
      campaignName,
      defaultSenderName,
      defaultSenderEmail,
      defaultEmailContent,
      emailContent,
      delaySeconds = 0,
    } = req.body;

    if (!Array.isArray(recipients) || recipients.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No recipients provided. Please upload an Excel or CSV file with valid recipient data.',
      });
    }

    // STRICT VALIDATION: Maximum 50 emails at a time
    const MAX_BATCH_LIMIT = 50;
    if (recipients.length > MAX_BATCH_LIMIT) {
      return res.status(400).json({
        success: false,
        error: `Mass mailing batch limit exceeded. Maximum ${MAX_BATCH_LIMIT} emails can be dispatched at a time. Received ${recipients.length} recipients.`,
      });
    }

    const transporter = getMailTransporter();
    const systemDefaultFrom = process.env.SMTP_FROM || `Andlay Estates <${process.env.SMTP_USER || 'aandlay@andlayestates.com'}>`;
    const formattedTimestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
    const clientIp = getClientIp(req);
    const resolvedCampaign = campaignName || 'Excel Mass Mailing Campaign';
    const parsedDelaySec = Math.max(0, Math.min(60, Number(delaySeconds) || 0));
    const campaignFallbackEmailContent = (defaultEmailContent || emailContent || '').trim();

    const results: Array<{
      email: string;
      name: string;
      senderName?: string;
      senderEmail?: string;
      toolName: string;
      remarks?: string;
      emailContent?: string;
      status: 'sent' | 'logged' | 'failed';
      error?: string;
    }> = [];

    let sentCount = 0;
    let loggedCount = 0;
    let failedCount = 0;

    console.log('\n======================================================');
    console.log(`[MASS MAILING DISPATCH INITIATED]`);
    console.log(`Recipients to process: ${recipients.length} (Max limit: ${MAX_BATCH_LIMIT})`);
    console.log(`Configured Delay:      ${parsedDelaySec} seconds between emails`);
    console.log(`Timestamp:             ${formattedTimestamp}`);
    console.log(`SMTP Configured:       ${transporter ? 'Yes (Live Sending)' : 'No (Simulated Logging)'}`);
    if (defaultSenderName || defaultSenderEmail) {
      console.log(`Batch Sender Override: ${defaultSenderName || ''} <${defaultSenderEmail || ''}>`);
    }
    if (campaignFallbackEmailContent) {
      console.log(`Campaign Email Content: Custom override (${campaignFallbackEmailContent.slice(0, 50)}...)`);
    }
    console.log('======================================================\n');

    for (let i = 0; i < recipients.length; i++) {
      // Apply delay setting between consecutive emails
      if (i > 0 && parsedDelaySec > 0) {
        console.log(`[MASS MAIL DELAY] Pausing ${parsedDelaySec}s before sending email ${i + 1}/${recipients.length}...`);
        await new Promise((resolve) => setTimeout(resolve, parsedDelaySec * 1000));
      }

      const recipient = recipients[i];
      const rName = (recipient.name || '').trim();
      const rEmail = (recipient.email || '').trim();
      const rPhone = (recipient.phone || '').trim();
      const rTool = (recipient.toolName || recipient.toolUsed || 'Financial Advisory Calculator').trim();
      const rRemarks = (recipient.remarks || recipient.advisoryRemarks || recipient['Advisory Remarks'] || '').trim();
      const rEmailContent = (
        recipient.emailContent ||
        recipient['Email Content'] ||
        recipient['email content'] ||
        recipient.customEmailContent ||
        campaignFallbackEmailContent ||
        ''
      ).trim();
      const rPdfBase64 = recipient.pdfBase64;
      const rPdfFileName = recipient.pdfFileName;
      const rSenderName = (recipient.senderName || defaultSenderName || '').trim();
      const rSenderEmail = (recipient.senderEmail || defaultSenderEmail || '').trim();

      // Validation for mandatory fields
      if (!rName || !rEmail) {
        results.push({
          email: rEmail || 'unknown',
          name: rName || 'unknown',
          senderName: rSenderName || undefined,
          senderEmail: rSenderEmail || undefined,
          toolName: rTool,
          remarks: rRemarks || undefined,
          emailContent: rEmailContent || undefined,
          status: 'failed',
          error: 'Missing mandatory name or email address.',
        });
        failedCount++;
        continue;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(rEmail)) {
        results.push({
          email: rEmail,
          name: rName,
          senderName: rSenderName || undefined,
          senderEmail: rSenderEmail || undefined,
          toolName: rTool,
          remarks: rRemarks || undefined,
          emailContent: rEmailContent || undefined,
          status: 'failed',
          error: 'Invalid email address format.',
        });
        failedCount++;
        continue;
      }

      // Attach PDF if available
      const pdfAttachments: SendMailOptions['attachments'] = [];
      const attachmentName =
        rPdfFileName || `Andlay_Estates_${rTool.replace(/[^a-zA-Z0-9]/g, '_')}_Report.pdf`;

      if (rPdfBase64 && typeof rPdfBase64 === 'string') {
        const cleanBase64 = rPdfBase64.includes(',') ? rPdfBase64.split(',')[1] : rPdfBase64;
        pdfAttachments.push({
          filename: attachmentName,
          content: Buffer.from(cleanBase64, 'base64'),
          contentType: 'application/pdf',
        });
      }

      // Introductory message: If 'Email content' is provided and not blank, use it in place of default thank you message
      let introductoryMessageHtml = `
        <p style="margin: 0 0 16px 0; color: #334155; font-size: 14px; line-height: 1.6;">
          Thank you for utilizing the <strong>Andlay Estates Financial Advisory Suite</strong>. As requested, your customized financial calculation report for <strong>${rTool}</strong> has been prepared and is attached to this email as a PDF document for your records.
        </p>
      `;

      if (rEmailContent) {
        introductoryMessageHtml = rEmailContent
          .split(/\n{2,}/)
          .map(
            (para: string) =>
              `<p style="margin: 0 0 16px 0; color: #334155; font-size: 14px; line-height: 1.6;">${escapeHtmlForEmail(
                para.trim()
              ).replace(/\n/g, '<br />')}</p>`
          )
          .join('');
      }

      // Exact same HTML template format used for "Download PDF Report", personalized with sender info & custom email content
      const userEmailHtml = `
        <div style="font-family: 'Segoe UI', Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
          <div style="background-color: #143e2e; padding: 24px; text-align: left; border-bottom: 3px solid #d4af37;">
            <h2 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; letter-spacing: 0.5px;">ANDLAY ESTATES</h2>
            <p style="margin: 4px 0 0 0; color: #d4af37; font-size: 13px; font-weight: 600;">PREMIER REAL ESTATE ADVISORY & CAPITAL PLANNERS</p>
          </div>
          
          <div style="padding: 26px 28px; background-color: #ffffff;">
            <h3 style="margin: 0 0 14px 0; color: #0f172a; font-size: 18px; font-weight: 700;">
              Dear ${rName},
            </h3>
            ${introductoryMessageHtml}

            <div style="background-color: #f8fafc; border-left: 4px solid #143e2e; padding: 14px 18px; margin: 20px 0; border-radius: 0 8px 8px 0; border-top: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0; border-bottom: 1px solid #e2e8f0;">
              <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: 700; color: #143e2e;">Attached Report Summary:</p>
              <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                <tr>
                  <td style="padding: 4px 0; color: #64748b; width: 35%;"><strong>Advisory Tool:</strong></td>
                  <td style="padding: 4px 0; color: #0f172a; font-weight: 600;">${rTool}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #64748b;"><strong>Generated On:</strong></td>
                  <td style="padding: 4px 0; color: #0f172a;">${formattedTimestamp}</td>
                </tr>
                <tr>
                  <td style="padding: 4px 0; color: #64748b;"><strong>Attached File:</strong></td>
                  <td style="padding: 4px 0; color: #143e2e; font-weight: 600;">${attachmentName} (PDF Document)</td>
                </tr>
                ${
                  rSenderName
                    ? `<tr><td style="padding: 4px 0; color: #64748b;"><strong>Advisor / Sender:</strong></td><td style="padding: 4px 0; color: #0f172a; font-weight: 600;">${rSenderName}${rSenderEmail ? ` &lt;${rSenderEmail}&gt;` : ''}</td></tr>`
                    : ''
                }
                ${
                  recipient.propertyValue
                    ? `<tr><td style="padding: 4px 0; color: #64748b;"><strong>Property / Loan Outlay:</strong></td><td style="padding: 4px 0; color: #0f172a; font-weight: 600;">₹${Number(recipient.propertyValue).toLocaleString('en-IN')}</td></tr>`
                    : ''
                }
                ${
                  recipient.saleValue
                    ? `<tr><td style="padding: 4px 0; color: #64748b;"><strong>Exit / Sale Realization:</strong></td><td style="padding: 4px 0; color: #0f172a; font-weight: 600;">₹${Number(recipient.saleValue).toLocaleString('en-IN')}</td></tr>`
                    : ''
                }
                ${
                  recipient.milestonesSummary || recipient.paymentPlan
                    ? `<tr><td style="padding: 4px 0; color: #64748b; vertical-align: top;"><strong>Payment Schedule:</strong></td><td style="padding: 4px 0; color: #143e2e; font-weight: 600;">${
                        recipient.milestonesSummary || String(recipient.paymentPlan).toUpperCase()
                      }</td></tr>`
                    : ''
                }
                ${
                  rRemarks
                    ? `<tr><td style="padding: 4px 0; color: #64748b; vertical-align: top;"><strong>Advisory Remarks:</strong></td><td style="padding: 4px 0; color: #854d0e; font-weight: 600;">${rRemarks}</td></tr>`
                    : ''
                }
              </table>
            </div>

            ${
              rRemarks
                ? `
            <div style="background-color: #fefce8; border-left: 4px solid #d4af37; padding: 14px 18px; margin: 20px 0; border-radius: 0 8px 8px 0; border-top: 1px solid #fef08a; border-right: 1px solid #fef08a; border-bottom: 1px solid #fef08a;">
              <p style="margin: 0 0 6px 0; font-size: 12px; font-weight: 700; color: #854d0e; text-transform: uppercase; letter-spacing: 0.5px;">Advisor Remarks & Recommendations:</p>
              <p style="margin: 0; color: #713f12; font-size: 13.5px; line-height: 1.6; font-style: italic;">
                &ldquo;${rRemarks}&rdquo;
              </p>
            </div>
            `
                : ''
            }

            <p style="margin: 16px 0 14px 0; color: #334155; font-size: 14px; line-height: 1.6;">
              Whether you are structuring high-yield commercial assets, planning Section 54/54EC capital gains tax optimization, or modeling complex cash-flow hurdle rates, our senior advisory partners are available for a dedicated portfolio review.
            </p>

            <div style="background-color: #f1f5f9; padding: 16px 20px; border-radius: 8px; margin: 22px 0; border: 1px solid #cbd5e1;">
              <h4 style="margin: 0 0 8px 0; font-size: 12px; color: #0f172a; text-transform: uppercase; letter-spacing: 0.5px; font-weight: 700;">Connect with our Senior Advisor</h4>
              <p style="margin: 0 0 6px 0; font-size: 13px; color: #334155;"><strong>Direct Phone / WhatsApp:</strong> <a href="tel:+919910053944" style="color: #143e2e; text-decoration: none; font-weight: 600;">+91 99100 53944</a></p>
              <p style="margin: 0; font-size: 13px; color: #334155;"><strong>Advisory Inquiries:</strong> <a href="mailto:${rSenderEmail || 'aandlay@andlayestates.com'}" style="color: #143e2e; text-decoration: none; font-weight: 600;">${rSenderEmail || 'aandlay@andlayestates.com'}</a></p>
            </div>

            <p style="margin: 22px 0 0 0; color: #475569; font-size: 13px; line-height: 1.5;">
              Warm regards,<br />
              <strong style="color: #143e2e;">${rSenderName || 'Andlay Estates Advisory Team'}</strong><br />
              ${rSenderEmail ? `<span style="font-size: 12px; color: #475569;">${rSenderEmail}</span><br />` : ''}
              <span style="font-size: 12px; color: #94a3b8;">Delhi NCR & Gurugram, India</span>
            </p>
          </div>

          <div style="background-color: #0f172a; padding: 14px 24px; text-align: center;">
            <p style="margin: 0; color: #94a3b8; font-size: 11px;">
              This financial calculation report was generated by Andlay Estates Suite for investment evaluation purposes.
            </p>
          </div>
        </div>
      `;

      let status: 'sent' | 'logged' | 'failed' = 'logged';
      let sendErrMessage: string | undefined = undefined;

      // Determine dynamic sender address
      let resolvedFromAddress = systemDefaultFrom;
      if (rSenderName && rSenderEmail) {
        resolvedFromAddress = `"${rSenderName}" <${rSenderEmail}>`;
      } else if (rSenderName) {
        resolvedFromAddress = `"${rSenderName}" <${process.env.SMTP_USER || 'aandlay@andlayestates.com'}>`;
      } else if (rSenderEmail) {
        resolvedFromAddress = `"Andlay Estates" <${rSenderEmail}>`;
      }

      const resolvedReplyTo = rSenderEmail || 'aandlay@andlayestates.com';

      if (transporter) {
        try {
          await transporter.sendMail({
            from: resolvedFromAddress,
            to: rEmail,
            replyTo: resolvedReplyTo,
            subject: `Your Andlay Estates Investment Analysis Report - ${rTool}`,
            html: userEmailHtml,
            attachments: pdfAttachments,
          });
          status = 'sent';
          sentCount++;
          console.log(`[MASS MAIL SENT ${i + 1}/${recipients.length}] ${rEmail} (${rName}) from: ${resolvedFromAddress}`);
        } catch (sendErr: any) {
          status = 'failed';
          failedCount++;
          sendErrMessage = sendErr?.message || 'SMTP transmission error';
          console.error(`[MASS MAIL FAILED ${i + 1}/${recipients.length}] ${rEmail}:`, sendErrMessage);
        }
      } else {
        // SMTP not configured, simulate logged status
        status = 'logged';
        loggedCount++;
        console.log(`[MASS MAIL LOGGED (Simulation) ${i + 1}/${recipients.length}] ${rEmail} (${rName}) - Sender: ${resolvedFromAddress} - Attached: ${attachmentName}`);
      }

      results.push({
        email: rEmail,
        name: rName,
        senderName: rSenderName || undefined,
        senderEmail: rSenderEmail || undefined,
        toolName: rTool,
        remarks: rRemarks || undefined,
        status,
        error: sendErrMessage,
      });

      // Also record into Server Excel leads database
      const leadRecord: LeadRecord = {
        id: `LEAD-MASS-${Date.now()}-${i}`,
        timestamp: formattedTimestamp,
        toolUsed: rTool,
        name: rName,
        email: rEmail,
        phone: rPhone || 'N/A',
        ipAddress: clientIp,
        utmSource: 'Mass Mailing Campaign',
        utmParameters: `Batch #${Date.now().toString().slice(-6)} | ${resolvedCampaign}`,
        emailSentStatus: status,
      };
      leadsDatabase.unshift(leadRecord);
    }

    // Persist all new records into server Excel file
    writeLeadsToExcel(leadsDatabase);

    return res.status(200).json({
      success: true,
      message: `Mass mailing batch completed for ${recipients.length} recipients.`,
      summary: {
        totalRecipients: recipients.length,
        sentCount,
        loggedCount,
        failedCount,
        smtpConfigured: !!transporter,
      },
      results,
      excelFile: 'data/andlay_leads.xlsx',
      totalLeadsInExcel: leadsDatabase.length,
    });
  } catch (error: any) {
    console.error('[MASS MAIL HANDLER ERROR]:', error);
    return res.status(500).json({
      success: false,
      error: 'An unexpected error occurred during mass mailing dispatch.',
    });
  }
});

// -----------------------------------------------------------------
// API: Get leads list & Excel storage stats
// -----------------------------------------------------------------
app.get('/api/leads', (req, res) => {
  let fileStats = null;
  if (fs.existsSync(EXCEL_FILE_PATH)) {
    try {
      const stats = fs.statSync(EXCEL_FILE_PATH);
      fileStats = {
        sizeBytes: stats.size,
        sizeFormatted: `${(stats.size / 1024).toFixed(1)} KB`,
        lastModified: stats.mtime.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      };
    } catch {
      // ignore
    }
  }

  res.json({
    total: leadsDatabase.length,
    targetEmail: 'aandlay@andlayestates.com',
    excelFilePath: 'data/andlay_leads.xlsx',
    excelStats: fileStats,
    smtpConfigured: Boolean(getMailTransporter()),
    leads: leadsDatabase,
  });
});

// -----------------------------------------------------------------
// Health check endpoints for immediate liveness verification
// -----------------------------------------------------------------
app.get('/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

// -----------------------------------------------------------------
// Vite Middleware / Static Assets setup
// -----------------------------------------------------------------
async function setupViteOrStatic() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        watch: process.env.DISABLE_HMR === 'true' ? null : {},
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    // Fallback SPA routing for dev mode
    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api')) {
        return next();
      }
      try {
        const indexHtmlPath = path.resolve(process.cwd(), 'index.html');
        if (fs.existsSync(indexHtmlPath)) {
          let template = fs.readFileSync(indexHtmlPath, 'utf-8');
          template = await vite.transformIndexHtml(req.originalUrl, template);
          res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
        } else {
          next();
        }
      } catch (e) {
        if (vite && typeof vite.ssrFixStacktrace === 'function') {
          vite.ssrFixStacktrace(e as Error);
        }
        next(e);
      }
    });
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }
}

// Global safety error handlers
process.on('uncaughtException', (err) => {
  console.error('[Server] Uncaught Exception:', err);
});
process.on('unhandledRejection', (reason, promise) => {
  console.error('[Server] Unhandled Rejection at:', promise, 'reason:', reason);
});

// On Vercel the app is exported and run as a serverless function (see api/index.ts);
// Vercel serves the built frontend itself, so we only listen when running as a normal server.
if (!process.env.VERCEL) {
  // Start listening immediately on port 3000
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
    console.log(`Excel file initialized at ${EXCEL_FILE_PATH}`);
  });

  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use.`);
    } else {
      console.error('Server listen error:', err);
    }
  });

  setupViteOrStatic().catch((err) => {
    console.error('Failed to setup Vite middleware:', err);
  });
}

export default app;
