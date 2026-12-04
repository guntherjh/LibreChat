import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { sendTrackEvent, trackOnSuccess, withTracking } from './index';

type FakeResponse = EventEmitter & { statusCode: number; json: (body: unknown) => FakeResponse };

function createResponse(): FakeResponse {
  const res = new EventEmitter() as FakeResponse;
  res.statusCode = 200;
  res.json = () => res;
  return res;
}

function finish(res: FakeResponse, statusCode: number, body?: unknown): Promise<void> {
  res.statusCode = statusCode;
  if (body !== undefined) {
    res.json(body);
  }
  res.emit('finish');
  return new Promise((resolve) => setImmediate(resolve));
}

describe('pendo track events', () => {
  const fetchMock = jest.fn();
  const env = { ...process.env };

  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = fetchMock as unknown as typeof fetch;
    process.env.PENDO_TRACK_EVENT_SECRET = 'test-integration-key';
    delete process.env.PENDO_DATA_HOST;
  });

  afterAll(() => {
    process.env = env;
  });

  const sentBody = () => JSON.parse(fetchMock.mock.calls[0][1].body);

  describe('sendTrackEvent', () => {
    it('does nothing until the integration key is configured', async () => {
      delete process.env.PENDO_TRACK_EVENT_SECRET;
      await sendTrackEvent('Signed in', { id: 'user-1' });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('posts the event with the visitor, account, and defined properties', async () => {
      await sendTrackEvent(
        'Agent created',
        { id: 'user-1', tenantId: 'tenant-1', role: 'USER' },
        { agent_id: 'agent-1', model: undefined },
      );

      const [url, init] = fetchMock.mock.calls[0];
      expect(url).toBe('https://data.pendo-security.pendo-dev.com/data/track');
      expect(init.headers['x-pendo-integration-key']).toBe('test-integration-key');
      expect(sentBody()).toEqual({
        type: 'track',
        event: 'Agent created',
        visitorId: 'user-1',
        accountId: 'tenant-1',
        timestamp: expect.any(Number),
        properties: { user_role: 'USER', agent_id: 'agent-1' },
      });
    });

    it('reads the visitor from a document id and falls back to system ids', async () => {
      process.env.PENDO_DATA_HOST = 'data.example.com';
      await sendTrackEvent('Email verified', { _id: { toString: () => 'doc-1' } });
      expect(fetchMock.mock.calls[0][0]).toBe('https://data.example.com/data/track');
      expect(sentBody()).toMatchObject({ visitorId: 'doc-1', accountId: 'system' });
    });

    it('resolves when delivery fails', async () => {
      fetchMock.mockRejectedValue(new Error('network down'));
      await expect(sendTrackEvent('Signed in', { id: 'user-1' })).resolves.toBeUndefined();
    });
  });

  describe('trackOnSuccess', () => {
    const run = (options?: Parameters<typeof trackOnSuccess>[1], req = {}) => {
      const res = createResponse();
      const next = jest.fn();
      const request = { user: { id: 'user-1' }, body: {}, ...req } as unknown as Request;
      trackOnSuccess('Project created', options)(request, res as unknown as Response, next);
      expect(next).toHaveBeenCalled();
      return res;
    };

    it('records the event once the handler answers with a 2xx status', async () => {
      await finish(run(), 201);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(sentBody()).toMatchObject({ event: 'Project created', visitorId: 'user-1' });
    });

    it('skips failed responses', async () => {
      await finish(run(), 400);
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('lets the sent body narrow the event and supply the visitor', async () => {
      const options = {
        when: (_req: Request, body: unknown) => (body as { token?: string })?.token != null,
        user: (_req: Request, body: unknown) => (body as { user?: { id: string } })?.user,
      };
      await finish(run(options), 200, { twoFAPending: true });
      expect(fetchMock).not.toHaveBeenCalled();

      await finish(run(options), 200, { token: 'session', user: { id: 'user-2' } });
      expect(sentBody()).toMatchObject({ visitorId: 'user-2' });
    });

    it('leaves a stubbed response without a lifecycle untouched', () => {
      const json = jest.fn();
      const res = { json } as unknown as Response;
      const next = jest.fn();
      trackOnSuccess('Project created', { when: () => true })({} as Request, res, next);
      expect(res.json).toBe(json);
      expect(next).toHaveBeenCalled();
    });

    it('reads properties before the handler runs', async () => {
      const req = { body: { projectId: 'project-1' } };
      const res = run({ properties: (request) => ({ project_id: request.body.projectId }) }, req);
      req.body.projectId = 'rewritten';
      await finish(res, 200);
      expect(sentBody().properties).toEqual({ project_id: 'project-1' });
    });
  });

  describe('withTracking', () => {
    it('observes the response and returns the wrapped handler result', async () => {
      const res = createResponse();
      const handler = jest.fn().mockReturnValue('result');
      const wrapped = withTracking(handler, 'Passkey registered');
      const req = { user: { id: 'user-1' } } as unknown as Request;

      expect(wrapped(req, res as unknown as Response)).toBe('result');
      expect(handler).toHaveBeenCalledWith(req, res);
      await finish(res, 200);
      expect(sentBody()).toMatchObject({ event: 'Passkey registered', visitorId: 'user-1' });
    });
  });
});
