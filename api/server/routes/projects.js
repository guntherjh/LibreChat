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
const projectProperties = (req) => ({ project_id: req.params.projectId });

router.use(requireJwtAuth);
router.get('/', handlers.listProjects);
router.post('/', configMiddleware, trackOnSuccess('Project created'), handlers.createProject);
router.put(
  '/conversations/:conversationId',
  trackOnSuccess('Chat added to project', {
    /** A null `projectId` moves the chat out of its project instead. */
    when: (req) => req.body?.projectId != null,
    properties: (req) => ({ project_id: req.body.projectId }),
  }),
  handlers.assignConversationToProject,
);
router.get('/:projectId/files/available', handlers.listAvailableProjectFiles);
router.get('/:projectId/files', handlers.listProjectFiles);
router.post(
  '/:projectId/files',
  configMiddleware,
  trackOnSuccess('File added to project', { properties: projectProperties }),
  handlers.addProjectFile,
);
router.delete('/:projectId/files/:fileId', handlers.removeProjectFile);
router.get('/:projectId', handlers.getProject);
router.patch('/:projectId', configMiddleware, handlers.updateProject);
router.delete(
  '/:projectId',
  trackOnSuccess('Project deleted', { properties: projectProperties }),
  handlers.deleteProject,
);

module.exports = router;
