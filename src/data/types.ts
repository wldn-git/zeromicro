export type {
  Action,
  ActionStatus,
  ActionType,
  Badge,
  Challenge,
  ConfigItem,
  Household,
  LocalPhoto,
  Observation,
  ObservationStatus,
  ObservationType,
  ParticleDominance,
  PointsLedger,
  RtWeeklyStat,
  SyncEntityType,
  SyncQueueItem,
  SyncStatus,
  User,
  UserRole,
} from '../domain/types';

import type { ActionType, Observation } from '../domain/types';

export interface SubmitActionInput {
  id?: string;
  household_id: string;
  tanggal: string;
  jenis_aksi: ActionType;
  catatan?: string;
  foto_url?: string;
  local_photo_id?: string;
}

export interface ReviewActionInput {
  action_id: string;
  verifier_id: string;
  decision: 'approved' | 'rejected';
  alasan_tolak?: string;
}

export interface GrantBadgeInput {
  id?: string;
  household_id: string;
  kode_lencana: string;
  tanggal: string;
  diberikan_oleh: string;
}

export interface SubmitObservationInput {
  id?: string;
  rt: string;
  jenis: Observation['jenis'];
  lat: number;
  lng: number;
  jumlah_partikel: number;
  dominasi: Observation['dominasi'];
  pm25?: number;
  lokasi_catatan?: string;
  foto_url?: string;
  local_photo_id?: string;
  tanggal: string;
}
