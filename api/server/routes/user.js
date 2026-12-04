const express = require('express');
const {
  createUserPreferencesHandler,
  preAuthTenantMiddleware,
  requirePreAuthTenantContext,
} = require('@librechat/api');
const { trackOnSuccess } = require('@librechat/api/pendo');
const {
  updateUserPluginsController,
  resendVerificationController,
  getTermsStatusController,
  acceptTermsController,
  verifyEmailController,
  requestEmailChangeController,
  confirmEmailChangeController,
  deleteUserController,
  getUserController,
} = require('~/server/controllers/UserController');
const {
  verifyEmailLimiter,
  emailChangeLimiter,
  emailChangeSubmissionLimiter,
  emailChangeSubmissionIpLimiter,
  verifyEmailSubmissionLimiter,
  configMiddleware,
  strictConfigMiddleware,
  canDeleteAccount,
  requireJwtAuth,
} = require('~/server/middleware');

const settings = require('./settings');
const { updateUserStatefulCodeEnvironment } = require('~/models');

const router = express.Router();

const updateUserPreferences = createUserPreferencesHandler({
  updateStatefulCodeEnvironment: updateUserStatefulCodeEnvironment,
});

router.use('/settings', settings);
router.get('/', requireJwtAuth, getUserController);
router.patch(
  '/preferences',
  requireJwtAuth,
  configMiddleware,
  trackOnSuccess('Preferences updated', {
    properties: (req) => ({ fields: Object.keys(req.body ?? {}) }),
  }),
  updateUserPreferences,
);
router.get('/terms', requireJwtAuth, getTermsStatusController);
router.post(
  '/terms/accept',
  requireJwtAuth,
  trackOnSuccess('Terms accepted'),
  acceptTermsController,
);
router.post('/plugins', requireJwtAuth, updateUserPluginsController);
router.delete(
  '/delete',
  requireJwtAuth,
  canDeleteAccount,
  configMiddleware,
  trackOnSuccess('Account deleted'),
  deleteUserController,
);
router.post(
  '/email/change',
  requireJwtAuth,
  emailChangeLimiter,
  strictConfigMiddleware,
  trackOnSuccess('Email change requested'),
  requestEmailChangeController,
);
router.post(
  '/email/verify',
  emailChangeSubmissionIpLimiter,
  emailChangeSubmissionLimiter,
  confirmEmailChangeController,
);
router.post(
  '/verify',
  preAuthTenantMiddleware,
  requirePreAuthTenantContext,
  verifyEmailSubmissionLimiter,
  trackOnSuccess('Email verified'),
  verifyEmailController,
);
router.post(
  '/verify/resend',
  preAuthTenantMiddleware,
  requirePreAuthTenantContext,
  verifyEmailLimiter,
  resendVerificationController,
);

module.exports = router;
