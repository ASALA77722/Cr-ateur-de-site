import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Layers,
  Menu,
  ShieldCheck,
  Sparkles,
  User,
  X,
  ArrowUpRight,
  LogOut,
} from 'lucide-react';
import { BrandMark } from './BrandMark';
import { usePlatform } from '../context/PlatformContext';

export const Navbar: React.FC = () => {
  const { user, logout } = usePlatform();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isConfigurator = location.pathname.startsWith('/configurateur');

  const handleSectionLink = (sectionId: string) => {
    setMobileOpen(false);
    if (location.pathname === '/') {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    navigate(`/#${sectionId}`);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/[0.07] bg-[#07080D]/85 backdrop-blur-xl">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-4">
        <Link to="/" onClick={() => setMobileOpen(false)} aria-label="Retour à l’accueil">
          <BrandMark compact={isConfigurator} />
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Navigation principale">
          <button
            type="button"
            onClick={() => handleSectionLink('avantages')}
            className="px-3.5 py-2 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            Pourquoi nous
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('services')}
            className="px-3.5 py-2 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            Services
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('realisations')}
            className="px-3.5 py-2 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            Réalisations
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('tarifs')}
            className="px-3.5 py-2 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            Tarifs
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('faq')}
            className="px-3.5 py-2 rounded-lg text-sm text-slate-300 hover:text-white hover:bg-white/[0.04] transition-colors cursor-pointer"
          >
            FAQ
          </button>
          <Link
            to="/configurateur"
            className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
              isConfigurator
                ? 'text-indigo-300 bg-indigo-500/15 border border-indigo-500/30'
                : 'text-slate-200 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <Layers className="w-4 h-4 text-indigo-400" />
            Configurateur
          </Link>
        </nav>

        {/* Desktop Actions */}
        <div className="hidden md:flex items-center gap-2.5">
          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className={`px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                location.pathname.startsWith('/admin')
                  ? 'bg-amber-500/15 text-amber-200 border-amber-400/30'
                  : 'bg-white/[0.03] text-amber-300/90 border-white/10 hover:border-amber-400/40'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Administration
            </Link>
          )}

          {user ? (
            <Link
              to="/espace-client"
              className={`px-3.5 py-2 rounded-lg text-sm font-medium flex items-center gap-2 border transition-colors ${
                location.pathname.startsWith('/espace-client')
                  ? 'bg-white/10 text-white border-white/20'
                  : 'bg-white/[0.03] text-slate-200 border-white/10 hover:bg-white/[0.07]'
              }`}
            >
              <User className="w-4 h-4 text-indigo-400" />
              <span className="max-w-[140px] truncate">{user.fullName}</span>
            </Link>
          ) : (
            <Link
              to="/connexion"
              className="px-3.5 py-2 rounded-lg text-sm text-slate-300 hover:text-white border border-transparent hover:border-white/10 transition-colors flex items-center gap-1.5"
            >
              <User className="w-4 h-4 text-slate-400" />
              Espace client
            </Link>
          )}

          {!isConfigurator && (
            <Link
              to="/configurateur"
              className="px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-cyan-500 shadow-lg shadow-indigo-600/25 transition-all flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Créer mon site</span>
            </Link>
          )}
        </div>

        {/* Mobile / iPhone Controls */}
        <div className="flex items-center gap-2 md:hidden">
          {!isConfigurator && (
            <Link
              to="/configurateur"
              className="px-3 py-2 rounded-lg text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 flex items-center gap-1.5 shadow-md shadow-indigo-600/25"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Créer</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="p-2 rounded-lg border border-white/10 bg-white/[0.03] text-slate-200 hover:text-white"
            aria-label={mobileOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/10 bg-[#0A0D16]/98 backdrop-blur-2xl px-4 pt-3 pb-6 space-y-2 safe-bottom">
          <div className="grid grid-cols-2 gap-2 pb-2">
            <Link
              to="/configurateur"
              onClick={() => setMobileOpen(false)}
              className="col-span-2 flex items-center justify-between px-4 py-3 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 text-white font-semibold text-sm shadow-lg"
            >
              <span className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" />
                Créer mon site sur mesure
              </span>
              <ArrowUpRight className="w-4 h-4" />
            </Link>

            {user ? (
              <Link
                to="/espace-client"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
              >
                <User className="w-4 h-4 text-indigo-400 shrink-0" />
                <span className="truncate">Mon espace</span>
              </Link>
            ) : (
              <Link
                to="/connexion"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.05] border border-white/10 text-sm text-white"
              >
                <User className="w-4 h-4 text-indigo-400" />
                <span>Connexion</span>
              </Link>
            )}

            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-sm text-slate-200"
            >
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Admin</span>
            </Link>
          </div>

          <div className="border-t border-white/10 pt-2 flex flex-col">
            <button
              type="button"
              onClick={() => handleSectionLink('avantages')}
              className="text-left px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-white/5 hover:text-white"
            >
              Pourquoi un site sur mesure
            </button>
            <button
              type="button"
              onClick={() => handleSectionLink('services')}
              className="text-left px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-white/5 hover:text-white"
            >
              Nos services
            </button>
            <button
              type="button"
              onClick={() => handleSectionLink('realisations')}
              className="text-left px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-white/5 hover:text-white"
            >
              Exemples de réalisations
            </button>
            <button
              type="button"
              onClick={() => handleSectionLink('etapes')}
              className="text-left px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-white/5 hover:text-white"
            >
              Étapes de commande
            </button>
            <button
              type="button"
              onClick={() => handleSectionLink('tarifs')}
              className="text-left px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-white/5 hover:text-white"
            >
              Tarifs & formules
            </button>
            <button
              type="button"
              onClick={() => handleSectionLink('faq')}
              className="text-left px-3 py-2.5 rounded-lg text-sm text-slate-300 hover:bg-white/5 hover:text-white"
            >
              Questions fréquentes (FAQ)
            </button>
          </div>

          {user && (
            <div className="border-t border-white/10 pt-2">
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  logout();
                }}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-xs text-rose-300 bg-rose-500/10 border border-rose-500/20"
              >
                <LogOut className="w-3.5 h-3.5" />
                Se déconnecter ({user.email})
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
