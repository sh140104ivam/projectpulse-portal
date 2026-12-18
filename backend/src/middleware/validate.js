const ApiError = require('../utils/ApiError');

/** validate(zodSchema, 'body' | 'query') - replaces the request section with the parsed, typed data. */
const validate =
  (schema, source = 'body') =>
  (req, res, next) => {
    const result = schema.safeParse(req[source] ?? {});
    if (!result.success) {
      const details = result.error.issues.map((i) => ({
        field: i.path.join('.'),
        message: i.message,
      }));
      return next(new ApiError(400, details[0]?.message || 'Validation failed', details));
    }
    req[source] = result.data;
    next();
  };

module.exports = { validate };
