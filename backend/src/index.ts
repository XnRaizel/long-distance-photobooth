import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { errorHandler } from './errors.js';
import { sessionsRouter } from './routes/sessions.js';
import { checkSupabase } from './supabase.js';

const app = express();
app.set('trust proxy', 1); // Render sits behind a proxy; needed for correct client IPs in rate limiting
app.disable('x-powered-by');

const LOCALHOST_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

app.use(
  cors({
    origin(origin, cb) {
      // No Origin header = curl, health checks, server-to-server. Allow.
      if (!origin) return cb(null, true);
      if (config.frontendUrls.includes(origin) || (!config.isProd && LOCALHOST_RE.test(origin))) {
        return cb(null, true);
      }
      console.warn(`[cors] Blocked origin ${origin}. Allowed: ${config.frontendUrls.join(', ') || '(none set)'}`);
      return cb(null, false);
    },
  }),
);

app.get('/health', (_req, res) => {
  res.set('Cache-Control', 'no-store').json({ ok: true, uptime: Math.round(process.uptime()) });
});

app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down and try again in a few minutes.' },
  }),
);
app.use('/api/sessions', sessionsRouter);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`[server] Listening on http://localhost:${config.port} (${config.isProd ? 'production' : 'development'})`);
  console.log(`[server] CORS allowed: ${config.frontendUrls.join(', ') || '(none)'}${config.isProd ? '' : ' + localhost'}`);
  void checkSupabase().catch((err) => console.warn('[supabase] Self-check failed:', err.message));
});
