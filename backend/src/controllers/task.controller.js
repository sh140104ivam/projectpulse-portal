const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/audit.service');
const { findProjectOrThrow, requireWriteAccess, requireTaskWriteAccess } = require('../services/access.service');
const { taskDTO } = require('../utils/serializers');
const { STATUS_LABELS, PRIORITY_LABELS } = require('../utils/labels');

const assigneeSelect = { select: { id: true, name: true, role: true } };
const ordering = [{ position: 'asc' }, { createdAt: 'asc' }];
const dateOnly = (d) => (d ? new Date(d).toISOString().slice(0, 10) : 'none');

/** Only team members (Admin/Manager) can be assigned work; clients are read-only stakeholders. */
async function resolveAssignee(assigneeId) {
  if (!assigneeId) return null;
  const user = await prisma.user.findUnique({ where: { id: assigneeId }, select: { id: true, name: true, role: true } });
  if (!user || user.role === 'Client') throw new ApiError(400, 'Selected assignee is invalid');
  return user;
}

exports.listForProject = asyncHandler(async (req, res) => {
  await findProjectOrThrow(req.user, req.params.id);
  const where = { projectId: req.params.id };
  if (req.query.priority) where.priority = req.query.priority;

  const tasks = await prisma.task.findMany({ where, include: { assignee: assigneeSelect }, orderBy: ordering });
  res.json({ tasks: tasks.map(taskDTO) });
});

exports.create = asyncHandler(async (req, res) => {
  const project = await requireWriteAccess(req.user, req.params.id);
  const { title, description, status, priority, assigneeId, dueDate, isMilestone } = req.body;
  await resolveAssignee(assigneeId);

  const task = await prisma.$transaction(async (tx) => {
    const position = await tx.task.count({ where: { projectId: project.id, status } }); // append to column
    const created = await tx.task.create({
      data: {
        projectId: project.id,
        title,
        description,
        status,
        priority,
        assigneeId: assigneeId || null,
        dueDate: dueDate || null,
        isMilestone,
        position,
      },
      include: { assignee: assigneeSelect },
    });
    await audit.log(
      {
        projectId: project.id,
        userId: req.user.id,
        action: `Created task "${created.title}" in ${STATUS_LABELS[status]} (${PRIORITY_LABELS[priority]} priority)`,
      },
      tx
    );
    return created;
  });

  res.status(201).json({ task: taskDTO(task) });
});

exports.update = asyncHandler(async (req, res) => {
  const existing = await requireTaskWriteAccess(req.user, req.params.id);
  const body = req.body;
  const data = {};
  const changes = [];

  if (body.title !== undefined && body.title !== existing.title) {
    data.title = body.title;
    changes.push(`title → "${body.title}"`);
  }
  if (body.description !== undefined && body.description !== existing.description) {
    data.description = body.description;
    changes.push('description edited');
  }
  if (body.priority !== undefined && body.priority !== existing.priority) {
    data.priority = body.priority;
    changes.push(`priority ${PRIORITY_LABELS[existing.priority]} → ${PRIORITY_LABELS[body.priority]}`);
  }
  if (body.assigneeId !== undefined && (body.assigneeId || null) !== existing.assigneeId) {
    const assignee = await resolveAssignee(body.assigneeId);
    data.assigneeId = assignee ? assignee.id : null;
    changes.push(assignee ? `assigned to ${assignee.name}` : 'unassigned');
  }
  if (body.dueDate !== undefined && dateOnly(body.dueDate) !== dateOnly(existing.dueDate)) {
    data.dueDate = body.dueDate;
    changes.push(`due date → ${dateOnly(body.dueDate)}`);
  }
  if (body.isMilestone !== undefined && body.isMilestone !== existing.isMilestone) {
    data.isMilestone = body.isMilestone;
    changes.push(body.isMilestone ? 'marked as milestone' : 'removed milestone flag');
  }

  if (!changes.length) return res.json({ task: taskDTO(existing) });

  const task = await prisma.$transaction(async (tx) => {
    const updated = await tx.task.update({ where: { id: existing.id }, data, include: { assignee: assigneeSelect } });
    await audit.log(
      {
        projectId: existing.projectId,
        userId: req.user.id,
        action: `Updated task "${updated.title}": ${changes.join(', ')}`,
      },
      tx
    );
    return updated;
  });

  res.json({ task: taskDTO(task) });
});

/**
 * PATCH /api/tasks/:id/move  { status, index }
 * Moves a card to a column at a given index and re-numbers that column's positions.
 */
exports.move = asyncHandler(async (req, res) => {
  const existing = await requireTaskWriteAccess(req.user, req.params.id);
  const { status: toStatus } = req.body;
  const fromStatus = existing.status;

  const task = await prisma.$transaction(async (tx) => {
    const column = await tx.task.findMany({
      where: { projectId: existing.projectId, status: toStatus, NOT: { id: existing.id } },
      orderBy: ordering,
      select: { id: true },
    });
    const index = Math.min(req.body.index ?? column.length, column.length);
    column.splice(index, 0, { id: existing.id });

    for (let i = 0; i < column.length; i += 1) {
      await tx.task.update({
        where: { id: column[i].id },
        data: column[i].id === existing.id ? { status: toStatus, position: i } : { position: i },
      });
    }

    if (fromStatus !== toStatus) {
      await audit.log(
        {
          projectId: existing.projectId,
          userId: req.user.id,
          action: `Moved task "${existing.title}" from ${STATUS_LABELS[fromStatus]} to ${STATUS_LABELS[toStatus]}`,
        },
        tx
      );
    }
    return tx.task.findUnique({ where: { id: existing.id }, include: { assignee: assigneeSelect } });
  });

  res.json({ task: taskDTO(task) });
});

exports.remove = asyncHandler(async (req, res) => {
  const existing = await requireTaskWriteAccess(req.user, req.params.id);

  await prisma.$transaction(async (tx) => {
    await tx.task.delete({ where: { id: existing.id } });
    await audit.log(
      {
        projectId: existing.projectId,
        userId: req.user.id,
        action: `Deleted task "${existing.title}" (was in ${STATUS_LABELS[existing.status]})`,
      },
      tx
    );
  });

  res.status(204).end();
});
