import { FeatureLiveMiniDemo, SIGNATURE_FEATURES } from '../components/FeatureLiveMiniDemo';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Briefcase,
  Building2,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Edit3,
  Eye,
  FileText,
  Globe,
  GripVertical,
  Hammer,
  Home,
  Layers,
  LayoutTemplate,
  Loader2,
  Palette,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Scissors,
  Send,
  ShoppingBag,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import {
  buildPagesFromTypes,
  createDefaultConfiguration,
  SITE_TYPES,
  STANDARD_PAGE_TYPES,
} from '../../shared/defaults';
import { calculatePriceBreakdown } from '../../shared/pricing';
import type {
  AnimationIntensity,
  ButtonShape,
  CardVisualStyle,
  DesignStyleId,
  DesignTemplate,
  FontFamilyId,
  FontSizePreset,
  HeroLayoutStyle,
  MenuStyle,
  PageTypeId,
  QuoteRecord,
  SavedConfiguration,
  SiteConfigurationData,
  SitePageItem,
  SiteTypeId,
  SpacingPreset,
  UserProfile,
} from '../../shared/types';
import { LiveSitePreview, PreviewViewport } from '../components/preview/LiveSitePreview';
import { MiniDesignThumbnail } from '../components/preview/MiniDesignThumbnail';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest, IS_STATIC_HOST, openQuoteEmail, uploadFiles } from '../lib/api';

const DRAFT_STORAGE_KEY = 'av_configurator_draft_v1';
const CATEGORY_STORAGE_KEY = 'av_configurator_category_v2';

const STEPS = [
  { num: 1, label: 'Type de site', short: 'Activité', icon: Layers },
  { num: 2, label: 'Choix du design', short: 'Design', icon: LayoutTemplate },
  { num: 3, label: 'Personnalisation graphique', short: 'Style', icon: Palette },
  { num: 4, label: 'Pages & Structure', short: 'Pages', icon: GripVertical },
  { num: 5, label: 'Fonctionnalités', short: 'Options', icon: Sliders },
  { num: 6, label: 'Votre entreprise', short: 'Infos', icon: Building2 },
  { num: 7, label: 'Récapitulatif & Devis', short: 'Devis', icon: FileText },
];

interface BusinessCategoryCard {
  id: string;
  title: string;
  description: string;
  uses: string[];
  previewSummary: string;
  siteType: SiteTypeId;
  suggestedDesign: DesignStyleId;
  defaultSector: string;
  sampleTagline: string;
  defaultPages: PageTypeId[];
  recommendedFeatureSlugs: string[];
  icon: React.ComponentType<{ className?: string }>;
}

const BUSINESS_CATEGORIES: BusinessCategoryCard[] = [
  {
    id: 'artisan-btp',
    title: 'Artisan et BTP',
    description:
      'Présentez votre savoir-faire, vos chantiers réalisés et recevez des demandes de devis claires dans votre secteur.',
    uses: ['Plomberie & électricité', 'Rénovation & maçonnerie', 'Menuiserie & paysage'],
    previewSummary: 'Accueil métier, prestations, réalisations et contact direct',
    siteType: 'vitrine',
    suggestedDesign: 'industriel',
    defaultSector: 'Artisanat & BTP',
    sampleTagline: 'Un savoir-faire exigeant pour vos travaux et rénovations.',
    defaultPages: ['accueil', 'services', 'realisations', 'contact'],
    recommendedFeatureSlugs: ['before-after', 'quote-calculator', 'whatsapp-button', 'google-reviews'],
    icon: Hammer,
  },
  {
    id: 'restaurant',
    title: 'Restaurant et restauration',
    description:
      'Mettez en valeur votre cuisine, affichez votre carte lisiblement sur téléphone et facilitez les réservations.',
    uses: ['Restaurant & brasserie', 'Boulangerie & traiteur', 'Pizzeria & restauration rapide'],
    previewSummary: 'Carte & menus, galerie culinaire, horaires, accès et réservation',
    siteType: 'restaurant',
    suggestedDesign: 'elegant',
    defaultSector: 'Restaurant & Restauration',
    sampleTagline: 'Cuisine de saison, produits frais et accueil chaleureux.',
    defaultPages: ['accueil', 'carte-menu', 'galerie', 'reservation', 'avis', 'contact'],
    recommendedFeatureSlugs: ['booking', 'qr-menu', 'photo-gallery', 'interactive-map'],
    icon: UtensilsCrossed,
  },
  {
    id: 'beaute-coiffure',
    title: 'Beauté et coiffure',
    description:
      'Valorisez l’atmosphère de votre salon, présentez vos prestations tarifées et vos prises de rendez-vous.',
    uses: ['Salon de coiffure & barbier', 'Institut esthétique & spa', 'Onglerie & bien-être'],
    previewSummary: 'Forfaits & tarifs, galerie réalisations, avis et rendez-vous',
    siteType: 'professionnel',
    suggestedDesign: 'luxe',
    defaultSector: 'Beauté, Coiffure & Bien-être',
    sampleTagline: 'Un espace dédié à votre style, votre soin et votre détente.',
    defaultPages: ['accueil', 'tarifs', 'galerie', 'reservation', 'avis', 'contact'],
    recommendedFeatureSlugs: ['appointments', 'before-after', 'instagram-feed', 'photo-gallery'],
    icon: Scissors,
  },
  {
    id: 'boutique',
    title: 'Boutique en ligne',
    description:
      'Exposez vos collections, détaillez vos fiches produits et proposez un parcours de commande fluide 24h/24.',
    uses: ['Prêt-à-porter & accessoires', 'Créations artisanales', 'Épicerie fine & cosmétiques'],
    previewSummary: 'Catalogue produits, panier, réassurance, FAQ et contact',
    siteType: 'boutique',
    suggestedDesign: 'ecommerce',
    defaultSector: 'Commerce & Boutique en ligne',
    sampleTagline: 'Découvrez notre sélection de produits conçus avec exigence.',
    defaultPages: ['accueil', 'boutique', 'a-propos', 'avis', 'faq', 'contact'],
    recommendedFeatureSlugs: ['shop', 'cart', 'online-payment', 'product-management'],
    icon: ShoppingBag,
  },
  {
    id: 'auto-garage',
    title: 'Automobile et garage',
    description:
      'Présentez vos prestations mécaniques, carrosserie, esthétique auto ou véhicules disponibles avec contact rapide.',
    uses: ['Garage & entretien', 'Carrosserie & detailing', 'Achat-revente & mobilité'],
    previewSummary: 'Prestations atelier, réalisations, tarifs indicatifs et contact',
    siteType: 'vitrine',
    suggestedDesign: 'moderne',
    defaultSector: 'Automobile & Garage',
    sampleTagline: 'Entretien, préparation et accompagnement automobile de confiance.',
    defaultPages: ['accueil', 'services', 'realisations', 'contact'],
    recommendedFeatureSlugs: ['before-after', 'whatsapp-button', 'photo-gallery', 'interactive-map'],
    icon: Car,
  },
  {
    id: 'immobilier',
    title: 'Immobilier',
    description:
      'Mettez en scène vos biens à la vente ou à la location et captez des demandes d’estimation qualifiées.',
    uses: ['Agence immobilière', 'Mandataire indépendant', 'Conciergerie & location saisonnière'],
    previewSummary: 'Sélection de biens, services d’estimation, avis et prise de contact',
    siteType: 'immobilier',
    suggestedDesign: 'elegant',
    defaultSector: 'Immobilier & Patrimoine',
    sampleTagline: 'Accompagnement rigoureux pour vendre, louer ou estimer votre bien.',
    defaultPages: ['accueil', 'realisations', 'services', 'avis', 'a-propos', 'contact'],
    recommendedFeatureSlugs: ['search-bar', 'photo-gallery', 'appointments', 'interactive-map'],
    icon: Home,
  },
  {
    id: 'cabinet-independant',
    title: 'Cabinet et indépendant',
    description:
      'Affirmez votre crédibilité, détaillez vos domaines d’intervention et facilitez la prise de rendez-vous.',
    uses: ['Avocat, expert-comptable, notaire', 'Consultant & formateur', 'Praticien & coach'],
    previewSummary: 'Expertises, présentation du cabinet, FAQ et prise de contact',
    siteType: 'professionnel',
    suggestedDesign: 'corporate',
    defaultSector: 'Conseil, Cabinet & Indépendant',
    sampleTagline: 'Une expertise dédiée et un accompagnement sur mesure.',
    defaultPages: ['accueil', 'services', 'a-propos', 'faq', 'avis', 'contact'],
    recommendedFeatureSlugs: ['appointments', 'blog-engine', 'google-reviews', 'ai-copywriting'],
    icon: Briefcase,
  },
  {
    id: 'autres-activites',
    title: 'Autres activités',
    description:
      'Entreprise industrielle, portfolio créatif, événementiel, association ou plateforme entièrement sur mesure.',
    uses: ['PME & industrie', 'Photographe, studio & événementiel', 'Projet web spécifique'],
    previewSummary: 'Architecture adaptable selon votre secteur et vos objectifs',
    siteType: 'vitrine',
    suggestedDesign: 'minimaliste',
    defaultSector: '',
    sampleTagline: 'Une présence digitale conçue sur mesure pour votre organisation.',
    defaultPages: ['accueil', 'a-propos', 'services', 'contact'],
    recommendedFeatureSlugs: ['photo-gallery', 'animations', 'multilingual', 'client-portal'],
    icon: Sparkles,
  },
];

const DESIGN_ADVANTAGES: Record<string, string[]> = {
  minimaliste: [
    'Lecture immédiate grâce aux grands espaces respirants',
    'Mise en valeur forte des textes et des visuels',
    'Idéal pour l’architecture, le design et le conseil',
  ],
  moderne: [
    'Structure Bento équilibrée et très actuelle',
    'Excellente lisibilité sur smartphone comme sur grand écran',
    'Polyvalent pour PME, services et technologies',
  ],
  luxe: [
    'Atmosphère feutrée avec typographie sérif éditoriale',
    'Mise en scène valorisante pour prestations haut de gamme',
    'Contrastes travaillés pour la beauté, l’art et l’horlogerie',
  ],
  elegant: [
    'Tons naturels apaisés et composition éditoriale douce',
    'Parfait pour la gastronomie, l’immobilier et le bien-être',
    'Navigation chaleureuse et rassurante',
  ],
  futuriste: [
    'Identité technologique affirmée et surfaces vitrées subtiles',
    'Repères techniques précis pour l’innovation et l’industrie',
    'Forte différenciation visuelle',
  ],
  industriel: [
    'Grille rigoureuse, angles francs et repères clairs',
    'Accès direct aux demandes de devis et coordonnées',
    'Pensé pour le BTP, l’artisanat technique et l’automobile',
  ],
  corporate: [
    'Présentation institutionnelle claire et rassurante',
    'Hiérarchie structurée pour décideurs et clientèle B2B',
    'Adapté aux cabinets, études et entreprises établies',
  ],
  creatif: [
    'Titrages expressifs et mise en page audacieuse',
    'Valorisation idéale des portfolios, studios et événements',
    'Forte personnalité graphique',
  ],
  ecommerce: [
    'Organisation orientée catalogue et découverte produit',
    'Accès rapide aux fiches, tarifs et actions de commande',
    'Optimisé pour l’achat sur téléphone',
  ],
};

const FONT_OPTIONS: {
  id: FontFamilyId;
  label: string;
  styleNote: string;
  sample: string;
  cls: string;
}[] = [
  {
    id: 'Inter',
    label: 'Inter',
    styleNote: 'Sans-sérif contemporaine ultra-lisible',
    sample: 'Clarté & précision digitale',
    cls: 'cfg-font-inter',
  },
  {
    id: 'Plus Jakarta Sans',
    label: 'Plus Jakarta Sans',
    styleNote: 'Géométrique moderne et chaleureuse',
    sample: 'Une identité actuelle et fluide',
    cls: 'cfg-font-jakarta',
  },
  {
    id: 'Space Grotesk',
    label: 'Space Grotesk',
    styleNote: 'Caractère architectural & technologique',
    sample: 'Ingénierie & vision moderne',
    cls: 'cfg-font-space',
  },
  {
    id: 'DM Sans',
    label: 'DM Sans',
    styleNote: 'Équilibre corporate et institutionnel',
    sample: 'Conseil, rigueur & accompagnement',
    cls: 'cfg-font-dmsans',
  },
  {
    id: 'Playfair Display',
    label: 'Playfair Display',
    styleNote: 'Sérif éditorial élégant',
    sample: 'Savoir-faire & exigence intemporelle',
    cls: 'cfg-font-playfair',
  },
  {
    id: 'Cormorant Garamond',
    label: 'Cormorant Garamond',
    styleNote: 'Haute couture, gastronomie & prestige',
    sample: 'L’art du détail et de la mesure',
    cls: 'cfg-font-cormorant',
  },
  {
    id: 'Syne',
    label: 'Syne',
    styleNote: 'Direction artistique créative',
    sample: 'Studio créatif & audace visuelle',
    cls: 'cfg-font-syne',
  },
  {
    id: 'JetBrains Mono',
    label: 'JetBrains Mono',
    styleNote: 'Précision technique & industrielle',
    sample: 'Précision technique // 01',
    cls: 'cfg-font-mono',
  },
];

const CURATED_PALETTES = [
  {
    name: 'Ardoise & Indigo Studio',
    primary: '#6366F1',
    secondary: '#38BDF8',
    background: '#0B0F19',
    button: '#6366F1',
    text: '#F8FAFC',
  },
  {
    name: 'Blanc Pur & Bleu Institution',
    primary: '#1D4ED8',
    secondary: '#0F172A',
    background: '#FFFFFF',
    button: '#1D4ED8',
    text: '#0F172A',
  },
  {
    name: 'Ivoire & Vert Minéral',
    primary: '#2F4842',
    secondary: '#8C7A6B',
    background: '#F6F4F0',
    button: '#2F4842',
    text: '#1C2220',
  },
  {
    name: 'Noir Profond & Or Champagne',
    primary: '#D4AF37',
    secondary: '#9E824C',
    background: '#09090B',
    button: '#D4AF37',
    text: '#F5F3EF',
  },
  {
    name: 'Carbone & Ambre Artisan',
    primary: '#F59E0B',
    secondary: '#64748B',
    background: '#111317',
    button: '#D97706',
    text: '#F8FAFC',
  },
  {
    name: 'Obsidienne & Émeraude',
    primary: '#10B981',
    secondary: '#14B8A6',
    background: '#07110E',
    button: '#10B981',
    text: '#ECFDF5',
  },
];

const FEATURE_CATEGORIES: { id: string; label: string }[] = [
  { id: 'all', label: 'Toutes' },
  { id: 'essentiel', label: 'Socle & Domaine' },
  { id: 'interaction', label: 'Contact & Rendez-vous' },
  { id: 'contenu', label: 'Contenu & Visuels' },
  { id: 'commerce', label: 'Boutique & Paiement' },
  { id: 'croissance', label: 'Visibilité & Avis' },
  { id: 'espace-membre', label: 'Espace client' },
];

const FEATURE_UTILITY: Record<string, string> = {
  'hero-video-hd': 'Faites entrer vos visiteurs dans votre univers',
  '3d-interactive-cards': 'Donnez du relief à vos contenus',
  'parallax-immersive': 'Créez une impression de profondeur',
  'contact-form': 'Recevoir des demandes structurées par e-mail',
  'click-to-call': 'Permettre l’appel téléphonique immédiat sur mobile',
  'social-media': 'Relier votre site à vos profils sociaux professionnels',
  'domain-setup': 'Brancher gratuitement un nom de domaine que vous possédez déjà',
  'domain-fr': 'Réserver votre adresse officielle en .fr pour 1 an avec HTTPS',
  'domain-com': 'Réserver votre adresse internationale en .com pour 1 an avec HTTPS',
  'logo-creation': 'Obtenir un logo propre et cohérent si vous n’en avez pas encore',
  'whatsapp-button': 'Être contacté en 1 clic sur WhatsApp depuis le site',
  'appointments': 'Organiser vos prises de rendez-vous clients sans appels incessants',
  'booking': 'Recevoir des demandes de réservation de tables, séjours ou créneaux',
  'quote-calculator': 'Qualifier précisément le besoin du prospect dès sa demande',
  'interactive-map': 'Guider vos clients jusqu’à votre établissement ou zone d’action',
  'search-bar': 'Accélérer la recherche dans vos pages, biens ou produits',
  'animations': 'Apporter fluidité et modernité lors du défilement des pages',
  'photo-gallery': 'Valoriser vos réalisations et produits en haute définition',
  'video-gallery': 'Présenter votre savoir-faire ou vos lieux en vidéo',
  'before-after': 'Prouver la qualité de votre travail par comparaison visuelle',
  'instagram-feed': 'Afficher vos dernières publications visuelles sur le site',
  'blog-engine': 'Publier des conseils et actualités pour renforcer votre visibilité',
  'ai-copywriting': 'Déléguer la rédaction complète de vos textes professionnels',
  'stock-photos': 'Illustrer votre site si vous manquez encore de photographies',
  'shop': 'Présenter un catalogue structuré de produits à la vente',
  'cart': 'Permettre la sélection de plusieurs articles avant commande',
  'online-payment': 'Préparer l’encaissement sécurisé par carte bancaire',
  'product-management': 'Ajouter et modifier vos produits et stocks en autonomie',
  'qr-menu': 'Permettre la consultation de votre carte via QR Code sur table',
  'click-collect': 'Proposer la commande avec retrait sur place',
  'customer-reviews': 'Rassurer vos visiteurs grâce aux retours d’expérience',
  'google-reviews': 'Mettre en valeur votre fiche et vos avis Google',
  'seo-local-pack': 'Renforcer votre présence sur les recherches locales (ville + métier)',
  'multilingual': 'Accueillir une clientèle internationale en plusieurs langues',
  'newsletter': 'Constituer une liste d’abonnés pour vos actualités et offres',
  'promo-popup': 'Mettre en avant une actualité saisonnière ou offre de lancement',
  'client-portal': 'Offrir un espace dédié au suivi de dossiers ou documents',
  'user-login': 'Sécuriser l’accès par identifiant et mot de passe',
};

const PREVIEWABLE_FEATURES = new Set([
  ...SIGNATURE_FEATURES,
  'contact-form',
  'click-to-call',
  'social-media',
  'whatsapp-button',
  'appointments',
  'booking',
  'interactive-map',
  'search-bar',
  'photo-gallery',
  'video-gallery',
  'before-after',
  'shop',
  'cart',
  'customer-reviews',
  'google-reviews',
  'multilingual',
  'newsletter',
  'promo-popup',
  'client-portal',
  'user-login',
]);

export const ConfiguratorPage: React.FC = () => {
  const { catalog, user, setUser, showToast } = usePlatform();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [step, setStep] = useState<number>(1);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(() => {
    try {
      return localStorage.getItem(CATEGORY_STORAGE_KEY) || 'artisan-btp';
    } catch {
      return 'artisan-btp';
    }
  });

  const [config, setConfig] = useState<SiteConfigurationData>(() => {
    try {
      const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as SiteConfigurationData;
        if (parsed && parsed.siteType && parsed.graphics && Array.isArray(parsed.pages)) {
          return parsed;
        }
      }
    } catch {
      // ignore invalid local storage
    }
    return createDefaultConfiguration();
  });

  const [loadedConfigId, setLoadedConfigId] = useState<number | null>(null);
  const [projectTitle, setProjectTitle] = useState<string>('');
  const [applyDesignHarmony, setApplyDesignHarmony] = useState<boolean>(true);
  const [showOptionalCompanyDetails, setShowOptionalCompanyDetails] = useState<boolean>(false);

  // Preview controls & Design inspection modal
  const [previewViewport, setPreviewViewport] = useState<PreviewViewport>('desktop');
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState<boolean>(false);
  const [inspectedDesignModal, setInspectedDesignModal] = useState<DesignTemplate | null>(null);

  // Step 4 custom page form
  const [customPageTitle, setCustomPageTitle] = useState<string>('');
  const [customPageDesc, setCustomPageDesc] = useState<string>('');

  // Step 5 feature category filter
  const [featureCat, setFeatureCat] = useState<string>('all');

  // Step 6 file upload states
  const [uploadingLogo, setUploadingLogo] = useState<boolean>(false);
  const [uploadingDocs, setUploadingDocs] = useState<boolean>(false);

  // Step 7 Final Contact & Quote Submission states
  const [desiredDeadline, setDesiredDeadline] = useState<string>('Sous 3 à 5 semaines');
  const [clientMessage, setClientMessage] = useState<string>('');
  const [savingDraft, setSavingDraft] = useState<boolean>(false);
  const [submittingQuote, setSubmittingQuote] = useState<boolean>(false);
  const [submittedQuote, setSubmittedQuote] = useState<QuoteRecord | null>(null);

  // Inline Auth Modal (used only if visitor clicks "Sauvegarder dans mon espace client")
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [authEmail, setAuthEmail] = useState<string>('');
  const [authPassword, setAuthPassword] = useState<string>('');
  const [authFullName, setAuthFullName] = useState<string>('');
  const [authBusy, setAuthBusy] = useState<boolean>(false);

  // Admin live-editing an already created client Quote or Order
  const [adminEditTarget, setAdminEditTarget] = useState<{
    quoteId?: number;
    orderId?: number;
    reference: string;
    projectName: string;
  } | null>(null);
  const [savingAdminEdit, setSavingAdminEdit] = useState(false);

  // Pre-fill contact name/email/phone when user is logged in
  useEffect(() => {
    if (user) {
      setConfig((prev) => ({
        ...prev,
        company: {
          ...prev.company,
          contactName: prev.company.contactName || user.fullName || '',
          email: prev.company.email || user.email || '',
          phone: prev.company.phone || user.phone || '',
          companyName: prev.company.companyName || user.companyName || '',
        },
      }));
    }
  }, [user]);

  // Apply URL parameters (?configId=..., ?type=..., ?tier=..., ?adminQuoteId=..., ?adminOrderId=...)
  useEffect(() => {
    const adminQuoteId = searchParams.get('adminQuoteId');
    const adminOrderId = searchParams.get('adminOrderId');
    const configIdParam = searchParams.get('configId');
    const typeParam = searchParams.get('type') as SiteTypeId | null;
    const tierParam = searchParams.get('tier');

    if ((adminQuoteId || adminOrderId) && user?.role === 'admin') {
      const qs = adminOrderId ? `orderId=${adminOrderId}` : `quoteId=${adminQuoteId}`;
      apiRequest<{ reference: string; projectName: string; data: SiteConfigurationData }>(
        `/api/admin/projects/config?${qs}`
      )
        .then((res) => {
          setConfig(res.data);
          setProjectTitle(res.projectName);
          setAdminEditTarget({
            quoteId: adminQuoteId ? Number(adminQuoteId) : undefined,
            orderId: adminOrderId ? Number(adminOrderId) : undefined,
            reference: res.reference,
            projectName: res.projectName,
          });
          showToast(`Mode Admin : édition en direct du dossier ${res.reference}.`, 'info');
        })
        .catch((err) => {
          showToast(err.message || 'Impossible de charger ce dossier client.', 'error');
        });
      return;
    }

    if (configIdParam && user) {
      apiRequest<{ configuration: SavedConfiguration }>(
        `/api/client/configurations/${configIdParam}`
      )
        .then((res) => {
          setConfig(res.configuration.data);
          setLoadedConfigId(res.configuration.id);
          setProjectTitle(res.configuration.name);
          showToast(`Configuration « ${res.configuration.name} » chargée.`, 'info');
        })
        .catch((err) => {
          showToast(err.message || 'Impossible de charger cette configuration.', 'error');
        });
      return;
    }

    if (typeParam && SITE_TYPES.some((t) => t.id === typeParam)) {
      const def = SITE_TYPES.find((t) => t.id === typeParam)!;
      const matchingCat = BUSINESS_CATEGORIES.find((c) => c.siteType === typeParam);
      if (matchingCat) setSelectedCategoryId(matchingCat.id);
      setConfig((prev) => ({
        ...prev,
        siteType: def.id,
        selectedTierSlug: undefined,
        pages: buildPagesFromTypes(def.defaultPages),
        features: ['contact-form', 'click-to-call', 'social-media', 'domain-setup'],
      }));
    }

    if (tierParam && catalog.pricingTiers.some((t) => t.slug === tierParam)) {
      const targetTier = catalog.pricingTiers.find((t) => t.slug === tierParam)!;
      setConfig((prev) => {
        const trimmedPages =
          prev.pages.length > targetTier.includedPages
            ? prev.pages.slice(0, targetTier.includedPages)
            : prev.pages;
        // Keep only included base features when opening directly from a Pricing card so starting price matches 100%
        const baseFeaturesOnly = prev.features.filter((slug) => {
          const item = catalog.features.find((f) => f.slug === slug);
          return item ? item.includedInBase : false;
        });
        return {
          ...prev,
          selectedTierSlug: tierParam,
          pages: trimmedPages,
          features:
            baseFeaturesOnly.length > 0
              ? baseFeaturesOnly
              : ['contact-form', 'click-to-call', 'social-media', 'domain-setup'],
        };
      });
    }
  }, [searchParams, user, catalog.pricingTiers, catalog.features, showToast]);

  // Persist draft automatically in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(config));
      localStorage.setItem(CATEGORY_STORAGE_KEY, selectedCategoryId);
    } catch {
      // ignore storage quota errors
    }
  }, [config, selectedCategoryId]);

  const activeDesigns = useMemo(() => {
    const enabled = catalog.designs.filter((d) => d.enabled);
    return enabled.length > 0 ? enabled : catalog.designs;
  }, [catalog.designs]);

  const activeFeatures = useMemo(
    () => catalog.features.filter((f) => f.enabled),
    [catalog.features]
  );

  const priceBreakdown = useMemo(
    () =>
      calculatePriceBreakdown(
        config,
        catalog.pricingTiers,
        catalog.designs,
        catalog.features
      ),
    [config, catalog.pricingTiers, catalog.designs, catalog.features]
  );

  const activeCategoryObj =
    BUSINESS_CATEGORIES.find((c) => c.id === selectedCategoryId) || BUSINESS_CATEGORIES[0];

  const selectedSiteTypeObj = SITE_TYPES.find((t) => t.id === config.siteType) || SITE_TYPES[0];
  const selectedDesignObj =
    catalog.designs.find((d) => d.id === config.designStyle) || catalog.designs[0];

  const goToStep = (nextStep: number) => {
    const clamped = Math.max(1, Math.min(7, nextStep));
    setStep(clamped);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Step 1: Select Business Category (keeps clean base features so price stays transparent!)
  const handleSelectBusinessCategory = (cat: BusinessCategoryCard) => {
    setSelectedCategoryId(cat.id);
    const tpl =
      catalog.designs.find((d) => d.id === cat.suggestedDesign && d.priceModifier === 0) ||
      catalog.designs.find((d) => d.priceModifier === 0) ||
      catalog.designs[0];

    setConfig((prev) => {
      // Preserve any paid features the user intentionally enabled if they want, or keep clean base on Step 1
      const currentIncluded = ['contact-form', 'click-to-call', 'social-media', 'domain-setup'];
      const domainSelection = prev.features.filter((f) => f === 'domain-fr' || f === 'domain-com');
      return {
        ...prev,
        siteType: cat.siteType,
        selectedTierSlug: undefined,
        pages: buildPagesFromTypes(cat.defaultPages),
        features: Array.from(new Set([...currentIncluded, ...domainSelection])),
        company: {
          ...prev.company,
          sector: prev.company.sector || cat.defaultSector,
          tagline: prev.company.tagline || cat.sampleTagline,
        },
        ...(tpl && prev.designStyle === 'moderne'
          ? {
              designStyle: tpl.id,
              graphics: {
                ...prev.graphics,
                primaryColor: tpl.previewColors.primary,
                secondaryColor: tpl.previewColors.secondary,
                backgroundColor: tpl.previewColors.background,
                buttonColor: tpl.previewColors.button,
                textColor: tpl.previewColors.text,
                fontFamily: tpl.suggestedFont,
                borderRadius: tpl.suggestedRadius,
                buttonShape: tpl.suggestedButtonShape,
                menuStyle: tpl.suggestedMenu,
                spacing: tpl.suggestedSpacing,
              },
            }
          : {}),
      };
    });
  };

  const handleSelectUnderlyingSiteType = (typeId: SiteTypeId) => {
    const def = SITE_TYPES.find((t) => t.id === typeId);
    if (!def) return;
    setConfig((prev) => ({
      ...prev,
      siteType: typeId,
      selectedTierSlug: undefined,
      pages: buildPagesFromTypes(def.defaultPages),
    }));
  };

  // Step 2: Select Design
  const handleSelectDesign = (styleId: DesignStyleId) => {
    const tpl = catalog.designs.find((d) => d.id === styleId);
    if (!tpl) return;

    setConfig((prev) => ({
      ...prev,
      designStyle: styleId,
      graphics: applyDesignHarmony
        ? {
            ...prev.graphics,
            primaryColor: tpl.previewColors.primary,
            secondaryColor: tpl.previewColors.secondary,
            backgroundColor: tpl.previewColors.background,
            buttonColor: tpl.previewColors.button,
            textColor: tpl.previewColors.text,
            fontFamily: tpl.suggestedFont,
            borderRadius: tpl.suggestedRadius,
            buttonShape: tpl.suggestedButtonShape,
            menuStyle: tpl.suggestedMenu,
            spacing: tpl.suggestedSpacing,
          }
        : prev.graphics,
    }));
  };

  // Step 4: Pages
  const toggleStandardPage = (pType: PageTypeId) => {
    if (pType === 'accueil') return;
    const exists = config.pages.some((p) => p.type === pType);
    if (exists) {
      setConfig((prev) => ({
        ...prev,
        pages: prev.pages.filter((p) => p.type !== pType),
      }));
    } else {
      const std = STANDARD_PAGE_TYPES.find((s) => s.type === pType);
      if (!std) return;
      const newPage: SitePageItem = {
        id: `${std.type}-${Date.now()}`,
        type: std.type,
        title: std.title,
        slug: std.slug,
        description: std.description,
      };
      setConfig((prev) => ({
        ...prev,
        pages: [...prev.pages, newPage],
      }));
    }
  };

  const addCustomPage = (e: React.FormEvent) => {
    e.preventDefault();
    const title = customPageTitle.trim();
    if (!title) {
      showToast('Veuillez saisir le titre de la page personnalisée.', 'error');
      return;
    }
    const slug =
      '/' +
      title
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

    const newPage: SitePageItem = {
      id: `custom-${Date.now()}`,
      type: 'custom',
      title,
      slug: slug === '/' ? `/page-${config.pages.length + 1}` : slug,
      description: customPageDesc.trim() || 'Page personnalisée selon vos besoins.',
    };

    setConfig((prev) => ({
      ...prev,
      pages: [...prev.pages, newPage],
    }));
    setCustomPageTitle('');
    setCustomPageDesc('');
    showToast(`Page « ${title} » ajoutée.`, 'success');
  };

  const movePage = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= config.pages.length) return;
    setConfig((prev) => {
      const next = [...prev.pages];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, pages: next };
    });
  };

  const removePageById = (pageId: string) => {
    setConfig((prev) => ({
      ...prev,
      pages: prev.pages.filter((p) => p.id !== pageId || p.locked),
    }));
  };

  // Step 5: Features (keep domain extensions mutually exclusive)
  const toggleFeature = (slug: string) => {
    setConfig((prev) => {
      const exists = prev.features.includes(slug);
      if (slug === 'domain-fr' || slug === 'domain-com' || slug === 'domain-setup') {
        const cleaned = prev.features.filter(
          (f) => f !== 'domain-fr' && f !== 'domain-com' && f !== 'domain-setup'
        );
        const nextExt: '.fr' | '.com' | '.own' = exists
          ? '.own'
          : slug === 'domain-fr'
          ? '.fr'
          : slug === 'domain-com'
          ? '.com'
          : '.own';
        const nextSlug = nextExt === '.fr' ? 'domain-fr' : nextExt === '.com' ? 'domain-com' : 'domain-setup';
        return {
          ...prev,
          features: [...cleaned, nextSlug],
          company: {
            ...prev.company,
            domainExtension: nextExt,
            domainStatus: nextExt === '.own' ? 'already_have' : 'need_new',
          },
        };
      }

      return {
        ...prev,
        features: exists
          ? prev.features.filter((f) => f !== slug)
          : [...prev.features, slug],
      };
    });
  };

  // Step 6: Uploads
  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingLogo(true);
    try {
      const uploaded = await uploadFiles([files[0]], 'logo');
      if (uploaded[0]) {
        setConfig((prev) => ({
          ...prev,
          company: {
            ...prev.company,
            logoUrl: uploaded[0].url,
          },
        }));
        showToast('Logo importé et affiché dans l’aperçu.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur téléversement du logo.', 'error');
    } finally {
      setUploadingLogo(false);
      e.target.value = '';
    }
  };

  const handleProjectFilesUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    category: 'photo' | 'document'
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingDocs(true);
    try {
      const uploaded = await uploadFiles(files, category);
      setConfig((prev) => ({
        ...prev,
        company: {
          ...prev.company,
          documents: [...(prev.company.documents || []), ...uploaded],
        },
      }));
      showToast(`${uploaded.length} fichier(s) ajouté(s) à votre dossier.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur téléversement.', 'error');
    } finally {
      setUploadingDocs(false);
      e.target.value = '';
    }
  };

  const resetConfiguration = () => {
    const fresh = createDefaultConfiguration();
    setConfig(fresh);
    setSelectedCategoryId('artisan-btp');
    setLoadedConfigId(null);
    setProjectTitle('');
    setSubmittedQuote(null);
    setStep(1);
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(fresh));
    showToast('Configuration remise à zéro.', 'info');
  };

  const performSaveConfiguration = async () => {
    setSavingDraft(true);
    try {
      const nameToSave =
        projectTitle.trim() ||
        config.company.companyName.trim() ||
        `Projet ${selectedSiteTypeObj.name}`;

      if (loadedConfigId) {
        const res = await apiRequest<{ configuration: SavedConfiguration }>(
          `/api/client/configurations/${loadedConfigId}`,
          {
            method: 'PUT',
            body: JSON.stringify({ name: nameToSave, data: config }),
          }
        );
        setLoadedConfigId(res.configuration.id);
        showToast('Configuration mise à jour dans votre espace client.', 'success');
      } else {
        const res = await apiRequest<{ configuration: SavedConfiguration }>(
          '/api/client/configurations',
          {
            method: 'POST',
            body: JSON.stringify({ name: nameToSave, data: config }),
          }
        );
        setLoadedConfigId(res.configuration.id);
        showToast('Configuration enregistrée dans votre espace client.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur de sauvegarde.', 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSaveClick = () => {
    if (!user) {
      setAuthEmail(config.company.email || '');
      setAuthFullName(config.company.contactName || '');
      setAuthModalOpen(true);
      return;
    }
    performSaveConfiguration();
  };

  // Step 7: Frictionless Quote Submission (works for both guests and logged-in users!)
  const handleQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!config.company.companyName.trim()) {
      showToast('Veuillez indiquer le nom de votre entreprise.', 'error');
      return;
    }
    if (!config.company.contactName.trim()) {
      showToast('Veuillez indiquer le nom du responsable.', 'error');
      return;
    }
    if (!config.company.email.trim()) {
      showToast('Veuillez indiquer votre adresse e-mail.', 'error');
      return;
    }

    setSubmittingQuote(true);
    try {
      if (IS_STATIC_HOST) {
        const mailOpened = openQuoteEmail(
          catalog.settings.contactEmail,
          `Demande de devis web — ${config.company.companyName.trim()}`,
          [
            `Entreprise : ${config.company.companyName.trim()}`,
            `Contact : ${config.company.contactName.trim()}`,
            `E-mail : ${config.company.email.trim()}`,
            `Téléphone : ${config.company.phone.trim() || 'Non renseigné'}`,
            `Secteur : ${config.company.sector.trim() || 'Non renseigné'}`,
            `Type de site : ${selectedSiteTypeObj.name}`,
            `Pages : ${config.pages.map((page) => page.title).join(', ')}`,
            `Options : ${config.features.join(', ') || 'Aucune sélectionnée'}`,
            `Délai souhaité : ${desiredDeadline}`,
            '',
            `Message : ${clientMessage || 'À préciser'}`,
            '',
            'Envoyé depuis le configurateur public Atelier Vecteur. Le navigateur ne transmet pas cette demande automatiquement.',
          ].join('\n')
        );
        if (!mailOpened) throw new Error('Aucune adresse de contact valide n’est configurée.');
        showToast('Votre messagerie va s’ouvrir avec le brief. Vérifiez puis envoyez le message.', 'info');
        return;
      }
      const nameToSave =
        projectTitle.trim() ||
        config.company.companyName.trim() ||
        `Projet ${selectedSiteTypeObj.name}`;

      const res = await apiRequest<{
        quote: QuoteRecord;
        configurationId: number;
        trackingUrl?: string;
      }>(
        '/api/public/quote-request',
        {
          method: 'POST',
          body: JSON.stringify({
            configurationId: loadedConfigId,
            projectName: nameToSave,
            companyName: config.company.companyName.trim(),
            contactName: config.company.contactName.trim(),
            email: config.company.email.trim(),
            phone: config.company.phone.trim(),
            sector: config.company.sector.trim(),
            desiredDeadline,
            clientMessage,
            data: config,
          }),
        }
      );

      setLoadedConfigId(res.configurationId);
      setSubmittedQuote(res.quote);
      showToast(
        'Demande envoyée ! Suivez votre site de test et validez avec 👍 / 👎 sur cette page.',
        'success'
      );
      if (res.trackingUrl) {
        try {
          localStorage.setItem('av_active_suivi', res.trackingUrl);
        } catch {
          // ignore
        }
        navigate(res.trackingUrl);
        return;
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Erreur lors de l’envoi de votre demande.',
        'error'
      );
    } finally {
      setSubmittingQuote(false);
    }
  };

  const handleInlineAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      if (authMode === 'register') {
        const res = await apiRequest<{ user: UserProfile }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email: authEmail,
            password: authPassword,
            fullName: authFullName || config.company.contactName || 'Client',
            companyName: config.company.companyName,
            phone: config.company.phone,
          }),
        });
        setUser(res.user);
      } else {
        const res = await apiRequest<{ user: UserProfile }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: authEmail, password: authPassword }),
        });
        setUser(res.user);
      }
      setAuthModalOpen(false);
      await performSaveConfiguration();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Échec d’authentification.', 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const currentStepInfo = STEPS.find((s) => s.num === step) || STEPS[0];
  const remainingSteps = 7 - step;

  const filteredFeatures = useMemo(() => {
    if (featureCat === 'all') return activeFeatures;
    return activeFeatures.filter((f) => f.category === featureCat);
  }, [activeFeatures, featureCat]);

  const includedCatalogFeatures = useMemo(
    () => filteredFeatures.filter((f) => f.includedInBase || f.price === 0),
    [filteredFeatures]
  );

  const paidCatalogFeatures = useMemo(
    () => filteredFeatures.filter((f) => !f.includedInBase && f.price > 0),
    [filteredFeatures]
  );

  const selectedIncludedFeatures = useMemo(
    () => priceBreakdown.selectedFeaturesDetails.filter((f) => f.price === 0),
    [priceBreakdown.selectedFeaturesDetails]
  );

  const selectedPaidFeatures = useMemo(
    () => priceBreakdown.selectedFeaturesDetails.filter((f) => f.price > 0),
    [priceBreakdown.selectedFeaturesDetails]
  );

  return (
    <div className="min-h-[calc(100dvh-70px)] bg-[#06070B] pb-28 lg:pb-12">
      {/* =====================================================================
          TOP STUDIO PROGRESSION & NAVIGATION BAR
      ===================================================================== */}
      <div className="sticky top-16 sm:top-[70px] z-30 border-b border-white/[0.07] bg-[#080A11]/92 backdrop-blur-xl no-print">
        {/* Animated Progress Line */}
        <div className="w-full h-[2px] bg-white/[0.05]">
          <div
            className="h-full bg-gradient-to-r from-indigo-500 to-indigo-300 transition-all duration-300"
            style={{ width: `${(step / 7) * 100}%` }}
          />
        </div>

        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-3">
            {/* Current Step & Remaining Steps Indicator */}
            <div className="flex items-center gap-3 min-w-0">
              <span className="px-2.5 py-1 rounded-lg bg-indigo-500/15 border border-indigo-400/30 font-mono-tech text-xs font-semibold text-indigo-200 shrink-0">
                Étape {step} / 7
              </span>
              <div className="min-w-0">
                <div className="font-display font-semibold text-sm text-white truncate">
                  {currentStepInfo.label}
                </div>
                <div className="text-[11px] text-slate-400">
                  {remainingSteps > 0
                    ? `${remainingSteps} étape${remainingSteps > 1 ? 's' : ''} restante${
                        remainingSteps > 1 ? 's' : ''
                      } • Vos choix sont conservés automatiquement`
                    : 'Dernière étape • Vérification et envoi de votre projet'}
                </div>
              </div>
            </div>

            {/* Right Controls: Consistent Live Price + Save + Reset */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => goToStep(7)}
                className="hidden sm:flex items-baseline gap-2 px-3.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 transition-colors cursor-pointer"
                title="Voir le détail du tarif à l’étape 7"
              >
                <span className="text-xs text-slate-400">Estimation :</span>
                <span className="font-mono-tech text-sm font-bold text-white">
                  {priceBreakdown.estimatedTotal.toLocaleString('fr-FR')}{' '}
                  {catalog.settings.currencySymbol} HT
                </span>
              </button>

              <button
                type="button"
                onClick={handleSaveClick}
                disabled={savingDraft}
                className="px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Sauvegarder dans votre espace client"
              >
                {savingDraft ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5 text-indigo-400" />
                )}
                <span className="hidden md:inline">Sauvegarder</span>
              </button>

              <button
                type="button"
                onClick={resetConfiguration}
                className="p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.07] border border-white/[0.08] text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Réinitialiser la configuration"
                aria-label="Réinitialiser la configuration"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Clickable 7-Step Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
            {STEPS.map((s) => {
              const isCurrent = step === s.num;
              const isDone = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => goToStep(s.num)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-white text-slate-950 font-semibold shadow-sm'
                      : isDone
                      ? 'bg-indigo-500/12 text-indigo-200 hover:bg-indigo-500/20'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-mono-tech font-bold ${
                      isCurrent
                        ? 'bg-slate-950 text-white'
                        : isDone
                        ? 'bg-indigo-500/30 text-indigo-200'
                        : 'bg-white/10 text-slate-400'
                    }`}
                  >
                    {isDone ? <Check className="w-2.5 h-2.5" /> : s.num}
                  </span>
                  <span className="hidden md:inline">{s.label}</span>
                  <span className="md:hidden">{s.short}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* =====================================================================
          MAIN WORKSPACE (MOBILE STACKED / DESKTOP SPLIT STUDIO)
      ===================================================================== */}
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 pt-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 xl:gap-9 items-start">
          {/* LEFT STUDIO COLUMN */}
          <div className="lg:col-span-6 xl:col-span-6 space-y-6">
            {/* ADMIN DIRECT EDIT BANNER (Preserved 100%) */}
            {adminEditTarget && user?.role === 'admin' && (
              <div className="p-5 rounded-2xl bg-amber-500/12 border border-amber-400/35 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-mono-tech uppercase font-semibold text-amber-300">
                      Mode Administration — Édition directe du site
                    </span>
                    <div className="font-display font-bold text-base text-white">
                      {adminEditTarget.reference} — {adminEditTarget.projectName}
                    </div>
                  </div>
                  <Link
                    to="/admin"
                    className="px-3 py-1.5 rounded-lg bg-white/10 text-xs text-white hover:bg-white/20"
                  >
                    ← Retour Admin
                  </Link>
                </div>
                <p className="text-xs text-amber-100/90 leading-relaxed">
                  Modifiez librement le design, les couleurs, les pages, les fonctionnalités ou le
                  domaine (.fr / .com) : l’aperçu client est mis à jour immédiatement.
                </p>
                <button
                  type="button"
                  disabled={savingAdminEdit}
                  onClick={async () => {
                    setSavingAdminEdit(true);
                    try {
                      await apiRequest('/api/admin/projects/config', {
                        method: 'PUT',
                        body: JSON.stringify({
                          quoteId: adminEditTarget.quoteId,
                          orderId: adminEditTarget.orderId,
                          data: config,
                        }),
                      });
                      showToast(
                        'Modifications enregistrées sur le dossier client et son lien de démo.',
                        'success'
                      );
                    } catch (err) {
                      showToast(
                        err instanceof Error ? err.message : 'Erreur sauvegarde Admin.',
                        'error'
                      );
                    } finally {
                      setSavingAdminEdit(false);
                    }
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {savingAdminEdit ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Enregistrer les modifications sur ce site</span>
                </button>
              </div>
            )}

            {/* ===============================================================
                ÉTAPE 1 : CHOIX DU TYPE DE SITE (8 CATÉGORIES MÉTIERS VISUELLES)
            =============================================================== */}
            {step === 1 && (
              <div className="space-y-6 animate-fade-up">
                <div className="space-y-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Quel type de site souhaitez-vous créer ?
                  </h1>
                  <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                    Sélectionnez votre secteur d’activité : nous préparons une structure de pages
                    cohérente que vous pourrez personnaliser librement aux étapes suivantes.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {BUSINESS_CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    const isSelected = selectedCategoryId === cat.id;
                    const typeDef =
                      SITE_TYPES.find((t) => t.id === cat.siteType) || SITE_TYPES[0];
                    const tierObj =
                      catalog.pricingTiers.find((t) => t.slug === typeDef.recommendedTier) ||
                      catalog.pricingTiers[0];

                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectBusinessCategory(cat)}
                        className={`text-left p-5 rounded-2xl transition-all flex flex-col justify-between gap-4 cursor-pointer ${
                          isSelected
                            ? 'surface-elevated ring-2 ring-indigo-400/80 shadow-lg shadow-indigo-950/30'
                            : 'surface-card hover:border-white/20'
                        }`}
                      >
                        <div className="space-y-3.5">
                          {/* Visual Illustration Header */}
                          <div className="flex items-start justify-between gap-3">
                            <div
                              className={`w-11 h-11 rounded-xl flex items-center justify-center border transition-colors ${
                                isSelected
                                  ? 'bg-indigo-500/20 border-indigo-400/40 text-indigo-300'
                                  : 'bg-white/[0.04] border-white/[0.08] text-slate-300'
                              }`}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                            <span className="px-2.5 py-1 rounded-md bg-white/[0.04] font-mono-tech text-xs font-semibold text-slate-200">
                              Dès {tierObj?.basePrice ?? 290} {catalog.settings.currencySymbol} HT
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                                {cat.title}
                              </h2>
                              {isSelected && (
                                <CheckCircle2 className="w-4 h-4 text-indigo-400 shrink-0" />
                              )}
                            </div>
                            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                              {cat.description}
                            </p>
                          </div>

                          {/* Main Uses */}
                          <div className="flex flex-wrap gap-1.5">
                            {cat.uses.map((u) => (
                              <span
                                key={u}
                                className="px-2 py-0.5 rounded-md bg-white/[0.035] text-[11px] text-slate-300"
                              >
                                {u}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Mini Site Structure Preview Strip */}
                        <div className="pt-3 border-t border-white/[0.06] space-y-1.5">
                          <div className="text-[11px] uppercase tracking-wider text-slate-500 font-medium">
                            Aperçu de structure
                          </div>
                          <div className="text-xs text-slate-300">{cat.previewSummary}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Sub-selector when "Autres activités" is chosen */}
                {selectedCategoryId === 'autres-activites' && (
                  <div className="p-5 rounded-2xl surface-card space-y-4 animate-fade-up">
                    <div className="space-y-1">
                      <h3 className="font-display text-sm font-semibold text-white">
                        Précisez l’orientation de votre projet
                      </h3>
                      <p className="text-xs text-slate-400">
                        Choisissez l’architecture la plus proche de votre besoin :
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {(
                        [
                          { id: 'vitrine', label: 'Site vitrine polyvalent' },
                          { id: 'entreprise', label: 'Site corporate / PME' },
                          { id: 'portfolio', label: 'Portfolio créatif / visuel' },
                          { id: 'evenementiel', label: 'Événement, salon ou lancement' },
                          { id: 'reservation', label: 'Service réservable en ligne' },
                          { id: 'personnalise', label: 'Plateforme sur mesure spécifique' },
                        ] as { id: SiteTypeId; label: string }[]
                      ).map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => handleSelectUnderlyingSiteType(sub.id)}
                          className={`px-3.5 py-2.5 rounded-xl text-xs font-medium text-left border transition-colors cursor-pointer ${
                            config.siteType === sub.id
                              ? 'bg-white text-slate-950 border-white font-semibold'
                              : 'bg-[#07090F] border-white/10 text-slate-300 hover:text-white'
                          }`}
                        >
                          {sub.label}
                        </button>
                      ))}
                    </div>

                    <div>
                      <label className="block text-xs text-slate-300 mb-1.5">
                        Décrivez en quelques mots votre activité (optionnel)
                      </label>
                      <input
                        type="text"
                        value={config.customTypeDetails}
                        onChange={(e) =>
                          setConfig((prev) => ({ ...prev, customTypeDetails: e.target.value }))
                        }
                        placeholder="Ex. Association culturelle, bureau d’études, organisme de formation…"
                        className="w-full rounded-xl bg-[#07090F] border border-white/12 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ===============================================================
                ÉTAPE 2 : CHOIX DU DESIGN (MODÈLES DISTINCTS + PRÉVISUALISATION)
            =============================================================== */}
            {step === 2 && (
              <div className="space-y-6 animate-fade-up">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="space-y-2">
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                      Choisissez votre modèle graphique
                    </h1>
                    <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                      Chaque modèle possède sa propre composition, sa typographie et son rythme
                      visuel. Vous pourrez ensuite affiner chaque détail à l’étape 3.
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none shrink-0 bg-white/[0.03] px-3 py-2 rounded-xl border border-white/[0.08]">
                    <input
                      type="checkbox"
                      checked={applyDesignHarmony}
                      onChange={(e) => setApplyDesignHarmony(e.target.checked)}
                      className="rounded accent-indigo-500"
                    />
                    <span>Appliquer la palette du modèle</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {activeDesigns.map((tpl) => {
                    const isSelected = config.designStyle === tpl.id;
                    const strengths = DESIGN_ADVANTAGES[tpl.id] || [
                      'Composition équilibrée et responsive',
                      'Hiérarchie typographique travaillée',
                    ];

                    return (
                      <div
                        key={tpl.id}
                        className={`rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 transition-all ${
                          isSelected
                            ? 'surface-elevated ring-2 ring-indigo-400/80 shadow-xl shadow-indigo-950/30'
                            : 'surface-card hover:border-white/20'
                        }`}
                      >
                        <div className="space-y-4">
                          {/* True Website Miniature */}
                          <MiniDesignThumbnail design={tpl} />

                          {/* Identity, Typography & Price Impact */}
                          <div className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <h2 className="font-display text-lg font-bold text-white">
                                {tpl.name}
                              </h2>
                              <span
                                className={`px-2.5 py-0.5 rounded-md font-mono-tech text-xs font-semibold ${
                                  tpl.priceModifier > 0
                                    ? 'bg-indigo-500/15 text-indigo-200'
                                    : 'bg-emerald-500/15 text-emerald-300'
                                }`}
                              >
                                {tpl.priceModifier > 0
                                  ? `+${tpl.priceModifier} ${catalog.settings.currencySymbol} HT`
                                  : 'Inclus'}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 font-mono-tech">
                              <span className="px-2 py-0.5 rounded bg-white/[0.04] text-slate-300">
                                Police : {tpl.suggestedFont}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white/[0.04] text-slate-300">
                                Menu : {tpl.suggestedMenu}
                              </span>
                            </div>

                            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                              {tpl.description}
                            </p>
                          </div>

                          {/* Model Advantages */}
                          <ul className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                            {strengths.map((adv) => (
                              <li
                                key={adv}
                                className="flex items-start gap-2 text-xs text-slate-400"
                              >
                                <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
                                <span>{adv}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        {/* Preview & Select Buttons */}
                        <div className="pt-2 flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => setInspectedDesignModal(tpl)}
                            className="px-3.5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-indigo-400" />
                            <span>Prévisualiser</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSelectDesign(tpl.id)}
                            className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-indigo-500 text-white'
                                : 'bg-white hover:bg-slate-100 text-slate-950'
                            }`}
                          >
                            {isSelected ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>Modèle sélectionné</span>
                              </>
                            ) : (
                              <span>Sélectionner</span>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ===============================================================
                ÉTAPE 3 : PERSONNALISATION GRAPHIQUE AVEC APERÇUS VISUELS
            =============================================================== */}
            {step === 3 && (
              <div className="space-y-7 animate-fade-up">
                <div className="space-y-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Personnalisez votre identité visuelle
                  </h1>
                  <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                    Ajustez les couleurs, la typographie, les formes, la navigation et le style des
                    sections. Chaque modification s’applique immédiatement sur l’aperçu.
                  </p>
                </div>

                {/* 3.1 Harmonies de couleurs */}
                <section className="p-5 sm:p-6 rounded-2xl surface-card space-y-5">
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold text-white">
                      1. Palette de couleurs
                    </h2>
                    <p className="text-xs text-slate-400">
                      Partez d’une harmonie éprouvée ou choisissez vos teintes exactes :
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {CURATED_PALETTES.map((pal) => {
                      const isCurrent =
                        config.graphics.primaryColor.toLowerCase() === pal.primary.toLowerCase() &&
                        config.graphics.backgroundColor.toLowerCase() ===
                          pal.background.toLowerCase();
                      return (
                        <button
                          key={pal.name}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              graphics: {
                                ...prev.graphics,
                                primaryColor: pal.primary,
                                secondaryColor: pal.secondary,
                                backgroundColor: pal.background,
                                buttonColor: pal.button,
                                textColor: pal.text,
                              },
                            }))
                          }
                          className={`p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-all cursor-pointer ${
                            isCurrent
                              ? 'bg-white/[0.08] border-indigo-400'
                              : 'bg-[#07090F] border-white/10 hover:border-white/25'
                          }`}
                        >
                          <span className="text-xs font-medium text-white truncate">
                            {pal.name}
                          </span>
                          <div className="flex items-center -space-x-1.5 shrink-0">
                            {[pal.background, pal.primary, pal.secondary, pal.text].map(
                              (hex, i) => (
                                <span
                                  key={i}
                                  className="w-5 h-5 rounded-full border border-white/25"
                                  style={{ backgroundColor: hex }}
                                />
                              )
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Individual Color Pickers */}
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-2">
                    {(
                      [
                        { key: 'primaryColor', label: 'Principale' },
                        { key: 'secondaryColor', label: 'Secondaire' },
                        { key: 'backgroundColor', label: 'Fond' },
                        { key: 'buttonColor', label: 'Boutons' },
                        { key: 'textColor', label: 'Textes' },
                      ] as const
                    ).map((item) => (
                      <label
                        key={item.key}
                        className="p-2.5 rounded-xl bg-[#07090F] border border-white/10 flex flex-col gap-1.5 cursor-pointer hover:border-white/25"
                      >
                        <span className="text-[11px] text-slate-400">{item.label}</span>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={config.graphics[item.key]}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                graphics: { ...prev.graphics, [item.key]: e.target.value },
                              }))
                            }
                            className="w-6 h-6 rounded cursor-pointer bg-transparent border-0 p-0"
                          />
                          <span className="font-mono-tech text-[11px] text-slate-200 uppercase">
                            {config.graphics[item.key]}
                          </span>
                        </div>
                      </label>
                    ))}
                  </div>
                </section>

                {/* 3.2 Typographies avec aperçu réel */}
                <section className="p-5 sm:p-6 rounded-2xl surface-card space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-1">
                      <h2 className="font-display text-base font-bold text-white">
                        2. Typographie & taille de lecture
                      </h2>
                      <p className="text-xs text-slate-400">
                        Prévisualisez chaque police de caractères avant de choisir :
                      </p>
                    </div>

                    <div className="inline-flex rounded-xl bg-[#07090F] p-1 border border-white/10">
                      {(
                        [
                          { id: 'compact', label: 'Compacte' },
                          { id: 'normal', label: 'Standard' },
                          { id: 'confortable', label: 'Confort' },
                          { id: 'grand', label: 'Grande' },
                        ] as { id: FontSizePreset; label: string }[]
                      ).map((sz) => (
                        <button
                          key={sz.id}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              graphics: { ...prev.graphics, fontSize: sz.id },
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer ${
                            config.graphics.fontSize === sz.id
                              ? 'bg-white text-slate-950 font-semibold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {sz.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {FONT_OPTIONS.map((f) => {
                      const active = config.graphics.fontFamily === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              graphics: { ...prev.graphics, fontFamily: f.id },
                            }))
                          }
                          className={`p-4 rounded-xl border text-left transition-all cursor-pointer space-y-2 ${
                            active
                              ? 'bg-white/[0.08] border-indigo-400'
                              : 'bg-[#07090F] border-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-2">
                            <span className={`${f.cls} text-xl font-bold text-white`}>Aa</span>
                            <span className="text-xs font-semibold text-indigo-300">{f.label}</span>
                          </div>
                          <div className={`${f.cls} text-sm text-slate-200 truncate`}>
                            {f.sample}
                          </div>
                          <div className="text-[11px] text-slate-500">{f.styleNote}</div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 3.3 Boutons & Arrondis avec aperçu visuel */}
                <section className="p-5 sm:p-6 rounded-2xl surface-card space-y-5">
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold text-white">
                      3. Style des boutons & formes des blocs
                    </h2>
                    <p className="text-xs text-slate-400">
                      Choisissez la silhouette de vos boutons d’action et le rayon d’arrondi :
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    {(
                      [
                        { id: 'square', label: 'Carré', radius: '0px', outline: false },
                        { id: 'soft', label: 'Adouci', radius: '6px', outline: false },
                        { id: 'rounded', label: 'Arrondi', radius: '12px', outline: false },
                        { id: 'pill', label: 'Pilule', radius: '999px', outline: false },
                        { id: 'outline', label: 'Contour', radius: '10px', outline: true },
                      ] as { id: ButtonShape; label: string; radius: string; outline: boolean }[]
                    ).map((b) => {
                      const active = config.graphics.buttonShape === b.id;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              graphics: { ...prev.graphics, buttonShape: b.id },
                            }))
                          }
                          className={`p-3 rounded-xl border flex flex-col items-center justify-between gap-2.5 cursor-pointer transition-all ${
                            active
                              ? 'bg-white/[0.08] border-indigo-400'
                              : 'bg-[#07090F] border-white/10 hover:border-white/25'
                          }`}
                        >
                          {/* Mini rendered button preview */}
                          <span
                            className="px-3 py-1 text-[10px] font-semibold"
                            style={
                              b.outline
                                ? {
                                    border: `1.5px solid ${config.graphics.buttonColor}`,
                                    color: '#FFFFFF',
                                    borderRadius: b.radius,
                                  }
                                : {
                                    backgroundColor: config.graphics.buttonColor,
                                    color: '#FFFFFF',
                                    borderRadius: b.radius,
                                  }
                            }
                          >
                            Action
                          </span>
                          <span className="text-xs text-slate-300 font-medium">{b.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-1 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300">Arrondi des cartes et encadrés</span>
                      <span className="font-mono-tech text-indigo-300">
                        {config.graphics.borderRadius} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={28}
                      step={2}
                      value={config.graphics.borderRadius}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          graphics: { ...prev.graphics, borderRadius: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                  </div>
                </section>

                {/* 3.4 Style du menu & Navigation avec schémas visuels */}
                <section className="p-5 sm:p-6 rounded-2xl surface-card space-y-5">
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold text-white">
                      4. Style de menu & barre de navigation
                    </h2>
                    <p className="text-xs text-slate-400">
                      Sélectionnez l’organisation de l’en-tête de votre futur site :
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(
                      [
                        { id: 'classic', label: 'Classique', sub: 'Logo à gauche, liens à droite' },
                        { id: 'floating', label: ' Barre flottante', sub: 'Capsule détachée moderne' },
                        { id: 'centered', label: 'Centré éditorial', sub: 'Marque au centre' },
                        { id: 'split', label: 'Double bandeau', sub: 'Barre coordonnées + menu' },
                        { id: 'minimal', label: 'Minimaliste', sub: 'Logo + menu compact épuré' },
                      ] as { id: MenuStyle; label: string; sub: string }[]
                    ).map((m) => {
                      const active = config.graphics.menuStyle === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              graphics: { ...prev.graphics, menuStyle: m.id },
                            }))
                          }
                          className={`p-3.5 rounded-xl border text-left space-y-2.5 transition-all cursor-pointer ${
                            active
                              ? 'bg-white/[0.08] border-indigo-400'
                              : 'bg-[#07090F] border-white/10 hover:border-white/25'
                          }`}
                        >
                          {/* Visual Header Diagram */}
                          <div className="h-7 rounded-md bg-white/[0.04] border border-white/[0.08] px-2 flex items-center justify-between">
                            {m.id === 'centered' ? (
                              <>
                                <span className="w-4 h-1 rounded bg-white/30" />
                                <span className="w-6 h-1.5 rounded bg-indigo-400" />
                                <span className="w-4 h-1 rounded bg-white/30" />
                              </>
                            ) : m.id === 'minimal' ? (
                              <>
                                <span className="w-5 h-1.5 rounded bg-indigo-400" />
                                <span className="w-3 h-1.5 rounded bg-white/50" />
                              </>
                            ) : (
                              <>
                                <span className="w-5 h-1.5 rounded bg-indigo-400" />
                                <div className="flex gap-1">
                                  <span className="w-3 h-1 rounded bg-white/35" />
                                  <span className="w-3 h-1 rounded bg-white/35" />
                                  <span className="w-4 h-1.5 rounded bg-white/70" />
                                </div>
                              </>
                            )}
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-white">{m.label}</div>
                            <div className="text-[11px] text-slate-400">{m.sub}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 3.5 Composition des sections, espacements & effets */}
                <section className="p-5 sm:p-6 rounded-2xl surface-card space-y-5">
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold text-white">
                      5. Mise en scène des sections, espacements & effets
                    </h2>
                  </div>

                  {/* Hero Layout */}
                  <div className="space-y-2">
                    <span className="text-xs text-slate-300 font-medium">
                      Disposition de la section d’accueil (Hero)
                    </span>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {(
                        [
                          { id: 'split', label: '2 colonnes' },
                          { id: 'centered', label: 'Centré' },
                          { id: 'minimal', label: 'Éditorial' },
                          { id: 'immersive', label: 'Immersif' },
                        ] as { id: HeroLayoutStyle; label: string }[]
                      ).map((hl) => {
                        const active = (config.graphics.heroLayout || 'split') === hl.id;
                        return (
                          <button
                            key={hl.id}
                            type="button"
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                graphics: { ...prev.graphics, heroLayout: hl.id },
                              }))
                            }
                            className={`p-3 rounded-xl border text-center space-y-2 cursor-pointer ${
                              active
                                ? 'bg-white/[0.08] border-indigo-400 text-white'
                                : 'bg-[#07090F] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <div className="h-8 rounded bg-white/[0.04] p-1.5 flex items-center justify-center gap-1.5">
                              {hl.id === 'split' && (
                                <>
                                  <span className="flex-1 h-full rounded-xs bg-white/30" />
                                  <span className="flex-1 h-full rounded-xs bg-indigo-400/50" />
                                </>
                              )}
                              {hl.id === 'centered' && (
                                <span className="w-3/5 h-3 rounded-xs bg-indigo-400/60" />
                              )}
                              {hl.id === 'minimal' && (
                                <span className="w-4/5 h-2.5 mr-auto rounded-xs bg-white/45" />
                              )}
                              {hl.id === 'immersive' && (
                                <span className="w-full h-full rounded-xs bg-gradient-to-r from-indigo-500/40 to-white/20" />
                              )}
                            </div>
                            <span className="text-xs font-medium block">{hl.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Card Surface & Spacing */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div className="space-y-2">
                      <span className="text-xs text-slate-300 font-medium">Rendu des blocs</span>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            { id: 'glass', label: 'Verre subtil' },
                            { id: 'elevated', label: 'Surface pleine' },
                            { id: 'bordered', label: 'Filet fin' },
                            { id: 'flat', label: 'Sans cadre' },
                          ] as { id: CardVisualStyle; label: string }[]
                        ).map((cs) => (
                          <button
                            key={cs.id}
                            type="button"
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                graphics: { ...prev.graphics, cardStyle: cs.id },
                              }))
                            }
                            className={`py-2 px-3 rounded-xl border text-xs font-medium cursor-pointer ${
                              (config.graphics.cardStyle || 'glass') === cs.id
                                ? 'bg-white text-slate-950 border-white font-semibold'
                                : 'bg-[#07090F] border-white/10 text-slate-300 hover:text-white'
                            }`}
                          >
                            {cs.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-xs text-slate-300 font-medium">
                        Respiration & espacements
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            { id: 'compact', label: 'Compact' },
                            { id: 'normal', label: 'Équilibré' },
                            { id: 'spacious', label: 'Aéré' },
                            { id: 'editorial', label: 'Éditorial' },
                          ] as { id: SpacingPreset; label: string }[]
                        ).map((sp) => (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                graphics: { ...prev.graphics, spacing: sp.id },
                              }))
                            }
                            className={`py-2 px-3 rounded-xl border text-xs font-medium cursor-pointer ${
                              config.graphics.spacing === sp.id
                                ? 'bg-white text-slate-950 border-white font-semibold'
                                : 'bg-[#07090F] border-white/10 text-slate-300 hover:text-white'
                            }`}
                          >
                            {sp.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Subtle Effects & Optional Banner */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div className="space-y-1.5">
                      <span className="text-xs text-slate-300 font-medium">
                        Intensité des animations
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            { id: 'none', label: 'Sobre' },
                            { id: 'subtle', label: 'Discrète' },
                            { id: 'dynamic', label: 'Fluide' },
                          ] as { id: AnimationIntensity; label: string }[]
                        ).map((an) => (
                          <button
                            key={an.id}
                            type="button"
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                graphics: { ...prev.graphics, animationLevel: an.id },
                              }))
                            }
                            className={`py-2 px-2.5 rounded-xl border text-xs font-medium cursor-pointer ${
                              (config.graphics.animationLevel || 'subtle') === an.id
                                ? 'bg-white text-slate-950 border-white font-semibold'
                                : 'bg-[#07090F] border-white/10 text-slate-300'
                            }`}
                          >
                            {an.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs text-slate-300 font-medium">
                        Bandeau d’annonce en haut du site (optionnel)
                      </label>
                      <input
                        type="text"
                        value={config.graphics.promoBannerText || ''}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            graphics: { ...prev.graphics, promoBannerText: e.target.value },
                          }))
                        }
                        placeholder="Ex. Devis sous 24h • Ouvert du mardi au samedi"
                        className="w-full rounded-xl bg-[#07090F] border border-white/12 px-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                  </div>
                </section>
              </div>
            )}

            {/* ===============================================================
                ÉTAPE 4 : STRUCTURE & PAGES DU SITE
            =============================================================== */}
            {step === 4 && (
              <div className="space-y-6 animate-fade-up">
                <div className="space-y-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Composez l’arborescence de vos pages
                  </h1>
                  <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                    Votre formule{' '}
                    <strong className="text-white">{priceBreakdown.recommendedTier.name}</strong>{' '}
                    inclut{' '}
                    <strong className="text-white">{priceBreakdown.includedPages} pages</strong>.
                    Chaque page au-delà est facturée{' '}
                    <strong className="text-indigo-300">
                      +{priceBreakdown.recommendedTier.extraPagePrice}{' '}
                      {catalog.settings.currencySymbol} HT
                    </strong>
                    .
                  </p>
                </div>

                {/* Page Quota Meter */}
                <div className="p-4 rounded-2xl surface-card flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm text-slate-200">
                    Pages sélectionnées :{' '}
                    <strong className="font-mono-tech text-white">{config.pages.length}</strong> /{' '}
                    {priceBreakdown.includedPages} incluses
                  </div>
                  <span
                    className={`px-3 py-1 rounded-lg font-mono-tech text-xs font-semibold ${
                      priceBreakdown.extraPagesCount > 0
                        ? 'bg-indigo-500/15 text-indigo-200'
                        : 'bg-emerald-500/15 text-emerald-300'
                    }`}
                  >
                    {priceBreakdown.extraPagesCount > 0
                      ? `${priceBreakdown.extraPagesCount} page(s) supp. (+${priceBreakdown.extraPagesCost} ${catalog.settings.currencySymbol} HT)`
                      : 'Toutes vos pages sont incluses (0 € supp.)'}
                  </span>
                </div>

                {/* Standard Pages Selection */}
                <div className="p-5 sm:p-6 rounded-2xl surface-card space-y-4">
                  <h2 className="font-display text-base font-bold text-white">
                    Pages disponibles en un clic
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {STANDARD_PAGE_TYPES.map((std) => {
                      const active = config.pages.some((p) => p.type === std.type);
                      return (
                        <button
                          key={std.type}
                          type="button"
                          disabled={std.locked}
                          onClick={() => toggleStandardPage(std.type)}
                          className={`p-3.5 rounded-xl border text-left transition-all flex items-start justify-between gap-3 ${
                            std.locked ? 'cursor-default' : 'cursor-pointer'
                          } ${
                            active
                              ? 'bg-white/[0.07] border-indigo-400/60'
                              : 'bg-[#07090F] border-white/10 hover:border-white/20'
                          }`}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="text-sm font-semibold text-white">{std.title}</div>
                            <div className="text-xs text-slate-400 leading-snug">
                              {std.description}
                            </div>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${
                              active
                                ? 'bg-indigo-500 text-white'
                                : 'bg-white/[0.05] text-transparent border border-white/15'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Active Menu Order & Custom Page */}
                <div className="p-5 sm:p-6 rounded-2xl surface-card space-y-4">
                  <h2 className="font-display text-base font-bold text-white">
                    Ordre d’affichage dans votre menu
                  </h2>
                  <div className="space-y-2">
                    {config.pages.map((p, idx) => (
                      <div
                        key={p.id}
                        className="px-3.5 py-2.5 rounded-xl bg-[#07090F] border border-white/10 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 h-6 rounded-md bg-white/[0.05] font-mono-tech text-xs text-slate-400 flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-medium text-white truncate">{p.title}</span>
                          <span className="text-xs font-mono-tech text-slate-500 hidden sm:inline">
                            {p.slug}
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePage(idx, -1)}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-25 text-slate-300 cursor-pointer"
                            aria-label="Monter la page"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === config.pages.length - 1}
                            onClick={() => movePage(idx, 1)}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-25 text-slate-300 cursor-pointer"
                            aria-label="Descendre la page"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          {!p.locked && (
                            <button
                              type="button"
                              onClick={() => removePageById(p.id)}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 cursor-pointer"
                              aria-label="Retirer la page"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Add Custom Page */}
                  <form onSubmit={addCustomPage} className="pt-3 border-t border-white/[0.07] flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={customPageTitle}
                      onChange={(e) => setCustomPageTitle(e.target.value)}
                      placeholder="Ajouter une page sur mesure (ex. Nos partenaires)"
                      className="flex-1 rounded-xl bg-[#07090F] border border-white/12 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-sm font-medium text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Ajouter</span>
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ===============================================================
                ÉTAPE 5 : FONCTIONNALITÉS PAR CATÉGORIES (INCLUSES VS OPTIONS)
            =============================================================== */}
            {step === 5 && (
              <div className="space-y-6 animate-fade-up">
                <div className="space-y-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Sélectionnez vos fonctionnalités
                  </h1>
                  <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                    Choisissez vos options et voyez leur prix immédiatement.
                  </p>
                </div>

                {/* Category Filter Tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {FEATURE_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setFeatureCat(cat.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        featureCat === cat.id
                          ? 'bg-white text-slate-950 font-semibold'
                          : 'bg-white/[0.04] text-slate-300 hover:text-white border border-white/[0.07]'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                {/* Group 1: Included Features (0 €) */}
                {includedCatalogFeatures.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-emerald-300">
                        Fonctionnalités incluses (0 {catalog.settings.currencySymbol})
                      </h2>
                      <span className="text-xs text-slate-400">Sans supplément</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {includedCatalogFeatures.map((feat) => {
                        const checked = config.features.includes(feat.slug);
                        const utility =
                          FEATURE_UTILITY[feat.slug] || feat.description;
                        return (
                          <button
                            key={feat.slug}
                            type="button"
                            onClick={() => toggleFeature(feat.slug)}
                            aria-pressed={checked}
                            className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                              checked
                                ? 'bg-emerald-500/[0.08] border-emerald-400/45'
                                : 'surface-card hover:border-white/20'
                            }`}
                          >
                            <div className="space-y-1.5">
                              <div className="flex items-start justify-between gap-2">
                                <span className="font-display font-bold text-sm text-white">
                                  {feat.name}
                                </span>
                                <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-300 font-mono-tech text-[11px] font-semibold shrink-0">
                                  Inclus
                                </span>
                              </div>
                              <div className="text-xs font-medium text-indigo-300">{utility}</div>
                              {SIGNATURE_FEATURES.some((slug) => slug === feat.slug) && (
                                <p className="text-xs text-slate-400 leading-relaxed">{feat.description}</p>
                              )}
                            </div>

                            <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/[0.06]">
                              <span className="text-slate-400">
                                {PREVIEWABLE_FEATURES.has(feat.slug)
                                  ? 'Visible dans l’aperçu en direct'
                                  : 'Configuré lors de la création'}
                              </span>
                              <span
                                className={`font-semibold ${
                                  checked ? 'text-emerald-300' : 'text-slate-400'
                                }`}
                              >
                                {checked ? '✓ Activé' : 'Activer'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Group 2: Optional Paid Features */}
                {paidCatalogFeatures.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <div className="flex items-center justify-between">
                      <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-slate-200">
                        Options complémentaires à la carte
                      </h2>
                      <span className="text-xs text-slate-400">
                        Choisissez seulement ce qui vous plaît
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {paidCatalogFeatures.map((feat) => {
                        const checked = config.features.includes(feat.slug);
                        const isRecommended = activeCategoryObj.recommendedFeatureSlugs.includes(
                          feat.slug
                        );
                        const utility =
                          FEATURE_UTILITY[feat.slug] || feat.description;

                        return (
                          <button
                            key={feat.slug}
                            type="button"
                            onClick={() => toggleFeature(feat.slug)}
                            aria-pressed={checked}
                            className={`p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-3 cursor-pointer ${
                              checked
                                ? 'surface-elevated ring-2 ring-indigo-400/75'
                                : 'surface-card hover:border-white/20'
                            }`}
                          >
                            <div className="space-y-2.5 w-full">
                              <FeatureLiveMiniDemo slug={feat.slug} />
                              <div className="flex items-start justify-between gap-2">
                                <div className="space-y-1">
                                  <span className="font-display font-bold text-sm text-white block">
                                    {feat.name}
                                  </span>
                                  {isRecommended && (
                                    <span className="inline-block px-2 py-0.5 rounded bg-indigo-500/15 text-indigo-300 text-[10.5px] font-medium">
                                      Pertinent pour votre secteur
                                    </span>
                                  )}
                                </div>
                                <span className="px-2.5 py-0.5 rounded-md bg-white/[0.06] text-white font-mono-tech text-xs font-semibold shrink-0">
                                  +{feat.price} {catalog.settings.currencySymbol} HT
                                </span>
                              </div>

                              <div className="text-xs font-medium text-indigo-300 pt-0.5">
                                {utility}
                              </div>
                              {SIGNATURE_FEATURES.some((slug) => slug === feat.slug) && (
                                <p className="text-xs text-slate-400 leading-relaxed">{feat.description}</p>
                              )}
                            </div>

                            <div className="flex items-center justify-between text-[11px] pt-2 border-t border-white/[0.06]">
                              <span className="text-slate-400">
                                {PREVIEWABLE_FEATURES.has(feat.slug)
                                  ? 'Simulé dans l’aperçu'
                                  : 'Intégré sur mesure'}
                              </span>
                              <span
                                className={`font-semibold ${
                                  checked ? 'text-indigo-300' : 'text-slate-400'
                                }`}
                              >
                                {checked ? '✓ Sélectionné' : '+ Ajouter'}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ===============================================================
                ÉTAPE 6 : IDENTITÉ DE L'ENTREPRISE & DOMAINE (.FR / .COM)
            =============================================================== */}
            {step === 6 && (
              <div className="space-y-6 animate-fade-up">
                <div className="space-y-2">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    Présentez votre entreprise
                  </h1>
                  <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                    Renseignez les éléments qui apparaîtront sur votre site et choisissez votre
                    adresse Internet. Vous pouvez compléter l’essentiel en une minute.
                  </p>
                </div>

                {/* Essential Identity */}
                <section className="p-5 sm:p-6 rounded-2xl surface-card space-y-5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-white mb-1.5">
                        Nom de l’entreprise ou du projet
                      </label>
                      <input
                        type="text"
                        value={config.company.companyName}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            company: { ...prev.company, companyName: e.target.value },
                          }))
                        }
                        placeholder="Ex. Atelier Clarté"
                        className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-white mb-1.5">
                        Secteur d’activité & ville
                      </label>
                      <input
                        type="text"
                        value={config.company.sector}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            company: { ...prev.company, sector: e.target.value },
                          }))
                        }
                        placeholder="Ex. Menuiserie à Lyon"
                        className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-white mb-1.5">
                      Phrase d’accroche principale
                    </label>
                    <input
                      type="text"
                      value={config.company.tagline}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          company: { ...prev.company, tagline: e.target.value },
                        }))
                      }
                      placeholder="La promesse affichée en grand sur votre page d’accueil"
                      className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-white mb-1.5">
                      Présentation de vos activités & points forts
                    </label>
                    <textarea
                      rows={3}
                      value={config.company.description}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          company: { ...prev.company, description: e.target.value },
                        }))
                      }
                      placeholder="Décrivez vos prestations principales, votre clientèle et ce qui fait la qualité de votre travail…"
                      className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                </section>

                {/* Domain Choice (.own / .fr / .com) */}
                <section className="p-5 sm:p-6 rounded-2xl surface-card space-y-4">
                  <div className="space-y-1">
                    <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                      <Globe className="w-4 h-4 text-indigo-400" />
                      <span>Votre nom de domaine (.fr ou .com)</span>
                    </h2>
                    <p className="text-xs text-slate-400">
                      Vous visualisez d’abord votre site sur un lien d’aperçu temporaire gratuit ;
                      le domaine officiel est activé après validation.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(
                      [
                        {
                          ext: '.own' as const,
                          slug: 'domain-setup',
                          title: 'J’ai déjà mon domaine',
                          priceLabel: 'Inclus (0 €)',
                          sub: 'Connexion DNS & HTTPS inclus',
                        },
                        {
                          ext: '.fr' as const,
                          slug: 'domain-fr',
                          title: 'Nouveau domaine .fr',
                          priceLabel: '+12 € HT',
                          sub: '1re année + HTTPS inclus',
                        },
                        {
                          ext: '.com' as const,
                          slug: 'domain-com',
                          title: 'Nouveau domaine .com',
                          priceLabel: '+18 € HT',
                          sub: '1re année + HTTPS inclus',
                        },
                      ]
                    ).map((opt) => {
                      const isSelected = (config.company.domainExtension || '.own') === opt.ext;
                      return (
                        <button
                          key={opt.ext}
                          type="button"
                          onClick={() => {
                            setConfig((prev) => {
                              const withoutDomains = prev.features.filter(
                                (f) =>
                                  f !== 'domain-fr' && f !== 'domain-com' && f !== 'domain-setup'
                              );
                              return {
                                ...prev,
                                features: [...withoutDomains, opt.slug],
                                company: {
                                  ...prev.company,
                                  domainExtension: opt.ext,
                                  domainStatus:
                                    opt.ext === '.own' ? 'already_have' : 'need_new',
                                },
                              };
                            });
                          }}
                          className={`p-3.5 rounded-xl border text-left space-y-1 transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-white/[0.08] border-indigo-400'
                              : 'bg-[#07090F] border-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white">{opt.title}</span>
                            <span className="font-mono-tech text-[11px] text-indigo-300 font-semibold">
                              {opt.priceLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">{opt.sub}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1.5">
                      Adresse Internet souhaitée (modifiable à tout moment)
                    </label>
                    <div className="flex items-center rounded-xl bg-[#07090F] border border-white/12 overflow-hidden">
                      <span className="px-3 py-2.5 text-xs font-mono-tech text-slate-500 border-r border-white/10">
                        www.
                      </span>
                      <input
                        type="text"
                        value={(config.company.domainName || '')
                          .replace(/^https?:\/\//, '')
                          .replace(/^www\./, '')
                          .replace(/\.(fr|com)$/i, '')}
                        onChange={(e) => {
                          const clean = e.target.value
                            .toLowerCase()
                            .replace(/^https?:\/\//, '')
                            .replace(/^www\./, '')
                            .replace(/\s+/g, '-');
                          const ext = config.company.domainExtension || '.own';
                          const full =
                            clean && ext !== '.own' && !clean.includes('.')
                              ? `${clean}${ext}`
                              : clean;
                          setConfig((prev) => ({
                            ...prev,
                            company: { ...prev.company, domainName: full },
                          }));
                        }}
                        placeholder="votre-entreprise"
                        className="flex-1 bg-transparent px-3 py-2.5 text-sm text-white font-mono-tech outline-none"
                      />
                      {config.company.domainExtension && config.company.domainExtension !== '.own' && (
                        <span className="px-3 py-2.5 text-xs font-mono-tech font-bold text-indigo-300 bg-indigo-500/10 border-l border-white/10">
                          {config.company.domainExtension}
                        </span>
                      )}
                    </div>
                  </div>
                </section>

                {/* Logo & Visual Uploads */}
                <section className="p-5 sm:p-6 rounded-2xl surface-card space-y-4">
                  <h2 className="font-display text-base font-bold text-white">
                    Logo & visuels existants <span className="text-xs font-normal text-slate-400">(facultatif)</span>
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="p-4 rounded-xl bg-[#07090F] border border-dashed border-white/15 hover:border-indigo-400/50 flex items-center gap-3 cursor-pointer transition-colors">
                      <Upload className="w-5 h-5 text-indigo-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">
                          {uploadingLogo ? 'Importation…' : 'Importer votre logo'}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          PNG, SVG, JPG ou WEBP
                        </div>
                      </div>
                      <input
                        type="file"
                        accept=".png,.jpg,.jpeg,.webp,.svg"
                        onChange={handleLogoUpload}
                        className="hidden"
                      />
                    </label>

                    <label className="p-4 rounded-xl bg-[#07090F] border border-dashed border-white/15 hover:border-indigo-400/50 flex items-center gap-3 cursor-pointer transition-colors">
                      <Upload className="w-5 h-5 text-indigo-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">
                          {uploadingDocs ? 'Envoi…' : 'Joindre photos ou cahier des charges'}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          Photos, PDF, Word (max 10 Mo)
                        </div>
                      </div>
                      <input
                        type="file"
                        multiple
                        accept=".png,.jpg,.jpeg,.webp,.pdf,.doc,.docx,.txt,.zip"
                        onChange={(e) => handleProjectFilesUpload(e, 'photo')}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {config.company.documents.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {config.company.documents.map((doc) => (
                        <span
                          key={doc.id}
                          className="px-2.5 py-1 rounded-lg bg-white/[0.05] text-xs text-slate-200 inline-flex items-center gap-2"
                        >
                          <span className="truncate max-w-[180px]">{doc.originalName}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                company: {
                                  ...prev.company,
                                  documents: prev.company.documents.filter((d) => d.id !== doc.id),
                                },
                              }))
                            }
                            className="text-slate-400 hover:text-rose-300 cursor-pointer"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Collapsible Optional Details to avoid administrative overload */}
                  <div className="pt-2 border-t border-white/[0.06]">
                    <button
                      type="button"
                      onClick={() => setShowOptionalCompanyDetails((v) => !v)}
                      className="w-full py-2 flex items-center justify-between text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                    >
                      <span>
                        Ajouter des détails facultatifs (horaires, bouton principal, réseaux sociaux)
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${
                          showOptionalCompanyDetails ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {showOptionalCompanyDetails && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-3 animate-fade-up">
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">
                            Texte du bouton principal
                          </label>
                          <input
                            type="text"
                            value={config.company.primaryCtaText || ''}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                company: { ...prev.company, primaryCtaText: e.target.value },
                              }))
                            }
                            placeholder="Ex. Demander un devis"
                            className="w-full rounded-xl bg-[#07090F] border border-white/12 px-3 py-2 text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">
                            Horaires d’ouverture
                          </label>
                          <input
                            type="text"
                            value={config.company.openingHours || ''}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                company: { ...prev.company, openingHours: e.target.value },
                              }))
                            }
                            placeholder="Ex. Lun–Ven 9h–18h"
                            className="w-full rounded-xl bg-[#07090F] border border-white/12 px-3 py-2 text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">Instagram</label>
                          <input
                            type="text"
                            value={config.company.socials.instagram}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                company: {
                                  ...prev.company,
                                  socials: { ...prev.company.socials, instagram: e.target.value },
                                },
                              }))
                            }
                            placeholder="@votrecompte"
                            className="w-full rounded-xl bg-[#07090F] border border-white/12 px-3 py-2 text-xs text-white"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-400 mb-1">
                            Sites d’inspiration appréciés
                          </label>
                          <input
                            type="text"
                            value={config.company.referenceUrls || ''}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                company: { ...prev.company, referenceUrls: e.target.value },
                              }))
                            }
                            placeholder="Exemples de sites que vous aimez"
                            className="w-full rounded-xl bg-[#07090F] border border-white/12 px-3 py-2 text-xs text-white"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              </div>
            )}

            {/* ===============================================================
                ÉTAPE 7 : RÉCAPITULATIF PROFESSIONNEL & FORMULAIRE FINAL
            =============================================================== */}
            {step === 7 && (
              <div className="space-y-6 animate-fade-up">
                {submittedQuote ? (
                  /* CONFIRMATION APRÈS ENVOI */
                  <div className="p-7 sm:p-9 rounded-3xl surface-elevated space-y-6">
                    <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center text-emerald-400">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>

                    <div className="space-y-2">
                      <span className="font-mono-tech text-xs font-semibold text-emerald-300">
                        Dossier enregistré • Référence {submittedQuote.reference}
                      </span>
                      <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                        Votre demande de devis a bien été transmise.
                      </h1>
                      <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                        Merci <strong className="text-white">{config.company.contactName}</strong>.
                        Votre configuration pour{' '}
                        <strong className="text-white">{submittedQuote.projectName}</strong> (estimation{' '}
                        <strong className="text-white font-mono-tech">
                          {submittedQuote.estimatedTotal.toLocaleString('fr-FR')}{' '}
                          {catalog.settings.currencySymbol} HT
                        </strong>
                        ) a été enregistrée. Notre équipe l’étudie et vous recontacte à l’adresse{' '}
                        <strong className="text-white">{config.company.email}</strong>.
                      </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/[0.08] space-y-2 text-xs sm:text-sm text-slate-300">
                      <div className="font-semibold text-white">Prochaines étapes :</div>
                      <p>
                        1. Vérification technique de vos choix par notre équipe • 2. Échange rapide
                        et envoi de votre devis détaillé • 3. Présentation d’un aperçu temporaire de
                        votre site avant règlement et mise en ligne finale.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-2 no-print">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-4 py-3 rounded-xl bg-white text-slate-950 font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                        <span>Imprimer / Enregistrer en PDF</span>
                      </button>

                      {user ? (
                        <Link
                          to="/espace-client"
                          className="px-4 py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-sm font-medium text-white"
                        >
                          Ouvrir mon espace client
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={handleSaveClick}
                          className="px-4 py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-sm font-medium text-white cursor-pointer"
                        >
                          Créer un accès espace client pour suivre ce dossier
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                        Récapitulatif de votre projet & demande de devis
                      </h1>
                      <p className="text-sm sm:text-[15px] text-slate-300 leading-relaxed">
                        Vérifiez chaque aspect de votre futur site Internet. Vous pouvez modifier
                        n’importe quelle section en un clic sans recommencer votre configuration.
                      </p>
                    </div>

                    {/* 7.1 Présentation structurée du projet avec boutons Modifier */}
                    <section className="p-5 sm:p-6 rounded-2xl surface-card divide-y divide-white/[0.07]">
                      {/* Type & Modèle */}
                      <div className="pb-4 flex items-start justify-between gap-4">
                        <div className="space-y-1">
                          <span className="text-xs text-slate-400">Type de site & Modèle</span>
                          <div className="font-display font-bold text-base text-white">
                            {activeCategoryObj.title} ({selectedSiteTypeObj.name}) • Modèle{' '}
                            {selectedDesignObj?.name}
                          </div>
                          <div className="text-xs text-slate-400">
                            Typographie : {config.graphics.fontFamily} • Menu :{' '}
                            {config.graphics.menuStyle} • Boutons : {config.graphics.buttonShape}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => goToStep(1)}
                            className="text-xs text-indigo-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Type</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => goToStep(2)}
                            className="text-xs text-indigo-300 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Design</span>
                          </button>
                        </div>
                      </div>

                      {/* Couleurs */}
                      <div className="py-4 flex items-start justify-between gap-4">
                        <div className="space-y-2">
                          <span className="text-xs text-slate-400">Palette chromatique</span>
                          <div className="flex flex-wrap gap-2">
                            {[
                              { label: 'Principale', hex: config.graphics.primaryColor },
                              { label: 'Secondaire', hex: config.graphics.secondaryColor },
                              { label: 'Fond', hex: config.graphics.backgroundColor },
                              { label: 'Boutons', hex: config.graphics.buttonColor },
                            ].map((sw) => (
                              <span
                                key={sw.label}
                                className="px-2.5 py-1 rounded-lg bg-[#07090F] border border-white/10 inline-flex items-center gap-2 text-xs text-slate-300"
                              >
                                <span
                                  className="w-3 h-3 rounded-full border border-white/25"
                                  style={{ backgroundColor: sw.hex }}
                                />
                                <span>{sw.label}</span>
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => goToStep(3)}
                          className="text-xs text-indigo-300 hover:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Modifier</span>
                        </button>
                      </div>

                      {/* Pages */}
                      <div className="py-4 flex items-start justify-between gap-4">
                        <div className="space-y-2">
                          <span className="text-xs text-slate-400">
                            Pages demandées ({config.pages.length})
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {config.pages.map((p, i) => (
                              <span
                                key={p.id}
                                className="px-2.5 py-1 rounded-md bg-white/[0.04] text-xs text-slate-200"
                              >
                                {i + 1}. {p.title}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => goToStep(4)}
                          className="text-xs text-indigo-300 hover:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Modifier</span>
                        </button>
                      </div>

                      {/* Fonctionnalités & Options */}
                      <div className="py-4 flex items-start justify-between gap-4">
                        <div className="space-y-2">
                          <span className="text-xs text-slate-400">
                            Fonctionnalités incluses ({selectedIncludedFeatures.length}) & options
                            choisies ({selectedPaidFeatures.length})
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {priceBreakdown.selectedFeaturesDetails.map((f) => (
                              <span
                                key={f.slug}
                                className={`px-2.5 py-1 rounded-md text-xs ${
                                  f.price > 0
                                    ? 'bg-indigo-500/15 border border-indigo-400/25 text-indigo-200'
                                    : 'bg-white/[0.04] text-slate-300'
                                }`}
                              >
                                {f.name}
                                {f.price > 0
                                  ? ` (+${f.price} ${catalog.settings.currencySymbol})`
                                  : ' (Inclus)'}
                              </span>
                            ))}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => goToStep(5)}
                          className="text-xs text-indigo-300 hover:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Modifier</span>
                        </button>
                      </div>

                      {/* Entreprise & Domaine */}
                      <div className="pt-4 flex items-start justify-between gap-4">
                        <div className="space-y-1 text-xs text-slate-300">
                          <span className="text-slate-400 block">Entreprise & Adresse Internet</span>
                          <div className="text-sm font-semibold text-white">
                            {config.company.companyName || 'À renseigner dans le formulaire ci-dessous'}
                          </div>
                          <div>
                            Domaine :{' '}
                            {config.company.domainName
                              ? `www.${config.company.domainName}`
                              : config.company.domainExtension === '.own'
                              ? 'Domaine existant connecté gratuitement'
                              : `Extension choisie ${config.company.domainExtension}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => goToStep(6)}
                          className="text-xs text-indigo-300 hover:text-white inline-flex items-center gap-1 shrink-0 cursor-pointer"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Modifier</span>
                        </button>
                      </div>
                    </section>

                    {/* 7.2 Tarif détaillé & transparent (Zéro fausse remise) */}
                    <section className="p-5 sm:p-6 rounded-2xl surface-elevated space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <h2 className="font-display text-base sm:text-lg font-bold text-white">
                          Détail transparent de votre tarif
                        </h2>
                        <select
                          value={priceBreakdown.recommendedTier.slug}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              selectedTierSlug: e.target.value,
                            }))
                          }
                          aria-label="Formule tarifaire"
                          className="rounded-xl bg-[#07090F] border border-white/15 px-3 py-1.5 text-xs text-slate-200"
                        >
                          {catalog.pricingTiers.map((t) => (
                            <option key={t.slug} value={t.slug}>
                              Formule {t.name} ({t.basePrice} {catalog.settings.currencySymbol} HT)
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-2.5 text-sm text-slate-300 border-y border-white/[0.08] py-4">
                        <div className="flex items-center justify-between gap-4">
                          <span>
                            Socle {priceBreakdown.recommendedTier.name} (jusqu’à{' '}
                            {priceBreakdown.includedPages} pages incluses)
                          </span>
                          <span className="font-mono-tech font-semibold text-white">
                            {priceBreakdown.basePrice.toLocaleString('fr-FR')}{' '}
                            {catalog.settings.currencySymbol} HT
                          </span>
                        </div>

                        {priceBreakdown.designModifier > 0 && (
                          <div className="flex items-center justify-between gap-4">
                            <span>Modèle graphique ({selectedDesignObj?.name})</span>
                            <span className="font-mono-tech text-slate-200">
                              +{priceBreakdown.designModifier} {catalog.settings.currencySymbol} HT
                            </span>
                          </div>
                        )}

                        {priceBreakdown.extraPagesCount > 0 && (
                          <div className="flex items-center justify-between gap-4">
                            <span>
                              {priceBreakdown.extraPagesCount} page(s) supplémentaire(s)
                            </span>
                            <span className="font-mono-tech text-slate-200">
                              +{priceBreakdown.extraPagesCost} {catalog.settings.currencySymbol} HT
                            </span>
                          </div>
                        )}

                        {selectedPaidFeatures.map((opt) => (
                          <div
                            key={opt.slug}
                            className="flex items-center justify-between gap-4 text-xs sm:text-sm text-slate-300"
                          >
                            <span>Option : {opt.name}</span>
                            <span className="font-mono-tech text-slate-200">
                              +{opt.price} {catalog.settings.currencySymbol} HT
                            </span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-baseline justify-between gap-4">
                        <div>
                          <div className="font-display font-bold text-base text-white">
                            Montant total estimé
                          </div>
                          <div className="text-xs text-slate-400">
                            Création facturée une seule fois • 0 € d’abonnement imposé
                          </div>
                        </div>
                        <div className="font-mono-tech text-2xl sm:text-3xl font-bold text-white">
                          {priceBreakdown.estimatedTotal.toLocaleString('fr-FR')}{' '}
                          {catalog.settings.currencySymbol}{' '}
                          <span className="text-xs font-normal text-slate-400">HT</span>
                        </div>
                      </div>

                      <p className="text-xs text-slate-400 leading-relaxed">
                        {catalog.settings.pricingDisclaimer}
                      </p>
                    </section>

                    {/* 7.3 Ce qui va se passer après l'envoi */}
                    <section className="p-5 sm:p-6 rounded-2xl surface-card space-y-3">
                      <h2 className="font-display text-sm font-semibold uppercase tracking-wider text-indigo-300">
                        Que se passe-t-il après l’envoi de votre demande ?
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-slate-300">
                        <div className="p-3 rounded-xl bg-white/[0.025] space-y-1">
                          <div className="font-semibold text-white">1. Analyse & Contact</div>
                          <p className="text-slate-400 leading-relaxed">
                            Nous étudions votre configuration et échangeons avec vous pour confirmer
                            vos besoins.
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-white/[0.025] space-y-1">
                          <div className="font-semibold text-white">2. Aperçu temporaire</div>
                          <p className="text-slate-400 leading-relaxed">
                            Vous consultez un lien de prévisualisation de votre site avant sa mise
                            en ligne officielle.
                          </p>
                        </div>
                        <div className="p-3 rounded-xl bg-white/[0.025] space-y-1">
                          <div className="font-semibold text-white">3. Livraison clé en main</div>
                          <p className="text-slate-400 leading-relaxed">
                            Après validation et règlement, nous connectons votre domaine officiel et
                            ouvrons le site.
                          </p>
                        </div>
                      </div>
                    </section>

                    {/* 7.4 Formulaire final simple, clair et professionnel */}
                    <form
                      onSubmit={handleQuoteSubmit}
                      className="p-5 sm:p-7 rounded-2xl surface-card space-y-5"
                    >
                      <div className="space-y-1">
                        <h2 className="font-display text-lg font-bold text-white">
                          Vos coordonnées pour recevoir votre devis
                        </h2>
                        <p className="text-xs text-slate-400">
                          Aucun paiement n’est demandé à cette étape. Vos informations nous servent
                          uniquement à vous transmettre votre proposition.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-white mb-1">
                            Nom de l’entreprise *
                          </label>
                          <input
                            type="text"
                            required
                            value={config.company.companyName}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                company: { ...prev.company, companyName: e.target.value },
                              }))
                            }
                            placeholder="Ex. Maison Horizon"
                            className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                          />
                          <p className="text-[11px] text-slate-500 mt-1">
                            Nom de votre société, commerce ou futur projet.
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-white mb-1">
                            Nom du responsable *
                          </label>
                          <input
                            type="text"
                            required
                            value={config.company.contactName}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                company: { ...prev.company, contactName: e.target.value },
                              }))
                            }
                            placeholder="Ex. Claire Moreau"
                            className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                          />
                          <p className="text-[11px] text-slate-500 mt-1">
                            La personne référente pour échanger sur le projet.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-white mb-1">
                            Adresse e-mail *
                          </label>
                          <input
                            type="email"
                            required
                            value={config.company.email}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                company: { ...prev.company, email: e.target.value },
                              }))
                            }
                            placeholder="contact@entreprise.fr"
                            className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                          />
                          <p className="text-[11px] text-slate-500 mt-1">
                            Pour l’envoi de votre devis détaillé et du lien d’aperçu.
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-white mb-1">
                            Téléphone <span className="text-slate-400 font-normal">(si souhaité)</span>
                          </label>
                          <input
                            type="tel"
                            value={config.company.phone}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                company: { ...prev.company, phone: e.target.value },
                              }))
                            }
                            placeholder="06 00 00 00 00"
                            className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                          />
                          <p className="text-[11px] text-slate-500 mt-1">
                            Optionnel, utile pour clarifier rapidement un détail.
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-white mb-1">
                            Secteur d’activité *
                          </label>
                          <input
                            type="text"
                            required
                            value={config.company.sector}
                            onChange={(e) =>
                              setConfig((prev) => ({
                                ...prev,
                                company: { ...prev.company, sector: e.target.value },
                              }))
                            }
                            placeholder="Ex. Artisan rénovation, Restaurant, Boutique…"
                            className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                          />
                          <p className="text-[11px] text-slate-500 mt-1">
                            Votre métier principal.
                          </p>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-white mb-1">
                            Délai souhaité
                          </label>
                          <select
                            value={desiredDeadline}
                            onChange={(e) => setDesiredDeadline(e.target.value)}
                            className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white focus:outline-none focus:border-indigo-400"
                          >
                            <option value="Dès que possible">Dès que possible</option>
                            <option value="Sous 2 à 3 semaines">Sous 2 à 3 semaines</option>
                            <option value="Sous 3 à 5 semaines">Sous 3 à 5 semaines</option>
                            <option value="Sous 2 mois">Sous 2 mois</option>
                            <option value="À définir ensemble">À définir ensemble</option>
                          </select>
                          <p className="text-[11px] text-slate-500 mt-1">
                            Horizon souhaité pour la mise en ligne.
                          </p>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-medium text-white mb-1">
                          Informations complémentaires <span className="text-slate-400 font-normal">(optionnel)</span>
                        </label>
                        <textarea
                          rows={3}
                          value={clientMessage}
                          onChange={(e) => setClientMessage(e.target.value)}
                          placeholder="Précisez vos attentes particulières, vos questions ou tout détail utile à notre équipe…"
                          className="w-full rounded-xl bg-[#07090F] border border-white/12 px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                        />
                      </div>

                      <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/25 text-xs text-emerald-100 leading-relaxed">
                        <strong>0 € maintenant — Sans engagement :</strong> Vous recevez d’abord un{' '}
                        <strong>site de test gratuit</strong>, vous dites si c’est bon avec{' '}
                        <strong>👍 ou 👎</strong>, et vous ne payez qu’ensuite pour choisir votre
                        vrai domaine (<strong>.fr</strong>, <strong>.com</strong>…) et recevoir le
                        site officiel !
                      </div>

                      <button
                        type="submit"
                        disabled={submittingQuote}
                        className="w-full py-4 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
                      >
                        {submittingQuote ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span>
                          Envoyer ma demande & Recevoir mon site de test gratuit (estimé{' '}
                          {priceBreakdown.estimatedTotal.toLocaleString('fr-FR')}{' '}
                          {catalog.settings.currencySymbol})
                        </span>
                      </button>
                    </form>
                  </>
                )}
              </div>
            )}

            {/* Desktop Step Navigation Footer */}
            {!submittedQuote && (
              <div className="hidden lg:flex items-center justify-between pt-4 border-t border-white/[0.07]">
                <button
                  type="button"
                  disabled={step === 1}
                  onClick={() => goToStep(step - 1)}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-30 border border-white/10 text-sm font-medium text-slate-200 inline-flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Étape précédente</span>
                </button>

                {step < 7 && (
                  <button
                    type="button"
                    onClick={() => goToStep(step + 1)}
                    className="px-6 py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-semibold text-sm inline-flex items-center gap-2 shadow-sm cursor-pointer"
                  >
                    <span>Continuer vers l’étape {step + 1}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* RIGHT PANEL: STICKY REAL-TIME PREVIEW (Desktop) */}
          <div className="hidden lg:block lg:col-span-6 xl:col-span-6 sticky top-[148px] h-[calc(100dvh-170px)]">
            <LiveSitePreview
              config={config}
              designs={catalog.designs}
              viewport={previewViewport}
              onViewportChange={setPreviewViewport}
            />
          </div>
        </div>
      </div>

      {/* =====================================================================
          MOBILE BOTTOM BAR — ACCESSIBLE, COHERENT PRICE & LIVE PREVIEW
      ===================================================================== */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#080A12]/96 backdrop-blur-2xl border-t border-white/10 px-3.5 pt-2.5 safe-bottom no-print">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => goToStep(step - 1)}
            className="w-11 h-11 rounded-xl bg-white/[0.05] border border-white/10 disabled:opacity-30 text-white flex items-center justify-center shrink-0"
            aria-label="Étape précédente"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setMobilePreviewOpen(true)}
            className="flex-1 h-11 px-3 rounded-xl bg-white/[0.06] border border-white/12 text-xs font-medium text-white flex items-center justify-center gap-2"
          >
            <Eye className="w-4 h-4 text-indigo-400 shrink-0" />
            <span>Aperçu</span>
            <span className="font-mono-tech font-bold text-indigo-200">
              • {priceBreakdown.estimatedTotal.toLocaleString('fr-FR')}{' '}
              {catalog.settings.currencySymbol} HT
            </span>
          </button>

          {step < 7 && (
            <button
              type="button"
              onClick={() => goToStep(step + 1)}
              className="h-11 px-4 rounded-xl bg-white text-slate-950 text-xs font-semibold flex items-center gap-1.5 shrink-0"
            >
              <span>Suivant</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* MOBILE FULLSCREEN LIVE PREVIEW DRAWER */}
      {mobilePreviewOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-[#06070B] flex flex-col">
          <div className="px-4 py-3 bg-[#0A0D15] border-b border-white/10 flex items-center justify-between">
            <div>
              <div className="font-display font-bold text-sm text-white">Aperçu temps réel</div>
              <div className="text-[11px] text-slate-400 font-mono-tech">
                {priceBreakdown.estimatedTotal.toLocaleString('fr-FR')}{' '}
                {catalog.settings.currencySymbol} HT • {config.pages.length} pages
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobilePreviewOpen(false)}
              className="px-3.5 py-2 rounded-xl bg-white text-slate-950 text-xs font-semibold flex items-center gap-1.5"
            >
              <X className="w-4 h-4" />
              <span>Fermer</span>
            </button>
          </div>
          <div className="flex-1 overflow-hidden p-2">
            <LiveSitePreview
              config={config}
              designs={catalog.designs}
              viewport={previewViewport}
              onViewportChange={setPreviewViewport}
            />
          </div>
        </div>
      )}

      {/* STEP 2 DESIGN TEMPLATE FULL PREVIEW MODAL */}
      {inspectedDesignModal && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6"
          onClick={() => setInspectedDesignModal(null)}
        >
          <div
            className="w-full max-w-5xl h-[88dvh] rounded-3xl bg-[#0A0D16] border border-white/15 flex flex-col overflow-hidden shadow-2xl animate-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 bg-[#0D111D]">
              <div>
                <span className="text-xs text-indigo-300 font-mono-tech">
                  Prévisualisation du modèle • {inspectedDesignModal.suggestedFont}
                </span>
                <h3 className="font-display font-bold text-base text-white">
                  Modèle {inspectedDesignModal.name}
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    handleSelectDesign(inspectedDesignModal.id);
                    setInspectedDesignModal(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-white text-slate-950 text-xs font-semibold cursor-pointer"
                >
                  Sélectionner ce modèle
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedDesignModal(null)}
                  className="p-2 rounded-xl bg-white/[0.06] text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-hidden p-2 sm:p-4">
              <LiveSitePreview
                config={{
                  ...config,
                  designStyle: inspectedDesignModal.id,
                  graphics: {
                    ...config.graphics,
                    primaryColor: inspectedDesignModal.previewColors.primary,
                    secondaryColor: inspectedDesignModal.previewColors.secondary,
                    backgroundColor: inspectedDesignModal.previewColors.background,
                    buttonColor: inspectedDesignModal.previewColors.button,
                    textColor: inspectedDesignModal.previewColors.text,
                    fontFamily: inspectedDesignModal.suggestedFont,
                    borderRadius: inspectedDesignModal.suggestedRadius,
                    buttonShape: inspectedDesignModal.suggestedButtonShape,
                    menuStyle: inspectedDesignModal.suggestedMenu,
                    spacing: inspectedDesignModal.suggestedSpacing,
                  },
                }}
                designs={catalog.designs}
              />
            </div>
          </div>
        </div>
      )}

      {/* OPTIONAL CLOUD ACCOUNT SAVE MODAL */}
      {authModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAuthModalOpen(false)}
        >
          <div
            className="max-w-md w-full rounded-2xl surface-elevated p-6 sm:p-7 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-mono-tech uppercase text-indigo-400">
                  Espace client
                </span>
                <h3 className="font-display text-xl font-bold text-white mt-0.5">
                  Sauvegarder dans votre compte
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#07090F] border border-white/10 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`py-2 rounded-lg cursor-pointer ${
                  authMode === 'register' ? 'bg-white text-slate-950' : 'text-slate-400'
                }`}
              >
                Créer mon compte
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`py-2 rounded-lg cursor-pointer ${
                  authMode === 'login' ? 'bg-white text-slate-950' : 'text-slate-400'
                }`}
              >
                Connexion
              </button>
            </div>

            <form onSubmit={handleInlineAuthSubmit} className="space-y-3.5">
              {authMode === 'register' && (
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Nom complet *</label>
                  <input
                    type="text"
                    required
                    value={authFullName}
                    onChange={(e) => setAuthFullName(e.target.value)}
                    placeholder="Claire Moreau"
                    className="w-full rounded-xl bg-[#07090F] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs text-slate-300 mb-1">Adresse e-mail *</label>
                <input
                  type="email"
                  required
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  placeholder="contact@entreprise.fr"
                  className="w-full rounded-xl bg-[#07090F] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">Mot de passe *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="6 caractères minimum"
                  className="w-full rounded-xl bg-[#07090F] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Continuer et sauvegarder</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
