import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { RoleGuard } from './components/layout/RoleGuard';
import { LoginPage } from './pages/LoginPage';
import { BerandaWargaPage } from './pages/warga/BerandaWargaPage';
import { KirimBuktiPage } from './pages/warga/KirimBuktiPage';

// Code splitting (S3): rute berat (Leaflet, Recharts, jsPDF, Kader, Design System) dimuat sesuai kebutuhan
const AmatiPage = lazy(() =>
  import('./pages/warga/AmatiPage').then((m) => ({ default: m.AmatiPage }))
);
const PeringkatPage = lazy(() =>
  import('./pages/warga/PeringkatPage').then((m) => ({
    default: m.PeringkatPage,
  }))
);
const KaderVerifikasiPage = lazy(() =>
  import('./pages/kader/KaderVerifikasiPage').then((m) => ({
    default: m.KaderVerifikasiPage,
  }))
);
const KaderDaftarKkPage = lazy(() =>
  import('./pages/kader/KaderDaftarKkPage').then((m) => ({
    default: m.KaderDaftarKkPage,
  }))
);
const KaderArisanPage = lazy(() =>
  import('./pages/kader/KaderArisanPage').then((m) => ({
    default: m.KaderArisanPage,
  }))
);
const KaderSampelPage = lazy(() =>
  import('./pages/kader/KaderSampelPage').then((m) => ({
    default: m.KaderSampelPage,
  }))
);
const KoordinatorDasborPage = lazy(() =>
  import('./pages/koordinator/KoordinatorDasborPage').then((m) => ({
    default: m.KoordinatorDasborPage,
  }))
);
const KoordinatorPetaPage = lazy(() =>
  import('./pages/koordinator/KoordinatorPetaPage').then((m) => ({
    default: m.KoordinatorPetaPage,
  }))
);
const InstallAppPage = lazy(() =>
  import('./pages/InstallAppPage').then((m) => ({ default: m.InstallAppPage }))
);
const DesignSystemPage = lazy(() =>
  import('./pages/DesignSystemPage').then((m) => ({
    default: m.DesignSystemPage,
  }))
);

function RouteFallback() {
  return (
    <div
      role="status"
      className="rounded-3xl neu-raised p-6 text-center text-sm font-bold text-[#4F6158]"
    >
      Memuat halaman...
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/masuk" element={<LoginPage />} />
          <Route element={<AppShell />}>
            <Route
              path="/"
              element={
                <RoleGuard allowedRoles={['warga']}>
                  <BerandaWargaPage />
                </RoleGuard>
              }
            />
            <Route
              path="/bukti"
              element={
                <RoleGuard allowedRoles={['warga']}>
                  <KirimBuktiPage />
                </RoleGuard>
              }
            />
            <Route
              path="/amati"
              element={
                <RoleGuard allowedRoles={['warga']}>
                  <AmatiPage />
                </RoleGuard>
              }
            />
            <Route
              path="/peringkat"
              element={
                <RoleGuard allowedRoles={['warga']}>
                  <PeringkatPage />
                </RoleGuard>
              }
            />

            <Route
              path="/kader"
              element={
                <RoleGuard allowedRoles={['kader']}>
                  <KaderVerifikasiPage />
                </RoleGuard>
              }
            />
            <Route
              path="/kader/kk"
              element={
                <RoleGuard allowedRoles={['kader']}>
                  <KaderDaftarKkPage />
                </RoleGuard>
              }
            />
            <Route
              path="/kader/arisan"
              element={
                <RoleGuard allowedRoles={['kader']}>
                  <KaderArisanPage />
                </RoleGuard>
              }
            />
            <Route
              path="/kader/sampel"
              element={
                <RoleGuard allowedRoles={['kader']}>
                  <KaderSampelPage />
                </RoleGuard>
              }
            />

            <Route
              path="/koordinator"
              element={
                <RoleGuard allowedRoles={['koordinator']}>
                  <KoordinatorDasborPage />
                </RoleGuard>
              }
            />
            <Route
              path="/koordinator/peta"
              element={
                <RoleGuard allowedRoles={['koordinator']}>
                  <KoordinatorPetaPage />
                </RoleGuard>
              }
            />

            <Route path="/pasang" element={<InstallAppPage />} />
            <Route path="/design-system" element={<DesignSystemPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}

export default App;
