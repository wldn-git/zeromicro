import { create } from 'zustand';
import type { UserRole } from '../domain/types';

export type { UserRole };

export interface DemoSession {
  role: UserRole;
  userId: string;
  householdId: string;
  userName: string;
  householdName: string;
  rt: string;
  rw: string;
}

const ROLE_PRESETS: Record<UserRole, DemoSession> = {
  warga: {
    role: 'warga',
    userId: 'usr-warga-jawin',
    householdId: 'hh-rt03-01',
    userName: 'Pak Jawin',
    householdName: 'Keluarga Pak Jawin',
    rt: 'RT 03',
    rw: 'RW 05',
  },
  kader: {
    role: 'kader',
    userId: 'usr-kader-03',
    householdId: 'hh-rt03-04',
    userName: 'Ibu Sari (Kader RT 03)',
    householdName: 'Kader RT 03',
    rt: 'RT 03',
    rw: 'RW 05',
  },
  koordinator: {
    role: 'koordinator',
    userId: 'usr-koord-05',
    householdId: '',
    userName: 'Koordinator RW 05',
    householdName: 'Pendamping & Perangkat Desa',
    rt: 'Semua RT',
    rw: 'RW 05',
  },
};

interface AuthState extends DemoSession {
  switchRole: (role: UserRole) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  ...ROLE_PRESETS.warga,
  switchRole: (role) => set(ROLE_PRESETS[role]),
}));
