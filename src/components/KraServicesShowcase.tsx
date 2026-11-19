import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Search,
  ShieldCheck,
  Clock,
  MapPin,
} from 'lucide-react';

export interface KraServiceItem {
  id: string;
  category: string;
  title: string;
  description: string;
  price: string;
  url: string;
  popular?: boolean;
}

export const WHATSAPP_NUMBER = '254707637143';
export const MWASH_SERVICES_URL = 'https://kraservices.mwashcyber.co.ke/';

export const MWASH_KRA_SERVICES: KraServiceItem[] = [
  {
    id: 'kra-pin-registration',
    category: 'KRA PIN & Registration',
    title: 'KRA PIN Registration',
    description:
      'Need to register for a KRA PIN? Mwash Cyber assists individuals and businesses with the KRA PIN registration process and helps you obtain your KRA PIN certificate.',
    price: 'KES 100',
    url: 'https://kraservices.mwashcyber.co.ke/kra-pin-registration',
    popular: true,
  },
  {
    id: 'kra-pin-retrieval',
    category: 'KRA PIN & Registration',
    title: 'KRA PIN Retrieval',
    description:
      'Lost your KRA PIN certificate or cannot find your KRA PIN details? Mwash Cyber can assist you with KRA PIN retrieval and certificate access.',
    price: 'KES 100',
    url: 'https://kraservices.mwashcyber.co.ke/kra-pin-retrieval',
  },
  {
    id: 'kra-email-change',
    category: 'KRA PIN & Registration',
    title: 'KRA Email Change',
    description:
      'Need to change the email address linked to your KRA iTax account? Mwash Cyber provides fast assistance with the KRA email change process.',
    price: 'KES 150',
    url: 'https://kraservices.mwashcyber.co.ke/kra-email-change',
  },
  {
    id: 'nil-returns-filing',
    category: 'KRA Returns & Filing',
    title: 'KRA Nil Returns Filing',
    description:
      'Need help filing your KRA nil returns? Mwash Cyber assists eligible taxpayers with filing nil returns through the applicable KRA process.',
    price: 'KES 100',
    url: 'https://kraservices.mwashcyber.co.ke/nil-returns-filing',
    popular: true,
  },
  {
    id: 'p9-returns',
    category: 'KRA Returns & Filing',
    title: 'P9 Return Assistance',
    description:
      'Have your P9 form and need help filing your KRA individual income tax return? Mwash Cyber assists you quickly and accurately.',
    price: 'KES 150',
    url: 'https://kraservices.mwashcyber.co.ke/p9-returns',
    popular: true,
  },
  {
    id: 'individual-kra-returns',
    category: 'KRA Returns & Filing',
    title: 'Individual KRA Returns',
    description:
      'Mwash Cyber assists individuals in Kenya with their annual KRA income tax return filing, including taxpayers with employment or other income.',
    price: 'KES 100',
    url: 'https://kraservices.mwashcyber.co.ke/individual-kra-returns',
  },
  {
    id: 'business-kra-returns',
    category: 'KRA Returns & Filing',
    title: 'Business KRA Returns',
    description:
      'Mwash Cyber assists business owners and self-employed taxpayers with the preparation and filing of applicable KRA business tax returns.',
    price: 'KES 300',
    url: 'https://kraservices.mwashcyber.co.ke/business-kra-returns',
  },
  {
    id: 'company-annual-return',
    category: 'Business & Compliance',
    title: 'Company Annual Tax Return',
    description:
      'Mwash Cyber provides assistance to companies that need help with their applicable annual tax return and compliance filing requirements.',
    price: 'KES 500',
    url: 'https://kraservices.mwashcyber.co.ke/company-annual-return',
  },
  {
    id: 'kra-tcc-application',
    category: 'KRA Compliance',
    title: 'KRA Tax Compliance Certificate',
    description:
      'Need your KRA Tax Compliance Certificate (TCC)? Mwash Cyber assists taxpayers with the TCC application process and helps check compliance issues.',
    price: 'KES 100',
    url: 'https://kraservices.mwashcyber.co.ke/kra-tcc-application',
    popular: true,
  },
  {
    id: 'kra-waiver-application',
    category: 'KRA Compliance',
    title: 'KRA Waiver Application',
    description:
      'If you have KRA penalties or interest and need to apply for a waiver, Mwash Cyber assists you with the applicable waiver application process.',
    price: 'KES 200',
    url: 'https://kraservices.mwashcyber.co.ke/kra-waiver-application',
  },
  {
    id: 'etims-onboarding',
    category: 'Business & Compliance',
    title: 'eTIMS Onboarding',
    description:
      'Need help getting started with eTIMS? Mwash Cyber assists businesses and taxpayers with eTIMS onboarding and the applicable registration process.',
    price: 'KES 200',
    url: 'https://kraservices.mwashcyber.co.ke/etims-onboarding',
  },
];

export function buildWhatsAppOrderUrl(service?: KraServiceItem): string {
  const message = service
    ? `Hello Mwash Cyber, I would like to order: ${service.title} (${service.price}). Please assist.`
    : 'Hello Mwash Cyber, I need assistance with KRA services.';
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

interface KraServicesShowcaseProps {
  compact?: boolean;
  onViewAll?: () => void;
}

export const KraServicesShowcase: React.FC<KraServicesShowcaseProps> = ({
  compact = false,
  onViewAll,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const categories = useMemo(
    () => [
      'All',
      'KRA PIN & Registration',
      'KRA Returns & Filing',
      'KRA Compliance',
      'Business & Compliance',
    ],
    []
  );

  const filteredServices = useMemo(() => {
    const base = compact ? MWASH_KRA_SERVICES.slice(0, 4) : MWASH_KRA_SERVICES;
    return base.filter((svc) => {
      if (!compact && selectedCategory !== 'All' && svc.category !== selectedCategory) {
        return false;
      }
      if (!compact && searchTerm.trim()) {
        const q = searchTerm.trim().toLowerCase();
        return (
          svc.title.toLowerCase().includes(q) ||
          svc.description.toLowerCase().includes(q) ||
          svc.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [compact, selectedCategory, searchTerm]);

  return (
    <section className="space-y-4">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 md:p-6 shadow-sm border border-slate-200 dark:border-slate-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 shrink-0">
              <Briefcase className="w-5 h-5" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 mb-0.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Mwash Cyber KRA e-Services Desk</span>
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
                {compact ? 'Need Help With KRA Services?' : 'All Mwash Cyber KRA Services'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Fast, reliable KRA PIN registration, tax returns, TCC, waivers &amp; eTIMS assistance — order directly on WhatsApp.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={buildWhatsAppOrderUrl()}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs shadow-sm transition-colors"
            >
              <MessageCircle className="w-4 h-4 fill-current" />
              <span>Chat on WhatsApp</span>
            </a>

            {compact && onViewAll ? (
              <button
                type="button"
                onClick={onViewAll}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#F6821F] hover:bg-[#E86C10] text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
              >
                <span>View All 11 Services</span>
              </button>
            ) : (
              <a
                href={MWASH_SERVICES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs transition-colors"
              >
                <span>kraservices.mwashcyber.co.ke</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Operating hours & location strip */}
        <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[#F6821F]" />
            <span>Mon – Sun: 8:00 AM – 9:30 PM EAT</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#F6821F]" />
            <span>Nairobi, Kenya (Serving Nationwide)</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            <span>Instant WhatsApp Support: +254 707 637 143</span>
          </span>
        </div>

        {/* Filters for Full Showcase */}
        {!compact && (
          <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#F6821F] text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64 shrink-0">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search KRA services..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-base sm:text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#F6821F]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Services Grid */}
      {filteredServices.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl p-8 text-center border border-slate-200 dark:border-slate-800 text-sm text-slate-500 dark:text-slate-400">
          No matching services found. Try clearing your search filter or chat directly with Mwash Cyber on WhatsApp.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {filteredServices.map((service) => (
            <article
              key={service.id}
              className="bg-white dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-slate-200 dark:border-slate-800 shadow-xs hover:border-[#F6821F]/60 transition-all flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <span className="inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-orange-50 dark:bg-orange-950/50 text-[#F6821F] border border-orange-200/60 dark:border-orange-900/50">
                    {service.category}
                  </span>
                  <span className="text-sm font-black text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                    {service.price}
                  </span>
                </div>

                <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {service.title}
                </h3>

                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {service.description}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <a
                  href={buildWhatsAppOrderUrl(service)}
                  target="_blank"
                  rel="noopener noreferrer"
                  id={`whatsapp-order-${service.id}`}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white font-bold text-xs shadow-xs transition-colors"
                >
                  <MessageCircle className="w-4 h-4 fill-current" />
                  <span>Order on WhatsApp</span>
                </a>

                <a
                  href={service.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs transition-colors"
                  title={`Learn more about ${service.title}`}
                >
                  <span>Info</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
