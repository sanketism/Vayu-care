import type { Express } from 'express';
import type http from 'node:http';
import { createServer as createViteServer } from 'vite';

/**
 * Mounts Vite dev middleware onto Express.
 * When `ENABLE_HMR !== 'true'`, replaces Vite's client WebSocket transport with a
 * safe no-op object so proxied iframe previews never emit `WebSocket closed without opened`
 * or `SendBeforeConnectError` (from `vite-plugin-pwa`'s `import.meta.hot.send`).
 */
export async function mountViteDevMiddleware(
  app: Express,
  httpServer: http.Server
): Promise<void> {
  const enableHmr = process.env.ENABLE_HMR === 'true';
  if (!enableHmr) {
    process.env.DISABLE_HMR = 'true';
  }

  const vite = await createViteServer({
    server: {
      middlewareMode: true,
      hmr: enableHmr,
      ws: enableHmr ? { server: httpServer } : false,
    },
    appType: 'spa',
  });

  if (!enableHmr) {
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const patchedClient = result.code.replace(
          /let wsTransport = createWebSocketModuleRunnerTransport\(\{[\s\S]*?\}\);/,
          'const wsTransport = { async connect() {}, async disconnect() {}, send() {} };'
        );
        res.type('application/javascript').send(patchedClient);
      } catch (err) {
        next(err);
      }
    });
  }

  app.use(vite.middlewares);
}
