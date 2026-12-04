const express = require('express');
const {
  limiterCache,
  requirePreAuthTenantContext,
  createSetBalanceConfig,
  requireTwoFactorSetupToken,
  requireTwoFactorSetupSignOutToken,
  createTwoFactorManagementLimiter,
  forceRefreshCloudFrontAuthCookies,
  blockTwoFactorDisableWhenRequired,
  requireTwoFactorSetupAcknowledgementToken,
  requireTwoFactorSetupFinalizationToken,
} = require('@librechat/api');
const { trackOnSuccess } = require('@librechat/api/pendo');
const {
  resetPasswordRequestController,
  resetPasswordController,
  registrationController,
  graphTokenController,
  refreshController,
} = require('~/server/controllers/AuthController');
const {
  regenerateBackupCodes,
  disable2FA,
  confirm2FA,
  enable2FA,
  verify2FA,
} = require('~/server/controllers/TwoFactorController');
const {
  listPasskeys,
  updatePasskey,
  removePasskey,
  authenticatePasskey,
  loginPasskeyOptions,
  registerPasskeyOptions,
  registerPasskeyVerify,
} = require('~/server/controllers/auth/PasskeyController');
const {
  verify2FAWithTempToken,
  confirm2FASetupWithTempToken,
  acknowledge2FASetup,
  finalize2FASetup,
  cancel2FASetup,
} = require('~/server/controllers/auth/TwoFactorAuthController');
const { logoutController } = require('~/server/controllers/auth/LogoutController');
const { loginController } = require('~/server/controllers/auth/LoginController');
const { findBalanceByUser, upsertBalanceFields } = require('~/models');
const { getAppConfig } = require('~/server/services/Config');
const middleware = require('~/server/middleware');

const setBalanceConfig = createSetBalanceConfig({
  getAppConfig,
  findBalanceByUser,
  upsertBalanceFields,
});

const router = express.Router();
const twoFactorManagementLimiter = createTwoFactorManagementLimiter({
  getAppConfig: () => getAppConfig({ baseOnly: true }),
  store: limiterCache('two_factor_management_user_limiter'),
});
const getCloudFrontAuthCookieRefreshResult = (req, res) => {
  const warmedResult = req.cloudFrontAuthCookieRefreshResult;
  if (warmedResult && (warmedResult.attempted || !warmedResult.enabled)) {
    return warmedResult;
  }

  return forceRefreshCloudFrontAuthCookies(req, res, req.user);
};

const ldapAuth = !!process.env.LDAP_URL && !!process.env.LDAP_USER_SEARCH_BASE;
/** A sign-in that still needs a 2FA step answers 200 without a session, so it is not counted. */
const unlessTwoFactorPending = (properties) => (_req, body) =>
  body?.twoFAPending === true ? null : properties;

//Local
router.post(
  '/logout',
  middleware.requireJwtAuth,
  trackOnSuccess('User signed out'),
  logoutController,
);
router.post(
  '/login',
  requirePreAuthTenantContext,
  middleware.logHeaders,
  middleware.requireSameOrigin,
  middleware.loginLimiter,
  middleware.checkBan,
  middleware.validateEmailLogin,
  ldapAuth ? middleware.requireLdapAuth : middleware.requireLocalAuth,
  trackOnSuccess('User signed in', {
    properties: unlessTwoFactorPending({ method: ldapAuth ? 'ldap' : 'local' }),
  }),
  setBalanceConfig,
  loginController,
);
router.post('/refresh', refreshController);
router.post('/cloudfront/refresh', middleware.requireJwtAuth, (req, res) => {
  const result = getCloudFrontAuthCookieRefreshResult(req, res);
  if (!result.enabled) {
    return res.sendStatus(404);
  }

  const status = result.refreshed ? 200 : 500;
  return res.status(status).json({
    ok: result.refreshed,
    expiresInSec: result.expiresInSec,
    refreshAfterSec: result.refreshAfterSec,
  });
});
router.post(
  '/register',
  requirePreAuthTenantContext,
  middleware.registerLimiter,
  middleware.checkBan,
  middleware.checkInviteUser,
  middleware.validateRegistration,
  registrationController,
);
router.post(
  '/requestPasswordReset',
  requirePreAuthTenantContext,
  middleware.resetPasswordLimiter,
  middleware.checkBan,
  middleware.validatePasswordReset,
  trackOnSuccess('Password reset requested'),
  resetPasswordRequestController,
);
router.post(
  '/resetPassword',
  requirePreAuthTenantContext,
  middleware.resetPasswordSubmissionLimiter,
  middleware.checkBan,
  middleware.validatePasswordReset,
  trackOnSuccess('Password reset completed', {
    user: (req) => ({ id: typeof req.body?.userId === 'string' ? req.body.userId : undefined }),
  }),
  resetPasswordController,
);

router.post('/2fa/enable', middleware.requireJwtAuth, twoFactorManagementLimiter, enable2FA);
router.post('/2fa/verify', middleware.requireJwtAuth, twoFactorManagementLimiter, verify2FA);
router.post(
  '/2fa/setup',
  requirePreAuthTenantContext,
  middleware.setTwoFactorTempUser,
  middleware.twoFactorSetupLimiter,
  middleware.checkBan,
  requireTwoFactorSetupToken,
  middleware.blockRetiredSetupToken,
  enable2FA,
);
router.post(
  '/2fa/setup/confirm',
  requirePreAuthTenantContext,
  middleware.setTwoFactorTempUser,
  middleware.twoFactorTempLimiter,
  middleware.checkBan,
  requireTwoFactorSetupToken,
  middleware.blockRetiredSetupToken,
  confirm2FASetupWithTempToken,
);
router.post(
  '/2fa/setup/acknowledge',
  requirePreAuthTenantContext,
  middleware.setTwoFactorAcknowledgementTempUser,
  middleware.twoFactorSetupLimiter,
  middleware.checkBan,
  requireTwoFactorSetupAcknowledgementToken,
  acknowledge2FASetup,
);
router.post(
  '/2fa/setup/finalize',
  requirePreAuthTenantContext,
  middleware.setTwoFactorFinalizationTempUser,
  middleware.twoFactorSetupLimiter,
  middleware.checkBan,
  requireTwoFactorSetupFinalizationToken,
  trackOnSuccess('Two-factor setup completed'),
  finalize2FASetup,
);
router.post(
  '/2fa/setup/cancel',
  requirePreAuthTenantContext,
  middleware.requireSameOrigin,
  middleware.setTwoFactorTempUser,
  middleware.twoFactorSetupLimiter,
  middleware.checkBan,
  requireTwoFactorSetupSignOutToken,
  middleware.blockRetiredSetupToken,
  cancel2FASetup,
);
router.post(
  '/2fa/verify-temp',
  requirePreAuthTenantContext,
  middleware.requireSameOrigin,
  middleware.setTwoFactorTempUser,
  middleware.twoFactorTempLimiter,
  middleware.checkBan,
  trackOnSuccess('Two-factor sign-in verified', {
    properties: (req) => ({ method: req.body?.backupCode ? 'backup_code' : 'totp' }),
  }),
  verify2FAWithTempToken,
);
router.post(
  '/2fa/confirm',
  middleware.requireJwtAuth,
  twoFactorManagementLimiter,
  trackOnSuccess('Two-factor enabled'),
  confirm2FA,
);
router.post(
  '/2fa/disable',
  middleware.requireJwtAuth,
  twoFactorManagementLimiter,
  blockTwoFactorDisableWhenRequired,
  trackOnSuccess('Two-factor disabled'),
  disable2FA,
);
router.post(
  '/2fa/backup/regenerate',
  middleware.requireJwtAuth,
  twoFactorManagementLimiter,
  trackOnSuccess('Backup codes regenerated'),
  regenerateBackupCodes,
);

/* Passkeys (WebAuthn) */
router.post(
  '/passkey/login/options',
  requirePreAuthTenantContext,
  middleware.logHeaders,
  middleware.passkeyLimiter,
  middleware.checkBan,
  loginPasskeyOptions,
);
router.post(
  '/passkey/login/verify',
  requirePreAuthTenantContext,
  middleware.logHeaders,
  middleware.requireSameOrigin,
  middleware.passkeyLimiter,
  middleware.checkBan,
  authenticatePasskey,
  trackOnSuccess('Passkey sign-in completed', { properties: unlessTwoFactorPending({}) }),
  setBalanceConfig,
  loginController,
);
router.get('/passkey', middleware.requireJwtAuth, listPasskeys);
router.post(
  '/passkey/register/options',
  middleware.requireJwtAuth,
  middleware.passkeyStepUpLimiter,
  registerPasskeyOptions,
);
router.post(
  '/passkey/register/verify',
  middleware.requireJwtAuth,
  middleware.passkeyStepUpLimiter,
  trackOnSuccess('Passkey registered'),
  registerPasskeyVerify,
);
router.patch('/passkey/:passkeyId', middleware.requireJwtAuth, updatePasskey);
router.delete(
  '/passkey/:passkeyId',
  middleware.requireJwtAuth,
  middleware.passkeyStepUpLimiter,
  trackOnSuccess('Passkey deleted'),
  removePasskey,
);

router.get('/graph-token', middleware.requireJwtAuth, graphTokenController);

module.exports = router;
