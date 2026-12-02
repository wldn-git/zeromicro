import Dexie, { type Table } from 'dexie';
import type {
  Action,
  Badge,
  Challenge,
  ConfigItem,
  Household,
  LocalPhoto,
  Observation,
  PointsLedger,
  SyncQueueItem,
  User,
} from '../domain/types';

export class ZeroMikroDexieDB extends Dexie {
  households!: Table<Household, string>;
  users!: Table<User, string>;
  actions!: Table<Action, string>;
  points_ledger!: Table<PointsLedger, string>;
  challenges!: Table<Challenge, string>;
  badges!: Table<Badge, string>;
  observations!: Table<Observation, string>;
  config!: Table<ConfigItem, string>;
  local_photos!: Table<LocalPhoto, string>;
  sync_queue!: Table<SyncQueueItem, string>;

  constructor(name = 'ZeroMikroDB') {
    super(name);
    this.version(1).stores({
      households: 'id, rt, rw, aktif',
      users: 'id, household_id, role, rt',
      actions: 'id, household_id, tanggal, status, created_at',
      points_ledger: 'id, household_id, tanggal, ref_action_id',
      challenges: 'id, minggu_mulai',
      badges: 'id, household_id, kode_lencana, tanggal',
      observations: 'id, rt, jenis, status, tanggal',
      config: 'kunci',
      local_photos: 'id, createdAt',
      sync_queue: 'id, recordId, status, nextRetryAt, createdAt',
    });
  }
}

export const db = new ZeroMikroDexieDB();
