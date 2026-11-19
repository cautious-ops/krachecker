import React from 'react';
import { Shield, CheckCircle2, HelpCircle, PackageCheck, Heart, CreditCard } from 'lucide-react';

interface SeoFooterProps {
  onOpenClone?: () => void;
  siteLicensePriceKes?: number;
}

export const SeoFooter: React.FC<SeoFooterProps> = ({
  onOpenClone,
  siteLicensePriceKes = 5000,
}) => {
  return (
    <footer className="mt-12 space-y-8 text-xs text-slate-600 dark:text-slate-400">
      {/* Knowledge Base Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 md:p-8 shadow-sm border border-slate-200 dark:border-slate-800 space-y-6">
        <div>
          <h2 className="text-lg md:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#F6821F]" />
            Kenya Revenue Authority (KRA) PIN Checker &amp; Compliance Guide
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            A <strong>KRA Personal Identification Number (PIN)</strong> is an 11-character alphanumeric code issued by the Kenya Revenue Authority (KRA) for identifying individuals, businesses, and government entities for tax operations, payroll withholding (PAYE), Value Added Tax (VAT), and financial transactions in Kenya.
          </p>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 pt-2">
          <div className="p-4 rounded-xl bg-orange-50/40 dark:bg-slate-800/60 border border-orange-100 dark:border-slate-700">
            <CheckCircle2 className="w-4 h-4 text-[#F6821F] mb-1.5" />
            <h3 className="font-bold text-slate-900 dark:text-white text-xs mb-1">Instant ID to PIN</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Retrieve registered KRA PIN using Kenyan National ID, Alien ID, or company registration numbers.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-orange-50/40 dark:bg-slate-800/60 border border-orange-100 dark:border-slate-700">
            <CheckCircle2 className="w-4 h-4 text-[#F6821F] mb-1.5" />
            <h3 className="font-bold text-slate-900 dark:text-white text-xs mb-1">Tax Obligation Check</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Verify if an individual or vendor is registered for PAYE, VAT, Individual Income Tax, or Turnover Tax (TOT).
            </p>
          </div>

          <div className="p-4 rounded-xl bg-orange-50/40 dark:bg-slate-800/60 border border-orange-100 dark:border-slate-700">
            <CreditCard className="w-4 h-4 text-[#0BA4DB] mb-1.5" />
            <h3 className="font-bold text-slate-900 dark:text-white text-xs mb-1">10 Free + KSh 10/Check</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Sign in with Auth0 for 10 free checks, or pay KSh 10 per check directly via Paystack (M-Pesa &amp; Cards).
            </p>
          </div>

          <div className="p-4 rounded-xl bg-orange-50/40 dark:bg-slate-800/60 border border-orange-100 dark:border-slate-700">
            <CheckCircle2 className="w-4 h-4 text-[#F6821F] mb-1.5" />
            <h3 className="font-bold text-slate-900 dark:text-white text-xs mb-1">Bulk Excel Processing</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Process multiple IDs with live streaming progress and 1-click UTF-8 CSV/Excel export.
            </p>
          </div>
        </div>

        {/* FAQs */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-[#F6821F]" />
            Frequently Asked Questions
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
              <strong className="text-slate-900 dark:text-white block mb-1">
                How does checking &amp; pricing work?
              </strong>
              <p className="text-slate-600 dark:text-slate-400">
                Sign in with Auth0 to receive <strong>10 free checks</strong>. After your 10 free checks are used, extra checks are <strong>KSh 10 per check</strong> via Paystack. Users who prefer not to sign in can pay KSh 10 per check directly.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
              <strong className="text-slate-900 dark:text-white block mb-1">
                What format does a valid KRA PIN follow?
              </strong>
              <p className="text-slate-600 dark:text-slate-400">
                A valid Kenyan individual PIN starts with <strong>A</strong> followed by 9 digits and ends with a check letter (e.g. <code>A012345678Z</code>). Non-individual entities (companies, NGOs) start with <strong>P</strong>.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
              <strong className="text-slate-900 dark:text-white block mb-1">
                Why is KRA PIN verification necessary before vendor payments?
              </strong>
              <p className="text-slate-600 dark:text-slate-400">
                Under Kenyan Tax Law, withholding agents must verify that suppliers have active PINs and valid VAT obligations before deducting withholding tax (WHT) or claiming input VAT on iTax.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
              <strong className="text-slate-900 dark:text-white block mb-1">
                Can I clone KRA PIN Checker for my own cyber or business?
              </strong>
              <p className="text-slate-600 dark:text-slate-400">
                Yes! You can purchase a commercial clone license for KSh {siteLicensePriceKes.toLocaleString()} via Paystack, plug in your own Auth0 &amp; Paystack keys during initial setup, and deploy on your custom domain.
              </p>
            </div>
          </div>
        </div>

        {/* Commercial Clone Banner */}
        <div className="p-4 rounded-xl bg-gradient-to-r from-slate-900 to-slate-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <PackageCheck className="w-5 h-5 text-[#F6821F] shrink-0" />
            <div>
              <div className="font-bold text-xs">Clone KRA PIN Checker for Your Own Business</div>
              <div className="text-[11px] text-slate-300">
                Includes Auth0 10-free-check metering, Paystack KSh 10/check checkout, and saved KRA gateway setup.
              </div>
            </div>
          </div>

          {onOpenClone && (
            <button
              type="button"
              onClick={onOpenClone}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#F6821F] hover:bg-[#E86C10] text-xs font-bold transition-colors cursor-pointer shrink-0"
            >
              <PackageCheck className="w-3.5 h-3.5" />
              <span>Clone Site • KSh {siteLicensePriceKes.toLocaleString()}</span>
            </button>
          )}
        </div>
      </div>

      {/* Copyright & Disclaimer */}
      <div className="text-center text-[11px] text-slate-400 pb-8">
        <p>
          KRA PIN Checker • KRA and iTax are trademarks of the Kenya Revenue Authority.
        </p>
        <p className="mt-1 flex items-center justify-center gap-1">
          <span>Built with</span>
          <Heart className="w-3 h-3 text-red-500 fill-current inline" />
          <span>for Kenyan businesses, developers &amp; cyber cafe professionals.</span>
        </p>
      </div>
    </footer>
  );
};
