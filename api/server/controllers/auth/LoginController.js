const { createLoginController, clearCloudFrontCookies } = require('@librechat/api');
const { withTracking } = require('@librechat/api/pendo');
const { generate2FATempToken } = require('~/server/services/twoFactorService');
const { getUserById, deleteAllUserSessions } = require('~/models');
const { setAuthTokens } = require('~/server/services/AuthService');

/** A 2FA challenge also answers 200, but only a completed sign-in returns a session token. */
const loginController = withTracking(
  createLoginController({
    generate2FATempToken,
    getUserById,
    deleteAllUserSessions,
    setAuthTokens,
    clearCloudFrontCookies,
  }),
  'Signed in',
  {
    when: (_req, body) => typeof body?.token === 'string',
    properties: (req) => ({ provider: req.user?.provider }),
  },
);

module.exports = { loginController };
