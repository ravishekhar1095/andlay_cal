import React from 'react';
import { Phone, MessageCircle } from 'lucide-react';

interface HeaderProps {
  onOpenAdmin?: () => void;
}

export const Header: React.FC<HeaderProps> = () => {
  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-50 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand Logo */}
        <div className="flex items-center space-x-3">
          <img
            src="https://andlayestates.com/assets/images/aepl-logo-h.webp"
            alt="Andlay Estates"
            className="h-8 sm:h-11 w-auto object-contain max-w-[170px] sm:max-w-[260px]"
            referrerPolicy="no-referrer"
          />
          <div className="hidden md:block pl-2 border-l border-slate-200">
            <span className="bg-amber-100 text-amber-900 text-[10px] font-semibold px-2 py-0.5 rounded-full border border-amber-200 uppercase tracking-wider">
              Advisory
            </span>
            <p className="text-[11px] text-slate-500 font-medium mt-0.5">Real Estate Advisory & Financial Suite</p>
          </div>
        </div>

        {/* Contact info & Action Buttons (WhatsApp, Phone) */}
        <div className="flex items-center space-x-1 sm:space-x-3">
          {/* WhatsApp Action */}
          <a
            id="header-whatsapp-link"
            href="https://wa.me/919910053944"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Send WhatsApp message to +91 9910053944"
            title="Chat on WhatsApp (+91 9910053944)"
            className="flex items-center space-x-1.5 p-2 text-[#25D366] hover:text-[#1ebe5d] transition-transform active:scale-90 cursor-pointer"
          >
            <MessageCircle className="w-6 h-6 sm:w-6 sm:h-6 shrink-0" strokeWidth={2.2} />
            <span className="hidden sm:inline text-xs sm:text-sm font-semibold text-slate-700 hover:text-emerald-800">
              WhatsApp us
            </span>
          </a>

          {/* Phone Call Action */}
          <a
            id="header-phone-link"
            href="tel:+919910053944"
            aria-label="Call +91 9910053944"
            title="Call +91 99100 53944"
            className="flex items-center space-x-1.5 p-2 text-emerald-800 hover:text-emerald-950 transition-transform active:scale-90 cursor-pointer"
          >
            <Phone className="w-6 h-6 sm:w-6 sm:h-6 shrink-0" strokeWidth={2.2} />
            <span className="hidden sm:inline text-xs sm:text-sm font-semibold text-slate-700 hover:text-emerald-800">
              +91 99100 53944
            </span>
          </a>
        </div>
      </div>
    </header>
  );
};

