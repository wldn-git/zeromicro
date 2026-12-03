import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User, UserRole } from '../domain/types';

export type { UserRole };

export interface UserSession {
  role: UserRole;
  userId: string;
  householdId: string;
  userName: string;
  householdName: string;
  rt: string;
  rw: string;
  authenticated: boolean;
}

const ROLE_PRESETS: Record<UserRole, UserSession> = {
  warga: {
    role: 'warga',
    userId: 'usr-warga-jawin',
    householdId: 'hh-rt03-01',
    userName: 'Pak Jawin',
    householdName: 'Keluarga Pak Jawin',
    rt: 'RT 03',
    rw: 'RW 05',
    authenticated: true,
  },
  kader: {
    role: 'kader',
    userId: 'usr-kader-03',
    householdId: 'hh-rt03-04',
    userName: 'Ibu Sari',
    householdName: 'Kader RT 03',
    rt: 'RT 03',
    rw: 'RW 05',
    authenticated: true,
  },
  koordinator: {
    role: 'koordinator',
    userId: 'usr-koord-05',
    householdId: '',
    userName: 'Koordinator RW 05',
    householdName: 'Pendamping & Perangkat Desa',
    rt: 'Semua RT',
    rw: 'RW 05',
    authenticated: true,
  },
};

export function getDefaultPathForRole(role: UserRole): string {
  if (role === 'kader') return '/kader';
  if (role === 'koordinator') return '/koordinator';
  return '/';
}

interface AuthState extends UserSession {
  enterAsRole: (role: UserRole) => void;
  loginWithUser: (user: User, token: string, householdName?: string) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      ...ROLE_PRESETS.warga,
      authenticated: false,
      enterAsRole: (role) => set(ROLE_PRESETS[role]),
      loginWithUser: (user, token, householdName) => {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem('zeromikro_token', token);
        }
        set({
          role: user.role,
          userId: user.id,
          householdId: user.household_id,
          userName: user.nama,
          householdName:
            householdName ??
            (user.role === 'kader'
              ? `Kader ${user.rt}`
              : user.role === 'koordinator'
                ? 'Koordinator RW 05'
                : user.nama),
          rt: user.rt,
          rw: 'RW 05',
          authenticated: true,
        });
      },
      logout: () => {
        if (typeof localStorage !== 'undefined') {
          localStorage.removeItem('zeromikro_token');
        }
        set({
          ...ROLE_PRESETS.warga,
          authenticated: false,
        });
      },
    }),
    {
      name: 'zeromikro_auth_v2',
    }
  )
);
