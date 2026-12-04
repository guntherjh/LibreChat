const express = require('express');
const { middleware } = require('pendo-server-sdk');
const { uaParser, checkBan, requireJwtAuth, configMiddleware } = require('~/server/middleware');
const router = express.Router();

const { v1 } = require('./v1');
const chatV1 = require('./chatV1');
const v2 = require('./v2');
const chatV2 = require('./chatV2');

router.use(requireJwtAuth);
router.use(checkBan);
router.use(uaParser);
router.use(configMiddleware);
/* Pendo Agent Analytics identity for Assistants chat turns. Registered after `requireJwtAuth`
 * because the SDK reads `req.user` when this middleware runs. */
router.use(
  middleware((req) => ({
    visitorId: req.user?.id, // TODO: map to the visitor id your Pendo web snippet uses
    accountId: req.user?.tenantId, // TODO: map to the Pendo account id
    // TODO: a new conversation sends no conversationId; the chat controller generates it later.
    conversationId: req.body?.conversationId,
  })),
);
router.use('/v1/', v1);
router.use('/v1/chat', chatV1);
router.use('/v2/', v2);
router.use('/v2/chat', chatV2);

module.exports = router;
