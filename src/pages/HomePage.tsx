import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Eye,
  Globe,
  Layers,
  LayoutTemplate,
  Loader2,
  Mail,
  MessageSquare,
  Monitor,
  Palette,
  Phone,
  Send,
  Shield,
  Sliders,
  Smartphone,
  Sparkles,
  Star,
  ThumbsUp,
  TrendingUp,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import {
  buildPagesFromTypes,
  createDefaultConfiguration,
  SITE_TYPES,
} from '../../shared/defaults';
import type {
  DesignStyleId,
  QuoteRecord,
  ShowcaseProject,
  SiteConfigurationData,
  SiteTypeId,
} from '../../shared/types';
import { LiveSitePreview, PreviewViewport } from '../components/preview/LiveSitePreview';
import { MiniDesignThumbnail } from '../components/preview/MiniDesignThumbnail';
import { apiRequest } from '../lib/api';

const DRAFT_STORAGE_KEY = 'av_configurator_draft_v1';

export const HomePage: React.FC = () => {
  const { catalog, user, showToast } = usePlatform();
  const { settings, pricingTiers, faqs, showcase, designs, features } = catalog;
  const navigate = useNavigate();
  const location = useLocation();

  // Hero interactive preview style
  const [heroStyle, setHeroStyle] = useState<DesignStyleId>('moderne');
  const [activeServiceIdx, setActiveServiceIdx] = useState<number>(0);
  const [openFaqId, setOpenFaqId] = useState<number | null>(faqs[0]?.id ?? 1);

  // Portfolio Live Preview Modal
  const [inspectedDemo, setInspectedDemo] = useState<ShowcaseProject | null>(null);
  const [demoViewport, setDemoViewport] = useState<PreviewViewport>('desktop');

  // Direct Contact Form State (#contact)
  const [contactCompany, setContactCompany] = useState(user?.companyName || '');
  const [contactPerson, setContactPerson] = useState(user?.fullName || '');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [contactPhone, setContactPhone] = useState(user?.phone || '');
  const [contactSector, setContactSector] = useState('');
  const [contactNotes, setContactNotes] = useState('');
  const [contactBusy, setContactBusy] = useState(false);
  const [contactConfirmed, setContactConfirmed] = useState<QuoteRecord | null>(null);

  useEffect(() => {
    if (user) {
      setContactCompany((prev) => prev || user.companyName || '');
      setContactPerson((prev) => prev || user.fullName || '');
      setContactEmail((prev) => prev || user.email || '');
      setContactPhone((prev) => prev || user.phone || '');
    }
  }, [user]);

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace('#', '');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    }
  }, [location.hash]);

  const lowestTier = useMemo(() => {
    if (!pricingTiers.length) {
      return {
        slug: 'essentiel',
        name: 'Essentiel',
        basePrice: 290,
        includedPages: 4,
        extraPagePrice: 25,
      };
    }
    return pricingTiers.reduce(
      (min, t) => (t.basePrice < min.basePrice ? t : min),
      pricingTiers[0]
    );
  }, [pricingTiers]);

  const heroPreviewConfig = useMemo<SiteConfigurationData>(() => {
    const base = createDefaultConfiguration();
    const chosenDesign = designs.find((d) => d.id === heroStyle) || designs[0];
    if (chosenDesign) {
      base.designStyle = chosenDesign.id;
      base.graphics = {
        ...base.graphics,
        primaryColor: chosenDesign.previewColors.primary,
        secondaryColor: chosenDesign.previewColors.secondary,
        backgroundColor: chosenDesign.previewColors.background,
        buttonColor: chosenDesign.previewColors.button,
        textColor: chosenDesign.previewColors.text,
        fontFamily: chosenDesign.suggestedFont,
        borderRadius: chosenDesign.suggestedRadius,
        buttonShape: chosenDesign.suggestedButtonShape,
        menuStyle: chosenDesign.suggestedMenu,
      };
    }
    base.company.companyName = 'Atelier Horizon';
    base.company.sector = 'Architecture & Conseil';
    base.company.tagline = 'Une présence digitale taillée pour inspirer confiance.';
    return base;
  }, [heroStyle, designs]);

  const buildShowcaseConfig = (proj: ShowcaseProject): SiteConfigurationData => {
    const cfg = createDefaultConfiguration();
    const typeDef = SITE_TYPES.find((t) => t.id === proj.siteType) || SITE_TYPES[0];
    const tpl = designs.find((d) => d.id === proj.designStyle) || designs[0];

    cfg.siteType = proj.siteType;
    cfg.designStyle = proj.designStyle;
    cfg.pages = buildPagesFromTypes(typeDef.defaultPages);
    cfg.features = Array.from(new Set(['contact-form', 'domain-setup', ...proj.featuresUsed]));
    cfg.company.companyName = proj.title.split('—')[0].trim();
    cfg.company.sector = proj.clientSector;
    cfg.company.tagline = typeDef.sampleHeroTitle;
    cfg.company.description = proj.summary;

    if (tpl) {
      cfg.graphics = {
        ...cfg.graphics,
        primaryColor: proj.accentColor || tpl.previewColors.primary,
        secondaryColor: tpl.previewColors.secondary,
        backgroundColor: proj.bgColor || tpl.previewColors.background,
        buttonColor: proj.accentColor || tpl.previewColors.button,
        textColor: tpl.previewColors.text,
        fontFamily: tpl.suggestedFont,
        fontSize: 'normal',
        buttonShape: tpl.suggestedButtonShape,
        borderRadius: tpl.suggestedRadius,
        spacing: tpl.suggestedSpacing,
        menuStyle: tpl.suggestedMenu,
      };
    }
    return cfg;
  };

  const launchShowcaseInConfigurator = (proj: ShowcaseProject) => {
    const cfg = buildShowcaseConfig(proj);
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(cfg));
    setInspectedDemo(null);
    navigate('/configurateur');
  };

  const getFeatureLabel = (slug: string): string => {
    return features.find((f) => f.slug === slug)?.name || slug;
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactBusy(true);
    try {
      const baseCfg = createDefaultConfiguration();
      baseCfg.company.companyName = contactCompany.trim();
      baseCfg.company.contactName = contactPerson.trim();
      baseCfg.company.email = contactEmail.trim();
      baseCfg.company.phone = contactPhone.trim();
      baseCfg.company.sector = contactSector.trim();

      const res = await apiRequest<{
        quote: QuoteRecord;
        configurationId: number;
        trackingUrl?: string;
      }>(
        '/api/public/quote-request',
        {
          method: 'POST',
          body: JSON.stringify({
            companyName: contactCompany.trim(),
            contactName: contactPerson.trim(),
            email: contactEmail.trim(),
            phone: contactPhone.trim(),
            sector: contactSector.trim(),
            projectName: `${contactCompany.trim()} — Création de site`,
            desiredDeadline: 'À définir lors de notre échange',
            clientMessage:
              contactNotes.trim() || 'Demande envoyée depuis l’accueil.',
            data: baseCfg,
          }),
        }
      );

      setContactConfirmed(res.quote);
      showToast('Demande envoyée ! Accédez à votre page de suivi.', 'success');
      if (res.trackingUrl) {
        try {
          localStorage.setItem('av_active_suivi', res.trackingUrl);
        } catch {
          // ignore storage restrictions
        }
        navigate(res.trackingUrl);
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Une erreur est survenue lors de l’envoi.',
        'error'
      );
    } finally {
      setContactBusy(false);
    }
  };

  const advantages = [
    {
      icon: Compass,
      title: 'Création sur mesure',
      desc: 'Chaque projet est structuré selon votre métier, votre clientèle cible et vos objectifs commerciaux réels.',
    },
    {
      icon: Palette,
      title: 'Design personnalisé',
      desc: 'Couleurs, typographies, compositions, formes de boutons et hiérarchie visuelle adaptés à votre identité.',
    },
    {
      icon: Smartphone,
      title: 'Adaptation mobile et ordinateur',
      desc: 'Navigation pensée en priorité pour le téléphone tout en offrant des mises en page ambitieuses sur grand écran.',
    },
    {
      icon: MessageSquare,
      title: 'Accompagnement pendant le projet',
      desc: 'Échange humain sur votre besoin, validation d’un aperçu en ligne et conseils concrets jusqu’à la livraison.',
    },
    {
      icon: Sliders,
      title: 'Fonctionnalités adaptées à l’activité',
      desc: 'Prise de rendez-vous, galerie Avant / Après, carte restaurant, boutique en ligne ou espace client selon vos besoins.',
    },
    {
      icon: Shield,
      title: 'Optimisation technique',
      desc: 'Chargement fluide, code propre, certificat de sécurité HTTPS et structure sémantique propice au référencement naturel.',
    },
    {
      icon: TrendingUp,
      title: 'Possibilité de faire évoluer le site',
      desc: 'Ajout ultérieur de pages, d’options ou changement de nom de domaine (.fr, .com) sans reconstruire tout le site.',
    },
  ];

  const servicesPoles: {
    id: string;
    label: string;
    siteType: SiteTypeId;
    design: DesignStyleId;
    title: string;
    desc: string;
    points: string[];
  }[] = [
    {
      id: 'vitrine',
      label: 'Sites vitrines & métiers',
      siteType: 'vitrine',
      design: 'moderne',
      title: 'Présenter votre savoir-faire et générer des demandes qualifiées',
      desc: 'Pour les artisans, professions libérales, cabinets et PME qui souhaitent une présence claire, crédible et orientée prise de contact sur mobile comme sur ordinateur.',
      points: [
        'Présentation structurée de vos prestations et réalisations',
        'Formulaire de demande de devis et appel téléphonique direct',
        'Affichage clair de votre zone d’intervention et de vos coordonnées',
      ],
    },
    {
      id: 'reservation',
      label: 'Réservation & rendez-vous',
      siteType: 'restaurant',
      design: 'elegant',
      title: 'Faciliter les réservations et prises de rendez-vous en direct',
      desc: 'Pour les restaurants, salons de coiffure, instituts, praticiens et activités de service souhaitant recevoir des demandes de créneaux 24h/24 sans commission intermédiaire.',
      points: [
        'Consultation fluide des cartes, forfaits ou prestations sur téléphone',
        'Module de demande de réservation ou prise de rendez-vous',
        'Plan d’accès interactif et horaires accessibles immédiatement',
      ],
    },
    {
      id: 'boutique',
      label: 'Boutiques en ligne',
      siteType: 'boutique',
      design: 'ecommerce',
      title: 'Vendre vos produits dans un cadre professionnel et rassurant',
      desc: 'Pour les commerçants, créateurs et marques souhaitant présenter leur catalogue, gérer leurs produits simplement et proposer un parcours de commande soigné.',
      points: [
        'Catalogue structuré par catégories avec fiches détaillées',
        'Panier fluide et architecture prête pour le paiement sécurisé',
        'Gestion autonome des produits, visuels et disponibilités',
      ],
    },
    {
      id: 'sur-mesure',
      label: 'Portails & projets spécifiques',
      siteType: 'entreprise',
      design: 'corporate',
      title: 'Concevoir une plateforme adaptée à un cahier des charges précis',
      desc: 'Pour les structures ayant besoin d’un espace client privé, d’un site multilingue ou d’une organisation éditoriale sur mesure étudiée avec notre équipe.',
      points: [
        'Espace membre sécurisé et partage documentaire sur option',
        'Architecture multilingue ou multi-services évolutive',
        'Cadrage personnalisé avant lancement du développement',
      ],
    },
  ];

  const processSteps = [
    {
      num: '01',
      title: 'Choix du type de site',
      desc: 'Sélectionnez la catégorie correspondant à votre activité (artisan, restaurant, boutique, cabinet, immobilier…).',
    },
    {
      num: '02',
      title: 'Personnalisation du design',
      desc: 'Choisissez un modèle architectural puis ajustez couleurs, typographies, boutons, menus et mise en page.',
    },
    {
      num: '03',
      title: 'Sélection des fonctionnalités',
      desc: 'Définissez vos pages et activez uniquement les fonctionnalités utiles à votre entreprise, avec leur tarif affiché.',
    },
    {
      num: '04',
      title: 'Vérification du projet',
      desc: 'Testez l’aperçu en temps réel sur mobile et ordinateur, puis contrôlez le récapitulatif complet de votre projet.',
    },
    {
      num: '05',
      title: 'Envoi gratuit de votre demande',
      desc: 'Vous envoyez votre demande en 1 clic sans rien payer maintenant : nous préparons aussitôt votre site de test.',
    },
    {
      num: '06',
      title: 'Site de test & Validation 👍 / 👎',
      desc: 'Vous recevez le lien du site de test, vous dites si c’est bon avec 👍 (ou 👎 avec vos retouches) et publiez votre avis.',
    },
    {
      num: '07',
      title: 'Choix du .fr / .com, Achat & Vrai site',
      desc: 'Dès confirmation 👍, vous choisissez votre domaine officiel (.fr, .com…), réglez par Carte Bancaire et recevez votre vrai site !',
    },
  ];

  const samplePaidFeatures = useMemo(() => {
    const picks = [
      'domain-fr',
      'domain-com',
      'photo-gallery',
      'before-after',
      'appointments',
      'booking',
      'shop',
      'seo-local-pack',
    ];
    return picks
      .map((slug) => features.find((f) => f.slug === slug && f.enabled))
      .filter((f): f is NonNullable<typeof f> => Boolean(f));
  }, [features]);

  const activeService = servicesPoles[activeServiceIdx] || servicesPoles[0];
  const activeServiceDesign =
    designs.find((d) => d.id === activeService.design) || designs[0];

  return (
    <div id="accueil" className="relative overflow-x-hidden">
      {/* Subtle Ambient Studio Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-220px] left-1/2 -translate-x-1/2 w-[920px] h-[500px] rounded-full blur-[160px] opacity-25"
        style={{
          background:
            'radial-gradient(circle, rgba(99,102,241,0.48) 0%, rgba(56,189,248,0.14) 52%, transparent 75%)',
        }}
      />

      {/* =====================================================================
          1. HERO — PRÉSENTATION COMMERCIALE & COMPOSITION VISUELLE
      ===================================================================== */}
      <section className="relative pt-10 pb-16 sm:pt-16 sm:pb-24 lg:pt-20 lg:pb-28 bg-architectural-grid border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Editorial Presentation */}
            <div className="lg:col-span-6 space-y-7 animate-fade-up">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.09] text-xs font-medium text-slate-300">
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                <span>{settings.heroBadge}</span>
              </div>

              <div className="space-y-4">
                <h1 className="font-display font-bold text-3xl sm:text-5xl lg:text-[3.35rem] text-white leading-[1.08] tracking-tight">
                  {settings.heroMainTitle}
                </h1>
                <p className="text-[15.5px] sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  {settings.heroSubtitle}
                </p>
              </div>

              {/* Primary & Secondary Commercial Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
                <Link
                  to="/configurateur"
                  className="px-6 py-4 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-semibold text-[15px] transition-all flex items-center justify-center gap-2.5 shadow-lg shadow-white/5"
                >
                  <span>Créer mon site</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('realisations')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="px-6 py-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/12 text-white font-medium text-[15px] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Découvrir nos réalisations</span>
                </button>
              </div>

              {/* Clear Presentation of Full Customization & Starting Price */}
              <div className="pt-6 border-t border-white/[0.07] grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <div className="text-xs uppercase tracking-[0.1em] text-slate-400">
                    Personnalisation
                  </div>
                  <div className="text-sm font-semibold text-white mt-1">
                    Design, pages & modules à la carte
                  </div>
                </div>
                <div>
                  <div className="text-xs uppercase tracking-[0.1em] text-slate-400">
                    Prévisualisation
                  </div>
                  <div className="text-sm font-semibold text-white mt-1">
                    Aperçu interactif en temps réel
                  </div>
                </div>
                <div>
                  <div className="text-xs uppercase tracking-[0.1em] text-slate-400">
                    Tarif transparent
                  </div>
                  <div className="text-sm font-semibold text-white mt-1 font-mono-tech">
                    À partir de {lowestTier.basePrice} {settings.currencySymbol} HT
                  </div>
                </div>
              </div>
            </div>

            {/* Visual Website Composition (Adapted cleanly for Mobile & Ambitious on Desktop) */}
            <div className="lg:col-span-6 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-400">
                  Aperçu en direct — testez une direction graphique :
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'moderne', label: 'Moderne' },
                      { id: 'luxe', label: 'Luxe' },
                      { id: 'elegant', label: 'Élégant' },
                      { id: 'corporate', label: 'Corporate' },
                    ] as { id: DesignStyleId; label: string }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setHeroStyle(item.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                        heroStyle === item.id
                          ? 'bg-white text-slate-950 font-semibold'
                          : 'bg-white/[0.04] text-slate-300 hover:text-white border border-white/[0.08]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                {/* Main Interactive Website Stage */}
                <div className="h-[380px] sm:h-[460px] lg:h-[490px] rounded-2xl overflow-hidden shadow-2xl shadow-black/70 border border-white/10">
                  <LiveSitePreview config={heroPreviewConfig} designs={designs} compactChrome />
                </div>

                {/* Desktop Floating Synchronized Mobile Card */}
                <div className="hidden xl:block absolute -bottom-5 -left-6 w-56 rounded-2xl bg-[#0B0E17]/95 backdrop-blur-xl border border-white/15 p-3.5 shadow-2xl">
                  <div className="flex items-center justify-between text-[11px] text-slate-400 mb-2">
                    <span className="flex items-center gap-1.5 text-white font-medium">
                      <Smartphone className="w-3.5 h-3.5 text-indigo-400" />
                      Version mobile native
                    </span>
                    <span className="font-mono-tech text-[10px] text-emerald-400">100% adapté</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-snug">
                    Menus tactiles, lecture confortable et boutons d’action accessibles au pouce.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2. PRÉSENTATION DES AVANTAGES & NOS SERVICES
      ===================================================================== */}
      <section id="avantages" className="py-16 sm:py-24 border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="max-w-3xl space-y-3">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-400">
              Notre engagement qualité
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
              Une conception rigoureuse, pensée pour durer et servir votre activité.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Chaque site réalisé par {settings.brandName} repose sur une architecture claire, un
              design travaillé pour votre métier et un accompagnement attentif du premier échange à
              la mise en ligne.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-8 gap-y-9">
            {advantages.map((adv) => {
              const Icon = adv.icon;
              return (
                <div key={adv.title} className="space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-indigo-400">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display text-base sm:text-lg font-semibold text-white">
                    {adv.title}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{adv.desc}</p>
                </div>
              );
            })}

            {/* Direct CTA Tile */}
            <div className="p-6 rounded-2xl surface-card flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <span className="text-xs font-mono-tech text-indigo-400">Simulateur en ligne</span>
                <h3 className="font-display text-base sm:text-lg font-semibold text-white">
                  Composez librement votre cahier des charges
                </h3>
                <p className="text-sm text-slate-400 leading-relaxed">
                  Testez les styles, sélectionnez vos pages et visualisez votre budget en direct.
                </p>
              </div>
              <Link
                to="/configurateur"
                className="inline-flex items-center gap-2 text-sm font-semibold text-white hover:text-indigo-300 transition-colors"
              >
                <span>Personnaliser mon projet</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          2B. NOS SERVICES — SOLUTIONS PAR BESOIN MÉTIER
      ===================================================================== */}
      <section id="services" className="py-16 sm:py-24 bg-[#080A11] border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-400">
                Nos services
              </span>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
                Des architectures adaptées à chaque modèle d’entreprise.
              </h2>
            </div>

            {/* Service Selector Pills */}
            <div className="flex flex-wrap gap-2">
              {servicesPoles.map((pole, idx) => (
                <button
                  key={pole.id}
                  type="button"
                  onClick={() => setActiveServiceIdx(idx)}
                  className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium transition-all cursor-pointer ${
                    activeServiceIdx === idx
                      ? 'bg-white text-slate-950 font-semibold'
                      : 'bg-white/[0.04] text-slate-300 hover:text-white border border-white/[0.08]'
                  }`}
                >
                  {pole.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center surface-card rounded-3xl p-6 sm:p-10">
            <div className="lg:col-span-7 space-y-6">
              <div className="space-y-3">
                <span className="text-xs font-mono-tech uppercase tracking-wider text-indigo-400">
                  {activeService.label}
                </span>
                <h3 className="font-display text-xl sm:text-3xl font-bold text-white leading-snug">
                  {activeService.title}
                </h3>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  {activeService.desc}
                </p>
              </div>

              <ul className="space-y-3">
                {activeService.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-3 text-sm text-slate-200">
                    <Check className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              <div className="pt-2 flex flex-wrap items-center gap-3">
                <Link
                  to={`/configurateur?type=${activeService.siteType}`}
                  className="px-5 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-950 text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <span>Personnaliser ce type de site</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="px-5 py-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-sm font-medium text-slate-200 transition-colors cursor-pointer"
                >
                  Discuter de mon projet
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              {activeServiceDesign && (
                <div className="space-y-3">
                  <MiniDesignThumbnail
                    design={activeServiceDesign}
                    titleOverride={activeService.label}
                    tall
                  />
                  <div className="flex items-center justify-between text-xs text-slate-400 px-1">
                    <span>Aperçu d’architecture : style {activeServiceDesign.name}</span>
                    <span>100 % personnalisable</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          3. PORTFOLIO — GALERIE DE DÉMONSTRATIONS IDENTIFIÉES
      ===================================================================== */}
      <section id="realisations" className="py-16 sm:py-24 border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div className="max-w-3xl space-y-3">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-400">
                Portfolio & Démonstrations
              </span>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
                Explorez nos démonstrations d’architectures et d’univers graphiques.
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Découvrez des exemples concrets de mises en page conçues par notre studio pour
                différents secteurs. Chaque démonstration peut être explorée en direct et servir de
                point de départ à votre propre site.
              </p>
            </div>

            <Link
              to="/configurateur"
              className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-sm font-medium text-white transition-colors self-start lg:self-auto"
            >
              <LayoutTemplate className="w-4 h-4 text-indigo-400" />
              <span>Découvrir tous les modèles</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-7">
            {showcase.map((proj) => {
              const tpl = designs.find((d) => d.id === proj.designStyle) || designs[0];
              return (
                <article
                  key={proj.id}
                  className="group rounded-2xl surface-card overflow-hidden flex flex-col justify-between hover:border-white/20 transition-all"
                >
                  <div>
                    {/* Visual Website Preview */}
                    <div className="p-3 pb-0">
                      {tpl && (
                        <div className="relative overflow-hidden rounded-xl">
                          <MiniDesignThumbnail
                            design={tpl}
                            accentOverride={proj.accentColor}
                            bgOverride={proj.bgColor}
                            titleOverride={proj.title.split('—')[0].trim()}
                          />
                          <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md bg-black/75 backdrop-blur-md border border-white/15 text-[10.5px] font-medium text-slate-200">
                            Démonstration studio
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Metadata */}
                    <div className="p-5 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-indigo-300 font-medium">{proj.clientSector}</span>
                        <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-slate-300 font-mono-tech text-[11px]">
                          Style {tpl?.name || proj.designStyle}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-white leading-snug">
                        {proj.title}
                      </h3>

                      <p className="text-sm text-slate-400 leading-relaxed">{proj.summary}</p>

                      {/* Main Features */}
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {proj.featuresUsed.slice(0, 4).map((fSlug) => (
                          <span
                            key={fSlug}
                            className="px-2.5 py-1 rounded-md bg-white/[0.035] border border-white/[0.06] text-[11.5px] text-slate-300"
                          >
                            {getFeatureLabel(fSlug)}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-5 pb-5 pt-3 border-t border-white/[0.06] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setDemoViewport('desktop');
                        setInspectedDemo(proj);
                      }}
                      className="flex-1 py-2.5 px-3.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Eye className="w-4 h-4 text-indigo-400" />
                      <span>Découvrir le projet</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => launchShowcaseInConfigurator(proj)}
                      className="py-2.5 px-3.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 text-indigo-200 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      title="Personnaliser à partir de cette démonstration"
                    >
                      <span>Adapter</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. PROCESSUS DE CRÉATION EN 7 ÉTAPES (#methode)
      ===================================================================== */}
      <section id="methode" className="py-16 sm:py-24 bg-[#080A11] border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-3xl space-y-3">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-400">
              Notre méthode
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
              Un parcours clair en 7 étapes, de votre première idée à la mise en ligne.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Tout est pensé pour vous permettre d’avancer sereinement, sans jargon technique et
              avec une visibilité complète à chaque étape.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {processSteps.map((st) => (
              <div
                key={st.num}
                className="p-6 rounded-2xl surface-card flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <span className="inline-block font-mono-tech text-xs font-bold px-2.5 py-1 rounded-md bg-indigo-500/15 text-indigo-300">
                    Étape {st.num}
                  </span>
                  <h3 className="font-display text-base sm:text-lg font-bold text-white">
                    {st.title}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{st.desc}</p>
                </div>
              </div>
            ))}

            {/* Step 7+ Launch Action Card */}
            <div className="p-6 rounded-2xl bg-gradient-to-br from-indigo-600/20 via-[#0E1324] to-[#0A0D18] border border-indigo-400/30 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <span className="text-xs font-mono-tech uppercase tracking-wider text-indigo-300">
                  Prêt à commencer ?
                </span>
                <h3 className="font-display text-lg font-bold text-white">
                  Configurez votre projet à votre rythme
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Vos choix sont conservés automatiquement pendant votre navigation. Aucun
                  engagement financier.
                </p>
              </div>
              <Link
                to="/configurateur"
                className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
              >
                <span>Créer mon site</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          5. PRÉSENTATION COMMERCIALE — POURQUOI INVESTIR DANS UN SITE PRO
      ===================================================================== */}
      <section className="py-16 sm:py-24 border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-24">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-400">
                Impact commercial
              </span>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
                Pourquoi investir dans un site Internet professionnel aujourd’hui ?
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Avant d’appeler une entreprise, de pousser la porte d’un commerce ou de signer un
                devis, la majorité des clients consultent votre présence en ligne sur leur
                téléphone. Un site soigné devient votre meilleur relais commercial au quotidien.
              </p>
              <div className="pt-2">
                <Link
                  to="/configurateur"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-sm font-semibold text-white transition-colors"
                >
                  <span>Obtenir mon devis personnalisé</span>
                  <ArrowRight className="w-4 h-4 text-indigo-400" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[
                {
                  title: 'Crédibilité immédiate',
                  desc: 'Une interface propre, cohérente et rapide rassure instantanément vos prospects sur le sérieux et la fiabilité de votre entreprise.',
                },
                {
                  title: 'Visibilité sur Internet',
                  desc: 'Soyez trouvable lorsque des clients recherchent votre métier, votre nom ou vos prestations dans votre ville et votre secteur.',
                },
                {
                  title: 'Présentation claire des services',
                  desc: 'Expliquez précisément vos offres, vos réalisations, vos tarifs ou votre carte sans dépendre uniquement des réseaux sociaux.',
                },
                {
                  title: 'Réception de demandes qualifiées',
                  desc: 'Captez des demandes de devis, d’appels ou de rendez-vous structurées avec toutes les informations utiles pour répondre vite.',
                },
                {
                  title: 'Disponibilité permanente 24h/24',
                  desc: 'Vos horaires, coordonnées, réponses aux questions fréquentes et formulaires restent accessibles soir et week-end.',
                },
                {
                  title: 'Différenciation concurrentielle',
                  desc: 'Démarquez-vous des pages génériques ou obsolètes grâce à une identité visuelle pensée spécifiquement pour votre activité.',
                },
              ].map((item) => (
                <div key={item.title} className="p-6 rounded-2xl surface-card space-y-2.5">
                  <h3 className="font-display text-base sm:text-lg font-bold text-white">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          6. TARIFICATION & TRANSPARENCE (#tarifs)
      ===================================================================== */}
      <section id="tarifs" className="py-16 sm:py-24 bg-[#080A11] border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-3xl space-y-3">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-400">
              Nos tarifs
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
              Une tarification lisible, cohérente et sans frais cachés.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Les tarifs ci-dessous sont exactement ceux appliqués dans notre configurateur. Vous
              connaissez le prix de départ, ce qui est inclus et le coût exact de chaque option
              supplémentaire avant de demander votre devis.
            </p>
          </div>

          {/* 4 Coherent Pricing Tiers */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
            {pricingTiers.map((tier) => (
              <div
                key={tier.slug}
                className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between transition-all ${
                  tier.highlighted
                    ? 'bg-gradient-to-b from-[#13192E] to-[#0B0F1C] border border-indigo-400/50 shadow-xl shadow-indigo-950/30'
                    : 'surface-card'
                }`}
              >
                <div className="space-y-5">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-xl font-bold text-white">{tier.name}</h3>
                      {tier.highlighted && (
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                          Recommandé
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-400 leading-relaxed min-h-[42px]">
                      {tier.description}
                    </p>
                  </div>

                  {/* Clean Price Block — Zero Fake Crossed-out Price */}
                  <div className="py-4 border-y border-white/[0.07] space-y-1">
                    <div className="text-xs text-slate-400">
                      {tier.isCustomQuote ? 'Sur devis personnalisé, dès' : 'Prix de départ'}
                    </div>
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono-tech text-3xl sm:text-4xl font-bold text-white">
                        {tier.basePrice.toLocaleString('fr-FR')} {settings.currencySymbol}
                      </span>
                      <span className="text-xs font-medium text-slate-400">HT</span>
                    </div>
                    <div className="text-xs text-slate-400 pt-1">
                      {tier.includedPages} pages incluses • +{tier.extraPagePrice}{' '}
                      {settings.currencySymbol} HT / page supp.
                    </div>
                  </div>

                  {/* Included Prestations */}
                  <div className="space-y-2.5">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Prestations incluses
                    </div>
                    <ul className="space-y-2.5 text-sm text-slate-300">
                      {tier.includedFeaturesSummary.map((line, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="pt-6 mt-6 border-t border-white/[0.07] space-y-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      Délai indicatif
                    </span>
                    <span className="text-slate-200 font-medium">{tier.deliveryWeeks}</span>
                  </div>

                  <Link
                    to={`/configurateur?tier=${tier.slug}`}
                    className={`w-full py-3 px-4 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                      tier.highlighted
                        ? 'bg-white hover:bg-slate-100 text-slate-950'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/10'
                    }`}
                  >
                    <span>Configurer cette formule</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Transparency Grid: Options à la carte + Frais récurrents & abonnements externes */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 p-6 sm:p-7 rounded-2xl surface-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-lg font-bold text-white">
                  Exemples d’options supplémentaires à la carte
                </h3>
                <span className="text-xs text-slate-400">
                  Facturées uniquement si sélectionnées
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {samplePaidFeatures.map((feat) => (
                  <div
                    key={feat.slug}
                    className="px-3.5 py-2.5 rounded-xl bg-white/[0.025] border border-white/[0.06] flex items-center justify-between gap-3 text-sm"
                  >
                    <span className="text-slate-200 truncate">{feat.name}</span>
                    <span className="font-mono-tech text-xs font-semibold text-indigo-300 shrink-0">
                      +{feat.price} {settings.currencySymbol} HT
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-400">
                Les {features.filter((f) => f.enabled).length} fonctionnalités disponibles (dont le
                formulaire de contact, l’appel mobile en 1 clic, les réseaux sociaux et la connexion
                d’un domaine existant inclus à 0 €) sont consultables dans l’étape 5 du
                configurateur.
              </p>
            </div>

            <div className="lg:col-span-5 p-6 sm:p-7 rounded-2xl surface-card space-y-4">
              <h3 className="font-display text-lg font-bold text-white">
                Transparence sur les frais récurrents & services externes
              </h3>
              <ul className="space-y-3 text-sm text-slate-300 leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">Aucun abonnement imposé :</strong> la création de
                    votre site est facturée une seule fois selon votre devis validé.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Globe className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">Nom de domaine :</strong> si vous choisissez un
                    nouveau domaine (.fr à 12 € ou .com à 18 €), son renouvellement annuel à partir
                    de la 2e année reste de cet ordre (~12 € à 18 €/an).
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Layers className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <span>
                    <strong className="text-white">Outils externes éventuels :</strong> seuls des
                    services tiers spécifiques choisis par vos soins (ex. logiciel d’e-mailing
                    externe, commission bancaire Stripe sur vos ventes en ligne) relèvent de leur
                    propre éditeur.
                  </span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          7. FAQ PERTINENTE & TRANSPARENTE (#faq)
      ===================================================================== */}
      <section id="faq" className="py-16 sm:py-24 border-b border-white/[0.06]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-3">
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-400">
              Questions fréquentes
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white">
              Tout savoir avant de lancer votre projet
            </h2>
            <p className="text-sm sm:text-base text-slate-400">
              Des réponses claires et conformes à nos véritables prestations.
            </p>
          </div>

          <div className="divide-y divide-white/[0.07] rounded-2xl surface-card overflow-hidden">
            {faqs.map((item) => {
              const isOpen = openFaqId === item.id;
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : item.id)}
                    className="w-full px-5 sm:px-7 py-5 text-left flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="font-display font-semibold text-[15px] sm:text-base text-white">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-400 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-indigo-400' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 sm:px-7 pb-6 text-sm sm:text-[15px] text-slate-300 leading-relaxed animate-fade-up">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          7B. AVIS CLIENTS VÉRIFIÉS APRÈS CONFIRMATION (#avis)
      ===================================================================== */}
      <section id="avis" className="py-16 sm:py-24 bg-[#06080E] border-b border-white/[0.06]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-emerald-400">
              <ThumbsUp className="w-3.5 h-3.5" />
              <span>Avis clients vérifiés</span>
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
              Ils ont testé leur site avant de payer et ont validé avec 👍
            </h2>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Chaque avis ci-dessous est publié directement par un client après réception et
              validation de son site de test.
            </p>
          </div>

          {catalog.reviews && catalog.reviews.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {catalog.reviews.map((rev) => (
                <div
                  key={rev.id}
                  className="p-6 rounded-3xl bg-[#0C0F1A] border border-white/10 flex flex-col justify-between gap-4 shadow-lg"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-4 h-4 ${
                              s <= rev.rating
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-slate-700'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-[11px] font-semibold text-emerald-300">
                        <ThumbsUp className="w-3 h-3" />
                        <span>Site validé</span>
                      </span>
                    </div>
                    <p className="text-sm text-slate-200 leading-relaxed">« {rev.comment} »</p>
                  </div>

                  <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-white">{rev.authorName}</div>
                      {rev.companyName && (
                        <div className="text-slate-400">{rev.companyName}</div>
                      )}
                    </div>
                    {rev.domainChosen && (
                      <span className="font-mono-tech text-[11px] text-indigo-300">
                        {rev.domainChosen}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-7 rounded-3xl bg-[#0C0F1A] border border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="font-display font-bold text-base text-white">
                  Testez votre site gratuitement avant tout paiement
                </div>
                <p className="text-xs sm:text-sm text-slate-400">
                  Envoyez votre demande, recevez votre site de test, votez 👍 et soyez le prochain
                  client vérifié affiché ici !
                </p>
              </div>
              <Link
                to="/configurateur"
                className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm whitespace-nowrap inline-flex items-center gap-2"
              >
                <span>Demander mon site de test</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* =====================================================================
          8. CONTACT & ÉCHANGE SUR VOTRE PROJET (#contact)
      ===================================================================== */}
      <section id="contact" className="py-16 sm:py-24 bg-[#080A11]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Info */}
            <div className="lg:col-span-5 space-y-6">
              <div className="space-y-3">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-400">
                  Contact & Devis
                </span>
                <h2 className="font-display text-2xl sm:text-4xl font-bold text-white leading-tight">
                  Discutons de votre futur site Internet.
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Vous avez une question précise avant de configurer votre site, ou vous préférez
                  nous présenter directement votre besoin ? Écrivez-nous via ce formulaire : votre
                  demande est enregistrée et étudiée par notre équipe.
                </p>
              </div>

              <div className="space-y-3.5 pt-2 text-sm text-slate-300">
                <a
                  href={`mailto:${settings.contactEmail}`}
                  className="flex items-center gap-3 hover:text-white transition-colors"
                >
                  <span className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-indigo-400">
                    <Mail className="w-4 h-4" />
                  </span>
                  <span>{settings.contactEmail}</span>
                </a>
                {settings.contactPhone?.trim() && (
                  <a
                    href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                    className="flex items-center gap-3 hover:text-white transition-colors"
                  >
                    <span className="w-9 h-9 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-indigo-400">
                      <Phone className="w-4 h-4" />
                    </span>
                    <span>{settings.contactPhone}</span>
                  </a>
                )}
              </div>

              <div className="p-5 rounded-2xl surface-card space-y-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Sparkles className="w-4 h-4 text-indigo-400" />
                  <span>Vous souhaitez visualiser votre site dès maintenant ?</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  Utilisez notre configurateur interactif en 7 étapes pour choisir votre design,
                  vos couleurs et vos fonctionnalités avec calcul du tarif en temps réel.
                </p>
                <Link
                  to="/configurateur"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-300 hover:text-white transition-colors"
                >
                  <span>Ouvrir le configurateur</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Right Clean Professional Form */}
            <div className="lg:col-span-7">
              {contactConfirmed ? (
                <div className="p-7 sm:p-9 rounded-3xl surface-elevated space-y-5 animate-fade-up">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div className="space-y-2">
                    <span className="text-xs font-mono-tech text-emerald-300">
                      Référence enregistrée : {contactConfirmed.reference}
                    </span>
                    <h3 className="font-display text-2xl font-bold text-white">
                      Merci, votre demande a bien été transmise.
                    </h3>
                    <p className="text-sm text-slate-300 leading-relaxed">
                      Notre équipe a reçu vos informations pour{' '}
                      <strong className="text-white">{contactConfirmed.projectName}</strong> et
                      reviendra vers vous à l’adresse{' '}
                      <strong className="text-white">{contactEmail}</strong> pour échanger sur votre
                      projet.
                    </p>
                  </div>
                  <div className="pt-2 flex flex-wrap gap-3">
                    <Link
                      to="/configurateur"
                      className="px-5 py-3 rounded-xl bg-white text-slate-950 font-semibold text-sm inline-flex items-center gap-2"
                    >
                      <span>Tester aussi le configurateur</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setContactConfirmed(null);
                        setContactNotes('');
                      }}
                      className="px-4 py-3 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-sm text-slate-300 cursor-pointer"
                    >
                      Envoyer un autre message
                    </button>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleContactSubmit}
                  className="p-6 sm:p-9 rounded-3xl surface-card space-y-5"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label
                        htmlFor="home-company"
                        className="block text-sm font-medium text-white mb-1.5"
                      >
                        Nom de l’entreprise *
                      </label>
                      <input
                        id="home-company"
                        type="text"
                        required
                        value={contactCompany}
                        onChange={(e) => setContactCompany(e.target.value)}
                        placeholder="Ex. Menuiserie Laurent"
                        className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 transition-colors"
                      />
                      <p className="text-xs text-slate-500 mt-1">
                        Le nom commercial ou celui de votre futur projet.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="home-person"
                        className="block text-sm font-medium text-white mb-1.5"
                      >
                        Nom du responsable *
                      </label>
                      <input
                        id="home-person"
                        type="text"
                        required
                        value={contactPerson}
                        onChange={(e) => setContactPerson(e.target.value)}
                        placeholder="Ex. Marc Laurent"
                        className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 transition-colors"
                      />
                      <p className="text-xs text-slate-500 mt-1">
                        L’interlocuteur avec qui nous échangerons.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <label
                        htmlFor="home-email"
                        className="block text-sm font-medium text-white mb-1.5"
                      >
                        Adresse e-mail *
                      </label>
                      <input
                        id="home-email"
                        type="email"
                        required
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="contact@votre-entreprise.fr"
                        className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 transition-colors"
                      />
                      <p className="text-xs text-slate-500 mt-1">
                        Utilisée uniquement pour vous répondre et transmettre votre proposition.
                      </p>
                    </div>

                    <div>
                      <label
                        htmlFor="home-phone"
                        className="block text-sm font-medium text-white mb-1.5"
                      >
                        Téléphone <span className="text-slate-400 font-normal">(optionnel)</span>
                      </label>
                      <input
                        id="home-phone"
                        type="tel"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="06 00 00 00 00"
                        className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 transition-colors"
                      />
                      <p className="text-xs text-slate-500 mt-1">
                        Pratique si vous souhaitez un court point téléphonique.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="home-sector"
                      className="block text-sm font-medium text-white mb-1.5"
                    >
                      Secteur d’activité *
                    </label>
                    <input
                      id="home-sector"
                      type="text"
                      required
                      value={contactSector}
                      onChange={(e) => setContactSector(e.target.value)}
                      placeholder="Ex. Artisan BTP, Restaurant, Boutique, Cabinet de conseil…"
                      className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 transition-colors"
                    />
                    <p className="text-xs text-slate-500 mt-1">
                      Permet d’adapter nos recommandations fonctionnelles à votre métier.
                    </p>
                  </div>

                  <div>
                    <label
                      htmlFor="home-notes"
                      className="block text-sm font-medium text-white mb-1.5"
                    >
                      Informations complémentaires
                    </label>
                    <textarea
                      id="home-notes"
                      rows={4}
                      value={contactNotes}
                      onChange={(e) => setContactNotes(e.target.value)}
                      placeholder="Décrivez brièvement vos objectifs, le type de site souhaité ou vos questions…"
                      className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400 transition-colors"
                    />
                  </div>

                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <span className="text-xs text-slate-400">
                      Réponse personnalisée • Sans engagement
                    </span>
                    <button
                      type="submit"
                      disabled={contactBusy}
                      className="px-6 py-3.5 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-60 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {contactBusy ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span>Envoyer ma demande</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          MODAL D'EXPLORATION INTERACTIVE D'UNE DÉMONSTRATION DU PORTFOLIO
      ===================================================================== */}
      {inspectedDemo && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
          onClick={() => setInspectedDemo(null)}
        >
          <div
            className="w-full max-w-6xl h-[90dvh] rounded-3xl bg-[#0A0D16] border border-white/15 flex flex-col overflow-hidden shadow-2xl animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-[#0D111D]">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-indigo-300">
                  <span>Démonstration interactive ATELIER VECTEUR</span>
                  <span>•</span>
                  <span>{inspectedDemo.clientSector}</span>
                </div>
                <h3 className="font-display font-bold text-sm sm:text-base text-white truncate">
                  {inspectedDemo.title}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <div className="hidden sm:inline-flex rounded-xl bg-[#070910] p-1 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setDemoViewport('desktop')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
                      demoViewport === 'desktop'
                        ? 'bg-white text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Ordinateur</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDemoViewport('mobile')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer flex items-center gap-1.5 ${
                      demoViewport === 'mobile'
                        ? 'bg-white text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Mobile</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => launchShowcaseInConfigurator(inspectedDemo)}
                  className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Personnaliser ce modèle</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setInspectedDemo(null)}
                  className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 cursor-pointer"
                  aria-label="Fermer l’aperçu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-hidden p-2 sm:p-4 bg-[#06070B]">
              <LiveSitePreview
                config={buildShowcaseConfig(inspectedDemo)}
                designs={designs}
                viewport={demoViewport}
                onViewportChange={setDemoViewport}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
