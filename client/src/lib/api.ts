export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data?: T;
  error?: string;
}

/**
 * Relative /api fetch wrapper designed for free Render cold starts (~60s wake time).
 * Never hardcodes backend URLs; relies on same-origin dev server or Vercel rewrite proxy.
 */
export async function apiRequest<T>(
  path: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<ApiResult<T>> {
  const { timeoutMs = 75_000, headers, ...rest } = options;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(path, {
      ...rest,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'Padhakoo',
        ...(headers || {}),
      },
      signal: controller.signal,
    });

    const contentType = res.headers.get('content-type') ?? '';
    let payload: unknown = null;
    if (contentType.includes('application/json')) {
      payload = await res.json();
    }

    if (!res.ok) {
      const msg =
        payload && typeof payload === 'object' && 'error' in payload && typeof (payload as { error: unknown }).error === 'string'
          ? (payload as { error: string }).error
          : `Request failed (${res.status})`;
      return { ok: false, status: res.status, error: msg };
    }

    return { ok: true, status: res.status, data: payload as T };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return {
        ok: false,
        status: 0,
        error: 'The server took too long to wake up. Please try again in a moment.',
      };
    }
    return {
      ok: false,
      status: 0,
      error: 'Could not reach the server. Your data is safely saved on this device.',
    };
  } finally {
    window.clearTimeout(timer);
  }
}
