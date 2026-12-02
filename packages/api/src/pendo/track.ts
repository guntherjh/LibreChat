import { logger } from '@librechat/data-schemas';
import { getSafeErrorMetadata } from '~/utils/errors';

/** A value Pendo accepts as a track event property. */
export type TrackValue = string | number | boolean | null | undefined;

export type TrackProperties = Record<string, TrackValue>;

/** The fields of a user record that identify the Pendo visitor and account. */
export interface TrackUser {
  id?: string;
  _id?: { toString(): string } | string;
  tenantId?: string | null;
  role?: string;
}

/** Used when an event has no user or tenant, as the Pendo Track API requires both ids. */
const SYSTEM_ID = 'system';
const DEFAULT_HOST = 'data.pendo-security.pendo-dev.com';
const TIMEOUT_MS = 5000;

function visitorOf(user?: TrackUser | null): string {
  const id = user?.id ?? user?._id;
  return id == null || id === '' ? SYSTEM_ID : id.toString();
}

function accountOf(user?: TrackUser | null): string {
  return user?.tenantId || SYSTEM_ID;
}

function clean(properties: TrackProperties): TrackProperties {
  const result: TrackProperties = {};
  for (const [name, value] of Object.entries(properties)) {
    if (value !== undefined) {
      result[name] = value;
    }
  }
  return result;
}

/**
 * Sends one server-side Pendo Track Event. A no-op until `PENDO_TRACK_EVENT_SECRET` is set;
 * `PENDO_DATA_HOST` overrides the Pendo data host. Never rejects: a failed delivery is logged
 * and dropped so analytics cannot change the outcome of the request that triggered it.
 */
export async function sendTrackEvent(
  event: string,
  user?: TrackUser | null,
  properties: TrackProperties = {},
): Promise<void> {
  const key = process.env.PENDO_TRACK_EVENT_SECRET;
  if (!key) {
    return;
  }
  const host = process.env.PENDO_DATA_HOST || DEFAULT_HOST;
  try {
    const response = await fetch(`https://${host}/data/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-pendo-integration-key': key },
      body: JSON.stringify({
        type: 'track',
        event,
        visitorId: visitorOf(user),
        accountId: accountOf(user),
        timestamp: Date.now(),
        properties: clean({ user_role: user?.role, ...properties }),
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      logger.warn(`[pendo] Track event "${event}" was rejected with status ${response.status}`);
    }
  } catch (error) {
    logger.warn(`[pendo] Track event "${event}" failed`, getSafeErrorMetadata(error));
  }
}

/** Fire-and-forget form of `sendTrackEvent` for request handlers. */
export function trackEvent(
  event: string,
  user?: TrackUser | null,
  properties?: TrackProperties,
): void {
  void sendTrackEvent(event, user, properties);
}
