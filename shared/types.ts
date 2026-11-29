export type SiteTypeId =
  | 'vitrine'
  | 'professionnel'
  | 'entreprise'
  | 'portfolio'
  | 'immobilier'
  | 'restaurant'
  | 'reservation'
  | 'boutique'
  | 'evenementiel'
  | 'personnalise';

export type DesignStyleId =
  | 'minimaliste'
  | 'moderne'
  | 'luxe'
  | 'elegant'
  | 'futuriste'
  | 'industriel'
  | 'corporate'
  | 'creatif'
  | 'classique'
  | 'ecommerce';

export type FontFamilyId =
  | 'Inter'
  | 'Plus Jakarta Sans'
  | 'Space Grotesk'
  | 'Syne'
  | 'Playfair Display'
  | 'Cormorant Garamond'
  | 'DM Sans'
  | 'JetBrains Mono';

export type FontSizePreset = 'compact' | 'normal' | 'confortable' | 'grand';
export type ButtonShape = 'square' | 'soft' | 'rounded' | 'pill' | 'outline';
export type SpacingPreset = 'compact' | 'normal' | 'spacious' | 'editorial';
export type MenuStyle = 'classic' | 'centered' | 'floating' | 'minimal' | 'split';

export type PageTypeId =
  | 'accueil'
  | 'a-propos'
  | 'services'
  | 'realisations'
  | 'galerie'
  | 'boutique'
  | 'contact'
  | 'faq'
  | 'avis'
  | 'blog'
  | 'reservation'
  | 'custom';

export interface SitePageItem {
  id: string;
  type: PageTypeId;
  title: string;
  slug: string;
  description?: string;
  locked?: boolean;
}

export interface GraphicCustomization {
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  buttonColor: string;
  textColor: string;
  fontFamily: FontFamilyId;
  fontSize: FontSizePreset;
  buttonShape: ButtonShape;
  borderRadius: number; // 0 to 32 px
  spacing: SpacingPreset;
  menuStyle: MenuStyle;
}

export interface UploadedDocument {
  id: string;
  originalName: string;
  fileName: string;
  mimeType: string;
  size: number;
  url: string;
  category: 'logo' | 'photo' | 'document';
  uploadedAt: string;
}

export interface CompanyIdentity {
  companyName: string;
  sector: string;
  tagline: string;
  description: string;
  logoUrl: string;
  contactName: string;
  address: string;
  phone: string;
  email: string;
  socials: {
    instagram: string;
    linkedin: string;
    facebook: string;
    x: string;
    youtube: string;
  };
  customNotes: string;
  documents: UploadedDocument[];
}

export interface SiteConfigurationData {
  siteType: SiteTypeId;
  customTypeDetails: string;
  designStyle: DesignStyleId;
  selectedTierSlug?: string;
  graphics: GraphicCustomization;
  pages: SitePageItem[];
  features: string[]; // array of feature slugs
  company: CompanyIdentity;
}

export interface SiteTypeDefinition {
  id: SiteTypeId;
  name: string;
  subtitle: string;
  description: string;
  recommendedTier: 'essentiel' | 'professionnel' | 'premium' | 'sur-mesure';
  defaultPages: PageTypeId[];
  defaultFeatures: string[];
  sampleCompanyName: string;
  sampleSector: string;
  sampleHeroTitle: string;
  sampleHeroSubtitle: string;
  sampleCta: string;
}

export interface DesignTemplate {
  id: DesignStyleId;
  name: string;
  tagline: string;
  description: string;
  layoutVariant: 'editorial' | 'bento' | 'split' | 'centered' | 'grid' | 'brutalist' | 'classic' | 'commerce';
  previewColors: {
    primary: string;
    secondary: string;
    background: string;
    button: string;
    text: string;
  };
  suggestedFont: FontFamilyId;
  suggestedRadius: number;
  suggestedButtonShape: ButtonShape;
  suggestedMenu: MenuStyle;
  suggestedSpacing: SpacingPreset;
  priceModifier: number;
  enabled: boolean;
}

export interface FeatureCatalogItem {
  slug: string;
  name: string;
  category: 'essentiel' | 'contenu' | 'interaction' | 'commerce' | 'espace-membre' | 'croissance';
  description: string;
  price: number;
  includedInBase: boolean;
  enabled: boolean;
  sortOrder: number;
}

export interface PricingTier {
  slug: 'essentiel' | 'professionnel' | 'premium' | 'sur-mesure';
  name: string;
  tagline: string;
  description: string;
  basePrice: number;
  marketReferencePrice?: number;
  isCustomQuote: boolean;
  includedPages: number;
  extraPagePrice: number;
  deliveryWeeks: string;
  highlighted: boolean;
  badges: string[];
  includedFeaturesSummary: string[];
}

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
  sortOrder: number;
}

export interface ShowcaseProject {
  id: number;
  title: string;
  clientSector: string;
  summary: string;
  siteType: SiteTypeId;
  designStyle: DesignStyleId;
  accentColor: string;
  bgColor: string;
  metrics: string;
  featuresUsed: string[];
}

export interface SiteSettings {
  brandName: string;
  brandTagline: string;
  heroMainTitle: string;
  heroSubtitle: string;
  heroBadge: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  currencySymbol: string;
  pricingDisclaimer: string;
  footerLegalNote: string;
  notificationWebhookUrl?: string;
  notificationEmailTo?: string;
}

export interface PublicCatalogPayload {
  settings: SiteSettings;
  pricingTiers: PricingTier[];
  features: FeatureCatalogItem[];
  designs: DesignTemplate[];
  faqs: FaqItem[];
  showcase: ShowcaseProject[];
  stripeStatus: {
    configured: boolean;
    publishableKey: string | null;
    mode: 'live' | 'test' | 'unconfigured';
  };
  adminInitialized: boolean;
}

export interface UserProfile {
  id: number;
  email: string;
  fullName: string;
  companyName: string;
  phone: string;
  role: 'client' | 'admin';
  createdAt: string;
}

export interface SavedConfiguration {
  id: number;
  userId: number;
  name: string;
  status: 'draft' | 'quoted' | 'ordered';
  data: SiteConfigurationData;
  estimatedTotal: number;
  recommendedTier: string;
  createdAt: string;
  updatedAt: string;
}

export type QuoteStatus = 'pending' | 'reviewing' | 'sent' | 'accepted' | 'declined';

export interface QuoteRecord {
  id: number;
  reference: string;
  userId: number;
  userEmail?: string;
  userName?: string;
  configurationId: number;
  projectName: string;
  configSnapshot: SiteConfigurationData;
  estimatedTotal: number;
  finalPrice: number | null;
  clientMessage: string;
  desiredDeadline: string;
  adminProposalNote: string;
  status: QuoteStatus;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'awaiting_kickoff'
  | 'discovery'
  | 'design'
  | 'development'
  | 'qa_testing'
  | 'completed'
  | 'cancelled';

export type PaymentStatus = 'unconfigured_pending' | 'awaiting_payment' | 'paid' | 'refunded';

export interface ProjectMilestone {
  key: 'discovery' | 'design' | 'development' | 'qa_testing' | 'completed';
  label: string;
  completed: boolean;
  completedAt?: string;
}

export interface OrderRecord {
  id: number;
  reference: string;
  userId: number;
  userEmail?: string;
  userName?: string;
  quoteId: number;
  configurationId: number;
  projectName: string;
  configSnapshot: SiteConfigurationData;
  amount: number;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  progressPercent: number;
  stagingUrl: string;
  deliveryNotes: string;
  stripeSessionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InternalNote {
  id: number;
  entityType: 'quote' | 'order' | 'client';
  entityId: number;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface ActivityHistoryItem {
  id: number;
  userId: number;
  actionType: string;
  title: string;
  details: string;
  entityRef: string;
  createdAt: string;
}
