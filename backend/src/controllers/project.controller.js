const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/audit.service');
const { scopeFor, findProjectOrThrow, requireWriteAccess } = require('../services/access.service');
const { projectDTO } = require('../utils/serializers');
const { PROJECT_STATUS_LABELS } = require('../utils/labels');

const userSel = { id: true, name: true, email: true, role: true };
const include = {
  client: { select: userSel },
  manager: { select: userSel },
  tasks: { select: { status: true, dueDate: true } },
};

async function assertUserHasRole(userId, allowedRoles, label) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user || !allowedRoles.includes(user.role)) {
    throw new ApiError(400, `Selected ${label} is invalid`);
  }
}

const dateOnly = (d) => new Date(d).toISOString().slice(0, 10);

exports.list = asyncHandler(async (req, res) => {
  const { q, status } = req.query;
  const where = { ...scopeFor(req.user) };
  if (status) where.status = status;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { client: { name: { contains: q, mode: 'insensitive' } } },
    ];
  }

  const projects = await prisma.project.findMany({ where, include, orderBy: [{ deadline: 'asc' }] });
  res.json({ projects: projects.map((p) => projectDTO(p, req.user)) });
});

exports.get = asyncHandler(async (req, res) => {
  const project = await findProjectOrThrow(req.user, req.params.id, include);
  res.json({ project: projectDTO(project, req.user) });
});

exports.create = asyncHandler(async (req, res) => {
  const { name, description, clientId, budget, deadline, status } = req.body;
  // Managers always own the projects they create; Admins may assign any manager.
  const managerId = req.user.role === 'Manager' ? req.user.id : req.body.managerId || req.user.id;

  await assertUserHasRole(clientId, ['Client'], 'client');
  await assertUserHasRole(managerId, ['Manager', 'Admin'], 'manager');

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: { name, description, clientId, managerId, budget, deadline, status },
      include,
    });
    await audit.log({ projectId: created.id, userId: req.user.id, action: `Created project "${created.name}"` }, tx);
    return created;
  });

  res.status(201).json({ project: projectDTO(project, req.user) });
});

exports.update = asyncHandler(async (req, res) => {
  const existing = await requireWriteAccess(req.user, req.params.id, include);
  const body = req.body;
  const data = {};
  const changes = [];

  if (body.name !== undefined && body.name !== existing.name) {
    data.name = body.name;
    changes.push(`name → "${body.name}"`);
  }
  if (body.description !== undefined && body.description !== existing.description) {
    data.description = body.description;
    changes.push('description edited');
  }
  if (body.status !== undefined && body.status !== existing.status) {
    data.status = body.status;
    changes.push(`status ${PROJECT_STATUS_LABELS[existing.status]} → ${PROJECT_STATUS_LABELS[body.status]}`);
  }
  if (body.budget !== undefined && body.budget !== Number(existing.budget)) {
    data.budget = body.budget;
    changes.push(`budget → $${body.budget.toLocaleString('en-US')}`);
  }
  if (body.deadline !== undefined && dateOnly(body.deadline) !== dateOnly(existing.deadline)) {
    data.deadline = body.deadline;
    changes.push(`deadline → ${dateOnly(body.deadline)}`);
  }
  if (body.clientId !== undefined && body.clientId !== existing.clientId) {
    await assertUserHasRole(body.clientId, ['Client'], 'client');
    data.clientId = body.clientId;
    changes.push('client reassigned');
  }
  // Only Admins can reassign the manager.
  if (req.user.role === 'Admin' && body.managerId && body.managerId !== existing.managerId) {
    await assertUserHasRole(body.managerId, ['Manager', 'Admin'], 'manager');
    data.managerId = body.managerId;
    changes.push('manager reassigned');
  }

  if (!changes.length) return res.json({ project: projectDTO(existing, req.user) });

  const project = await prisma.$transaction(async (tx) => {
    const updated = await tx.project.update({ where: { id: existing.id }, data, include });
    await audit.log(
      { projectId: existing.id, userId: req.user.id, action: `Updated project "${updated.name}": ${changes.join(', ')}` },
      tx
    );
    return updated;
  });

  res.json({ project: projectDTO(project, req.user) });
});

exports.remove = asyncHandler(async (req, res) => {
  const project = await requireWriteAccess(req.user, req.params.id);

  await prisma.$transaction(async (tx) => {
    // Logged with projectId=null so the entry outlives the project in the global feed.
    await audit.log({ projectId: null, userId: req.user.id, action: `Deleted project "${project.name}"` }, tx);
    await tx.project.delete({ where: { id: project.id } }); // tasks cascade
  });

  res.status(204).end();
});
