const prisma = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { publicUser } = require('../utils/serializers');

/**
 * GET /api/users?role=Client | ?team=true
 *  team=true -> Admins + Managers (people who can manage projects / be assigned tasks)
 */
exports.list = asyncHandler(async (req, res) => {
  const { role, team } = req.query;
  const where = {};
  if (team === 'true') where.role = { in: ['Admin', 'Manager'] };
  else if (role) where.role = role;

  const users = await prisma.user.findMany({ where, orderBy: [{ role: 'asc' }, { name: 'asc' }] });
  res.json({ users: users.map((u) => ({ ...publicUser(u), createdAt: u.createdAt })) });
});

exports.updateRole = asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id) throw new ApiError(400, 'You cannot change your own role');

  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) throw new ApiError(404, 'User not found');

  const user = await prisma.user.update({ where: { id: target.id }, data: { role: req.body.role } });
  res.json({ user: publicUser(user) });
});
