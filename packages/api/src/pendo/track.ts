import { logger } from '@librechat/data-schemas';

/** Values Pendo accepts for a Track Event property. */
export type TrackValue = string | number | boolean | null | undefined;

/** The signed-in user an event belongs to, as the client identifies them to Pendo. */
export interface TrackUser {
  id?: string | null;
  _id?: { toString(): string } | string | null;
  tenantId?: string | null;
}

const DEFAULT_HOST = 'data.pendo-security.pendo-dev.com';
const TIMEOUT_MS = 5000;

/** Pendo rejects property payloads over 512 bytes, so long strings are cut. */
const MAX_VALUE_LENGTH = 100;

function resolveVisitor(user?: TrackUser | null): string {
  const id = user?.id ?? user?._id?.toString();
  return id ? String(id) : 'system';
}

function clean(properties: Record<string, TrackValue>): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value == null) {
      continue;
    }
    result[key] = typeof value === 'string' ? value.slice(0, MAX_VALUE_LENGTH) : value;
  }
  return result;
}

async function send(body: string, host: string, key: string): Promise<void> {
  const response = await fetch(`https://${host}/data/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-pendo-integration-key': key },
    body,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) {
    logger.warn(`[pendo] Track Event was rejected with status ${response.status}`);
  }
}

/**
 * Sends a server-side Pendo Track Event without blocking the caller. The visitor and account
 * match what the client passes to `pendo.identify`: the user id, and the tenant when the
 * deployment has one. A no-op until `PENDO_TRACK_EVENT_SECRET` is set; never throws.
 */
export function trackEvent(
  event: string,
  user?: TrackUser | null,
  properties: Record<string, TrackValue> = {},
): void {
  const key = process.env.PENDO_TRACK_EVENT_SECRET;
  if (!key) {
    return;
  }
  try {
    const body = JSON.stringify({
      type: 'track',
      event,
      visitorId: resolveVisitor(user),
      accountId: user?.tenantId || 'system',
      timestamp: Date.now(),
      properties: clean(properties),
    });
    const host = process.env.PENDO_DATA_HOST || DEFAULT_HOST;
    send(body, host, key).catch((error: Error) => {
      logger.warn(`[pendo] Failed to send Track Event "${event}": ${error.message}`);
    });
  } catch (error) {
    logger.warn(`[pendo] Failed to build Track Event "${event}"`, error);
  }
}
