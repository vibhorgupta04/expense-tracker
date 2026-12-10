import { API_URL } from '@/lib/config';
import { tokenStorage, type Tokens } from '@/lib/token-storage';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: { path: string; message: string }[],
  ) {
    super(message);
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /** Send the access token and refresh it once on 401. Default true. */
  auth?: boolean;
};

let onSessionExpired: (() => void) | null = null;
/** Called when a refresh fails, so the session context can sign the user out. */
export function setSessionExpiredHandler(handler: (() => void) | null) {
  onSessionExpired = handler;
}

async function send(path: string, { method = 'GET', body, auth = true }: RequestOptions, accessToken?: string) {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;

  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "Can't reach the server. Check your connection and try again.");
  }
}

async function parse<T>(res: Response): Promise<T> {
  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? 'Something went wrong', data?.details);
  }
  return data as T;
}

// Single-flight: concurrent 401s share one refresh call.
let refreshing: Promise<Tokens | null> | null = null;

function refreshTokens(): Promise<Tokens | null> {
  refreshing ??= (async () => {
    try {
      const current = await tokenStorage.get();
      if (!current) return null;
      const res = await send('/auth/refresh', { method: 'POST', body: { refreshToken: current.refreshToken }, auth: false });
      if (!res.ok) {
        // Only a definitive rejection ends the session; 5xx should not log the user out.
        if (res.status === 401) await tokenStorage.clear();
        return null;
      }
      const tokens = (await res.json()) as Tokens;
      await tokenStorage.set(tokens);
      return tokens;
    } catch {
      return null;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const auth = options.auth ?? true;
  const tokens = auth ? await tokenStorage.get() : null;

  let res = await send(path, options, tokens?.accessToken);

  if (auth && res.status === 401 && tokens) {
    const fresh = await refreshTokens();
    if (fresh) {
      res = await send(path, options, fresh.accessToken);
    } else if (!(await tokenStorage.get())) {
      onSessionExpired?.();
    }
  }

  return parse<T>(res);
}
