import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import Layout from './components/Layout';
import { ToastProvider } from './components/ui';
import Dashboard from './pages/Dashboard';
import Builder from './pages/Builder';
import Patients from './pages/Patients';
import PatientDetail from './pages/PatientDetail';
import Templates from './pages/Templates';
import Stock from './pages/Stock';
import Admin from './pages/Admin';
import Booking from './pages/Booking';
import Appointments from './pages/Appointments';
import Help from './pages/Help';
import Guide from './pages/Guide';
import Masters from './pages/Masters';
import Reports from './pages/Reports';
import Analytics from './pages/Analytics';
import Bills from './pages/Bills';
import Bill from './pages/Bill';
import SettingsPage from './pages/Settings';
import Desk from './pages/Desk';
import { seedIfNeeded } from './lib/db';
import { initUpdates } from './lib/pwa';
import { captureRef } from './lib/referral';
import ErrorBoundary from './components/ErrorBoundary';

captureRef();
initUpdates();
try { navigator.storage?.persist?.(); } catch { /* ignore */ }

function Boot() {
  const [ready, setReady] = React.useState(false);
  // the reception desk screen holds no MedScript data, so it does not set up the library
  React.useEffect(() => { if (window.location.hash.startsWith('#/desk')) { setReady(true); return; } seedIfNeeded().finally(() => setReady(true)); }, []);
  if (!ready) return <div className="flex h-full items-center justify-center text-slate-500">Loading MedScript…</div>;
  return (
    <HashRouter>
      <Routes>
        <Route path="desk" element={<Desk />} />
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="new" element={<Builder />} />
          <Route path="rx/:id" element={<Builder />} />
          <Route path="patients" element={<Patients />} />
          <Route path="patients/:id" element={<PatientDetail />} />
          <Route path="templates" element={<Templates />} />
          <Route path="bills" element={<Bills />} />
          <Route path="bill/:id" element={<Bill />} />
          <Route path="masters" element={<Masters />} />
          <Route path="appointments" element={<Appointments />} />
          <Route path="booking" element={<Booking />} />
          <Route path="help" element={<Help />} />
          <Route path="guide" element={<Guide />} />
          <Route path="reports" element={<Reports />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="stock" element={<Stock />} />
          <Route path="admin" element={<Admin />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Dashboard />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><ErrorBoundary><ToastProvider><Boot /></ToastProvider></ErrorBoundary></React.StrictMode>
);
