import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Flame, Globe, LayoutDashboard, LogIn, LogOut, Menu, RotateCcw, Sprout, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage, type LanguageCode } from '../context/LanguageContext';
import { api } from '../lib/api';

const navLinks = [
  { to: '/', label: 'Home', key: 'nav.home' },
  { to: '/marketplace', label: 'Marketplace', key: 'nav.marketplace' },
  { to: '/fire-hotspots', label: 'Fire Hotspots', key: 'nav.hotspots', icon: Flame },
  { to: '/impact', label: 'Impact', key: 'nav.impact' },
  { to: '/sdgs', label: 'SDGs', key: 'nav.sdgs', icon: Globe },
  { to: '/about', label: 'About', key: 'nav.about' },
];

export function Navbar() {
  const { user, logout } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const handleReset = async () => {
    if (!window.confirm('Reset all listings, bids, and transactions back to the initial 12 demo listings?')) {
      return;
    }
    setResetting(true);
    try {
      await api.resetDemoData();
      window.location.reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to reset demo data');
    } finally {
      setResetting(false);
    }
  };

  const dashboardPath = user?.role === 'farmer' ? '/farmer' : '/buyer';

  return (
    <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-[#F8FAF5]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#166534] text-white shadow-sm">
            <Sprout className="h-6 w-6 text-[#EAB308]" />
          </div>
          <div>
            <span className="block text-lg font-bold leading-tight tracking-tight text-[#166534]">
              AgroCycle
            </span>
            <span className="block text-[11px] font-medium text-slate-600">
              {t('nav.tagline')}
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive
                    ? 'bg-[#DCFCE7] text-[#166534]'
                    : 'text-slate-700 hover:bg-emerald-50 hover:text-[#166534]'
                }`
              }
            >
              {item.icon && <item.icon className="h-4 w-4" />}
              {item.key ? t(item.key) : item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {/* Language Toggle: EN / HI / PA */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-bold">
            {(
              [
                { code: 'en', label: 'EN' },
                { code: 'hi', label: 'हिं' },
                { code: 'pa', label: 'ਪੰ' },
                { code: 'kn', label: 'ಕ' },
              ] as Array<{ code: LanguageCode; label: string }>
            ).map((opt) => (
              <button
                key={opt.code}
                type="button"
                onClick={() => setLang(opt.code)}
                className={`rounded-md px-2 py-1 transition ${
                  lang === opt.code ? 'bg-[#166534] text-white' : 'text-slate-600 hover:bg-emerald-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleReset}
            disabled={resetting}
            title="Reset Demo Data"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-[#166534]/40 hover:text-[#166534] disabled:opacity-50"
          >
            <RotateCcw className={`h-3.5 w-3.5 ${resetting ? 'animate-spin' : ''}`} />
            {t('nav.resetDemo')}
          </button>

          {user ? (
            <>
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#DCFCE7] px-3 py-2 text-sm font-semibold text-[#166534] hover:bg-emerald-200/70"
              >
                <LayoutDashboard className="h-4 w-4" />
                {user.role === 'farmer' ? t('nav.farmerHub') : t('nav.buyerHub')}
              </Link>
              <button
                type="button"
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-4 w-4" />
                {t('nav.logout')}
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#166534] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-900"
            >
              <LogIn className="h-4 w-4 text-[#EAB308]" />
              {t('nav.login')}
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="rounded-lg p-2 text-slate-700 hover:bg-emerald-50 md:hidden"
          aria-label="Toggle menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-emerald-900/10 bg-white px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-[#DCFCE7] text-[#166534]' : 'text-slate-700'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-2">
              {user ? (
                <>
                  <Link
                    to={dashboardPath}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg bg-[#DCFCE7] px-3 py-2 text-center text-sm font-semibold text-[#166534]"
                  >
                    {user.role === 'farmer' ? 'Farmer Dashboard' : 'Buyer Dashboard'}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                      navigate('/');
                    }}
                    className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700"
                  >
                    Logout ({user.name})
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg bg-[#166534] px-3 py-2 text-center text-sm font-semibold text-white"
                >
                  Login / Demo Accounts
                </Link>
              )}
              <button
                type="button"
                onClick={handleReset}
                disabled={resetting}
                className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600"
              >
                Reset Demo Data
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
