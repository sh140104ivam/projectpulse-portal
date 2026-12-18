const prisma = require('../config/db');
const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/audit.service');
const { scopeFor } = require('../services/access.service');
const { isOverdue, startOfTodayUTC } = require('../utils/serializers');
const { STATUS_LABELS, STATUS_ORDER, PRIORITY_LABELS } = require('../utils/labels');

/** GET /api/dashboard - KPIs, chart data and recent activity, scoped to what the caller can see. */
exports.summary = asyncHandler(async (req, res) => {
  const projects = await prisma.project.findMany({
    where: scopeFor(req.user),
    select: {
      id: true,
      name: true,
      status: true,
      deadline: true,
      tasks: { select: { status: true, priority: true, dueDate: true } },
    },
    orderBy: { deadline: 'asc' },
  });

  const today = startOfTodayUTC();
  const tasks = projects.flatMap((p) => p.tasks);
  const done = tasks.filter((t) => t.status === 'DONE').length;

  const kpis = {
    totalProjects: projects.length,
    activeProjects: projects.filter((p) => p.status === 'ACTIVE').length,
    totalTasks: tasks.length,
    activeTasks: tasks.length - done,
    completedTasks: done,
    completionRate: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    overdueTasks: tasks.filter((t) => isOverdue(t, today)).length,
  };

  const statusBreakdown = STATUS_ORDER.map((key) => ({
    key,
    label: STATUS_LABELS[key],
    value: tasks.filter((t) => t.status === key).length,
  }));

  const priorityBreakdown = ['HIGH', 'MEDIUM', 'LOW'].map((key) => ({
    key,
    label: PRIORITY_LABELS[key],
    value: tasks.filter((t) => t.priority === key && t.status !== 'DONE').length,
  }));

  const projectProgress = projects.map((p) => {
    const total = p.tasks.length;
    const doneCount = p.tasks.filter((t) => t.status === 'DONE').length;
    return {
      id: p.id,
      name: p.name,
      status: p.status,
      total,
      done: doneCount,
      progress: total ? Math.round((doneCount / total) * 100) : 0,
    };
  });

  const upcomingDeadlines = projects
    .filter((p) => p.status !== 'COMPLETED')
    .slice(0, 4)
    .map((p) => ({ id: p.id, name: p.name, deadline: p.deadline, status: p.status }));

  const activityWhere = req.user.role === 'Admin' ? {} : { projectId: { in: projects.map((p) => p.id) } };
  const { items: recentActivity } = await audit.list({ where: activityWhere, limit: 8 });

  res.json({ kpis, statusBreakdown, priorityBreakdown, projectProgress, upcomingDeadlines, recentActivity });
});
