import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createApiApp } from './src/server/app';
import { mountViteDevMiddleware } from './src/server/viteDevSetup';

const PORT = Number(process.env.PORT) || 3000;

async function startServer(): Promise<void> {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        return res.sendFile(indexFile);
      }
      return res
        .status(404)
        .send('Build output not found. Run npm run build first.');
    });
  } else {
    await mountViteDevMiddleware(app, httpServer);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`VayuCare server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start VayuCare server:', err);
  process.exit(1);
});
