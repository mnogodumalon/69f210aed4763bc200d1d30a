import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import RestaurantsPage from '@/pages/RestaurantsPage';
import GerichtePage from '@/pages/GerichtePage';
import BestellrundenPage from '@/pages/BestellrundenPage';
import EinzelbestellungenPage from '@/pages/EinzelbestellungenPage';
import PublicFormRestaurants from '@/pages/public/PublicForm_Restaurants';
import PublicFormGerichte from '@/pages/public/PublicForm_Gerichte';
import PublicFormBestellrunden from '@/pages/public/PublicForm_Bestellrunden';
import PublicFormEinzelbestellungen from '@/pages/public/PublicForm_Einzelbestellungen';
// <public:imports>
// </public:imports>
// <custom:imports>
const BestellrundeStartenPage = lazy(() => import('@/pages/intents/BestellrundeStartenPage'));
const BestellungAbschliessenPage = lazy(() => import('@/pages/intents/BestellungAbschliessenPage'));
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/69f2101abf324885c42e987f" element={<PublicFormRestaurants />} />
              <Route path="public/69f21049513926025f2ef8be" element={<PublicFormGerichte />} />
              <Route path="public/69f2104ab9ec29b4fddc389d" element={<PublicFormBestellrunden />} />
              <Route path="public/69f2104b4afe884ba393f844" element={<PublicFormEinzelbestellungen />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="restaurants" element={<RestaurantsPage />} />
                <Route path="gerichte" element={<GerichtePage />} />
                <Route path="bestellrunden" element={<BestellrundenPage />} />
                <Route path="einzelbestellungen" element={<EinzelbestellungenPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                <Route path="intents/bestellrunde-starten" element={<Suspense fallback={null}><BestellrundeStartenPage /></Suspense>} />
                <Route path="intents/bestellung-abschliessen" element={<Suspense fallback={null}><BestellungAbschliessenPage /></Suspense>} />
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
