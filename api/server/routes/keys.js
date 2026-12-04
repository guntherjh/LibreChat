const express = require('express');
const { trackOnSuccess } = require('@librechat/api/pendo');
const { updateUserKey, deleteUserKey, getUserKeyExpiry } = require('~/models');
const { configMiddleware, requireJwtAuth } = require('~/server/middleware');

const router = express.Router();
const trackKeySaved = trackOnSuccess('Provider API key saved', {
  properties: (req) => ({
    endpoint: typeof req.body?.name === 'string' ? req.body.name : undefined,
    has_expiry: req.body?.expiresAt != null,
  }),
});
const trackKeysRevoked = trackOnSuccess('Provider keys revoked');

router.put('/', requireJwtAuth, configMiddleware, trackKeySaved, async (req, res) => {
  if (req.body == null || typeof req.body !== 'object') {
    return res.status(400).send({ error: 'Invalid request body.' });
  }
  const { name, value, expiresAt } = req.body;
  await updateUserKey({
    userId: req.user.id,
    name,
    value,
    expiresAt,
    writeFormat: req.config?.credentials?.writeFormat,
  });
  res.status(201).send();
});

router.delete('/:name', requireJwtAuth, async (req, res) => {
  const { name } = req.params;
  await deleteUserKey({ userId: req.user.id, name });
  res.status(204).send();
});

router.delete('/', requireJwtAuth, trackKeysRevoked, async (req, res) => {
  const { all } = req.query;

  if (all !== 'true') {
    return res.status(400).send({ error: 'Specify either all=true to delete.' });
  }

  await deleteUserKey({ userId: req.user.id, all: true });

  res.status(204).send();
});

router.get('/', requireJwtAuth, async (req, res) => {
  const { name } = req.query;
  const response = await getUserKeyExpiry({ userId: req.user.id, name });
  res.status(200).send(response);
});

module.exports = router;
