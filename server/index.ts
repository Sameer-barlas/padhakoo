import cookieParser from 'cookie-parser';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import {
  env,
  isAuthConfigured,
  isDbConfigured,
  isPushConfigured,
} from './config';
import { connectToDatabase, isDbConnected } from './db';
import authRoutes from './routes/auth';
import cronRoutes from './routes/cron';
import pushRoutes from './routes/push';
import syncRoutes from './routes/sync';

async function bootstrap(): Promise<void> {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // Health check: MUST NOT query the database
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      dbConfigured: isDbConfigured(),
      dbConnected: isDbConnected(),
      authConfigured: isAuthConfigured(),
      pushConfigured: isPushConfigured(),
    });
  });

  // DB ping check
  app.get('/api/health/db', async (_req, res) => {
    if (!isDbConfigured()) {
      res.status(503).json({ ok: false, error: 'MONGODB_URI is not configured.' });
      return;
    }
    if (!isDbConnected() || !mongoose.connection.db) {
      res.status(503).json({ ok: false, error: 'MongoDB is not connected.' });
      return;
    }
    try {
      await mongoose.connection.db.admin().ping();
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false, error: 'MongoDB ping failed.' });
    }
  });

  // API routes
  app.use('/api/auth', authRoutes);
  app.use('/api/sync', syncRoutes);
  app.use('/api/push', pushRoutes);
  app.use('/api/cron', cronRoutes);

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const clientDistPath = path.resolve(process.cwd(), 'client/dist');

  if (!env.isProd) {
    // Dev mode: single process running Express + Vite middleware on port 3000
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(clientDistPath)) {
    // Production mode: serve client/dist only if it exists
    app.use(
      express.static(clientDistPath, {
        index: false,
        setHeaders(res, filePath) {
          const base = path.basename(filePath);
          if (
            base === 'sw.js' ||
            base === 'version.json' ||
            base === 'index.html' ||
            base === 'manifest.webmanifest'
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
          }
          if (base === 'sw.js') {
            res.setHeader('Service-Worker-Allowed', '/');
          }
        },
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  } else {
    // API-only deployment on Render
    app.get('/', (_req, res) => {
      res.json({ service: 'Padhakoo API', ok: true });
    });
  }

  // Start server immediately without blocking on MongoDB
  app.listen(env.PORT, '0.0.0.0', () => {
    console.log(`[Padhakoo] Server listening on http://0.0.0.0:${env.PORT} (${env.NODE_ENV})`);
  });

  // Attempt MongoDB connection in background
  void connectToDatabase();
}

bootstrap().catch((err) => {
  console.error('[Padhakoo] Fatal startup error:', err);
  process.exit(1);
});
