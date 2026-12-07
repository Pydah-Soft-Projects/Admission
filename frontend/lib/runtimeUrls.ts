const DEFAULT_API_FALLBACK = 'http://localhost:5000/api';

function isNonLocalBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return Boolean(host && host !== 'localhost' && host !== '127.0.0.1');
}

/**
 * Resolve the API base URL at runtime so a single Next.js build can serve
 * multiple domains (e.g. production and demo) via each domain's Nginx /api proxy.
 */
export function getApiBaseUrl(): string {
  if (isNonLocalBrowser()) {
    return `${window.location.origin}/api`;
  }

  const configured = (process.env.NEXT_PUBLIC_API_URL || '').trim();
  if (configured) {
    if (configured.startsWith('/')) {
      if (typeof window !== 'undefined') {
        return `${window.location.origin}${configured}`.replace(/\/+$/, '');
      }
      return configured;
    }
    return configured.replace(/\/+$/, '');
  }

  return DEFAULT_API_FALLBACK;
}
