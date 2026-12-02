import type { TUser } from 'librechat-data-provider';

type Options = Record<string, unknown>;

/** The agent stub from `index.html` queues calls until the CDN script loads. */
interface Pendo {
  initialize: (options: Options) => void;
  identify: (options: Options) => void;
  /** The install snippet does not stub this, so it exists only once the agent has loaded. */
  clearSession?: () => void;
}

declare global {
  interface Window {
    /** Defined by the Novus by Pendo install snippet in `index.html`. */
    pendo?: Pendo;
  }
}

/** Query parameters that carry sign-in credentials or account details, by the route they reach. */
const CREDENTIALS: [RegExp, string[]][] = [
  [/\/login\/2fa\/?$/, ['tempToken']],
  [/\/(?:verify|reset-password)\/?$/, ['token', 'email', 'userId']],
];

/**
 * Names the query parameters to drop from the URL the agent records. Matched on the route
 * suffix so a deployment base path still matches, and kept route-scoped because `token` and
 * `email` are ordinary parameter names elsewhere. It never throws: a throwing transform makes
 * the agent record the untransformed URL.
 */
export function excluded(_search: string, url?: { pathname?: string }): string[] {
  const pathname = typeof url?.pathname === 'string' ? url.pathname : '';
  const match = CREDENTIALS.find(([route]) => route.test(pathname));
  return match ? match[1] : [];
}

/** Boots the agent once, as an anonymous visitor the agent may resolve from its own storage. */
export function start(): void {
  window.pendo?.initialize({
    visitor: { id: '' },
    location: {
      transforms: [
        /* Routing never uses the fragment; only the channel link ticket travels in it. */
        { attr: 'hash', action: 'Clear' },
        { attr: 'search', action: 'ExcludeKeys', data: excluded },
      ],
    },
  });
}

export function identify(user: TUser): void {
  if (!user.id) {
    return;
  }
  window.pendo?.identify({
    visitor: {
      id: user.id,
      email: user.email,
      full_name: user.name,
      username: user.username,
      role: user.role,
      provider: user.provider,
      emailVerified: user.emailVerified,
      twoFactorEnabled: user.twoFactorEnabled,
      termsAccepted: user.termsAccepted,
      memoriesEnabled: user.personalization?.memories,
      statefulCodeEnvironment: user.personalization?.statefulCodeEnvironment,
      tenantId: user.tenantId,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    },
    /* Only multi-tenant deployments have an account to report. */
    ...(user.tenantId ? { account: { id: user.tenantId, tenantId: user.tenantId } } : {}),
  });
}

/** Starts a fresh anonymous visitor so the next account is not tracked as this one. */
export function clear(): void {
  window.pendo?.clearSession?.();
}
