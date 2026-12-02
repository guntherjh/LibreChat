const { createEnrollmentControllers, clearCloudFrontCookies } = require('@librechat/api');
const { withTracking } = require('@librechat/api/pendo');
const {
  verifyTOTP,
  getTOTPSecret,
  verifyBackupCode,
  generateBackupCodes,
} = require('~/server/services/twoFactorService');
const { setAuthTokens } = require('~/server/services/AuthService');
const {
  getUserById,
  updateUser,
  updateTwoFactorEnrollment,
  findSession,
  deleteSession,
  deleteAllUserSessions,
  awaitAuthUserDocEviction,
} = require('~/models');

const controllers = createEnrollmentControllers({
  getUserById,
  getTOTPSecret,
  verifyTOTP,
  verifyBackupCode,
  generateBackupCodes,
  updateTwoFactorEnrollment,
  updateUser,
  findSession,
  deleteSession,
  deleteAllUserSessions,
  awaitAuthUserDocEviction,
  setAuthTokens,
  clearCloudFrontCookies,
});

module.exports = {
  ...controllers,
  verify2FAWithTempToken: withTracking(
    controllers.verify2FAWithTempToken,
    'Two-factor sign-in verified',
    {
      user: (_req, body) => body?.user,
      properties: (req) => ({ method: req.body?.token ? 'totp' : 'backup_code' }),
    },
  ),
};
