import { create } from 'zustand';

interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  failedCount: number;
  lastSyncedAt: string | null;
  setOnline: (online: boolean) => void;
  setCounts: (pendingCount: number, failedCount: number) => void;
  setSyncing: (isSyncing: boolean) => void;
  markSyncedNow: () => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isSyncing: false,
  pendingCount: 0,
  failedCount: 0,
  lastSyncedAt: null,
  setOnline: (isOnline) => set({ isOnline }),
  setCounts: (pendingCount, failedCount) => set({ pendingCount, failedCount }),
  setSyncing: (isSyncing) => set({ isSyncing }),
  markSyncedNow: () => set({ lastSyncedAt: new Date().toISOString() }),
}));
