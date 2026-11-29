export interface ClientRetryInfo {
  attempt: number;
  maxRetries: number;
  delayMs: number;
  status: number;
  code: string | null;
}

export interface FetchJsonWithRetryOptions {
  /** Max retries after initial failure (only on 429, 502, 503, 504 or transient network errors). */
  maxRetries?: number;
  /** Base backoff delay in ms. Default: 1200 */
  baseDelayMs?: number;
  /** Growth multiplier per retry. Default: 2 */
  factor?: number;
  /** Maximum backoff cap in ms. Default: 8000 */
  maxDelayMs?: number;
  /** Optional AbortSignal for immediate cancellation. */
  signal?: AbortSignal;
  /** Optional callback invoked right before waiting for the next retry. */
  onRetry?: (info: ClientRetryInfo) => void;
}

export class ClientAIError extends Error {
  status: number;
  code: string | null;
  retryAfterSec?: number;

  constructor(message: string, status: number, code: string | null = null, retryAfterSec?: number) {
    super(message);
    this.name = 'ClientAIError';
    this.status = status;
    this.code = code;
    this.retryAfterSec = retryAfterSec;
  }
}

const RETRYABLE_HTTP_STATUSES = new Set([429, 502, 503, 504]);

function sleepAbortable(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Cancelled', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      cleanup();
      reject(new DOMException('Cancelled', 'AbortError'));
    };
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function parseRetryAfterMs(res: Response, bodyRetryAfterSec?: unknown): number | undefined {
  if (typeof bodyRetryAfterSec === 'number' && Number.isFinite(bodyRetryAfterSec) && bodyRetryAfterSec > 0) {
    return Math.round(bodyRetryAfterSec * 1000);
  }
  const header = res.headers.get('retry-after');
  if (!header) return undefined;
  const seconds = Number(header.trim());
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.round(seconds * 1000);
  }
  return undefined;
}

/**
 * Fetches JSON from an AI backend route with exponential backoff + jitter for 503 and 429 errors.
 * Returns { status, data } for 2xx responses (including 202 Accepted) and throws ClientAIError otherwise.
 */
export async function fetchJsonWithRetry<T = any>(
  url: string,
  init: RequestInit = {},
  options: FetchJsonWithRetryOptions = {}
): Promise<{ status: number; data: T }> {
  const maxRetries = Math.max(0, options.maxRetries ?? 2);
  const baseDelayMs = options.baseDelayMs ?? 1200;
  const factor = options.factor ?? 2;
  const maxDelayMs = options.maxDelayMs ?? 8000;

  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (options.signal?.aborted) {
      throw new DOMException('Cancelled', 'AbortError');
    }

    try {
      const res = await fetch(url, { ...init, signal: options.signal ?? init.signal });
      const rawText = await res.text();
      let data: any = {};
      if (rawText) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = { error: rawText };
        }
      }

      if (res.ok || res.status === 202) {
        return { status: res.status, data: data as T };
      }

      const code: string | null =
        typeof data?.code === 'string'
          ? data.code
          : res.status === 503
          ? 'SERVICE_UNAVAILABLE'
          : res.status === 429
          ? 'QUOTA_EXCEEDED'
          : res.status === 504
          ? 'TIMEOUT'
          : null;

      const retryAfterMs = parseRetryAfterMs(res, data?.retryAfterSec);
      const errMessage =
        typeof data?.error === 'string' && data.error.trim()
          ? data.error.trim()
          : `Request failed with status ${res.status}`;

      const clientErr = new ClientAIError(
        errMessage,
        res.status,
        code,
        retryAfterMs ? Math.ceil(retryAfterMs / 1000) : undefined
      );

      const isDailyLimit =
        (typeof retryAfterMs === 'number' && retryAfterMs > 30_000) ||
        /per\s*day|daily|limit\s*exceeded/i.test(errMessage);

      if (!RETRYABLE_HTTP_STATUSES.has(res.status) || isDailyLimit || attempt >= maxRetries) {
        throw clientErr;
      }

      const expDelay = baseDelayMs * Math.pow(factor, attempt);
      const jitter = Math.round(expDelay * 0.25 * Math.random());
      let delayMs = Math.min(maxDelayMs, expDelay + jitter);
      if (retryAfterMs && retryAfterMs > 0) {
        delayMs = Math.min(maxDelayMs, Math.max(delayMs, retryAfterMs));
      }

      options.onRetry?.({
        attempt: attempt + 1,
        maxRetries,
        delayMs,
        status: res.status,
        code,
      });

      await sleepAbortable(delayMs, options.signal);
    } catch (err: any) {
      if (err?.name === 'AbortError' || options.signal?.aborted) {
        throw err;
      }
      lastError = err;

      if (err instanceof ClientAIError) {
        // Non-retryable HTTP errors already thrown above
        throw err;
      }

      // Network / fetch failure -> retry with exponential backoff
      if (attempt >= maxRetries) {
        throw err;
      }

      const expDelay = baseDelayMs * Math.pow(factor, attempt);
      const delayMs = Math.min(maxDelayMs, expDelay + Math.round(expDelay * 0.25 * Math.random()));
      options.onRetry?.({
        attempt: attempt + 1,
        maxRetries,
        delayMs,
        status: 503,
        code: 'SERVICE_UNAVAILABLE',
      });
      await sleepAbortable(delayMs, options.signal);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('AI request failed after retries.');
}
