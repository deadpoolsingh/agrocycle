import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Flame, ShieldAlert, Sprout } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export function AboutPage() {
  const { t } = useLanguage();

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-[#166534] p-8 text-white sm:p-12">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#EAB308]">
          <Sprout className="h-5 w-5" />
          {t('about.badge')}
        </div>
        <h1 className="mt-3 text-3xl font-bold sm:text-4xl">{t('about.title')}</h1>
        <p className="mt-4 max-w-3xl text-base leading-relaxed text-emerald-100">{t('about.lead')}</p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <Flame className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">{t('about.whyTitle')}</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{t('about.whyBody')}</p>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 shadow-sm">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCFCE7] text-[#166534]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">{t('about.trustTitle')}</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-600">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
              <span>
                <strong>{t('about.trust1Title')}</strong> {t('about.trust1Body')}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
              <span>
                <strong>{t('about.trust2Title')}</strong> {t('about.trust2Body')}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
              <span>
                <strong>{t('about.trust3Title')}</strong> {t('about.trust3Body')}
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap gap-4">
        <Link
          to="/marketplace"
          className="inline-flex items-center gap-2 rounded-xl bg-[#166534] px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-900"
        >
          {t('about.ctaMarket')}
          <ArrowRight className="h-4 w-4 text-[#EAB308]" />
        </Link>
        <Link
          to="/impact"
          className="inline-flex items-center gap-2 rounded-xl border border-emerald-900/20 bg-white px-5 py-3 text-sm font-semibold text-[#166534] hover:bg-[#DCFCE7]/50"
        >
          {t('about.ctaImpact')}
        </Link>
      </div>
    </div>
  );
}
