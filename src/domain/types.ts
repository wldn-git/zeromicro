export type UserRole = 'warga' | 'kader' | 'koordinator';

export type ActionType = 'tas_belanja' | 'tumbler' | 'wadah_makan' | 'lainnya';

export type ActionStatus = 'pending' | 'approved' | 'rejected';

export type ObservationType = 'air_got' | 'air_hujan' | 'udara_pm25';

export type ParticleDominance = 'serat' | 'fragmen' | 'film';

export type ObservationStatus = 'pending' | 'verified';

export type SyncStatus = 'pending' | 'synced' | 'failed';

export interface Household {
  id: string;
  rt: string;
  rw: string;
  nama_keluarga: string;
  jumlah_anggota: number;
  aktif: boolean;
}

export interface User {
  id: string;
  household_id: string;
  nama: string;
  role: UserRole;
  rt: string;
}

export interface Action {
  id: string;
  household_id: string;
  tanggal: string; // YYYY-MM-DD WIB
  jenis_aksi: ActionType;
  catatan?: string;
  foto_url: string;
  local_photo_id?: string;
  status: ActionStatus;
  verifier_id?: string;
  alasan_tolak?: string;
  created_at: string;
}

export interface PointsLedger {
  id: string;
  household_id: string;
  tanggal: string; // YYYY-MM-DD WIB
  alasan: string;
  poin: number;
  ref_action_id?: string;
}

export interface Challenge {
  id: string;
  minggu_mulai: string; // YYYY-MM-DD (Senin WIB)
  judul: string;
  target_hari: number;
}

export interface Badge {
  id: string;
  household_id: string; // bisa juga 'RT_03' untuk lencana kolektif RT
  kode_lencana: string;
  tanggal: string; // YYYY-MM-DD WIB
  diberikan_oleh: string;
}

export interface Observation {
  id: string;
  rt: string;
  jenis: ObservationType;
  lat: number;
  lng: number;
  jumlah_partikel: number;
  dominasi: ParticleDominance;
  pm25?: number;
  lokasi_catatan?: string;
  foto_url: string;
  local_photo_id?: string;
  status: ObservationStatus;
  tanggal: string; // YYYY-MM-DD WIB
}

export interface ConfigItem {
  kunci: string;
  nilai: string;
}

export interface LocalPhoto {
  id: string;
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export type SyncEntityType = 'action' | 'observation' | 'badge';

export interface SyncQueueItem {
  id: string; // UUID item antrean
  entityType: SyncEntityType;
  recordId: string; // UUID record (untuk idempotensi)
  localPhotoId?: string;
  payloadJson: string;
  status: SyncStatus;
  retryCount: number;
  nextRetryAt: number; // epoch ms
  lastError?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RtWeeklyStat {
  rt: string;
  totalKk: number;
  activeKk: number;
  participationPercent: number;
  targetReached: boolean;
  totalApprovedActions: number;
  totalPoints: number;
}
