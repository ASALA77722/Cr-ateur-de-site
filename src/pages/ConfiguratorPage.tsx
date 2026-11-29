import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Building2,
  Check,
  CheckCircle2,
  Eye,
  FileText,
  FileUp,
  GripVertical,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Loader2,
  Palette,
  Plus,
  RotateCcw,
  Save,
  Send,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  applyBusinessPresetToConfig,
  buildPagesFromTypes,
  createDefaultConfiguration,
  QUICK_BUSINESS_PRESETS,
  SITE_TYPES,
  STANDARD_PAGE_TYPES,
  SUGGESTED_CTAS,
  SUGGESTED_GOALS,
  SUGGESTED_TRUST_BADGES,
} from '../../shared/defaults';
import { calculatePriceBreakdown } from '../../shared/pricing';
import type {
  AnimationIntensity,
  ButtonShape,
  CardVisualStyle,
  DesignStyleId,
  FontFamilyId,
  FontSizePreset,
  HeroLayoutStyle,
  MenuStyle,
  PageTypeId,
  QuickBusinessPreset,
  QuoteRecord,
  SavedConfiguration,
  SiteConfigurationData,
  SitePageItem,
  SiteTypeId,
  SpacingPreset,
  ThemeTone,
  UserProfile,
} from '../../shared/types';
import { LiveSitePreview, PreviewViewport } from '../components/preview/LiveSitePreview';
import { MiniDesignThumbnail } from '../components/preview/MiniDesignThumbnail';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest, uploadFiles } from '../lib/api';

const DRAFT_STORAGE_KEY = 'av_configurator_draft_v1';

const STEPS = [
  { num: 1, label: 'Type de site', short: 'Type', icon: Layers },
  { num: 2, label: 'Choix du design', short: 'Design', icon: LayoutTemplate },
  { num: 3, label: 'Personnalisation', short: 'Graphisme', icon: Palette },
  { num: 4, label: 'Structure & Pages', short: 'Pages', icon: GripVertical },
  { num: 5, label: 'Fonctionnalités', short: 'Modules', icon: Sliders },
  { num: 6, label: 'Identité entreprise', short: 'Entreprise', icon: Building2 },
  { num: 7, label: 'Récapitulatif & Devis', short: 'Devis', icon: FileText },
];

const FONT_OPTIONS: { id: FontFamilyId; label: string; styleNote: string }[] = [
  { id: 'Inter', label: 'Inter', styleNote: 'Néo-grotesque ultra-lisible' },
  { id: 'Plus Jakarta Sans', label: 'Plus Jakarta Sans', styleNote: 'Géométrique contemporaine' },
  { id: 'Space Grotesk', label: 'Space Grotesk', styleNote: 'Tech & avant-gardiste' },
  { id: 'Syne', label: 'Syne', styleNote: 'Direction artistique audacieuse' },
  { id: 'Playfair Display', label: 'Playfair Display', styleNote: 'Sérif éditorial prestigieux' },
  { id: 'Cormorant Garamond', label: 'Cormorant Garamond', styleNote: 'Haute couture & maison de luxe' },
  { id: 'DM Sans', label: 'DM Sans', styleNote: 'Clarté corporate & institutionnelle' },
  { id: 'JetBrains Mono', label: 'JetBrains Mono', styleNote: 'Ingénierie & précision industrielle' },
];

const CURATED_PALETTES = [
  {
    name: 'Indigo & Cyan Optique',
    primary: '#6366F1',
    secondary: '#22D3EE',
    background: '#0B0F19',
    button: '#6366F1',
    text: '#F8FAFC',
  },
  {
    name: 'Noir & Or Champagne',
    primary: '#D4AF37',
    secondary: '#9E824C',
    background: '#09090B',
    button: '#D4AF37',
    text: '#F5F3EF',
  },
  {
    name: 'Ivoire & Vert Forêt',
    primary: '#2F4842',
    secondary: '#8C7A6B',
    background: '#F6F4F0',
    button: '#2F4842',
    text: '#1C2220',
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
    name: 'Obsidienne & Émeraude',
    primary: '#10B981',
    secondary: '#14B8A6',
    background: '#07110E',
    button: '#10B981',
    text: '#ECFDF5',
  },
  {
    name: 'Acier & Orange Industriel',
    primary: '#F97316',
    secondary: '#64748B',
    background: '#111317',
    button: '#F97316',
    text: '#F1F5F9',
  },
];

export const ConfiguratorPage: React.FC = () => {
  const { catalog, user, setUser, showToast } = usePlatform();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [step, setStep] = useState<number>(1);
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
      // ignore corrupted local draft
    }
    return createDefaultConfiguration();
  });

  const [loadedConfigId, setLoadedConfigId] = useState<number | null>(null);
  const [projectTitle, setProjectTitle] = useState<string>('');
  const [applyDesignHarmony, setApplyDesignHarmony] = useState<boolean>(true);
  const [applyTypePreset, setApplyTypePreset] = useState<boolean>(true);

  // Preview controls
  const [previewViewport, setPreviewViewport] = useState<PreviewViewport>('desktop');
  const [mobilePreviewOpen, setMobilePreviewOpen] = useState<boolean>(false);

  // Step 4 custom page form & drag index
  const [customPageTitle, setCustomPageTitle] = useState<string>('');
  const [customPageDesc, setCustomPageDesc] = useState<string>('');
  const [draggedPageIdx, setDraggedPageIdx] = useState<number | null>(null);

  // Step 5 feature category filter
  const [featureCat, setFeatureCat] = useState<string>('all');

  // Step 6 file upload states
  const [uploadingLogo, setUploadingLogo] = useState<boolean>(false);
  const [uploadingDocs, setUploadingDocs] = useState<boolean>(false);

  // Step 7 Quote Request & Save states
  const [desiredDeadline, setDesiredDeadline] = useState<string>('Sous 4 à 6 semaines');
  const [clientMessage, setClientMessage] = useState<string>('');
  const [savingDraft, setSavingDraft] = useState<boolean>(false);
  const [submittingQuote, setSubmittingQuote] = useState<boolean>(false);
  const [submittedQuote, setSubmittedQuote] = useState<QuoteRecord | null>(null);

  // Inline Auth Modal when saving/quoting while logged out
  const [authModalAction, setAuthModalAction] = useState<'save' | 'quote' | null>(null);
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
          showToast(
            `Mode Admin actif : vous modifiez en direct le site ${res.reference}.`,
            'info'
          );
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
      setConfig((prev) => ({
        ...prev,
        siteType: def.id,
        pages: buildPagesFromTypes(def.defaultPages),
        features: [...def.defaultFeatures],
      }));
    }

    if (tierParam && catalog.pricingTiers.some((t) => t.slug === tierParam)) {
      setConfig((prev) => ({
        ...prev,
        selectedTierSlug: tierParam,
      }));
    }
  }, [searchParams, user, catalog.pricingTiers, showToast]);

  // Persist draft automatically in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore quota error
    }
  }, [config]);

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

  // Handlers
  const handleSelectSiteType = (typeId: SiteTypeId) => {
    const def = SITE_TYPES.find((t) => t.id === typeId);
    if (!def) return;

    setConfig((prev) => ({
      ...prev,
      siteType: typeId,
      selectedTierSlug: undefined,
      pages: applyTypePreset ? buildPagesFromTypes(def.defaultPages) : prev.pages,
      features: applyTypePreset ? [...def.defaultFeatures] : prev.features,
    }));
  };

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

  const toggleStandardPage = (pType: PageTypeId) => {
    if (pType === 'accueil') return; // Accueil is locked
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
      showToast('Veuillez saisir le titre de votre page personnalisée.', 'error');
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
      description: customPageDesc.trim() || 'Section personnalisée selon vos besoins.',
    };

    setConfig((prev) => ({
      ...prev,
      pages: [...prev.pages, newPage],
    }));
    setCustomPageTitle('');
    setCustomPageDesc('');
    showToast(`Page « ${title} » ajoutée à l’arborescence.`, 'success');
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

  const toggleFeature = (slug: string) => {
    setConfig((prev) => {
      const exists = prev.features.includes(slug);
      return {
        ...prev,
        features: exists
          ? prev.features.filter((f) => f !== slug)
          : [...prev.features, slug],
      };
    });
  };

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
        showToast('Logo importé et appliqué à l’aperçu en direct.', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur upload logo.', 'error');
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
      showToast(`${uploaded.length} fichier(s) ajouté(s) au dossier projet.`, 'success');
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
    setLoadedConfigId(null);
    setProjectTitle('');
    setSubmittedQuote(null);
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(fresh));
    showToast('Configuration réinitialisée.', 'info');
  };

  const performSaveConfiguration = async () => {
    setSavingDraft(true);
    try {
      const nameToSave =
        projectTitle.trim() ||
        config.company.companyName.trim() ||
        `Projet ${SITE_TYPES.find((t) => t.id === config.siteType)?.name || 'Web'}`;

      if (loadedConfigId) {
        const res = await apiRequest<{ configuration: SavedConfiguration }>(
          `/api/client/configurations/${loadedConfigId}`,
          {
            method: 'PUT',
            body: JSON.stringify({ name: nameToSave, data: config }),
          }
        );
        setLoadedConfigId(res.configuration.id);
        showToast('Modifications sauvegardées dans votre espace client.', 'success');
      } else {
        const res = await apiRequest<{ configuration: SavedConfiguration }>(
          '/api/client/configurations',
          {
            method: 'POST',
            body: JSON.stringify({ name: nameToSave, data: config }),
          }
        );
        setLoadedConfigId(res.configuration.id);
        showToast('Projet enregistré dans votre espace client !', 'success');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur de sauvegarde.', 'error');
    } finally {
      setSavingDraft(false);
    }
  };

  const performQuoteSubmission = async () => {
    setSubmittingQuote(true);
    try {
      const nameToSave =
        projectTitle.trim() ||
        config.company.companyName.trim() ||
        `Projet ${SITE_TYPES.find((t) => t.id === config.siteType)?.name || 'Sur Mesure'}`;

      const res = await apiRequest<{ quote: QuoteRecord; configurationId: number }>(
        '/api/client/quotes',
        {
          method: 'POST',
          body: JSON.stringify({
            configurationId: loadedConfigId,
            projectName: nameToSave,
            data: config,
            clientMessage,
            desiredDeadline,
          }),
        }
      );

      setLoadedConfigId(res.configurationId);
      setSubmittedQuote(res.quote);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(`Demande de devis ${res.quote.reference} transmise avec succès !`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur envoi devis.', 'error');
    } finally {
      setSubmittingQuote(false);
    }
  };

  const handleSaveClick = () => {
    if (!user) {
      setAuthEmail(config.company.email || '');
      setAuthFullName(config.company.contactName || '');
      setAuthModalAction('save');
      return;
    }
    performSaveConfiguration();
  };

  const handleQuoteSubmitClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (!config.company.companyName.trim()) {
      showToast('Veuillez indiquer le nom de votre entreprise ou projet (Étape 6 ou ci-dessous).', 'error');
      return;
    }
    if (!user) {
      setAuthEmail(config.company.email || '');
      setAuthFullName(config.company.contactName || '');
      setAuthModalAction('quote');
      return;
    }
    performQuoteSubmission();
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

      const pendingAction = authModalAction;
      setAuthModalAction(null);
      if (pendingAction === 'save') {
        await performSaveConfiguration();
      } else if (pendingAction === 'quote') {
        await performQuoteSubmission();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Échec d’authentification.', 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  const selectedSiteTypeObj = SITE_TYPES.find((t) => t.id === config.siteType) || SITE_TYPES[0];
  const selectedDesignObj =
    catalog.designs.find((d) => d.id === config.designStyle) || catalog.designs[0];

  return (
    <div className="min-h-[calc(100dvh-72px)] bg-[#07080D] pb-24 lg:pb-10">
      {/* Top Studio Stepper Bar */}
      <div className="border-b border-white/[0.08] bg-[#0A0D16]/95 sticky top-16 sm:top-[72px] z-30 backdrop-blur-xl">
        <div className="max-w-[1600px] mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          {/* 7-Step Horizontal Navigator */}
          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {STEPS.map((s) => {
              const Icon = s.icon;
              const isCurrent = step === s.num;
              const isDone = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setStep(s.num)}
                  className={`flex items-center gap-2 px-2.5 sm:px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                    isCurrent
                      ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                      : isDone
                      ? 'bg-indigo-500/12 text-indigo-200 border border-indigo-500/25 hover:bg-indigo-500/20'
                      : 'bg-white/[0.03] text-slate-400 border border-white/[0.06] hover:text-white'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-mono-tech font-bold ${
                      isCurrent
                        ? 'bg-white text-indigo-700'
                        : isDone
                        ? 'bg-indigo-500/30 text-indigo-200'
                        : 'bg-white/10 text-slate-300'
                    }`}
                  >
                    {isDone ? <Check className="w-3 h-3" /> : s.num}
                  </span>
                  <Icon className="w-3.5 h-3.5 hidden xl:block" />
                  <span className="hidden md:inline">{s.label}</span>
                  <span className="md:hidden">{s.short}</span>
                </button>
              );
            })}
          </div>

          {/* Mobile Quick Save & Reset */}
          <div className="flex lg:hidden items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleSaveClick}
              disabled={savingDraft}
              title="Sauvegarder ma configuration"
              className="p-2 rounded-xl bg-white/[0.06] border border-white/12 text-indigo-300"
              aria-label="Sauvegarder ma configuration"
            >
              {savingDraft ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={resetConfiguration}
              title="Réinitialiser"
              className="p-2 rounded-xl bg-white/[0.03] border border-white/10 text-slate-400"
              aria-label="Réinitialiser la configuration"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>

          {/* Right Quick Actions & Live Estimate */}
          <div className="hidden lg:flex items-center gap-3 shrink-0">
            <div className="text-right pr-2 border-r border-white/10">
              <div className="text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                Tarif direct (-75 % vs marché)
              </div>
              <div className="font-mono-tech text-base font-bold text-white flex items-baseline justify-end gap-2">
                <span className="text-xs line-through text-slate-500 font-normal">
                  {priceBreakdown.marketEquivalentTotal.toLocaleString('fr-FR')}{' '}
                  {catalog.settings.currencySymbol}
                </span>
                <span>
                  {priceBreakdown.estimatedTotal.toLocaleString('fr-FR')}{' '}
                  {catalog.settings.currencySymbol}{' '}
                  <span className="text-[11px] font-normal text-slate-400">HT</span>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveClick}
              disabled={savingDraft}
              className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/12 text-xs font-medium text-slate-100 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {savingDraft ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5 text-indigo-400" />
              )}
              <span>{loadedConfigId ? 'Mettre à jour' : 'Sauvegarder'}</span>
            </button>

            <button
              type="button"
              onClick={resetConfiguration}
              title="Réinitialiser la configuration"
              className="p-2 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile / iPhone Live Price & Savings Strip */}
        <button
          type="button"
          onClick={() => setStep(7)}
          className="lg:hidden w-full border-t border-emerald-400/20 bg-gradient-to-r from-emerald-950/55 via-[#0B1220] to-indigo-950/50 px-3.5 py-2 flex items-center justify-between gap-2 text-left"
        >
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="text-[11px] text-slate-300 font-medium">Votre tarif :</span>
            <span className="font-mono-tech text-sm font-bold text-white">
              {priceBreakdown.estimatedTotal.toLocaleString('fr-FR')}{' '}
              {catalog.settings.currencySymbol} HT
            </span>
            <span className="text-[11px] font-mono-tech line-through text-rose-300/80">
              {priceBreakdown.marketEquivalentTotal.toLocaleString('fr-FR')}{' '}
              {catalog.settings.currencySymbol}
            </span>
          </div>
          <span className="shrink-0 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/35 text-[10px] font-mono-tech font-bold text-emerald-300">
            -{priceBreakdown.estimatedSavings.toLocaleString('fr-FR')}{' '}
            {catalog.settings.currencySymbol} (-
            {priceBreakdown.marketEquivalentTotal > priceBreakdown.estimatedTotal
              ? Math.round(
                  (1 - priceBreakdown.estimatedTotal / priceBreakdown.marketEquivalentTotal) * 100
                )
              : 75}{' '}
            %)
          </span>
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 pt-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 xl:gap-8 items-start">
          {/* LEFT PANEL: STEP CONTROLS */}
          <div className="lg:col-span-6 xl:col-span-5 space-y-6">
            {/* ADMIN DIRECT EDIT BANNER (Change any created site or domain ending anytime!) */}
            {adminEditTarget && user?.role === 'admin' && (
              <div className="p-4 rounded-2xl bg-amber-500/15 border border-amber-400/45 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-mono-tech uppercase font-bold text-amber-300">
                      ⚡ Mode Admin — Modification directe du site créé
                    </span>
                    <div className="font-display font-bold text-sm text-white">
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
                <p className="text-xs text-amber-100/90">
                  Modifiez librement les couleurs, textes, pages, modules ou la fin du domaine (<strong>.fr</strong> / <strong>.com</strong>) à tout moment : le lien d’aperçu client se met à jour instantanément.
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
                        'Site client et lien de démonstration mis à jour instantanément !',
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
                  className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                >
                  {savingAdminEdit ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Enregistrer les modifications sur le site du client</span>
                </button>
              </div>
            )}

            {/* Guided Progress & Anti-Lost Bar */}
            <div className="p-3.5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white">
                  Progression : Étape {step} sur 7 ({Math.round((step / 7) * 100)} %)
                </span>
                {step < 7 && (
                  <button
                    type="button"
                    onClick={() => setStep(7)}
                    className="text-emerald-300 hover:text-emerald-200 font-semibold underline cursor-pointer"
                  >
                    Passer directement au devis →
                  </button>
                )}
              </div>
              <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-500 via-cyan-400 to-emerald-400 transition-all duration-300"
                  style={{ width: `${Math.round((step / 7) * 100)}%` }}
                />
              </div>
              <p className="text-[11px] text-slate-400">
                Facile & sans stress : choisissez uniquement ce qui vous inspire, tout le reste est déjà pré-réglé pour vous.
              </p>
            </div>

            {/* ÉTAPE 1 : TYPE DE SITE */}
            {step === 1 && (
              <div className="space-y-5">
                {/* 1-Click Express Business Starter Packs */}
                <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950/45 via-[#0C101D] to-emerald-950/25 border border-indigo-400/30 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-mono-tech uppercase text-emerald-300 font-bold">
                        ⚡ Démarrage express en 1 clic
                      </span>
                      <h2 className="font-display font-bold text-sm sm:text-base text-white">
                        Choisissez votre métier, on pré-remplit les meilleures options :
                      </h2>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_BUSINESS_PRESETS.map((preset: QuickBusinessPreset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          const nextCfg = applyBusinessPresetToConfig(preset, catalog.designs);
                          setConfig((prev) => ({
                            ...nextCfg,
                            company: {
                              ...nextCfg.company,
                              companyName: prev.company.companyName,
                              contactName: prev.company.contactName,
                              phone: prev.company.phone,
                              email: prev.company.email,
                              address: prev.company.address,
                              logoUrl: prev.company.logoUrl,
                              documents: prev.company.documents,
                            },
                          }));
                          showToast(
                            `Pack « ${preset.label} » chargé ! Couleurs, pages et modules adaptés.`,
                            'success'
                          );
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-[#080B14] hover:bg-indigo-600/25 border border-white/12 hover:border-indigo-400/50 text-xs font-medium text-slate-200 hover:text-white flex items-center gap-1.5 transition-all cursor-pointer"
                      >
                        <span>{preset.emoji}</span>
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-mono-tech uppercase tracking-widest text-indigo-400">
                      Étape 1 sur 7
                    </span>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                      Quel type de site souhaitez-vous créer ?
                    </h1>
                    <p className="text-sm text-slate-400 mt-1">
                      Sélectionnez la nature de votre projet pour adapter l’architecture et calculer votre tarif direct studio (-75 % vs agence).
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 bg-white/[0.04] border border-white/10 px-3 py-2 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyTypePreset}
                      onChange={(e) => setApplyTypePreset(e.target.checked)}
                      className="accent-indigo-500 rounded"
                    />
                    <span>Pré-sélectionner les pages & modules recommandés</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {SITE_TYPES.map((t) => {
                    const selected = config.siteType === t.id;
                    const tierInfo =
                      catalog.pricingTiers.find((pt) => pt.slug === t.recommendedTier) ||
                      catalog.pricingTiers[0];
                    const mktPrice = tierInfo
                      ? tierInfo.marketReferencePrice || tierInfo.basePrice * 4
                      : 0;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectSiteType(t.id)}
                        className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                          selected
                            ? 'bg-indigo-500/15 border-indigo-400 shadow-lg shadow-indigo-950/40'
                            : 'bg-[#0C0F1A] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-sm sm:text-base text-white">
                              {t.name}
                            </span>
                            {selected && (
                              <span className="w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3" />
                              </span>
                            )}
                          </div>
                          <div className="text-xs font-medium text-indigo-300">{t.subtitle}</div>
                          <p className="text-xs text-slate-400 leading-relaxed">{t.description}</p>
                        </div>

                        <div className="pt-2.5 border-t border-white/[0.07] flex items-center justify-between gap-2 text-[11px] font-mono-tech">
                          {tierInfo ? (
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-emerald-300 font-bold text-xs">
                                Dès {tierInfo.basePrice} {catalog.settings.currencySymbol}
                              </span>
                              <span className="line-through text-slate-500">
                                {mktPrice.toLocaleString('fr-FR')} {catalog.settings.currencySymbol}
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400">{t.defaultPages.length} pages</span>
                          )}
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-bold text-[10px]">
                            -75 %
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {config.siteType === 'personnalise' && (
                  <div className="p-4 rounded-2xl bg-indigo-950/25 border border-indigo-400/30 space-y-2">
                    <label className="block text-xs font-semibold text-indigo-200">
                      Précisez le concept ou les besoins spécifiques de votre site personnalisé :
                    </label>
                    <textarea
                      rows={3}
                      value={config.customTypeDetails}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, customTypeDetails: e.target.value }))
                      }
                      placeholder="Ex : Place de marché B2B, plateforme d’apprentissage, configurateur métier, connexion CRM..."
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                )}
              </div>
            )}

            {/* ÉTAPE 2 : CHOIX DU DESIGN */}
            {step === 2 && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-mono-tech uppercase tracking-widest text-indigo-400">
                      Étape 2 sur 7
                    </span>
                    <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                      Choisissez votre direction artistique
                    </h1>
                    <p className="text-sm text-slate-400 mt-1">
                      Chaque univers possède sa propre mise en page et sa prévisualisation dédiée.
                    </p>
                  </div>

                  <label className="inline-flex items-center gap-2 text-xs text-slate-300 bg-white/[0.04] border border-white/10 px-3 py-2 rounded-xl cursor-pointer">
                    <input
                      type="checkbox"
                      checked={applyDesignHarmony}
                      onChange={(e) => setApplyDesignHarmony(e.target.checked)}
                      className="accent-indigo-500 rounded"
                    />
                    <span>Appliquer aussi la palette & police du style</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {activeDesigns.map((d) => {
                    const selected = config.designStyle === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => handleSelectDesign(d.id)}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col gap-3 ${
                          selected
                            ? 'bg-indigo-500/15 border-indigo-400 shadow-lg shadow-indigo-950/40'
                            : 'bg-[#0C0F1A] border-white/10 hover:border-white/25'
                        }`}
                      >
                        <MiniDesignThumbnail design={d} />

                        <div className="space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display font-bold text-base text-white">
                              {d.name}
                            </span>
                            <span className="text-[11px] font-mono-tech px-2 py-0.5 rounded bg-white/[0.06] text-slate-300">
                              {d.priceModifier > 0
                                ? `+${d.priceModifier} ${catalog.settings.currencySymbol}`
                                : 'Inclus'}
                            </span>
                          </div>
                          <div className="text-xs font-medium text-indigo-300">{d.tagline}</div>
                          <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                            {d.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ÉTAPE 3 : PERSONNALISATION GRAPHIQUE (11 critères) */}
            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <span className="text-xs font-mono-tech uppercase tracking-widest text-indigo-400">
                    Étape 3 sur 7
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                    Personnalisation graphique intégrale
                  </h1>
                  <p className="text-sm text-slate-400 mt-1">
                    Ajustez finement vos couleurs, votre typographie, vos boutons et vos menus.
                  </p>
                </div>

                {/* Harmonies rapides */}
                <div className="p-4 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-3">
                  <div className="text-xs font-semibold text-slate-200">
                    Harmonies chromatiques prêtes à l’emploi :
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {CURATED_PALETTES.map((pal) => (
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
                        className="p-2.5 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 text-left space-y-1.5 cursor-pointer"
                      >
                        <div className="flex items-center gap-1">
                          {[pal.background, pal.primary, pal.secondary, pal.button].map(
                            (c, idx) => (
                              <span
                                key={idx}
                                className="w-4 h-4 rounded-full border border-white/20"
                                style={{ backgroundColor: c }}
                              />
                            )
                          )}
                        </div>
                        <div className="text-[11px] font-medium text-slate-300 truncate">
                          {pal.name}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5 Sélecteurs de couleurs précis */}
                <div className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h2 className="text-sm font-display font-bold text-white">
                    Palette de couleurs sur mesure
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {(
                      [
                        { key: 'primaryColor', label: 'Couleur principale' },
                        { key: 'secondaryColor', label: 'Couleur secondaire' },
                        { key: 'backgroundColor', label: 'Couleur du fond' },
                        { key: 'buttonColor', label: 'Couleur des boutons' },
                        { key: 'textColor', label: 'Couleur des textes' },
                      ] as const
                    ).map((item) => (
                      <div
                        key={item.key}
                        className="p-3 rounded-xl bg-[#080A12] border border-white/10 flex items-center justify-between gap-3"
                      >
                        <div>
                          <label
                            htmlFor={`color-${item.key}`}
                            className="block text-xs font-medium text-slate-200"
                          >
                            {item.label}
                          </label>
                          <input
                            type="text"
                            value={config.graphics[item.key]}
                            onChange={(e) => {
                              const val = e.target.value;
                              setConfig((prev) => ({
                                ...prev,
                                graphics: { ...prev.graphics, [item.key]: val },
                              }));
                            }}
                            className="mt-1 w-24 bg-transparent font-mono-tech text-xs text-slate-400 focus:text-white focus:outline-none uppercase"
                          />
                        </div>
                        <input
                          id={`color-${item.key}`}
                          type="color"
                          value={
                            /^#[0-9A-Fa-f]{6}$/.test(config.graphics[item.key])
                              ? config.graphics[item.key]
                              : '#6366F1'
                          }
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              graphics: { ...prev.graphics, [item.key]: e.target.value },
                            }))
                          }
                          className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border-0"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Typographie & Taille des textes */}
                <div className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h2 className="text-sm font-display font-bold text-white">
                    Typographie & Échelle de lecture
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                          className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                            active
                              ? 'bg-indigo-500/15 border-indigo-400 text-white'
                              : 'bg-[#080A12] border-white/10 text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <div className="text-sm font-semibold">{f.label}</div>
                          <div className="text-[11px] text-slate-400">{f.styleNote}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2">
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Taille des textes :
                    </label>
                    <div className="grid grid-cols-4 gap-2">
                      {(
                        [
                          { id: 'compact', label: 'Compacte' },
                          { id: 'normal', label: 'Équilibrée' },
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
                          className={`py-2 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                            config.graphics.fontSize === sz.id
                              ? 'bg-indigo-600 border-indigo-400 text-white'
                              : 'bg-[#080A12] border-white/10 text-slate-300'
                          }`}
                        >
                          {sz.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Boutons, Angles, Espacements & Style des menus */}
                <div className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-5">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Forme des boutons :
                    </label>
                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                      {(
                        [
                          { id: 'square', label: 'Carré' },
                          { id: 'soft', label: 'Subtil' },
                          { id: 'rounded', label: 'Arrondi' },
                          { id: 'pill', label: 'Pilule' },
                          { id: 'outline', label: 'Contour' },
                        ] as { id: ButtonShape; label: string }[]
                      ).map((b) => (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              graphics: { ...prev.graphics, buttonShape: b.id },
                            }))
                          }
                          className={`py-2 px-2 rounded-lg text-xs font-medium border cursor-pointer ${
                            config.graphics.buttonShape === b.id
                              ? 'bg-indigo-600 border-indigo-400 text-white'
                              : 'bg-[#080A12] border-white/10 text-slate-300'
                          }`}
                        >
                          {b.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-medium text-slate-300">
                        Arrondissement des angles (cartes & blocs) :
                      </span>
                      <span className="font-mono-tech text-indigo-300">
                        {config.graphics.borderRadius} px
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={30}
                      step={2}
                      value={config.graphics.borderRadius}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          graphics: {
                            ...prev.graphics,
                            borderRadius: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Espacement des éléments :
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {(
                        [
                          { id: 'compact', label: 'Compact' },
                          { id: 'normal', label: 'Standard' },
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
                          className={`py-2 px-2.5 rounded-lg text-xs font-medium border cursor-pointer ${
                            config.graphics.spacing === sp.id
                              ? 'bg-indigo-600 border-indigo-400 text-white'
                              : 'bg-[#080A12] border-white/10 text-slate-300'
                          }`}
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Style du menu de navigation :
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'classic', label: 'Classique aligné' },
                          { id: 'centered', label: 'Centré éditorial' },
                          { id: 'floating', label: 'Barre flottante moderne' },
                          { id: 'minimal', label: 'Minimaliste (Menu tiroir)' },
                          { id: 'split', label: 'Double barre avec coordonnées' },
                        ] as { id: MenuStyle; label: string }[]
                      ).map((ms) => (
                        <button
                          key={ms.id}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              graphics: { ...prev.graphics, menuStyle: ms.id },
                            }))
                          }
                          className={`py-2.5 px-3 rounded-lg text-xs font-medium border text-left cursor-pointer ${
                            config.graphics.menuStyle === ms.id
                              ? 'bg-indigo-600 border-indigo-400 text-white'
                              : 'bg-[#080A12] border-white/10 text-slate-300'
                          }`}
                        >
                          {ms.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Options avancées de mise en scène & bandeau d'annonce */}
                <div className="p-4 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
                    Mise en scène avancée & Bandeau promotionnel
                  </h2>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Ambiance générale du site :
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'dark', label: 'Sombre Premium', bg: '#0B0F19', txt: '#F8FAFC' },
                          { id: 'light', label: 'Clair Lumineux', bg: '#F8FAFC', txt: '#0F172A' },
                          { id: 'mixed', label: 'Mixte Contrasté', bg: '#0E1322', txt: '#F8FAFC' },
                        ] as { id: ThemeTone; label: string; bg: string; txt: string }[]
                      ).map((tm) => (
                        <button
                          key={tm.id}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              graphics: {
                                ...prev.graphics,
                                themeTone: tm.id,
                                backgroundColor: tm.bg,
                                textColor: tm.txt,
                              },
                            }))
                          }
                          className={`py-2 px-2.5 rounded-lg text-xs font-medium border cursor-pointer ${
                            (config.graphics.themeTone || 'dark') === tm.id
                              ? 'bg-indigo-600 border-indigo-400 text-white'
                              : 'bg-[#080A12] border-white/10 text-slate-300'
                          }`}
                        >
                          {tm.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Disposition du haut d’accueil (Hero) :
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          { id: 'split', label: 'Texte + Image côte à côte' },
                          { id: 'centered', label: 'Centré grand impact' },
                          { id: 'immersive', label: 'Plein écran immersif' },
                          { id: 'minimal', label: 'Épuré direct (sans encart)' },
                        ] as { id: HeroLayoutStyle; label: string }[]
                      ).map((hl) => (
                        <button
                          key={hl.id}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              graphics: { ...prev.graphics, heroLayout: hl.id },
                            }))
                          }
                          className={`py-2 px-3 rounded-lg text-xs font-medium border text-left cursor-pointer ${
                            (config.graphics.heroLayout || 'split') === hl.id
                              ? 'bg-indigo-600 border-indigo-400 text-white'
                              : 'bg-[#080A12] border-white/10 text-slate-300'
                          }`}
                        >
                          {hl.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-2">
                        Style des blocs & cartes :
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'glass', label: 'Verre dépoli' },
                            { id: 'bordered', label: 'Bordure fine' },
                            { id: 'elevated', label: 'Relief ombré' },
                            { id: 'flat', label: 'Plat minimal' },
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
                            className={`py-2 px-2 rounded-lg text-[11px] font-medium border cursor-pointer ${
                              (config.graphics.cardStyle || 'glass') === cs.id
                                ? 'bg-indigo-600 border-indigo-400 text-white'
                                : 'bg-[#080A12] border-white/10 text-slate-300'
                            }`}
                          >
                            {cs.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-2">
                        Effets & animations :
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {(
                          [
                            { id: 'none', label: 'Sobre (aucun)' },
                            { id: 'subtle', label: 'Fluide discret' },
                            { id: 'dynamic', label: 'Dynamique' },
                            { id: 'showcase', label: 'Spectaculaire' },
                          ] as { id: AnimationIntensity; label: string }[]
                        ).map((al) => (
                          <button
                            key={al.id}
                            type="button"
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                graphics: { ...prev.graphics, animationLevel: al.id },
                              }))
                            }
                            className={`py-2 px-2 rounded-lg text-[11px] font-medium border cursor-pointer ${
                              (config.graphics.animationLevel || 'subtle') === al.id
                                ? 'bg-indigo-600 border-indigo-400 text-white'
                                : 'bg-[#080A12] border-white/10 text-slate-300'
                            }`}
                          >
                            {al.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Bandeau d’annonce en haut du site (optionnel — visible en direct !)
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
                      placeholder="Ex : Devis gratuit sous 24h • -10 % sur votre 1re commande"
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* ÉTAPE 4 : STRUCTURE DU SITE (PAGES) */}
            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <span className="text-xs font-mono-tech uppercase tracking-widest text-indigo-400">
                    Étape 4 sur 7
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                    Arborescence & Pages de votre site
                  </h1>
                  <p className="text-sm text-slate-400 mt-1">
                    Activez les pages souhaitées, créez des pages sur mesure et réorganisez l’ordre
                    du menu. ({priceBreakdown.includedPages} pages incluses dans votre socle).
                  </p>
                </div>

                {/* Sélection rapide des pages standards */}
                <div className="p-4 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-3">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Catalogue des pages standards
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {STANDARD_PAGE_TYPES.map((std) => {
                      const active = config.pages.some((p) => p.type === std.type);
                      return (
                        <button
                          key={std.type}
                          type="button"
                          disabled={std.locked}
                          onClick={() => toggleStandardPage(std.type)}
                          className={`px-3 py-2 rounded-xl text-xs font-medium border flex items-center gap-1.5 transition-all cursor-pointer ${
                            active
                              ? 'bg-indigo-500/20 border-indigo-400 text-white'
                              : 'bg-[#080A12] border-white/10 text-slate-400 hover:text-white'
                          } ${std.locked ? 'opacity-80 cursor-default' : ''}`}
                        >
                          {active ? (
                            <Check className="w-3.5 h-3.5 text-indigo-400" />
                          ) : (
                            <Plus className="w-3.5 h-3.5" />
                          )}
                          <span>{std.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ajout d'une page personnalisée */}
                <form
                  onSubmit={addCustomPage}
                  className="p-4 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-3"
                >
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                    Ajouter une page personnalisée
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={customPageTitle}
                      onChange={(e) => setCustomPageTitle(e.target.value)}
                      placeholder="Titre (ex : Notre Carte, Équipe, Presse...)"
                      className="rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                    />
                    <input
                      type="text"
                      value={customPageDesc}
                      onChange={(e) => setCustomPageDesc(e.target.value)}
                      placeholder="Objectif ou contenu de la page (optionnel)"
                      className="rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ajouter cette page au menu</span>
                  </button>
                </form>

                {/* Liste ordonnée avec Drag & Drop + boutons Haut/Bas tactiles */}
                <div className="p-4 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                      Ordre du menu ({config.pages.length} pages actives)
                    </h2>
                    <span className="text-[11px] text-slate-400">
                      Glissez ou utilisez ↑ ↓ pour réorganiser
                    </span>
                  </div>

                  <div className="space-y-2">
                    {config.pages.map((p, idx) => (
                      <div
                        key={p.id}
                        draggable
                        onDragStart={() => setDraggedPageIdx(idx)}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (draggedPageIdx === null || draggedPageIdx === idx) return;
                          setConfig((prev) => {
                            const next = [...prev.pages];
                            const [moved] = next.splice(draggedPageIdx, 1);
                            next.splice(idx, 0, moved);
                            return { ...prev, pages: next };
                          });
                          setDraggedPageIdx(null);
                        }}
                        className="p-3 rounded-xl bg-[#080A12] border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <GripVertical className="w-4 h-4 text-slate-500 shrink-0 cursor-grab" />
                          <span className="w-5 h-5 rounded bg-white/[0.06] text-[10px] font-mono-tech flex items-center justify-center text-slate-400 shrink-0">
                            {idx + 1}
                          </span>
                          <input
                            type="text"
                            value={p.title}
                            onChange={(e) => {
                              const newTitle = e.target.value;
                              setConfig((prev) => ({
                                ...prev,
                                pages: prev.pages.map((item) =>
                                  item.id === p.id ? { ...item, title: newTitle } : item
                                ),
                              }));
                            }}
                            className="bg-transparent text-xs sm:text-sm font-medium text-white focus:outline-none focus:border-b focus:border-indigo-400 min-w-0 flex-1"
                            aria-label={`Titre de la page ${p.title}`}
                          />
                          {p.type === 'custom' && (
                            <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/15 text-cyan-300 shrink-0">
                              Sur mesure
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => movePage(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-30 text-slate-300 cursor-pointer"
                            aria-label="Monter la page"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => movePage(idx, 1)}
                            disabled={idx === config.pages.length - 1}
                            className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] disabled:opacity-30 text-slate-300 cursor-pointer"
                            aria-label="Descendre la page"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          {!p.locked && (
                            <button
                              type="button"
                              onClick={() => removePageById(p.id)}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                              aria-label={`Supprimer ${p.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ÉTAPE 5 : FONCTIONNALITÉS */}
            {step === 5 && (
              <div className="space-y-5">
                <div>
                  <span className="text-xs font-mono-tech uppercase tracking-widest text-indigo-400">
                    Étape 5 sur 7
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                    Fonctionnalités & Modules interactifs
                  </h1>
                  <p className="text-sm text-slate-400 mt-1">
                    Activez individuellement chaque brique fonctionnelle souhaitée sur votre site.
                  </p>
                </div>

                {/* Category Filter */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {[
                    { id: 'all', label: 'Toutes' },
                    { id: 'essentiel', label: 'Essentiel' },
                    { id: 'contenu', label: 'Contenu & Média' },
                    { id: 'interaction', label: 'Réservation & Interaction' },
                    { id: 'commerce', label: 'E-commerce' },
                    { id: 'espace-membre', label: 'Espace client' },
                    { id: 'croissance', label: 'Croissance & International' },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setFeatureCat(cat.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap cursor-pointer ${
                        featureCat === cat.id
                          ? 'bg-indigo-600 text-white'
                          : 'bg-[#0C0F1A] text-slate-400 border border-white/10 hover:text-white'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-2.5">
                  {activeFeatures
                    .filter((f) => featureCat === 'all' || f.category === featureCat)
                    .map((feat) => {
                      const checked = config.features.includes(feat.slug);
                      return (
                        <button
                          key={feat.slug}
                          type="button"
                          onClick={() => toggleFeature(feat.slug)}
                          className={`w-full p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-start justify-between gap-4 ${
                            checked
                              ? 'bg-indigo-500/15 border-indigo-400'
                              : 'bg-[#0C0F1A] border-white/10 hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <span
                              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                                checked
                                  ? 'bg-indigo-500 border-indigo-400 text-white'
                                  : 'border-white/25 bg-[#080A12]'
                              }`}
                            >
                              {checked && <Check className="w-3.5 h-3.5" />}
                            </span>
                            <div className="space-y-1">
                              <div className="font-display font-semibold text-sm text-white">
                                {feat.name}
                              </div>
                              <p className="text-xs text-slate-400 leading-relaxed">
                                {feat.description}
                              </p>
                            </div>
                          </div>

                          <span className="font-mono-tech text-xs px-2.5 py-1 rounded-lg bg-white/[0.05] text-slate-200 shrink-0">
                            {feat.includedInBase || feat.price === 0
                              ? 'Inclus'
                              : `+${feat.price} ${catalog.settings.currencySymbol}`}
                          </span>
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* ÉTAPE 6 : IDENTITÉ DE L'ENTREPRISE & BRIEF COMPLET */}
            {step === 6 && (
              <div className="space-y-5">
                <div>
                  <span className="text-xs font-mono-tech uppercase tracking-widest text-indigo-400">
                    Étape 6 sur 7
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                    Toutes les infos de votre futur site
                  </h1>
                  <p className="text-sm text-slate-400 mt-1">
                    Remplissez simplement ce que vous avez sous la main : plus vous donnez de détails,
                    plus votre site sera livré clé en main exactement comme vous l’imaginez.
                  </p>
                </div>

                {/* BLOC 1 : IDENTITÉ & ZONE */}
                <div className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h2 className="text-sm font-display font-bold text-white">
                    1. Votre activité & zone géographique
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Nom de l’entreprise / Marque *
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
                        placeholder="Ex : Maison Valmont"
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1">
                        Secteur / Métier précis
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
                        placeholder="Ex : Plombier chauffagiste, Pizzeria, Salon..."
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Ville principale & zone d’intervention (important pour ressortir sur Google)
                    </label>
                    <input
                      type="text"
                      value={config.company.cityZone || ''}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          company: { ...prev.company, cityZone: e.target.value },
                        }))
                      }
                      placeholder="Ex : Toulouse et 30 km autour / Toute la France"
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-medium text-slate-300">
                        Phrase d’accroche en haut du site
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const ideas = [
                            `Votre référence en ${config.company.sector || 'qualité'} ${config.company.cityZone ? `à ${config.company.cityZone}` : 'près de chez vous'}.`,
                            'Un savoir-faire exigeant, des résultats concrets et un accompagnement réactif.',
                            'Qualité professionnelle, transparence totale et prise en charge rapide.',
                          ];
                          const pick = ideas[Math.floor(Math.random() * ideas.length)];
                          setConfig((prev) => ({
                            ...prev,
                            company: { ...prev.company, tagline: pick },
                          }));
                        }}
                        className="text-[11px] text-indigo-300 hover:text-white underline cursor-pointer"
                      >
                        ✨ Me suggérer une accroche
                      </button>
                    </div>
                    <input
                      type="text"
                      value={config.company.tagline}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          company: { ...prev.company, tagline: e.target.value },
                        }))
                      }
                      placeholder="Ex : Travaux soignés, délais tenus et devis gratuit sous 24h."
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Présentation rapide de votre entreprise & clientèle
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
                      placeholder="Expliquez en quelques mots ce que vous faites, depuis quand, et ce qui vous différencie..."
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-400"
                    />
                  </div>

                  {/* Upload Logo */}
                  <div className="pt-1">
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Votre logo (si vous en avez déjà un)
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      {config.company.logoUrl && (
                        <div className="relative p-2 rounded-xl bg-white/10 border border-white/15">
                          <img
                            src={config.company.logoUrl}
                            alt="Logo importé"
                            className="h-10 w-auto object-contain"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                company: { ...prev.company, logoUrl: '' },
                              }))
                            }
                            className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-xs cursor-pointer"
                            aria-label="Retirer le logo"
                          >
                            ×
                          </button>
                        </div>
                      )}
                      <label className="px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 text-xs font-medium text-white inline-flex items-center gap-2 cursor-pointer">
                        {uploadingLogo ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4 text-indigo-400" />
                        )}
                        <span>Importer mon logo (PNG, SVG, JPG, WEBP)</span>
                        <input
                          type="file"
                          accept=".png,.jpg,.jpeg,.svg,.webp,.gif"
                          onChange={handleLogoUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* BLOC 2 : CE QUE VOTRE SITE DOIT VENDRE & METTRE EN AVANT */}
                <div className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h2 className="text-sm font-display font-bold text-white">
                    2. Vos offres, objectif commercial & arguments clients
                  </h2>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Quel est le but n°1 de votre site ? (cliquez)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {SUGGESTED_GOALS.map((goal) => {
                        const active = config.company.mainGoal === goal;
                        return (
                          <button
                            key={goal}
                            type="button"
                            onClick={() =>
                              setConfig((prev) => ({
                                ...prev,
                                company: { ...prev.company, mainGoal: goal },
                              }))
                            }
                            className={`px-3 py-1.5 rounded-xl text-xs font-medium border cursor-pointer ${
                              active
                                ? 'bg-indigo-600 border-indigo-400 text-white'
                                : 'bg-[#080A12] border-white/10 text-slate-300 hover:text-white'
                            }`}
                          >
                            {goal}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Texte du bouton principal du site (visible en direct dans l’aperçu)
                    </label>
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {SUGGESTED_CTAS.map((cta) => (
                        <button
                          key={cta}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              company: { ...prev.company, primaryCtaText: cta },
                            }))
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] border cursor-pointer ${
                            config.company.primaryCtaText === cta
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-semibold'
                              : 'bg-[#080A12] border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          {cta}
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      value={config.company.primaryCtaText || ''}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          company: { ...prev.company, primaryCtaText: e.target.value },
                        }))
                      }
                      placeholder="Ou écrivez votre propre bouton (ex : Réserver ma table)"
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-xs sm:text-sm text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Vos prestations, formules ou produits phares (avec vos prix si vous voulez les afficher)
                    </label>
                    <textarea
                      rows={3}
                      value={config.company.keyServices || ''}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          company: { ...prev.company, keyServices: e.target.value },
                        }))
                      }
                      placeholder="Ex : Coupe + Barbe 25€, Coloration 45€ / Ou : Dépannage urgent, Installation climatisation, Entretien annuel..."
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-xs sm:text-sm text-white placeholder:text-slate-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Vos points forts & garanties à afficher sur le site (cochez tout ce qui vous correspond)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {SUGGESTED_TRUST_BADGES.map((badge) => {
                        const current = config.company.trustBadges || [];
                        const active = current.includes(badge);
                        return (
                          <button
                            key={badge}
                            type="button"
                            onClick={() =>
                              setConfig((prev) => {
                                const list = prev.company.trustBadges || [];
                                const next = list.includes(badge)
                                  ? list.filter((b) => b !== badge)
                                  : [...list, badge];
                                return {
                                  ...prev,
                                  company: { ...prev.company, trustBadges: next },
                                };
                              })
                            }
                            className={`px-2.5 py-1.5 rounded-xl text-xs font-medium border flex items-center gap-1.5 cursor-pointer ${
                              active
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                                : 'bg-[#080A12] border-white/10 text-slate-400 hover:text-white'
                            }`}
                          >
                            {active && <Check className="w-3 h-3 text-emerald-400" />}
                            <span>{badge}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Ton souhaité pour les textes de votre site :
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        'Professionnel & rassurant',
                        'Chaleureux & humain',
                        'Haut de gamme & prestigieux',
                        'Dynamique & vendeur',
                      ].map((tone) => (
                        <button
                          key={tone}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              company: { ...prev.company, toneOfVoice: tone },
                            }))
                          }
                          className={`py-2 px-3 rounded-lg text-xs font-medium border text-left cursor-pointer ${
                            (config.company.toneOfVoice || 'Professionnel & rassurant') === tone
                              ? 'bg-indigo-600 border-indigo-400 text-white'
                              : 'bg-[#080A12] border-white/10 text-slate-300'
                          }`}
                        >
                          {tone}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* BLOC 3 : COORDONNÉES, HORAIRES, WHATSAPP & RÉSEAUX */}
                <div className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h2 className="text-sm font-display font-bold text-white">
                    3. Coordonnées, Horaires & Réseaux sociaux
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        Votre prénom & nom
                      </label>
                      <input
                        type="text"
                        value={config.company.contactName}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            company: { ...prev.company, contactName: e.target.value },
                          }))
                        }
                        placeholder="Prénom & Nom"
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Adresse e-mail</label>
                      <input
                        type="email"
                        value={config.company.email}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            company: { ...prev.company, email: e.target.value },
                          }))
                        }
                        placeholder="contact@entreprise.fr"
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        Téléphone affiché sur le site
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
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">
                        Numéro WhatsApp (si bouton WhatsApp souhaité)
                      </label>
                      <input
                        type="tel"
                        value={config.company.whatsapp || ''}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            company: { ...prev.company, whatsapp: e.target.value },
                          }))
                        }
                        placeholder="06 00 00 00 00"
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Adresse postale</label>
                      <input
                        type="text"
                        value={config.company.address}
                        onChange={(e) =>
                          setConfig((prev) => ({
                            ...prev,
                            company: { ...prev.company, address: e.target.value },
                          }))
                        }
                        placeholder="Rue, Code postal, Ville"
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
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
                        placeholder="Ex : Lun–Sam 9h–19h"
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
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
                      placeholder="Instagram (@votrecompte ou lien)"
                      className="rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={config.company.socials.tiktok || ''}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          company: {
                            ...prev.company,
                            socials: { ...prev.company.socials, tiktok: e.target.value },
                          },
                        }))
                      }
                      placeholder="TikTok (@votrecompte ou lien)"
                      className="rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={config.company.socials.googleMapsUrl || ''}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          company: {
                            ...prev.company,
                            socials: { ...prev.company.socials, googleMapsUrl: e.target.value },
                          },
                        }))
                      }
                      placeholder="Lien Fiche Google / Google Maps (pour vos avis)"
                      className="rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={config.company.socials.linkedin}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          company: {
                            ...prev.company,
                            socials: { ...prev.company.socials, linkedin: e.target.value },
                          },
                        }))
                      }
                      placeholder="Lien LinkedIn"
                      className="rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="text"
                      value={config.company.socials.facebook}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          company: {
                            ...prev.company,
                            socials: { ...prev.company.socials, facebook: e.target.value },
                          },
                        }))
                      }
                      placeholder="Lien Facebook / Autre"
                      className="rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
                    />
                  </div>
                </div>

                {/* BLOC 4 : NOM DE DOMAINE (.FR / .COM), TEXTES/PHOTOS CLÉ EN MAIN & INSPIRATIONS */}
                <div className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h2 className="text-sm font-display font-bold text-white">
                    4. Fin de votre adresse web (.fr ou .com), textes & photos
                  </h2>

                  {/* Choix clair .fr vs .com vs Déjà propriétaire */}
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-2">
                      Quelle fin d’adresse souhaitez-vous pour votre site officiel ?
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(
                        [
                          {
                            ext: '.fr' as const,
                            feat: 'domain-fr',
                            status: 'need_new' as const,
                            title: 'Domaine en .fr',
                            sub: 'France officiel (env. 5 à 15 €)',
                            badge: '+12 €',
                          },
                          {
                            ext: '.com' as const,
                            feat: 'domain-com',
                            status: 'need_new' as const,
                            title: 'Domaine en .com',
                            sub: 'International (env. 10 à 20 €)',
                            badge: '+18 €',
                          },
                          {
                            ext: '.own' as const,
                            feat: 'domain-setup',
                            status: 'already_have' as const,
                            title: 'J’ai déjà le mien',
                            sub: 'Connexion incluse',
                            badge: '0 €',
                          },
                        ]
                      ).map((opt) => {
                        const currentExt = config.company.domainExtension || '.fr';
                        const active = currentExt === opt.ext;
                        return (
                          <button
                            key={opt.ext}
                            type="button"
                            onClick={() =>
                              setConfig((prev) => {
                                const cleanedFeatures = prev.features.filter(
                                  (f) => !['domain-fr', 'domain-com', 'domain-setup'].includes(f)
                                );
                                const rawRoot = (prev.company.domainName || '')
                                  .replace(/^https?:\/\//, '')
                                  .replace(/^www\./, '')
                                  .replace(/\.(fr|com|net|org)$/i, '');
                                const nextDomain =
                                  rawRoot && opt.ext !== '.own'
                                    ? `${rawRoot}${opt.ext}`
                                    : prev.company.domainName || '';
                                return {
                                  ...prev,
                                  features: [...cleanedFeatures, opt.feat],
                                  company: {
                                    ...prev.company,
                                    domainExtension: opt.ext,
                                    domainStatus: opt.status,
                                    domainName: nextDomain,
                                  },
                                };
                              })
                            }
                            className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1 ${
                              active
                                ? 'bg-emerald-500/20 border-emerald-400 text-white'
                                : 'bg-[#080A12] border-white/10 text-slate-300 hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-display font-bold text-xs text-white">
                                {opt.title}
                              </span>
                              <span className="font-mono-tech text-[11px] font-bold text-emerald-300">
                                {opt.badge}
                              </span>
                            </div>
                            <span className="text-[10px] text-slate-400">{opt.sub}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Nom souhaité pour votre adresse Internet
                    </label>
                    <div className="flex items-center rounded-xl bg-[#080A12] border border-white/15 overflow-hidden">
                      <span className="px-3 py-2 text-xs font-mono-tech text-slate-400 bg-white/[0.03] border-r border-white/10">
                        https://www.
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
                          const ext = config.company.domainExtension || '.fr';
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
                        className="flex-1 bg-transparent px-3 py-2 text-xs sm:text-sm text-white font-mono-tech outline-none"
                      />
                      {config.company.domainExtension !== '.own' && (
                        <span className="px-3 py-2 text-xs font-mono-tech font-bold text-emerald-300 bg-emerald-500/10 border-l border-white/10">
                          {config.company.domainExtension || '.fr'}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-emerald-300/90 mt-1.5 leading-relaxed">
                      ✓ <strong>Zéro avance inutile :</strong> vous testez d’abord votre site complet sur un lien d’aperçu temporaire gratuit. Dès votre validation et règlement, nous activons votre adresse officielle en <strong>{config.company.domainExtension === '.com' ? '.com' : '.fr'}</strong> !
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1.5">
                      Comment souhaitez-vous gérer les textes et les photos du site ?
                    </label>
                    <div className="grid grid-cols-1 gap-2">
                      {(
                        [
                          {
                            id: 'need_all_turnkey',
                            label: 'Clé en main 100 % : rédigez tous mes textes et choisissez de belles photos pro pour moi',
                          },
                          {
                            id: 'need_help_texts',
                            label: 'Je donne quelques infos/photos et vous améliorez tout proprement',
                          },
                          {
                            id: 'have_all',
                            label: 'Je fournis moi-même tous mes textes et mes propres photos',
                          },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setConfig((prev) => ({
                              ...prev,
                              company: { ...prev.company, contentReadiness: opt.id },
                            }))
                          }
                          className={`py-2.5 px-3.5 rounded-xl text-xs font-medium border text-left cursor-pointer ${
                            (config.company.contentReadiness || 'need_help_texts') === opt.id
                              ? 'bg-indigo-600 border-indigo-400 text-white'
                              : 'bg-[#080A12] border-white/10 text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs text-slate-300 mb-1">
                      Sites exemples que vous aimez (concurrents, inspirations — optionnel)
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
                      placeholder="Ex : j'aime bien le style de apple.com ou tel concurrent..."
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-xs sm:text-sm text-white"
                    />
                  </div>
                </div>

                {/* Upload Photos & Documents utiles au projet */}
                <div className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h2 className="text-sm font-display font-bold text-white">
                    Photos & Documents utiles au projet
                  </h2>
                  <p className="text-xs text-slate-400">
                    Ajoutez vos photos d’illustration (intégrées dans l’aperçu) ou votre cahier des
                    charges, charte graphique, menus PDF...
                  </p>

                  <div className="flex flex-wrap gap-2.5">
                    <label className="px-3.5 py-2.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/30 text-xs font-medium text-indigo-200 inline-flex items-center gap-2 cursor-pointer">
                      <ImageIcon className="w-4 h-4" />
                      <span>Ajouter des photos</span>
                      <input
                        type="file"
                        multiple
                        accept=".png,.jpg,.jpeg,.webp,.gif"
                        onChange={(e) => handleProjectFilesUpload(e, 'photo')}
                        className="hidden"
                      />
                    </label>

                    <label className="px-3.5 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/15 text-xs font-medium text-slate-200 inline-flex items-center gap-2 cursor-pointer">
                      {uploadingDocs ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <FileUp className="w-4 h-4 text-cyan-400" />
                      )}
                      <span>Joindre des documents (PDF, DOC, ZIP...)</span>
                      <input
                        type="file"
                        multiple
                        accept=".pdf,.doc,.docx,.txt,.md,.csv,.zip,.png,.jpg,.jpeg"
                        onChange={(e) => handleProjectFilesUpload(e, 'document')}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {config.company.documents.length > 0 && (
                    <ul className="space-y-2 pt-2">
                      {config.company.documents.map((doc) => (
                        <li
                          key={doc.id}
                          className="px-3 py-2 rounded-xl bg-[#080A12] border border-white/10 flex items-center justify-between gap-2 text-xs"
                        >
                          <a
                            href={doc.url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-indigo-300 hover:underline truncate flex-1"
                          >
                            [{doc.category === 'photo' ? 'Photo' : 'Document'}] {doc.originalName}
                          </a>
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
                            className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                            aria-label="Retirer ce fichier"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* ÉTAPE 7 : RÉCAPITULATIF & DEMANDE DE DEVIS */}
            {step === 7 && (
              <div className="space-y-6">
                <div>
                  <span className="text-xs font-mono-tech uppercase tracking-widest text-indigo-400">
                    Étape 7 sur 7
                  </span>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
                    Récapitulatif complet & Demande de devis
                  </h1>
                  <p className="text-sm text-slate-400 mt-1">
                    Vérifiez chaque paramètre de votre futur site Internet avant d’enregistrer ou de
                    demander votre devis personnalisé.
                  </p>
                </div>

                {submittedQuote ? (
                  <div className="p-6 sm:p-8 rounded-2xl bg-emerald-950/35 border border-emerald-400/45 space-y-5 shadow-2xl">
                    <div className="flex items-start gap-3.5">
                      <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
                      <div className="space-y-1.5">
                        <div className="text-xs font-mono-tech uppercase text-emerald-300 font-semibold">
                          Devis enregistré • Référence {submittedQuote.reference}
                        </div>
                        <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                          Votre demande de devis a bien été envoyée !
                        </h2>
                        <p className="text-sm text-slate-300 leading-relaxed">
                          Le dossier complet pour{' '}
                          <strong className="text-white">{submittedQuote.projectName}</strong> (estimation{' '}
                          <strong className="text-emerald-300">
                            {submittedQuote.estimatedTotal.toLocaleString('fr-FR')}{' '}
                            {catalog.settings.currencySymbol} HT
                          </strong>
                          ) est enregistré dans votre espace client et transmis au tableau de bord de
                          l’agence.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-2">
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            const res = await apiRequest<{ order: { reference: string } }>(
                              `/api/client/quotes/${submittedQuote.id}/accept`,
                              { method: 'POST' }
                            );
                            showToast(
                              `Commande ${res.order.reference} validée avec succès !`,
                              'success'
                            );
                            navigate('/espace-client?tab=orders');
                          } catch (err) {
                            showToast(
                              err instanceof Error ? err.message : 'Erreur validation commande.',
                              'error'
                            );
                          }
                        }}
                        className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-600/20"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Valider ce devis & Commander maintenant</span>
                      </button>

                      <Link
                        to="/espace-client?tab=quotes"
                        className="px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
                      >
                        <span>Voir mon devis dans l’espace client</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>

                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-4 py-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-medium text-white cursor-pointer"
                      >
                        Imprimer / Enregistrer en PDF
                      </button>

                      {user?.role === 'admin' && (
                        <Link
                          to="/admin"
                          className="px-4 py-3 rounded-xl bg-amber-500/20 border border-amber-400/35 text-xs font-semibold text-amber-200 inline-flex items-center justify-center"
                        >
                          Ouvrir côté Admin (/admin)
                        </Link>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Synthèse Structurée */}
                    <div className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4 text-sm">
                      <div className="grid grid-cols-2 gap-4 pb-4 border-b border-white/10">
                        <div>
                          <div className="text-xs text-slate-400">Type de site</div>
                          <div className="font-semibold text-white mt-0.5">
                            {selectedSiteTypeObj.name}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-slate-400">Style de design</div>
                          <div className="font-semibold text-white mt-0.5">
                            {selectedDesignObj?.name} ({config.graphics.fontFamily})
                          </div>
                        </div>
                      </div>

                      {/* Nuancier */}
                      <div className="pb-4 border-b border-white/10 space-y-2">
                        <div className="text-xs text-slate-400">Charte de couleurs sélectionnée</div>
                        <div className="flex flex-wrap gap-2">
                          {[
                            { label: 'Principale', hex: config.graphics.primaryColor },
                            { label: 'Secondaire', hex: config.graphics.secondaryColor },
                            { label: 'Fond', hex: config.graphics.backgroundColor },
                            { label: 'Boutons', hex: config.graphics.buttonColor },
                            { label: 'Textes', hex: config.graphics.textColor },
                          ].map((sw) => (
                            <div
                              key={sw.label}
                              className="px-2.5 py-1.5 rounded-lg bg-[#080A12] border border-white/10 flex items-center gap-2 text-xs"
                            >
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-white/25"
                                style={{ backgroundColor: sw.hex }}
                              />
                              <span className="text-slate-300">{sw.label}</span>
                              <span className="font-mono-tech text-[10px] text-slate-500">
                                {sw.hex}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Pages */}
                      <div className="pb-4 border-b border-white/10 space-y-2">
                        <div className="text-xs text-slate-400">
                          Structure du site ({config.pages.length} pages dans l’ordre)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {config.pages.map((p, idx) => (
                            <span
                              key={p.id}
                              className="px-2.5 py-1 rounded-md bg-white/[0.05] text-xs text-slate-200"
                            >
                              {idx + 1}. {p.title}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Fonctionnalités */}
                      <div className="pb-4 border-b border-white/10 space-y-2">
                        <div className="text-xs text-slate-400">
                          Fonctionnalités activées ({priceBreakdown.selectedFeaturesDetails.length})
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {priceBreakdown.selectedFeaturesDetails.map((f) => (
                            <span
                              key={f.slug}
                              className="px-2.5 py-1 rounded-md bg-indigo-500/15 border border-indigo-400/25 text-xs text-indigo-200"
                            >
                              {f.name}
                              {f.price > 0
                                ? ` (+${f.price} ${catalog.settings.currencySymbol})`
                                : ''}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Entreprise */}
                      <div className="space-y-1 text-xs text-slate-300">
                        <div className="text-slate-400">Identité de l’entreprise</div>
                        <div className="font-semibold text-white text-sm">
                          {config.company.companyName || 'Non renseignée (à compléter ci-dessous)'}
                        </div>
                        {config.company.sector && <div>Secteur : {config.company.sector}</div>}
                        {config.company.email && <div>Contact : {config.company.email}</div>}
                        {config.company.documents.length > 0 && (
                          <div className="text-indigo-300">
                            {config.company.documents.length} fichier(s) joint(s) au dossier
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Détail de l'estimation tarifaire */}
                    <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-950/40 to-[#0C0F1A] border border-indigo-400/30 space-y-4">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display font-bold text-base text-white">
                          Détail de l’estimation tarifaire
                        </h2>
                        <select
                          value={priceBreakdown.recommendedTier.slug}
                          onChange={(e) =>
                            setConfig((prev) => ({
                              ...prev,
                              selectedTierSlug: e.target.value,
                            }))
                          }
                          aria-label="Choisir la formule tarifaire"
                          className="rounded-lg bg-[#080A12] border border-white/15 px-2.5 py-1 text-xs text-indigo-200"
                        >
                          {catalog.pricingTiers.map((t) => (
                            <option key={t.slug} value={t.slug}>
                              Niveau {t.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-2 text-xs text-slate-300 font-mono-tech">
                        <div className="flex justify-between">
                          <span>
                            Socle {priceBreakdown.recommendedTier.name} (
                            {priceBreakdown.includedPages} pages incl.)
                          </span>
                          <span>
                            {priceBreakdown.basePrice.toLocaleString('fr-FR')}{' '}
                            {catalog.settings.currencySymbol}
                          </span>
                        </div>
                        {priceBreakdown.designModifier > 0 && (
                          <div className="flex justify-between">
                            <span>Direction artistique ({selectedDesignObj?.name})</span>
                            <span>
                              +{priceBreakdown.designModifier} {catalog.settings.currencySymbol}
                            </span>
                          </div>
                        )}
                        {priceBreakdown.extraPagesCount > 0 && (
                          <div className="flex justify-between">
                            <span>
                              {priceBreakdown.extraPagesCount} page(s) supplémentaire(s)
                            </span>
                            <span>
                              +{priceBreakdown.extraPagesCost} {catalog.settings.currencySymbol}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span>
                            Modules & fonctionnalités ({priceBreakdown.selectedFeaturesDetails.length})
                          </span>
                          <span>
                            +{priceBreakdown.featuresCost.toLocaleString('fr-FR')}{' '}
                            {catalog.settings.currencySymbol}
                          </span>
                        </div>

                        <div className="pt-3 border-t border-white/15 space-y-1.5">
                          <div className="flex items-center justify-between text-xs text-slate-400">
                            <span>Équivalent moyen constaté en agence web</span>
                            <span className="line-through font-mono-tech">
                              {priceBreakdown.marketEquivalentTotal.toLocaleString('fr-FR')}{' '}
                              {catalog.settings.currencySymbol} HT
                            </span>
                          </div>
                          <div className="flex items-baseline justify-between text-white">
                            <span className="font-sans font-bold text-sm">
                              Votre tarif sur mesure (-75 %)
                            </span>
                            <span className="text-2xl font-bold text-indigo-300">
                              {priceBreakdown.estimatedTotal.toLocaleString('fr-FR')}{' '}
                              {catalog.settings.currencySymbol} HT
                            </span>
                          </div>
                          {priceBreakdown.estimatedSavings > 0 && (
                            <div className="flex items-center justify-between text-xs text-emerald-300 font-semibold pt-0.5">
                              <span>Économie immédiate estimée</span>
                              <span>
                                -{priceBreakdown.estimatedSavings.toLocaleString('fr-FR')}{' '}
                                {catalog.settings.currencySymbol} HT
                              </span>
                            </div>
                          )}
                        </div>
                      </div>

                      <p className="text-[11px] text-slate-400 leading-relaxed">
                        {catalog.settings.pricingDisclaimer}
                      </p>
                    </div>

                    {/* Formulaire d'envoi du devis */}
                    <form
                      onSubmit={handleQuoteSubmitClick}
                      className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4"
                    >
                      <h2 className="font-display font-bold text-base text-white">
                        Finaliser votre demande de devis
                      </h2>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <div>
                          <label className="block text-xs text-slate-300 mb-1">
                            Nom de votre entreprise ou du projet *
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
                            placeholder="Ex : Cabinet Horizon"
                            className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-slate-300 mb-1">
                            Téléphone de contact (recommandé)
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
                            placeholder="+33 6 00 00 00 00"
                            className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-indigo-400"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs text-slate-300 mb-1">
                          Délai de mise en ligne souhaité
                        </label>
                        <select
                          value={desiredDeadline}
                          onChange={(e) => setDesiredDeadline(e.target.value)}
                          className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                        >
                          <option value="Dès que possible (Prioritaire)">
                            Dès que possible (Prioritaire)
                          </option>
                          <option value="Sous 3 à 4 semaines">Sous 3 à 4 semaines</option>
                          <option value="Sous 4 à 6 semaines">Sous 4 à 6 semaines</option>
                          <option value="Sous 2 à 3 mois">Sous 2 à 3 mois</option>
                          <option value="Flexible / À définir ensemble">
                            Flexible / À définir ensemble
                          </option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs text-slate-300 mb-1">
                          Précisions complémentaires pour notre équipe (optionnel)
                        </label>
                        <textarea
                          rows={3}
                          value={clientMessage}
                          onChange={(e) => setClientMessage(e.target.value)}
                          placeholder="Indiquez vos contraintes éventuelles, exemples appréciés, nom de domaine existant..."
                          className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500"
                        />
                      </div>

                      <div className="flex flex-col sm:flex-row gap-3 pt-1">
                        <button
                          type="submit"
                          disabled={submittingQuote}
                          className="flex-1 py-3.5 px-6 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 hover:from-indigo-500 hover:to-cyan-400 text-white font-semibold text-sm shadow-xl shadow-indigo-600/25 flex items-center justify-center gap-2 cursor-pointer"
                        >
                          {submittingQuote ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                          <span>Demander mon devis</span>
                        </button>

                        <button
                          type="button"
                          onClick={handleSaveClick}
                          disabled={savingDraft}
                          className="py-3.5 px-5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Save className="w-4 h-4 text-indigo-400" />
                          <span>Enregistrer le projet</span>
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            )}

            {/* Desktop Step Navigation Footer */}
            <div className="hidden lg:flex items-center justify-between pt-4 border-t border-white/10">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="px-4 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-30 border border-white/10 text-sm text-slate-200 flex items-center gap-2 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Étape précédente</span>
              </button>

              {step < 7 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(7, s + 1))}
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm flex items-center gap-2 shadow-lg shadow-indigo-600/25 cursor-pointer"
                >
                  <span>Étape suivante</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* RIGHT PANEL: STICKY REAL-TIME PREVIEW (Desktop) */}
          <div className="hidden lg:block lg:col-span-6 xl:col-span-7 sticky top-[138px] h-[calc(100dvh-160px)]">
            <LiveSitePreview
              config={config}
              designs={catalog.designs}
              viewport={previewViewport}
              onViewportChange={setPreviewViewport}
            />
          </div>
        </div>
      </div>

      {/* MOBILE / IPHONE BOTTOM ACTION & LIVE PREVIEW BAR */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0A0D16]/95 backdrop-blur-2xl border-t border-white/12 px-3 pt-2.5 safe-bottom">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            className="p-2.5 rounded-xl bg-white/[0.05] border border-white/10 disabled:opacity-30 text-white"
            aria-label="Étape précédente"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setMobilePreviewOpen(true)}
            className="flex-1 py-2.5 px-3 rounded-xl bg-white/[0.07] border border-indigo-400/35 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
          >
            <Eye className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Aperçu</span>
            <span className="font-mono-tech text-emerald-300 font-bold">
              • {priceBreakdown.estimatedTotal.toLocaleString('fr-FR')}{' '}
              {catalog.settings.currencySymbol}
            </span>
            <span className="font-mono-tech text-[10px] line-through text-slate-400">
              {priceBreakdown.marketEquivalentTotal.toLocaleString('fr-FR')}{' '}
              {catalog.settings.currencySymbol}
            </span>
          </button>

          {step < 7 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(7, s + 1))}
              className="py-2.5 px-3.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1"
            >
              <span>Suivant</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSaveClick}
              className="p-2.5 rounded-xl bg-indigo-600 text-white"
              aria-label="Sauvegarder"
            >
              <Save className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* MOBILE FULLSCREEN LIVE PREVIEW DRAWER */}
      {mobilePreviewOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-[#06080F] flex flex-col">
          <div className="px-4 py-3 bg-[#0C0F1A] border-b border-white/10 flex items-center justify-between">
            <span className="font-display font-bold text-sm text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-400" />
              Aperçu en direct de votre site
            </span>
            <button
              type="button"
              onClick={() => setMobilePreviewOpen(false)}
              className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-white flex items-center gap-1"
            >
              <X className="w-4 h-4" />
              Fermer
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

      {/* INLINE AUTHENTICATION MODAL (Preserve 100% of configuration) */}
      {authModalAction && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAuthModalAction(null)}
        >
          <div
            className="max-w-md w-full rounded-2xl bg-[#0E121F] border border-white/15 p-6 sm:p-7 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-mono-tech uppercase text-indigo-400">
                  Espace client sécurisé
                </span>
                <h3 className="font-display text-xl font-bold text-white mt-0.5">
                  {authModalAction === 'quote'
                    ? 'Rattacher votre devis à votre compte'
                    : 'Sauvegarder votre configuration'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalAction(null)}
                className="p-1.5 rounded-lg bg-white/5 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#080A12] border border-white/10 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setAuthMode('register')}
                className={`py-2 rounded-lg cursor-pointer ${
                  authMode === 'register' ? 'bg-indigo-600 text-white' : 'text-slate-400'
                }`}
              >
                Créer mon compte
              </button>
              <button
                type="button"
                onClick={() => setAuthMode('login')}
                className={`py-2 rounded-lg cursor-pointer ${
                  authMode === 'login' ? 'bg-indigo-600 text-white' : 'text-slate-400'
                }`}
              >
                J’ai déjà un compte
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
                    placeholder="Jean Dupont"
                    className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white"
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
                  placeholder="vous@entreprise.fr"
                  className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-slate-300 mb-1">
                  Mot de passe {authMode === 'register' ? '(8 caractères min.) *' : '*'}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={authBusy}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                {authBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {authModalAction === 'quote'
                    ? 'Continuer & envoyer mon devis'
                    : 'Continuer & sauvegarder'}
                </span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
