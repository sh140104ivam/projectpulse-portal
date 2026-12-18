const prisma = require('../config/db');

const userSelect = { id: true, name: true, role: true };

/**
 * Record an audit entry. Pass a Prisma transaction client as `db` so the log
 * is written atomically with the change it describes.
 */
function log({ projectId = null, userId, action }, db = prisma) {
  return db.auditLog.create({ data: { projectId, userId, action } });
}

const toDTO = (l) => ({
  id: l.id,
  action: l.action,
  createdAt: l.createdAt,
  projectId: l.projectId,
  project: l.project ? { id: l.project.id, name: l.project.name } : null,
  user: l.user ? { id: l.user.id, name: l.user.name, role: l.user.role } : null,
});

async function list({ where = {}, limit = 30, cursor } = {}) {
  const rows = await prisma.auditLog.findMany({
    where,
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    include: { user: { select: userSelect }, project: { select: { id: true, name: true } } },
  });
  const hasMore = rows.length > limit;
  const items = rows.slice(0, limit).map(toDTO);
  return { items, nextCursor: hasMore ? items[items.length - 1].id : null };
}

module.exports = { log, list };
