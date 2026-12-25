# ZeusScrape frontend — Vercel

This ZIP contains the React/Vite app only. Scraping runs on the separate Railway backend; the browser can close while a job continues.

## Deploy to Vercel

1. Extract this ZIP and import the folder into Vercel (or upload it to a Git repository).
2. Set the project root to the directory containing this `package.json`.
3. Set the Vercel Node.js Version to **24.x** (the Firebase packages require Node 24.12 or newer). Build command: `npm run build`. Output directory: `dist`.
4. Add environment variable `VITE_API_BASE_URL` pointing to the Railway backend's public HTTPS URL with no trailing slash, for example `https://your-backend.up.railway.app`.
5. Redeploy after setting the variable.

Firebase Auth remains the identity provider. Keep the existing `firebase-applet-config.json` from your repository. Add the Vercel production hostname to Firebase Authentication's authorized domains. The matching backend `FRONTEND_ORIGIN` value must be set in Railway for CORS.

For local development, run the Railway backend locally on port 4000 and then run `npm run dev`. Vite proxies `/api` requests to `http://localhost:4000`; set `VITE_DEV_API_URL` if using another local backend URL.

## Existing data and features

The existing dashboard, filters, exports, authentication, admin/profile flows, scraper settings, keyword upload, ultra grid, fast/deep enrichment and history screens are retained. Per-user leads and history now use Railway PostgreSQL; the old browser IndexedDB is retained as a cache and its existing records are imported on the next sign-in. Local settings remain in browser storage.
