import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createApiApp } from './server/app.ts';
import { reportSentryError } from './server/monitoring.ts';

const PORT = Number(process.env.PORT || 3000);

async function startStandaloneServer() {
  const app = createApiApp();
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build directory not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Jariya di Trubus Iman server listening on http://0.0.0.0:${PORT}`);
  });
}

startStandaloneServer().catch(async (err) => {
  console.error('Fatal startup error:', err);
  await reportSentryError(err, { stage: 'startup' }, 'fatal');
  process.exit(1);
});
