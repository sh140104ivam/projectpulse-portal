const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/audit.service');
const { findProjectOrThrow } = require('../services/access.service');

/** GET /api/activity (Admin) - global feed, newest first, cursor-paginated. */
exports.global = asyncHandler(async (req, res) => {
  const { limit, cursor } = req.query;
  res.json(await audit.list({ limit, cursor }));
});

/** GET /api/projects/:id/activity - per-project timeline (anyone with access to the project). */
exports.forProject = asyncHandler(async (req, res) => {
  await findProjectOrThrow(req.user, req.params.id);
  const { limit, cursor } = req.query;
  res.json(await audit.list({ where: { projectId: req.params.id }, limit, cursor }));
});
