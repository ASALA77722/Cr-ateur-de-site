import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Code2,
  Compass,
  Gauge,
  Layers,
  Lock,
  Palette,
  Sliders,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { createDefaultConfiguration, buildPagesFromTypes, SITE_TYPES } from '../../shared/defaults';
import type { DesignStyleId, ShowcaseProject } from '../../shared/types';
import { LiveSitePreview } from '../components/preview/LiveSitePreview';

const DRAFT_STORAGE_KEY = 'av_configurator_draft_v1';

export const HomePage: React.FC = () => {
  const { catalog } = usePlatform();
  const { settings, pricingTiers, faqs, showcase, designs } = catalog;
  const navigate = useNavigate();
  const location = useLocation();

  // Interactive Hero Live Demo State
  const [heroStyle, setHeroStyle] = useState<DesignStyleId>('futuriste');
  const [openFaqId, setOpenFaqId] = useState<number | null>(faqs[0]?.id ?? 1);
  const [activeServiceIdx, setActiveServiceIdx] = useState<number>(0);

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace('#', '');
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    }
  }, [location.hash]);

  const heroPreviewConfig = React.useMemo(() => {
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
    base.company.companyName = 'Maison Horizon';
    base.company.sector = 'Architecture & Innovation';
    base.company.tagline = 'Concevoir l’exception digitale sur mesure.';
    return base;
  }, [heroStyle, designs]);

  const preloadShowcaseIntoConfigurator = (proj: ShowcaseProject) => {
    const cfg = createDefaultConfiguration();
    const typeDef = SITE_TYPES.find((t) => t.id === proj.siteType) || SITE_TYPES[0];
    const tpl = designs.find((d) => d.id === proj.designStyle) || designs[0];

    cfg.siteType = proj.siteType;
    cfg.designStyle = proj.designStyle;
    cfg.pages = buildPagesFromTypes(typeDef.defaultPages);
    cfg.features = Array.from(new Set(['contact-form', ...proj.featuresUsed]));
    if (tpl) {
      cfg.graphics = {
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

    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(cfg));
    navigate('/configurateur');
  };

  const servicesList = [
    {
      num: '01',
      title: 'Architecture & Sites Vitrines Haute Couture',
      subtitle: 'Présence de marque singulière, crédibilité immédiate et narration éditoriale',
      details:
        'Chaque écran est dessiné autour de votre positionnement unique : hiérarchie visuelle sur mesure, micro-interactions fluides, temps de chargement instantané et adaptation millimétrée aux smartphones comme aux grands écrans.',
      highlights: ['Identité graphique dédiée', 'Responsive iPhone & Retina', 'Structure SEO native'],
      presetType: 'vitrine',
    },
    {
      num: '02',
      title: 'Plateformes E-commerce & Boutiques Convertissantes',
      subtitle: 'Vente en ligne fluide, catalogue autonome et encaissement sécurisé',
      details:
        'Un parcours d’achat pensé pour éliminer toute friction : fiches produits immersives, recherche instantanée, panier persistant, espace client et back-office intuitif pour piloter vos produits et commandes.',
      highlights: ['Catalogue & variantes', 'Tunnel d’achat optimisé', 'Prêt pour Stripe Checkout'],
      presetType: 'boutique',
    },
    {
      num: '03',
      title: 'Systèmes de Réservation & Prise de Rendez-vous',
      subtitle: 'Pour hôtellerie, restauration, immobilier, cabinets et événements',
      details:
        'Captez vos réservations et rendez-vous en direct 24h/24, sans intermédiaire ni commission, grâce à des modules métiers intégrés à votre image.',
      highlights: ['Disponibilités claires', 'Zéro commission externe', 'Notifications instantanées'],
      presetType: 'reservation',
    },
    {
      num: '04',
      title: 'Portails Clients & Applications Web Métier',
      subtitle: 'Authentification sécurisée, tableaux de bord et flux documentaires',
      details:
        'Déployez un véritable outil opérationnel pour vos clients ou partenaires : comptes privés, partage de documents, suivi de dossiers et architecture évolutive.',
      highlights: ['Comptes sécurisés', 'Architecture évolutive', 'Accompagnement technique'],
      presetType: 'personnalise',
    },
  ];

  return (
    <div className="relative overflow-hidden">
      {/* Ambient Precision Lighting */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[-180px] left-1/2 -translate-x-1/2 w-[980px] h-[540px] rounded-full blur-[150px] opacity-30"
        style={{
          background:
            'radial-gradient(circle, rgba(99,102,241,0.55) 0%, rgba(34,211,238,0.22) 48%, transparent 75%)',
        }}
      />

      {/* 1. HERO SECTION */}
      <section className="relative pt-10 pb-20 sm:pt-16 sm:pb-28 lg:pt-20 lg:pb-32 bg-architectural-grid border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            {/* Left Copy */}
            <div className="lg:col-span-6 space-y-7">
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-white/[0.04] border border-white/12 text-xs font-medium text-indigo-200">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                <span>{settings.heroBadge}</span>
              </div>

              <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[3.45rem] tracking-tight text-white leading-[1.07]">
                {settings.heroMainTitle}
              </h1>

              <p className="text-base sm:text-lg text-slate-300/90 leading-relaxed max-w-xl">
                {settings.heroSubtitle}
              </p>

              {/* Primary CTAs */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 pt-1">
                <Link
                  to="/configurateur"
                  className="px-7 py-4 rounded-xl bg-gradient-to-r from-indigo-600 via-indigo-500 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-semibold text-sm sm:text-base shadow-xl shadow-indigo-600/25 transition-all flex items-center justify-center gap-2.5"
                >
                  <Sparkles className="w-5 h-5" />
                  <span>Créer mon site</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <button
                  type="button"
                  onClick={() =>
                    document.getElementById('realisations')?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="px-6 py-4 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/12 text-slate-100 font-medium text-sm sm:text-base transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Découvrir nos réalisations</span>
                </button>
              </div>

              {/* Architectural Trust Strip */}
              <div className="pt-4 grid grid-cols-3 gap-4 border-t border-white/[0.08]">
                <div>
                  <div className="font-mono-tech text-lg sm:text-xl font-bold text-white">100 %</div>
                  <div className="text-xs text-slate-400 mt-0.5">Sur mesure selon vos choix</div>
                </div>
                <div>
                  <div className="font-mono-tech text-lg sm:text-xl font-bold text-white">7 étapes</div>
                  <div className="text-xs text-slate-400 mt-0.5">Configurateur interactif live</div>
                </div>
                <div>
                  <div className="font-mono-tech text-lg sm:text-xl font-bold text-white">Multi-écrans</div>
                  <div className="text-xs text-slate-400 mt-0.5">iPhone, Tablette & Desktop</div>
                </div>
              </div>
            </div>

            {/* Right Interactive Configurator Stage */}
            <div className="lg:col-span-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-indigo-400" />
                  Testez la réactivité de notre moteur de prévisualisation :
                </span>
                <div className="flex items-center gap-1.5">
                  {(['futuriste', 'luxe', 'elegant', 'moderne'] as DesignStyleId[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setHeroStyle(st)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-all cursor-pointer ${
                        heroStyle === st
                          ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/40'
                          : 'bg-white/[0.03] text-slate-400 border border-white/10 hover:text-white'
                      }`}
                    >
                      {st === 'elegant' ? 'Élégant' : st}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-[460px] sm:h-[500px] shadow-2xl shadow-black/70 rounded-2xl overflow-hidden">
                <LiveSitePreview
                  config={heroPreviewConfig}
                  designs={designs}
                  compactChrome
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. AVANTAGES D'UN SITE PROFESSIONNEL SUR MESURE */}
      <section id="avantages" className="py-20 sm:py-28 border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-28">
              <span className="text-xs font-mono-tech uppercase tracking-widest text-indigo-400">
                Valeur stratégique
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight">
                Pourquoi investir dans un site conçu exactement pour votre activité ?
              </h2>
              <p className="text-slate-400 leading-relaxed text-sm sm:text-base">
                Un modèle générique ressemble à celui de vos concurrents. Un site conçu sur mesure
                traduit fidèlement votre exigence, inspire immédiatement confiance à vos visiteurs
                et transforme leur attention en demandes concrètes.
              </p>
              <div className="pt-2">
                <Link
                  to="/configurateur"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-300 hover:text-white transition-colors"
                >
                  <span>Composer l’architecture de mon futur site</span>
                  <ArrowUpRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Clean Architectural Ledger Rows (Zero bloated card spam) */}
            <div className="lg:col-span-7 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {[
                {
                  icon: Palette,
                  title: 'Identité singulière & Crédibilité immédiate',
                  desc: 'En moins de trois secondes, vos visiteurs jugent le sérieux de votre entreprise. Vos couleurs, votre typographie et votre structure reflètent votre véritable niveau de qualité.',
                  metric: 'Image sur mesure',
                },
                {
                  icon: Gauge,
                  title: 'Vitesse d’affichage & Référencement naturel',
                  desc: 'Code propre et allégé, structure sémantique rigoureuse et performances optimales pour maximiser votre visibilité sur les moteurs de recherche.',
                  metric: 'Architecture haute performance',
                },
                {
                  icon: Smartphone,
                  title: 'Ergonomie native sur iPhone, Smartphone & Tablette',
                  desc: 'Plus de 68 % des consultations web s’effectuent sur mobile. Chaque bouton, menu et formulaire est calibré pour une navigation tactile fluide.',
                  metric: '100 % Mobile-First',
                },
                {
                  icon: Lock,
                  title: 'Évolutivité & Propriété complète',
                  desc: 'Votre plateforme évolue au rythme de votre croissance : ajout de nouvelles pages, boutique en ligne, réservation ou espace client, sans repartir de zéro.',
                  metric: 'Pérennité garantie',
                },
              ].map((item, idx) => {
                const Icon = item.icon;
                return (
                  <div
                    key={idx}
                    className="py-7 flex flex-col sm:flex-row sm:items-start gap-5 group"
                  >
                    <div className="w-11 h-11 rounded-xl bg-indigo-500/10 border border-indigo-400/20 flex items-center justify-center shrink-0 text-indigo-300 group-hover:bg-indigo-500/20 transition-colors">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="flex-1 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-lg font-display font-semibold text-white">
                          {item.title}
                        </h3>
                        <span className="text-[11px] font-mono-tech px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/10 text-slate-300">
                          {item.metric}
                        </span>
                      </div>
                      <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 3. NOS SERVICES SUR MESURE (Interactive Split Explorer) */}
      <section id="services" className="py-20 sm:py-28 bg-[#090B13] border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-3xl space-y-3">
            <span className="text-xs font-mono-tech uppercase tracking-widest text-cyan-400">
              Savoir-faire & Ingénierie
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
              Une maîtrise complète, du design d’interface au développement métier.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-between divide-y divide-white/[0.07] border border-white/10 rounded-2xl bg-[#0C0F1A] overflow-hidden">
              {servicesList.map((srv, idx) => {
                const active = activeServiceIdx === idx;
                return (
                  <button
                    key={srv.num}
                    type="button"
                    onClick={() => setActiveServiceIdx(idx)}
                    className={`p-5 sm:p-6 text-left transition-all cursor-pointer flex items-start gap-4 ${
                      active
                        ? 'bg-indigo-500/[0.11] border-l-2 border-l-indigo-400'
                        : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <span className="font-mono-tech text-xs text-indigo-400 pt-1">{srv.num}</span>
                    <div className="space-y-1">
                      <div className="font-display font-semibold text-base text-white">
                        {srv.title}
                      </div>
                      <div className="text-xs text-slate-400">{srv.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-gradient-to-br from-[#101424] to-[#0A0D17] p-7 sm:p-10 flex flex-col justify-between gap-8">
              <div className="space-y-5">
                <div className="inline-flex items-center gap-2 text-xs font-mono-tech text-cyan-300 bg-cyan-500/10 border border-cyan-400/20 px-3 py-1 rounded-full">
                  <Code2 className="w-3.5 h-3.5" />
                  <span>Pôle d’expertise {servicesList[activeServiceIdx].num}</span>
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                  {servicesList[activeServiceIdx].title}
                </h3>
                <p className="text-slate-300 leading-relaxed text-sm sm:text-base">
                  {servicesList[activeServiceIdx].details}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  {servicesList[activeServiceIdx].highlights.map((h) => (
                    <div
                      key={h}
                      className="px-3.5 py-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-medium text-slate-200 flex items-center gap-2"
                    >
                      <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{h}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
                <span className="text-xs text-slate-400">
                  Pré-configurer automatiquement ce type de site dans l’éditeur :
                </span>
                <Link
                  to={`/configurateur?type=${servicesList[activeServiceIdx].presetType}`}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <span>Lancer avec cette base</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. EXEMPLES DE RÉALISATIONS */}
      <section id="realisations" className="py-20 sm:py-28 border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <span className="text-xs font-mono-tech uppercase tracking-widest text-indigo-400">
                Inspirations & Réalisations
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                Des univers contrastés, façonnés pour chaque secteur.
              </h2>
              <p className="text-sm sm:text-base text-slate-400">
                Explorez quelques architectures types et chargez celle qui vous inspire directement
                dans le configurateur pour la personnaliser à votre image.
              </p>
            </div>
            <Link
              to="/configurateur"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-sm font-medium text-white self-start md:self-auto"
            >
              <Compass className="w-4 h-4 text-indigo-400" />
              <span>Partir d’une page blanche</span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
            {showcase.map((proj) => (
              <article
                key={proj.id}
                className="group rounded-2xl border border-white/10 bg-[#0B0E18] overflow-hidden flex flex-col justify-between hover:border-indigo-400/40 transition-all"
              >
                {/* Architectural Visual Banner */}
                <div
                  className="p-6 sm:p-7 border-b border-white/10 relative overflow-hidden"
                  style={{ backgroundColor: proj.bgColor }}
                >
                  <div
                    className="absolute -right-10 -top-10 w-44 h-44 rounded-full blur-3xl opacity-30"
                    style={{ backgroundColor: proj.accentColor }}
                  />
                  <div className="relative z-10 flex items-center justify-between gap-2 mb-6">
                    <span
                      className="px-2.5 py-1 rounded-md text-[11px] font-semibold uppercase tracking-wider"
                      style={{
                        backgroundColor: `${proj.accentColor}22`,
                        color: proj.accentColor,
                      }}
                    >
                      {proj.clientSector}
                    </span>
                    <span className="text-[11px] font-mono-tech text-slate-300/80 capitalize px-2.5 py-1 rounded bg-black/40 border border-white/10">
                      Style {proj.designStyle}
                    </span>
                  </div>

                  <div className="relative z-10 space-y-2">
                    <h3 className="font-display text-2xl font-bold text-white">{proj.title}</h3>
                    <p className="text-xs font-mono-tech text-slate-300/90">{proj.metrics}</p>
                  </div>
                </div>

                {/* Details & Preload Action */}
                <div className="p-6 sm:p-7 space-y-5 flex-1 flex flex-col justify-between">
                  <p className="text-sm text-slate-300 leading-relaxed">{proj.summary}</p>

                  <div className="pt-3 border-t border-white/[0.07] flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-400">
                      {proj.featuresUsed.length} modules métiers intégrés
                    </span>
                    <button
                      type="button"
                      onClick={() => preloadShowcaseIntoConfigurator(proj)}
                      className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-indigo-300 hover:text-white transition-colors cursor-pointer"
                    >
                      <span>Personnaliser ce modèle</span>
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 5. ÉTAPES DE COMMANDE */}
      <section id="etapes" className="py-20 sm:py-28 bg-[#090B13] border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-14">
          <div className="max-w-2xl space-y-3">
            <span className="text-xs font-mono-tech uppercase tracking-widest text-cyan-400">
              Parcours transparent
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
              De votre vision à la mise en ligne, en 4 étapes maîtrisées.
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                step: '01',
                title: 'Configuration visuelle',
                desc: 'Choisissez votre type de site, votre style, vos couleurs, vos pages et vos fonctionnalités avec aperçu en direct.',
              },
              {
                step: '02',
                title: 'Sauvegarde & Devis',
                desc: 'Enregistrez votre projet dans votre espace personnel et demandez votre devis détaillé en un clic.',
              },
              {
                step: '03',
                title: 'Validation & Commande',
                desc: 'Consultez la proposition chiffrée par notre équipe, ajustez votre configuration si besoin et validez votre commande.',
              },
              {
                step: '04',
                title: 'Réalisation & Livraison',
                desc: 'Suivez chaque jalon de développement depuis votre espace client jusqu’aux tests finaux et à la mise en ligne.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="relative p-6 rounded-2xl border border-white/10 bg-[#0D101C] space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-2xl font-bold text-indigo-400">
                    {item.step}
                  </span>
                  <Layers className="w-4 h-4 text-slate-500" />
                </div>
                <h3 className="font-display text-lg font-bold text-white">{item.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6. TARIFICATION TRANSPARENTE */}
      <section id="tarifs" className="py-20 sm:py-28 border-b border-white/[0.07]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-xs font-mono-tech font-semibold text-emerald-300">
              <span>TARIFS DIRECT STUDIO • -75 % SOUS LES PRIX DU MARCHÉ</span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
              La qualité d’une grande agence, 75 % moins cher que le marché.
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">{settings.pricingDisclaimer}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
            {pricingTiers.map((tier) => (
              <div
                key={tier.slug}
                className={`rounded-2xl p-6 sm:p-7 flex flex-col justify-between border transition-all ${
                  tier.highlighted
                    ? 'bg-gradient-to-b from-indigo-950/50 to-[#0C0F1C] border-indigo-400/50 shadow-xl shadow-indigo-950/30'
                    : 'bg-[#0B0E18] border-white/10'
                }`}
              >
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-white">{tier.name}</h3>
                    {tier.highlighted && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-indigo-500 text-white">
                        Recommandé
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-400 min-h-[36px]">{tier.description}</p>

                  <div className="pt-2 border-t border-white/[0.08]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] uppercase tracking-wider text-slate-400">
                        {tier.isCustomQuote ? 'Base estimative dès' : 'Notre tarif dès'}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-mono-tech font-bold bg-emerald-500/15 border border-emerald-400/30 text-emerald-300">
                        -75 % vs marché
                      </span>
                    </div>
                    {tier.marketReferencePrice && tier.marketReferencePrice > tier.basePrice && (
                      <div className="text-xs text-slate-500 mt-1">
                        Prix moyen marché :{' '}
                        <span className="line-through font-mono-tech text-slate-400">
                          {tier.marketReferencePrice.toLocaleString('fr-FR')} {settings.currencySymbol} HT
                        </span>
                      </div>
                    )}
                    <div className="mt-0.5 flex items-baseline gap-1.5">
                      <span className="font-mono-tech text-3xl font-bold text-white">
                        {tier.basePrice.toLocaleString('fr-FR')} {settings.currencySymbol}
                      </span>
                      <span className="text-xs text-slate-400">HT</span>
                    </div>
                    <div className="text-[11px] text-slate-400 mt-1">
                      {tier.includedPages} pages incluses • +{tier.extraPagePrice}{' '}
                      {settings.currencySymbol}/page supp.
                    </div>
                  </div>

                  <ul className="space-y-2.5 pt-2 text-xs text-slate-300">
                    {tier.includedFeaturesSummary.map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Check className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-6 mt-6 border-t border-white/[0.08] space-y-3">
                  <div className="text-[11px] font-mono-tech text-slate-400">
                    Délai indicatif : {tier.deliveryWeeks}
                  </div>
                  <Link
                    to={`/configurateur?tier=${tier.slug}`}
                    className={`w-full py-3 px-4 rounded-xl text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${
                      tier.highlighted
                        ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-white border border-white/10'
                    }`}
                  >
                    <span>Configurer sur cette base</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. FAQ */}
      <section id="faq" className="py-20 sm:py-28 bg-[#090B13] border-b border-white/[0.07]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-3">
            <span className="text-xs font-mono-tech uppercase tracking-widest text-indigo-400">
              Questions fréquentes
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
              Tout savoir avant de concevoir votre projet.
            </h2>
          </div>

          <div className="divide-y divide-white/10 border border-white/10 rounded-2xl bg-[#0C0F1A] overflow-hidden">
            {faqs.map((faq) => {
              const isOpen = openFaqId === faq.id;
              return (
                <div key={faq.id}>
                  <button
                    type="button"
                    onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                    className="w-full px-6 py-5 text-left flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="font-display font-semibold text-sm sm:text-base text-white">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-slate-400 shrink-0 transition-transform ${
                        isOpen ? 'rotate-180 text-indigo-400' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-6 pb-5 text-sm text-slate-300 leading-relaxed">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FINAL CALL TO ACTION BANNER */}
      <section className="py-20 sm:py-24">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="rounded-3xl border border-indigo-400/25 bg-gradient-to-br from-indigo-950/60 via-[#0D1120] to-[#080B14] p-8 sm:p-12 lg:p-14 text-center space-y-6 relative overflow-hidden">
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white max-w-2xl mx-auto leading-tight">
              Prêt à donner vie à votre futur site Internet ?
            </h2>
            <p className="text-slate-300 max-w-xl mx-auto text-sm sm:text-base">
              Ouvrez notre configurateur interactif, testez librement les styles, couleurs et
              fonctionnalités en direct, puis demandez votre devis personnalisé sans engagement.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 pt-2">
              <Link
                to="/configurateur"
                className="w-full sm:w-auto px-8 py-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm sm:text-base shadow-xl shadow-indigo-600/30 inline-flex items-center justify-center gap-2"
              >
                <Sparkles className="w-5 h-5" />
                <span>Lancer le configurateur maintenant</span>
              </Link>
              <Link
                to="/espace-client"
                className="w-full sm:w-auto px-6 py-4 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 font-medium text-sm sm:text-base inline-flex items-center justify-center"
              >
                Accéder à mon espace client
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
