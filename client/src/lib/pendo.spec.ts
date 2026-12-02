import type { TUser } from 'librechat-data-provider';
import { clear, start, excluded, identify } from './pendo';

const user: TUser = {
  id: '65f1a2b3c4d5e6f7a8b9c0d1',
  username: 'sample',
  email: 'sample@example.com',
  name: 'Sample User',
  avatar: '',
  role: 'USER',
  provider: 'local',
  emailVerified: true,
  termsAccepted: false,
  twoFactorEnabled: false,
  personalization: { memories: true },
  createdAt: '2025-01-15T10:30:00Z',
  updatedAt: '2025-02-01T08:00:00Z',
};

const agent = () => ({ initialize: jest.fn(), identify: jest.fn(), clearSession: jest.fn() });

afterEach(() => {
  delete window.pendo;
});

describe('excluded', () => {
  it('drops credentials only on the routes that carry them, under any base path', () => {
    expect(excluded('?tempToken=x', { pathname: '/login/2fa' })).toEqual(['tempToken']);
    expect(excluded('?token=x', { pathname: '/chat/reset-password' })).toEqual([
      'token',
      'email',
      'userId',
    ]);
    expect(excluded('?token=x', { pathname: '/verify/' })).toEqual(['token', 'email', 'userId']);
    expect(excluded('?token=x', { pathname: '/c/new' })).toEqual([]);
  });

  it('keeps everything when the URL is missing', () => {
    expect(excluded('')).toEqual([]);
    expect(excluded('', {})).toEqual([]);
  });
});

describe('agent calls', () => {
  it('does nothing when the agent is absent', () => {
    expect(() => {
      start();
      identify(user);
      clear();
    }).not.toThrow();
  });

  it('initializes anonymously with the URL transforms', () => {
    const pendo = agent();
    window.pendo = pendo;
    start();
    expect(pendo.initialize).toHaveBeenCalledWith({
      visitor: { id: '' },
      location: {
        transforms: [
          { attr: 'hash', action: 'Clear' },
          { attr: 'search', action: 'ExcludeKeys', data: excluded },
        ],
      },
    });
  });

  it('identifies the visitor, and the account only with a tenant', () => {
    const pendo = agent();
    window.pendo = pendo;
    identify(user);
    const [options] = pendo.identify.mock.calls[0];
    expect(options.visitor).toMatchObject({
      id: user.id,
      email: user.email,
      full_name: user.name,
      memoriesEnabled: true,
      termsAccepted: false,
    });
    expect(options).not.toHaveProperty('account');

    identify({ ...user, tenantId: 'tenant_1' });
    expect(pendo.identify.mock.calls[1][0].account).toEqual({
      id: 'tenant_1',
      tenantId: 'tenant_1',
    });
  });

  it('skips a user without an id', () => {
    const pendo = agent();
    window.pendo = pendo;
    identify({ ...user, id: '' });
    expect(pendo.identify).not.toHaveBeenCalled();
  });

  it('clears the session only once the agent provides it', () => {
    window.pendo = { initialize: jest.fn(), identify: jest.fn() };
    expect(() => clear()).not.toThrow();
    const pendo = agent();
    window.pendo = pendo;
    clear();
    expect(pendo.clearSession).toHaveBeenCalledTimes(1);
  });
});
