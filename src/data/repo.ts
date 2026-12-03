import type {
  Action,
  Badge,
  Challenge,
  ConfigItem,
  GrantBadgeInput,
  Household,
  LocalPhoto,
  Observation,
  PointsLedger,
  ReviewActionInput,
  SubmitActionInput,
  SubmitObservationInput,
  User,
} from './types';

export interface HouseholdRepo {
  list(filter?: { rt?: string }): Promise<Household[]>;
  getById(id: string): Promise<Household | undefined>;
}

export interface UserRepo {
  whoami(token: string): Promise<User | null>;
}

export interface ActionRepo {
  list(filter?: { householdId?: string; rt?: string }): Promise<Action[]>;
  submit(input: SubmitActionInput): Promise<Action>;
  review(input: ReviewActionInput): Promise<Action>;
}

export interface ObservationRepo {
  list(filter?: {
    rt?: string;
    jenis?: Observation['jenis'];
  }): Promise<Observation[]>;
  submit(input: SubmitObservationInput): Promise<Observation>;
}

export interface PointsRepo {
  list(filter?: { householdId?: string; rt?: string }): Promise<PointsLedger[]>;
}

export interface ChallengeRepo {
  list(): Promise<Challenge[]>;
  getCurrent(weekStartMonday: string): Promise<Challenge | undefined>;
}

export interface BadgeRepo {
  list(filter?: { householdId?: string }): Promise<Badge[]>;
  grant(input: GrantBadgeInput): Promise<Badge>;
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

export interface DataRepos {
  households: HouseholdRepo;
  users: UserRepo;
  actions: ActionRepo;
  observations: ObservationRepo;
  points: PointsRepo;
  challenges: ChallengeRepo;
  badges: BadgeRepo;
  config: ConfigRepo;
  media: MediaRepo;
  getPendingRecordIds?: () => Promise<Set<string>>;
  resetDemoData?: () => Promise<void>;
}
