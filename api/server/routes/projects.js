const express = require('express');
const { createProjectHandlers } = require('@librechat/api');
const { trackOnSuccess } = require('@librechat/api/pendo');
const { configMiddleware, requireJwtAuth } = require('~/server/middleware');
const db = require('~/models');

const router = express.Router();
const handlers = createProjectHandlers({
  listChatProjects: db.listChatProjects,
  createChatProject: db.createChatProject,
  getChatProject: db.getChatProject,
  updateChatProject: db.updateChatProject,
  deleteChatProject: db.deleteChatProject,
  assignConversationToProject: db.assignConversationToProject,
  addChatProjectFile: db.addChatProjectFile,
  removeChatProjectFile: db.removeChatProjectFile,
  getProjectFiles: db.getProjectFiles,
  getAvailableProjectFiles: db.getAvailableProjectFiles,
});
router.use(requireJwtAuth);
router.get('/', handlers.listProjects);
router.post('/', configMiddleware, trackOnSuccess('Project created'), handlers.createProject);
router.put(
  '/conversations/:conversationId',
  trackOnSuccess('Conversation assigned to project', {
    properties: (req) => ({ assigned: req.body?.projectId != null }),
  }),
  handlers.assignConversationToProject,
);
router.get('/:projectId/files/available', handlers.listAvailableProjectFiles);
router.get('/:projectId/files', handlers.listProjectFiles);
router.post(
  '/:projectId/files',
  configMiddleware,
  trackOnSuccess('File added to project'),
  handlers.addProjectFile,
);
router.delete(
  '/:projectId/files/:fileId',
  trackOnSuccess('File removed from project'),
  handlers.removeProjectFile,
);
router.get('/:projectId', handlers.getProject);
router.patch(
  '/:projectId',
  configMiddleware,
  trackOnSuccess('Project updated', {
    properties: (req) => ({ fields: Object.keys(req.body ?? {}) }),
  }),
  handlers.updateProject,
);
router.delete('/:projectId', trackOnSuccess('Project deleted'), handlers.deleteProject);

module.exports = router;
