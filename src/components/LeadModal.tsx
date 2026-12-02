import React, { useState, useEffect } from 'react';
import { User, Phone, Mail, Download, X, CheckCircle2, ShieldCheck, Loader2, Sparkles, Building2, FileSpreadsheet } from 'lucide-react';
import { getUTMData } from '../utils/utm';

export interface LeadInfo {
  name: string;
  phone: string;
  email: string;
}

export interface LeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  toolName: string;
  toolSubtitle?: string;
  summaryDetails?: Record<string, string | number>;
  onConfirmDownload: (leadInfo: LeadInfo) => { base64?: string; filename?: string; doc?: any } | void | Promise<any>;
}

const STORAGE_KEY = 'andlay_lead_contact_v1';

export const LeadModal: React.FC<LeadModalProps> = ({
  isOpen,
  onClose,
  toolName,
  toolSubtitle,
  summaryDetails,
  onConfirmDownload,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState<{ name?: string; phone?: string; email?: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  // Load cached contact info from localStorage on mount/open
  useEffect(() => {
    if (isOpen) {
      setSubmitSuccess(false);
      setErrors({});
      try {
        const cached = localStorage.getItem(STORAGE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed.name) setName(parsed.name);
          if (parsed.phone) setPhone(parsed.phone);
          if (parsed.email) setEmail(parsed.email);
        }
      } catch {
        // Ignore JSON parse errors
      }
    }
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && isOpen && !isSubmitting) {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const validate = () => {
    const errs: { name?: string; phone?: string; email?: string } = {};

    if (!name.trim() || name.trim().length < 2) {
      errs.name = 'Please enter your full name.';
    }

    const cleanPhone = phone.replace(/[^0-9]/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      errs.phone = 'Please enter a valid 10-digit mobile number.';
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setIsSubmitting(true);
    const cleanLead: LeadInfo = {
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim(),
    };

    // Save to localStorage for convenience
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleanLead));
    } catch {
      // ignore
    }

    // 1. Generate PDF and trigger browser download
    let pdfResult: any = undefined;
    try {
      pdfResult = await onConfirmDownload(cleanLead);
    } catch (pdfErr) {
      console.warn('PDF generation note:', pdfErr);
    }

    const pdfBase64 = (pdfResult && typeof pdfResult === 'object' && typeof pdfResult.base64 === 'string')
      ? pdfResult.base64
      : '';
    const pdfFileName = (pdfResult && typeof pdfResult === 'object' && typeof pdfResult.filename === 'string')
      ? pdfResult.filename
      : '';

    // 2. Persist 8 basic user details in server Excel & email user (with attached PDF) + admin
    try {
      const utmData = getUTMData();
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanLead.name,
          phone: cleanLead.phone,
          email: cleanLead.email,
          toolUsed: toolName,
          toolName: toolName,
          utmSource: utmData.utmSource,
          utmParameters: utmData.utmParameters,
          timestamp: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
          pdfBase64,
          pdfFileName,
        }),
      });

      if (!response.ok) {
        console.warn('Server response note:', response.status);
      }
    } catch (err) {
      console.warn('Backend Excel dispatch note (proceeding with PDF download):', err);
    }

    setSubmitSuccess(true);
    setIsSubmitting(false);

    // Close modal after showing success
    setTimeout(() => {
      onClose();
    }, 1400);
  };

  return (
    <div
      id="lead-capture-modal-backdrop"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div
        id="lead-capture-modal-dialog"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200"
      >
        {/* Header Banner */}
        <div className="bg-[#143e2e] text-white px-6 py-5 relative border-b-2 border-[#d4af37]">
          <button
            type="button"
            id="lead-modal-close-btn"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="absolute top-4 right-4 text-slate-300 hover:text-white p-1 rounded-lg hover:bg-emerald-900/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center space-x-2 text-[#d4af37] text-xs font-bold uppercase tracking-wider mb-1">
            <Building2 className="w-4 h-4" />
            <span>Andlay Estates Advisory</span>
          </div>

          <h2 className="text-xl font-bold font-serif text-white tracking-tight">
            Download Detailed Report (PDF)
          </h2>
          <p className="text-xs text-emerald-200 mt-1">
            {toolSubtitle || `Receive your complete customized ${toolName} calculations sheet.`}
          </p>

          <div className="mt-2.5 inline-flex items-center px-2.5 py-1 rounded-md bg-emerald-900/90 border border-emerald-700/60 text-[11px] font-medium text-amber-300">
            <Sparkles className="w-3 h-3 mr-1.5 text-amber-400 shrink-0" />
            <span>Active Tool: {toolName}</span>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4 bg-slate-50/50">
          <p className="text-xs text-slate-600 leading-relaxed">
            Please enter your contact details below. Your customized PDF calculation report will download immediately, and a copy with the attached PDF will be sent to your email address.
          </p>

          {/* Name Field */}
          <div className="space-y-1">
            <label htmlFor="lead-input-name" className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Full Name <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <User className="w-4 h-4" />
              </div>
              <input
                id="lead-input-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                }}
                placeholder="e.g. Ramesh Sharma"
                disabled={isSubmitting || submitSuccess}
                className={`w-full pl-10 pr-4 py-2.5 bg-white border rounded-xl text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  errors.name
                    ? 'border-rose-400 focus:ring-rose-200 bg-rose-50/30'
                    : 'border-slate-300 focus:border-emerald-600 focus:ring-emerald-100'
                }`}
              />
            </div>
            {errors.name && <p className="text-[11px] text-rose-600 font-medium">{errors.name}</p>}
          </div>

          {/* Phone Number Field */}
          <div className="space-y-1">
            <label htmlFor="lead-input-phone" className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Phone Number <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Phone className="w-4 h-4" />
              </div>
              <input
                id="lead-input-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
                }}
                placeholder="e.g. +91 98765 43210"
                disabled={isSubmitting || submitSuccess}
                className={`w-full pl-10 pr-4 py-2.5 bg-white border rounded-xl text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  errors.phone
                    ? 'border-rose-400 focus:ring-rose-200 bg-rose-50/30'
                    : 'border-slate-300 focus:border-emerald-600 focus:ring-emerald-100'
                }`}
              />
            </div>
            {errors.phone && <p className="text-[11px] text-rose-600 font-medium">{errors.phone}</p>}
          </div>

          {/* Email Field */}
          <div className="space-y-1">
            <label htmlFor="lead-input-email" className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Email Address <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Mail className="w-4 h-4" />
              </div>
              <input
                id="lead-input-email"
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
                }}
                placeholder="e.g. ramesh@example.com"
                disabled={isSubmitting || submitSuccess}
                className={`w-full pl-10 pr-4 py-2.5 bg-white border rounded-xl text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  errors.email
                    ? 'border-rose-400 focus:ring-rose-200 bg-rose-50/30'
                    : 'border-slate-300 focus:border-emerald-600 focus:ring-emerald-100'
                }`}
              />
            </div>
            {errors.email && <p className="text-[11px] text-rose-600 font-medium">{errors.email}</p>}
          </div>

          {/* Privacy Note */}
          <div className="flex items-center space-x-2 text-[11px] text-slate-500 bg-slate-100/80 px-3 py-2 rounded-lg border border-slate-200">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
            <span>Details are kept strictly confidential for Andlay Estates client advisory.</span>
          </div>

          {/* Submit Action */}
          <div className="pt-2">
            <button
              type="submit"
              id="lead-modal-submit-btn"
              disabled={isSubmitting || submitSuccess}
              className={`w-full py-3 px-4 rounded-xl font-bold text-sm shadow-md transition-all flex items-center justify-center space-x-2 ${
                submitSuccess
                  ? 'bg-emerald-600 text-white'
                  : 'bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-slate-950 hover:shadow-lg active:scale-[0.99] cursor-pointer'
              }`}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving & Preparing PDF...</span>
                </>
              ) : submitSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-white" />
                  <span>Success! Downloading Report PDF...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 text-slate-950" />
                  <span>Submit & Download PDF</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
