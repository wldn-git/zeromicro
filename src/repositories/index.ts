import { useSyncStore } from '../stores/useSyncStore';
import { db } from './db';
import type { Repositories } from './interfaces';
import { createMockRepositories } from './mockRepo';
import { callAppsScriptPost, createSheetsRepositories } from './sheetsRepo';
import { SyncEngine } from './syncEngine';

let cachedRepos: Repositories | null = null;
let cachedSyncEngine: SyncEngine | null = null;

function getToken(): string {
  return localStorage.getItem('zeromikro_token') ?? '';
}

export function getSyncEngine(): SyncEngine {
  if (cachedSyncEngine) return cachedSyncEngine;

  const apiUrl = import.meta.env.VITE_API_URL ?? '';
  const isSheetsMode =
    import.meta.env.VITE_REPO_MODE === 'sheets' && Boolean(apiUrl);

  cachedSyncEngine = new SyncEngine(
    db,
    async (localPhotoId) => {
      const photo = await db.local_photos.get(localPhotoId);
      if (!photo) return '/icons/icon-192.png';
      if (!isSheetsMode) return photo.dataUrl;

      const res = await callAppsScriptPost<{ url: string }>(
        apiUrl,
        'uploadPhoto',
        getToken(),
        {
          id: photo.id,
          mimeType: photo.mimeType,
          dataUrl: photo.dataUrl,
        }
      );
      return res.url;
    },
    async (item, uploadedPhotoUrl) => {
      if (!isSheetsMode) return;
      const payload = JSON.parse(item.payloadJson) as Record<string, unknown>;
      if (uploadedPhotoUrl) {
        payload.foto_url = uploadedPhotoUrl;
      }

      const actionMap = {
        action: 'submitAction',
        observation: 'submitObservation',
        badge: 'grantBadge',
      } as const;

      await callAppsScriptPost(
        apiUrl,
        actionMap[item.entityType],
        getToken(),
        payload
      );
    },
    (pending, failed) => {
      useSyncStore.getState().setCounts(pending, failed);
    }
  );

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => {
      useSyncStore.getState().setOnline(true);
      void cachedSyncEngine?.flush();
    });
    window.addEventListener('offline', () => {
      useSyncStore.getState().setOnline(false);
    });
  }

  return cachedSyncEngine;
}

export function getRepositories(): Repositories {
  if (cachedRepos) return cachedRepos;

  const apiUrl = import.meta.env.VITE_API_URL ?? '';
  const isSheetsMode =
    import.meta.env.VITE_REPO_MODE === 'sheets' && Boolean(apiUrl);

  cachedRepos = isSheetsMode
    ? createSheetsRepositories({
        apiUrl,
        getToken,
        db,
        syncEngine: getSyncEngine(),
      })
    : createMockRepositories(db, getSyncEngine());

  return cachedRepos;
}
