import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_DESIGN_TEMPLATES,
  DEFAULT_FAQ_ITEMS,
  DEFAULT_FEATURES_CATALOG,
  DEFAULT_PRICING_TIERS,
  DEFAULT_SHOWCASE_PROJECTS,
  DEFAULT_SITE_SETTINGS,
} from '../../shared/defaults';
import type { PublicCatalogPayload, UserProfile } from '../../shared/types';
import { apiRequest } from '../lib/api';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface PlatformContextValue {
  catalog: PublicCatalogPayload;
  user: UserProfile | null;
  loading: boolean;
  refreshCatalog: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  logout: () => Promise<void>;
  showToast: (message: string, type?: ToastMessage['type']) => void;
}

const initialCatalog: PublicCatalogPayload = {
  settings: DEFAULT_SITE_SETTINGS,
  pricingTiers: DEFAULT_PRICING_TIERS,
  features: DEFAULT_FEATURES_CATALOG,
  designs: DEFAULT_DESIGN_TEMPLATES,
  faqs: DEFAULT_FAQ_ITEMS,
  showcase: DEFAULT_SHOWCASE_PROJECTS,
  stripeStatus: {
    configured: false,
    publishableKey: null,
    mode: 'unconfigured',
  },
  adminInitialized: false,
};

const PlatformContext = createContext<PlatformContextValue | undefined>(undefined);

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [catalog, setCatalog] = useState<PublicCatalogPayload>(initialCatalog);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const data = await apiRequest<PublicCatalogPayload>('/api/catalog');
      setCatalog(data);
    } catch (err) {
      console.error('Erreur chargement catalogue:', err);
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: UserProfile | null; adminInitialized: boolean }>(
        '/api/auth/me'
      );
      setUser(data.user);
      setCatalog((prev) => ({ ...prev, adminInitialized: data.adminInitialized }));
    } catch {
      setUser(null);
    }
  }, []);

  useEffect(() => {
    Promise.all([refreshCatalog(), refreshAuth()]).finally(() => {
      setLoading(false);
    });
  }, [refreshCatalog, refreshAuth]);

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
      setUser(null);
      showToast('Vous êtes déconnecté.', 'info');
    } catch {
      setUser(null);
    }
  }, [showToast]);

  return (
    <PlatformContext.Provider
      value={{
        catalog,
        user,
        loading,
        refreshCatalog,
        refreshAuth,
        setUser,
        logout,
        showToast,
      }}
    >
      {children}

      {/* Global Toast Stack */}
      <div
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-5 right-4 left-4 sm:left-auto sm:w-96 z-[100] flex flex-col gap-2 pointer-events-none safe-bottom"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 px-4 py-3.5 rounded-xl shadow-2xl border backdrop-blur-xl transition-all bg-[#111524]/95 border-white/12 text-sm text-slate-100"
          >
            {toast.type === 'success' && (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            )}
            {toast.type === 'error' && (
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            )}
            {toast.type === 'info' && (
              <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
            )}
            <span className="flex-1 leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="text-slate-400 hover:text-white transition-colors p-0.5"
              aria-label="Fermer la notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </PlatformContext.Provider>
  );
};

export function usePlatform(): PlatformContextValue {
  const ctx = useContext(PlatformContext);
  if (!ctx) {
    throw new Error('usePlatform doit être utilisé à l’intérieur de PlatformProvider');
  }
  return ctx;
}
