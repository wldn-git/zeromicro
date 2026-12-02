import { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { FindingsMap } from '../../components/map/FindingsMap';
import { NeuCard } from '../../components/neu';
import type { Observation } from '../../domain/types';
import { getRepositories } from '../../repositories';
import { useAuthStore } from '../../stores/useAuthStore';

export function KoordinatorPetaPage() {
  const { rw } = useAuthStore();
  const [observations, setObservations] = useState<Observation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      const repos = getRepositories();
      const list = await repos.observations.list();
      if (active) {
        setObservations(list);
        setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-5 pb-8">
      <NeuCard variant="raised" padding="md" className="space-y-1">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D7E1DB] text-[#0F6B53] text-xs font-bold">
          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Mode Baca Saja (Read-Only) · {rw}</span>
        </div>
        <h1 className="text-2xl font-extrabold text-[#1F2D27]">
          Peta Temuan Gabungan Lintas RT
        </h1>
        <p className="text-sm text-[#4F6158]">
          Sebaran seluruh pengamatan air got, air hujan, dan udara PM2.5 dari
          warga dan kader.
        </p>
      </NeuCard>

      {loading ? (
        <NeuCard variant="raised" className="h-64 animate-pulse">
          <span className="sr-only">Memuat peta temuan gabungan...</span>
        </NeuCard>
      ) : (
        <FindingsMap observations={observations} />
      )}
    </div>
  );
}
