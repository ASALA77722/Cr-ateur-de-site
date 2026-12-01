import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ClipboardList,
  Download,
  Wallet,
  ExternalLink,
  Eye,
  FileText,
  FolderKanban,
  Globe,
  LayoutDashboard,
  LayoutTemplate,
  Loader2,
  Lock,
  MessageSquarePlus,
  Palette,
  Pencil,
  Plus,
  Save,
  Send,
  Settings,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { formatFullCreationBrief, type BriefMetadata } from '../../shared/briefFormatter';
import type {
  ClientReview,
  DemoSiteRecord,
  DesignTemplate,
  FeatureCatalogItem,
  InternalNote,
  OrderRecord,
  PricingTier,
  QuoteRecord,
  SavedConfiguration,
  SiteConfigurationData,
  SiteSettings,
  PlatformExpense,
  ProjectTask,
  ProjectTaskStatus,
  ConsultationRequest,
  SiteTypeId,
  DesignStyleId,
  UserProfile,
} from '../../shared/types';
import { LiveSitePreview } from '../components/preview/LiveSitePreview';
import { usePlatform } from '../context/PlatformContext';
import { apiRequest } from '../lib/api';

type AdminTab =
  | 'dashboard'
  | 'quotes'
  | 'orders'
  | 'clients'
  | 'finances'
  | 'tasks'
  | 'pricing'
  | 'features'
  | 'designs'
  | 'cms';

interface AdminOverviewResponse {
  clients: UserProfile[];
  configurations: (SavedConfiguration & { userEmail: string; userName: string })[];
  quotes: QuoteRecord[];
  orders: OrderRecord[];
  notes: InternalNote[];
  demos?: DemoSiteRecord[];
  reviews?: ClientReview[];
  adminSettings?: SiteSettings;
  resendConfigured?: boolean;
  stripeStatus: {
    configured: boolean;
    publishableKey: string | null;
    webhookConfigured: boolean;
    mode: 'live' | 'test' | 'unconfigured';
  };
}

interface AdminFinanceResponse {
  currency: string;
  receivedCents: number;
  pendingCents: number;
  refundedCents: number;
  paidOrders: number;
  payingClients: number;
  expenses: PlatformExpense[];
  expensesCents: number;
  grossAfterRecordedExpensesCents: number;
  subscriptionsAvailable: boolean;
  otherRevenueStreamsAvailable: boolean;
}

export const AdminPage: React.FC = () => {
  const { catalog, user, loading: authLoading, setUser, refreshCatalog, showToast } = usePlatform();

  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Admin workspace state — open directly on Client Requests & Sites for maximum simplicity
  const [tab, setTab] = useState<AdminTab>('orders');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [finances, setFinances] = useState<AdminFinanceResponse | null>(null);
  const [financeLoading, setFinanceLoading] = useState(false);
  const [financeExporting, setFinanceExporting] = useState(false);
  const [projectTasks, setProjectTasks] = useState<ProjectTask[]>([]);
  const [consultationRequests, setConsultationRequests] = useState<(ConsultationRequest & { clientName: string; clientEmail: string })[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [taskSaving, setTaskSaving] = useState(false);
  const [taskForm, setTaskForm] = useState({ orderId: '', title: '', description: '', dueDate: '', visibleToClient: false });
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [expenseForm, setExpenseForm] = useState({ category: 'Hébergement', description: '', vendor: '', amount: '', incurredOn: new Date().toISOString().slice(0, 10) });

  // Editable Pricing & CMS copies
  const [editableTiers, setEditableTiers] = useState<PricingTier[]>(catalog.pricingTiers);
  const [editableSettings, setEditableSettings] = useState<SiteSettings>(catalog.settings);
  const [savingPricing, setSavingPricing] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // New Feature form
  const [newFeatName, setNewFeatName] = useState('');
  const [newFeatCategory, setNewFeatCategory] =
    useState<FeatureCatalogItem['category']>('interaction');
  const [newFeatPrice, setNewFeatPrice] = useState('180');
  const [newFeatDesc, setNewFeatDesc] = useState('');

  // New FAQ form
  const [newFaqQ, setNewFaqQ] = useState('');
  const [newFaqA, setNewFaqA] = useState('');

  // New Showcase form
  const [newShowTitle, setNewShowTitle] = useState('');
  const [newShowSector, setNewShowSector] = useState('');
  const [newShowSummary, setNewShowSummary] = useState('');
  const [newShowType, setNewShowType] = useState<SiteTypeId>('vitrine');
  const [newShowStyle, setNewShowStyle] = useState<DesignStyleId>('moderne');

  // Internal Note input per entity key (`quote-1`, `order-2`, `client-3`)
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  // Live Preview & Full Brief Inspection Modal
  const [inspectedConfig, setInspectedConfig] = useState<{
    title: string;
    data: SiteConfigurationData;
    meta?: BriefMetadata;
    initialMode?: 'brief' | 'preview';
  } | null>(null);
  const [inspectMode, setInspectMode] = useState<'brief' | 'preview'>('brief');
  const [patronSecret, setPatronSecret] = useState('');
  const [showExtraTabs, setShowExtraTabs] = useState(false);

  const copyBriefToClipboard = useCallback(
    async (data: SiteConfigurationData, meta: BriefMetadata = {}) => {
      const fullText = formatFullCreationBrief(
        data,
        { ...meta, currencySymbol: catalog.settings.currencySymbol },
        catalog.features
      );
      try {
        await navigator.clipboard.writeText(fullText);
        showToast(
          'Cahier des charges complet copié ! Vous pouvez le coller directement pour lancer la création.',
          'success'
        );
      } catch {
        const ta = document.createElement('textarea');
        ta.value = fullText;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast('Cahier des charges complet copié dans le presse-papiers !', 'success');
      }
    },
    [catalog.features, catalog.settings.currencySymbol, showToast]
  );

  useEffect(() => {
    setEditableTiers(catalog.pricingTiers);
    setEditableSettings(catalog.settings);
  }, [catalog.pricingTiers, catalog.settings]);

  const loadAdminOverview = useCallback(
    async (silent = false) => {
      if (!silent) setLoadingData(true);
      try {
        const res = await apiRequest<AdminOverviewResponse>('/api/admin/overview');
        setOverview(res);
        if (!silent && res.adminSettings) {
          setEditableSettings(res.adminSettings);
        }
      } catch (err) {
        if (!silent) {
          showToast(
            err instanceof Error ? err.message : 'Erreur chargement administration.',
            'error'
          );
        }
      } finally {
        if (!silent) setLoadingData(false);
      }
    },
    [showToast]
  );

  const loadFinances = useCallback(async () => {
    setFinanceLoading(true);
    try {
      const result = await apiRequest<AdminFinanceResponse>('/api/admin/finances');
      setFinances(result);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Chargement financier impossible.', 'error');
    } finally {
      setFinanceLoading(false);
    }
  }, [showToast]);

  const loadConsultationRequests = useCallback(async () => {
    try {
      const result = await apiRequest<{ requests: Array<ConsultationRequest & { clientName: string; clientEmail: string }> }>('/api/admin/consultation-requests');
      setConsultationRequests(result.requests);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Chargement des demandes de rendez-vous impossible.', 'error');
    }
  }, [showToast]);

  const updateConsultationRequest = async (item: ConsultationRequest, status: ConsultationRequest['status']) => {
    try {
      await apiRequest(`/api/admin/consultation-requests/${item.id}`, { method: 'PUT', body: JSON.stringify({ status, adminNote: item.adminNote }) });
      await loadConsultationRequests();
    } catch (err) { showToast(err instanceof Error ? err.message : 'Mise à jour impossible.', 'error'); }
  };

  const loadProjectTasks = useCallback(async () => {
    setTasksLoading(true);
    try {
      const result = await apiRequest<{ tasks: ProjectTask[] }>('/api/admin/project-tasks');
      setProjectTasks(result.tasks);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Chargement des tâches impossible.', 'error');
    } finally {
      setTasksLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (user?.role === 'admin' && tab === 'finances') void loadFinances();
    if (user?.role === 'admin' && tab === 'tasks') void loadProjectTasks();
    if (user?.role === 'admin' && tab === 'dashboard') void loadConsultationRequests();
  }, [user, tab, loadFinances, loadProjectTasks, loadConsultationRequests]);

  const handleCreateProjectTask = async (event: React.FormEvent) => {
    event.preventDefault();
    setTaskSaving(true);
    try {
      await apiRequest('/api/admin/project-tasks', { method: 'POST', body: JSON.stringify({ ...taskForm, orderId: Number(taskForm.orderId) }) });
      setTaskForm(current => ({ ...current, title: '', description: '', dueDate: '' }));
      showToast('Tâche ajoutée au projet.', 'success');
      await loadProjectTasks();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Création de tâche impossible.', 'error');
    } finally {
      setTaskSaving(false);
    }
  };

  const handleProjectTaskStatus = async (task: ProjectTask, status: ProjectTaskStatus) => {
    try {
      const result = await apiRequest<{ task: ProjectTask }>(`/api/admin/project-tasks/${task.id}`, { method: 'PUT', body: JSON.stringify({ title: task.title, description: task.description, dueDate: task.dueDate, status, visibleToClient: task.visibleToClient }) });
      setProjectTasks(current => current.map(item => item.id === task.id ? result.task : item));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Mise à jour impossible.', 'error');
    }
  };

  const handleDeleteProjectTask = async (task: ProjectTask) => {
    if (!window.confirm(`Supprimer la tâche « ${task.title} » ?`)) return;
    try {
      await apiRequest(`/api/admin/project-tasks/${task.id}`, { method: 'DELETE' });
      setProjectTasks(current => current.filter(item => item.id !== task.id));
      showToast('Tâche supprimée.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    }
  };

  const handleExportFinances = async () => {
    setFinanceExporting(true);
    try {
      const response = await fetch('/api/admin/finances/export.csv', { credentials: 'same-origin' });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || `Export impossible (${response.status}).`);
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `atelier-vecteur-flux-financiers-${new Date().toISOString().slice(0,10)}.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      showToast('Export CSV téléchargé.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export financier impossible.', 'error');
    } finally {
      setFinanceExporting(false);
    }
  };

  const handleAddExpense = async (event: React.FormEvent) => {
    event.preventDefault();
    const amountCents = Math.round(Number(expenseForm.amount.replace(',', '.')) * 100);
    if (!Number.isSafeInteger(amountCents) || amountCents <= 0) {
      showToast('Saisissez un montant valide supérieur à zéro.', 'error');
      return;
    }
    setExpenseSaving(true);
    try {
      await apiRequest('/api/admin/finances/expenses', {
        method: 'POST',
        body: JSON.stringify({ ...expenseForm, amountCents }),
      });
      setExpenseForm((current) => ({ ...current, description: '', vendor: '', amount: '' }));
      showToast('Dépense enregistrée.', 'success');
      await loadFinances();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Enregistrement impossible.', 'error');
    } finally {
      setExpenseSaving(false);
    }
  };

  const handleDeleteExpense = async (expense: PlatformExpense) => {
    if (!window.confirm(`Supprimer la dépense « ${expense.description} » ?`)) return;
    try {
      await apiRequest(`/api/admin/finances/expenses/${expense.id}`, { method: 'DELETE' });
      showToast('Dépense supprimée.', 'info');
      await loadFinances();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAdminOverview(false);
      const timer = window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          loadAdminOverview(true);
        }
      }, 15000);
      return () => window.clearInterval(timer);
    }
  }, [user, loadAdminOverview]);

  const handlePatronAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthSubmitting(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>(
        '/api/auth/patron-access',
        {
          method: 'POST',
          body: JSON.stringify({
            secret: patronSecret,
          }),
        }
      );
      setUser(res.user);
      await refreshCatalog();
      setPatronSecret('');
      showToast('Bienvenue dans votre Espace Patron !', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Accès refusé.', 'error');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleUpdateQuote = async (
    quoteId: number,
    payload: {
      status: QuoteRecord['status'];
      finalPrice: number | null;
      adminProposalNote: string;
    }
  ) => {
    try {
      await apiRequest(`/api/admin/quotes/${quoteId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast('Devis mis à jour et notifié dans l’espace client.', 'success');
      await loadAdminOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur mise à jour devis.', 'error');
    }
  };

  const handleUpdateOrder = async (
    orderId: number,
    payload: {
      orderStatus: OrderRecord['orderStatus'];
      paymentStatus: OrderRecord['paymentStatus'];
      progressPercent: number;
      stagingUrl: string;
      deliveryNotes: string;
      paymentLinkUrl?: string;
    }
  ) => {
    try {
      await apiRequest(`/api/admin/orders/${orderId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      showToast('Statut de la commande et suivi projet enregistrés.', 'success');
      await loadAdminOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur mise à jour commande.', 'error');
    }
  };

  const handleAddInternalNote = async (
    entityType: 'quote' | 'order' | 'client',
    entityId: number
  ) => {
    const draftKey = `${entityType}-${entityId}`;
    const content = (noteDrafts[draftKey] || '').trim();
    if (!content) return;
    try {
      await apiRequest('/api/admin/notes', {
        method: 'POST',
        body: JSON.stringify({ entityType, entityId, content }),
      });
      setNoteDrafts((prev) => ({ ...prev, [draftKey]: '' }));
      showToast('Note interne ajoutée.', 'success');
      await loadAdminOverview();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur ajout note.', 'error');
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    try {
      await apiRequest(`/api/admin/notes/${noteId}`, { method: 'DELETE' });
      await loadAdminOverview();
    } catch {
      // ignore
    }
  };

  const handleSavePricing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPricing(true);
    try {
      await apiRequest('/api/admin/pricing', {
        method: 'PUT',
        body: JSON.stringify({ tiers: editableTiers }),
      });
      await refreshCatalog();
      showToast('Grille tarifaire mise à jour sur toute la plateforme.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur sauvegarde tarifs.', 'error');
    } finally {
      setSavingPricing(false);
    }
  };

  const handleToggleOrUpdateFeature = async (
    slug: string,
    patch: Partial<FeatureCatalogItem>
  ) => {
    try {
      await apiRequest(`/api/admin/features/${slug}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      await refreshCatalog();
      showToast('Catalogue des fonctionnalités mis à jour.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur modification module.', 'error');
    }
  };

  const handleCreateFeature = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFeatName.trim()) return;
    try {
      await apiRequest('/api/admin/features', {
        method: 'POST',
        body: JSON.stringify({
          name: newFeatName,
          category: newFeatCategory,
          price: Number(newFeatPrice || 0),
          description: newFeatDesc,
          includedInBase: Number(newFeatPrice || 0) === 0,
        }),
      });
      setNewFeatName('');
      setNewFeatDesc('');
      await refreshCatalog();
      showToast('Nouvelle fonctionnalité ajoutée au configurateur.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur création module.', 'error');
    }
  };

  const handleUpdateDesign = async (id: string, patch: Partial<DesignTemplate>) => {
    try {
      await apiRequest(`/api/admin/designs/${id}`, {
        method: 'PUT',
        body: JSON.stringify(patch),
      });
      await refreshCatalog();
      showToast('Modèle de design enregistré.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur modification design.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiRequest('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(editableSettings),
      });
      await refreshCatalog();
      await loadAdminOverview();
      showToast('Paramètres et moyens de paiement enregistrés avec succès.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur sauvegarde contenus.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFaqQ.trim() || !newFaqA.trim()) return;
    try {
      await apiRequest('/api/admin/faqs', {
        method: 'POST',
        body: JSON.stringify({ question: newFaqQ, answer: newFaqA }),
      });
      setNewFaqQ('');
      setNewFaqA('');
      await refreshCatalog();
      showToast('Question ajoutée à la FAQ.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur ajout FAQ.', 'error');
    }
  };

  const handleAddShowcase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newShowTitle.trim()) return;
    try {
      await apiRequest('/api/admin/showcase', {
        method: 'POST',
        body: JSON.stringify({
          title: newShowTitle,
          clientSector: newShowSector,
          summary: newShowSummary,
          siteType: newShowType,
          designStyle: newShowStyle,
        }),
      });
      setNewShowTitle('');
      setNewShowSector('');
      setNewShowSummary('');
      await refreshCatalog();
      showToast('Exemple de réalisation publié.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur publication réalisation.', 'error');
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
      </div>
    );
  }

  // Owner login: password is configured privately in Render, never a Stripe key.
  if (!user || user.role !== 'admin') {
    return (
      <div className="min-h-[calc(100dvh-72px)] flex items-center justify-center px-4 py-12 bg-architectural-grid">
        <div className="max-w-md w-full rounded-3xl bg-[#0C0F1A] border border-emerald-400/35 p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="space-y-2 text-center">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center mx-auto text-emerald-300"><ShieldCheck className="w-6 h-6" /></div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">Mon Espace Patron</h1>
            <p className="text-sm text-slate-300">Connectez-vous avec votre mot de passe personnel. Aucune clé Stripe n’est nécessaire.</p>
          </div>
          <form onSubmit={handlePatronAccess} className="space-y-4">
            <div>
              <label htmlFor="patron-password" className="block text-xs font-bold text-white mb-1.5">Mot de passe patron</label>
              <input id="patron-password" type="password" autoComplete="current-password" required value={patronSecret} onChange={(e) => setPatronSecret(e.target.value)} placeholder="Votre mot de passe" className="w-full rounded-xl bg-[#080A12] border border-white/20 px-4 py-3 text-base text-white" />
            </div>
            <button type="submit" disabled={authSubmitting} className="w-full py-4 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-base flex items-center justify-center gap-2 cursor-pointer">
              {authSubmitting && <Loader2 className="w-5 h-5 animate-spin" />} Ouvrir mon Espace Patron
            </button>
          </form>
          <p className="text-xs text-slate-400">Première connexion ou mot de passe oublié ? Définissez ADMIN_PASSWORD dans les variables d’environnement privées de votre service Render (12 caractères minimum).</p>
        </div>
      </div>
    );
  }

  const totalOrderedRevenue = (overview?.orders || [])
    .filter((o) => o.orderStatus !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.amount || 0), 0);

  return (
    <div className="max-w-[1500px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-white/10">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
            Mes Demandes Clients ({overview?.orders.length ?? 0})
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Tout se gère ici en 3 clics : Copier le brief → Coller le site de test → Coller le vrai
            .fr / .com après paiement.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => loadAdminOverview(false)}
            className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-white cursor-pointer"
          >
            Actualiser
          </button>
          <button
            type="button"
            onClick={() => {
              setShowExtraTabs((v) => {
                const next = !v;
                if (!next) setTab('orders');
                return next;
              });
            }}
            className="px-3.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5 text-indigo-400" />
            <span>{showExtraTabs ? 'Revenir aux demandes' : 'Réglages (Prix, Avis, Stripe)'}</span>
          </button>
        </div>
      </div>

      {/* 1-Click Top Banner if Stripe Live is not yet saved */}
      {overview && overview.stripeStatus.mode !== 'live' && (
        <form
          onSubmit={handleSaveSettings}
          className="p-4 sm:p-5 rounded-2xl bg-indigo-500/12 border border-indigo-400/35 flex flex-col sm:flex-row items-stretch sm:items-end gap-3"
        >
          <div className="flex-1 space-y-1.5">
            <p className="text-xs sm:text-sm font-semibold text-white">
              Activer les paiements Carte Bancaire & Apple Pay en 1 clic
            </p>
            <input
              type="password"
              value={editableSettings.stripeSecretKey || ''}
              onChange={(e) =>
                setEditableSettings((s) => ({
                  ...s,
                  stripeSecretKey: e.target.value.replace(/\\/g, '').trim(),
                }))
              }
              placeholder="Collez votre clé rk_live_... ici"
              className="w-full rounded-xl bg-[#080A12] border border-indigo-400/40 px-3.5 py-2.5 text-sm text-white font-mono-tech"
            />
          </div>
          <button
            type="submit"
            disabled={savingSettings}
            className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm whitespace-nowrap cursor-pointer"
          >
            {savingSettings ? 'Activation...' : 'Activer Stripe maintenant'}
          </button>
        </form>
      )}

      {/* Admin Navigation Tabs — Hidden unless owner clicks Réglages so the main screen stays ultra clean! */}
      {showExtraTabs && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              {
                id: 'orders',
                label: `Demandes & Sites (${overview?.orders.length ?? 0})`,
                icon: FolderKanban,
              },
              { id: 'cms', label: 'Stripe, Mot de passe & Avis', icon: Settings },
              { id: 'pricing', label: 'Tarifs', icon: CreditCard },
              { id: 'features', label: 'Options', icon: Sliders },
              { id: 'designs', label: 'Designs', icon: LayoutTemplate },
              { id: 'dashboard', label: 'Statistiques', icon: LayoutDashboard },
              { id: 'finances', label: 'Finances réelles', icon: Wallet },
              { id: 'tasks', label: 'Tâches projets', icon: ClipboardList },
              {
                id: 'clients',
                label: `Clients (${overview?.clients.length ?? 0})`,
                icon: Users,
              },
            ] as { id: AdminTab; label: string; icon: React.ElementType }[]
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-medium whitespace-nowrap flex items-center gap-2 transition-all cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                    : 'bg-[#0C0F1A] text-slate-400 border border-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {loadingData && !overview ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
        </div>
      ) : (
        <>
          {tab === 'tasks' && (
            <section className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-xl font-bold text-white">Tâches internes des projets</h2><p className="mt-1 text-xs text-slate-400">Planifiez les actions par commande. Les tâches restent privées sauf si vous cochez l’option de partage client.</p></div><button type="button" onClick={()=>void loadProjectTasks()} className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300">Actualiser</button></div>
              <div className="grid xl:grid-cols-[minmax(280px,360px)_1fr] gap-5 items-start">
                <form onSubmit={handleCreateProjectTask} className="rounded-2xl border border-white/10 bg-[#0C0F1A] p-5 space-y-3"><h3 className="font-semibold text-white">Ajouter une tâche</h3><label className="block text-xs text-slate-300">Projet / commande<select required value={taskForm.orderId} onChange={e=>setTaskForm(f=>({...f,orderId:e.target.value}))} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#080A12] p-2.5 text-white"><option value="">Choisir une commande…</option>{(overview?.orders||[]).map(order=><option key={order.id} value={order.id}>{order.reference} — {order.projectName} ({order.userName})</option>)}</select></label><label className="block text-xs text-slate-300">Tâche *<input required minLength={2} maxLength={120} value={taskForm.title} onChange={e=>setTaskForm(f=>({...f,title:e.target.value}))} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#080A12] p-2.5 text-white"/></label><label className="block text-xs text-slate-300">Détail<textarea maxLength={1200} rows={3} value={taskForm.description} onChange={e=>setTaskForm(f=>({...f,description:e.target.value}))} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#080A12] p-2.5 text-white resize-y"/></label><label className="block text-xs text-slate-300">Échéance<input type="date" value={taskForm.dueDate} onChange={e=>setTaskForm(f=>({...f,dueDate:e.target.value}))} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#080A12] p-2.5 text-white"/></label><label className="flex items-start gap-2 text-xs text-slate-300"><input type="checkbox" checked={taskForm.visibleToClient} onChange={e=>setTaskForm(f=>({...f,visibleToClient:e.target.checked}))} className="mt-0.5 accent-indigo-500"/><span>Afficher cette tâche au client dans son suivi de commande</span></label><button disabled={taskSaving||!overview?.orders.length} className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-white">{taskSaving?'Enregistrement…':'Ajouter la tâche'}</button>{!overview?.orders.length&&<p className="text-xs text-amber-200">Créez une commande avant de planifier ses tâches.</p>}</form>
                <div className="space-y-3"><h3 className="font-semibold text-white">Liste de travail ({projectTasks.length})</h3>{tasksLoading?<div className="py-12 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-indigo-400"/></div>:projectTasks.length===0?<div className="rounded-2xl border border-white/10 bg-[#0C0F1A] p-7 text-sm text-slate-400">Aucune tâche enregistrée pour les projets.</div>:projectTasks.map(task=><article key={task.id} className="rounded-xl border border-white/10 bg-[#0C0F1A] p-4"><div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3"><div className="min-w-0"><p className="text-[11px] text-indigo-200">{task.orderReference} · {task.projectName} · {task.clientName}{task.visibleToClient&&<span className="ml-2 text-emerald-200">· Visible client</span>}</p><h4 className="mt-1 font-semibold text-white">{task.title}</h4>{task.description&&<p className="mt-1 whitespace-pre-wrap text-xs text-slate-400">{task.description}</p>}{task.dueDate&&<p className={`mt-2 text-xs ${task.status!=='done'&&task.dueDate<new Date().toISOString().slice(0,10)?'text-rose-300':'text-slate-500'}`}>Échéance : {new Date(`${task.dueDate}T00:00:00`).toLocaleDateString('fr-FR')}{task.status!=='done'&&task.dueDate<new Date().toISOString().slice(0,10)?' · en retard':''}</p>}</div><div className="flex shrink-0 items-center gap-2"><select aria-label={`Statut de ${task.title}`} value={task.status} onChange={e=>void handleProjectTaskStatus(task,e.target.value as ProjectTaskStatus)} className="rounded-lg border border-white/10 bg-[#080A12] px-2 py-2 text-xs text-white"><option value="todo">À faire</option><option value="in_progress">En cours</option><option value="done">Terminée</option></select><button type="button" onClick={()=>void handleDeleteProjectTask(task)} aria-label={`Supprimer ${task.title}`} className="rounded-lg border border-rose-400/20 p-2 text-rose-200 hover:bg-rose-400/10"><Trash2 size={14}/></button></div></div></article>)}</div>
              </div>
            </section>
          )}

          {tab === 'finances' && (
            <section className="space-y-6">
              {financeLoading && !finances ? <div className="py-12 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-indigo-400"/></div> : finances && <>
                <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-xl font-bold text-white">Finances issues des données enregistrées</h2><p className="mt-1 text-xs text-slate-400">Les commandes payées viennent du statut de paiement enregistré. Ce tableau n’est ni une comptabilité ni un calcul de bénéfice net.</p></div><div className="flex gap-2"><button type="button" onClick={()=>void handleExportFinances()} disabled={financeExporting} className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300 disabled:opacity-50 inline-flex items-center gap-1.5">{financeExporting?<Loader2 className="w-3.5 h-3.5 animate-spin"/>:<Download className="w-3.5 h-3.5"/>}Exporter CSV</button><button type="button" onClick={()=>void loadFinances()} className="rounded-xl border border-white/10 px-3 py-2 text-xs text-slate-300">Actualiser</button></div></div>
                <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
                  {[
                    {label:'Paiements confirmés', value:finances.receivedCents, note:`${finances.paidOrders} commande(s) réglée(s)`},
                    {label:'Commandes en attente', value:finances.pendingCents, note:'Non comptées comme encaissées'},
                    {label:'Remboursements enregistrés', value:finances.refundedCents, note:'Statut renseigné dans les commandes'},
                    {label:'Dépenses saisies', value:finances.expensesCents, note:`${finances.expenses.length} dépense(s) suivie(s)`},
                  ].map(k=><article key={k.label} className="rounded-2xl border border-white/10 bg-[#0C0F1A] p-5"><p className="text-xs text-slate-400">{k.label}</p><p className="mt-2 font-display text-2xl font-bold text-white">{(k.value/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'})}</p><p className="mt-1 text-[11px] text-slate-500">{k.note}</p></article>)}
                </div>
                <div className="rounded-2xl border border-indigo-400/20 bg-indigo-400/[.05] p-5 sm:p-6"><div className="flex flex-wrap items-baseline justify-between gap-3"><div><h3 className="font-semibold text-white">Encaissements nets des remboursements, après dépenses saisies</h3><p className="mt-1 text-xs text-slate-400">Paiements confirmés moins commandes marquées remboursées (au montant total de la commande) et dépenses saisies ; remboursements partiels, frais non saisis, TVA, charges sociales et impôts exclus.</p></div><strong className="font-display text-2xl text-white">{(finances.grossAfterRecordedExpensesCents/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'})}</strong></div><p className="mt-4 border-t border-white/10 pt-3 text-xs text-amber-200">Abonnements SaaS et autres revenus : non mesurés, car ces systèmes ne sont pas activés. Clients ayant au moins une commande payée : {finances.payingClients}.</p></div>
                <div className="grid xl:grid-cols-[minmax(280px,360px)_1fr] gap-5 items-start">
                  <form onSubmit={handleAddExpense} className="rounded-2xl border border-white/10 bg-[#0C0F1A] p-5 space-y-3"><h3 className="font-semibold text-white">Saisir une dépense réelle</h3><p className="text-xs text-slate-500">Saisie manuelle de suivi, non synchronisée avec la banque.</p><label className="block text-xs text-slate-300">Catégorie<select value={expenseForm.category} onChange={e=>setExpenseForm(f=>({...f,category:e.target.value}))} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#080A12] p-2.5 text-white"><option>Hébergement</option><option>Frais de paiement</option><option>Logiciels</option><option>API / fournisseur</option><option>Publicité</option><option>Remboursement</option><option>Autre</option></select></label><label className="block text-xs text-slate-300">Description *<input required maxLength={180} value={expenseForm.description} onChange={e=>setExpenseForm(f=>({...f,description:e.target.value}))} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#080A12] p-2.5 text-white"/></label><label className="block text-xs text-slate-300">Fournisseur<input maxLength={160} value={expenseForm.vendor} onChange={e=>setExpenseForm(f=>({...f,vendor:e.target.value}))} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#080A12] p-2.5 text-white"/></label><div className="grid grid-cols-2 gap-3"><label className="block text-xs text-slate-300">Montant (€)<input required min="0.01" step="0.01" type="number" value={expenseForm.amount} onChange={e=>setExpenseForm(f=>({...f,amount:e.target.value}))} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#080A12] p-2.5 text-white"/></label><label className="block text-xs text-slate-300">Date<input required type="date" value={expenseForm.incurredOn} onChange={e=>setExpenseForm(f=>({...f,incurredOn:e.target.value}))} className="mt-1.5 w-full rounded-lg border border-white/10 bg-[#080A12] p-2.5 text-white"/></label></div><button disabled={expenseSaving} className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-white">{expenseSaving?'Enregistrement…':'Enregistrer la dépense'}</button></form>
                  <div className="space-y-3"><h3 className="font-semibold text-white">Dépenses saisies ({finances.expenses.length})</h3>{finances.expenses.length===0?<p className="rounded-xl border border-white/10 bg-[#0C0F1A] p-6 text-sm text-slate-500">Aucune dépense saisie. Le résultat présenté ne déduit que les dépenses enregistrées ici.</p>:finances.expenses.map(expense=><article key={expense.id} className="rounded-xl border border-white/10 bg-[#0C0F1A] p-4 flex flex-wrap items-center justify-between gap-3"><div><p className="font-medium text-white">{expense.description}</p><p className="mt-1 text-xs text-slate-500">{expense.category}{expense.vendor?` · ${expense.vendor}`:''} · {new Date(`${expense.incurredOn}T00:00:00`).toLocaleDateString('fr-FR')}</p></div><div className="flex items-center gap-3"><strong className="text-sm text-rose-200">−{(expense.amountCents/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'})}</strong><button type="button" onClick={()=>void handleDeleteExpense(expense)} aria-label={`Supprimer la dépense ${expense.description}`} className="rounded-lg border border-rose-400/20 px-2.5 py-2 text-xs text-rose-200 hover:bg-rose-400/10"><Trash2 size={14}/></button></div></article>)}</div>
                </div>
              </>}
            </section>
          )}

          {/* 1. VUE D'ENSEMBLE */}
          {tab === 'dashboard' && overview && (
            <div className="space-y-8">
              <section className="rounded-2xl border border-white/10 bg-[#0C0F1A] p-5 space-y-4">
                <div><h2 className="font-display text-lg font-bold text-white">Demandes d’échange ({consultationRequests.length})</h2><p className="mt-1 text-xs text-slate-500">Une demande n’est pas une réservation confirmée. Contactez la personne pour convenir du créneau; l’état « examinée » ne bloque aucun agenda.</p></div>
                {consultationRequests.length===0?<p className="text-sm text-slate-500">Aucune demande reçue.</p>:consultationRequests.map(item=><article key={item.id} className="rounded-xl border border-white/10 bg-black/20 p-4"><div className="flex flex-wrap justify-between gap-2"><div><strong className="text-sm text-white">{item.clientName}</strong><span className="ml-2 text-xs text-slate-400">{item.clientEmail}</span><p className="mt-1 text-xs text-indigo-200">Souhait : {new Date(item.requestedAt).toLocaleString('fr-FR')}</p></div><span className="text-xs text-slate-400">{item.status==='pending'?'À examiner':item.status==='reviewed'?'Examinée':'Refusée'}</span></div>{item.message&&<p className="mt-2 text-sm text-slate-300">{item.message}</p>}<div className="mt-3 flex flex-col sm:flex-row gap-2"><input aria-label="Note de réponse au client" maxLength={1000} value={item.adminNote} onChange={e=>setConsultationRequests(rows=>rows.map(row=>row.id===item.id?{...row,adminNote:e.target.value}:row))} placeholder="Message au client" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080A12] px-3 py-2 text-xs text-white"/><button type="button" onClick={()=>void updateConsultationRequest(item,'reviewed')} className="rounded-lg border border-emerald-400/20 px-3 py-2 text-xs text-emerald-200">Marquer examinée</button><button type="button" onClick={()=>void updateConsultationRequest(item,'declined')} className="rounded-lg border border-rose-400/20 px-3 py-2 text-xs text-rose-200">Refuser</button></div></article>)}
              </section>
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                {[
                  { label: 'Comptes enregistrés', val: overview.clients.length },
                  { label: 'Configurations créées', val: overview.configurations.length },
                  { label: 'Demandes de devis', val: overview.quotes.length },
                  { label: 'Commandes validées', val: overview.orders.length },
                  {
                    label: 'Commandes hors annulations (pas du CA encaissé)',
                    val: `${totalOrderedRevenue.toLocaleString('fr-FR')} ${
                      catalog.settings.currencySymbol
                    }`,
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-1"
                  >
                    <div className="font-mono-tech text-2xl font-bold text-white">{kpi.val}</div>
                    <div className="text-xs text-slate-400">{kpi.label}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h2 className="font-display font-bold text-lg text-white">
                    Dernières demandes de devis
                  </h2>
                  {overview.quotes.length === 0 ? (
                    <p className="text-sm text-slate-400">
                      Aucune demande de devis soumise pour le moment.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {overview.quotes.slice(0, 5).map((q) => (
                        <div
                          key={q.id}
                          className="p-3.5 rounded-xl bg-[#080A12] border border-white/10 flex items-center justify-between gap-3"
                        >
                          <div>
                            <div className="text-sm font-semibold text-white">
                              {q.reference} — {q.projectName}
                            </div>
                            <div className="text-xs text-slate-400">
                              {q.userName} ({q.userEmail})
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setTab('quotes')}
                            className="px-3 py-1.5 rounded-lg bg-indigo-500/20 text-xs text-indigo-200 cursor-pointer"
                          >
                            Traiter
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h2 className="font-display font-bold text-lg text-white">
                    État de la passerelle de paiement Stripe
                  </h2>
                  <div className="p-4 rounded-xl bg-[#080A12] border border-white/10 space-y-2 text-xs text-slate-300">
                    <div className="flex items-center justify-between">
                      <span>Statut API Stripe :</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full font-semibold ${
                          overview.stripeStatus.configured
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {overview.stripeStatus.configured
                          ? `Connecté (${overview.stripeStatus.mode})`
                          : 'Prêt — Clés API à renseigner'}
                      </span>
                    </div>
                    <p className="text-slate-400 leading-relaxed pt-1">
                      Renseignez <code>STRIPE_SECRET_KEY</code>, <code>STRIPE_PUBLISHABLE_KEY</code>{' '}
                      et <code>STRIPE_WEBHOOK_SECRET</code> dans vos variables d’environnement pour
                      activer l’encaissement direct des commandes validées.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. DEMANDES DE DEVIS */}
          {tab === 'quotes' && overview && (
            <div className="space-y-5">
              {overview.quotes.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[#0C0F1A] border border-white/10 text-center text-sm text-slate-400">
                  Aucune demande de devis reçue pour le moment.
                </div>
              ) : (
                overview.quotes.map((q) => (
                  <QuoteAdminCard
                    key={q.id}
                    quote={q}
                    demo={
                      (overview.demos || []).find((d) => d.quoteId === q.id) || null
                    }
                    onRefreshOverview={loadAdminOverview}
                    showToast={showToast}
                    currencySymbol={catalog.settings.currencySymbol}
                    notes={overview.notes.filter(
                      (n) => n.entityType === 'quote' && n.entityId === q.id
                    )}
                    noteDraft={noteDrafts[`quote-${q.id}`] || ''}
                    onNoteDraftChange={(val) =>
                      setNoteDrafts((prev) => ({ ...prev, [`quote-${q.id}`]: val }))
                    }
                    onAddNote={() => handleAddInternalNote('quote', q.id)}
                    onDeleteNote={handleDeleteNote}
                    onSave={(payload) => handleUpdateQuote(q.id, payload)}
                    onCopyBrief={() =>
                      copyBriefToClipboard(q.configSnapshot, {
                        reference: q.reference,
                        projectName: q.projectName,
                        clientName: q.userName,
                        clientEmail: q.userEmail,
                        estimatedPrice: q.finalPrice ?? q.estimatedTotal,
                        desiredDeadline: q.desiredDeadline,
                        clientMessage: q.clientMessage,
                      })
                    }
                    onInspect={(mode) => {
                      setInspectMode(mode);
                      setInspectedConfig({
                        title: `${q.reference} — ${q.projectName}`,
                        data: q.configSnapshot,
                        meta: {
                          reference: q.reference,
                          projectName: q.projectName,
                          clientName: q.userName,
                          clientEmail: q.userEmail,
                          estimatedPrice: q.finalPrice ?? q.estimatedTotal,
                          desiredDeadline: q.desiredDeadline,
                          clientMessage: q.clientMessage,
                        },
                        initialMode: mode,
                      });
                    }}
                  />
                ))
              )}
            </div>
          )}

          {/* 3. DEMANDES CLIENTS, SITES DE TEST (👍/👎) & LIVRAISON (.FR / .COM) */}
          {tab === 'orders' && overview && (
            <div className="space-y-5">
              <div className="p-4 sm:p-5 rounded-2xl bg-[#0C0F1A] border border-indigo-400/25 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8">
                  <strong className="text-emerald-300 block mb-0.5">1. Demande reçue</strong>
                  <span className="text-slate-300">
                    Cliquez sur « Copier le Brief IA » pour générer le site de test.
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8">
                  <strong className="text-indigo-300 block mb-0.5">2. Coller le site de test</strong>
                  <span className="text-slate-300">
                    Le client vote 👍 ou 👎, laisse son avis public et choisit son .fr / .com.
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.03] border border-white/8">
                  <strong className="text-amber-300 block mb-0.5">3. Après achat 💰</strong>
                  <span className="text-slate-300">
                    Dès que c’est marqué PAYÉ, créez son .fr / .com et collez le vrai lien !
                  </span>
                </div>
              </div>

              {overview.orders.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[#0C0F1A] border border-white/10 text-center space-y-2">
                  <div className="font-display font-bold text-base text-white">
                    Prêt à recevoir vos premières demandes !
                  </div>
                  <p className="text-xs sm:text-sm text-slate-400">
                    Dès qu’un client envoie sa demande sur votre site, elle s’affichera
                    automatiquement ici avec les 3 étapes prêtes à cliquer.
                  </p>
                </div>
              ) : (
                overview.orders.map((ord) => (
                  <OrderAdminCard
                    key={ord.id}
                    order={ord}
                    demo={
                      (overview.demos || []).find(
                        (d) => d.orderId === ord.id || d.quoteId === ord.quoteId
                      ) || null
                    }
                    onRefreshOverview={loadAdminOverview}
                    showToast={showToast}
                    currencySymbol={catalog.settings.currencySymbol}
                    notes={overview.notes.filter(
                      (n) => n.entityType === 'order' && n.entityId === ord.id
                    )}
                    noteDraft={noteDrafts[`order-${ord.id}`] || ''}
                    onNoteDraftChange={(val) =>
                      setNoteDrafts((prev) => ({ ...prev, [`order-${ord.id}`]: val }))
                    }
                    onAddNote={() => handleAddInternalNote('order', ord.id)}
                    onDeleteNote={handleDeleteNote}
                    onSave={(payload) => handleUpdateOrder(ord.id, payload)}
                    onCopyBrief={() =>
                      copyBriefToClipboard(ord.configSnapshot, {
                        reference: ord.reference,
                        projectName: ord.projectName,
                        clientName: ord.userName,
                        clientEmail: ord.userEmail,
                        estimatedPrice: ord.amount,
                      })
                    }
                    onInspect={(mode) => {
                      setInspectMode(mode);
                      setInspectedConfig({
                        title: `${ord.reference} — ${ord.projectName}`,
                        data: ord.configSnapshot,
                        meta: {
                          reference: ord.reference,
                          projectName: ord.projectName,
                          clientName: ord.userName,
                          clientEmail: ord.userEmail,
                          estimatedPrice: ord.amount,
                        },
                        initialMode: mode,
                      });
                    }}
                  />
                ))
              )}
            </div>
          )}

          {/* 4. CLIENTS & CONFIGURATIONS */}
          {tab === 'clients' && overview && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                <h2 className="font-display font-bold text-lg text-white">
                  Répertoire des clients ({overview.clients.length})
                </h2>
                <div className="space-y-3">
                  {overview.clients.map((cl) => {
                    const clNotes = overview.notes.filter(
                      (n) => n.entityType === 'client' && n.entityId === cl.id
                    );
                    return (
                      <div
                        key={cl.id}
                        className="p-4 rounded-xl bg-[#080A12] border border-white/10 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-sm text-white">
                              {cl.fullName}{' '}
                              {cl.role === 'admin' && (
                                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 ml-1">
                                  Admin
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-400">
                              {cl.email} {cl.phone ? `• ${cl.phone}` : ''}{' '}
                              {cl.companyName ? `• ${cl.companyName}` : ''}
                            </div>
                          </div>
                          <span className="text-[11px] font-mono-tech text-slate-500">
                            {new Date(cl.createdAt).toLocaleDateString('fr-FR')}
                          </span>
                        </div>

                        {clNotes.length > 0 && (
                          <div className="space-y-1">
                            {clNotes.map((n) => (
                              <div
                                key={n.id}
                                className="px-2.5 py-1.5 rounded bg-amber-500/10 border border-amber-400/20 text-xs text-amber-100 flex items-center justify-between"
                              >
                                <span>Note : {n.content}</span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteNote(n.id)}
                                  className="text-amber-300/70 hover:text-white cursor-pointer"
                                >
                                  ×
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={noteDrafts[`client-${cl.id}`] || ''}
                            onChange={(e) =>
                              setNoteDrafts((prev) => ({
                                ...prev,
                                [`client-${cl.id}`]: e.target.value,
                              }))
                            }
                            placeholder="Ajouter une note interne sur ce client..."
                            className="flex-1 rounded-lg bg-[#0C0F1A] border border-white/10 px-3 py-1.5 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => handleAddInternalNote('client', cl.id)}
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
                          >
                            Ajouter
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                <h2 className="font-display font-bold text-lg text-white">
                  Toutes les configurations ({overview.configurations.length})
                </h2>
                {overview.configurations.length === 0 ? (
                  <p className="text-sm text-slate-400">Aucune configuration sauvegardée.</p>
                ) : (
                  <div className="space-y-3">
                    {overview.configurations.map((cfg) => (
                      <div
                        key={cfg.id}
                        className="p-4 rounded-xl bg-[#080A12] border border-white/10 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-sm text-white">{cfg.name}</div>
                            <div className="text-xs text-slate-400">
                              Par {cfg.userName} ({cfg.userEmail}) • {cfg.data.pages.length} pages •{' '}
                              {cfg.data.features.length} modules
                            </div>
                          </div>
                          <span className="font-mono-tech text-xs text-indigo-300">
                            {cfg.estimatedTotal.toLocaleString('fr-FR')}{' '}
                            {catalog.settings.currencySymbol}
                          </span>
                        </div>

                        {cfg.data.company.documents.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {cfg.data.company.documents.map((d) => (
                              <a
                                key={d.id}
                                href={d.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[11px] px-2 py-0.5 rounded bg-white/10 text-indigo-300 hover:underline"
                              >
                                📎 {d.originalName}
                              </a>
                            ))}
                          </div>
                        )}

                        <div className="pt-1 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              copyBriefToClipboard(cfg.data, {
                                projectName: cfg.name,
                                clientName: cfg.userName,
                                clientEmail: cfg.userEmail,
                                estimatedPrice: cfg.estimatedTotal,
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/30 text-xs font-semibold text-emerald-200 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copier tout le Brief</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setInspectMode('brief');
                              setInspectedConfig({
                                title: cfg.name,
                                data: cfg.data,
                                meta: {
                                  projectName: cfg.name,
                                  clientName: cfg.userName,
                                  clientEmail: cfg.userEmail,
                                  estimatedPrice: cfg.estimatedTotal,
                                },
                              });
                            }}
                            className="px-3 py-1.5 rounded-lg bg-indigo-500/20 text-xs text-indigo-200 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Dossier & Aperçu</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 5. MODIFIER LES TARIFS */}
          {tab === 'pricing' && (
            <form onSubmit={handleSavePricing} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {editableTiers.map((tier, idx) => (
                  <div
                    key={tier.slug}
                    className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/12 space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-display font-bold text-lg text-white">
                        Niveau {tier.name}
                      </h3>
                      <span className="font-mono-tech text-xs text-indigo-400">{tier.slug}</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Notre tarif ({catalog.settings.currencySymbol})
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={tier.basePrice}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setEditableTiers((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, basePrice: val } : t))
                            );
                          }}
                          className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-sm text-white font-mono-tech"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Prix marché barré
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={tier.marketReferencePrice ?? tier.basePrice * 4}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setEditableTiers((prev) =>
                              prev.map((t, i) =>
                                i === idx ? { ...t, marketReferencePrice: val } : t
                              )
                            );
                          }}
                          className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-sm text-white font-mono-tech"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">Pages incluses</label>
                        <input
                          type="number"
                          min={1}
                          value={tier.includedPages}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setEditableTiers((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, includedPages: val } : t))
                            );
                          }}
                          className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-sm text-white font-mono-tech"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-slate-400 mb-1">
                          Prix / page supp.
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={tier.extraPagePrice}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setEditableTiers((prev) =>
                              prev.map((t, i) => (i === idx ? { ...t, extraPagePrice: val } : t))
                            );
                          }}
                          className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-sm text-white font-mono-tech"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Délai annoncé</label>
                      <input
                        type="text"
                        value={tier.deliveryWeeks}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditableTiers((prev) =>
                            prev.map((t, i) => (i === idx ? { ...t, deliveryWeeks: val } : t))
                          );
                        }}
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-sm text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-xs text-slate-400 mb-1">Description</label>
                      <textarea
                        rows={2}
                        value={tier.description}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditableTiers((prev) =>
                            prev.map((t, i) => (i === idx ? { ...t, description: val } : t))
                          );
                        }}
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={savingPricing}
                className="px-6 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm inline-flex items-center gap-2 cursor-pointer"
              >
                {savingPricing ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Enregistrer et publier les nouveaux paramètres tarifaires</span>
              </button>
            </form>
          )}

          {/* 6. GÉRER LES FONCTIONNALITÉS PROPOSÉES */}
          {tab === 'features' && (
            <div className="space-y-6">
              <form
                onSubmit={handleCreateFeature}
                className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/12 space-y-4"
              >
                <h2 className="font-display font-bold text-base text-white">
                  Ajouter une nouvelle fonctionnalité au configurateur
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <input
                    type="text"
                    required
                    value={newFeatName}
                    onChange={(e) => setNewFeatName(e.target.value)}
                    placeholder="Nom (ex : Chat IA, Fidélité...)"
                    className="rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                  />
                  <select
                    value={newFeatCategory}
                    onChange={(e) =>
                      setNewFeatCategory(e.target.value as FeatureCatalogItem['category'])
                    }
                    className="rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                  >
                    <option value="essentiel">Essentiel</option>
                    <option value="contenu">Contenu</option>
                    <option value="interaction">Interaction</option>
                    <option value="commerce">Commerce</option>
                    <option value="espace-membre">Espace membre</option>
                    <option value="croissance">Croissance</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={newFeatPrice}
                    onChange={(e) => setNewFeatPrice(e.target.value)}
                    placeholder="Tarif unitaire €"
                    className="rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white font-mono-tech"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold px-4 py-2 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Ajouter</span>
                  </button>
                </div>
                <input
                  type="text"
                  value={newFeatDesc}
                  onChange={(e) => setNewFeatDesc(e.target.value)}
                  placeholder="Description affichée au client dans l’Étape 5..."
                  className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-xs text-white"
                />
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {catalog.features.map((feat) => (
                  <div
                    key={feat.slug}
                    className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                      feat.enabled
                        ? 'bg-[#0C0F1A] border-white/10'
                        : 'bg-[#080A10] border-white/5 opacity-60'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-semibold text-sm text-white">{feat.name}</div>
                      <div className="text-xs text-slate-400 truncate">{feat.description}</div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={0}
                        defaultValue={feat.price}
                        onBlur={(e) => {
                          const nextVal = Number(e.target.value || 0);
                          if (nextVal !== feat.price) {
                            handleToggleOrUpdateFeature(feat.slug, {
                              price: nextVal,
                              includedInBase: nextVal === 0,
                            });
                          }
                        }}
                        className="w-20 rounded-lg bg-[#080A12] border border-white/15 px-2.5 py-1.5 text-xs text-white font-mono-tech text-right"
                        aria-label={`Prix ${feat.name}`}
                      />
                      <span className="text-xs text-slate-400">
                        {catalog.settings.currencySymbol}
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          handleToggleOrUpdateFeature(feat.slug, { enabled: !feat.enabled })
                        }
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                          feat.enabled
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-white/10 text-slate-400'
                        }`}
                      >
                        {feat.enabled ? 'Actif' : 'Masqué'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7. GÉRER LES MODÈLES DE DESIGN */}
          {tab === 'designs' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {catalog.designs.map((d) => (
                <div
                  key={d.id}
                  className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Palette className="w-4 h-4 text-indigo-400" />
                      <h3 className="font-display font-bold text-base text-white">{d.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleUpdateDesign(d.id, { enabled: !d.enabled })}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                        d.enabled
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-white/10 text-slate-400'
                      }`}
                    >
                      {d.enabled ? 'Activé' : 'Désactivé'}
                    </button>
                  </div>

                  <p className="text-xs text-slate-400">{d.tagline}</p>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/10">
                    <div className="flex items-center gap-2 text-xs text-slate-300">
                      <span>Supplément tarifaire :</span>
                      <input
                        type="number"
                        min={0}
                        defaultValue={d.priceModifier}
                        onBlur={(e) => {
                          const v = Number(e.target.value || 0);
                          if (v !== d.priceModifier) {
                            handleUpdateDesign(d.id, { priceModifier: v });
                          }
                        }}
                        className="w-20 rounded-lg bg-[#080A12] border border-white/15 px-2.5 py-1 text-xs text-white font-mono-tech"
                      />
                      <span>{catalog.settings.currencySymbol}</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-400">Couleur clé :</span>
                      <input
                        type="color"
                        defaultValue={d.previewColors.primary}
                        onBlur={(e) =>
                          handleUpdateDesign(d.id, {
                            previewColors: {
                              ...d.previewColors,
                              primary: e.target.value,
                              button: e.target.value,
                            },
                          })
                        }
                        className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 8. CONTENUS DU SITE, MOT DE PASSE PATRON, AVIS CLIENTS & STRIPE */}
          {tab === 'cms' && (
            <div className="space-y-8">
              <div className="p-6 rounded-2xl bg-[#0C0F1A] border border-emerald-400/30 space-y-2">
                <h2 className="font-display font-bold text-lg text-white">Mot de passe Patron</h2>
                <p className="text-sm text-slate-400">Pour le modifier, changez la variable privée ADMIN_PASSWORD dans Render.</p>
              </div>

              {/* 8B. AVIS CLIENTS PUBLIÉS SUR L'ACCUEIL */}
              <div className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/12 space-y-4">
                <h2 className="font-display font-bold text-lg text-white">
                  Avis clients vérifiés ({overview?.reviews?.length || 0})
                </h2>
                {!overview?.reviews || overview.reviews.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Dès qu’un client valide son site de test avec un 👍, son avis apparaît
                    automatiquement sur la page d’accueil et ici.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {overview.reviews.map((rev) => (
                      <div
                        key={rev.id}
                        className="p-4 rounded-xl bg-[#080A12] border border-white/10 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs font-bold text-white">
                            <span>{rev.authorName}</span>
                            <span className="text-amber-400">{'★'.repeat(rev.rating)}</span>
                            {!rev.visible && (
                              <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] text-slate-400">
                                Masqué
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-300">« {rev.comment} »</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/admin/reviews/${rev.id}/visibility`, {
                                method: 'PUT',
                                body: JSON.stringify({ visible: !rev.visible }),
                              });
                              await loadAdminOverview(true);
                              await refreshCatalog();
                            }}
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white cursor-pointer"
                          >
                            {rev.visible ? 'Masquer' : 'Afficher'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/admin/reviews/${rev.id}`, {
                                method: 'DELETE',
                              });
                              await loadAdminOverview(true);
                              await refreshCatalog();
                              showToast('Avis supprimé.', 'info');
                            }}
                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <form
                onSubmit={handleSaveSettings}
                className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/12 space-y-4"
              >
                <h2 className="font-display font-bold text-lg text-white">
                  Identité de marque & Contenus de la page d’accueil
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Nom de la marque</label>
                    <input
                      type="text"
                      value={editableSettings.brandName}
                      onChange={(e) =>
                        setEditableSettings((s) => ({ ...s, brandName: e.target.value }))
                      }
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Sous-titre de marque</label>
                    <input
                      type="text"
                      value={editableSettings.brandTagline}
                      onChange={(e) =>
                        setEditableSettings((s) => ({ ...s, brandTagline: e.target.value }))
                      }
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Grand titre commercial d’accueil
                  </label>
                  <input
                    type="text"
                    value={editableSettings.heroMainTitle}
                    onChange={(e) =>
                      setEditableSettings((s) => ({ ...s, heroMainTitle: e.target.value }))
                    }
                    className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs text-slate-300 mb-1">
                    Texte d’introduction d’accueil
                  </label>
                  <textarea
                    rows={3}
                    value={editableSettings.heroSubtitle}
                    onChange={(e) =>
                      setEditableSettings((s) => ({ ...s, heroSubtitle: e.target.value }))
                    }
                    className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">E-mail de contact</label>
                    <input
                      type="email"
                      value={editableSettings.contactEmail}
                      onChange={(e) =>
                        setEditableSettings((s) => ({ ...s, contactEmail: e.target.value }))
                      }
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Téléphone</label>
                    <input
                      type="text"
                      value={editableSettings.contactPhone}
                      onChange={(e) =>
                        setEditableSettings((s) => ({ ...s, contactPhone: e.target.value }))
                      }
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-300 mb-1">Adresse</label>
                    <input
                      type="text"
                      value={editableSettings.contactAddress}
                      onChange={(e) =>
                        setEditableSettings((s) => ({ ...s, contactAddress: e.target.value }))
                      }
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-white/10 space-y-3">
                  <h3 className="font-display font-bold text-base text-white">
                    Alertes en direct sur votre iPhone / E-mail à chaque nouveau devis ou commande
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Astuce gratuite sur iPhone : installez l’app gratuite <strong>ntfy</strong> sur
                    l’App Store, abonnez-vous à un nom unique secret (ex :{' '}
                    <code>atelier-devis-secret99</code>) et collez{' '}
                    <code>https://ntfy.sh/atelier-devis-secret99</code> ci-dessous (fonctionne aussi
                    avec un Webhook Discord, Slack ou Make).
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        URL de notification (ntfy.sh iPhone / Discord / Slack / Make)
                      </label>
                      <input
                        type="url"
                        value={editableSettings.notificationWebhookUrl || ''}
                        onChange={(e) =>
                          setEditableSettings((s) => ({
                            ...s,
                            notificationWebhookUrl: e.target.value,
                          }))
                        }
                        placeholder="https://ntfy.sh/votre-canal-secret"
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        E-mail destinataire des alertes (si RESEND_API_KEY activé sur Render)
                      </label>
                      <input
                        type="email"
                        value={editableSettings.notificationEmailTo || ''}
                        onChange={(e) =>
                          setEditableSettings((s) => ({
                            ...s,
                            notificationEmailTo: e.target.value,
                          }))
                        }
                        placeholder={editableSettings.contactEmail}
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* KRAKEN & CARTE BANCAIRE CLIENT SETTLEMENT PANEL */}
                <div className="pt-5 border-t border-white/10 space-y-4">
                  <div className="space-y-1.5">
                    <div className="inline-flex items-center gap-2 text-xs font-mono-tech text-indigo-300">
                      <CreditCard className="w-4 h-4" />
                      <span>Encaissement Client par Carte Bancaire → Réception sur votre compte Kraken</span>
                    </div>
                    <h3 className="font-display font-bold text-base sm:text-lg text-white">
                      Vos clients paient par Carte Bancaire (sans crypto), vous recevez sur Kraken
                    </h3>
                    <p className="text-xs text-slate-400 leading-relaxed">
                      Vos clients n’ont jamais besoin d’avoir de crypto : ils règlent avec leur
                      Carte Bancaire classique (Visa, Mastercard, Apple Pay) en Euros, et les fonds
                      arrivent sur votre compte <strong>Kraken</strong>. Deux méthodes clés en main :
                    </p>
                  </div>

                  {/* Concrete Exact Kraken App Menu Guide */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 text-xs">
                    <div className="p-4 rounded-2xl bg-[#080A12] border border-indigo-400/25 space-y-2">
                      <div className="font-semibold text-indigo-200">
                        Étape 1 — Où trouver votre adresse dans l’app Kraken (en 15 sec)
                      </div>
                      <p className="text-[11px] text-slate-400">
                        Ne cherchez pas dans « Euro / SEPA » (Kraken utilise un compte partagé Payward avec référence qui ne peut pas être branché en direct sur Stripe). Prenez votre <strong>adresse crypto Kraken</strong> :
                      </p>
                      <ol className="list-decimal list-inside space-y-1 text-slate-300 leading-relaxed">
                        <li>
                          Dans l’app <strong>Kraken</strong> (bouton violet <strong>Transférer ⇄</strong> en bas puis <strong>Déposer</strong>, ou <strong>Portefeuille &gt; Déposer</strong> sur ordinateur).
                        </li>
                        <li>
                          Tapez <strong>USDC</strong> (stablecoin indexé dollar, sans baisse de cours) ou <strong>BTC</strong>.
                        </li>
                        <li>
                          Choisissez le réseau <strong>Polygon</strong> ou <strong>Solana</strong> (quasi 0 € de frais), puis appuyez sur <strong>Copier l’adresse</strong>.
                        </li>
                      </ol>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#080A12] border border-emerald-400/25 space-y-2">
                      <div className="font-semibold text-emerald-200">
                        Étape 2 — Encaisser la Carte Bancaire du client vers cette adresse Kraken
                      </div>
                      <ol className="list-decimal list-inside space-y-1 text-slate-300 leading-relaxed">
                        <li>
                          <strong>En direct vers Kraken (NOWPayments.io / CoinGate)</strong> : créez un compte gratuit sur <strong>NOWPayments.io</strong>, collez votre adresse Kraken dans <em>Settings &gt; Payout Wallets</em>, activez l’option Carte (<em>Fiat Checkout</em>) et créez un <em>Payment Link</em> en Euros.
                        </li>
                        <li>
                          <strong>Ou via Stripe + Revolut / Banque → Kraken</strong> : encaissez la CB/Apple Pay sur Stripe vers votre IBAN perso/pro (ex. Revolut), puis virement SEPA instantané gratuit en 1 clic vers Kraken (<em>Déposer &gt; EUR</em>).
                        </li>
                      </ol>
                    </div>
                  </div>

                  {/* Live / Test Stripe Status Indicator */}
                  {overview?.stripeStatus && (
                    <div
                      className={`p-3.5 rounded-xl border text-xs flex items-center justify-between gap-3 ${
                        overview.stripeStatus.mode === 'live'
                          ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
                          : overview.stripeStatus.mode === 'test'
                          ? 'bg-amber-500/10 border-amber-400/35 text-amber-200'
                          : 'bg-white/[0.03] border-white/10 text-slate-400'
                      }`}
                    >
                      <span>
                        {overview.stripeStatus.mode === 'live' &&
                          '✅ Stripe est actif en MODE PRODUCTION RÉEL (sk_live_...) : vos clients règlent réellement par Carte Bancaire & Apple Pay.'}
                        {overview.stripeStatus.mode === 'test' &&
                          '⚠️ Stripe est actuellement en MODE TEST (sk_test_...) : aucun argent réel n’est débité. Activez votre compte dans Stripe pour obtenir votre clé sk_live_... !'}
                        {overview.stripeStatus.mode === 'unconfigured' &&
                          'ℹ️ Collez votre clé secrète Stripe (sk_live_...) ci-dessous puis cliquez sur Enregistrer pour activer le paiement Carte Bancaire.'}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Clé secrète Stripe (`sk_live_...` — Carte Bancaire & Apple Pay sans KYC client)
                      </label>
                      <input
                        type="password"
                        value={editableSettings.stripeSecretKey || ''}
                        onChange={(e) =>
                          setEditableSettings((s) => ({
                            ...s,
                            stripeSecretKey: e.target.value.replace(/\\/g, '').trim(),
                          }))
                        }
                        placeholder="sk_live_..."
                        className="w-full rounded-xl bg-[#080A12] border border-indigo-400/35 px-3.5 py-2 text-sm text-white font-mono-tech"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Clé API NOWPayments (optionnel — paiement crypto auto vers votre Kraken)
                      </label>
                      <input
                        type="password"
                        value={editableSettings.nowpaymentsApiKey || ''}
                        onChange={(e) =>
                          setEditableSettings((s) => ({
                            ...s,
                            nowpaymentsApiKey: e.target.value,
                          }))
                        }
                        placeholder="Collez votre API Key NOWPayments..."
                        className="w-full rounded-xl bg-[#080A12] border border-emerald-400/30 px-3.5 py-2 text-sm text-white font-mono-tech"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Ou lien global de paiement Carte Bancaire / Apple Pay
                      </label>
                      <input
                        type="url"
                        value={editableSettings.paymentCardCheckoutUrl || ''}
                        onChange={(e) =>
                          setEditableSettings((s) => ({
                            ...s,
                            paymentCardCheckoutUrl: e.target.value,
                          }))
                        }
                        placeholder="https://buy.stripe.com/... ou autre lien CB"
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-300 mb-1">
                        Intitulé affiché au client pour le paiement Carte
                      </label>
                      <input
                        type="text"
                        value={editableSettings.paymentCardProviderLabel || ''}
                        onChange={(e) =>
                          setEditableSettings((s) => ({
                            ...s,
                            paymentCardProviderLabel: e.target.value,
                          }))
                        }
                        placeholder="Carte Bancaire (Visa, Mastercard, Apple Pay)"
                        className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                      />
                    </div>
                  </div>

                  {/* Secondary Optional Crypto Deposit (for clients who ALSO want to pay in crypto) */}
                  <div className="p-4 rounded-2xl bg-[#080A12] border border-white/10 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-white">
                          Option secondaire : Adresse Kraken directe (uniquement pour les clients qui souhaitent payer en crypto)
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Laissez l’adresse vide si vous souhaitez afficher uniquement la Carte Bancaire aux clients.
                        </div>
                      </div>
                      <label className="inline-flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editableSettings.paymentCryptoEnabled !== false}
                          onChange={(e) =>
                            setEditableSettings((s) => ({
                              ...s,
                              paymentCryptoEnabled: e.target.checked,
                            }))
                          }
                          className="accent-indigo-500"
                        />
                        <span>Autoriser l’option crypto secondaire</span>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Crypto acceptée
                        </label>
                        <input
                          type="text"
                          value={editableSettings.paymentCryptoAsset || ''}
                          onChange={(e) =>
                            setEditableSettings((s) => ({
                              ...s,
                              paymentCryptoAsset: e.target.value,
                            }))
                          }
                          placeholder="Ex. USDC / BTC / ETH"
                          className="w-full rounded-xl bg-[#0C0F1A] border border-white/15 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Réseau exact (très important)
                        </label>
                        <input
                          type="text"
                          value={editableSettings.paymentCryptoNetwork || ''}
                          onChange={(e) =>
                            setEditableSettings((s) => ({
                              ...s,
                              paymentCryptoNetwork: e.target.value,
                            }))
                          }
                          placeholder="Ex. USDC sur Polygon ou Solana"
                          className="w-full rounded-xl bg-[#0C0F1A] border border-white/15 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-400 mb-1">
                          Votre adresse de dépôt Kraken (optionnel)
                        </label>
                        <input
                          type="text"
                          value={editableSettings.paymentCryptoAddress || ''}
                          onChange={(e) =>
                            setEditableSettings((s) => ({
                              ...s,
                              paymentCryptoAddress: e.target.value,
                            }))
                          }
                          placeholder="Collez votre adresse Kraken..."
                          className="w-full rounded-xl bg-[#0C0F1A] border border-white/15 px-3 py-2 text-xs text-white font-mono-tech"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Optional SEPA Bank IBAN */}
                  <div className="p-4 rounded-2xl bg-[#080A12] border border-white/10 space-y-3">
                    <div>
                      <div className="text-xs font-semibold text-white">
                        Option virement SEPA classique client (facultatif — n’utilisez pas votre IBAN Kraken direct ici)
                      </div>
                      <div className="text-[11px] text-amber-200/80">
                        Important : Kraken refuse les virements SEPA directs venant du compte bancaire d’un tiers. Pour un virement client direct, indiquez un RIB pro/perso classique, puis transférez vers Kraken. Pour encaisser directement vers Kraken, utilisez la Carte Bancaire via Stripe ou CoinGate ci-dessus.
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        value={editableSettings.paymentSepaBeneficiary || ''}
                        onChange={(e) =>
                          setEditableSettings((s) => ({
                            ...s,
                            paymentSepaBeneficiary: e.target.value,
                          }))
                        }
                        placeholder="Titulaire du compte (optionnel)"
                        className="rounded-xl bg-[#0C0F1A] border border-white/15 px-3 py-2 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={editableSettings.paymentSepaIban || ''}
                        onChange={(e) =>
                          setEditableSettings((s) => ({
                            ...s,
                            paymentSepaIban: e.target.value,
                          }))
                        }
                        placeholder="IBAN SEPA (laisser vide si non affiché)"
                        className="rounded-xl bg-[#0C0F1A] border border-white/15 px-3 py-2 text-xs text-white font-mono-tech"
                      />
                      <input
                        type="text"
                        value={editableSettings.paymentSepaBic || ''}
                        onChange={(e) =>
                          setEditableSettings((s) => ({
                            ...s,
                            paymentSepaBic: e.target.value,
                          }))
                        }
                        placeholder="BIC / Swift (optionnel)"
                        className="rounded-xl bg-[#0C0F1A] border border-white/15 px-3 py-2 text-xs text-white font-mono-tech"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {savingSettings && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Enregistrer tous les paramètres & paiements Kraken</span>
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiRequest('/api/admin/settings', {
                          method: 'PUT',
                          body: JSON.stringify(editableSettings),
                        });
                        const testRes = await apiRequest<{ details: string }>(
                          '/api/admin/notifications/test',
                          { method: 'POST' }
                        );
                        showToast(testRes.details, 'info');
                      } catch (err) {
                        showToast(
                          err instanceof Error ? err.message : 'Erreur test alerte.',
                          'error'
                        );
                      }
                    }}
                    className="px-4 py-3 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs font-semibold text-white cursor-pointer"
                  >
                    Envoyer une notification test
                  </button>
                </div>
              </form>

              {/* Gestion FAQ & Réalisations */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h3 className="font-display font-bold text-base text-white">
                    Gérer la FAQ ({catalog.faqs.length})
                  </h3>
                  <form onSubmit={handleAddFaq} className="space-y-2.5">
                    <input
                      type="text"
                      value={newFaqQ}
                      onChange={(e) => setNewFaqQ(e.target.value)}
                      placeholder="Nouvelle question..."
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-xs text-white"
                    />
                    <textarea
                      rows={2}
                      value={newFaqA}
                      onChange={(e) => setNewFaqA(e.target.value)}
                      placeholder="Réponse..."
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
                    >
                      + Ajouter à la FAQ
                    </button>
                  </form>

                  <ul className="space-y-2 pt-2">
                    {catalog.faqs.map((f) => (
                      <li
                        key={f.id}
                        className="p-3 rounded-xl bg-[#080A12] border border-white/10 flex items-start justify-between gap-2 text-xs"
                      >
                        <span className="font-medium text-slate-200">{f.question}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/admin/faqs/${f.id}`, { method: 'DELETE' });
                            await refreshCatalog();
                          }}
                          className="text-rose-400 hover:text-rose-300 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
                  <h3 className="font-display font-bold text-base text-white">
                    Exemples de réalisations ({catalog.showcase.length})
                  </h3>
                  <form onSubmit={handleAddShowcase} className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={newShowTitle}
                        onChange={(e) => setNewShowTitle(e.target.value)}
                        placeholder="Titre du projet"
                        className="rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
                      />
                      <input
                        type="text"
                        value={newShowSector}
                        onChange={(e) => setNewShowSector(e.target.value)}
                        placeholder="Secteur"
                        className="rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newShowType}
                        onChange={(e) => setNewShowType(e.target.value as SiteTypeId)}
                        className="rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
                      >
                        <option value="vitrine">Site vitrine</option>
                        <option value="boutique">Boutique en ligne</option>
                        <option value="restaurant">Restaurant</option>
                        <option value="entreprise">Entreprise</option>
                        <option value="immobilier">Immobilier</option>
                      </select>
                      <select
                        value={newShowStyle}
                        onChange={(e) => setNewShowStyle(e.target.value as DesignStyleId)}
                        className="rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
                      >
                        <option value="moderne">Moderne</option>
                        <option value="luxe">Luxe</option>
                        <option value="futuriste">Futuriste</option>
                        <option value="elegant">Élégant</option>
                        <option value="ecommerce">E-commerce</option>
                      </select>
                    </div>
                    <textarea
                      rows={2}
                      value={newShowSummary}
                      onChange={(e) => setNewShowSummary(e.target.value)}
                      placeholder="Présentation de la réalisation..."
                      className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white cursor-pointer"
                    >
                      + Publier la réalisation
                    </button>
                  </form>

                  <ul className="space-y-2 pt-2">
                    {catalog.showcase.map((s) => (
                      <li
                        key={s.id}
                        className="p-3 rounded-xl bg-[#080A12] border border-white/10 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="font-medium text-slate-200">
                          {s.title} ({s.clientSector})
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiRequest(`/api/admin/showcase/${s.id}`, { method: 'DELETE' });
                            await refreshCatalog();
                          }}
                          className="text-rose-400 hover:text-rose-300 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* FULL BRIEF & LIVE PREVIEW MODAL FOR ADMIN */}
      {inspectedConfig && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col p-3 sm:p-6"
          onClick={() => setInspectedConfig(null)}
        >
          <div
            className="max-w-6xl w-full mx-auto flex-1 flex flex-col bg-[#0A0D16] border border-white/15 rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 min-w-0">
                <h3 className="font-display font-bold text-sm sm:text-base text-white truncate">
                  {inspectedConfig.title}
                </h3>
                <div className="inline-flex rounded-xl bg-[#06080F] p-1 border border-white/10">
                  <button
                    type="button"
                    onClick={() => setInspectMode('brief')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      inspectMode === 'brief'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Cahier des charges complet
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectMode('preview')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                      inspectMode === 'preview'
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Aperçu visuel live
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    copyBriefToClipboard(inspectedConfig.data, inspectedConfig.meta || {})
                  }
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copier tout le Brief (1 clic)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedConfig(null)}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  Fermer
                </button>
              </div>
            </div>

            {inspectMode === 'brief' ? (
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-400/30 text-xs text-emerald-200">
                  Ce récapitulatif contient <strong>100 % des choix, couleurs, pages, options et textes</strong> remplis par le client. Cliquez sur <strong>« Copier tout le Brief (1 clic) »</strong> en haut à droite puis collez-le directement pour créer son site proprement.
                </div>
                <pre className="p-4 sm:p-5 rounded-xl bg-[#06080E] border border-white/10 text-xs text-slate-200 font-mono-tech whitespace-pre-wrap leading-relaxed select-all">
                  {formatFullCreationBrief(
                    inspectedConfig.data,
                    {
                      ...(inspectedConfig.meta || {}),
                      currencySymbol: catalog.settings.currencySymbol,
                    },
                    catalog.features
                  )}
                </pre>
              </div>
            ) : (
              <div className="flex-1 overflow-hidden p-2 sm:p-4">
                <LiveSitePreview config={inspectedConfig.data} designs={catalog.designs} />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const DemoControlPanel: React.FC<{
  quoteId?: number;
  orderId?: number;
  projectName: string;
  clientName?: string;
  configSnapshot: SiteConfigurationData;
  demo: DemoSiteRecord | null;
  onRefreshOverview: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}> = ({
  quoteId,
  orderId,
  projectName,
  clientName,
  configSnapshot,
  demo,
  onRefreshOverview,
  showToast,
}) => {
  const defaultRoot = (
    demo?.domainRoot ||
    configSnapshot.company.domainName ||
    configSnapshot.company.companyName ||
    projectName
  )
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\.(fr|com|net|org)$/i, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/(^-|-$)/g, '');

  const initialExt: '.fr' | '.com' | '.net' | '.org' =
    demo?.domainExt ||
    (configSnapshot.company.domainExtension === '.com' ? '.com' : '.fr');

  const [domainRoot, setDomainRoot] = useState(defaultRoot || 'mon-site');
  const [domainExt, setDomainExt] = useState<'.fr' | '.com' | '.net' | '.org'>(initialExt);
  const [externalTestUrl, setExternalTestUrl] = useState(demo?.externalTestUrl || '');
  const [finalDomainUrl, setFinalDomainUrl] = useState(demo?.finalDomainUrl || '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (demo) {
      setDomainRoot(demo.domainRoot);
      setDomainExt(demo.domainExt);
      setExternalTestUrl(demo.externalTestUrl || '');
      setFinalDomainUrl(demo.finalDomainUrl || '');
    }
  }, [demo]);

  const demoPublicUrl = demo ? `${window.location.origin}/demo/${demo.slug}` : '';
  const isExpiredNow =
    demo &&
    (demo.status === 'expired' ||
      (demo.status === 'active' && Date.now() > Date.parse(demo.expiresAt)));

  const handleCreateOrResetDemo = async (hours = 48) => {
    setBusy(true);
    try {
      if (demo) {
        await apiRequest(`/api/admin/demos/${demo.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            domainRoot,
            domainExt,
            externalTestUrl,
            finalDomainUrl,
            status: 'active',
            resetTimerHours: hours,
          }),
        });
      } else {
        await apiRequest('/api/admin/demos', {
          method: 'POST',
          body: JSON.stringify({
            quoteId,
            orderId,
            domainRoot,
            domainExt,
            externalTestUrl,
            finalDomainUrl,
            durationHours: hours,
            status: 'active',
          }),
        });
      }
      await onRefreshOverview();
      showToast(
        `Lien de test activé pour ${hours}h (autodestruction automatique si non payé) !`,
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur activation lien démo.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateDemoStatus = async (
    nextStatus: 'active' | 'expired' | 'permanent',
    toastMsg: string
  ) => {
    if (!demo) {
      await handleCreateOrResetDemo(48);
      return;
    }
    setBusy(true);
    try {
      await apiRequest(`/api/admin/demos/${demo.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          domainRoot,
          domainExt,
          externalTestUrl,
          finalDomainUrl,
          status: nextStatus,
        }),
      });
      await onRefreshOverview();
      showToast(toastMsg, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur mise à jour.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const copyClientMessage = async () => {
    const url = demoPublicUrl || `${window.location.origin}/demo/${domainRoot}`;
    const text = `Bonjour${clientName ? ` ${clientName}` : ''},\n\nVotre site Internet est prêt en avant-première ! Vous pouvez le tester dès maintenant sur téléphone et ordinateur via ce lien temporaire :\n👉 ${url}\n\n⏳ Attention : s'agissant d'un lien de préproduction non réglé, cet aperçu se désactive automatiquement sous ${demo?.durationHours || 48}h.\n\nDès validation de votre règlement, nous réservons et branchons définitivement votre adresse officielle : www.${domainRoot}${domainExt} !`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('Message + Lien de test 48h copiés ! Prêt à envoyer par SMS / WhatsApp / Mail.', 'success');
    } catch {
      showToast(url, 'info');
    }
  };

  const editHref = orderId
    ? `/configurateur?adminOrderId=${orderId}`
    : `/configurateur?adminQuoteId=${quoteId}`;

  return (
    <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-950/35 via-[#080B14] to-emerald-950/20 border border-indigo-400/30 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-emerald-400" />
          <span className="font-display font-bold text-xs sm:text-sm text-white">
            Pilotage Lien de Test (Autodestruction) & Domaine Final (.fr / .com)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {demo && (
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-mono-tech font-bold ${
                demo.status === 'permanent'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                  : isExpiredNow
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-400/30'
                  : 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
              }`}
            >
              {demo.status === 'permanent'
                ? `✅ Déverrouillé (${demo.domainRoot}${demo.domainExt})`
                : isExpiredNow
                ? '🔒 Expiré / Autodétruit'
                : `⏳ En test jusqu'au ${new Date(demo.expiresAt).toLocaleString('fr-FR')}`}
            </span>
          )}

          <Link
            to={editHref}
            className="px-3 py-1.5 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/40 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Palette className="w-3.5 h-3.5" />
            <span>Modifier ce site à tout moment</span>
          </Link>
        </div>
      </div>

      {/* Domain Root + Changeable Ending (.fr / .com) */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
        <div className="md:col-span-5">
          <label className="block text-[11px] text-slate-400 mb-1">
            Nom & fin du domaine (modifiable à tout moment)
          </label>
          <div className="flex rounded-xl bg-[#06080F] border border-white/15 overflow-hidden">
            <span className="px-2.5 py-2 text-xs font-mono-tech text-slate-500 border-r border-white/10">
              www.
            </span>
            <input
              type="text"
              value={domainRoot}
              onChange={(e) => setDomainRoot(e.target.value)}
              className="flex-1 min-w-0 bg-transparent px-2.5 py-2 text-xs text-white font-mono-tech outline-none"
            />
            <select
              value={domainExt}
              onChange={(e) =>
                setDomainExt(e.target.value as '.fr' | '.com' | '.net' | '.org')
              }
              className="bg-emerald-500/15 text-emerald-300 font-mono-tech font-bold text-xs px-2.5 py-2 border-l border-white/10 outline-none cursor-pointer"
            >
              <option value=".fr" className="bg-[#080A12] text-white">
                .fr (5–15 €)
              </option>
              <option value=".com" className="bg-[#080A12] text-white">
                .com (10–20 €)
              </option>
              <option value=".net" className="bg-[#080A12] text-white">
                .net
              </option>
              <option value=".org" className="bg-[#080A12] text-white">
                .org
              </option>
            </select>
          </div>
        </div>

        <div className="md:col-span-4">
          <label className="block text-[11px] text-slate-400 mb-1">
            URL externe du site créé (optionnel, encapsulé sous le chrono 48h)
          </label>
          <input
            type="url"
            value={externalTestUrl}
            onChange={(e) => setExternalTestUrl(e.target.value)}
            placeholder="https://projet-test.onrender.com (optionnel)"
            className="w-full rounded-xl bg-[#06080F] border border-white/15 px-3 py-2 text-xs text-white"
          />
        </div>

        <div className="md:col-span-3">
          <label className="block text-[11px] text-slate-400 mb-1">
            URL officielle finale (une fois payé)
          </label>
          <input
            type="url"
            value={finalDomainUrl}
            onChange={(e) => setFinalDomainUrl(e.target.value)}
            placeholder={`https://www.${domainRoot}${domainExt}`}
            className="w-full rounded-xl bg-[#06080F] border border-white/15 px-3 py-2 text-xs text-white"
          />
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => handleCreateOrResetDemo(48)}
            className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{demo ? 'Relancer test 48h' : 'Générer lien de test (autodestruction 48h)'}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => handleCreateOrResetDemo(24)}
            className="px-2.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 text-xs cursor-pointer"
          >
            24h
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => handleCreateOrResetDemo(72)}
            className="px-2.5 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-slate-200 text-xs cursor-pointer"
          >
            72h
          </button>

          {demo && (
            <>
              <button
                type="button"
                onClick={copyClientMessage}
                className="px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/35 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copier message + lien test client</span>
              </button>

              <a
                href={`/demo/${demo.slug}`}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-white text-xs inline-flex items-center gap-1"
              >
                <span>Voir /demo/{demo.slug}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {demo && demo.status !== 'expired' && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                handleUpdateDemoStatus(
                  'expired',
                  'Lien de démonstration coupé et autodétruit immédiatement.'
                )
              }
              className="px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-300 text-xs font-semibold cursor-pointer"
            >
              Autodétruire maintenant
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              handleUpdateDemoStatus(
                'permanent',
                `Site déverrouillé définitivement ! Fin enregistrée : www.${domainRoot}${domainExt}`
              )
            }
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
          >
            ✅ Payé : Débloquer & Enregistrer {domainExt}
          </button>
        </div>
      </div>
    </div>
  );
};

const QuoteAdminCard: React.FC<{
  quote: QuoteRecord;
  demo: DemoSiteRecord | null;
  onRefreshOverview: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  currencySymbol: string;
  notes: InternalNote[];
  noteDraft: string;
  onNoteDraftChange: (v: string) => void;
  onAddNote: () => void;
  onDeleteNote: (id: number) => void;
  onSave: (payload: {
    status: QuoteRecord['status'];
    finalPrice: number | null;
    adminProposalNote: string;
  }) => void;
  onCopyBrief: () => void;
  onInspect: (mode: 'brief' | 'preview') => void;
}> = ({
  quote,
  demo,
  onRefreshOverview,
  showToast,
  currencySymbol,
  notes,
  noteDraft,
  onNoteDraftChange,
  onAddNote,
  onDeleteNote,
  onSave,
  onCopyBrief,
  onInspect,
}) => {
  const [status, setStatus] = useState<QuoteRecord['status']>(quote.status);
  const [finalPrice, setFinalPrice] = useState<string>(
    quote.finalPrice !== null && quote.finalPrice !== undefined
      ? String(quote.finalPrice)
      : String(quote.estimatedTotal)
  );
  const [proposalNote, setProposalNote] = useState<string>(quote.adminProposalNote || '');

  return (
    <div className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/12 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="font-mono-tech text-xs text-indigo-400">
            {quote.reference} • Client : {quote.userName} ({quote.userEmail})
          </span>
          <h3 className="font-display text-xl font-bold text-white mt-0.5">{quote.projectName}</h3>
          <div className="text-xs text-slate-400 mt-1">
            Type : {quote.configSnapshot.siteType} • Style : {quote.configSnapshot.designStyle} •{' '}
            {quote.configSnapshot.pages.length} pages • {quote.configSnapshot.features.length}{' '}
            modules • Délai souhaité : {quote.desiredDeadline || 'Non précisé'}
            {quote.configSnapshot.company.phone ? ` • Tél : ${quote.configSnapshot.company.phone}` : ''}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopyBrief}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-950/30"
          >
            <Copy className="w-4 h-4" />
            <span>Copier tout le Brief (prêt à créer)</span>
          </button>
          <button
            type="button"
            onClick={() => onInspect('brief')}
            className="px-3 py-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-4 h-4 text-emerald-300" />
            <span>Lire le brief</span>
          </button>
          <button
            type="button"
            onClick={() => onInspect('preview')}
            className="px-3 py-2 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-xs font-semibold text-cyan-200 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>Aperçu</span>
          </button>
        </div>
      </div>

      {quote.clientMessage && (
        <div className="p-3.5 rounded-xl bg-[#080A12] border border-white/10 text-xs text-slate-300">
          <strong className="text-white">Brief client :</strong> {quote.clientMessage}
        </div>
      )}

      <DemoControlPanel
        quoteId={quote.id}
        projectName={quote.projectName}
        clientName={quote.userName}
        configSnapshot={quote.configSnapshot}
        demo={demo}
        onRefreshOverview={onRefreshOverview}
        showToast={showToast}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2">
        <div>
          <label className="block text-xs text-slate-400 mb-1">Statut du devis</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as QuoteRecord['status'])}
            className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
          >
            <option value="pending">En attente d’étude</option>
            <option value="reviewing">En cours de chiffrage</option>
            <option value="sent">Devis prêt / Envoyé au client</option>
            <option value="accepted">Accepté</option>
            <option value="declined">Refusé</option>
          </select>
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Tarif chiffré HT ({currencySymbol}) — Estimé : {quote.estimatedTotal} {currencySymbol}
          </label>
          <input
            type="number"
            min={0}
            value={finalPrice}
            onChange={(e) => setFinalPrice(e.target.value)}
            className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white font-mono-tech"
          />
        </div>

        <div>
          <label className="block text-xs text-slate-400 mb-1">
            Message / Proposition visible par le client
          </label>
          <input
            type="text"
            value={proposalNote}
            onChange={(e) => setProposalNote(e.target.value)}
            placeholder="Détails inclus, planning proposé..."
            className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={() =>
            onSave({
              status,
              finalPrice: finalPrice === '' ? null : Number(finalPrice),
              adminProposalNote: proposalNote,
            })
          }
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Enregistrer le chiffrage & notifier le client</span>
        </button>
      </div>

      {/* Internal Admin Notes */}
      <div className="pt-3 border-t border-white/10 space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/90 flex items-center gap-1.5">
          <MessageSquarePlus className="w-3.5 h-3.5" />
          Notes internes privées (invisibles pour le client)
        </div>
        {notes.map((n) => (
          <div
            key={n.id}
            className="px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-400/20 text-xs text-amber-100 flex items-center justify-between"
          >
            <span>
              <strong>{n.authorName} :</strong> {n.content}
            </span>
            <button
              type="button"
              onClick={() => onDeleteNote(n.id)}
              className="text-amber-300 hover:text-white cursor-pointer"
            >
              ×
            </button>
          </div>
        ))}
        <div className="flex gap-2">
          <input
            type="text"
            value={noteDraft}
            onChange={(e) => onNoteDraftChange(e.target.value)}
            placeholder="Ajouter une note interne d’équipe..."
            className="flex-1 rounded-lg bg-[#080A12] border border-white/10 px-3 py-1.5 text-xs text-white"
          />
          <button
            type="button"
            onClick={onAddNote}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
          >
            Ajouter note
          </button>
        </div>
      </div>
    </div>
  );
};

const OrderAdminCard: React.FC<{
  order: OrderRecord;
  demo: DemoSiteRecord | null;
  onRefreshOverview: () => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  currencySymbol: string;
  notes: InternalNote[];
  noteDraft: string;
  onNoteDraftChange: (v: string) => void;
  onAddNote: () => void;
  onDeleteNote: (id: number) => void;
  onSave: (payload: {
    orderStatus: OrderRecord['orderStatus'];
    paymentStatus: OrderRecord['paymentStatus'];
    progressPercent: number;
    stagingUrl: string;
    deliveryNotes: string;
    paymentLinkUrl?: string;
  }) => void;
  onCopyBrief: () => void;
  onInspect: (mode: 'brief' | 'preview') => void;
}> = ({
  order,
  demo,
  onRefreshOverview,
  showToast,
  currencySymbol,
  notes,
  noteDraft,
  onNoteDraftChange,
  onAddNote,
  onDeleteNote,
  onSave,
  onCopyBrief,
  onInspect,
}) => {
  const [orderStatus, setOrderStatus] = useState<OrderRecord['orderStatus']>(order.orderStatus);
  const [paymentStatus, setPaymentStatus] = useState<OrderRecord['paymentStatus']>(
    order.paymentStatus
  );
  const [progressPercent, setProgressPercent] = useState<number>(order.progressPercent);
  const [stagingUrl, setStagingUrl] = useState<string>(order.stagingUrl);
  const [liveUrl, setLiveUrl] = useState<string>(order.liveUrl || '');
  const [deliveryNotes, setDeliveryNotes] = useState<string>(order.deliveryNotes);
  const [paymentLinkUrl, setPaymentLinkUrl] = useState<string>(order.paymentLinkUrl || '');
  const [sendingTest, setSendingTest] = useState(false);
  const [sendingLive, setSendingLive] = useState(false);
  const [generatingAutoDemo, setGeneratingAutoDemo] = useState(false);
  const [editingPrice, setEditingPrice] = useState(false);
  const [priceDraft, setPriceDraft] = useState<string>(String(order.amount));
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletingOrder, setDeletingOrder] = useState(false);

  // Keep card fields in sync whenever overview refreshes in the background
  useEffect(() => {
    setOrderStatus(order.orderStatus);
    setPaymentStatus(order.paymentStatus);
    setProgressPercent(order.progressPercent);
    setStagingUrl(order.stagingUrl || '');
    setLiveUrl(order.liveUrl || '');
    setDeliveryNotes(order.deliveryNotes || '');
    setPaymentLinkUrl(order.paymentLinkUrl || '');
    setPriceDraft(String(order.amount));
  }, [
    order.updatedAt,
    order.orderStatus,
    order.paymentStatus,
    order.progressPercent,
    order.stagingUrl,
    order.liveUrl,
    order.deliveryNotes,
    order.paymentLinkUrl,
    order.amount,
  ]);

  const clientTrackingFullUrl = order.accessToken
    ? `${window.location.origin}/suivi/${order.accessToken}`
    : '';

  const ext = order.configSnapshot.company.domainExtension || '.fr';
  const domainRoot = order.configSnapshot.company.domainName || '';
  const chosenDomainDisplay = domainRoot
    ? ext === '.own'
      ? `${domainRoot} (domaine déjà au client)`
      : `www.${domainRoot}${ext}`
    : `Non encore choisi (${ext})`;

  const rawPhone = (order.userPhone || order.configSnapshot.company.phone || '').replace(
    /[^\d+]/g,
    ''
  );
  const intlPhoneForWhatsapp = rawPhone.startsWith('0')
    ? `33${rawPhone.slice(1)}`
    : rawPhone.replace(/^\+/, '');

  const testReadyMessage = `Bonjour ${order.userName || ''}, votre site de test pour ${order.projectName} est prêt ! Cliquez ici pour le voir et mettre un 👍 ou un 👎 : ${clientTrackingFullUrl}`;
  const liveReadyMessage = `Bonjour ${order.userName || ''}, félicitations ! Votre vrai site officiel est en ligne ici : ${order.liveUrl || clientTrackingFullUrl}`;

  // Standard RFC 5724 iOS & Android SMS URI (?body=, NOT ?&body=)
  const testSmsHref = rawPhone
    ? `sms:${rawPhone}?body=${encodeURIComponent(testReadyMessage)}`
    : `sms:?body=${encodeURIComponent(testReadyMessage)}`;
  const testWhatsappHref = intlPhoneForWhatsapp
    ? `https://wa.me/${intlPhoneForWhatsapp}?text=${encodeURIComponent(testReadyMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(testReadyMessage)}`;
  const testMailHref = `mailto:${order.userEmail || ''}?subject=${encodeURIComponent(
    `Votre site de test est prêt — ${order.projectName}`
  )}&body=${encodeURIComponent(testReadyMessage)}`;

  const liveSmsHref = rawPhone
    ? `sms:${rawPhone}?body=${encodeURIComponent(liveReadyMessage)}`
    : `sms:?body=${encodeURIComponent(liveReadyMessage)}`;
  const liveWhatsappHref = intlPhoneForWhatsapp
    ? `https://wa.me/${intlPhoneForWhatsapp}?text=${encodeURIComponent(liveReadyMessage)}`
    : `https://wa.me/?text=${encodeURIComponent(liveReadyMessage)}`;
  const liveMailHref = `mailto:${order.userEmail || ''}?subject=${encodeURIComponent(
    `Votre site officiel est en ligne — ${order.projectName}`
  )}&body=${encodeURIComponent(liveReadyMessage)}`;

  const handleNativeShare = async (msg: string) => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: order.projectName,
          text: msg,
        });
        return;
      } catch {
        // user cancelled share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(msg);
      showToast('Message copié !', 'success');
    } catch {
      // ignore
    }
  };

  const handleAutoGenerateDemo = async () => {
    setGeneratingAutoDemo(true);
    try {
      const res = await apiRequest<{ slug: string }>('/api/admin/demos', {
        method: 'POST',
        body: JSON.stringify({
          orderId: order.id,
          quoteId: order.quoteId,
          durationHours: 72,
          domainExt: ext === '.com' ? '.com' : '.fr',
        }),
      });
      await onRefreshOverview();
      setStagingUrl(`/demo/${res.slug}`);
      showToast(
        'Site de test généré et envoyé sur la page du client ! Cliquez sur SMS ou WhatsApp pour le prévenir.',
        'success'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur génération démo.', 'error');
    } finally {
      setGeneratingAutoDemo(false);
    }
  };

  const handleSaveCustomPrice = async () => {
    const parsed = Math.round(Number(priceDraft));
    if (!Number.isFinite(parsed) || parsed < 1) {
      showToast('Indiquez un tarif valide supérieur à 0 €.', 'error');
      return;
    }
    try {
      await apiRequest(`/api/admin/orders/${order.id}/amount`, {
        method: 'PUT',
        body: JSON.stringify({ amount: parsed }),
      });
      setEditingPrice(false);
      await onRefreshOverview();
      showToast(`Nouveau prix enregistré : ${parsed} €`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur modification prix.', 'error');
    }
  };

  const handleDeleteOrder = async () => {
    setDeletingOrder(true);
    try {
      await apiRequest(`/api/admin/orders/${order.id}`, { method: 'DELETE' });
      await onRefreshOverview();
      showToast(`Demande ${order.reference} supprimée.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur suppression.', 'error');
    } finally {
      setDeletingOrder(false);
    }
  };

  const handleSendTestLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stagingUrl.trim()) {
      showToast('Collez d’abord le lien du site de test.', 'error');
      return;
    }
    setSendingTest(true);
    try {
      await apiRequest(`/api/admin/orders/${order.id}/test-link`, {
        method: 'PUT',
        body: JSON.stringify({ stagingUrl: stagingUrl.trim() }),
      });
      await onRefreshOverview();
      if (clientTrackingFullUrl) {
        try {
          await navigator.clipboard.writeText(
            `Bonjour ${order.userName || ''}, votre site de test est prêt ! Cliquez ici pour le découvrir et voter 👍 ou 👎 : ${clientTrackingFullUrl}`
          );
          showToast(
            'Site de test envoyé ! Le message avec le lien client est copié dans votre presse-papiers.',
            'success'
          );
          return;
        } catch {
          // ignore clipboard block
        }
      }
      showToast('Lien du site de test envoyé au client !', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur envoi lien test.', 'error');
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendLiveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveUrl.trim()) {
      showToast('Collez d’abord le lien du vrai site officiel (.fr / .com).', 'error');
      return;
    }
    setSendingLive(true);
    try {
      await apiRequest(`/api/admin/orders/${order.id}/live-link`, {
        method: 'PUT',
        body: JSON.stringify({ liveUrl: liveUrl.trim() }),
      });
      await onRefreshOverview();
      showToast('Bravo ! Le vrai site officiel (.fr / .com) est livré au client !', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur envoi site final.', 'error');
    } finally {
      setSendingLive(false);
    }
  };

  return (
    <div className="p-5 sm:p-6 rounded-3xl bg-[#0C0F1A] border border-white/12 space-y-5 shadow-xl">
      {/* EN-TÊTE CLIENT + BOUTON COPIER LE BRIEF IA */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-tech text-xs font-bold text-indigo-300 bg-indigo-500/15 border border-indigo-400/30 px-2.5 py-0.5 rounded-full">
              {order.reference}
            </span>
            {editingPrice ? (
              <span className="inline-flex items-center gap-1">
                <input
                  type="number"
                  min={1}
                  value={priceDraft}
                  onChange={(e) => setPriceDraft(e.target.value)}
                  className="w-20 rounded-lg bg-[#080B14] border border-emerald-400/50 px-2 py-0.5 text-xs font-mono-tech text-white"
                />
                <button
                  type="button"
                  onClick={handleSaveCustomPrice}
                  className="px-2 py-0.5 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-bold cursor-pointer"
                >
                  OK
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPrice(false);
                    setPriceDraft(String(order.amount));
                  }}
                  className="px-1.5 py-0.5 text-[11px] text-slate-400 cursor-pointer"
                >
                  ✕
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setEditingPrice(true)}
                title="Modifier le tarif pour ce client"
                className="font-mono-tech text-xs font-bold text-emerald-300 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>
                  {order.amount.toLocaleString('fr-FR')} {currencySymbol}
                </span>
                <Pencil className="w-3 h-3 opacity-70" />
              </button>
            )}
            {order.paymentStatus === 'paid' ? (
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[11px] font-bold text-emerald-200">
                💰 PAYÉ
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/10 text-[11px] text-slate-300">
                Paiement après validation 👍
              </span>
            )}
          </div>
          <h3 className="font-display text-xl font-bold text-white">{order.projectName}</h3>
          <div className="text-xs text-slate-300 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>👤 {order.userName}</span>
            <a href={`mailto:${order.userEmail}`} className="text-indigo-300 underline">
              {order.userEmail}
            </a>
            {(order.userPhone || order.configSnapshot.company.phone) && (
              <a
                href={`tel:${(order.userPhone || order.configSnapshot.company.phone).replace(/\s+/g, '')}`}
                className="text-emerald-300 font-semibold"
              >
                📞 {order.userPhone || order.configSnapshot.company.phone}
              </a>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopyBrief}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-lg shadow-emerald-500/20"
          >
            <Copy className="w-4 h-4" />
            <span>1. Copier le Brief IA</span>
          </button>

          {clientTrackingFullUrl && (
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(
                  `Bonjour ${order.userName || ''}, voici votre lien pour voir votre site de test, voter 👍/👎 et choisir votre .fr / .com : ${clientTrackingFullUrl}`
                );
                showToast('Message + lien client copiés ! Collez-le par SMS, WhatsApp ou Mail.', 'success');
              }}
              className="px-3.5 py-2.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/35 text-xs font-semibold text-indigo-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Copier lien client</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onInspect('brief')}
            className="px-3 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-slate-300" />
            <span>Détails</span>
          </button>

          {confirmDelete ? (
            <div className="inline-flex items-center gap-1.5 bg-rose-500/15 border border-rose-400/40 rounded-xl px-2.5 py-1.5">
              <button
                type="button"
                disabled={deletingOrder}
                onClick={handleDeleteOrder}
                className="px-2 py-1 rounded-lg bg-rose-500 text-white text-xs font-bold cursor-pointer"
              >
                {deletingOrder ? '...' : 'Confirmer suppression'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="px-1.5 py-1 text-xs text-slate-300 cursor-pointer"
              >
                Annuler
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              title="Supprimer cette demande"
              className="p-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/25 text-rose-300 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* MESSAGE INITIAL DU CLIENT S'IL Y EN A UN */}
      {order.deliveryNotes && (
        <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-slate-300">
          <strong className="text-white">Message du client :</strong> {order.deliveryNotes}
        </div>
      )}

      {/* =================================================================== */}
      {/* ÉTAPE A : GÉNÉRER EN 1 CLIC OU COLLER LE LIEN DU SITE DE TEST       */}
      {/* =================================================================== */}
      <form
        onSubmit={handleSendTestLink}
        className="p-4 rounded-2xl bg-[#080B14] border border-indigo-400/30 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="text-xs sm:text-sm font-bold text-white flex items-center gap-2">
            <span className="w-5 h-5 rounded-full bg-indigo-500 text-white text-xs flex items-center justify-center font-bold">
              2
            </span>
            <span>Envoyer le site de test au client</span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={generatingAutoDemo}
              onClick={handleAutoGenerateDemo}
              className="px-3 py-1.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-[11px] font-bold text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              {generatingAutoDemo ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              )}
              <span>⚡ Générer un aperçu automatique en 1 clic</span>
            </button>

            {order.stagingUrl && (
              <a
                href={order.stagingUrl}
                target="_blank"
                rel="noreferrer"
                className="text-[11px] text-indigo-300 underline inline-flex items-center gap-1"
              >
                <span>Ouvrir le test actuel</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={stagingUrl}
            onChange={(e) => setStagingUrl(e.target.value)}
            placeholder="Ou collez ici votre propre lien de test (ex : https://...)"
            className="flex-1 rounded-xl bg-[#0D111E] border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm text-white"
          />
          <button
            type="submit"
            disabled={sendingTest}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {sendingTest ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{order.stagingUrl ? 'Enregistrer le nouveau lien' : 'Enregistrer le site de test'}</span>
          </button>
        </div>

        {/* 1-CLICK IPHONE SMS / WHATSAPP / MAIL / SHARE BUTTONS ONCE TEST LINK IS SAVED */}
        {order.stagingUrl && clientTrackingFullUrl && (
          <div className="pt-2 space-y-2 border-t border-white/10">
            <p className="text-[11px] text-emerald-200">
              ✅ <strong>Déjà visible sur la page du client !</strong> Et pour le prévenir en 1 clic
              sur votre iPhone :
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <a
                href={testSmsHref}
                className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <span>📱 SMS</span>
              </a>
              <a
                href={testWhatsappHref}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 px-3 rounded-xl bg-[#25D366] hover:opacity-90 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <span>💬 WhatsApp</span>
              </a>
              <a
                href={testMailHref}
                className="py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <span>✉️ Mail</span>
              </a>
              <button
                type="button"
                onClick={() => handleNativeShare(testReadyMessage)}
                className="py-2.5 px-3 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-400/35 text-indigo-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Partager</span>
              </button>
            </div>
          </div>
        )}
      </form>

      {/* =================================================================== */}
      {/* ÉTAPE B : VOTE DU CLIENT (👍 POUCE HAUT / 👎 POUCE BAS + MESSAGE)   */}
      {/* =================================================================== */}
      <div
        className={`p-4 rounded-2xl border flex flex-col gap-1.5 ${
          order.testVote === 'up'
            ? 'bg-emerald-500/12 border-emerald-400/40 text-emerald-100'
            : order.testVote === 'down'
            ? 'bg-amber-500/15 border-amber-400/45 text-amber-100'
            : 'bg-white/[0.02] border-white/10 text-slate-400'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold">
          <div className="flex items-center gap-2">
            {order.testVote === 'up' && (
              <>
                <ThumbsUp className="w-4 h-4 text-emerald-400" />
                <span className="text-emerald-300">
                  👍 C’EST BON ! Le client a validé le site de test
                </span>
              </>
            )}
            {order.testVote === 'down' && (
              <>
                <ThumbsDown className="w-4 h-4 text-amber-400" />
                <span className="text-amber-300">
                  👎 À MODIFIER — Le client demande une retouche :
                </span>
              </>
            )}
            {(!order.testVote || order.testVote === 'none') && (
              <span>
                ⏳ Réponse client :{' '}
                {order.stagingUrl
                  ? 'En attente du vote 👍 ou 👎 du client'
                  : 'Envoyez d’abord le lien du site de test ci-dessus'}
              </span>
            )}
          </div>
          {order.hasReview && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[11px]">
              <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
              <span>Avis publié sur l’accueil</span>
            </span>
          )}
        </div>
        {order.clientFeedback && (
          <p className="text-xs sm:text-sm text-white bg-black/25 rounded-xl p-3 mt-1">
            « {order.clientFeedback} »
          </p>
        )}
      </div>

      {/* =================================================================== */}
      {/* ÉTAPE C : PAIEMENT + DOMAINE (.FR / .COM) + ENVOI DU VRAI SITE      */}
      {/* =================================================================== */}
      <form
        onSubmit={handleSendLiveLink}
        className={`p-4 rounded-2xl border space-y-3 ${
          order.paymentStatus === 'paid'
            ? 'bg-emerald-950/35 border-emerald-400/45'
            : 'bg-[#080B14] border-white/12'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-white">
            <span className="w-5 h-5 rounded-full bg-emerald-500 text-slate-950 text-xs flex items-center justify-center font-bold">
              3
            </span>
            <span>Créer & envoyer le vrai site (.fr / .com) après paiement</span>
          </div>

          <span
            className={`px-3 py-1 rounded-full text-xs font-bold ${
              order.paymentStatus === 'paid'
                ? 'bg-emerald-500 text-slate-950'
                : 'bg-amber-500/15 border border-amber-400/30 text-amber-200'
            }`}
          >
            {order.paymentStatus === 'paid'
              ? `✅ ACHAT PAYÉ (${order.amount} €) — Prêt à livrer !`
              : '⏳ En attente du paiement client avant d’envoyer le vrai site'}
          </span>
        </div>

        <div className="text-xs text-slate-200 flex flex-wrap items-center gap-2">
          <span>Domaine demandé par le client :</span>
          <strong className="font-mono-tech text-emerald-300 bg-emerald-500/10 border border-emerald-400/25 px-2.5 py-1 rounded-lg">
            {chosenDomainDisplay}
          </strong>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={liveUrl}
            onChange={(e) => setLiveUrl(e.target.value)}
            placeholder="Collez ici le lien du vrai site officiel (ex : https://www.entreprise.fr)"
            className="flex-1 rounded-xl bg-[#0D111E] border border-white/15 px-3.5 py-2.5 text-xs sm:text-sm text-white"
          />
          <button
            type="submit"
            disabled={sendingLive}
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {sendingLive ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Globe className="w-4 h-4" />
            )}
            <span>{order.liveUrl ? 'Mettre à jour le vrai site' : 'Enregistrer le vrai site (.fr / .com)'}</span>
          </button>
        </div>

        {/* 1-CLICK IPHONE SMS / WHATSAPP / MAIL / SHARE BUTTONS ONCE FINAL .FR / .COM IS SAVED */}
        {order.liveUrl && (
          <div className="pt-2 space-y-2 border-t border-white/10">
            <p className="text-[11px] text-emerald-200">
              🎉 <strong>Vrai site enregistré !</strong> Prévenez le client en 1 clic :
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <a
                href={liveSmsHref}
                className="py-2.5 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <span>📱 SMS</span>
              </a>
              <a
                href={liveWhatsappHref}
                target="_blank"
                rel="noreferrer"
                className="py-2.5 px-3 rounded-xl bg-[#25D366] hover:opacity-90 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <span>💬 WhatsApp</span>
              </a>
              <a
                href={liveMailHref}
                className="py-2.5 px-3 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <span>✉️ Mail</span>
              </a>
              <button
                type="button"
                onClick={() => handleNativeShare(liveReadyMessage)}
                className="py-2.5 px-3 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-400/35 text-indigo-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Partager</span>
              </button>
            </div>
          </div>
        )}
      </form>

      {/* OPTIONS AVANCÉES REPLIÉES (POUR GARDER L'ÉCRAN ULTRA PROPRE) */}
      <details className="pt-1">
        <summary className="text-xs text-slate-400 hover:text-white cursor-pointer select-none">
          Plus d’options (aperçu démo 48h, statut manuel, notes internes)
        </summary>
        <div className="pt-4 space-y-4">
          <DemoControlPanel
            orderId={order.id}
            quoteId={order.quoteId}
            projectName={order.projectName}
            clientName={order.userName}
            configSnapshot={order.configSnapshot}
            demo={demo}
            onRefreshOverview={onRefreshOverview}
            showToast={showToast}
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Étape du projet</label>
              <select
                value={orderStatus}
                onChange={(e) => setOrderStatus(e.target.value as OrderRecord['orderStatus'])}
                className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
              >
                <option value="awaiting_kickoff">Demande reçue</option>
                <option value="design">Retouche en cours</option>
                <option value="qa_testing">Site de test envoyé</option>
                <option value="development">Payé — Création domaine final</option>
                <option value="completed">Terminé / Livré</option>
                <option value="cancelled">Annulé</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Statut du règlement</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as OrderRecord['paymentStatus'])}
                className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
              >
                <option value="awaiting_payment">En attente de paiement</option>
                <option value="paid">Payé / Réglé</option>
                <option value="refunded">Remboursé</option>
              </select>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Lien de paiement personnalisé (optionnel)
              </label>
              <input
                type="url"
                value={paymentLinkUrl}
                onChange={(e) => setPaymentLinkUrl(e.target.value)}
                placeholder="https://buy.stripe.com/..."
                className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                onSave({
                  orderStatus,
                  paymentStatus,
                  progressPercent,
                  stagingUrl,
                  deliveryNotes,
                  paymentLinkUrl,
                })
              }
              className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Enregistrer les options manuelles</span>
            </button>
          </div>

          {/* Internal Notes */}
          <div className="pt-3 border-t border-white/10 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">
              Notes internes privées
            </div>
            {notes.map((n) => (
              <div
                key={n.id}
                className="px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-400/20 text-xs text-amber-100 flex items-center justify-between"
              >
                <span>
                  <strong>{n.authorName} :</strong> {n.content}
                </span>
                <button
                  type="button"
                  onClick={() => onDeleteNote(n.id)}
                  className="text-amber-300 hover:text-white cursor-pointer"
                >
                  ×
                </button>
              </div>
            ))}
            <div className="flex gap-2">
              <input
                type="text"
                value={noteDraft}
                onChange={(e) => onNoteDraftChange(e.target.value)}
                placeholder="Ajouter une note privée..."
                className="flex-1 rounded-lg bg-[#080A12] border border-white/10 px-3 py-1.5 text-xs text-white"
              />
              <button
                type="button"
                onClick={onAddNote}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-white cursor-pointer"
              >
                Ajouter
              </button>
            </div>
          </div>
        </div>
      </details>
    </div>
  );
};
