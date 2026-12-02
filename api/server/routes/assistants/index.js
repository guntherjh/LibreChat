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

/** Names the Pendo Agent Analytics visitor and conversation of each chat turn; runs after
 *  `requireJwtAuth` so the authenticated user is known. */
const identify = middleware((req) => ({
  // TODO: map to the visitor id your Pendo web snippet uses
  visitorId: req.user?.id,
  // TODO: map to the Pendo account id
  accountId: req.user?.tenantId,
  // TODO: a new conversation gets its id inside the chat controller, so its first turn has none
  conversationId: req.body?.conversationId,
}));

router.use('/v1/', v1);
router.use('/v1/chat', identify, chatV1);
router.use('/v2/', v2);
router.use('/v2/chat', identify, chatV2);

module.exports = router;
