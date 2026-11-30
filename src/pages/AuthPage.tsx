import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, Lock, Mail, ShieldCheck, User, Building2, Phone } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../lib/api';
import type { UserProfile } from '../../shared/types';

export const AuthPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, setUser, showToast } = usePlatform();

  const initialMode = location.pathname === '/inscription' ? 'register' : 'login';
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  // Quick passwordless tracking recovery
  const [recoverEmail, setRecoverEmail] = useState('');
  const [recoverHint, setRecoverHint] = useState('');
  const [recovering, setRecovering] = useState(false);

  const handleRecoverSuivi = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecovering(true);
    try {
      const res = await apiRequest<{ trackingUrl: string }>('/api/public/recover-suivi', {
        method: 'POST',
        body: JSON.stringify({ email: recoverEmail, hint: recoverHint }),
      });
      try {
        localStorage.setItem('av_active_suivi', res.trackingUrl);
      } catch {
        // ignore
      }
      showToast('Projet retrouvé ! Ouverture de votre suivi...', 'success');
      navigate(res.trackingUrl);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Demande introuvable.', 'error');
    } finally {
      setRecovering(false);
    }
  };

  useEffect(() => {
    setMode(location.pathname === '/inscription' ? 'register' : 'login');
  }, [location.pathname]);

  useEffect(() => {
    if (user) {
      navigate(user.role === 'admin' ? '/admin' : '/espace-client', { replace: true });
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (mode === 'register') {
        const res = await apiRequest<{ user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({ email, password, fullName, companyName, phone }),
        });
        setUser(res.user);
        showToast('Bienvenue ! Votre espace client a été créé.', 'success');
        navigate('/espace-client');
      } else {
        const res = await apiRequest<{ user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setUser(res.user);
        showToast(`Bon retour, ${res.user.fullName}.`, 'success');
        navigate(res.user.role === 'admin' ? '/admin' : '/espace-client');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur d’authentification.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-[calc(100dvh-72px)] flex flex-col items-center justify-center gap-5 px-4 py-12 bg-architectural-grid">
      {/* 1. RETROUVER MON PROJET SANS MOT DE PASSE */}
      <form
        onSubmit={handleRecoverSuivi}
        className="max-w-md w-full rounded-3xl bg-[#0C0F1A] border border-emerald-400/35 p-6 sm:p-7 shadow-2xl space-y-4"
      >
        <div className="space-y-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            Accès rapide client (sans mot de passe)
          </span>
          <h2 className="font-display text-lg sm:text-xl font-bold text-white">
            Retrouver le suivi de mon site 👍/👎
          </h2>
          <p className="text-xs text-slate-400">
            Vous avez déjà envoyé une demande ? Entrez simplement votre e-mail et le nom de votre
            projet (ou référence CMD-...) :
          </p>
        </div>

        <div className="space-y-2.5">
          <input
            type="email"
            required
            value={recoverEmail}
            onChange={(e) => setRecoverEmail(e.target.value)}
            placeholder="Votre e-mail utilisé lors de la demande"
            className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white"
          />
          <input
            type="text"
            required
            value={recoverHint}
            onChange={(e) => setRecoverHint(e.target.value)}
            placeholder="Nom d’entreprise, téléphone ou référence CMD-..."
            className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white"
          />
        </div>

        <button
          type="submit"
          disabled={recovering}
          className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          {recovering && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Ouvrir le suivi de mon site</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </form>

      {/* 2. COMPTE CLIENT CLASSIQUE */}
      <div className="max-w-md w-full rounded-3xl bg-[#0C0F1A] border border-white/12 p-7 sm:p-9 shadow-2xl space-y-6">
        <div className="space-y-2 text-center">
          <span className="inline-flex items-center gap-1.5 text-xs font-mono-tech uppercase tracking-wider text-indigo-400">
            <Lock className="w-3.5 h-3.5" />
            Accès sécurisé
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            {mode === 'login' ? 'Connexion à votre espace' : 'Créer votre espace client'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            {mode === 'login'
              ? 'Retrouvez vos configurations sauvegardées, vos devis et le suivi de votre site.'
              : 'Sauvegardez vos projets sur mesure, demandez vos devis et suivez leur réalisation.'}
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#070911] border border-white/10 text-xs font-semibold">
          <button
            type="button"
            onClick={() => navigate('/connexion')}
            className={`py-2.5 rounded-lg transition-colors cursor-pointer ${
              mode === 'login' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Connexion
          </button>
          <button
            type="button"
            onClick={() => navigate('/inscription')}
            className={`py-2.5 rounded-lg transition-colors cursor-pointer ${
              mode === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            Créer un compte
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Nom complet *
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Claire Moreau"
                    className="w-full rounded-xl bg-[#080A12] border border-white/15 pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Entreprise
                  </label>
                  <div className="relative">
                    <Building2 className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="Optionnel"
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Téléphone
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-3" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Optionnel"
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Adresse e-mail *
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="vous@entreprise.fr"
                className="w-full rounded-xl bg-[#080A12] border border-white/15 pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Mot de passe {mode === 'register' ? '(minimum 8 caractères) *' : '*'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
              <input
                type="password"
                required
                minLength={mode === 'register' ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-[#080A12] border border-white/15 pl-10 pr-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-cyan-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 cursor-pointer"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            <span>{mode === 'login' ? 'Se connecter' : 'Créer mon compte client'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs text-slate-400">
          <Link to="/configurateur" className="hover:text-white transition-colors">
            ← Retour au configurateur
          </Link>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1 hover:text-amber-300 transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
            Accès administrateur
          </Link>
        </div>
      </div>
    </div>
  );
};
