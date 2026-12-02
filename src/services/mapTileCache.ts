const TILE_CACHE_NAME = 'osm-rt-tiles';

function latLngToTile(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const latRad = (lat * Math.PI) / 180;
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n
  );
  return { x, y };
}

/**
 * Menyimpan tile peta OpenStreetMap di sekitar koordinat pusat RT ke Cache Storage
 * agar peta tetap tampil saat perangkat offline.
 */
export async function prefetchRtMapTiles(
  centerLat: number,
  centerLng: number,
  zooms: number[] = [15, 16]
): Promise<{ cached: number; total: number }> {
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { cached: 0, total: 0 };
  }

  const urls: string[] = [];
  for (const z of zooms) {
    const center = latLngToTile(centerLat, centerLng, z);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        urls.push(
          `https://a.tile.openstreetmap.org/${z}/${center.x + dx}/${center.y + dy}.png`
        );
      }
    }
  }

  const cache = await caches.open(TILE_CACHE_NAME);
  let cached = 0;

  await Promise.all(
    urls.map(async (url) => {
      try {
        const existing = await cache.match(url);
        if (existing) {
          cached += 1;
          return;
        }
        const req = new Request(url, { mode: 'no-cors' });
        const res = await fetch(req);
        await cache.put(url, res);
        cached += 1;
      } catch {
        // Abaikan jika offline saat mencoba prefetch
      }
    })
  );

  return { cached, total: urls.length };
}
