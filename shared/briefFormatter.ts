import { DEFAULT_DESIGN_TEMPLATES, DEFAULT_FEATURES_CATALOG, SITE_TYPES } from './defaults';
import type { FeatureCatalogItem, SiteConfigurationData } from './types';

export interface BriefMetadata {
  reference?: string;
  projectName?: string;
  clientName?: string;
  clientEmail?: string;
  estimatedPrice?: number;
  desiredDeadline?: string;
  clientMessage?: string;
  currencySymbol?: string;
}

/**
 * Génère un cahier des charges complet, propre et structuré prêt à être envoyé
 * directement à un développeur ou un agent IA pour créer le site du client de A à Z.
 */
export function formatFullCreationBrief(
  config: SiteConfigurationData,
  meta: BriefMetadata = {},
  featuresCatalog: FeatureCatalogItem[] = DEFAULT_FEATURES_CATALOG
): string {
  const siteTypeObj = SITE_TYPES.find((t) => t.id === config.siteType);
  const designObj = DEFAULT_DESIGN_TEMPLATES.find((d) => d.id === config.designStyle);
  const c = config.company;
  const g = config.graphics;
  const currency = meta.currencySymbol || '€';

  const domainStatusLabel =
    c.domainStatus === 'already_have'
      ? 'Possède déjà son nom de domaine'
      : c.domainStatus === 'need_new'
      ? 'Souhaite la création / réservation du nom de domaine'
      : 'À conseiller';

  const contentReadinessLabel =
    c.contentReadiness === 'have_all'
      ? 'Le client fournit ses propres textes et photos'
      : c.contentReadiness === 'need_all_turnkey'
      ? 'Clé en main intégral : rédiger tous les textes persuasifs + sélectionner des visuels HD pro'
      : 'Aide souhaitée pour optimiser/rédiger les textes et compléter les visuels';

  const selectedFeaturesLines = config.features.map((slug) => {
    const f = featuresCatalog.find((item) => item.slug === slug);
    return f
      ? `- [x] ${f.name} (${slug}) — ${f.description}`
      : `- [x] ${slug}`;
  });

  const pagesLines = config.pages.map(
    (p, idx) =>
      `${idx + 1}. ${p.title} (${p.slug}) — Type: ${p.type}${
        p.description ? ` | Contenu attendu : ${p.description}` : ''
      }`
  );

  const socialsList = [
    c.socials?.instagram ? `- Instagram : ${c.socials.instagram}` : null,
    c.socials?.tiktok ? `- TikTok : ${c.socials.tiktok}` : null,
    c.socials?.facebook ? `- Facebook : ${c.socials.facebook}` : null,
    c.socials?.linkedin ? `- LinkedIn : ${c.socials.linkedin}` : null,
    c.socials?.youtube ? `- YouTube : ${c.socials.youtube}` : null,
    c.socials?.x ? `- X / Twitter : ${c.socials.x}` : null,
    c.socials?.googleMapsUrl ? `- Fiche Google / Maps : ${c.socials.googleMapsUrl}` : null,
  ].filter(Boolean);

  const docsList = (c.documents || []).map(
    (doc) => `- [${doc.category.toUpperCase()}] ${doc.originalName} (${doc.url})`
  );

  return `====================================================================
CAHIER DES CHARGES COMPLET — CRÉATION DE SITE SUR MESURE
${meta.reference ? `Référence dossier : ${meta.reference}` : 'Dossier Configurateur'}
====================================================================

CONSIGNE DE RÉALISATION :
Crée un site Internet professionnel complet, moderne, ultra-propre, responsive (iPhone, Tablette, Desktop) et orienté conversion en respectant scrupuleusement toutes les informations client ci-dessous.

--------------------------------------------------------------------
1. IDENTITÉ DE L'ENTREPRISE & POSITIONNEMENT
--------------------------------------------------------------------
- Nom de l'entreprise / Marque : ${c.companyName || meta.projectName || 'Non renseigné'}
- Secteur d'activité : ${c.sector || siteTypeObj?.sampleSector || 'Non renseigné'}
- Ville & Zone d'intervention (SEO local) : ${c.cityZone || c.address || 'Non précisé'}
- Slogan / Accroche principale : ${c.tagline || 'À proposer sur mesure selon le secteur'}
- Présentation de l'activité :
${c.description || 'À rédiger de façon persuasive et professionnelle selon le secteur.'}

--------------------------------------------------------------------
2. OBJECTIF COMMERCIAL, OFFRE & ARGUMENTS DE VENTE
--------------------------------------------------------------------
- Objectif n°1 du site : ${c.mainGoal || 'Générer des prises de contact et demandes de devis'}
- Texte du bouton principal (CTA) : "${c.primaryCtaText || siteTypeObj?.sampleCta || 'Nous contacter'}"
- Ton de communication souhaité : ${c.toneOfVoice || 'Professionnel & rassurant'}
- Prestations / Produits phares & Tarifs indicatifs :
${c.keyServices || 'Non détaillé — structurer des offres claires adaptées au secteur.'}
- Arguments de confiance / Garanties à mettre en avant :
${c.trustBadges && c.trustBadges.length > 0 ? c.trustBadges.map((b) => `  • ${b}`).join('\n') : '  • Qualité professionnelle & accompagnement réactif'}
- Bandeau d'annonce haut de page souhaité : ${g.promoBannerText ? `"${g.promoBannerText}"` : 'Aucun bandeau imposé'}

--------------------------------------------------------------------
3. COORDONNÉES, HORAIRES & RÉSEAUX SOCIAUX À INTÉGRER
--------------------------------------------------------------------
- Nom du contact : ${c.contactName || meta.clientName || 'Non renseigné'}
- Téléphone affiché : ${c.phone || 'Non renseigné'}
- Numéro WhatsApp direct : ${c.whatsapp || c.phone || 'Non renseigné'}
- E-mail de contact : ${c.email || meta.clientEmail || 'Non renseigné'}
- Adresse postale : ${c.address || 'Non renseignée'}
- Horaires d'ouverture : ${c.openingHours || 'Non précisés'}
- Réseaux sociaux & Liens :
${socialsList.length > 0 ? socialsList.join('\n') : '  Aucun lien social fourni'}

--------------------------------------------------------------------
4. DIRECTION ARTISTIQUE & CHARTE GRAPHIQUE EXACTE
--------------------------------------------------------------------
- Type de site : ${siteTypeObj?.name || config.siteType}${config.customTypeDetails ? ` (${config.customTypeDetails})` : ''}
- Style visuel choisi : ${designObj?.name || config.designStyle} (${designObj?.tagline || ''})
- Ambiance lumineuse : ${g.themeTone === 'light' ? 'Clair lumineux' : g.themeTone === 'mixed' ? 'Contraste mixte (alternance sombre/clair)' : 'Sombre premium'}
- Disposition du Hero (Haut d'accueil) : ${g.heroLayout || 'split'}
- Style visuel des cartes/blocs : ${g.cardStyle || 'glass'}
- Intensité des animations : ${g.animationLevel || 'subtle'}
- Palette de couleurs HEX exacte :
  • Couleur Primaire : ${g.primaryColor}
  • Couleur Secondaire : ${g.secondaryColor}
  • Couleur de Fond : ${g.backgroundColor}
  • Couleur des Boutons : ${g.buttonColor}
  • Couleur du Texte : ${g.textColor}
- Police principale : ${g.fontFamily} (Taille : ${g.fontSize})
- Forme des boutons : ${g.buttonShape} | Arrondis des blocs : ${g.borderRadius}px
- Espacement : ${g.spacing} | Style du menu : ${g.menuStyle}

--------------------------------------------------------------------
5. ARBORESCENCE EXACTE DU MENU (${config.pages.length} PAGES)
--------------------------------------------------------------------
${pagesLines.join('\n')}

--------------------------------------------------------------------
6. FONCTIONNALITÉS & MODULES À INTÉGRER (${config.features.length})
--------------------------------------------------------------------
${selectedFeaturesLines.length > 0 ? selectedFeaturesLines.join('\n') : '- Formulaire de contact standard'}

--------------------------------------------------------------------
7. CONTENUS, DOMAINE, FICHIERS JOINTS & CONSIGNES CLIENT
--------------------------------------------------------------------
- Nom de domaine souhaité : ${c.domainName || 'À définir'} (${domainStatusLabel})
- Préparation des textes & photos : ${contentReadinessLabel}
- Sites exemples / Inspirations appréciées : ${c.referenceUrls || 'Aucune URL fournie'}
- Logo URL : ${c.logoUrl || 'Aucun logo uploadé'}
- Fichiers / Photos transmis (${docsList.length}) :
${docsList.length > 0 ? docsList.join('\n') : '  Aucun fichier joint'}
- Notes complémentaires dans le configurateur :
${c.customNotes || 'Aucune note'}
${meta.desiredDeadline ? `- Délai souhaité par le client : ${meta.desiredDeadline}` : ''}
${meta.clientMessage ? `- Message lors de la demande de devis :\n${meta.clientMessage}` : ''}
${meta.estimatedPrice !== undefined ? `- Budget / Tarif configuré : ${meta.estimatedPrice} ${currency} HT` : ''}
====================================================================`;
}
