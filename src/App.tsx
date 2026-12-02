import React, { useState } from 'react';
import { Header } from './components/Header';
import { NavigationTabs, TabType } from './components/NavigationTabs';
import { LTCGCalculator } from './components/LTCGCalculator';
import { FutureValueCalculator } from './components/FutureValueCalculator';
import { XIRRCalculator } from './components/XIRRCalculator';
import { EMICalculator } from './components/EMICalculator';
import { ComingSoonSection } from './components/ComingSoonSection';
import { AdminLeadsModal } from './components/AdminLeadsModal';
import { Phone, Mail, MapPin, Building, FileSpreadsheet, Lock } from 'lucide-react';

export function App() {
  const [activeTab, setActiveTab] = useState<TabType>('ltgc');
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 flex flex-col font-sans selection:bg-amber-100 selection:text-amber-900">
      {/* Header Bar */}
      <Header />

      {/* 5-Section Navigation Bar */}
      <NavigationTabs activeTab={activeTab} setActiveTab={setActiveTab} />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {activeTab === 'ltgc' && <LTCGCalculator />}
        {activeTab === 'fv' && <FutureValueCalculator />}
        {activeTab === 'xirr' && <XIRRCalculator />}
        {activeTab === 'npv' && <ComingSoonSection tabType="npv" onSwitchTab={setActiveTab} />}
        {activeTab === 'emi' && <EMICalculator />}
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 border-t border-slate-800 mt-12 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-3">
            <div className="p-2.5 rounded-xl inline-block shadow-xs">
              <img
                src="https://andlayestates.com/assets/images/aepl-logo-white-sm.webp"
                alt="Andlay Estates"
                className="h-16 w-16 object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <span className="font-bold text-white tracking-wide font-serif text-sm block">
                ANDLAY ESTATES
              </span>
              <p className="text-xs text-slate-400 leading-relaxed mt-1">
                Premier real estate consulting & financial analytics advisory. Providing comprehensive financial decision tools for property buyers, sellers, and investors across India.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase text-slate-200 tracking-wider">Financial Tools Suite</h4>
            <ul className="text-xs space-y-1.5 text-slate-400">
              <li>• Long Capital Gains Tax Planner (Old vs New)</li>
              <li>• Investment Future Value Compounding</li>
              <li>• XIRR Performance & Return Analyzer</li>
              <li>• Net Present Value (NPV) Decision Tool</li>
              <li>• Equated Monthly Installment (EMI) Calculator</li>
            </ul>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-bold uppercase text-slate-200 tracking-wider">Direct Advisory Contact</h4>
            <div className="text-xs space-y-2 text-slate-300">
              <a href="tel:+919910053944" className="flex items-center space-x-2 hover:text-amber-400 transition-colors">
                <Phone className="w-4 h-4 text-emerald-500" />
                <span>+91 99100 53944</span>
              </a>
              <div className="flex items-start space-x-2 text-slate-400">
                <MapPin className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                <span>Andlay Estates, New Delhi & Gurgaon NCR, India</span>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-slate-800 flex flex-col sm:flex-row justify-between items-center text-[11px] text-slate-500 gap-2">
          <p>© {new Date().getFullYear()} Andlay Estates. All rights reserved.</p>
          <div className="flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setIsAdminModalOpen(true)}
              className="text-emerald-400 hover:text-emerald-300 transition-colors flex items-center space-x-1.5 cursor-pointer group"
              title="Protected Advisor Portal: Login with Google or Advisor Passcode to access Leads CRM and Mass Mailing"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400 group-hover:scale-110 transition-transform" />
              <span>Server Leads & Mass Mailing</span>
              <span className="inline-flex items-center text-[9px] bg-emerald-950/90 text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-500/30 font-medium">
                <Lock className="w-2.5 h-2.5 mr-0.5 text-amber-400" />
                Login
              </span>
            </button>
            <span>•</span>
            <p>Designed and built for real estate financial planning and capital gains tax analysis.</p>
          </div>
        </div>
      </footer>

      {/* Admin Leads & Firestore Database Audit Modal */}
      <AdminLeadsModal
        isOpen={isAdminModalOpen}
        onClose={() => setIsAdminModalOpen(false)}
      />
    </div>
  );
}

export default App;
