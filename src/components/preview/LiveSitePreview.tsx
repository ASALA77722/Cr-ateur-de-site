import { FeatureLiveMiniDemo, SIGNATURE_FEATURES } from '../FeatureLiveMiniDemo';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Globe,
  Image as ImageIcon,
  Lock,
  Mail,
  MapPin,
  Menu as MenuIcon,
  MessageCircle,
  Monitor,
  Phone,
  Play,
  Search,
  ShoppingBag,
  Smartphone,
  Star,
  Tablet,
  User,
  ArrowRight,
  Sparkles,
  X,
} from 'lucide-react';
import { SITE_TYPES } from '../../../shared/defaults';
import type {
  DesignTemplate,
  FontFamilyId,
  SiteConfigurationData,
  SitePageItem,
} from '../../../shared/types';

export type PreviewViewport = 'desktop' | 'tablet' | 'mobile';

interface LiveSitePreviewProps {
  config: SiteConfigurationData;
  designs: DesignTemplate[];
  viewport?: PreviewViewport;
  onViewportChange?: (vp: PreviewViewport) => void;
  compactChrome?: boolean;
  frameless?: boolean;
}

function isLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.58;
}

function getFontClass(font: FontFamilyId): string {
  switch (font) {
    case 'Plus Jakarta Sans':
      return 'cfg-font-jakarta';
    case 'Space Grotesk':
      return 'cfg-font-space';
    case 'Syne':
      return 'cfg-font-syne';
    case 'Playfair Display':
      return 'cfg-font-playfair';
    case 'Cormorant Garamond':
      return 'cfg-font-cormorant';
    case 'DM Sans':
      return 'cfg-font-dmsans';
    case 'JetBrains Mono':
      return 'cfg-font-mono';
    default:
      return 'cfg-font-inter';
  }
}

export const LiveSitePreview: React.FC<LiveSitePreviewProps> = ({
  config,
  designs,
  viewport: controlledViewport,
  onViewportChange,
  compactChrome = false,
  frameless = false,
}) => {
  const [internalViewport, setInternalViewport] = useState<PreviewViewport>('desktop');
  const viewport = controlledViewport ?? internalViewport;
  const setViewport = (vp: PreviewViewport) => {
    setInternalViewport(vp);
    onViewportChange?.(vp);
  };

  const [activePageId, setActivePageId] = useState<string>(config.pages[0]?.id || 'accueil-1');
  const [previewLang, setPreviewLang] = useState<'FR' | 'EN'>('FR');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cartCount, setCartCount] = useState(2);
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    if (!config.pages.some((p) => p.id === activePageId)) {
      setActivePageId(config.pages[0]?.id || 'accueil-1');
    }
  }, [config.pages, activePageId]);

  const activePage: SitePageItem =
    config.pages.find((p) => p.id === activePageId) ||
    config.pages[0] || {
      id: 'accueil-1',
      type: 'accueil',
      title: 'Accueil',
      slug: '/',
    };

  const siteTypeInfo = useMemo(
    () => SITE_TYPES.find((t) => t.id === config.siteType) || SITE_TYPES[0],
    [config.siteType]
  );

  const designInfo = useMemo(
    () => designs.find((d) => d.id === config.designStyle) || designs[0],
    [designs, config.designStyle]
  );

  const { graphics, company, features } = config;
  const hasFeature = (slug: string) => features.includes(slug);

  const isBgLight = isLightColor(graphics.backgroundColor);
  const isBtnLight = isLightColor(graphics.buttonColor);

  const cardBg =
    graphics.cardStyle === 'flat'
      ? 'transparent'
      : graphics.cardStyle === 'elevated'
      ? isBgLight
        ? 'rgba(15, 23, 42, 0.065)'
        : 'rgba(255, 255, 255, 0.075)'
      : graphics.cardStyle === 'bordered'
      ? isBgLight
        ? 'rgba(15, 23, 42, 0.015)'
        : 'rgba(255, 255, 255, 0.02)'
      : isBgLight
      ? 'rgba(15, 23, 42, 0.038)'
      : 'rgba(255, 255, 255, 0.048)';

  const cardBorder =
    graphics.cardStyle === 'flat'
      ? 'transparent'
      : graphics.cardStyle === 'bordered'
      ? `${graphics.primaryColor}50`
      : config.designStyle === 'industriel'
      ? `${graphics.primaryColor}55`
      : config.designStyle === 'luxe'
      ? `${graphics.primaryColor}40`
      : isBgLight
      ? 'rgba(15, 23, 42, 0.10)'
      : 'rgba(255, 255, 255, 0.10)';

  const mutedText = isBgLight ? 'rgba(15, 23, 42, 0.66)' : 'rgba(248, 250, 252, 0.68)';

  const brandDisplay = company.companyName.trim() || siteTypeInfo.sampleCompanyName;
  const sectorDisplay = company.sector.trim() || siteTypeInfo.sampleSector;
  const heroTitle =
    previewLang === 'EN'
      ? `${brandDisplay} — Bespoke Excellence`
      : company.tagline.trim() || siteTypeInfo.sampleHeroTitle;
  const heroDesc =
    company.description.trim() || siteTypeInfo.sampleHeroSubtitle;

  const domainSlug = brandDisplay
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'votre-entreprise';

  const fontSizeMultiplier =
    graphics.fontSize === 'compact'
      ? 0.9
      : graphics.fontSize === 'confortable'
      ? 1.07
      : graphics.fontSize === 'grand'
      ? 1.14
      : 1;

  const sectionPadding =
    graphics.spacing === 'compact'
      ? 'py-6 px-4 sm:px-6'
      : graphics.spacing === 'spacious'
      ? 'py-12 px-5 sm:px-8'
      : graphics.spacing === 'editorial'
      ? 'py-14 px-6 sm:px-10'
      : 'py-9 px-5 sm:px-7';

  const buttonRadiusPx =
    graphics.buttonShape === 'square'
      ? 0
      : graphics.buttonShape === 'soft'
      ? 6
      : graphics.buttonShape === 'rounded'
      ? 12
      : graphics.buttonShape === 'pill'
      ? 9999
      : graphics.borderRadius;

  const primaryButtonStyle: React.CSSProperties =
    graphics.buttonShape === 'outline'
      ? {
          backgroundColor: 'transparent',
          color: graphics.buttonColor,
          border: `1.5px solid ${graphics.buttonColor}`,
          borderRadius: `${graphics.borderRadius}px`,
        }
      : {
          backgroundColor: graphics.buttonColor,
          color: isBtnLight ? '#09090B' : '#FFFFFF',
          borderRadius: `${buttonRadiusPx}px`,
        };

  const uploadedPhotos = useMemo(
    () => (company.documents || []).filter((d) => d.category === 'photo'),
    [company.documents]
  );

  const isMobileFrame = viewport === 'mobile';
  const isTabletFrame = viewport === 'tablet';

  return (
    <div className="flex flex-col h-full w-full">
      {/* Top Studio Preview Toolbar */}
      {!compactChrome && !frameless && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#0A0D15] border border-white/[0.08] rounded-t-2xl">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            <span className="text-xs font-medium text-slate-200 truncate">
              Aperçu temps réel
            </span>
            <span className="hidden xl:inline-block text-[11px] font-mono-tech text-slate-400 px-2 py-0.5 rounded-md bg-white/[0.04]">
              {designInfo?.name} • {graphics.fontFamily}
            </span>
          </div>

          {/* Device Mode Switcher */}
          <div
            className="inline-flex items-center rounded-xl bg-[#070910] p-1 border border-white/10"
            role="group"
            aria-label="Mode d’affichage de l’aperçu"
          >
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                viewport === 'desktop'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Mode Ordinateur"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ordinateur</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('tablet')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                viewport === 'tablet'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Mode Tablette"
            >
              <Tablet className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Tablette</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                viewport === 'mobile'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
              title="Mode Smartphone (iPhone)"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Smartphone</span>
            </button>
          </div>
        </div>
      )}

      {/* Quick Interactive Page Bar */}
      {!compactChrome && !frameless && (
        <div className="flex items-center gap-1.5 px-3 py-2 bg-[#090B14] border-x border-b border-white/10 overflow-x-auto">
          <span className="text-[11px] text-slate-500 shrink-0 mr-1">Pages du site :</span>
          {config.pages.map((page) => {
            const active = page.id === activePage.id;
            return (
              <button
                key={page.id}
                type="button"
                onClick={() => {
                  setActivePageId(page.id);
                  setMobileMenuOpen(false);
                }}
                className={`px-2.5 py-1 rounded-md text-xs whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-400/40 font-medium'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                {page.title}
              </button>
            );
          })}
        </div>
      )}

      {/* Viewport Stage */}
      <div
        className={`flex-1 flex justify-center items-start ${
          frameless
            ? 'w-full'
            : compactChrome
            ? 'bg-[#06070C] bg-architectural-grid rounded-2xl border border-white/10 p-0 overflow-y-auto'
            : 'bg-[#06070C] bg-architectural-grid border-x border-b border-white/10 rounded-b-2xl p-2 sm:p-4 overflow-y-auto'
        }`}
      >
        <div
          className={`transition-all duration-300 w-full ${
            frameless
              ? 'w-full'
              : isMobileFrame
              ? 'max-w-[375px] rounded-[36px] border-[6px] border-[#1E2233] shadow-2xl overflow-hidden my-1'
              : isTabletFrame
              ? 'max-w-[740px] rounded-[24px] border-[5px] border-[#1E2233] shadow-2xl overflow-hidden my-1'
              : 'w-full rounded-xl border border-white/12 shadow-2xl overflow-hidden'
          }`}
        >
          {/* Simulated Device Top Bar */}
          {!frameless &&
            (isMobileFrame ? (
              <div className="bg-[#0B0D14] text-white px-5 pt-2 pb-1.5 flex items-center justify-between text-[10px] font-mono-tech border-b border-white/10">
                <span>09:41</span>
                <div className="w-20 h-4 rounded-full bg-black border border-white/10" />
                <span>5G • 100%</span>
              </div>
            ) : (
              <div className="bg-[#111420] px-3.5 py-2 flex items-center gap-3 border-b border-white/10">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/75" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/75" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/75" />
                </div>
                <div className="flex-1 max-w-md mx-auto bg-[#080A11] border border-white/10 rounded-md px-3 py-1 flex items-center justify-center gap-1.5 text-[11px] font-mono-tech text-slate-400 truncate">
                  <Lock className="w-3 h-3 text-emerald-400 shrink-0" />
                  <span className="truncate">
                    https://
                    {company.domainName?.trim().replace(/^https?:\/\//, '') ||
                      `${domainSlug}${company.domainExtension === '.com' ? '.com' : '.fr'}`}
                    {activePage.slug === '/' ? '' : activePage.slug}
                  </span>
                </div>
                <div className="w-10 text-right text-[10px] font-mono-tech text-slate-500">
                  {isTabletFrame ? '768px' : '1440px'}
                </div>
              </div>
            ))}

          {/* LIVE RENDERED CLIENT WEBSITE */}
          <div
            className={`${getFontClass(graphics.fontFamily)} relative ${
              frameless ? 'min-h-dvh' : 'min-h-[520px]'
            } transition-colors duration-200`}
            style={{
              backgroundColor: graphics.backgroundColor,
              color: graphics.textColor,
              fontSize: `${fontSizeMultiplier}rem`,
            }}
          >
            {/* Optional Futuristic / Creative Subtle Glow */}
            {(config.designStyle === 'futuriste' || config.designStyle === 'creatif') && (
              <div
                className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-3/4 h-48 blur-3xl opacity-25"
                style={{
                  background: `radial-gradient(circle, ${graphics.primaryColor}, ${graphics.secondaryColor}, transparent)`,
                }}
              />
            )}

            {/* Optional Top Promo Announcement Banner */}
            {(graphics.promoBannerText?.trim() || hasFeature('promo-popup')) && (
              <div
                className="relative z-20 px-3 py-1.5 text-[11px] font-semibold text-center flex items-center justify-center gap-2"
                style={{
                  backgroundColor: graphics.primaryColor,
                  color: isLightColor(graphics.primaryColor) ? '#09090B' : '#FFFFFF',
                }}
              >
                <Sparkles className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {graphics.promoBannerText?.trim() ||
                    `Offre spéciale bienvenue chez ${brandDisplay} — Contactez-nous dès aujourd'hui`}
                </span>
              </div>
            )}

            {/* Simulated Website Header (Adapts to menuStyle + mobile viewport) */}
            <header
              className={`relative z-20 transition-all ${
                graphics.menuStyle === 'floating' && !isMobileFrame
                  ? 'pt-3 px-4'
                  : 'border-b'
              }`}
              style={{ borderColor: cardBorder }}
            >
              {graphics.menuStyle === 'split' && !isMobileFrame && (
                <div
                  className="px-5 py-1.5 text-[11px] flex items-center justify-between border-b"
                  style={{ borderColor: cardBorder, color: mutedText }}
                >
                  <span>{sectorDisplay}</span>
                  <div className="flex items-center gap-3">
                    {company.phone && <span>{company.phone}</span>}
                    {company.email && <span>{company.email}</span>}
                  </div>
                </div>
              )}

              <div
                className={`px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 ${
                  graphics.menuStyle === 'floating' && !isMobileFrame
                    ? 'border shadow-lg backdrop-blur-md'
                    : ''
                } ${graphics.menuStyle === 'centered' && !isMobileFrame ? 'flex-col gap-2.5' : ''}`}
                style={
                  graphics.menuStyle === 'floating' && !isMobileFrame
                    ? {
                        backgroundColor: cardBg,
                        borderColor: cardBorder,
                        borderRadius: `${Math.max(12, graphics.borderRadius)}px`,
                      }
                    : undefined
                }
              >
                {/* Brand / Logo */}
                <button
                  type="button"
                  onClick={() => setActivePageId(config.pages[0]?.id || 'accueil-1')}
                  className="flex items-center gap-2.5 text-left cursor-pointer"
                >
                  {company.logoUrl ? (
                    <img
                      src={company.logoUrl}
                      alt={brandDisplay}
                      className="h-8 w-8 object-contain rounded"
                    />
                  ) : (
                    <span
                      className="w-7 h-7 flex items-center justify-center font-bold text-xs shrink-0"
                      style={{
                        backgroundColor: graphics.primaryColor,
                        color: isLightColor(graphics.primaryColor) ? '#09090B' : '#FFFFFF',
                        borderRadius: `${Math.min(10, graphics.borderRadius)}px`,
                      }}
                    >
                      {brandDisplay.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <span className="font-bold tracking-tight text-sm sm:text-base">
                    {brandDisplay}
                  </span>
                </button>

                {/* Navigation Links inside Preview */}
                {!isMobileFrame && graphics.menuStyle !== 'minimal' ? (
                  <nav className="hidden sm:flex flex-wrap items-center justify-center gap-1 sm:gap-2">
                    {config.pages.slice(0, 7).map((p) => {
                      const isCurrent = p.id === activePage.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setActivePageId(p.id)}
                          className="px-2.5 py-1 text-xs font-medium transition-opacity cursor-pointer"
                          style={{
                            color: isCurrent ? graphics.primaryColor : graphics.textColor,
                            opacity: isCurrent ? 1 : 0.78,
                            borderBottom: isCurrent
                              ? `2px solid ${graphics.primaryColor}`
                              : '2px solid transparent',
                          }}
                        >
                          {p.title}
                        </button>
                      );
                    })}
                  </nav>
                ) : null}

                {/* Utility Icons driven by Step 5 Features */}
                <div className="flex items-center gap-2">
                  {hasFeature('search-bar') && (
                    <button
                      type="button"
                      onClick={() => setSearchOpen((v) => !v)}
                      className="p-1.5 opacity-80 hover:opacity-100 cursor-pointer"
                      title="Barre de recherche"
                    >
                      <Search className="w-4 h-4" />
                    </button>
                  )}

                  {hasFeature('multilingual') && (
                    <button
                      type="button"
                      onClick={() => setPreviewLang((l) => (l === 'FR' ? 'EN' : 'FR'))}
                      className="px-2 py-0.5 text-[10px] font-bold border cursor-pointer flex items-center gap-1"
                      style={{
                        borderColor: cardBorder,
                        borderRadius: `${Math.min(8, graphics.borderRadius)}px`,
                      }}
                      title="Commutateur multilingue"
                    >
                      <Globe className="w-3 h-3" />
                      {previewLang}
                    </button>
                  )}

                  {(hasFeature('user-login') || hasFeature('client-portal')) && (
                    <span
                      className="p-1.5 opacity-80"
                      title="Connexion / Espace membre"
                    >
                      <User className="w-4 h-4" />
                    </span>
                  )}

                  {(hasFeature('cart') || hasFeature('shop')) && (
                    <button
                      type="button"
                      onClick={() => setCartCount((c) => c + 1)}
                      className="relative p-1.5 opacity-90 cursor-pointer"
                      title="Panier e-commerce"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span
                        className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center"
                        style={{
                          backgroundColor: graphics.primaryColor,
                          color: isLightColor(graphics.primaryColor) ? '#09090B' : '#FFFFFF',
                        }}
                      >
                        {cartCount}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen((o) => !o)}
                    className={`p-1.5 border cursor-pointer ${
                      isMobileFrame || graphics.menuStyle === 'minimal' ? 'inline-flex' : 'inline-flex sm:hidden'
                    }`}
                    style={{
                      borderColor: cardBorder,
                      borderRadius: `${Math.min(8, graphics.borderRadius)}px`,
                    }}
                    aria-label="Menu du site prévisualisé"
                  >
                    {mobileMenuOpen ? (
                      <X className="w-4 h-4" />
                    ) : (
                      <MenuIcon className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Search Bar Drawer inside Preview */}
              {searchOpen && hasFeature('search-bar') && (
                <div
                  className="px-5 py-2.5 border-t flex items-center gap-2"
                  style={{ borderColor: cardBorder, backgroundColor: cardBg }}
                >
                  <Search className="w-3.5 h-3.5 opacity-60" />
                  <input
                    type="text"
                    readOnly
                    value={`Rechercher sur ${brandDisplay}...`}
                    className="bg-transparent text-xs w-full outline-none opacity-75"
                  />
                </div>
              )}

              {/* Burger Menu Drawer inside Preview */}
              {mobileMenuOpen && (
                <div
                  className="px-4 py-3 border-t flex flex-col gap-1"
                  style={{ borderColor: cardBorder, backgroundColor: cardBg }}
                >
                  {config.pages.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setActivePageId(p.id);
                        setMobileMenuOpen(false);
                      }}
                      className="text-left px-2.5 py-1.5 text-xs font-medium rounded cursor-pointer"
                      style={{
                        backgroundColor:
                          p.id === activePage.id ? `${graphics.primaryColor}22` : 'transparent',
                        color:
                          p.id === activePage.id ? graphics.primaryColor : graphics.textColor,
                      }}
                    >
                      {p.title}
                    </button>
                  ))}
                </div>
              )}
            </header>

            {/* DYNAMIC MULTI-PAGE BODY */}
            <main className="relative z-10">
              {activePage.type === 'accueil' && (
                <>
                  {/* HERO SECTION (Adapts to heroLayout + designStyle layoutVariant + mobile) */}
                  <section className={sectionPadding}>
                    <div
                      className={
                        !isMobileFrame &&
                        ((graphics.heroLayout || designInfo?.layoutVariant) === 'split' ||
                          designInfo?.layoutVariant === 'brutalist' ||
                          designInfo?.layoutVariant === 'bento') &&
                        graphics.heroLayout !== 'centered' &&
                        graphics.heroLayout !== 'immersive' &&
                        graphics.heroLayout !== 'minimal'
                          ? 'grid grid-cols-1 sm:grid-cols-12 gap-6 items-center'
                          : (graphics.heroLayout || designInfo?.layoutVariant) === 'centered'
                          ? 'max-w-xl mx-auto text-center space-y-5'
                          : 'space-y-5'
                      }
                    >
                      <div
                        className={
                          !isMobileFrame &&
                          ((graphics.heroLayout || designInfo?.layoutVariant) === 'split' ||
                            designInfo?.layoutVariant === 'brutalist' ||
                            designInfo?.layoutVariant === 'bento') &&
                          graphics.heroLayout !== 'centered' &&
                          graphics.heroLayout !== 'immersive' &&
                          graphics.heroLayout !== 'minimal'
                            ? 'sm:col-span-7 space-y-4'
                            : 'space-y-4'
                        }
                      >
                        <div
                          className={`flex flex-wrap items-center gap-2 ${
                            (graphics.heroLayout || designInfo?.layoutVariant) === 'centered'
                              ? 'justify-center'
                              : ''
                          }`}
                        >
                          <span
                            className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold tracking-wide uppercase"
                            style={{
                              backgroundColor: `${graphics.primaryColor}1E`,
                              color: graphics.primaryColor,
                              borderRadius: `${Math.min(999, graphics.borderRadius + 4)}px`,
                            }}
                          >
                            <Sparkles className="w-3 h-3" />
                            {sectorDisplay}
                            {company.cityZone?.trim() ? ` • ${company.cityZone.trim()}` : ''}
                          </span>

                          {(hasFeature('google-reviews') || hasFeature('customer-reviews')) && (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold border"
                              style={{
                                backgroundColor: cardBg,
                                borderColor: cardBorder,
                                borderRadius: `${Math.min(999, graphics.borderRadius + 4)}px`,
                              }}
                            >
                              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                              <span>4,9/5 Avis Google</span>
                            </span>
                          )}
                        </div>

                        <h1
                          className={`font-bold tracking-tight leading-[1.12] ${
                            isMobileFrame ? 'text-2xl' : 'text-3xl sm:text-4xl'
                          }`}
                        >
                          {heroTitle}
                        </h1>

                        <p
                          className="text-sm leading-relaxed max-w-xl"
                          style={{
                            color: mutedText,
                            marginInline:
                              (graphics.heroLayout || designInfo?.layoutVariant) === 'centered'
                                ? 'auto'
                                : undefined,
                          }}
                        >
                          {heroDesc}
                        </p>

                        <div
                          className={`flex flex-wrap items-center gap-3 pt-1 ${
                            (graphics.heroLayout || designInfo?.layoutVariant) === 'centered'
                              ? 'justify-center'
                              : ''
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              const target =
                                config.pages.find(
                                  (p) =>
                                    p.type === 'boutique' ||
                                    p.type === 'reservation' ||
                                    p.type === 'devis' ||
                                    p.type === 'carte-menu' ||
                                    p.type === 'services' ||
                                    p.type === 'contact'
                                ) || config.pages[1];
                              if (target) setActivePageId(target.id);
                            }}
                            className="px-5 py-2.5 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-transform active:scale-95 cursor-pointer"
                            style={primaryButtonStyle}
                          >
                            <span>{company.primaryCtaText?.trim() || siteTypeInfo.sampleCta}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>

                          {config.pages.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const contactPage =
                                  config.pages.find((p) => p.type === 'contact') ||
                                  config.pages[config.pages.length - 1];
                                if (contactPage) setActivePageId(contactPage.id);
                              }}
                              className="px-4 py-2.5 text-xs sm:text-sm font-medium border cursor-pointer"
                              style={{
                                borderColor: cardBorder,
                                borderRadius: `${buttonRadiusPx}px`,
                              }}
                            >
                              Nous contacter
                            </button>
                          )}
                        </div>

                        {company.trustBadges && company.trustBadges.length > 0 && (
                          <div
                            className={`flex flex-wrap items-center gap-1.5 pt-1 ${
                              (graphics.heroLayout || designInfo?.layoutVariant) === 'centered'
                                ? 'justify-center'
                                : ''
                            }`}
                          >
                            {company.trustBadges.slice(0, 4).map((badge) => (
                              <span
                                key={badge}
                                className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 border"
                                style={{
                                  backgroundColor: cardBg,
                                  borderColor: cardBorder,
                                  borderRadius: `${Math.min(8, graphics.borderRadius)}px`,
                                }}
                              >
                                <Check
                                  className="w-3 h-3 shrink-0"
                                  style={{ color: graphics.primaryColor }}
                                />
                                <span>{badge}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Architectural Visual Showcase Panel */}
                      {graphics.heroLayout !== 'minimal' && (
                      <div
                        className={
                          !isMobileFrame &&
                          ((graphics.heroLayout || designInfo?.layoutVariant) === 'split' ||
                            designInfo?.layoutVariant === 'brutalist' ||
                            designInfo?.layoutVariant === 'bento') &&
                          graphics.heroLayout !== 'centered' &&
                          graphics.heroLayout !== 'immersive'
                            ? 'sm:col-span-5'
                            : 'pt-3'
                        }
                      >
                        <div
                          className="p-4 border relative overflow-hidden"
                          style={{
                            backgroundColor: cardBg,
                            borderColor: cardBorder,
                            borderRadius: `${graphics.borderRadius}px`,
                          }}
                        >
                          {uploadedPhotos[0] ? (
                            <img
                              src={uploadedPhotos[0].url}
                              alt={uploadedPhotos[0].originalName}
                              className="w-full h-44 object-cover"
                              style={{
                                borderRadius: `${Math.max(0, graphics.borderRadius - 4)}px`,
                              }}
                            />
                          ) : (
                            <div
                              className="h-40 w-full flex flex-col justify-between p-4"
                              style={{
                                background: `linear-gradient(135deg, ${graphics.primaryColor}30, ${graphics.secondaryColor}28)`,
                                borderRadius: `${Math.max(0, graphics.borderRadius - 4)}px`,
                              }}
                            >
                              <div className="flex items-center justify-between text-xs font-semibold">
                                <span>{siteTypeInfo.name}</span>
                                {hasFeature('animations') && (
                                  <span
                                    className="px-2 py-0.5 text-[10px]"
                                    style={{
                                      backgroundColor: graphics.primaryColor,
                                      color: isLightColor(graphics.primaryColor)
                                        ? '#09090B'
                                        : '#FFFFFF',
                                      borderRadius: `${Math.min(8, graphics.borderRadius)}px`,
                                    }}
                                  >
                                    Motion UI
                                  </span>
                                )}
                              </div>
                              <div className="space-y-1.5">
                                <div className="text-xs font-medium opacity-90">
                                  {company.openingHours?.trim()
                                    ? `Horaires : ${company.openingHours.trim()}`
                                    : brandDisplay}
                                </div>
                                <div className="text-[11px]" style={{ color: mutedText }}>
                                  Design {designInfo?.name} • {config.pages.length} pages actives
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      )}
                    </div>
                  </section>

                  {SIGNATURE_FEATURES.some(hasFeature) && (
                    <section className={`${sectionPadding} border-t`} style={{ borderColor: cardBorder }}>
                      <h2 className="text-lg font-bold mb-2">Votre signature visuelle</h2>
                      <p className="text-xs mb-4" style={{ color: mutedText }}>Simulation créative : le rendu final sera personnalisé pour votre projet.</p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {SIGNATURE_FEATURES.filter(hasFeature).map((slug) => (
                          <div key={slug}>
                            <FeatureLiveMiniDemo slug={slug} />
                            <div className="text-xs font-semibold mt-2">{slug === 'hero-video-hd' ? 'Vidéo d’accueil HD' : slug === '3d-interactive-cards' ? 'Cartes 3D interactives' : 'Décor immersif en profondeur'}</div>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* CONTEXTUAL MODULE DEPENDING ON SITE TYPE & ENABLED FEATURES */}
                  <section
                    className={`${sectionPadding} border-t`}
                    style={{ borderColor: cardBorder }}
                  >
                    <div className="flex items-center justify-between mb-5">
                      <h2 className="text-lg font-bold">
                        {config.siteType === 'boutique' || hasFeature('shop')
                          ? 'Sélection de la boutique'
                          : config.siteType === 'restaurant'
                          ? 'Signature culinaire & Réservation'
                          : config.siteType === 'immobilier'
                          ? 'Biens & Propriétés à la une'
                          : 'Nos pôles d’excellence'}
                      </h2>
                      <span
                        className="text-xs font-semibold"
                        style={{ color: graphics.primaryColor }}
                      >
                        Sur mesure
                      </span>
                    </div>

                    <div
                      className={`grid gap-3.5 ${
                        isMobileFrame ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
                      }`}
                    >
                      {(config.siteType === 'boutique' || hasFeature('shop')
                        ? [
                            { title: 'Édition Signature N°1', meta: '145 € • En stock' },
                            { title: 'Collection Atelier', meta: '210 € • Série limitée' },
                            { title: 'Coffret Découverte', meta: '89 € • Livraison 48h' },
                          ]
                        : config.siteType === 'immobilier'
                        ? [
                            { title: 'Hôtel Particulier — 240 m²', meta: 'Paris VIII • Jardin privé' },
                            { title: 'Loft Architecte — 165 m²', meta: 'Lyon Confluence • Terrasse' },
                            { title: 'Villa Contemporaine — 310 m²', meta: 'Annecy • Vue lac' },
                          ]
                        : config.siteType === 'restaurant'
                        ? [
                            { title: 'Menu Dégustation 6 Temps', meta: 'Produits du terroir & feu de bois' },
                            { title: 'Accords Grands Crus', meta: 'Sélection de notre chef sommelier' },
                            { title: 'Salon Privatisable', meta: 'Jusqu’à 16 convives sur réservation' },
                          ]
                        : [
                            { title: 'Approche personnalisée', meta: 'Étude dédiée et conseil stratégique' },
                            { title: 'Exécution irréprochable', meta: 'Qualité certifiée et suivi rigoureux' },
                            { title: 'Accompagnement durable', meta: 'Interlocuteur unique toute l’année' },
                          ]
                      ).map((item, idx) => (
                        <div
                          key={idx}
                          className="p-4 border flex flex-col justify-between gap-3"
                          style={{
                            backgroundColor: cardBg,
                            borderColor: cardBorder,
                            borderRadius: `${graphics.borderRadius}px`,
                          }}
                        >
                          <div
                            className="h-20 w-full flex items-center justify-center"
                            style={{
                              background: `linear-gradient(120deg, ${graphics.primaryColor}22, ${graphics.secondaryColor}18)`,
                              borderRadius: `${Math.max(0, graphics.borderRadius - 4)}px`,
                            }}
                          >
                            {hasFeature('video-gallery') && idx === 1 ? (
                              <Play className="w-6 h-6" style={{ color: graphics.primaryColor }} />
                            ) : (
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: graphics.primaryColor }}
                              />
                            )}
                          </div>
                          <div>
                            <h3 className="font-semibold text-sm">{item.title}</h3>
                            <p className="text-xs mt-1" style={{ color: mutedText }}>
                              {item.meta}
                            </p>
                          </div>
                          {(config.siteType === 'boutique' || hasFeature('cart')) && (
                            <button
                              type="button"
                              onClick={() => setCartCount((c) => c + 1)}
                              className="w-full py-1.5 text-xs font-semibold cursor-pointer"
                              style={primaryButtonStyle}
                            >
                              Ajouter au panier
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Interactive Booking / Reviews / Newsletter Strip if enabled */}
                  {(hasFeature('booking') ||
                    hasFeature('appointments') ||
                    hasFeature('customer-reviews') ||
                    hasFeature('newsletter')) && (
                    <section
                      className={`${sectionPadding} border-t space-y-4`}
                      style={{ borderColor: cardBorder }}
                    >
                      {(hasFeature('booking') || hasFeature('appointments')) && (
                        <div
                          className="p-4 border flex flex-wrap items-center justify-between gap-3"
                          style={{
                            backgroundColor: cardBg,
                            borderColor: cardBorder,
                            borderRadius: `${graphics.borderRadius}px`,
                          }}
                        >
                          <div className="flex items-center gap-3">
                            <Calendar
                              className="w-5 h-5 shrink-0"
                              style={{ color: graphics.primaryColor }}
                            />
                            <div>
                              <div className="text-xs font-bold">
                                {hasFeature('booking')
                                  ? 'Module de réservation en direct'
                                  : 'Prise de rendez-vous en ligne'}
                              </div>
                              <div className="text-[11px]" style={{ color: mutedText }}>
                                Créneaux disponibles aujourd’hui • Confirmation immédiate
                              </div>
                            </div>
                          </div>
                          <span
                            className="px-3.5 py-1.5 text-xs font-semibold"
                            style={primaryButtonStyle}
                          >
                            Choisir un créneau
                          </span>
                        </div>
                      )}

                      {hasFeature('customer-reviews') && (
                        <div
                          className="p-4 border flex items-center justify-between gap-3"
                          style={{
                            backgroundColor: cardBg,
                            borderColor: cardBorder,
                            borderRadius: `${graphics.borderRadius}px`,
                          }}
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((s) => (
                                <Star
                                  key={s}
                                  className="w-3.5 h-3.5 fill-current"
                                  style={{ color: graphics.primaryColor }}
                                />
                              ))}
                              <span className="text-xs font-bold ml-1.5">4,9 / 5</span>
                            </div>
                            <p className="text-xs" style={{ color: mutedText }}>
                              « Qualité remarquable et accompagnement irréprochable du début à la fin. »
                            </p>
                          </div>
                        </div>
                      )}

                      {hasFeature('newsletter') && (
                        <div
                          className="p-4 border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3"
                          style={{
                            backgroundColor: cardBg,
                            borderColor: cardBorder,
                            borderRadius: `${graphics.borderRadius}px`,
                          }}
                        >
                          <div>
                            <div className="text-xs font-bold">Lettre d’information privée</div>
                            <div className="text-[11px]" style={{ color: mutedText }}>
                              Recevez nos actualités et invitations en avant-première.
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className="px-3 py-1.5 text-xs border opacity-70"
                              style={{
                                borderColor: cardBorder,
                                borderRadius: `${Math.min(10, graphics.borderRadius)}px`,
                              }}
                            >
                              votre@email.fr
                            </span>
                            <span
                              className="px-3 py-1.5 text-xs font-semibold"
                              style={primaryButtonStyle}
                            >
                              S’inscrire
                            </span>
                          </div>
                        </div>
                      )}
                    </section>
                  )}
                </>
              )}

              {/* NON-HOME PAGES RENDERED INTERACTIVELY WHEN CLICKED */}
              {activePage.type !== 'accueil' && (
                <section className={`${sectionPadding} space-y-6`}>
                  <div className="space-y-2 border-b pb-4" style={{ borderColor: cardBorder }}>
                    <span
                      className="text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: graphics.primaryColor }}
                    >
                      {brandDisplay} • {activePage.slug}
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-bold">{activePage.title}</h1>
                    <p className="text-xs sm:text-sm" style={{ color: mutedText }}>
                      {activePage.description ||
                        `Découvrez l’espace ${activePage.title.toLowerCase()} conçu sur mesure pour ${brandDisplay}.`}
                    </p>
                  </div>

                  {activePage.type === 'contact' ? (
                    <div
                      className={`grid gap-4 ${
                        isMobileFrame ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                      }`}
                    >
                      <div
                        className="p-4 border space-y-3"
                        style={{
                          backgroundColor: cardBg,
                          borderColor: cardBorder,
                          borderRadius: `${graphics.borderRadius}px`,
                        }}
                      >
                        <div className="text-sm font-bold">Formulaire de contact direct</div>
                        <div
                          className="px-3 py-2 text-xs border opacity-75"
                          style={{
                            borderColor: cardBorder,
                            borderRadius: `${Math.min(10, graphics.borderRadius)}px`,
                          }}
                        >
                          Nom & Prénom
                        </div>
                        <div
                          className="px-3 py-2 text-xs border opacity-75"
                          style={{
                            borderColor: cardBorder,
                            borderRadius: `${Math.min(10, graphics.borderRadius)}px`,
                          }}
                        >
                          Adresse e-mail professionnelle
                        </div>
                        <div
                          className="px-3 py-5 text-xs border opacity-75"
                          style={{
                            borderColor: cardBorder,
                            borderRadius: `${Math.min(10, graphics.borderRadius)}px`,
                          }}
                        >
                          Votre message pour {brandDisplay}...
                        </div>
                        <button
                          type="button"
                          className="w-full py-2 text-xs font-semibold"
                          style={primaryButtonStyle}
                        >
                          Envoyer le message
                        </button>
                      </div>

                      <div className="space-y-3">
                        <div
                          className="p-4 border space-y-2.5 text-xs"
                          style={{
                            backgroundColor: cardBg,
                            borderColor: cardBorder,
                            borderRadius: `${graphics.borderRadius}px`,
                          }}
                        >
                          <div className="font-bold text-sm">Coordonnées</div>
                          <div className="flex items-center gap-2">
                            <MapPin
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: graphics.primaryColor }}
                            />
                            <span>{company.address || 'Adresse de votre établissement'}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Phone
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: graphics.primaryColor }}
                            />
                            <span>{company.phone || '+33 (0)1 00 00 00 00'}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Mail
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: graphics.primaryColor }}
                            />
                            <span>{company.email || `contact@${domainSlug}.fr`}</span>
                          </div>
                        </div>

                        {hasFeature('interactive-map') && (
                          <div
                            className="p-4 border h-28 flex items-center justify-center text-xs font-medium"
                            style={{
                              background: `linear-gradient(135deg, ${graphics.primaryColor}20, ${graphics.secondaryColor}20)`,
                              borderColor: cardBorder,
                              borderRadius: `${graphics.borderRadius}px`,
                            }}
                          >
                            <MapPin
                              className="w-4 h-4 mr-1.5"
                              style={{ color: graphics.primaryColor }}
                            />
                            Carte interactive intégrée
                          </div>
                        )}
                      </div>
                    </div>
                  ) : activePage.type === 'galerie' || activePage.type === 'realisations' ? (
                    <div
                      className={`grid gap-3 ${
                        isMobileFrame ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'
                      }`}
                    >
                      {(uploadedPhotos.length > 0 ? uploadedPhotos : [null, null, null]).map(
                        (photo, idx) => (
                          <div
                            key={idx}
                            className="border overflow-hidden"
                            style={{
                              backgroundColor: cardBg,
                              borderColor: cardBorder,
                              borderRadius: `${graphics.borderRadius}px`,
                            }}
                          >
                            {photo ? (
                              <img
                                src={photo.url}
                                alt={photo.originalName}
                                className="w-full h-32 object-cover"
                              />
                            ) : (
                              <div
                                className="h-32 flex items-center justify-center"
                                style={{
                                  background: `linear-gradient(135deg, ${graphics.primaryColor}28, ${graphics.secondaryColor}22)`,
                                }}
                              >
                                <ImageIcon
                                  className="w-6 h-6"
                                  style={{ color: graphics.primaryColor }}
                                />
                              </div>
                            )}
                            <div className="p-3 text-xs font-semibold">
                              {photo ? photo.originalName : `Réalisation #0${idx + 1}`}
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  ) : (
                    <div
                      className={`grid gap-3.5 ${
                        isMobileFrame ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                      }`}
                    >
                      {[1, 2, 3, 4].map((block) => (
                        <div
                          key={block}
                          className="p-4 border space-y-2"
                          style={{
                            backgroundColor: cardBg,
                            borderColor: cardBorder,
                            borderRadius: `${graphics.borderRadius}px`,
                          }}
                        >
                          <div className="flex items-center gap-2 text-xs font-bold">
                            <Check
                              className="w-4 h-4"
                              style={{ color: graphics.primaryColor }}
                            />
                            <span>
                              {activePage.title} — Section 0{block}
                            </span>
                          </div>
                          <p className="text-xs leading-relaxed" style={{ color: mutedText }}>
                            Contenu structuré sur mesure pour valoriser l’offre de {brandDisplay} avec
                            une lisibilité optimale sur mobile et ordinateur.
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </main>

            {/* Floating WhatsApp & Click-to-Call Widgets inside Simulated Website */}
            {(hasFeature('whatsapp-button') || hasFeature('click-to-call')) && (
              <div className="sticky bottom-3 right-3 z-30 flex justify-end px-3 pb-2 pointer-events-none">
                <div className="flex items-center gap-2 pointer-events-auto">
                  {hasFeature('click-to-call') && (
                    <span
                      className="px-3 py-1.5 rounded-full text-[11px] font-bold shadow-lg flex items-center gap-1.5"
                      style={{
                        backgroundColor: graphics.buttonColor,
                        color: isBtnLight ? '#09090B' : '#FFFFFF',
                      }}
                    >
                      <Phone className="w-3 h-3" />
                      <span>{company.phone || 'Appeler'}</span>
                    </span>
                  )}
                  {hasFeature('whatsapp-button') && (
                    <span className="px-3 py-1.5 rounded-full bg-[#25D366] text-slate-950 text-[11px] font-bold shadow-lg flex items-center gap-1.5">
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Simulated Website Footer */}
            <footer
              className="px-5 py-6 border-t text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
              style={{ borderColor: cardBorder, color: mutedText }}
            >
              <div>
                <span className="font-bold" style={{ color: graphics.textColor }}>
                  {brandDisplay}
                </span>{' '}
                — {company.address || sectorDisplay}
              </div>
              {hasFeature('social-media') && (
                <div className="flex items-center gap-2.5 text-[11px] font-medium">
                  {company.socials.instagram && <span>Instagram</span>}
                  {company.socials.linkedin && <span>LinkedIn</span>}
                  {company.socials.facebook && <span>Facebook</span>}
                  {!company.socials.instagram &&
                    !company.socials.linkedin &&
                    !company.socials.facebook && <span>Instagram • LinkedIn</span>}
                </div>
              )}
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
};
