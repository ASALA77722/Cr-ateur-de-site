import { SITE_TYPES } from './defaults';
import {
  DesignTemplate,
  FeatureCatalogItem,
  PricingTier,
  SiteConfigurationData,
} from './types';

export interface PriceBreakdown {
  recommendedTier: PricingTier;
  basePrice: number;
  designModifier: number;
  includedPages: number;
  totalPages: number;
  extraPagesCount: number;
  extraPagesCost: number;
  selectedFeaturesDetails: {
    slug: string;
    name: string;
    price: number;
  }[];
  featuresCost: number;
  estimatedTotal: number;
  marketEquivalentTotal: number;
  estimatedSavings: number;
  isCustomProject: boolean;
}

export function calculatePriceBreakdown(
  config: SiteConfigurationData,
  tiers: PricingTier[],
  designs: DesignTemplate[],
  featuresCatalog: FeatureCatalogItem[]
): PriceBreakdown {
  const siteTypeDef = SITE_TYPES.find((t) => t.id === config.siteType) || SITE_TYPES[0];

  // Determine recommended or explicitly chosen tier
  const targetTierSlug = config.selectedTierSlug || siteTypeDef.recommendedTier;
  const fallbackTier = tiers[0] || {
    slug: 'essentiel',
    name: 'Essentiel',
    tagline: '',
    description: '',
    basePrice: 290,
    marketReferencePrice: 1160,
    isCustomQuote: false,
    includedPages: 4,
    extraPagePrice: 25,
    deliveryWeeks: '2 à 3 semaines',
    highlighted: false,
    badges: [],
    includedFeaturesSummary: [],
  };

  const recommendedTier =
    tiers.find((t) => t.slug === targetTierSlug) ||
    tiers.find((t) => t.slug === siteTypeDef.recommendedTier) ||
    fallbackTier;

  const activeDesign = designs.find((d) => d.id === config.designStyle);
  const designModifier = activeDesign ? Number(activeDesign.priceModifier || 0) : 0;

  const totalPages = Math.max(1, config.pages.length);
  const includedPages = Math.max(1, Number(recommendedTier.includedPages || 4));
  const extraPagesCount = Math.max(0, totalPages - includedPages);
  const extraPagesCost = extraPagesCount * Number(recommendedTier.extraPagePrice || 0);

  const selectedFeaturesDetails: { slug: string; name: string; price: number }[] = [];
  for (const slug of config.features) {
    const feat = featuresCatalog.find((f) => f.slug === slug);
    if (feat && feat.enabled) {
      selectedFeaturesDetails.push({
        slug: feat.slug,
        name: feat.name,
        price: feat.includedInBase ? 0 : Number(feat.price || 0),
      });
    }
  }

  const featuresCost = selectedFeaturesDetails.reduce((acc, item) => acc + item.price, 0);
  const basePrice = Number(recommendedTier.basePrice || 0);
  const estimatedTotal = Math.max(0, basePrice + designModifier + extraPagesCost + featuresCost);
  const baseMarketRef =
    recommendedTier.marketReferencePrice && recommendedTier.marketReferencePrice > basePrice
      ? Number(recommendedTier.marketReferencePrice)
      : basePrice * 4;
  const marketEquivalentTotal = Math.round(
    baseMarketRef + (designModifier + extraPagesCost + featuresCost) * 4
  );
  const estimatedSavings = Math.max(0, marketEquivalentTotal - estimatedTotal);

  return {
    recommendedTier,
    basePrice,
    designModifier,
    includedPages,
    totalPages,
    extraPagesCount,
    extraPagesCost,
    selectedFeaturesDetails,
    featuresCost,
    estimatedTotal,
    marketEquivalentTotal,
    estimatedSavings,
    isCustomProject: Boolean(recommendedTier.isCustomQuote || config.siteType === 'personnalise'),
  };
}
