export interface SheetsApiResponse<T> {
  ok: boolean;
  data: T;
  error?: string;
  status?: number;
}

export class SheetsHttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsHttpError';
    this.status = status;
  }
}

export interface SheetsClientOptions {
  apiUrl: string;
  getToken: () => string;
  fetchImpl?: typeof fetch;
}

export class SheetsClient {
  private readonly apiUrl: string;
  private readonly getToken: () => string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: SheetsClientOptions) {
    this.apiUrl = options.apiUrl;
    this.getToken = options.getToken;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  }

  /**
   * Mengirim request POST dengan Content-Type: text/plain;charset=utf-8 berisi JSON
   * { action, token, payload } untuk menghindari CORS preflight OPTIONS di Apps Script.
   */
  async post<T>(action: string, payload: unknown = {}): Promise<T> {
    if (!this.apiUrl) {
      throw new SheetsHttpError('VITE_API_URL belum dikonfigurasi.', 400);
    }

    const res = await this.fetchImpl(this.apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action,
        token: this.getToken(),
        payload,
      }),
    });

    if (!res.ok) {
      throw new SheetsHttpError(
        `Permintaan gagal dengan status HTTP ${res.status}.`,
        res.status
      );
    }

    const json = (await res.json()) as SheetsApiResponse<T>;
    if (!json.ok) {
      const status = typeof json.status === 'number' ? json.status : 400;
      throw new SheetsHttpError(
        json.error ?? `Gagal memproses aksi "${action}".`,
        status
      );
    }
    return json.data;
  }
}

export function createSheetsClient(options: SheetsClientOptions): SheetsClient {
  return new SheetsClient(options);
}
