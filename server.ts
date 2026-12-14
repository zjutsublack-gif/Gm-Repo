import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import {
  handleGeocode,
  handlePlaceDetails,
  handleScrapeMaps,
  handleScrapeWebsite,
  handleScrapeWebsiteBatch,
} from './api/_lib/scrapeCore.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.post('/api/scrape/geocode', async (req, res) => {
    const result = await handleGeocode(req.body?.location);
    res.status(result.status).json(result.body);
  });

  app.post('/api/scrape/maps', async (req, res) => {
    const result = await handleScrapeMaps(req.body || {});
    res.status(result.status).json(result.body);
  });

  app.post('/api/scrape/place-details', async (req, res) => {
    const result = await handlePlaceDetails(req.body?.placeId);
    res.status(result.status).json(result.body);
  });

  app.post('/api/scrape/website', async (req, res) => {
    const result = await handleScrapeWebsite(req.body?.url);
    res.status(result.status).json(result.body);
  });

  app.post('/api/scrape/website-batch', async (req, res) => {
    const result = await handleScrapeWebsiteBatch(req.body?.urls);
    res.status(result.status).json(result.body);
  });

  // Vite dev middleware or production static serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bolt Maps Scraper server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
