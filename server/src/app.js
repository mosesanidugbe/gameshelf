import cors from 'cors';
import express from 'express';
import defaultPool from './db/pool.js';
import authRoutes from './routes/auth.routes.js';
import healthRoutes from './routes/health.routes.js';
import libraryRoutes from './routes/library.routes.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';

export function createApp({ pool = defaultPool } = {}) {
  const app = express();
  const allowedOrigin = process.env.CLIENT_ORIGIN;

  app.use(cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      if (allowedOrigin && origin === allowedOrigin) {
        callback(null, allowedOrigin);
        return;
      }
      if (!allowedOrigin && process.env.NODE_ENV !== 'production') {
        callback(null, true);
        return;
      }
      callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
  }));
  app.use(express.json({ limit: '16kb' }));

  // Keep database access injectable for tests without coupling controllers to the pool module.
  app.use((_req, res, next) => {
    res.locals.pool = pool;
    next();
  });

  app.use('/api/health', healthRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/library', libraryRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
