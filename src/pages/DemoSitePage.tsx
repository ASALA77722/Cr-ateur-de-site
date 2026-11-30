import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import type { DemoSiteRecord, DesignTemplate } from '../../shared/types';
import { LiveSitePreview } from '../components/preview/LiveSitePreview';
import { apiRequest } from '../lib/api';

interface DemoApiResponse {
  demo: DemoSiteRecord & { isExpired: boolean; trackingToken?: string };
  designs: DesignTemplate[];
}

function formatCountdown(totalSec: number): string {
  if (totalSec <= 0) return '00h 00m 00s';
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}j ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  }
  return `${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
}

export const DemoSitePage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState<string | null>(null);
  const [data, setData] = useState<DemoApiResponse | null>(null);
  const [remainingSec, setRemainingSec] = useState<number>(0);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await apiRequest<DemoApiResponse>(`/api/demo/${encodeURIComponent(slug || '')}`);
        if (!active) return;
        setData(res);
        const diff = Math.max(0, Math.floor((Date.parse(res.demo.expiresAt) - Date.now()) / 1000));
        setRemainingSec(diff);
      } catch (err) {
        if (!active) return;
        setNotFoundError(
          err instanceof Error ? err.message : 'Ce lien de démonstration est introuvable.'
        );
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!data || data.demo.status !== 'active' || data.demo.isExpired) return;
    const timer = window.setInterval(() => {
      const diff = Math.max(0, Math.floor((Date.parse(data.demo.expiresAt) - Date.now()) / 1000));
      setRemainingSec(diff);
      if (diff <= 0) {
        setData((prev) =>
          prev
            ? {
                ...prev,
                demo: { ...prev.demo, status: 'expired', isExpired: true, configSnapshot: null as never },
              }
            : null
        );
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [data]);

  if (loading) {
    return (
      <div className="min-h-dvh bg-[#06080F] flex flex-col items-center justify-center gap-3 text-white">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
        <span className="text-xs font-mono-tech text-slate-400">
          Chargement de votre site de préproduction...
        </span>
      </div>
    );
  }

  if (notFoundError || !data) {
    return (
      <div className="min-h-dvh bg-[#06080F] flex items-center justify-center p-4 text-white">
        <div className="max-w-md w-full rounded-2xl bg-[#0C101C] border border-white/15 p-7 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
          <h1 className="font-display text-xl font-bold">Lien d’aperçu introuvable</h1>
          <p className="text-xs text-slate-400">{notFoundError}</p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-xs font-semibold text-white"
          >
            <span>Retour à la plateforme</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const { demo, designs } = data;
  const targetDomain = `${demo.domainRoot}${demo.domainExt}`;
  const expiredNow = demo.isExpired || demo.status === 'expired' || (demo.status === 'active' && remainingSec <= 0);

  // AUTODESTRUCTION / VERROUILLAGE SI LE COMPTEUR EST ÉCOULÉ SANS PAIEMENT
  if (expiredNow) {
    return (
      <div className="min-h-dvh bg-[#05070D] bg-architectural-grid flex items-center justify-center p-4 text-white">
        <div className="max-w-xl w-full rounded-3xl bg-gradient-to-b from-rose-950/45 via-[#0B0E18] to-[#070910] border border-rose-500/35 p-7 sm:p-10 text-center space-y-6 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center mx-auto text-rose-400">
            <ShieldAlert className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <span className="inline-block px-3 py-1 rounded-full bg-rose-500/20 border border-rose-400/30 text-[11px] font-mono-tech font-bold text-rose-300 uppercase tracking-wider">
              Aperçu temporaire autodétruit • Délai expiré
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
              Ce site de démonstration a été désactivé automatiquement
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Le délai de consultation gratuit pour le projet{' '}
              <strong className="text-white">{demo.projectName}</strong> est arrivé à expiration
              sans confirmation du règlement.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#070A12] border border-white/10 space-y-1.5 text-xs text-slate-300">
            <div className="flex items-center justify-center gap-1.5 text-emerald-300 font-mono-tech font-bold">
              <Globe className="w-4 h-4" />
              <span>Domaine final prévu : www.{targetDomain}</span>
            </div>
            <p className="text-slate-400">
              Bonne nouvelle : votre architecture est encore récupérable auprès de notre équipe.
              Validez votre règlement pour réactiver immédiatement votre site et enregistrer votre
              adresse officielle en <strong>{demo.domainExt}</strong>.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
            <Link
              to="/espace-client"
              className="w-full sm:w-auto px-6 py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-lg"
            >
              <Lock className="w-4 h-4" />
              <span>Régler ma commande & Activer www.{targetDomain}</span>
            </Link>
            <Link
              to="/connexion"
              className="w-full sm:w-auto px-5 py-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-slate-200 text-xs sm:text-sm font-medium"
            >
              Me connecter à mon espace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh flex flex-col bg-[#06080F]">
      {/* BANDEAU DE TEST TEMPORAIRE AVANT PAIEMENT (S'EFFACE DÈS QUE LE CLIENT A PAYÉ) */}
      {demo.status === 'active' && (
        <div className="sticky top-0 z-50 bg-gradient-to-r from-amber-950/95 via-[#12101E]/95 to-rose-950/95 backdrop-blur-xl border-b border-amber-400/35 px-3 sm:px-6 py-2.5 text-white shadow-xl">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-rose-500/25 border border-rose-400/40 font-mono-tech font-bold text-rose-200">
                <Clock className="w-3.5 h-3.5 animate-pulse text-rose-300" />
                <span>Autodestruction dans {formatCountdown(remainingSec)}</span>
              </span>
              <span className="text-slate-200">
                Aperçu temporaire avant paiement • Votre adresse{' '}
                <strong className="font-mono-tech text-emerald-300">www.{targetDomain}</strong> sera
                activée dès validation.
              </span>
            </div>

            <Link
              to={demo.trackingToken ? `/suivi/${demo.trackingToken}` : '/espace-client'}
              className="shrink-0 px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Voter 👍 / 👎 & Choisir mon {demo.domainExt}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* BANDEAU DISCRET SI DÉBLOQUÉ ET QUE LE DOMAINE FINAL EST DÉJÀ ACTIF */}
      {demo.status === 'permanent' && demo.finalDomainUrl && (
        <div className="bg-emerald-950/90 border-b border-emerald-400/30 px-4 py-2 text-center text-xs text-emerald-200 flex items-center justify-center gap-2">
          <Globe className="w-3.5 h-3.5 text-emerald-400" />
          <span>Site officiel activé :</span>
          <a
            href={demo.finalDomainUrl}
            className="font-mono-tech font-bold text-white underline inline-flex items-center gap-1"
          >
            {demo.finalDomainUrl}
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      )}

      {/* RENDU PLEIN ÉCRAN DU SITE CLIENT (EXTERNE OU GÉNÉRÉ DYNAMIQUEMENT) */}
      {demo.externalTestUrl ? (
        <iframe
          src={demo.externalTestUrl}
          title={demo.projectName}
          className="flex-1 w-full min-h-[calc(100dvh-48px)] border-0 bg-white"
        />
      ) : (
        <div className="flex-1 w-full">
          <LiveSitePreview config={demo.configSnapshot} designs={designs} frameless />
        </div>
      )}
    </div>
  );
};
