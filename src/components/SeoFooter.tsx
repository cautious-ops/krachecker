import React from 'react';
import { Shield, CheckCircle2, HelpCircle, Building, Heart, Github } from 'lucide-react';

export const SeoFooter: React.FC = () => {
  return (
    <footer className="mt-12 space-y-8 text-xs text-slate-600 dark:text-slate-400">
      {/* Knowledge Base Card */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 md:p-8 shadow-sm border border-slate-200 dark:border-slate-800 space-y-6">
        <div>
          <h2 className="text-lg md:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#F6821F]" />
            Kenya Revenue Authority (KRA) PIN Verification & Tax Compliance Guide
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
            <CheckCircle2 className="w-4 h-4 text-[#F6821F] mb-1.5" />
            <h3 className="font-bold text-slate-900 dark:text-white text-xs mb-1">Tax Service Area (TSO)</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Identify the Domestic Taxes Department (DTD) physical tax station assigned to any taxpayer record.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-orange-50/40 dark:bg-slate-800/60 border border-orange-100 dark:border-slate-700">
            <CheckCircle2 className="w-4 h-4 text-[#F6821F] mb-1.5" />
            <h3 className="font-bold text-slate-900 dark:text-white text-xs mb-1">Bulk Excel Processing</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Process hundreds of IDs simultaneously with live streaming progress and 1-click UTF-8 CSV/Excel export.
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
                What format does a valid KRA PIN follow?
              </strong>
              <p className="text-slate-600 dark:text-slate-400">
                A valid Kenyan individual PIN starts with <strong>A</strong> followed by 9 digits and ends with a check letter (e.g. <code>A012345678Z</code>). Non-individual entities (companies, partnerships, NGOs) start with <strong>P</strong> (e.g. <code>P051234567M</code>).
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
              <strong className="text-slate-900 dark:text-white block mb-1">
                Why is KRA PIN verification necessary before vendor payments?
              </strong>
              <p className="text-slate-600 dark:text-slate-400">
                Under Kenyan Tax Law, withholding agents must verify that suppliers have active PINs and valid VAT obligations before deducting withholding tax (WHT) or claiming input VAT on the iTax system.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
              <strong className="text-slate-900 dark:text-white block mb-1">
                Can I deploy this tool to Vercel or my own server?
              </strong>
              <p className="text-slate-600 dark:text-slate-400">
                Yes! OpenKRA is 100% open-source under the MIT license. You can fork it, deploy it to Vercel with zero config, or host it on Docker, Cloud Run, or any Node.js VPS.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-slate-800">
              <strong className="text-slate-900 dark:text-white block mb-1">
                How does the Sandbox mode work?
              </strong>
              <p className="text-slate-600 dark:text-slate-400">
                The built-in deterministic sandbox engine mimics KRA response schemas, returning consistent names, stations, and PINs without requiring live credentials—ideal for prototyping and offline testing.
              </p>
            </div>
          </div>
        </div>

        {/* Open Source Banner */}
        <div className="p-4 rounded-xl bg-gradient-to-r from-slate-900 to-slate-800 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Building className="w-5 h-5 text-[#F6821F] shrink-0" />
            <div>
              <div className="font-bold text-xs">Open Source Kenya eServices Initiative</div>
              <div className="text-[11px] text-slate-300">
                Built with precision in TypeScript, React 19, and Tailwind CSS.
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="https://github.com"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
            >
              <Github className="w-3.5 h-3.5" />
              <span>Star on GitHub</span>
            </a>
          </div>
        </div>
      </div>

      {/* Copyright & Disclaimer */}
      <div className="text-center text-[11px] text-slate-400 pb-8">
        <p>
          OpenKRA is an open-source community tool. KRA and iTax are trademarks of the Kenya Revenue Authority.
        </p>
        <p className="mt-1 flex items-center justify-center gap-1">
          <span>Crafted with</span>
          <Heart className="w-3 h-3 text-red-500 fill-current inline" />
          <span>for Kenyan businesses, developers & cyber cafe professionals.</span>
        </p>
      </div>
    </footer>
  );
};
