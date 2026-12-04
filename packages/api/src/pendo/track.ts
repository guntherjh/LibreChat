import { logger } from '@librechat/data-schemas';

const DEFAULT_HOST = 'data.pendo-security.pendo-dev.com';
const TIMEOUT_MS = 5000;

export type TrackValue = string | number | boolean | null | undefined;
export type TrackProperties = Record<string, TrackValue>;

/** The identity fields read from `req.user` or a stored user record. */
export interface TrackUser {
  id?: string;
  _id?: string | { toString(): string };
  tenantId?: string | null;
}

/** Drops absent values so the payload stays within Pendo's property size limit. */
function compact(properties: TrackProperties): Record<string, string | number | boolean> {
  const result: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value != null) {
      result[key] = value;
    }
  }
  return result;
}

/**
 * Sends a Pendo Track Event from the server. Fire-and-forget: it never throws and never delays
 * the caller, and it does nothing unless `PENDO_TRACK_EVENT_SECRET` is set.
 */
export function trackEvent(
  event: string,
  user: TrackUser | null | undefined,
  properties: TrackProperties = {},
): void {
  try {
    const secret = process.env.PENDO_TRACK_EVENT_SECRET;
    if (!secret) {
      return;
    }
    const host = process.env.PENDO_DATA_HOST || DEFAULT_HOST;
    const visitorId = user?.id ?? user?._id?.toString();
    const body = JSON.stringify({
      type: 'track',
      event,
      visitorId: visitorId || 'system',
      accountId: user?.tenantId || 'system',
      timestamp: Date.now(),
      properties: compact(properties),
    });
    fetch(`https://${host}/data/track`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-pendo-integration-key': secret },
      body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
      .then((response) => {
        if (!response.ok) {
          logger.warn(`[trackEvent] Pendo rejected "${event}" [status: ${response.status}]`);
        }
      })
      .catch((error: Error) => {
        logger.warn(`[trackEvent] Failed to send "${event}": ${error.name}`);
      });
  } catch (error) {
    logger.warn(`[trackEvent] Failed to build "${event}"`, error);
  }
}
