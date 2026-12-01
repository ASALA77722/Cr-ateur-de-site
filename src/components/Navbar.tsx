import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronRight,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { usePlatform } from '../context/PlatformContext';

export const Navbar: React.FC = () => {
  const { user, logout } = usePlatform();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeSuiviUrl, setActiveSuiviUrl] = useState<string | null>(null);

  const isConfigurator = location.pathname.startsWith('/configurateur');

  useEffect(() => {
    setMobileOpen(false);
    try {
      setActiveSuiviUrl(localStorage.getItem('av_active_suivi'));
    } catch {
      setActiveSuiviUrl(null);
    }
  }, [location.pathname, location.hash]);

  const handleSectionLink = (sectionId: string) => {
    setMobileOpen(false);
    if (sectionId === 'accueil') {
      if (location.pathname === '/') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        navigate('/');
      }
      return;
    }

    if (location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    navigate(`/#${sectionId}`);
  };

  const navItems = [
    { id: 'accueil', label: 'Accueil' },
    { id: 'realisations', label: 'Nos réalisations' },
    { id: 'services', label: 'Nos services' },
    { id: 'methode', label: 'Notre méthode' },
    { id: 'tarifs', label: 'Nos tarifs' },
    { id: 'faq', label: 'FAQ' },
    { id: 'contact', label: 'Contact' },
  ];

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/[0.06] bg-[#06070B]/88 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[70px] flex items-center justify-between gap-4">
        <Link
          to="/"
          onClick={() => {
            setMobileOpen(false);
            if (location.pathname === '/') {
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          aria-label="Atelier Vecteur — Accueil"
          className="shrink-0"
        >
          <BrandMark compact={isConfigurator} />
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden xl:flex items-center gap-0.5" aria-label="Navigation principale">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSectionLink(item.id)}
              className="px-3 py-2 rounded-lg text-[13.5px] font-medium text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Medium Desktop Navigation (lg to xl) */}
        <nav className="hidden lg:flex xl:hidden items-center gap-0.5" aria-label="Navigation principale">
          {[
            { id: 'realisations', label: 'Réalisations' },
            { id: 'services', label: 'Services' },
            { id: 'methode', label: 'Méthode' },
            { id: 'tarifs', label: 'Tarifs' },
            { id: 'faq', label: 'FAQ' },
            { id: 'contact', label: 'Contact' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSectionLink(item.id)}
              className="px-2.5 py-2 rounded-lg text-[13px] font-medium text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Direct public product pages */}
        <div className="hidden xl:flex items-center gap-1">
          <Link to="/fonctionnalites" className="px-3 py-2 rounded-lg text-[13px] font-medium text-slate-300 hover:text-white hover:bg-white/[0.04]">Fonctionnalités</Link>
          <Link to="/tarifs" className="px-3 py-2 rounded-lg text-[13px] font-medium text-slate-300 hover:text-white hover:bg-white/[0.04]">Tarifs</Link>
        </div>

        {/* Desktop Right Actions */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          {activeSuiviUrl && !location.pathname.startsWith('/suivi/') && (
            <Link
              to={activeSuiviUrl}
              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 hover:bg-emerald-500/30 transition-colors"
            >
              Mon site en cours 👍/👎
            </Link>
          )}

          <Link
            to="/admin"
            className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors ${
              location.pathname.startsWith('/admin')
                ? 'bg-amber-500/15 text-amber-200 border-amber-400/30'
                : 'bg-white/[0.02] text-amber-300/90 border-white/10 hover:border-amber-400/35'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Espace Patron</span>
          </Link>

          <Link
            to={user ? '/espace-client' : '/connexion'}
            className={`px-3.5 py-2 rounded-lg text-[13.5px] font-medium flex items-center gap-2 transition-colors ${
              location.pathname.startsWith('/espace-client') ||
              location.pathname.startsWith('/connexion')
                ? 'bg-white/[0.08] text-white'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <User className="w-4 h-4 text-slate-400" />
            <span className="max-w-[130px] truncate">
              {user ? user.fullName : 'Espace client'}
            </span>
          </Link>

          <Link
            to="/configurateur"
            className={`px-4 py-2.5 rounded-xl text-[13.5px] font-semibold transition-all flex items-center gap-2 ${
              isConfigurator
                ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/35'
                : 'bg-white text-slate-950 hover:bg-slate-100 shadow-sm'
            }`}
          >
            <span>Créer mon site</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Mobile Controls */}
        <div className="flex items-center gap-2 lg:hidden">
          {user?.role === 'admin' && !location.pathname.startsWith('/admin') ? (
            <Link
              to="/admin"
              className="px-3 py-2 rounded-xl text-xs font-bold bg-amber-400 text-slate-950 inline-flex items-center gap-1"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Patron</span>
            </Link>
          ) : activeSuiviUrl && !location.pathname.startsWith('/suivi/') ? (
            <Link
              to={activeSuiviUrl}
              className="px-3 py-2 rounded-xl text-xs font-bold bg-emerald-500 text-slate-950 inline-flex items-center gap-1"
            >
              <span>Mon site 👍/👎</span>
            </Link>
          ) : (
            !isConfigurator &&
            !location.pathname.startsWith('/suivi/') &&
            !location.pathname.startsWith('/admin') && (
              <Link
                to="/configurateur"
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-slate-950 hover:bg-slate-100 transition-colors inline-flex items-center gap-1.5"
              >
                <span>Créer mon site</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="w-10 h-10 rounded-xl border border-white/10 bg-white/[0.03] text-slate-200 hover:text-white flex items-center justify-center cursor-pointer"
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Sheet */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-white/[0.08] bg-[#080A11]/98 backdrop-blur-2xl px-4 pt-4 pb-6 safe-bottom animate-fade-up">
          <div className="max-w-lg mx-auto space-y-4">
            <Link
              to="/configurateur"
              onClick={() => setMobileOpen(false)}
              className="w-full px-4 py-3.5 rounded-xl bg-white text-slate-950 font-semibold text-sm flex items-center justify-between shadow-sm"
            >
              <span>Créer mon site sur mesure</span>
              <ArrowRight className="w-4 h-4" />
            </Link>

            <nav className="divide-y divide-white/[0.06] rounded-2xl bg-white/[0.02] border border-white/[0.07] overflow-hidden" aria-label="Menu mobile">
              <Link to="/fonctionnalites" onClick={() => setMobileOpen(false)} className="w-full px-4 py-3.5 text-left text-[15px] font-medium text-slate-200 hover:text-white flex items-center justify-between">Fonctionnalités<ChevronRight className="w-4 h-4 text-slate-500" /></Link>
              <Link to="/tarifs" onClick={() => setMobileOpen(false)} className="w-full px-4 py-3.5 text-left text-[15px] font-medium text-slate-200 hover:text-white flex items-center justify-between">Tarifs<ChevronRight className="w-4 h-4 text-slate-500" /></Link>
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSectionLink(item.id)}
                  className="w-full px-4 py-3.5 text-left text-[15px] font-medium text-slate-200 hover:text-white hover:bg-white/[0.04] flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span>{item.label}</span>
                  <ChevronRight className="w-4 h-4 text-slate-500" />
                </button>
              ))}
            </nav>

            <div className="pt-1 flex flex-col gap-2">
              <Link
                to={user ? '/espace-client' : '/connexion'}
                onClick={() => setMobileOpen(false)}
                className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/[0.08] text-sm font-medium text-slate-200 flex items-center justify-between"
              >
                <span className="flex items-center gap-2.5">
                  <User className="w-4 h-4 text-indigo-400" />
                  <span>{user ? `Espace client (${user.fullName})` : 'Espace client'}</span>
                </span>
                <ChevronRight className="w-4 h-4 text-slate-500" />
              </Link>

              {activeSuiviUrl && (
                <Link
                  to={activeSuiviUrl}
                  onClick={() => setMobileOpen(false)}
                  className="w-full px-4 py-3 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-sm font-bold text-emerald-200 flex items-center justify-between"
                >
                  <span>Suivre ma demande / Mon site de test 👍/👎</span>
                  <ChevronRight className="w-4 h-4 text-emerald-300" />
                </Link>
              )}

              <Link
                to="/admin"
                onClick={() => setMobileOpen(false)}
                className="w-full px-4 py-3 rounded-xl bg-amber-500/12 border border-amber-400/30 text-sm font-bold text-amber-200 flex items-center justify-between"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-amber-400" />
                  <span>Espace Patron (Greg)</span>
                </span>
                <ChevronRight className="w-4 h-4 text-amber-400/70" />
              </Link>

              {user && (
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    setMobileOpen(false);
                    navigate('/');
                  }}
                  className="w-full px-4 py-2.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white flex items-center justify-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Se déconnecter</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
