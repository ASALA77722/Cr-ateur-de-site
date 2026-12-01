import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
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
            <Route path="/suivi/:token" element={<ProjectTrackingPage />} />
            <Route path="/connexion" element={<AuthPage />} />
            <Route path="/inscription" element={<AuthPage />} />
            <Route path="/espace-client" element={<ClientPortalPage />} />
            <Route path="/admin" element={<AdminPage />} />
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
