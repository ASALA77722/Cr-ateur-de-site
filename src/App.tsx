import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { PlatformProvider } from './context/PlatformContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';

const ConfiguratorPage = lazy(() =>
  import('./pages/ConfiguratorPage').then((m) => ({ default: m.ConfiguratorPage }))
);
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({ default: m.AuthPage }))
);
const ClientPortalPage = lazy(() =>
  import('./pages/ClientPortalPage').then((m) => ({ default: m.ClientPortalPage }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);
const DemoSitePage = lazy(() =>
  import('./pages/DemoSitePage').then((m) => ({ default: m.DemoSitePage }))
);
const ProjectTrackingPage = lazy(() =>
  import('./pages/ProjectTrackingPage').then((m) => ({ default: m.ProjectTrackingPage }))
);
const FeaturesPage = lazy(() => import('./pages/PlatformPages').then((m) => ({ default: m.FeaturesPage })));
const PricingPage = lazy(() => import('./pages/PlatformPages').then((m) => ({ default: m.PricingPage })));

const ScrollManager: React.FC = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [pathname, hash]);
  return null;
};

const PageLoader: React.FC = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
  </div>
);

const StaticServiceNotice: React.FC = () => (
  <section className="min-h-[60vh] px-5 py-16 flex items-center justify-center">
    <div className="max-w-xl w-full rounded-3xl border border-amber-300/20 bg-amber-300/[.05] p-7 sm:p-10 text-center">
      <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white">Espace professionnel non activé sur cette version</h1>
      <p className="mt-4 text-sm sm:text-base leading-relaxed text-slate-300">Cette publication GitHub Pages est une version statique. Elle ne fournit pas de comptes serveur, de suivi de commande ni d’administration sécurisée. N’entrez pas de mot de passe ici.</p>
      <div className="mt-7 flex flex-col sm:flex-row justify-center gap-3">
        <Link to="/configurateur" className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-slate-950">Découvrir le configurateur</Link>
        <Link to="/" className="rounded-xl border border-white/15 px-5 py-3 text-sm text-white">Retour à l’accueil</Link>
      </div>
    </div>
  </section>
);

const AppLayout: React.FC = () => {
  const location = useLocation();
  const isStudioConfigurator = location.pathname.startsWith('/configurateur');
  const isDemoRoute = location.pathname.startsWith('/demo/');

  return (
    <div className="min-h-dvh flex flex-col bg-[#07080D] text-[#F4F6FB]">
      <ScrollManager />
      {!isDemoRoute && <Navbar />}
      {import.meta.env.VITE_STATIC_HOST === 'true' && !isDemoRoute && (
        <aside role="status" className="border-b border-amber-300/20 bg-amber-300/[.07] px-4 py-2.5 text-center text-xs leading-relaxed text-amber-100/90">
          Version de démonstration statique : les données restent dans ce navigateur et ne sont pas synchronisées. N’y saisissez pas d’informations confidentielles ou réelles de clients.
        </aside>
      )}
      <main className="flex-1">
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/fonctionnalites" element={<FeaturesPage />} />
            <Route path="/tarifs" element={<PricingPage />} />
            <Route path="/solutions/:sector" element={<PricingPage />} />
            <Route path="/configurateur" element={<ConfiguratorPage />} />
            <Route path="/demo/:slug" element={<DemoSitePage />} />
            <Route path="/suivi/:token" element={import.meta.env.VITE_STATIC_HOST === 'true' ? <StaticServiceNotice /> : <ProjectTrackingPage />} />
            <Route path="/connexion" element={import.meta.env.VITE_STATIC_HOST === 'true' ? <StaticServiceNotice /> : <AuthPage />} />
            <Route path="/inscription" element={import.meta.env.VITE_STATIC_HOST === 'true' ? <StaticServiceNotice /> : <AuthPage />} />
            <Route path="/espace-client" element={import.meta.env.VITE_STATIC_HOST === 'true' ? <StaticServiceNotice /> : <ClientPortalPage />} />
            <Route path="/admin" element={import.meta.env.VITE_STATIC_HOST === 'true' ? <StaticServiceNotice /> : <AdminPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </main>
      {!isStudioConfigurator && !isDemoRoute && <Footer />}
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <PlatformProvider>
        <AppLayout />
      </PlatformProvider>
    </BrowserRouter>
  );
};

export default App;
