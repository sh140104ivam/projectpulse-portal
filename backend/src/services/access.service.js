const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');

/**
 * Row-level visibility rules (applied on top of route-level RBAC):
 *  - Admin   -> every project
 *  - Manager -> projects they manage
 *  - Client  -> projects assigned to them
 */
function scopeFor(user) {
  if (user.role === 'Admin') return {};
  if (user.role === 'Manager') return { managerId: user.id };
  return { clientId: user.id };
}

// Admins can write anywhere; Managers only on projects they manage; Clients never.
function canWrite(user, project) {
  if (user.role === 'Admin') return true;
  return user.role === 'Manager' && project.managerId === user.id;
}

// Returns 404 (not 403) for projects outside the user's scope so IDs can't be probed.
async function findProjectOrThrow(user, projectId, include) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, ...scopeFor(user) },
    ...(include ? { include } : {}),
  });
  if (!project) throw new ApiError(404, 'Project not found');
  return project;
}

async function requireWriteAccess(user, projectId, include) {
  const project = await findProjectOrThrow(user, projectId, include);
  if (!canWrite(user, project)) throw new ApiError(403, 'You do not have permission to modify this project');
  return project;
}

async function findTaskOrThrow(user, taskId) {
  const task = await prisma.task.findFirst({
    where: { id: taskId, project: scopeFor(user) },
    include: { project: true, assignee: { select: { id: true, name: true, role: true } } },
  });
  if (!task) throw new ApiError(404, 'Task not found');
  return task;
}

async function requireTaskWriteAccess(user, taskId) {
  const task = await findTaskOrThrow(user, taskId);
  if (!canWrite(user, task.project)) throw new ApiError(403, 'You do not have permission to modify this task');
  return task;
}

module.exports = {
  scopeFor,
  canWrite,
  findProjectOrThrow,
  requireWriteAccess,
  findTaskOrThrow,
  requireTaskWriteAccess,
};
