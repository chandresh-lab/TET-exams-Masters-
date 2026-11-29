export interface StructuredGeminiError {
  rawMessage: string;
  cleanMessage: string;
  upstreamCode?: number;
  upstreamStatus?: string;
  retryAfterMs?: number;
}

export interface RetryBackoffOptions {
  /** Maximum number of retry attempts after the initial call fails. Default: 3 */
  maxRetries?: number;
  /** Initial delay before first retry in milliseconds. Default: 600 */
  baseDelayMs?: number;
  /** Exponential growth multiplier per retry. Default: 2 */
  factor?: number;
  /** Maximum backoff cap in milliseconds. Default: 10000 */
  maxDelayMs?: number;
  /** Fractional random jitter (0..1) added to delay to prevent thundering herds. Default: 0.3 */
  jitterRatio?: number;
  /** Optional AbortSignal to cancel pending backoff waits immediately. */
  signal?: AbortSignal;
  /** Optional label for diagnostic logs. */
  operationName?: string;
  /** Custom predicate deciding whether an error should be retried. Defaults to isTransientGeminiError. */
  shouldRetry?: (err: unknown, attempt: number) => boolean;
  /** Hook invoked right before waiting for the next retry. */
  onRetry?: (info: {
    attempt: number;
    maxRetries: number;
    delayMs: number;
    error: unknown;
    parsed: StructuredGeminiError;
  }) => void;
}

export function sleepMs(ms: number, signal?: AbortSignal): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  if (signal?.aborted) {
    return Promise.reject(new DOMException('Operation aborted', 'AbortError'));
  }
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      cleanup();
      reject(new DOMException('Operation aborted', 'AbortError'));
    };
    const cleanup = () => {
      signal?.removeEventListener('abort', onAbort);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function parseRetryDelayText(text: string): number | undefined {
  // Matches formats like "retryDelay": "2.5s" or "Please retry in 1.8s" or "retry in 500ms"
  const jsonDelayMatch = text.match(/"retryDelay"\s*:\s*"([\d.]+)\s*(ms|s)"/i);
  if (jsonDelayMatch) {
    const num = parseFloat(jsonDelayMatch[1]);
    if (Number.isFinite(num) && num > 0) {
      return jsonDelayMatch[2].toLowerCase() === 'ms' ? Math.round(num) : Math.round(num * 1000);
    }
  }
  const proseDelayMatch = text.match(/retry\s+(?:in|after)\s+([\d.]+)\s*(ms|milliseconds?|s|sec|seconds?)/i);
  if (proseDelayMatch) {
    const num = parseFloat(proseDelayMatch[1]);
    if (Number.isFinite(num) && num > 0) {
      return proseDelayMatch[2].toLowerCase().startsWith('m')
        ? Math.round(num)
        : Math.round(num * 1000);
    }
  }
  return undefined;
}

export function parseStructuredGeminiError(err: unknown): StructuredGeminiError {
  const rawMessage = err instanceof Error ? err.message : String(err);
  let cleanMessage = rawMessage;
  let upstreamCode: number | undefined;
  let upstreamStatus: string | undefined;
  let retryAfterMs: number | undefined;

  if (err && typeof err === 'object') {
    const anyErr = err as Record<string, unknown>;
    if (typeof anyErr.status === 'number') {
      upstreamCode = anyErr.status;
    } else if (typeof anyErr.statusCode === 'number') {
      upstreamCode = anyErr.statusCode;
    } else if (typeof anyErr.code === 'number') {
      upstreamCode = anyErr.code;
    }
  }

  const trimmed = rawMessage.trim();
  const jsonStart = trimmed.indexOf('{');
  const jsonEnd = trimmed.lastIndexOf('}');
  if (jsonStart >= 0 && jsonEnd > jsonStart) {
    try {
      const parsed = JSON.parse(trimmed.slice(jsonStart, jsonEnd + 1));
      const inner = parsed?.error && typeof parsed.error === 'object' ? parsed.error : parsed;
      if (typeof inner?.message === 'string' && inner.message.trim()) {
        cleanMessage = inner.message.trim();
      }
      if (typeof inner?.code === 'number') {
        upstreamCode = inner.code;
      }
      if (typeof inner?.status === 'string') {
        upstreamStatus = inner.status;
      }
    } catch {
      // Fall back to rawMessage when not valid JSON
    }
  }

  retryAfterMs = parseRetryDelayText(trimmed) ?? parseRetryDelayText(cleanMessage);

  return { rawMessage, cleanMessage, upstreamCode, upstreamStatus, retryAfterMs };
}

export function isDailyQuotaError(err: unknown): boolean {
  const { rawMessage, cleanMessage, retryAfterMs } = parseStructuredGeminiError(err);
  if (typeof retryAfterMs === 'number' && retryAfterMs > 60_000) {
    return true;
  }
  const combined = `${rawMessage} ${cleanMessage}`.toLowerCase();
  return (
    combined.includes('per day') ||
    combined.includes('perday') ||
    combined.includes('requestsperday') ||
    combined.includes('daily limit')
  );
}

export function isTransientGeminiError(err: unknown): boolean {
  if (err instanceof DOMException && err.name === 'AbortError') {
    return false;
  }
  if (isDailyQuotaError(err)) {
    return false;
  }
  const { rawMessage, cleanMessage, upstreamCode, upstreamStatus } = parseStructuredGeminiError(err);
  if (upstreamCode && [429, 500, 502, 503, 504].includes(upstreamCode)) return true;
  if (
    upstreamStatus &&
    ['UNAVAILABLE', 'RESOURCE_EXHAUSTED', 'DEADLINE_EXCEEDED', 'INTERNAL'].includes(
      upstreamStatus.toUpperCase()
    )
  ) {
    return true;
  }
  const combined = `${rawMessage} ${cleanMessage}`.toLowerCase();
  return (
    combined.includes('503') ||
    combined.includes('unavailable') ||
    combined.includes('high demand') ||
    combined.includes('overloaded') ||
    combined.includes('temporarily') ||
    combined.includes('429') ||
    combined.includes('resource_exhausted') ||
    combined.includes('rate limit') ||
    combined.includes('too many requests') ||
    combined.includes('quota') ||
    combined.includes('timeout') ||
    combined.includes('timed out') ||
    combined.includes('econnreset') ||
    combined.includes('etimedout') ||
    combined.includes('fetch failed')
  );
}

export function calculateExponentialBackoffMs(
  retryIndex: number,
  options: {
    baseDelayMs?: number;
    factor?: number;
    maxDelayMs?: number;
    jitterRatio?: number;
    parsedError?: StructuredGeminiError;
  } = {}
): number {
  const baseDelayMs = options.baseDelayMs ?? 600;
  const factor = options.factor ?? 2;
  const maxDelayMs = options.maxDelayMs ?? 10000;
  const jitterRatio = options.jitterRatio ?? 0.3;

  const isQuotaError =
    options.parsedError?.upstreamCode === 429 ||
    options.parsedError?.upstreamStatus?.toUpperCase() === 'RESOURCE_EXHAUSTED' ||
    options.parsedError?.cleanMessage.toLowerCase().includes('quota') ||
    options.parsedError?.cleanMessage.toLowerCase().includes('429');

  const rawExponential = baseDelayMs * Math.pow(factor, retryIndex);
  const quotaAdjusted = isQuotaError ? Math.max(rawExponential, Math.round(baseDelayMs * 1.5)) : rawExponential;
  const capped = Math.min(maxDelayMs, quotaAdjusted);
  const jitter = Math.round(capped * jitterRatio * Math.random());
  let totalDelay = Math.min(maxDelayMs, capped + jitter);

  const suggestedMs = options.parsedError?.retryAfterMs;
  if (typeof suggestedMs === 'number' && suggestedMs > 0) {
    totalDelay = Math.min(maxDelayMs, Math.max(totalDelay, suggestedMs));
  }

  return Math.max(100, Math.round(totalDelay));
}

export async function retryWithExponentialBackoff<T>(
  operation: (attemptIndex: number) => Promise<T>,
  options: RetryBackoffOptions = {}
): Promise<T> {
  const maxRetries = Math.max(0, options.maxRetries ?? 3);
  const shouldRetry = options.shouldRetry ?? ((err: unknown) => isTransientGeminiError(err));

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    if (options.signal?.aborted) {
      throw new DOMException('Operation aborted', 'AbortError');
    }

    try {
      return await operation(attempt);
    } catch (err) {
      lastError = err;
      const parsed = parseStructuredGeminiError(err);

      if (attempt >= maxRetries || !shouldRetry(err, attempt)) {
        throw err;
      }

      const delayMs = calculateExponentialBackoffMs(attempt, {
        baseDelayMs: options.baseDelayMs,
        factor: options.factor,
        maxDelayMs: options.maxDelayMs,
        jitterRatio: options.jitterRatio,
        parsedError: parsed,
      });

      if (options.onRetry) {
        options.onRetry({
          attempt: attempt + 1,
          maxRetries,
          delayMs,
          error: err,
          parsed,
        });
      } else {
        console.warn(
          `[AI Retry] ${options.operationName || 'Gemini call'} attempt ${attempt + 1}/${maxRetries} retrying in ${delayMs}ms (code=${
            parsed.upstreamCode ?? 'N/A'
          }, status=${parsed.upstreamStatus ?? 'N/A'}): ${parsed.cleanMessage}`
        );
      }

      await sleepMs(delayMs, options.signal);
    }
  }

  throw lastError;
}

export async function fetchWithExponentialBackoff(
  input: string | URL,
  init?: RequestInit,
  options: Omit<RetryBackoffOptions, 'shouldRetry'> = {}
): Promise<Response> {
  return retryWithExponentialBackoff(
    async () => {
      const response = await fetch(input, init);
      if ([429, 500, 502, 503, 504].includes(response.status)) {
        const retryAfterHeader = response.headers.get('retry-after');
        const retrySec = retryAfterHeader ? Number(retryAfterHeader) : NaN;
        const retryHint = Number.isFinite(retrySec) && retrySec > 0 ? ` retry in ${retrySec}s` : '';
        const err = new Error(`Upstream HTTP ${response.status}${retryHint}`) as Error & { status?: number };
        err.status = response.status;
        throw err;
      }
      return response;
    },
    {
      maxRetries: options.maxRetries ?? 2,
      baseDelayMs: options.baseDelayMs ?? 500,
      maxDelayMs: options.maxDelayMs ?? 6000,
      operationName: options.operationName ?? 'Upstream media fetch',
      signal: options.signal,
      onRetry: options.onRetry,
    }
  );
}

export function formatGeminiError(err: unknown): {
  status: number;
  message: string;
  code: string;
  retryAfterSec?: number;
} {
  const { rawMessage, cleanMessage, upstreamCode, upstreamStatus, retryAfterMs } =
    parseStructuredGeminiError(err);
  const lower = `${rawMessage} ${cleanMessage}`.toLowerCase();
  const statusUpper = (upstreamStatus || '').toUpperCase();

  if (
    upstreamCode === 503 ||
    statusUpper === 'UNAVAILABLE' ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('503')
  ) {
    return {
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      retryAfterSec: retryAfterMs ? Math.max(2, Math.ceil(retryAfterMs / 1000)) : 5,
      message:
        'Gemini AI servers are experiencing a temporary high-demand spike right now. Please wait a few seconds and tap Retry.',
    };
  }
  if (
    upstreamCode === 429 ||
    statusUpper === 'RESOURCE_EXHAUSTED' ||
    lower.includes('resource_exhausted') ||
    lower.includes('429') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      retryAfterSec: retryAfterMs ? Math.max(5, Math.ceil(retryAfterMs / 1000)) : 15,
      message:
        'API quota exceeded for this model. Wait a moment and retry, or use a billing-enabled API key in Settings > Secrets.',
    };
  }
  if (
    upstreamCode === 504 ||
    statusUpper === 'DEADLINE_EXCEEDED' ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    lower.includes('abort')
  ) {
    return {
      status: 504,
      code: 'TIMEOUT',
      retryAfterSec: 4,
      message:
        'The AI request timed out while processing. Please retry or try a smaller image / shorter prompt.',
    };
  }
  if (upstreamCode === 404 || statusUpper === 'NOT_FOUND' || lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message:
        'Requested Gemini model is unavailable for the current API key or tier. Details: ' + cleanMessage,
    };
  }
  if (
    upstreamCode === 403 ||
    statusUpper === 'PERMISSION_DENIED' ||
    lower.includes('permission_denied') ||
    lower.includes('403') ||
    lower.includes('api_key_invalid')
  ) {
    return {
      status: 403,
      code: 'PAID_KEY_REQUIRED',
      message:
        'Gemini API key permission denied or invalid. Paid models like gemini-omni-1.2-flash require a billing-enabled API key in Settings > Secrets. Details: ' +
        cleanMessage,
    };
  }
  if (upstreamCode === 400 || statusUpper === 'INVALID_ARGUMENT' || lower.includes('invalid_argument') || lower.includes('400')) {
    return {
      status: 400,
      code: 'INVALID_REQUEST',
      message: 'Invalid Gemini API request. Details: ' + cleanMessage,
    };
  }
  if (lower.includes('gemini_api_key')) {
    return {
      status: 500,
      code: 'MISSING_API_KEY',
      message: 'Gemini API key is not configured on the server.',
    };
  }
  return {
    status: 500,
    code: 'AI_ERROR',
    message: cleanMessage || 'AI service encountered an unexpected error.',
  };
}
