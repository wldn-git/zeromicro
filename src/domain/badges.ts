import type { Action, Badge, Observation, RtWeeklyStat } from './types';

export interface BadgeCatalogItem {
  code: string;
  title: string;
  subtitle: string;
  scope: 'rt' | 'keluarga';
}

export interface EvaluatedBadge extends BadgeCatalogItem {
  earned: boolean;
  earnedDate?: string;
  source?: 'kader' | 'otomatis';
}

export const BADGE_CATALOG: BadgeCatalogItem[] = [
  {
    code: 'acara_bebas_plastik',
    title: 'Acara Bebas Plastik',
    subtitle: 'Diraih arisan RT tanpa kemasan sekali pakai',
    scope: 'rt',
  },
  {
    code: 'zero_galon',
    title: 'Zero Galon',
    subtitle: 'Pertemuan warga memakai air minum isi ulang',
    scope: 'rt',
  },
  {
    code: 'minggu_tanpa_plastik',
    title: 'Minggu Tanpa Plastik',
    subtitle: 'Tantangan mingguan RT terverifikasi saat arisan',
    scope: 'rt',
  },
  {
    code: 'rt_tangguh_70',
    title: 'RT Tangguh 70%',
    subtitle: 'Partisipasi RT mencapai minimal 70% KK aktif',
    scope: 'rt',
  },
  {
    code: 'pengamat_air_got',
    title: 'Pengamat Air Got',
    subtitle: 'RT aktif mencatat sampel air got warga',
    scope: 'rt',
  },
  {
    code: 'pejuang_tumbler',
    title: 'Pejuang Tumbler',
    subtitle: 'Keluarga mencatat minimal 3 aksi bawa tumbler',
    scope: 'keluarga',
  },
];

export interface EvaluateBadgesInput {
  rt: string;
  householdId: string;
  grantedBadges: Badge[];
  rtStat: RtWeeklyStat | null;
  observations: Observation[];
  householdActions: Action[];
}

/**
 * Mengevaluasi katalog lencana berdasarkan lencana yang diberikan Kader
 * dan pencapaian otomatis dari data aksi/observasi/statistik RT.
 */
export function evaluateBadgeCatalog(
  input: EvaluateBadgesInput
): EvaluatedBadge[] {
  const grantedByCode = new Map<string, Badge>();
  for (const b of input.grantedBadges) {
    if (b.household_id === input.rt || b.household_id === input.householdId) {
      grantedByCode.set(b.kode_lencana, b);
    }
  }

  const hasAirGotInRt = input.observations.some(
    (o) => o.rt === input.rt && o.jenis === 'air_got'
  );
  const approvedTumblerCount = input.householdActions.filter(
    (a) =>
      a.household_id === input.householdId &&
      a.jenis_aksi === 'tumbler' &&
      a.status === 'approved'
  ).length;

  return BADGE_CATALOG.map((item) => {
    const manual = grantedByCode.get(item.code);
    if (manual) {
      return {
        ...item,
        earned: true,
        earnedDate: manual.tanggal,
        source: 'kader',
      };
    }

    if (item.code === 'rt_tangguh_70' && input.rtStat?.targetReached) {
      return { ...item, earned: true, source: 'otomatis' };
    }
    if (item.code === 'pengamat_air_got' && hasAirGotInRt) {
      return { ...item, earned: true, source: 'otomatis' };
    }
    if (item.code === 'pejuang_tumbler' && approvedTumblerCount >= 3) {
      return { ...item, earned: true, source: 'otomatis' };
    }

    return { ...item, earned: false };
  });
}
