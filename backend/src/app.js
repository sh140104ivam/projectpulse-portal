const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const env = require('./config/env');
const ApiError = require('./utils/ApiError');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

app.set('trust proxy', 1); // correct client IPs behind Render / Railway / nginx
app.use(helmet());
app.use(
  cors({
    origin(origin, cb) {
      // Allow same-origin / curl / server-to-server, configured origins, and Render domains.
      if (!origin || env.clientOrigins.includes(origin) || origin.endsWith('.onrender.com')) {
        return cb(null, true);
      }
      return cb(new ApiError(403, 'Origin not allowed by CORS policy'));
    },
    exposedHeaders: ['Content-Disposition'],
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(morgan(env.isProd ? 'combined' : 'dev'));

app.get('/api/health', (req, res) => res.json({ status: 'ok', uptime: Math.round(process.uptime()) }));

// Brute-force protection on login / signup.
app.use(
  '/api/auth',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: 'Too many attempts. Please try again in a few minutes.' },
  })
);

app.use('/api', routes);
app.use('/api', notFound);

// Optional single-service deploy: serve the built React app from ./public.
if (env.serveClient) {
  const publicDir = path.join(__dirname, '..', 'public');
  if (fs.existsSync(path.join(publicDir, 'index.html'))) {
    app.use(express.static(publicDir, { maxAge: '1h', index: false }));
    app.get('*', (req, res) => res.sendFile(path.join(publicDir, 'index.html')));
  } else {
    console.warn('[server] SERVE_CLIENT=true but ./public/index.html was not found');
  }
}

app.use(errorHandler);

module.exports = app;