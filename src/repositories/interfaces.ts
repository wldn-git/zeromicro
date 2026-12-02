import type {
  Action,
  ActionType,
  Badge,
  Challenge,
  ConfigItem,
  Household,
  LocalPhoto,
  Observation,
  PointsLedger,
  User,
} from '../domain/types';

export interface HouseholdRepo {
  listByRt(rt?: string): Promise<Household[]>;
  getById(id: string): Promise<Household | undefined>;
}

export interface UserRepo {
  whoami(token: string): Promise<User | null>;
  listByRt(rt?: string): Promise<User[]>;
}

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

export interface ActionRepo {
  list(filter?: { householdId?: string; rt?: string }): Promise<Action[]>;
  submit(input: SubmitActionInput): Promise<Action>;
  review(input: ReviewActionInput): Promise<Action>;
}

export interface PointsLedgerRepo {
  list(filter?: { householdId?: string; rt?: string }): Promise<PointsLedger[]>;
}

export interface ChallengeRepo {
  getCurrent(weekStartMonday: string): Promise<Challenge | undefined>;
  list(): Promise<Challenge[]>;
}

export interface GrantBadgeInput {
  id?: string;
  household_id: string;
  kode_lencana: string;
  tanggal: string;
  diberikan_oleh: string;
}

export interface BadgeRepo {
  list(filter?: { householdId?: string }): Promise<Badge[]>;
  grant(input: GrantBadgeInput): Promise<Badge>;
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

export interface ObservationRepo {
  list(filter?: { rt?: string; jenis?: Observation['jenis'] }): Promise<Observation[]>;
  submit(input: SubmitObservationInput): Promise<Observation>;
}

export interface ConfigRepo {
  get(kunci: string): Promise<string | undefined>;
  list(): Promise<ConfigItem[]>;
}

export interface MediaRepo {
  saveLocalPhoto(photo: LocalPhoto): Promise<LocalPhoto>;
  getLocalPhoto(id: string): Promise<LocalPhoto | undefined>;
  uploadPhoto(localPhotoId: string): Promise<string>;
}

export interface Repositories {
  households: HouseholdRepo;
  users: UserRepo;
  actions: ActionRepo;
  pointsLedger: PointsLedgerRepo;
  challenges: ChallengeRepo;
  badges: BadgeRepo;
  observations: ObservationRepo;
  config: ConfigRepo;
  media: MediaRepo;
}
