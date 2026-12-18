const { Prisma } = require('@prisma/client');
const env = require('../config/env');
const ApiError = require('../utils/ApiError');

const notFound = (req, res, next) => next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Internal server error';
  const details = err.details;

  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Request body contains invalid JSON';
  } else if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') [status, message] = [409, 'A record with these values already exists'];
    else if (err.code === 'P2025') [status, message] = [404, 'Record not found'];
    else if (err.code === 'P2003') [status, message] = [400, 'A referenced record does not exist'];
    else status = 500;
  }

  if (status >= 500) {
    console.error('[error]', err);
    if (env.isProd) message = 'Internal server error';
  }

  res.status(status).json({ message, ...(details ? { details } : {}) });
};

module.exports = { notFound, errorHandler };
