const asyncHandler = require('../utils/asyncHandler');
const audit = require('../services/audit.service');
const { buildReport, toCsv, streamPdf, filename } = require('../services/report.service');

exports.csv = asyncHandler(async (req, res) => {
  const report = await buildReport(req.user, req.params.id);
  await audit.log({ projectId: report.project.id, userId: req.user.id, action: 'Exported CSV status report' });

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename(report, 'csv')}"`);
  res.send(`\uFEFF${toCsv(report)}`); // BOM so Excel opens UTF-8 correctly
});

exports.pdf = asyncHandler(async (req, res) => {
  const report = await buildReport(req.user, req.params.id);
  await audit.log({ projectId: report.project.id, userId: req.user.id, action: 'Exported PDF status report' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename(report, 'pdf')}"`);
  streamPdf(report, res);
});
