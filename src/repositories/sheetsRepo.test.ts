import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZeroMikroDexieDB } from './db';
import {
  callAppsScriptGet,
  callAppsScriptPost,
  createSheetsRepositories,
} from './sheetsRepo';
import { SyncEngine } from './syncEngine';

describe('SheetsRepo & Apps Script contract', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('callAppsScriptPost mengirim Content-Type text/plain;charset=utf-8 dengan payload JSON {action, token, payload}', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ ok: true, data: { url: 'https://drive.google.com/uc?id=1' } }), {
        status: 200,
      })
    );

    const res = await callAppsScriptPost<{ url: string }>(
      'https://script.google.com/macros/s/demo/exec',
      'uploadPhoto',
      'tok-123',
      { id: 'p-1' }
    );

    expect(res.url).toBe('https://drive.google.com/uc?id=1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0];
    expect(init?.method).toBe('POST');
    expect((init?.headers as Record<string, string>)['Content-Type']).toBe(
      'text/plain;charset=utf-8'
    );
    expect(JSON.parse(String(init?.body))).toEqual({
      action: 'uploadPhoto',
      token: 'tok-123',
      payload: { id: 'p-1' },
    });
  });

  it('callAppsScriptGet melemparkan Error jika server mengembalikan ok: false', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({ ok: false, data: null, error: 'Token tidak valid' }),
        { status: 200 }
      )
    );

    await expect(
      callAppsScriptGet(
        'https://script.google.com/macros/s/demo/exec',
        'whoami',
        'bad-token'
      )
    ).rejects.toThrow('Token tidak valid');
  });

  it('SheetsRepo.actions.submit menyimpan ke Dexie dan mengantrekan sync secara idempoten', async () => {
    const testDb = new ZeroMikroDexieDB(`SheetsTest-${crypto.randomUUID()}`);
    const pushRecord = vi.fn(async () => {});
    const engine = new SyncEngine(
      testDb,
      async () => 'https://drive.google.com/uc?id=abc',
      pushRecord
    );

    const repos = createSheetsRepositories({
      apiUrl: 'https://script.google.com/macros/s/demo/exec',
      getToken: () => 'tok-warga',
      db: testDb,
      syncEngine: engine,
    });

    const actionId = crypto.randomUUID();
    const first = await repos.actions.submit({
      id: actionId,
      household_id: 'hh-rt03-01',
      tanggal: '2026-12-01',
      jenis_aksi: 'tas_belanja',
    });
    const second = await repos.actions.submit({
      id: actionId,
      household_id: 'hh-rt03-01',
      tanggal: '2026-12-01',
      jenis_aksi: 'tas_belanja',
    });

    expect(first.id).toBe(actionId);
    expect(second.id).toBe(actionId);
    expect(await testDb.actions.count()).toBe(1);
    expect(await testDb.sync_queue.count()).toBe(1);
  });
});
