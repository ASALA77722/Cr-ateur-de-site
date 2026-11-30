import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import type { ClientReview, OrderRecord } from '../../shared/types';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../lib/api';

const DOMAIN_OPTIONS: {
  ext: '.fr' | '.com' | '.net' | '.org' | '.own';
  label: string;
  sub: string;
  priceLabel: string;
}[] = [
  { ext: '.fr', label: '.fr', sub: 'Idéal en France', priceLabel: '+12 €' },
  { ext: '.com', label: '.com', sub: 'International', priceLabel: '+18 €' },
  { ext: '.net', label: '.net', sub: 'Tech & Réseau', priceLabel: '+15 €' },
  { ext: '.org', label: '.org', sub: 'Organisation', priceLabel: '+15 €' },
  { ext: '.own', label: 'J’ai déjà mon domaine', sub: 'Connexion gratuite', priceLabel: '0 €' },
];

export const ProjectTrackingPage: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const [searchParams] = useSearchParams();
  const { user, catalog, refreshCatalog, showToast } = usePlatform();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [existingReview, setExistingReview] = useState<ClientReview | null>(null);

  // Client extra note while waiting
  const [extraNote, setExtraNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Vote 👍 / 👎 state
  const [selectedVote, setSelectedVote] = useState<'up' | 'down' | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [rating, setRating] = useState(5);
  const [authorName, setAuthorName] = useState('');
  const [submittingVote, setSubmittingVote] = useState(false);

  // Standalone review update state
  const [reviewComment, setReviewComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // Domain .fr / .com state
  const [domainName, setDomainName] = useState('');
  const [domainExt, setDomainExt] = useState<'.fr' | '.com' | '.net' | '.org' | '.own'>('.fr');
  const [savingDomain, setSavingDomain] = useState(false);

  // Checkout state
  const [startingCheckout, setStartingCheckout] = useState(false);

  const sessionIdParam = searchParams.get('session_id') || '';
  const paymentParam = searchParams.get('payment') || '';

  const fetchTracking = useCallback(
    async (silent = false) => {
      if (!token) return;
      if (!silent) setLoading(true);
      try {
        const qs = sessionIdParam ? `?session_id=${encodeURIComponent(sessionIdParam)}` : '';
        const res = await apiRequest<{
          order: OrderRecord;
          existingReview: ClientReview | null;
        }>(`/api/suivi/${encodeURIComponent(token)}${qs}`);

        setOrder(res.order);
        setExistingReview(res.existingReview);
        setErrorMsg(null);

        if (!silent) {
          const cfg = res.order.configSnapshot;
          const fallbackRoot = (cfg.company.companyName || res.order.projectName || 'mon-site')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .replace(/[^a-z0-9-]/g, '-')
            .replace(/-+/g, '-')
            .replace(/^-|-$/g, '');
          setDomainName(cfg.company.domainName || fallbackRoot);
          const feats = cfg.features || [];
          const detectedExt: '.fr' | '.com' | '.net' | '.org' | '.own' = feats.includes(
            'domain-com'
          )
            ? '.com'
            : feats.includes('domain-net')
            ? cfg.company.domainExtension === '.org'
              ? '.org'
              : '.net'
            : cfg.company.domainStatus === 'already_have' || cfg.company.domainExtension === '.own'
            ? '.own'
            : '.fr';
          setDomainExt(detectedExt);
          setExtraNote(res.order.deliveryNotes || '');
          setAuthorName(
            res.existingReview?.authorName ||
              res.order.userName ||
              cfg.company.contactName ||
              ''
          );
          if (res.existingReview) {
            setRating(res.existingReview.rating);
            setReviewComment(res.existingReview.comment);
          }
          if (res.order.testVote === 'up' || res.order.testVote === 'down') {
            setSelectedVote(res.order.testVote);
            setFeedbackMsg(res.order.clientFeedback || '');
          }
        }
      } catch (err) {
        if (!silent) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Impossible de charger votre suivi de projet.'
          );
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [token, sessionIdParam]
  );

  useEffect(() => {
    if (token) {
      try {
        localStorage.setItem('av_active_suivi', `/suivi/${token}`);
      } catch {
        // ignore storage restrictions
      }
    }
    fetchTracking(false);
  }, [token, fetchTracking]);

  // Ensure top of card is never clipped after iOS Safari keyboard dismissal
  useEffect(() => {
    if (!loading) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [loading]);

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingNote(true);
    try {
      const res = await apiRequest<{ order: OrderRecord }>(
        `/api/suivi/${encodeURIComponent(token)}/note`,
        {
          method: 'PUT',
          body: JSON.stringify({ note: extraNote }),
        }
      );
      setOrder(res.order);
      showToast('Précision enregistrée et transmise à notre équipe !', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de l’envoi.', 'error');
    } finally {
      setSavingNote(false);
    }
  };

  const handleShareOrCopyLink = async () => {
    const url = window.location.href;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Suivi de mon site — ${order?.projectName || 'Atelier Vecteur'}`,
          text: 'Mon lien direct pour voir mon site de test, voter 👍/👎 et choisir mon domaine :',
          url,
        });
        return;
      } catch {
        // user cancelled share sheet -> fallback copy
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      showToast('Lien de suivi copié !', 'success');
    } catch {
      showToast('Gardez cette page en favori pour suivre votre site.', 'info');
    }
  };

  useEffect(() => {
    if (paymentParam === 'success') {
      showToast('Paiement validé ! Votre vrai site officiel est lancé en création.', 'success');
    } else if (paymentParam === 'cancelled') {
      showToast('Paiement annulé. Vous pouvez reprendre quand vous le souhaitez.', 'info');
    }
  }, [paymentParam, showToast]);

  // Auto-poll every 12 seconds so new test links or final live links appear automatically
  useEffect(() => {
    const timer = window.setInterval(() => {
      fetchTracking(true);
    }, 12000);
    return () => window.clearInterval(timer);
  }, [fetchTracking]);

  const handleVoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !selectedVote) {
      showToast('Choisissez d’abord le pouce 👍 ou le pouce 👎.', 'error');
      return;
    }
    if (selectedVote === 'down' && feedbackMsg.trim().length < 2) {
      showToast('Écrivez en quelques mots ce qu’il faut modifier.', 'error');
      return;
    }

    setSubmittingVote(true);
    try {
      const commentForReview =
        selectedVote === 'up'
          ? feedbackMsg.trim() || 'Très satisfait du site de test, rapide et conforme à ma demande !'
          : '';

      const res = await apiRequest<{ order: OrderRecord; review: ClientReview | null }>(
        `/api/suivi/${encodeURIComponent(token)}/vote`,
        {
          method: 'POST',
          body: JSON.stringify({
            vote: selectedVote,
            message: feedbackMsg.trim(),
            publishReview: selectedVote === 'up',
            rating,
            reviewComment: commentForReview,
            authorName: authorName.trim(),
          }),
        }
      );

      setOrder(res.order);
      const nextExt = res.order.configSnapshot.company.domainExtension;
      if (nextExt) {
        setDomainExt(nextExt as '.fr' | '.com' | '.net' | '.org' | '.own');
      }
      if (res.order.configSnapshot.company.domainName) {
        setDomainName(res.order.configSnapshot.company.domainName);
      }
      if (res.review) {
        setExistingReview(res.review);
        setReviewComment(res.review.comment);
        await refreshCatalog();
      }

      if (selectedVote === 'up') {
        showToast(
          'Site de test validé 👍 et avis publié ! Choisissez maintenant votre .fr / .com pour recevoir le vrai site.',
          'success'
        );
      } else {
        showToast(
          'Votre demande de modification 👎 a bien été transmise ! Nous corrigeons votre site de test.',
          'info'
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur lors de la validation.', 'error');
    } finally {
      setSubmittingVote(false);
    }
  };

  const handleDomainUpdate = async (
    nextExt: '.fr' | '.com' | '.net' | '.org' | '.own',
    nextName: string
  ) => {
    if (!token) return;
    setSavingDomain(true);
    try {
      const res = await apiRequest<{ order: OrderRecord }>(
        `/api/suivi/${encodeURIComponent(token)}/domain`,
        {
          method: 'PUT',
          body: JSON.stringify({
            domainName: nextName,
            domainExtension: nextExt,
          }),
        }
      );
      setOrder(res.order);
      setDomainName(res.order.configSnapshot.company.domainName || nextName);
      setDomainExt(
        (res.order.configSnapshot.company.domainExtension as
          | '.fr'
          | '.com'
          | '.net'
          | '.org'
          | '.own') || nextExt
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur mise à jour domaine.', 'error');
    } finally {
      setSavingDomain(false);
    }
  };

  const handleCheckout = async () => {
    if (!token || !order) return;
    setStartingCheckout(true);
    try {
      // Save latest domain choice right before Stripe Checkout so price & domain match 100%
      await apiRequest(`/api/suivi/${encodeURIComponent(token)}/domain`, {
        method: 'PUT',
        body: JSON.stringify({
          domainName,
          domainExtension: domainExt,
        }),
      });

      const res = await apiRequest<{ checkoutUrl: string }>(
        `/api/suivi/${encodeURIComponent(token)}/checkout`,
        {
          method: 'POST',
        }
      );
      if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Impossible d’ouvrir la page de paiement.',
        'error'
      );
    } finally {
      setStartingCheckout(false);
    }
  };

  const handleUpdateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || reviewComment.trim().length < 3) {
      showToast('Écrivez un petit commentaire pour votre avis.', 'error');
      return;
    }
    setSavingReview(true);
    try {
      const res = await apiRequest<{ review: ClientReview }>(
        `/api/suivi/${encodeURIComponent(token)}/review`,
        {
          method: 'POST',
          body: JSON.stringify({
            rating,
            comment: reviewComment.trim(),
            authorName: authorName.trim(),
          }),
        }
      );
      setExistingReview(res.review);
      await refreshCatalog();
      showToast('Votre avis public a été mis à jour sur le site !', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur publication avis.', 'error');
    } finally {
      setSavingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[65vh] flex flex-col items-center justify-center gap-3 px-4">
        <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
        <p className="text-sm text-slate-400">Chargement de votre espace projet...</p>
      </div>
    );
  }

  if (errorMsg || !order) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-400/30 flex items-center justify-center mx-auto text-rose-400">
          <AlertCircle className="w-6 h-6" />
        </div>
        <h1 className="font-display text-2xl font-bold text-white">Lien introuvable</h1>
        <p className="text-sm text-slate-400">{errorMsg}</p>
        <Link
          to="/configurateur"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 text-white text-sm font-semibold"
        >
          <span>Créer une demande de site</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  const hasTestLink = Boolean(order.stagingUrl && order.stagingUrl.trim());
  const isApproved = order.testVote === 'up';
  const isPaid = order.paymentStatus === 'paid';
  const hasLiveSite = Boolean(order.liveUrl && order.liveUrl.trim());

  const cleanPreviewDomain =
    domainExt === '.own'
      ? domainName.trim() || 'votre-domaine.fr'
      : `www.${(domainName || 'mon-site')
          .toLowerCase()
          .replace(/^https?:\/\//, '')
          .replace(/^www\./, '')
          .replace(/\.(fr|com|net|org)$/i, '')
          .replace(/[^a-z0-9-]/g, '-')}${domainExt}`;

  const currentStep = hasLiveSite ? 4 : isPaid ? 4 : isApproved ? 3 : hasTestLink ? 2 : 1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 pb-12 sm:py-12 space-y-5">
      {/* BANDEAU PATRON SI GREG TESTE LUI-MÊME SUR SON IPHONE */}
      {user?.role === 'admin' && (
        <div className="rounded-2xl bg-amber-500/15 border border-amber-400/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs sm:text-sm text-amber-100">
            <strong className="text-amber-300">👑 Vue Client ({order.reference}) :</strong> voici
            exactement ce que voit votre client. Pour lui générer ou coller son site de test :
          </div>
          <Link
            to="/admin"
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Ouvrir mon Espace Patron</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Header Card */}
      <div className="rounded-3xl bg-[#0C0F1A] border border-white/12 p-5 sm:p-7 space-y-5 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono-tech uppercase tracking-wider text-indigo-300 bg-indigo-500/12 border border-indigo-400/25 px-2.5 py-1 rounded-full">
              Suivi direct • {order.reference}
            </span>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-2 break-words">
              {order.projectName}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleShareOrCopyLink}
              className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-indigo-300" />
              <span>Garder / Copier mon lien</span>
            </button>
          </div>
        </div>

        {/* Simple 4-Step Visual Progress — Clean labels without duplicate numbers or ugly mobile truncation */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          {[
            { num: 1, label: 'Demande reçue' },
            { num: 2, label: 'Site de test 👍/👎' },
            { num: 3, label: 'Domaine & Achat' },
            { num: 4, label: 'Vrai site livré' },
          ].map((st) => {
            const done = currentStep > st.num || (st.num === 4 && hasLiveSite);
            const active = currentStep === st.num && !hasLiveSite;
            return (
              <div
                key={st.num}
                className={`px-2.5 sm:px-3 py-2.5 rounded-xl border text-[11px] sm:text-xs font-semibold flex items-center gap-2 ${
                  done
                    ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                    : active
                    ? 'bg-indigo-500/20 border-indigo-400/50 text-white'
                    : 'bg-white/[0.02] border-white/8 text-slate-500'
                }`}
              >
                {done ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-white/10 text-[10px] flex items-center justify-center shrink-0">
                    {st.num}
                  </span>
                )}
                <span className="leading-tight">{st.label}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* ÉTAPE 4 FINALE : VRAI SITE OFFICIEL EN LIGNE (.FR / .COM)           */}
      {/* =================================================================== */}
      {hasLiveSite && (
        <div className="rounded-3xl bg-gradient-to-br from-emerald-500/20 via-[#0C1418] to-[#0A0E17] border-2 border-emerald-400/50 p-6 sm:p-8 space-y-4 shadow-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-200">
            <Sparkles className="w-4 h-4 text-emerald-300" />
            <span>Votre vrai site officiel est en ligne !</span>
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Félicitations, votre site est prêt et accessible à tous
          </h2>
          <p className="text-sm text-slate-300">
            Cliquez ci-dessous pour ouvrir et partager votre site officiel :
          </p>
          <a
            href={order.liveUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto px-6 py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm sm:text-base inline-flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-500/25 transition-all"
          >
            <Globe className="w-5 h-5" />
            <span>Ouvrir mon site officiel ({order.liveUrl})</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      )}

      {/* =================================================================== */}
      {/* ÉTAPE 4 EN COURS : PAYÉ, EN ATTENTE DU LIEN FINAL .FR / .COM        */}
      {/* =================================================================== */}
      {isPaid && !hasLiveSite && (
        <div className="rounded-3xl bg-emerald-500/12 border border-emerald-400/40 p-6 sm:p-7 space-y-3">
          <div className="flex items-center gap-2.5 text-emerald-300 font-bold text-base sm:text-lg">
            <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
            <span>Paiement bien reçu ({order.amount} €) — Merci !</span>
          </div>
          <p className="text-sm text-slate-200 leading-relaxed">
            Nous mettons maintenant en ligne votre vrai site officiel sur{' '}
            <strong className="text-white font-mono-tech">{cleanPreviewDomain}</strong>. Dès qu’il
            est actif, son bouton d’accès définitif s’affichera directement en haut de cette page !
          </p>
        </div>
      )}

      {/* =================================================================== */}
      {/* ÉTAPE 1 : DEMANDE ENREGISTRÉE -> EXPLICATION CLAIRE DE LA SUITE     */}
      {/* =================================================================== */}
      {!hasTestLink && !hasLiveSite && (
        <div className="rounded-3xl bg-[#0C0F1A] border border-indigo-400/30 p-5 sm:p-8 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-400" />
              </div>
              <div>
                <div className="text-emerald-300 font-bold text-sm sm:text-base">
                  Demande bien reçue — Création de votre site de test lancée !
                </div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Cette page se met à jour automatiquement dès que votre aperçu est prêt.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => fetchTracking(false)}
              className="p-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 cursor-pointer shrink-0"
              title="Actualiser"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1">
              <div className="font-bold text-indigo-300">1. Préparation gratuite</div>
              <p className="text-slate-300 leading-relaxed">
                Notre studio crée votre <strong>site de test gratuit</strong> selon vos choix et
                vous prévient par SMS / e-mail.
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1">
              <div className="font-bold text-emerald-300">2. Votre avis 👍 ou 👎</div>
              <p className="text-slate-300 leading-relaxed">
                Vous testez le site sur cette page et cliquez sur <strong>👍 C’est bon</strong> ou{' '}
                <strong>👎 À modifier</strong> + votre avis.
              </p>
            </div>
            <div className="p-3.5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-1">
              <div className="font-bold text-amber-300">3. Choix du .fr / .com</div>
              <p className="text-slate-300 leading-relaxed">
                Seulement après votre 👍, vous choisissez votre vrai nom (<strong>.fr</strong>,{' '}
                <strong>.com</strong>…) et réglez pour recevoir le site officiel.
              </p>
            </div>
          </div>

          {/* Permet au client d'ajouter une précision sans être bloqué */}
          <form
            onSubmit={handleSaveNote}
            className="pt-3 border-t border-white/10 space-y-2.5"
          >
            <label className="block text-xs font-semibold text-slate-200">
              Un détail à ajouter ou modifier pour notre équipe ? (optionnel)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={extraNote}
                onChange={(e) => setExtraNote(e.target.value)}
                placeholder="Ex : N’oubliez pas d’indiquer que le devis est gratuit, horaires 9h-19h..."
                className="flex-1 rounded-xl bg-[#080B14] border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm text-white"
              />
              <button
                type="submit"
                disabled={savingNote}
                className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
              >
                {savingNote ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5 text-indigo-300" />
                )}
                <span>Envoyer la précision</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* ÉTAPE 2 : LE SITE DE TEST EST PRÊT -> VOIR + POUCE 👍 / POUCE 👎    */}
      {/* =================================================================== */}
      {hasTestLink && (
        <div className="rounded-3xl bg-[#0C0F1A] border border-indigo-400/35 p-6 sm:p-8 space-y-6 shadow-xl">
          <div className="space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/30 text-xs font-semibold text-indigo-200">
              Étape de validation gratuite
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
              1. Découvrez votre site de test
            </h2>
            <p className="text-xs sm:text-sm text-slate-300">
              Ouvrez votre site de test ci-dessous, naviguez dessus, puis revenez juste en dessous
              pour nous dire si c’est bon avec 👍 ou 👎 :
            </p>
            <a
              href={order.stagingUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-lg shadow-indigo-600/25 transition-all"
            >
              <Globe className="w-5 h-5" />
              <span>Ouvrir mon site de test</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>

          <div className="border-t border-white/10 pt-6">
            <form onSubmit={handleVoteSubmit} className="space-y-5">
              <div className="space-y-1">
                <h3 className="font-display text-lg sm:text-xl font-bold text-white">
                  2. Est-ce que votre site de test vous convient ?
                </h3>
                <p className="text-xs text-slate-400">
                  Cliquez sur le pouce vers le haut 👍 si c’est bon, ou vers le bas 👎 si vous
                  souhaitez une retouche :
                </p>
              </div>

              {/* Giant Thumbs Up / Thumbs Down Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSelectedVote('up')}
                  className={`p-4 sm:p-5 rounded-2xl border-2 text-left transition-all flex items-center gap-3.5 cursor-pointer ${
                    selectedVote === 'up'
                      ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-lg shadow-emerald-500/15'
                      : 'bg-[#080B14] border-white/12 text-slate-300 hover:border-emerald-400/50'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      selectedVote === 'up'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    <ThumbsUp className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="font-bold text-sm sm:text-base">C’est bon, je valide 👍</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      Le site me plaît, je passe au vrai site (.fr / .com)
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedVote('down')}
                  className={`p-4 sm:p-5 rounded-2xl border-2 text-left transition-all flex items-center gap-3.5 cursor-pointer ${
                    selectedVote === 'down'
                      ? 'bg-amber-500/20 border-amber-400 text-white shadow-lg shadow-amber-500/15'
                      : 'bg-[#080B14] border-white/12 text-slate-300 hover:border-amber-400/50'
                  }`}
                >
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                      selectedVote === 'down'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    <ThumbsDown className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="font-bold text-sm sm:text-base">À modifier 👎</div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      Je vous indique les changements souhaités
                    </div>
                  </div>
                </button>
              </div>

              {/* Message + Public Review Stars when Thumbs Up */}
              {selectedVote && (
                <div className="p-4 sm:p-5 rounded-2xl bg-[#080B14] border border-white/12 space-y-4">
                  {selectedVote === 'up' && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-amber-200 flex items-center gap-1.5">
                          <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                          <span>Votre note publique (visible sur le site après confirmation)</span>
                        </label>
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setRating(star)}
                              className="p-1 cursor-pointer"
                            >
                              <Star
                                className={`w-6 h-6 transition-transform hover:scale-110 ${
                                  star <= rating
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'text-slate-600'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={authorName}
                        onChange={(e) => setAuthorName(e.target.value)}
                        placeholder="Votre prénom ou nom d’entreprise affiché avec l’avis"
                        className="w-full rounded-xl bg-[#0D111E] border border-white/12 px-3.5 py-2 text-xs sm:text-sm text-white"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-200 mb-1.5">
                      {selectedVote === 'up'
                        ? 'Votre petit message & avis client (sera affiché publiquement avec votre confirmation 👍) :'
                        : 'Expliquez-nous simplement ce que vous voulez modifier sur le site de test :'}
                    </label>
                    <textarea
                      rows={3}
                      required={selectedVote === 'down'}
                      value={feedbackMsg}
                      onChange={(e) => setFeedbackMsg(e.target.value)}
                      placeholder={
                        selectedVote === 'up'
                          ? 'Ex : Super travail, le site correspond exactement à ce que je voulais pour mon activité !'
                          : 'Ex : Pouvez-vous changer la couleur du bouton principal et remplacer le texte d’accueil par...'
                      }
                      className="w-full rounded-xl bg-[#0D111E] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingVote}
                    className={`w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer transition-all ${
                      selectedVote === 'up'
                        ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/20'
                        : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                    }`}
                  >
                    {submittingVote && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>
                      {selectedVote === 'up'
                        ? 'Confirmer le site de test 👍 & Publier mon avis'
                        : 'Envoyer ma demande de modification 👎'}
                    </span>
                  </button>
                </div>
              )}

              {order.testVote === 'down' && selectedVote === 'down' && order.clientFeedback && (
                <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200">
                  <strong>Modification en cours de traitement :</strong> « {order.clientFeedback} ».
                  Dès que nous mettons à jour votre lien de test, vous pourrez le re-valider ici !
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* ÉTAPE 3 : DÉBLOQUÉ DÈS CONFIRMATION 👍 -> CHOIX .FR/.COM & PAIEMENT */}
      {/* =================================================================== */}
      {isApproved && !isPaid && (
        <div className="rounded-3xl bg-gradient-to-b from-emerald-950/45 via-[#0C101D] to-[#0B0E18] border-2 border-emerald-400/45 p-6 sm:p-8 space-y-6 shadow-2xl">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-xs font-bold text-emerald-200">
              <Check className="w-4 h-4" />
              <span>Site de test confirmé 👍</span>
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
              3. Recevoir votre vrai site officiel (.fr, .com…)
            </h2>
            <p className="text-sm text-slate-200 leading-relaxed bg-white/[0.04] border border-white/10 rounded-2xl p-4">
              <strong>Important :</strong> Le lien ci-dessus est uniquement un{' '}
              <span className="text-amber-300 font-semibold">site de test</span>. Pour obtenir{' '}
              <strong className="text-white">votre vrai site Internet officiel</strong> mis en ligne
              à votre nom, choisissez votre adresse (<strong>.fr</strong>, <strong>.com</strong>…)
              ci-dessous et validez votre achat. Dès le règlement effectué, nous créons et vous
              envoyons votre vrai site !
            </p>
          </div>

          {/* Domain Extension Selector (.fr, .com, .net, .org, .own) */}
          <div className="space-y-3">
            <label className="block text-xs sm:text-sm font-bold text-white">
              Choisissez l’extension de votre vrai site :
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {DOMAIN_OPTIONS.map((opt) => {
                const active = domainExt === opt.ext;
                return (
                  <button
                    key={opt.ext}
                    type="button"
                    disabled={savingDomain}
                    onClick={() => {
                      setDomainExt(opt.ext);
                      handleDomainUpdate(opt.ext, domainName);
                    }}
                    className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                      active
                        ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-md'
                        : 'bg-[#080B14] border-white/12 text-slate-300 hover:border-white/30'
                    }`}
                  >
                    <div className="font-mono-tech font-bold text-sm text-white">{opt.label}</div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{opt.sub}</div>
                    <div className="text-[11px] font-bold text-emerald-300 mt-1">
                      {opt.priceLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Desired Domain Name Input */}
          <div className="space-y-2">
            <label className="block text-xs sm:text-sm font-bold text-white">
              {domainExt === '.own'
                ? 'Indiquez le nom de domaine que vous possédez déjà :'
                : 'Écrivez le nom souhaité pour votre site :'}
            </label>
            <div className="flex items-center rounded-2xl bg-[#070A12] border border-white/20 overflow-hidden focus-within:border-emerald-400">
              {domainExt !== '.own' && (
                <span className="pl-3.5 pr-1 text-xs sm:text-sm font-mono-tech text-slate-400 select-none">
                  www.
                </span>
              )}
              <input
                type="text"
                value={domainName}
                onChange={(e) => setDomainName(e.target.value)}
                onBlur={() => handleDomainUpdate(domainExt, domainName)}
                placeholder={domainExt === '.own' ? 'mon-domaine.fr' : 'nom-de-votre-entreprise'}
                className="flex-1 bg-transparent px-2 py-3 text-sm text-white font-mono-tech focus:outline-none"
              />
              {domainExt !== '.own' && (
                <span className="pr-4 pl-2 text-sm font-mono-tech font-bold text-emerald-300 select-none">
                  {domainExt}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-300">
              Adresse officielle qui sera créée après paiement :{' '}
              <strong className="font-mono-tech text-emerald-300">{cleanPreviewDomain}</strong>
            </p>
          </div>

          {/* Total & Instant Stripe Payment Button */}
          <div className="p-5 rounded-2xl bg-[#070A12] border border-emerald-400/30 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs text-slate-400">Total clé en main (domaine inclus)</div>
                <div className="font-display text-2xl sm:text-3xl font-bold text-white">
                  {order.amount} {catalog.settings.currencySymbol}
                </div>
              </div>
              <div className="text-right text-[11px] text-emerald-300 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Paiement 100 % sécurisé</span>
              </div>
            </div>

            <button
              type="button"
              disabled={startingCheckout || savingDomain}
              onClick={handleCheckout}
              className="w-full py-4 px-5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-xl shadow-emerald-500/25 cursor-pointer transition-all"
            >
              {startingCheckout ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <CreditCard className="w-5 h-5" />
              )}
              <span>
                Payer {order.amount} € & Recevoir mon vrai site ({cleanPreviewDomain})
              </span>
            </button>

            <div className="flex items-center justify-center gap-2 text-[11px] text-slate-400">
              <Lock className="w-3.5 h-3.5 text-emerald-400" />
              <span>Carte Bancaire, Visa, Mastercard, Apple Pay via Stripe sécurisé</span>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* AVIS CLIENT PUBLIC (MODIFIABLE OU AJOUTABLE À TOUT MOMENT APRÈS 👍) */}
      {/* =================================================================== */}
      {(isApproved || isPaid || hasLiveSite) && (
        <form
          onSubmit={handleUpdateReview}
          className="rounded-3xl bg-[#0C0F1A] border border-white/10 p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-amber-400" />
              <h3 className="font-display text-base sm:text-lg font-bold text-white">
                {existingReview
                  ? 'Votre avis public est en ligne sur le site ✅'
                  : 'Laisser mon avis public sur le site'}
              </h3>
            </div>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  className="p-0.5 cursor-pointer"
                >
                  <Star
                    className={`w-5 h-5 ${
                      star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-600'
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs text-slate-400">
            Cet avis est visible par tous les visiteurs sur la page d’accueil d’Atelier Vecteur :
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Votre nom / entreprise"
              className="rounded-xl bg-[#080B14] border border-white/12 px-3.5 py-2.5 text-xs sm:text-sm text-white"
            />
            <input
              type="text"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Votre avis sur la création de votre site..."
              className="sm:col-span-2 rounded-xl bg-[#080B14] border border-white/12 px-3.5 py-2.5 text-xs sm:text-sm text-white"
            />
          </div>

          <button
            type="submit"
            disabled={savingReview}
            className="px-5 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-semibold text-white cursor-pointer"
          >
            {savingReview
              ? 'Publication...'
              : existingReview
              ? 'Mettre à jour mon avis public'
              : 'Publier mon avis public'}
          </button>
        </form>
      )}
    </div>
  );
};
