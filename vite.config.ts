import fs from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const PROJECT_ROOT = fileURLToPath(new URL('.', import.meta.url));
const STATIC_DATASET_DIR = path.resolve(PROJECT_ROOT, 'public', 'data', 'apache-sling');
const DATASET_ROUTE_PREFIX = '/__dataset__/apache-sling';

function createDatasetApiPlugin(): Plugin {
  const resolveDatasetFile = (requestUrl: string): string | undefined => {
    const pathname = new URL(requestUrl, 'http://localhost').pathname;
    if (!pathname.startsWith(DATASET_ROUTE_PREFIX)) {
      return undefined;
    }

    const relativePath = decodeURIComponent(pathname.slice(DATASET_ROUTE_PREFIX.length)).replace(/^\/+/, '');
    const targetPath = path.resolve(STATIC_DATASET_DIR, relativePath || 'index.json');
    const normalizedRoot = `${STATIC_DATASET_DIR}${path.sep}`;

    if (targetPath !== STATIC_DATASET_DIR && !targetPath.startsWith(normalizedRoot)) {
      return undefined;
    }

    return targetPath;
  };

  const datasetMiddleware = async (
    req: IncomingMessage & { url?: string; method?: string },
    res: ServerResponse,
    next: () => void,
  ) => {
    if (!req.url) {
      next();
      return;
    }

    const targetPath = resolveDatasetFile(req.url);
    if (!targetPath) {
      next();
      return;
    }

    try {
      const content = await fs.readFile(targetPath);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      res.end(content);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      res.statusCode = code === 'ENOENT' ? 404 : 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(
        JSON.stringify({
          error: code === 'ENOENT' ? 'Dataset file not found.' : 'Failed to read dataset file.',
          path: path.basename(targetPath),
        }),
      );
    }
  };

  return {
    name: 'local-dataset-api',
    configureServer(server) {
      server.middlewares.use(datasetMiddleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(datasetMiddleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), createDatasetApiPlugin()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
});
