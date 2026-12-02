import { logger } from '@librechat/data-schemas';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { TrackProperties, TrackUser } from './track';
import { getSafeErrorMetadata } from '~/utils/errors';
import { trackEvent } from './track';

type TrackRequest = Request & { user?: TrackUser };

/** Reads the request and the JSON body the handler sent; the body is whatever it chose. */
type Reader<T> = (req: TrackRequest, body: unknown) => T;

export interface TrackOptions {
  /** Narrows which successful responses count as the event. */
  when?: Reader<boolean>;
  /** Read when the request arrives, before the handler can rewrite `req.body`. */
  properties?: (req: TrackRequest) => TrackProperties | undefined;
  /** Resolves the visitor when the request has no authenticated user, such as at sign-in. */
  user?: Reader<TrackUser | null | undefined>;
}

const noop: NextFunction = () => undefined;

function warn(event: string, error: unknown): void {
  logger.warn(`[pendo] Could not build track event "${event}"`, getSafeErrorMetadata(error));
}

function observe(event: string, options: TrackOptions, req: TrackRequest, res: Response): void {
  /** Without a response lifecycle (a stubbed response) there is no outcome to observe. */
  if (typeof res.once !== 'function') {
    return;
  }
  let properties: TrackProperties | undefined;
  try {
    properties = options.properties?.(req);
  } catch (error) {
    warn(event, error);
  }
  let body: unknown;
  if (options.when || options.user) {
    const json = res.json.bind(res);
    res.json = (payload) => {
      body = payload;
      return json(payload);
    };
  }
  res.once('finish', () => {
    if (res.statusCode < 200 || res.statusCode >= 300) {
      return;
    }
    try {
      if (options.when && !options.when(req, body)) {
        return;
      }
      const user = options.user ? options.user(req, body) : req.user;
      trackEvent(event, user, properties);
    } catch (error) {
      warn(event, error);
    }
  });
}

/**
 * Route middleware that records a Pendo Track Event once the rest of the chain answers
 * with a 2xx status, so the event follows the handler's own success decision.
 */
export function trackOnSuccess(event: string, options: TrackOptions = {}): RequestHandler {
  return (req, res, next) => {
    observe(event, options, req, res);
    next();
  };
}

/** Wraps a handler built elsewhere so it records `event` the way `trackOnSuccess` does. */
export function withTracking<Args extends [Request, Response, ...unknown[]], Result>(
  handler: (...args: Args) => Result,
  event: string,
  options: TrackOptions = {},
): (...args: Args) => Result {
  const track = trackOnSuccess(event, options);
  return (...args) => {
    track(args[0], args[1], noop);
    return handler(...args);
  };
}
