import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  CloudRain,
  Download,
  Droplets,
  MapPin,
  Wind,
} from 'lucide-react';
import type { Observation, ObservationType } from '../../domain/types';
import { prefetchRtMapTiles } from '../../services/mapTileCache';
import { NeuButton, NeuCard, NeuTabBar } from '../neu';

export type MapFilter = 'semua' | ObservationType;

const TYPE_META: Record<
  ObservationType,
  { label: string; header: string; color: string; stroke: string }
> = {
  air_got: {
    label: 'Air got',
    header: 'PENGAMATAN AIR GOT',
    color: '#1D4ED8',
    stroke: '#FFFFFF',
  },
  air_hujan: {
    label: 'Air hujan',
    header: 'PENGAMATAN AIR HUJAN',
    color: '#0F6B53',
    stroke: '#FFFFFF',
  },
  udara_pm25: {
    label: 'Udara (PM2.5)',
    header: 'PENGAMATAN UDARA (PM2.5)',
    color: '#B45309',
    stroke: '#FFFFFF',
  },
};

export interface FindingsMapProps {
  observations: Observation[];
  initialSelectedId?: string;
  compact?: boolean;
}

export function FindingsMap({
  observations,
  initialSelectedId,
  compact = false,
}: FindingsMapProps) {
  const [filter, setFilter] = useState<MapFilter>('semua');
  const [selectedId, setSelectedId] = useState<string | undefined>(
    initialSelectedId
  );
  const [cachingTiles, setCachingTiles] = useState(false);
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'semua') return observations;
    return observations.filter((o) => o.jenis === filter);
  }, [observations, filter]);

  const selected = useMemo(() => {
    if (filtered.length === 0) return null;
    return filtered.find((o) => o.id === selectedId) ?? filtered[0];
  }, [filtered, selectedId]);

  useEffect(() => {
    if (initialSelectedId) {
      setSelectedId(initialSelectedId);
    }
  }, [initialSelectedId]);

  // Inisialisasi peta Leaflet sekali
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [-7.796, 110.37],
      zoom: 16,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  // Perbarui marker saat filter atau pilihan berubah
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    for (const obs of filtered) {
      const meta = TYPE_META[obs.jenis];
      const isSelected = selected?.id === obs.id;
      const marker = L.circleMarker([obs.lat, obs.lng], {
        radius: isSelected ? 12 : 8,
        fillColor: meta.color,
        color: isSelected ? '#1F2D27' : meta.stroke,
        weight: isSelected ? 3 : 2,
        opacity: 1,
        fillOpacity: 0.9,
      });

      marker.bindTooltip(
        `${meta.label} · ${obs.rt}: ${obs.jumlah_partikel} partikel`,
        { direction: 'top' }
      );
      marker.on('click', () => {
        setSelectedId(obs.id);
      });
      marker.addTo(group);
    }

    if (selected) {
      map.setView([selected.lat, selected.lng], map.getZoom(), {
        animate: false,
      });
    }
  }, [filtered, selected]);

  const handleSaveOfflineMap = async () => {
    setCachingTiles(true);
    setCacheMessage(null);
    try {
      const centerLat = selected?.lat ?? -7.796;
      const centerLng = selected?.lng ?? 110.37;
      const res = await prefetchRtMapTiles(centerLat, centerLng, [15, 16]);
      setCacheMessage(
        res.cached > 0
          ? `${res.cached} dari ${res.total} tile peta area RT disimpan untuk mode offline.`
          : 'Tidak dapat mengunduh tile (periksa koneksi internet).'
      );
    } finally {
      setCachingTiles(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Disclaimer Wajib Permanen */}
      <div
        role="note"
        className="rounded-2xl bg-[#F2B33D]/35 border border-[#F2B33D] px-4 py-2.5 flex items-center gap-2.5 text-xs sm:text-sm font-bold text-[#1F2D27]"
      >
        <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span>
          Hasil indikatif, bukan pengukuran laboratorium. Data dikumpulkan warga
          untuk pemantauan awal tingkat RT.
        </span>
      </div>

      {/* Filter Kategori */}
      <NeuTabBar
        ariaLabel="Filter jenis temuan peta"
        activeId={filter}
        onChange={setFilter}
        items={[
          { id: 'semua', label: 'Semua' },
          {
            id: 'air_got',
            label: 'Air got',
            icon: <Droplets className="w-4 h-4" aria-hidden="true" />,
          },
          {
            id: 'air_hujan',
            label: 'Air hujan',
            icon: <CloudRain className="w-4 h-4" aria-hidden="true" />,
          },
          {
            id: 'udara_pm25',
            label: 'Udara',
            icon: <Wind className="w-4 h-4" aria-hidden="true" />,
          },
        ]}
      />

      <div
        className={
          compact
            ? 'space-y-4'
            : 'grid grid-cols-1 lg:grid-cols-5 gap-4 items-start'
        }
      >
        {/* Peta Leaflet di dalam Kartu Inset Membulat */}
        <div className={compact ? 'space-y-3' : 'lg:col-span-3 space-y-3'}>
          <NeuCard variant="inset" padding="sm" className="rounded-3xl">
            <div
              ref={mapContainerRef}
              aria-label="Peta temuan mikroplastik area RT"
              className="w-full h-72 sm:h-80 rounded-2xl overflow-hidden z-0"
            />
          </NeuCard>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-bold text-[#1F2D27]">
              {(['air_got', 'air_hujan', 'udara_pm25'] as const).map((k) => (
                <span key={k} className="inline-flex items-center gap-1.5">
                  <span
                    className="w-3 h-3 rounded-full inline-block border border-[#1F2D27]/30"
                    style={{ backgroundColor: TYPE_META[k].color }}
                    aria-hidden="true"
                  />
                  {TYPE_META[k].label}
                </span>
              ))}
            </div>

            <NeuButton
              variant="secondary"
              disabled={cachingTiles}
              onClick={() => void handleSaveOfflineMap()}
              className="text-xs px-3.5 py-2"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>
                {cachingTiles ? 'Menyimpan peta...' : 'Simpan peta offline'}
              </span>
            </NeuButton>
          </div>

          {cacheMessage && (
            <p role="status" className="text-xs font-semibold text-[#0F6B53]">
              {cacheMessage}
            </p>
          )}
        </div>

        {/* Panel Detail Titik & Daftar Titik */}
        <div className={compact ? 'space-y-4' : 'lg:col-span-2 space-y-4'}>
          {selected ? (
            <NeuCard variant="raised" padding="md" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F6B53]">
                  {TYPE_META[selected.jenis].header}
                </span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#D7E1DB] text-[#1F2D27]">
                  {selected.rt}
                </span>
              </div>

              <h3 className="text-lg font-extrabold text-[#1F2D27] leading-snug">
                {selected.jenis === 'udara_pm25' && selected.pm25 !== undefined
                  ? `PM2.5: ${selected.pm25} µg/m³ · ${selected.jumlah_partikel} partikel`
                  : `${selected.jumlah_partikel} partikel terlihat (dominan ${selected.dominasi})`}
              </h3>

              <div className="text-xs text-[#4F6158] space-y-1">
                <p className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0F6B53]" aria-hidden="true" />
                  <span>
                    Lokasi: {selected.lokasi_catatan ?? selected.rt} (
                    {selected.lat.toFixed(4)}, {selected.lng.toFixed(4)})
                  </span>
                </p>
                <p>Tanggal: {selected.tanggal}</p>
                <p>
                  Status:{' '}
                  <strong className="text-[#1F2D27]">
                    {selected.status === 'verified'
                      ? 'Terverifikasi'
                      : 'Menunggu verifikasi'}
                  </strong>
                </p>
              </div>

              <div className="rounded-xl neu-inset-sm p-2.5 text-[11px] font-semibold text-[#4F6158]">
                Hasil indikatif, bukan pengukuran laboratorium. Identifikasi
                jenis polimer memerlukan laboratorium.
              </div>
            </NeuCard>
          ) : (
            <NeuCard variant="inset" padding="md">
              <p className="text-sm text-[#4F6158]">
                Belum ada titik temuan pada filter ini.
              </p>
            </NeuCard>
          )}

          {/* Daftar Titik */}
          <NeuCard variant="raised" padding="md" className="space-y-2.5">
            <h3 className="text-sm font-extrabold text-[#1F2D27]">
              Daftar titik ({filtered.length})
            </h3>
            <ul className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {filtered.map((obs) => {
                const isSelected = selected?.id === obs.id;
                const meta = TYPE_META[obs.jenis];
                return (
                  <li key={obs.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(obs.id)}
                      aria-pressed={isSelected}
                      className={[
                        'w-full min-h-[48px] text-left rounded-2xl px-3.5 py-2.5 transition-all duration-150',
                        isSelected
                          ? 'neu-inset-sm bg-[#D7E1DB] border-2 border-[#0F6B53]'
                          : 'neu-raised-sm border-2 border-transparent hover:bg-[#D7E1DB]/40',
                      ].join(' ')}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[#1F2D27]">
                          {meta.label} · {obs.rt}
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: meta.color }}
                          aria-hidden="true"
                        />
                      </div>
                      <p className="text-xs text-[#4F6158] mt-0.5 truncate">
                        {obs.jenis === 'udara_pm25' && obs.pm25 !== undefined
                          ? `PM2.5 ${obs.pm25} µg/m³ · ${obs.jumlah_partikel} partikel`
                          : `${obs.jumlah_partikel} partikel terlihat (${obs.dominasi})`}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </NeuCard>
        </div>
      </div>
    </div>
  );
}
