const { canWrite } = require('../services/access.service');

const publicUser = (u) => (u ? { id: u.id, name: u.name, email: u.email, role: u.role } : null);

// Date-only deadlines are stored at UTC midnight, so "overdue" means before the start of today (UTC).
function startOfTodayUTC(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function isOverdue(task, today = startOfTodayUTC()) {
  return Boolean(task.dueDate) && task.status !== 'DONE' && new Date(task.dueDate) < today;
}

function taskStats(tasks) {
  const today = startOfTodayUTC();
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'DONE').length;
  const overdue = tasks.filter((t) => isOverdue(t, today)).length;
  return {
    total,
    done,
    active: total - done,
    overdue,
    completionRate: total ? Math.round((done / total) * 100) : 0,
  };
}

function projectDTO(project, user) {
  return {
    id: project.id,
    name: project.name,
    description: project.description,
    clientId: project.clientId,
    managerId: project.managerId,
    budget: Number(project.budget),
    deadline: project.deadline,
    status: project.status,
    createdAt: project.createdAt,
    client: publicUser(project.client),
    manager: publicUser(project.manager),
    stats: project.tasks ? taskStats(project.tasks) : undefined,
    canEdit: canWrite(user, project),
  };
}

function taskDTO(task) {
  return {
    id: task.id,
    projectId: task.projectId,
    assigneeId: task.assigneeId,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    dueDate: task.dueDate,
    isMilestone: task.isMilestone,
    position: task.position,
    createdAt: task.createdAt,
    assignee: task.assignee ? { id: task.assignee.id, name: task.assignee.name, role: task.assignee.role } : null,
    overdue: isOverdue(task),
  };
}

module.exports = { publicUser, startOfTodayUTC, isOverdue, taskStats, projectDTO, taskDTO };
