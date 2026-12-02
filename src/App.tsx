import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { DesignSystemPage } from './pages/DesignSystemPage';
import { InstallAppPage } from './pages/InstallAppPage';
import { AmatiPage } from './pages/warga/AmatiPage';
import { BerandaWargaPage } from './pages/warga/BerandaWargaPage';
import { KirimBuktiPage } from './pages/warga/KirimBuktiPage';
import { PeringkatPage } from './pages/warga/PeringkatPage';
import { KaderArisanPage } from './pages/kader/KaderArisanPage';
import { KaderDaftarKkPage } from './pages/kader/KaderDaftarKkPage';
import { KaderSampelPage } from './pages/kader/KaderSampelPage';
import { KaderVerifikasiPage } from './pages/kader/KaderVerifikasiPage';
import { KoordinatorDasborPage } from './pages/koordinator/KoordinatorDasborPage';
import { KoordinatorPetaPage } from './pages/koordinator/KoordinatorPetaPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route path="/" element={<BerandaWargaPage />} />
          <Route path="/bukti" element={<KirimBuktiPage />} />
          <Route path="/amati" element={<AmatiPage />} />
          <Route path="/peringkat" element={<PeringkatPage />} />

          <Route path="/kader" element={<KaderVerifikasiPage />} />
          <Route path="/kader/kk" element={<KaderDaftarKkPage />} />
          <Route path="/kader/arisan" element={<KaderArisanPage />} />
          <Route path="/kader/sampel" element={<KaderSampelPage />} />

          <Route path="/koordinator" element={<KoordinatorDasborPage />} />
          <Route path="/koordinator/peta" element={<KoordinatorPetaPage />} />

          <Route path="/pasang" element={<InstallAppPage />} />
          <Route path="/design-system" element={<DesignSystemPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
