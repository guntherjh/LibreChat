import { trackEvent } from './track';

describe('trackEvent', () => {
  const env = { ...process.env };
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(null, { status: 200 }));
  });

  afterEach(() => {
    process.env = { ...env };
    fetchMock.mockRestore();
  });

  it('sends nothing until the integration key is configured', () => {
    delete process.env.PENDO_TRACK_EVENT_SECRET;
    trackEvent('Agent created', { id: 'user-1' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('posts the event with the visitor and account the client identifies', () => {
    process.env.PENDO_TRACK_EVENT_SECRET = 'test-key';
    process.env.PENDO_DATA_HOST = 'data.example.com';
    trackEvent('Agent created', { id: 'user-1', tenantId: 'tenant-1' }, { tool_count: 2 });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://data.example.com/data/track');
    expect(init.headers['x-pendo-integration-key']).toBe('test-key');
    const body = JSON.parse(init.body);
    expect(body).toMatchObject({
      type: 'track',
      event: 'Agent created',
      visitorId: 'user-1',
      accountId: 'tenant-1',
      properties: { tool_count: 2 },
    });
    expect(typeof body.timestamp).toBe('number');
  });

  it('falls back to the document id and drops empty properties', () => {
    process.env.PENDO_TRACK_EVENT_SECRET = 'test-key';
    trackEvent('Email verified', { _id: { toString: () => 'user-2' } }, { model: undefined });

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body.visitorId).toBe('user-2');
    expect(body.accountId).toBe('system');
    expect(body.properties).toEqual({});
  });

  it('never throws when delivery fails', async () => {
    process.env.PENDO_TRACK_EVENT_SECRET = 'test-key';
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    expect(() => trackEvent('Prompt used', { id: 'user-3' })).not.toThrow();
    await new Promise((resolve) => setImmediate(resolve));
  });
});
