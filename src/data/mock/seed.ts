import { addDaysWib, getWeekStartMondayWib, toWibDateString } from '../../domain/date';
import type {
  Action,
  Badge,
  Challenge,
  ConfigItem,
  Household,
  Observation,
  PointsLedger,
  User,
} from '../../domain/types';

export interface SeedDataset {
  households: Household[];
  users: User[];
  actions: Action[];
  points_ledger: PointsLedger[];
  challenges: Challenge[];
  badges: Badge[];
  observations: Observation[];
  config: ConfigItem[];
}

const RT_03_FAMILY_NAMES = [
  'Keluarga Pak Jawin',
  'Keluarga Bu Siti',
  'Keluarga Pak Budi',
  'Keluarga Bu Rina',
  'Keluarga Pak Hendra',
  'Keluarga Bu Dewi',
  'Keluarga Pak Agus',
  'Keluarga Bu Yanti',
  'Keluarga Pak Slamet',
  'Keluarga Bu Ani',
  'Keluarga Pak Joko',
  'Keluarga Bu Sri',
  'Keluarga Pak Eko',
  'Keluarga Bu Wati',
  'Keluarga Pak Bambang',
  'Keluarga Bu Lina',
  'Keluarga Pak Wahyu',
  'Keluarga Bu Tuti',
  'Keluarga Pak Dedi',
  'Keluarga Bu Ningsih',
  'Keluarga Pak Rudi',
  'Keluarga Bu Kartini',
  'Keluarga Pak Hasan',
  'Keluarga Bu Maya',
  'Keluarga Pak Suryo',
];

const RT_SPECS = [
  { rt: 'RT 01', total: 25, active: 14 }, // 56%
  { rt: 'RT 02', total: 25, active: 21 }, // 84%
  { rt: 'RT 03', total: 25, active: 18 }, // 72%
  { rt: 'RT 04', total: 22, active: 9 },  // 41%
  { rt: 'RT 05', total: 25, active: 17 }, // 68%
];

export function buildSeedData(
  referenceDateWib: string = toWibDateString()
): SeedDataset {
  const weekStart = getWeekStartMondayWib(referenceDateWib);
  const households: Household[] = [];
  const actions: Action[] = [];
  const points_ledger: PointsLedger[] = [];

  for (const spec of RT_SPECS) {
    const rtNum = spec.rt.replace('RT ', '');
    for (let i = 1; i <= spec.total; i++) {
      const idx = String(i).padStart(2, '0');
      const id = `hh-rt${rtNum}-${idx}`;
      const isActive = i <= spec.active;
      const nama =
        spec.rt === 'RT 03'
          ? RT_03_FAMILY_NAMES[i - 1]
          : `Keluarga ${spec.rt} #${i}`;

      households.push({
        id,
        rt: spec.rt,
        rw: 'RW 05',
        nama_keluarga: nama,
        jumlah_anggota: 3 + (i % 3),
        aktif: isActive,
      });

      if (id === 'hh-rt03-01') {
        // Keluarga Pak Jawin: seri 5 hari berturut-turut berakhir di referenceDateWib
        // Total poin ledger = 120 (5 aksi x 10 poin + 70 poin riwayat sebelumnya)
        const types = [
          'tas_belanja',
          'tumbler',
          'tas_belanja',
          'wadah_makan',
          'tas_belanja',
        ] as const;
        for (let d = 0; d < 5; d++) {
          const actionDate = addDaysWib(referenceDateWib, d - 4);
          const actionId = `act-jawin-${d + 1}`;
          const poin = types[d] === 'wadah_makan' ? 15 : 10;
          actions.push({
            id: actionId,
            household_id: id,
            tanggal: actionDate,
            jenis_aksi: types[d],
            foto_url: '/icons/icon-192.png',
            status: 'approved',
            verifier_id: 'usr-kader-03',
            created_at: `${actionDate}T08:30:00+07:00`,
          });
          points_ledger.push({
            id: `pts-jawin-${d + 1}`,
            household_id: id,
            tanggal: actionDate,
            alasan: 'Aksi pengurangan plastik disetujui',
            poin,
            ref_action_id: actionId,
          });
        }
        // Riwayat poin minggu sebelumnya agar total tepat 120 poin
        // 10 + 10 + 10 + 15 + 10 = 55; + 65 = 120
        points_ledger.push({
          id: 'pts-jawin-hist-1',
          household_id: id,
          tanggal: addDaysWib(weekStart, -3),
          alasan: 'Poin minggu sebelumnya & bonus seri 3 hari',
          poin: 65,
        });
      } else if (isActive) {
        const actionId = `act-${id}-wk`;
        const actionType = i % 3 === 0 ? 'wadah_makan' : 'tas_belanja';
        const poin = actionType === 'wadah_makan' ? 15 : 10;
        actions.push({
          id: actionId,
          household_id: id,
          tanggal: weekStart,
          jenis_aksi: actionType,
          foto_url: '/icons/icon-192.png',
          status: 'approved',
          verifier_id: 'usr-kader-03',
          created_at: `${weekStart}T09:00:00+07:00`,
        });
        points_ledger.push({
          id: `pts-${id}-wk`,
          household_id: id,
          tanggal: weekStart,
          alasan: 'Aksi pengurangan plastik disetujui',
          poin,
          ref_action_id: actionId,
        });
      }
    }
  }

  // Tambahkan 2 aksi pending di RT 03 untuk antrean verifikasi Kader
  actions.push(
    {
      id: 'act-pending-rt03-1',
      household_id: 'hh-rt03-02',
      tanggal: referenceDateWib,
      jenis_aksi: 'tas_belanja',
      catatan: 'Belanja sayur di warung tanpa kresek',
      foto_url: '/icons/icon-192.png',
      status: 'pending',
      created_at: `${referenceDateWib}T07:45:00+07:00`,
    },
    {
      id: 'act-pending-rt03-2',
      household_id: 'hh-rt03-03',
      tanggal: referenceDateWib,
      jenis_aksi: 'tumbler',
      catatan: 'Bawa botol minum isi ulang ke posyandu',
      foto_url: '/icons/icon-192.png',
      status: 'pending',
      created_at: `${referenceDateWib}T08:10:00+07:00`,
    }
  );

  const users: User[] = [
    {
      id: 'usr-warga-jawin',
      household_id: 'hh-rt03-01',
      nama: 'Pak Jawin',
      role: 'warga',
      rt: 'RT 03',
    },
    {
      id: 'usr-kader-03',
      household_id: 'hh-rt03-04',
      nama: 'Ibu Sari (Kader RT 03)',
      role: 'kader',
      rt: 'RT 03',
    },
    {
      id: 'usr-koord-05',
      household_id: '',
      nama: 'Koordinator RW 05',
      role: 'koordinator',
      rt: 'Semua RT',
    },
  ];

  const challenges: Challenge[] = [
    {
      id: `chg-${weekStart}`,
      minggu_mulai: weekStart,
      judul: 'Minggu tanpa plastik sekali pakai',
      target_hari: 5,
    },
  ];

  const badges: Badge[] = [
    {
      id: 'bdg-rt03-arisan',
      household_id: 'RT 03',
      kode_lencana: 'acara_bebas_plastik',
      tanggal: addDaysWib(weekStart, -1),
      diberikan_oleh: 'usr-kader-03',
    },
  ];

  const observations: Observation[] = [
    {
      id: 'obs-seed-1',
      rt: 'RT 01',
      jenis: 'air_got',
      lat: -7.7952,
      lng: 110.3692,
      jumlah_partikel: 12,
      dominasi: 'serat',
      lokasi_catatan: 'Saluran depan pos ronda RT 01',
      foto_url: '/icons/icon-192.png',
      status: 'verified',
      tanggal: addDaysWib(referenceDateWib, -5),
    },
    {
      id: 'obs-seed-2',
      rt: 'RT 03',
      jenis: 'air_got',
      lat: -7.7964,
      lng: 110.3704,
      jumlah_partikel: 18,
      dominasi: 'serat',
      lokasi_catatan: 'Saluran belakang balai warga RT 03',
      foto_url: '/icons/icon-192.png',
      status: 'pending',
      tanggal: addDaysWib(referenceDateWib, -1),
    },
    {
      id: 'obs-seed-3',
      rt: 'RT 02',
      jenis: 'air_got',
      lat: -7.7948,
      lng: 110.3711,
      jumlah_partikel: 7,
      dominasi: 'fragmen',
      lokasi_catatan: 'Selokan gang melati RT 02',
      foto_url: '/icons/icon-192.png',
      status: 'verified',
      tanggal: addDaysWib(referenceDateWib, -4),
    },
    {
      id: 'obs-seed-4',
      rt: 'RT 01',
      jenis: 'air_hujan',
      lat: -7.7959,
      lng: 110.3688,
      jumlah_partikel: 5,
      dominasi: 'serat',
      lokasi_catatan: 'Penampungan air hujan RT 01',
      foto_url: '/icons/icon-192.png',
      status: 'verified',
      tanggal: addDaysWib(referenceDateWib, -3),
    },
    {
      id: 'obs-seed-5',
      rt: 'RT 02',
      jenis: 'air_hujan',
      lat: -7.7951,
      lng: 110.3708,
      jumlah_partikel: 14,
      dominasi: 'film',
      lokasi_catatan: 'Tampung hujan halaman masjid RT 02',
      foto_url: '/icons/icon-192.png',
      status: 'verified',
      tanggal: addDaysWib(referenceDateWib, -2),
    },
    {
      id: 'obs-seed-6',
      rt: 'RT 04',
      jenis: 'air_hujan',
      lat: -7.7972,
      lng: 110.3699,
      jumlah_partikel: 6,
      dominasi: 'fragmen',
      lokasi_catatan: 'Tampung hujan rumah kader RT 04',
      foto_url: '/icons/icon-192.png',
      status: 'verified',
      tanggal: addDaysWib(referenceDateWib, -2),
    },
    {
      id: 'obs-seed-7',
      rt: 'RT 03',
      jenis: 'udara_pm25',
      lat: -7.7961,
      lng: 110.3701,
      jumlah_partikel: 4,
      dominasi: 'serat',
      pm25: 28,
      lokasi_catatan: 'Depan balai warga RT 03',
      foto_url: '/icons/icon-192.png',
      status: 'verified',
      tanggal: referenceDateWib,
    },
  ];

  const config: ConfigItem[] = [{ kunci: 'target_rt_persen', nilai: '70' }];

  return {
    households,
    users,
    actions,
    points_ledger,
    challenges,
    badges,
    observations,
    config,
  };
}
