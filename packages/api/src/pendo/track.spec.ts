import { trackEvent } from './track';

const env = { ...process.env };

describe('trackEvent', () => {
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    fetchSpy = jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null));
  });

  afterEach(() => {
    process.env = { ...env };
    fetchSpy.mockRestore();
  });

  it('does nothing without an integration key', () => {
    delete process.env.PENDO_TRACK_EVENT_SECRET;
    trackEvent('Agent created', { id: 'user-1' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('posts the event with the user and tenant as visitor and account', () => {
    process.env.PENDO_TRACK_EVENT_SECRET = 'test-key';
    process.env.PENDO_DATA_HOST = 'data.example.com';
    trackEvent('Agent created', { id: 'user-1', tenantId: 'tenant-1' }, { tool_count: 2 });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://data.example.com/data/track');
    expect(init.headers).toEqual({
      'Content-Type': 'application/json',
      'x-pendo-integration-key': 'test-key',
    });
    expect(JSON.parse(init.body as string)).toEqual({
      type: 'track',
      event: 'Agent created',
      visitorId: 'user-1',
      accountId: 'tenant-1',
      timestamp: expect.any(Number),
      properties: { tool_count: 2 },
    });
  });

  it('reads the visitor from a document id and drops absent properties', () => {
    process.env.PENDO_TRACK_EVENT_SECRET = 'test-key';
    trackEvent('Email verified', { _id: { toString: () => 'doc-1' } }, { provider: undefined });

    const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string);
    expect(body.visitorId).toBe('doc-1');
    expect(body.accountId).toBe('system');
    expect(body.properties).toEqual({});
  });

  it('never throws when the request fails', async () => {
    process.env.PENDO_TRACK_EVENT_SECRET = 'test-key';
    fetchSpy.mockRejectedValue(new Error('offline'));
    expect(() => trackEvent('Signed in', { id: 'user-1' })).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));
  });
});
