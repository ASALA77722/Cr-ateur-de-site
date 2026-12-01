import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  FileText,
  FileUp,
  FolderKanban,
  History,
  Layers,
  Loader2,
  LogOut,
  Mail,
  Phone,
  Building2,
  Users,
  Pencil,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { SITE_TYPES } from '../../shared/defaults';
import type {
  ActivityHistoryItem,
  ConsultationRequest,
  CrmContact,
  CrmContactStatus,
  ProjectTask,
  OrderRecord,
  QuoteRecord,
  SavedConfiguration,
  SiteConfigurationData,
  UserProfile,
} from '../../shared/types';
import { LiveSitePreview } from '../components/preview/LiveSitePreview';
import { usePlatform } from '../context/PlatformContext';
import { ApiError, apiRequest, IS_STATIC_HOST, uploadFiles } from '../lib/api';

type ClientTab =
  | 'overview'
  | 'configurations'
  | 'quotes'
  | 'orders'
  | 'crm'
  | 'documents'
  | 'history'
  | 'profile';

const ORDER_STEPS: { key: OrderRecord['orderStatus']; label: string }[] = [
  { key: 'awaiting_kickoff', label: 'Lancement' },
  { key: 'discovery', label: 'Cadrage UX' },
  { key: 'design', label: 'Maquettage' },
  { key: 'development', label: 'Développement' },
  { key: 'qa_testing', label: 'Recette & Tests' },
  { key: 'completed', label: 'En ligne' },
];

export const ClientPortalPage: React.FC = () => {
  const { catalog, user, loading: authLoading, setUser, logout, showToast } = usePlatform();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = (searchParams.get('tab') as ClientTab) || 'overview';
  const [tab, setTab] = useState<ClientTab>(initialTab);

  const [configurations, setConfigurations] = useState<SavedConfiguration[]>([]);
  const [quotes, setQuotes] = useState<QuoteRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [clientProjectTasks, setClientProjectTasks] = useState<ProjectTask[]>([]);
  const [consultationRequests, setConsultationRequests] = useState<ConsultationRequest[]>([]);
  const [consultationDate, setConsultationDate] = useState('');
  const [consultationMessage, setConsultationMessage] = useState('');
  const [consultationSaving, setConsultationSaving] = useState(false);
  const [history, setHistory] = useState<ActivityHistoryItem[]>([]);
  const [fetching, setFetching] = useState(true);
  const [crmContacts, setCrmContacts] = useState<CrmContact[]>([]);
  const [crmLoading, setCrmLoading] = useState(false);
  const [crmSaving, setCrmSaving] = useState(false);
  const [crmSearch, setCrmSearch] = useState('');
  const [crmStatusFilter, setCrmStatusFilter] = useState<'all' | CrmContactStatus>('all');
  const [editingCrmContact, setEditingCrmContact] = useState<number | null>(null);
  const [crmForm, setCrmForm] = useState({ name: '', company: '', email: '', phone: '', status: 'prospect' as CrmContactStatus, leadSource: '', nextFollowUp: '', notes: '' });

  // Preview Modal for inspecting any saved config or quote
  const [inspectedConfig, setInspectedConfig] = useState<{
    title: string;
    data: SiteConfigurationData;
  } | null>(null);

  // Payment status modal when Stripe is not yet configured
  const [paymentInfoModal, setPaymentInfoModal] = useState<OrderRecord | null>(null);
  const [busyActionId, setBusyActionId] = useState<number | null>(null);

  // Profile form
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [exportingData, setExportingData] = useState(false);

  const submitConsultationRequest = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!consultationDate || consultationSaving) return;
    setConsultationSaving(true);
    try {
      await apiRequest('/api/client/consultation-requests', {
        method: 'POST',
        body: JSON.stringify({ requestedAt: new Date(consultationDate).toISOString(), message: consultationMessage }),
      });
      setConsultationDate('');
      setConsultationMessage('');
      showToast('Demande envoyée. Le créneau reste à confirmer par l’équipe.', 'success');
      await loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible d’envoyer la demande.', 'error');
    } finally {
      setConsultationSaving(false);
    }
  };

  const loadDashboard = useCallback(async () => {
    setFetching(true);
    try {
      const data = await apiRequest<{
        configurations: SavedConfiguration[];
        quotes: QuoteRecord[];
        orders: OrderRecord[];
        history: ActivityHistoryItem[];
        projectTasks: ProjectTask[];
        consultationRequests: ConsultationRequest[];
      }>('/api/client/dashboard');
      setConfigurations(data.configurations);
      setQuotes(data.quotes);
      setOrders(data.orders);
      setClientProjectTasks(data.projectTasks || []);
      setConsultationRequests(data.consultationRequests || []);
      setHistory(data.history);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur chargement espace client.', 'error');
    } finally {
      setFetching(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/connexion', { replace: true });
      return;
    }
    if (user) {
      setFullName(user.fullName);
      setCompanyName(user.companyName);
      setPhone(user.phone);
      loadDashboard();
    }
  }, [authLoading, user, navigate, loadDashboard]);

  useEffect(() => {
    const qTab = searchParams.get('tab') as ClientTab | null;
    if (qTab) setTab(qTab);
  }, [searchParams]);

  const switchTab = (next: ClientTab) => {
    setTab(next);
    setSearchParams({ tab: next });
  };

  const loadCrmContacts = useCallback(async () => {
    setCrmLoading(true);
    try {
      const result = await apiRequest<{ contacts: CrmContact[] }>('/api/client/crm/contacts');
      setCrmContacts(result.contacts);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Impossible de charger les contacts.', 'error');
    } finally {
      setCrmLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (user && tab === 'crm') void loadCrmContacts();
  }, [user, tab, loadCrmContacts]);

  const resetCrmForm = () => {
    setEditingCrmContact(null);
    setCrmForm({ name: '', company: '', email: '', phone: '', status: 'prospect', leadSource: '', nextFollowUp: '', notes: '' });
  };

  const handleCrmSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setCrmSaving(true);
    try {
      const editingId = editingCrmContact;
      await apiRequest(editingId ? `/api/client/crm/contacts/${editingId}` : '/api/client/crm/contacts', {
        method: editingId ? 'PUT' : 'POST',
        body: JSON.stringify(crmForm),
      });
      showToast(editingId ? 'Contact modifié.' : 'Contact ajouté.', 'success');
      resetCrmForm();
      await loadCrmContacts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Enregistrement impossible.', 'error');
    } finally {
      setCrmSaving(false);
    }
  };

  const handleCrmEdit = (contact: CrmContact) => {
    setEditingCrmContact(contact.id);
    setCrmForm({ name: contact.name, company: contact.company, email: contact.email, phone: contact.phone, status: contact.status, leadSource: contact.leadSource, nextFollowUp: contact.nextFollowUp, notes: contact.notes });
    document.getElementById('crm-contact-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCrmDelete = async (contact: CrmContact) => {
    if (!window.confirm(`Supprimer le contact « ${contact.name} » ? Cette action est définitive.`)) return;
    try {
      await apiRequest(`/api/client/crm/contacts/${contact.id}`, { method: 'DELETE' });
      showToast('Contact supprimé.', 'info');
      if (editingCrmContact === contact.id) resetCrmForm();
      await loadCrmContacts();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    }
  };

  const handleDuplicateConfig = async (cfg: SavedConfiguration) => {
    setBusyActionId(cfg.id);
    try {
      await apiRequest('/api/client/configurations', {
        method: 'POST',
        body: JSON.stringify({
          name: `${cfg.name} (Copie)`,
          data: cfg.data,
        }),
      });
      showToast('Configuration dupliquée avec succès.', 'success');
      await loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur duplication.', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleDeleteConfig = async (cfg: SavedConfiguration) => {
    setBusyActionId(cfg.id);
    try {
      await apiRequest(`/api/client/configurations/${cfg.id}`, { method: 'DELETE' });
      showToast('Configuration supprimée.', 'info');
      await loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Suppression impossible.', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handleAcceptQuote = async (quote: QuoteRecord) => {
    setBusyActionId(quote.id);
    try {
      const res = await apiRequest<{ order: OrderRecord }>(
        `/api/client/quotes/${quote.id}/accept`,
        { method: 'POST' }
      );
      showToast(
        `Devis validé ! Votre commande ${res.order.reference} est enregistrée.`,
        'success'
      );
      await loadDashboard();
      switchTab('orders');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur validation devis.', 'error');
    } finally {
      setBusyActionId(null);
    }
  };

  const handlePayOrder = async (order: OrderRecord) => {
    setBusyActionId(order.id);
    try {
      const res = await apiRequest<{ checkoutUrl: string }>(
        `/api/client/orders/${order.id}/checkout`,
        { method: 'POST' }
      );
      window.location.href = res.checkoutUrl;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'STRIPE_NOT_CONFIGURED') {
        setPaymentInfoModal(order);
      } else {
        showToast(err instanceof Error ? err.message : 'Erreur paiement.', 'error');
      }
    } finally {
      setBusyActionId(null);
    }
  };

  const handleOrderDocUpload = async (
    orderId: number,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setBusyActionId(orderId);
    try {
      const uploaded = await uploadFiles(files, 'document');
      await apiRequest(`/api/client/orders/${orderId}/documents`, {
        method: 'POST',
        body: JSON.stringify({ documents: uploaded }),
      });
      showToast('Document(s) ajouté(s) au projet.', 'success');
      await loadDashboard();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur ajout document.', 'error');
    } finally {
      setBusyActionId(null);
      e.target.value = '';
    }
  };

  const handleExportPersonalData = async () => {
    if (IS_STATIC_HOST) {
      showToast('L’export des données nécessite le serveur sécurisé; il n’est pas disponible sur GitHub Pages.', 'error');
      return;
    }
    setExportingData(true);
    try {
      const data = await apiRequest<Record<string, unknown>>('/api/client/privacy/export');
      const file = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `atelier-vecteur-donnees-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      showToast('Export de vos données téléchargé.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export impossible.', 'error');
    } finally {
      setExportingData(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          companyName,
          phone,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined,
        }),
      });
      setUser(res.user);
      setCurrentPassword('');
      setNewPassword('');
      showToast('Informations personnelles mises à jour.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Erreur mise à jour profil.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const filteredCrmContacts = crmContacts.filter((contact) => {
    const search = crmSearch.trim().toLocaleLowerCase('fr-FR');
    const matchesSearch = !search || [contact.name, contact.company, contact.email, contact.phone, contact.leadSource].some((value) => value.toLocaleLowerCase('fr-FR').includes(search));
    return matchesSearch && (crmStatusFilter === 'all' || contact.status === crmStatusFilter);
  });

  if (authLoading || !user) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
      </div>
    );
  }

  // Gather all documents across configs and orders
  const allDocuments = [
    ...configurations.flatMap((c) =>
      (c.data.company.documents || []).map((d) => ({
        ...d,
        sourceLabel: `Configuration : ${c.name}`,
      }))
    ),
    ...orders.flatMap((o) =>
      (o.configSnapshot.company.documents || []).map((d) => ({
        ...d,
        sourceLabel: `Commande ${o.reference}`,
      }))
    ),
  ];
  const uniqueDocsMap = new Map(allDocuments.map((d) => [d.url, d]));
  const uniqueDocuments = Array.from(uniqueDocsMap.values());

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div>
          <span className="text-xs font-mono-tech uppercase tracking-widest text-indigo-400">
            Espace client personnel
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white mt-1">
            Bonjour, {user.fullName}
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            Gérez vos configurations sur mesure, validez vos devis et suivez la réalisation de vos
            projets.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/configurateur"
            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-lg shadow-indigo-600/25"
          >
            <Plus className="w-4 h-4" />
            <span>Nouvelle configuration</span>
          </Link>
          <button
            type="button"
            onClick={logout}
            className="px-3.5 py-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs sm:text-sm text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-slate-400" />
            <span>Déconnexion</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'overview', label: 'Projets & Suivi', icon: FolderKanban },
            {
              id: 'configurations',
              label: `Configurations (${configurations.length})`,
              icon: Layers,
            },
            { id: 'quotes', label: `Devis (${quotes.length})`, icon: FileText },
            { id: 'orders', label: `Commandes (${orders.length})`, icon: ShoppingBag },
            { id: 'crm', label: `Mes contacts (${crmContacts.length})`, icon: Users },
            {
              id: 'documents',
              label: `Documents (${uniqueDocuments.length})`,
              icon: FileUp,
            },
            { id: 'history', label: 'Historique', icon: History },
            { id: 'profile', label: 'Mes informations', icon: User },
          ] as { id: ClientTab; label: string; icon: React.ElementType }[]
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => switchTab(item.id)}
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

      {fetching ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
        </div>
      ) : (
        <>
          {/* TAB 1: OVERVIEW & SUIVI DE RÉALISATION */}
          {tab === 'overview' && (
            <div className="space-y-8">
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Configurations sauvegardées', val: configurations.length },
                  { label: 'Devis demandés', val: quotes.length },
                  { label: 'Projets & commandes en cours', val: orders.length },
                  { label: 'Fichiers & médias transmis', val: uniqueDocuments.length },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-1"
                  >
                    <div className="font-mono-tech text-2xl sm:text-3xl font-bold text-white">
                      {stat.val}
                    </div>
                    <div className="text-xs text-slate-400">{stat.label}</div>
                  </div>
                ))}
              </div>

              <section className="rounded-2xl border border-indigo-400/20 bg-indigo-400/[.04] p-5 sm:p-6 space-y-4">
                <div><h2 className="font-display text-lg font-bold text-white">Demander un échange sur votre projet</h2><p className="mt-1 text-sm text-slate-400">Choisissez une date et une heure souhaitées. Il s’agit d’une demande, pas d’un rendez-vous confirmé; l’équipe vous répondra dans cet espace.</p></div>
                <form onSubmit={submitConsultationRequest} className="grid sm:grid-cols-[1fr_1.5fr_auto] gap-3 items-end">
                  <label className="text-xs text-slate-300">Date et heure souhaitées<input type="datetime-local" required value={consultationDate} onChange={e=>setConsultationDate(e.target.value)} min={new Date(Date.now()+60*60*1000).toISOString().slice(0,16)} max={new Date(Date.now()+60*24*60*60*1000).toISOString().slice(0,16)} className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#080A12] p-2.5 text-sm text-white"/></label>
                  <label className="text-xs text-slate-300">Sujet ou contexte (facultatif)<input maxLength={1000} value={consultationMessage} onChange={e=>setConsultationMessage(e.target.value)} placeholder="Quelques mots sur le projet" className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#080A12] p-2.5 text-sm text-white"/></label>
                  <button disabled={consultationSaving || IS_STATIC_HOST} className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">{consultationSaving?'Envoi…':'Envoyer la demande'}</button>
                </form>
                {consultationRequests.length>0&&<ul className="space-y-2">{consultationRequests.map(request=><li key={request.id} className="rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-xs text-slate-300"><strong className="text-white">{new Date(request.requestedAt).toLocaleString('fr-FR')}</strong> · {request.status==='pending'?'En attente de réponse':request.status==='reviewed'?'Demande examinée':'Demande refusée'}{request.message&&<span className="block mt-1 text-slate-400">{request.message}</span>}{request.adminNote&&<span className="block mt-1 text-indigo-200">Réponse : {request.adminNote}</span>}</li>)}</ul>}
              </section>

              {/* Suivi de réalisation des projets commandés */}
              <div className="space-y-4">
                <h2 className="font-display text-xl font-bold text-white">
                  Suivi de réalisation de vos projets en cours
                </h2>
                {orders.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-[#0C0F1A] border border-white/10 text-center space-y-4">
                    <Sparkles className="w-8 h-8 text-indigo-400 mx-auto" />
                    <div className="space-y-1 max-w-md mx-auto">
                      <h3 className="font-display font-bold text-white">
                        Aucun projet en production pour l’instant
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-400">
                        Concevez votre futur site dans le configurateur, demandez votre devis puis
                        validez-le pour lancer officiellement la réalisation.
                      </p>
                    </div>
                    <Link
                      to="/configurateur"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold"
                    >
                      Ouvrir le configurateur
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {orders.map((order) => {
                      const currentStepIdx = ORDER_STEPS.findIndex(
                        (s) => s.key === order.orderStatus
                      );
                      return (
                        <div
                          key={order.id}
                          className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/12 space-y-5"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <div>
                              <span className="text-xs font-mono-tech text-indigo-400">
                                {order.reference} • Créée le{' '}
                                {new Date(order.createdAt).toLocaleDateString('fr-FR')}
                              </span>
                              <h3 className="font-display text-xl font-bold text-white mt-0.5">
                                {order.projectName}
                              </h3>
                            </div>
                            <span className="px-3 py-1 rounded-full text-xs font-mono-tech font-semibold bg-indigo-500/15 border border-indigo-400/30 text-indigo-200">
                              Avancement : {order.progressPercent} %
                            </span>
                          </div>

                          {/* Progress bar */}
                          <div className="w-full h-2 rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-500"
                              style={{ width: `${order.progressPercent}%` }}
                            />
                          </div>

                          {/* Milestones */}
                          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 pt-1">
                            {ORDER_STEPS.map((st, idx) => {
                              const reached =
                                order.orderStatus !== 'cancelled' && idx <= currentStepIdx;
                              return (
                                <div
                                  key={st.key}
                                  className={`p-2.5 rounded-xl border text-xs flex items-center gap-2 ${
                                    reached
                                      ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-200'
                                      : 'bg-[#080A12] border-white/10 text-slate-500'
                                  }`}
                                >
                                  {reached ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                  ) : (
                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                  <span className="truncate font-medium">{st.label}</span>
                                </div>
                              );
                            })}
                          </div>

                          {order.deliveryNotes && (
                            <div className="p-3.5 rounded-xl bg-white/[0.03] border border-white/10 text-xs text-slate-300">
                              <strong className="text-white">Note de suivi de l’agence :</strong>{' '}
                              {order.deliveryNotes}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10">
                            <div className="flex flex-wrap items-center gap-2">
                              {order.accessToken && (
                                <Link
                                  to={`/suivi/${order.accessToken}`}
                                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-xs font-bold text-slate-950 inline-flex items-center gap-1.5"
                                >
                                  <span>Site de test 👍 / 👎 & Choix .fr / .com</span>
                                  <ArrowRight className="w-3.5 h-3.5" />
                                </Link>
                              )}

                              <button
                                type="button"
                                onClick={() =>
                                  setInspectedConfig({
                                    title: order.projectName,
                                    data: order.configSnapshot,
                                  })
                                }
                                className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-cyan-400" />
                                <span>Voir l’aperçu configuré</span>
                              </button>

                              {order.stagingUrl && (
                                <a
                                  href={order.stagingUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-xs text-emerald-200 inline-flex items-center gap-1.5"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                  <span>Ouvrir le lien de préproduction</span>
                                </a>
                              )}

                              {order.paymentStatus !== 'paid' && (
                                <button
                                  type="button"
                                  onClick={() => setPaymentInfoModal(order)}
                                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>Régler par Carte Bancaire</span>
                                </button>
                              )}
                            </div>

                            <label className="px-3.5 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-slate-200 inline-flex items-center gap-1.5 cursor-pointer">
                              <FileUp className="w-3.5 h-3.5 text-indigo-400" />
                              <span>Transmettre un fichier</span>
                              <input
                                type="file"
                                multiple
                                onChange={(e) => handleOrderDocUpload(order.id, e)}
                                className="hidden"
                              />
                            </label>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CONFIGURATIONS SAUVEGARDÉES */}
          {tab === 'configurations' && (
            <div className="space-y-4">
              {configurations.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[#0C0F1A] border border-white/10 text-center space-y-3">
                  <p className="text-sm text-slate-400">
                    Vous n’avez pas encore sauvegardé de configuration.
                  </p>
                  <Link
                    to="/configurateur"
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold"
                  >
                    Créer ma première configuration
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {configurations.map((cfg) => {
                    const typeName =
                      SITE_TYPES.find((t) => t.id === cfg.data.siteType)?.name || cfg.data.siteType;
                    return (
                      <div
                        key={cfg.id}
                        className="p-5 rounded-2xl bg-[#0C0F1A] border border-white/10 flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h3 className="font-display font-bold text-lg text-white">
                                {cfg.name}
                              </h3>
                              <div className="text-xs text-slate-400 mt-0.5">
                                {typeName} • Style {cfg.data.designStyle} •{' '}
                                {cfg.data.pages.length} pages
                              </div>
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${
                                cfg.status === 'ordered'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : cfg.status === 'quoted'
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-white/10 text-slate-300'
                              }`}
                            >
                              {cfg.status === 'ordered'
                                ? 'Commandé'
                                : cfg.status === 'quoted'
                                ? 'Devis demandé'
                                : 'Brouillon'}
                            </span>
                          </div>

                          {/* Color swatches */}
                          <div className="flex items-center justify-between pt-2 border-t border-white/[0.07]">
                            <div className="flex items-center gap-1.5">
                              {[
                                cfg.data.graphics.backgroundColor,
                                cfg.data.graphics.primaryColor,
                                cfg.data.graphics.secondaryColor,
                                cfg.data.graphics.buttonColor,
                              ].map((hex, i) => (
                                <span
                                  key={i}
                                  className="w-4 h-4 rounded-full border border-white/25"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                            <span className="font-mono-tech text-sm font-bold text-indigo-300">
                              {cfg.estimatedTotal.toLocaleString('fr-FR')}{' '}
                              {catalog.settings.currencySymbol} HT
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/[0.07]">
                          {cfg.status !== 'ordered' && (
                            <Link
                              to={`/configurateur?configId=${cfg.id}`}
                              className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Modifier dans le configurateur</span>
                            </Link>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              setInspectedConfig({ title: cfg.name, data: cfg.data })
                            }
                            className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Aperçu</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyActionId === cfg.id}
                            onClick={() => handleDuplicateConfig(cfg)}
                            className="px-3 py-2 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] text-xs text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" />
                            <span>Dupliquer</span>
                          </button>

                          {cfg.status !== 'ordered' && (
                            <button
                              type="button"
                              disabled={busyActionId === cfg.id}
                              onClick={() => handleDeleteConfig(cfg)}
                              className="ml-auto p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                              aria-label="Supprimer la configuration"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: DEVIS DEMANDÉS */}
          {tab === 'quotes' && (
            <div className="space-y-4">
              {quotes.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[#0C0F1A] border border-white/10 text-center text-sm text-slate-400">
                  Aucune demande de devis enregistrée pour le moment.
                </div>
              ) : (
                quotes.map((q) => {
                  const effectivePrice =
                    q.finalPrice !== null && q.finalPrice !== undefined
                      ? q.finalPrice
                      : q.estimatedTotal;

                  return (
                    <div
                      key={q.id}
                      className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/12 space-y-4"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <span className="font-mono-tech text-xs text-indigo-400">
                            {q.reference} • Demandé le{' '}
                            {new Date(q.createdAt).toLocaleDateString('fr-FR')}
                          </span>
                          <h3 className="font-display text-xl font-bold text-white mt-0.5">
                            {q.projectName}
                          </h3>
                        </div>

                        <div className="text-right">
                          <div className="font-mono-tech text-xl font-bold text-white">
                            {effectivePrice.toLocaleString('fr-FR')}{' '}
                            {catalog.settings.currencySymbol} HT
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {q.finalPrice !== null
                              ? 'Tarif chiffré par l’agence'
                              : 'Estimation initiale du configurateur'}
                          </div>
                        </div>
                      </div>

                      {q.adminProposalNote && (
                        <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-400/30 text-xs sm:text-sm text-indigo-100">
                          <strong>Proposition de l’agence :</strong> {q.adminProposalNote}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-3 py-1 rounded-full text-xs font-medium bg-white/[0.06] text-slate-200">
                            Statut :{' '}
                            {q.status === 'pending' && 'En attente d’étude'}
                            {q.status === 'reviewing' && 'En cours de chiffrage'}
                            {q.status === 'sent' && 'Devis prêt à valider'}
                            {q.status === 'accepted' && 'Devis accepté & commandé'}
                            {q.status === 'declined' && 'Refusé'}
                          </span>

                          <button
                            type="button"
                            onClick={() =>
                              setInspectedConfig({
                                title: `${q.reference} — ${q.projectName}`,
                                data: q.configSnapshot,
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs text-white inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Inspecter l’aperçu</span>
                          </button>

                          {q.status !== 'accepted' && q.status !== 'declined' && (
                            <Link
                              to={`/configurateur?configId=${q.configurationId}`}
                              className="px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-xs text-slate-200 inline-flex items-center gap-1.5"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              <span>Ajuster la configuration</span>
                            </Link>
                          )}
                        </div>

                        {q.status !== 'accepted' && q.status !== 'declined' && (
                          <button
                            type="button"
                            disabled={busyActionId === q.id}
                            onClick={() => handleAcceptQuote(q)}
                            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-lg shadow-emerald-600/20 cursor-pointer"
                          >
                            {busyActionId === q.id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <CheckCircle2 className="w-4 h-4" />
                            )}
                            <span>Valider ce devis & Commander</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 4: COMMANDES & PAIEMENT */}
          {tab === 'orders' && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="p-8 rounded-2xl bg-[#0C0F1A] border border-white/10 text-center text-sm text-slate-400">
                  Aucune commande validée pour le moment. Validez un devis dans l’onglet « Devis »
                  pour générer votre commande.
                </div>
              ) : (
                orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
                  >
                    <div className="space-y-1.5">
                      <span className="font-mono-tech text-xs text-indigo-400">
                        Commande {ord.reference}
                      </span>
                      <h3 className="font-display text-lg font-bold text-white">
                        {ord.projectName}
                      </h3>
                      <div className="text-xs text-slate-400">
                        Statut paiement :{' '}
                        <strong className="text-slate-200">
                          {ord.paymentStatus === 'paid' && 'Réglée'}
                          {ord.paymentStatus === 'awaiting_payment' && 'En attente de règlement'}
                          {ord.paymentStatus === 'unconfigured_pending' &&
                            'Enregistrée — Prête pour règlement'}
                          {ord.paymentStatus === 'refunded' && 'Remboursée'}
                        </strong>
                      </div>
                      {ord.paymentStatus !== 'paid' && (
                        <div className="text-[11px] text-indigo-300/90 pt-0.5">
                          Paiement simple en Euros par Carte Bancaire (aucun compte crypto requis)
                        </div>
                      )}
                      {clientProjectTasks.some(task=>task.orderId===ord.id)&&<div className="mt-3 rounded-xl border border-white/10 bg-black/15 p-3"><p className="text-xs font-semibold text-slate-200">Étapes partagées par l’équipe</p><ul className="mt-2 space-y-2">{clientProjectTasks.filter(task=>task.orderId===ord.id).map(task=><li key={task.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs"><span className="text-slate-300">{task.title}{task.description&&<span className="block mt-0.5 text-[11px] text-slate-500">{task.description}</span>}</span><span className="shrink-0 text-slate-400">{task.status==='done'?'Terminée':task.status==='in_progress'?'En cours':'À venir'}{task.dueDate?` · ${new Date(`${task.dueDate}T00:00:00`).toLocaleDateString('fr-FR')}`:''}</span></li>)}</ul></div>}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <span className="font-mono-tech text-xl font-bold text-white mr-2">
                        {ord.amount.toLocaleString('fr-FR')} {catalog.settings.currencySymbol} HT
                      </span>

                      {ord.paymentStatus !== 'paid' && (
                        <button
                          type="button"
                          disabled={busyActionId === ord.id}
                          onClick={() => setPaymentInfoModal(ord)}
                          className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                        >
                          {busyActionId === ord.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <CreditCard className="w-4 h-4" />
                          )}
                          <span>Régler par Carte Bancaire / Options</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB CRM: CONTACTS ET PROSPECTS */}
          {tab === 'crm' && (
            <div className="grid lg:grid-cols-[minmax(280px,360px)_1fr] gap-5 items-start">
              <form id="crm-contact-form" onSubmit={handleCrmSubmit} className="rounded-2xl border border-white/10 bg-[#0C0F1A] p-5 sm:p-6 space-y-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">{editingCrmContact ? 'Modifier un contact' : 'Ajouter un contact'}</h2>
                  <p className="mt-1 text-xs text-slate-500">Ces informations restent privées dans votre espace professionnel.</p>
                </div>
                <label className="block text-xs text-slate-300">Nom complet *<input required minLength={2} maxLength={120} value={crmForm.name} onChange={(e)=>setCrmForm(p=>({...p,name:e.target.value}))} className="mt-1.5 w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2.5 text-sm text-white" /></label>
                <label className="block text-xs text-slate-300">Entreprise<input maxLength={160} value={crmForm.company} onChange={(e)=>setCrmForm(p=>({...p,company:e.target.value}))} className="mt-1.5 w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2.5 text-sm text-white" /></label>
                <label className="block text-xs text-slate-300">E-mail<input type="email" maxLength={254} value={crmForm.email} onChange={(e)=>setCrmForm(p=>({...p,email:e.target.value}))} className="mt-1.5 w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2.5 text-sm text-white" /></label>
                <label className="block text-xs text-slate-300">Téléphone<input type="tel" maxLength={40} value={crmForm.phone} onChange={(e)=>setCrmForm(p=>({...p,phone:e.target.value}))} className="mt-1.5 w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2.5 text-sm text-white" /></label>
                <label className="block text-xs text-slate-300">Statut<select value={crmForm.status} onChange={(e)=>setCrmForm(p=>({...p,status:e.target.value as CrmContactStatus}))} className="mt-1.5 w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2.5 text-sm text-white"><option value="prospect">Prospect</option><option value="client">Client</option><option value="inactive">Inactif</option></select></label>
                <label className="block text-xs text-slate-300">Origine du contact<input maxLength={100} placeholder="Recommandation, site web, salon…" value={crmForm.leadSource} onChange={(e)=>setCrmForm(p=>({...p,leadSource:e.target.value}))} className="mt-1.5 w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2.5 text-sm text-white" /></label>
                <label className="block text-xs text-slate-300">Prochaine relance<input type="date" value={crmForm.nextFollowUp} onChange={(e)=>setCrmForm(p=>({...p,nextFollowUp:e.target.value}))} className="mt-1.5 w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2.5 text-sm text-white" /></label>
                <label className="block text-xs text-slate-300">Notes<textarea maxLength={4000} rows={4} value={crmForm.notes} onChange={(e)=>setCrmForm(p=>({...p,notes:e.target.value}))} className="mt-1.5 w-full rounded-xl bg-[#080A12] border border-white/15 px-3 py-2.5 text-sm text-white resize-y" /></label>
                <div className="flex gap-2"><button disabled={crmSaving} className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 px-4 py-2.5 text-sm font-semibold text-white inline-flex justify-center items-center gap-2">{crmSaving&&<Loader2 className="w-4 h-4 animate-spin"/>}{editingCrmContact?'Enregistrer':'Ajouter le contact'}</button>{editingCrmContact&&<button type="button" onClick={resetCrmForm} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-slate-300">Annuler</button>}</div>
              </form>
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-3"><div><h2 className="font-display text-lg font-bold text-white">Mon carnet de contacts</h2><p className="text-xs text-slate-500">{filteredCrmContacts.length} affiché{filteredCrmContacts.length===1?'':'s'} sur {crmContacts.length} · prospects, clients et contacts inactifs</p></div><button type="button" onClick={()=>void loadCrmContacts()} className="rounded-lg border border-white/10 px-3 py-2 text-xs text-slate-300">Actualiser</button></div>
                <div className="grid sm:grid-cols-[1fr_180px] gap-2"><input type="search" value={crmSearch} onChange={e=>setCrmSearch(e.target.value)} placeholder="Rechercher nom, société, e-mail ou téléphone" aria-label="Rechercher un contact" className="w-full rounded-xl bg-[#080A12] border border-white/10 px-3 py-2.5 text-sm text-white placeholder:text-slate-600"/><select value={crmStatusFilter} onChange={e=>setCrmStatusFilter(e.target.value as 'all'|CrmContactStatus)} aria-label="Filtrer par statut" className="rounded-xl bg-[#080A12] border border-white/10 px-3 py-2.5 text-sm text-white"><option value="all">Tous les statuts</option><option value="prospect">Prospects</option><option value="client">Clients</option><option value="inactive">Inactifs</option></select></div>
                {crmLoading ? <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-indigo-400"/></div> : crmContacts.length===0 ? <div className="rounded-2xl border border-white/10 bg-[#0C0F1A] p-8 text-center"><Users className="mx-auto text-slate-500"/><p className="mt-3 text-sm text-slate-300">Votre carnet est vide.</p><p className="mt-1 text-xs text-slate-500">Ajoutez votre premier contact avec le formulaire.</p></div> : filteredCrmContacts.length===0 ? <div className="rounded-2xl border border-white/10 bg-[#0C0F1A] p-6 text-center text-sm text-slate-400">Aucun contact ne correspond à cette recherche ou à ce statut.</div> : filteredCrmContacts.map(contact=><article key={contact.id} className="rounded-2xl border border-white/10 bg-[#0C0F1A] p-4 sm:p-5"><div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-white truncate">{contact.name}</h3><span className={`rounded-full px-2 py-1 text-[10px] ${contact.status==='client'?'bg-emerald-400/10 text-emerald-200':contact.status==='inactive'?'bg-white/10 text-slate-400':'bg-indigo-400/10 text-indigo-200'}`}>{contact.status==='client'?'Client':contact.status==='inactive'?'Inactif':'Prospect'}</span></div>{contact.company&&<p className="mt-1 text-sm text-slate-400 flex items-center gap-1.5"><Building2 size={14}/>{contact.company}</p>}{(contact.leadSource||contact.nextFollowUp)&&<div className="mt-2 flex flex-wrap gap-3 text-xs">{contact.leadSource&&<span className="text-slate-500">Origine : {contact.leadSource}</span>}{contact.nextFollowUp&&<span className={`inline-flex items-center gap-1 ${contact.nextFollowUp<new Date().toISOString().slice(0,10)?'text-rose-300':'text-amber-200'}`}><Clock size={13}/>Relance : {new Date(`${contact.nextFollowUp}T00:00:00`).toLocaleDateString('fr-FR')}</span>}</div>}<div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">{contact.email&&<span className="inline-flex items-center gap-1"><Mail size={13}/>{contact.email}</span>}{contact.phone&&<span className="inline-flex items-center gap-1"><Phone size={13}/>{contact.phone}</span>}</div>{contact.notes&&<p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-slate-400">{contact.notes}</p>}</div><div className="flex shrink-0 gap-2"><button type="button" onClick={()=>handleCrmEdit(contact)} aria-label={`Modifier ${contact.name}`} className="rounded-lg border border-white/10 p-2 text-slate-300 hover:text-white"><Pencil size={15}/></button><button type="button" onClick={()=>void handleCrmDelete(contact)} aria-label={`Supprimer ${contact.name}`} className="rounded-lg border border-rose-400/20 p-2 text-rose-200 hover:bg-rose-400/10"><Trash2 size={15}/></button></div></div></article>)}
              </section>
            </div>
          )}

          {/* TAB 5: DOCUMENTS ASSOCIÉS */}
          {tab === 'documents' && (
            <div className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
              <h2 className="font-display text-lg font-bold text-white">
                Bibliothèque des fichiers et médias transmis
              </h2>
              {uniqueDocuments.length === 0 ? (
                <p className="text-sm text-slate-400">
                  Aucun document ou photo joint pour l’instant. Vous pouvez en ajouter à l’Étape 6
                  du configurateur ou directement depuis le suivi d’une commande.
                </p>
              ) : (
                <ul className="divide-y divide-white/10">
                  {uniqueDocuments.map((doc) => (
                    <li
                      key={doc.url}
                      className="py-3 flex items-center justify-between gap-4 text-xs sm:text-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-white truncate">{doc.originalName}</div>
                        <div className="text-xs text-slate-400">{doc.sourceLabel}</div>
                      </div>
                      <a
                        href={doc.url}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs text-indigo-300 shrink-0"
                      >
                        Ouvrir / Télécharger
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* TAB 6: HISTORIQUE */}
          {tab === 'history' && (
            <div className="p-6 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4">
              <h2 className="font-display text-lg font-bold text-white">
                Journal chronologique de votre compte
              </h2>
              {history.length === 0 ? (
                <p className="text-sm text-slate-400">Aucune activité récente.</p>
              ) : (
                <ol className="space-y-3">
                  {history.map((h) => (
                    <li
                      key={h.id}
                      className="p-3.5 rounded-xl bg-[#080A12] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                    >
                      <div>
                        <div className="text-sm font-medium text-white">{h.title}</div>
                        {h.details && <div className="text-xs text-slate-400">{h.details}</div>}
                      </div>
                      <span className="font-mono-tech text-[11px] text-slate-500 shrink-0">
                        {new Date(h.createdAt).toLocaleString('fr-FR')}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}

          {/* TAB 7: PROFIL PERSONNEL */}
          {tab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="max-w-xl p-6 rounded-2xl bg-[#0C0F1A] border border-white/10 space-y-4"
            >
              <h2 className="font-display text-lg font-bold text-white">
                Informations personnelles & Sécurité
              </h2>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Adresse e-mail</label>
                <input
                  type="email"
                  disabled
                  value={user.email}
                  className="w-full rounded-xl bg-white/[0.03] border border-white/10 px-3.5 py-2.5 text-sm text-slate-400"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-300 mb-1">Nom complet</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Entreprise</label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-300 mb-1">Téléphone</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 space-y-3">
                <div className="text-xs font-semibold text-slate-300">
                  Modifier votre mot de passe (les autres sessions seront déconnectées)
                </div>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Mot de passe actuel"
                  className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                />
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Nouveau mot de passe (8 caractères min.)"
                  className="w-full rounded-xl bg-[#080A12] border border-white/15 px-3.5 py-2 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Enregistrer mes modifications</span>
              </button>
              <div className="pt-4 mt-2 border-t border-white/10 space-y-2">
                <h3 className="text-sm font-semibold text-white">Confidentialité et données</h3>
                <p className="text-xs leading-relaxed text-slate-400">Téléchargez une copie JSON des données de compte, configurations, devis, commandes, contacts CRM et activités actuellement enregistrées. Les binaires des fichiers téléversés ne sont pas inclus; leurs métadonnées/références peuvent apparaître.</p>
                <button type="button" onClick={() => void handleExportPersonalData()} disabled={exportingData || IS_STATIC_HOST} className="rounded-xl border border-white/15 px-4 py-2.5 text-sm text-slate-200 hover:bg-white/[.05] disabled:opacity-50 inline-flex items-center gap-2">
                  {exportingData ? <Loader2 className="w-4 h-4 animate-spin"/> : <Download className="w-4 h-4"/>}
                  {IS_STATIC_HOST ? 'Export indisponible sur cette version' : 'Télécharger mes données'}
                </button>
              </div>
            </form>
          )}
        </>
      )}

      {/* LIVE PREVIEW INSPECTION MODAL */}
      {inspectedConfig && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex flex-col p-3 sm:p-6"
          onClick={() => setInspectedConfig(null)}
        >
          <div
            className="max-w-6xl w-full mx-auto flex-1 flex flex-col bg-[#0A0D16] border border-white/15 rounded-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <h3 className="font-display font-bold text-sm sm:text-base text-white truncate">
                Aperçu : {inspectedConfig.title}
              </h3>
              <button
                type="button"
                onClick={() => setInspectedConfig(null)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs text-white flex items-center gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
                Fermer
              </button>
            </div>
            <div className="flex-1 overflow-hidden p-2 sm:p-4">
              <LiveSitePreview config={inspectedConfig.data} designs={catalog.designs} />
            </div>
          </div>
        </div>
      )}

      {/* MULTI-RAIL TRANSPARENT SETTLEMENT MODAL (CARD PRIMARY -> KRAKEN + OPTIONAL SEPA / CRYPTO) */}
      {paymentInfoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPaymentInfoModal(null)}
        >
          <div
            className="max-w-xl w-full rounded-2xl bg-[#0E121F] border border-white/15 p-6 sm:p-7 space-y-5 shadow-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-2 text-xs font-mono-tech text-indigo-300 mb-1">
                  <CreditCard className="w-4 h-4" />
                  <span>Règlement sécurisé • {paymentInfoModal.reference}</span>
                </div>
                <h3 className="font-display font-bold text-xl text-white">
                  Régler votre commande ({paymentInfoModal.amount.toLocaleString('fr-FR')}{' '}
                  {catalog.settings.currencySymbol} HT)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPaymentInfoModal(null)}
                className="p-1.5 rounded-lg bg-white/5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {catalog.settings.paymentInstructionsNote && (
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {catalog.settings.paymentInstructionsNote}
              </p>
            )}

            {/* 1. CARTE BANCAIRE / APPLE PAY (PRIMARY — NO CRYPTO NEEDED BY CLIENT) */}
            <div className="p-4 sm:p-5 rounded-2xl bg-indigo-500/10 border border-indigo-400/30 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display font-bold text-sm sm:text-base text-white">
                  <CreditCard className="w-4 h-4 text-indigo-300" />
                  <span>
                    {catalog.settings.paymentCardProviderLabel ||
                      'Carte Bancaire (Visa, Mastercard, Apple Pay)'}
                  </span>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/25 text-indigo-100">
                  Moyen principal • En Euros (€)
                </span>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Payez normalement avec votre carte bancaire habituelle en Euros.{' '}
                <strong className="text-white">
                  Aucun compte ni portefeuille crypto n’est nécessaire.
                </strong>
              </p>

              {Boolean(
                paymentInfoModal.paymentLinkUrl?.trim() ||
                  catalog.cardGatewayReady ||
                  catalog.stripeStatus.configured ||
                  catalog.settings.paymentCardCheckoutUrl?.trim()
              ) ? (
                <button
                  type="button"
                  disabled={busyActionId === paymentInfoModal.id}
                  onClick={() => handlePayOrder(paymentInfoModal)}
                  className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {busyActionId === paymentInfoModal.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CreditCard className="w-4 h-4" />
                  )}
                  <span>
                    Payer {paymentInfoModal.amount.toLocaleString('fr-FR')}{' '}
                    {catalog.settings.currencySymbol} HT par Carte Bancaire
                  </span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              ) : (
                <div className="p-3.5 rounded-xl bg-[#080A12] border border-white/10 space-y-2.5 text-xs text-slate-300">
                  <p className="leading-relaxed">
                    Votre commande <strong>{paymentInfoModal.reference}</strong> est bien
                    enregistrée. Conformément à notre politique de sécurité, aucun paiement fictif
                    n’est simulé : votre lien de paiement par Carte Bancaire sécurisé vous est
                    transmis sur <strong>{user.email}</strong> dès vérification finale.
                  </p>
                  <a
                    href={`mailto:${catalog.settings.contactEmail}?subject=${encodeURIComponent(
                      `Lien de paiement Carte Bancaire — Commande ${paymentInfoModal.reference}`
                    )}&body=${encodeURIComponent(
                      `Bonjour,\n\nJe souhaite recevoir mon lien de règlement sécurisé par Carte Bancaire pour la commande ${paymentInfoModal.reference} (${paymentInfoModal.projectName} — ${paymentInfoModal.amount} € HT).\n\nMerci !`
                    )}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs transition-colors"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Demander mon lien Carte Bancaire immédiat</span>
                  </a>
                </div>
              )}
            </div>

            {/* 2. OPTIONAL SEPA EUR TRANSFER (SHOWN WHEN CONFIGURED BY OWNER) */}
            {catalog.settings.paymentSepaIban?.trim() && (
              <div className="p-4 rounded-2xl bg-[#080A12] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-sm text-white">
                    Option : Virement bancaire SEPA (Euros)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(catalog.settings.paymentSepaIban || '');
                      showToast('IBAN copié dans le presse-papiers.', 'success');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copier l’IBAN</span>
                  </button>
                </div>
                <div className="text-xs text-slate-300 space-y-1 font-mono-tech">
                  {catalog.settings.paymentSepaBeneficiary && (
                    <div>Titulaire : {catalog.settings.paymentSepaBeneficiary}</div>
                  )}
                  <div>IBAN : {catalog.settings.paymentSepaIban}</div>
                  {catalog.settings.paymentSepaBic && (
                    <div>BIC : {catalog.settings.paymentSepaBic}</div>
                  )}
                  <div className="text-indigo-300">
                    Libellé à indiquer : {paymentInfoModal.reference}
                  </div>
                </div>
              </div>
            )}

            {/* 3. OPTIONAL CRYPTO DEPOSIT (SECONDARY — ONLY IF CLIENT PREFERS CRYPTO) */}
            {catalog.settings.paymentCryptoEnabled !== false &&
              catalog.settings.paymentCryptoAddress?.trim() && (
                <div className="p-4 rounded-2xl bg-[#080A12] border border-white/10 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-display font-bold text-sm text-white">
                      Option secondaire : Règlement en Crypto-actifs (facultatif)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(catalog.settings.paymentCryptoAddress || '');
                        showToast('Adresse crypto copiée dans le presse-papiers.', 'success');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[11px] text-indigo-300 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copier l’adresse</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Uniquement si vous préférez régler directement en crypto-actifs plutôt que par
                    Carte Bancaire :
                  </p>
                  <div className="text-xs text-slate-200 space-y-1">
                    {catalog.settings.paymentCryptoAsset && (
                      <div>
                        <span className="text-slate-400">Actifs acceptés :</span>{' '}
                        <strong>{catalog.settings.paymentCryptoAsset}</strong>
                      </div>
                    )}
                    {catalog.settings.paymentCryptoNetwork && (
                      <div>
                        <span className="text-slate-400">Réseau :</span>{' '}
                        <strong>{catalog.settings.paymentCryptoNetwork}</strong>
                      </div>
                    )}
                    <div className="p-2.5 rounded-xl bg-black/40 border border-white/10 font-mono-tech text-[11px] text-indigo-200 break-all">
                      {catalog.settings.paymentCryptoAddress}
                    </div>
                  </div>
                </div>
              )}

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setPaymentInfoModal(null)}
                className="px-5 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] text-white text-xs font-semibold cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
