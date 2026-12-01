import type { TUser } from 'librechat-data-provider';
import { clear, identify, initialize, excludedKeys } from './index';

const agent = { initialize: jest.fn(), identify: jest.fn(), clearSession: jest.fn() };

const user: TUser = {
  id: 'u1',
  username: 'ada',
  email: 'ada@example.com',
  name: 'Ada',
  avatar: '',
  role: 'USER',
  provider: 'local',
  plugins: ['dalle'],
  personalization: { memories: true },
  createdAt: '2024-01-15T09:30:00.000Z',
  updatedAt: '2024-06-10T14:00:00.000Z',
};

describe('pendo', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    window.pendo = agent;
  });

  afterEach(() => {
    window.pendo = undefined;
  });

  it('strips credentials only on the routes that receive them', () => {
    expect(excludedKeys('/login/2fa')).toEqual(['tempToken']);
    expect(excludedKeys('/chat/reset-password')).toEqual(['token']);
    expect(excludedKeys('/verify')).toEqual(['token', 'email']);
    expect(excludedKeys('/register')).toEqual(['token']);
    expect(excludedKeys('/c/new')).toEqual([]);
  });

  it('initializes an anonymous visitor with the URL transforms', () => {
    initialize();
    const [options] = agent.initialize.mock.calls[0];
    expect(options.visitor).toEqual({ id: '' });
    expect(options.location.transforms[0]).toEqual({ attr: 'hash', action: 'Clear' });
    expect(
      options.location.transforms[1].data('?token=a', new URL('https://x.test/verify')),
    ).toEqual(['token', 'email']);
  });

  it('omits the account without a tenant', () => {
    identify({ ...user, emailVerified: true }, { tokenCredits: 5, autoRefillEnabled: false });
    const [options] = agent.identify.mock.calls[0];
    expect(options.account).toBeUndefined();
    expect(options.visitor).toMatchObject({
      id: 'u1',
      full_name: 'Ada',
      emailVerified: true,
      memoriesEnabled: true,
    });
    expect(options.visitor).not.toHaveProperty('tokenCredits');
  });

  it('groups a tenant user under the tenant account', () => {
    identify({ ...user, tenantId: 't1' });
    expect(agent.identify.mock.calls[0][0].account).toEqual({ id: 't1', tenantId: 't1' });
  });

  it('does nothing without the agent', () => {
    window.pendo = undefined;
    expect(() => {
      initialize();
      identify(user);
      clear();
    }).not.toThrow();
  });
});
