// Shared API client handling Django CSRF tokens, cookies, and optional Bearer auth token

let cachedCsrfToken: string | null = null;
let memoryAuthToken: string | null = null;

export function setCsrfToken(token: string | null) {
  if (token) {
    cachedCsrfToken = token;
  }
}

export function setAuthToken(token: string | null) {
  memoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

export async function ensureCsrfToken(forceRefresh = false): Promise<string | null> {
  if (cachedCsrfToken && !forceRefresh) {
    return cachedCsrfToken;
  }
  try {
    const res = await fetch('/api/csrf/', {
      method: 'GET',
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
    });
    if (res.ok) {
      const data = await res.json();
      if (data.csrfToken) {
        cachedCsrfToken = data.csrfToken;
        return cachedCsrfToken;
      }
    }
  } catch {
    // Fallback gracefully if endpoint is unavailable
  }
  return cachedCsrfToken;
}

export async function apiFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const isMutating = !['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method);

  const headers = new Headers(init.headers || {});
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  headers.set('X-Requested-With', 'XMLHttpRequest');

  if (memoryAuthToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }

  if (isMutating) {
    const token = await ensureCsrfToken();
    if (token && !headers.has('X-CSRFToken')) {
      headers.set('X-CSRFToken', token);
    }
  }

  let res = await fetch(input, {
    ...init,
    method,
    headers,
    credentials: 'same-origin',
  });

  // If CSRF token was stale (403 on mutating request), refresh once and retry
  if (isMutating && res.status === 403) {
    const freshToken = await ensureCsrfToken(true);
    if (freshToken) {
      headers.set('X-CSRFToken', freshToken);
      res = await fetch(input, {
        ...init,
        method,
        headers,
        credentials: 'same-origin',
      });
    }
  }

  return res;
}
