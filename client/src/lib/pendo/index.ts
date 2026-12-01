import type { TBalanceResponse, TUser, TUserTermsResponse } from 'librechat-data-provider';

/** Fields the user response carries (`PUBLIC_USER_RESPONSE_FIELDS`) that `TUser` does not declare. */
export type Visitor = TUser & { emailVerified?: boolean; termsAccepted?: boolean };

/**
 * Credentials that reach the query string, keyed by the route that receives them. A transform runs
 * on every recorded URL, so generic names such as `token` are only stripped on their own route.
 * The pattern matches the end of the path, so a deployment base path still matches.
 */
const credentials: Array<[RegExp, string[]]> = [
  [/\/login\/2fa\/?$/, ['tempToken']],
  [/\/reset-password\/?$/, ['token']],
  [/\/verify\/?$/, ['token', 'email']],
  [/\/register\/?$/, ['token']],
];

/** Query keys to drop from the URL the agent records for `pathname`. */
export function excludedKeys(pathname: string): string[] {
  const match = credentials.find(([route]) => route.test(pathname));
  return match ? match[1] : [];
}

/**
 * Boots the agent once with an anonymous visitor; `identify` registers the signed-in user.
 * The router never reads the fragment, and the channel link ticket arrives in it, so the
 * recorded URL drops the fragment entirely.
 */
export function initialize(): void {
  window.pendo?.initialize({
    visitor: { id: '' },
    location: {
      transforms: [
        { attr: 'hash', action: 'Clear' },
        {
          attr: 'search',
          action: 'ExcludeKeys',
          data: (_search, url) => excludedKeys(url.pathname),
        },
      ],
    },
  });
}

const toTime = (value: Date | string | null | undefined): string | undefined =>
  value instanceof Date ? value.toISOString() : (value ?? undefined);

export function identify(
  user: Visitor,
  balance?: TBalanceResponse,
  terms?: TUserTermsResponse,
): void {
  const visitor = {
    id: user.id,
    email: user.email,
    full_name: user.name,
    username: user.username,
    role: user.role,
    provider: user.provider,
    tenantId: user.tenantId,
    emailVerified: user.emailVerified,
    twoFactorEnabled: user.twoFactorEnabled,
    termsAccepted: user.termsAccepted ?? terms?.termsAccepted,
    termsAcceptedAt: toTime(terms?.termsAcceptedAt),
    memoriesEnabled: user.personalization?.memories,
    statefulCodeEnvironment: user.personalization?.statefulCodeEnvironment,
    plugins: user.plugins,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
    tokenCredits: balance?.tokenCredits,
    autoRefillEnabled: balance?.autoRefillEnabled,
  };
  /** Only multi-tenant deployments have an account to group visitors under. */
  const account = user.tenantId ? { id: user.tenantId, tenantId: user.tenantId } : undefined;
  window.pendo?.identify(account ? { visitor, account } : { visitor });
}

/** Starts a fresh anonymous visitor so the next sign-in is not tracked as this user. */
export function clear(): void {
  window.pendo?.clearSession?.();
}
