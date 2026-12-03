import Dexie, { type Table } from 'dexie';

export type JobStatus = 'pending' | 'sending' | 'synced' | 'failed';
export type JobType = 'action' | 'observation' | 'badge';

export interface Job {
  id: string; // UUID klien (idempoten)
  type: JobType;
  payload: Record<string, unknown>;
  photoId?: string;
  uploadedUrl?: string; // URL hasil upload foto agar resumable
  status: JobStatus;
  attempts: number;
  nextTryAt: number; // epoch ms
  sendingStartedAt?: number; // epoch ms untuk deteksi job tersangkut di 'sending'
  syncedAt?: number; // epoch ms untuk pemangkasan job lama
  lastError?: string;
  createdAt: number; // epoch ms (FIFO)
}

export interface StoredPhoto {
  id: string;
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: number;
}

export class SheetsOfflineDB extends Dexie {
  queue!: Table<Job, string>;
  photos!: Table<StoredPhoto, string>;

  constructor(name = 'ZeroMikroSheetsOfflineDB') {
    super(name);
    this.version(1).stores({
      queue: 'id, status, nextTryAt, createdAt',
      photos: 'id, createdAt',
    });
  }
}
