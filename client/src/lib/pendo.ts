import type { TUser, TBalanceResponse, TUserTermsResponse } from 'librechat-data-provider';

/** The user response carries these fields, though `TUser` does not declare them. */
type Profile = TUser & { emailVerified?: boolean; termsAccepted?: boolean };

/** Auth links put single-use credentials (and the address they were sent to) in the query. */
const AUTH_ROUTE = /\/(?:login\/2fa|reset-password|verify|register)\/?$/;
const AUTH_KEYS = ['token', 'tempToken', 'userId', 'email'];

/**
 * Keeps credentials out of the URLs Pendo records; the browser URL is untouched. `token`,
 * `userId` and `email` are common names, so they are dropped only on the auth routes that carry
 * them. The fragment never routes (the router is path-based), and `/channels/link` carries its
 * ticket there, so it is cleared everywhere. A transform must never throw: Pendo would fall back to
 * recording the untransformed URL.
 */
const transforms: PendoTransform[] = [
  {
    attr: 'search',
    action: 'ExcludeKeys',
    data: (_search: string, url?: { pathname?: string }) =>
      AUTH_ROUTE.test(String(url?.pathname ?? '')) ? AUTH_KEYS : ['tempToken'],
  },
  { attr: 'hash', action: 'Clear' },
];

/** Last identity sent, so refetches that change nothing do not resend metadata. */
let sent = '';

/** Boots the agent once with an anonymous visitor; Pendo reuses a stored visitor when present. */
export function initializePendo(): void {
  window.pendo?.initialize({ visitor: { id: '' }, location: { transforms } });
}

const toIso = (value?: Date | string | null): string | undefined =>
  value instanceof Date ? value.toISOString() : (value ?? undefined);

/** Registers the signed-in user, and their tenant as the account when the deployment has one. */
export function identifyPendo(
  user: Profile,
  terms?: TUserTermsResponse,
  balance?: TBalanceResponse,
): void {
  const options: PendoOptions = {
    visitor: {
      id: user.id,
      email: user.email,
      full_name: user.name,
      username: user.username,
      role: user.role,
      provider: user.provider,
      emailVerified: user.emailVerified,
      twoFactorEnabled: user.twoFactorEnabled,
      termsAccepted: terms?.termsAccepted ?? user.termsAccepted,
      termsAcceptedAt: toIso(terms?.termsAcceptedAt),
      memoriesEnabled: user.personalization?.memories,
      statefulCodeEnvironment: user.personalization?.statefulCodeEnvironment,
      tenantId: user.tenantId,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      tokenCredits: balance?.tokenCredits,
      autoRefillEnabled: balance?.autoRefillEnabled,
    },
  };
  if (user.tenantId) {
    options.account = { id: user.tenantId };
  }
  const payload = JSON.stringify(options);
  if (payload === sent) {
    return;
  }
  sent = payload;
  window.pendo?.identify(options);
}

/** Starts a fresh anonymous visitor so the next sign-in is not tracked as the previous user. */
export function clearPendo(): void {
  sent = '';
  if (typeof window.pendo?.clearSession === 'function') {
    window.pendo.clearSession();
  }
}
