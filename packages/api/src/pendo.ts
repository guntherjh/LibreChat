/**
 * Pendo Track Events for server-side outcomes.
 *
 * Nothing is sent unless `PENDO_TRACK_EVENT_SECRET` holds the Pendo integration key.
 * `PENDO_DATA_HOST` overrides the data host. Delivery is fire-and-forget: a rejected,
 * slow, or failed request is logged and never changes the response it describes.
 */
import { logger } from '@librechat/data-schemas';
import type { NextFunction, Request, Response } from 'express';

const DEFAULT_HOST = 'data.pendo-security.pendo-dev.com';
const TIMEOUT_MS = 5000;
const SYSTEM_ID = 'system';

export type TrackValue = string | number | boolean | string[];
export type TrackProperties = Record<string, TrackValue | null | undefined>;

/** Identity fields read from `req.user` or a record standing in for it. */
export interface TrackUser {
  id?: string;
  _id?: { toString(): string } | string;
  tenantId?: string;
}

export type TrackRequest = Request & { user?: TrackUser };

export interface TrackOptions {
  /**
   * Builds the event properties from the request and the JSON body sent with a 2xx
   * response. Returning `null` skips a success response that is not this event.
   */
  properties?: (req: TrackRequest, body: unknown, res: Response) => TrackProperties | null;
  /** Identity for routes that answer before `req.user` exists, such as a password reset. */
  user?: (req: TrackRequest, body: unknown) => TrackUser | null | undefined;
}

function idOf(user: TrackUser | null | undefined): string {
  const id = user?.id ?? user?._id;
  return id != null && String(id) !== '' ? String(id) : SYSTEM_ID;
}

function compact(properties: TrackProperties): Record<string, TrackValue> {
  const result: Record<string, TrackValue> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (value != null) {
      result[key] = value;
    }
  }
  return result;
}

/** Sends one Track Event for `user`, or for the `system` visitor when no user is known. */
export function trackEvent(
  user: TrackUser | null | undefined,
  event: string,
  properties: TrackProperties = {},
): void {
  const key = process.env.PENDO_TRACK_EVENT_SECRET;
  if (!key) {
    return;
  }
  const host = process.env.PENDO_DATA_HOST || DEFAULT_HOST;
  const payload = JSON.stringify({
    type: 'track',
    event,
    visitorId: idOf(user),
    accountId: user?.tenantId || SYSTEM_ID,
    timestamp: Date.now(),
    properties: compact(properties),
  });
  fetch(`https://${host}/data/track`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-pendo-integration-key': key },
    body: payload,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
    .then((response) => {
      if (!response.ok) {
        logger.warn(`[pendo] Track event "${event}" was rejected with status ${response.status}`);
      }
    })
    .catch((error: unknown) => {
      logger.warn(`[pendo] Track event "${event}" could not be sent`, {
        name: error instanceof Error ? error.name : 'unknown',
      });
    });
}

/**
 * Route middleware that sends `event` once the response finishes with a 2xx status.
 * Place it after authentication and before the handler that answers the request.
 */
export function trackOnSuccess(event: string, options: TrackOptions = {}) {
  return (req: TrackRequest, res: Response, next: NextFunction): void => {
    const initial = req.user;
    let body: unknown;
    const json: Response['json'] = res.json.bind(res);
    res.json = (payload) => {
      body = payload;
      return json(payload);
    };
    res.once('finish', () => {
      if (res.statusCode < 200 || res.statusCode >= 300) {
        return;
      }
      try {
        const properties = options.properties ? options.properties(req, body, res) : {};
        if (properties == null) {
          return;
        }
        const user = options.user ? options.user(req, body) : (req.user ?? initial);
        trackEvent(user, event, properties);
      } catch (error) {
        logger.warn(`[pendo] Track event "${event}" could not be built`, {
          name: error instanceof Error ? error.name : 'unknown',
        });
      }
    });
    next();
  };
}
