import express, { type Express } from "express";
import fs from "fs";
import path from "path";

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(express.static(distPath, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.html')) {
        // HTML must always be fresh so the browser fetches the latest JS bundle URLs.
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      } else if (filePath.endsWith('sw.js') || filePath.endsWith('manifest.json')) {
        // Service worker and manifest must always be fresh.
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
      } else if (/\/assets\/.*-[a-zA-Z0-9]{8,}\.(js|css)$/.test(filePath)) {
        // Vite fingerprinted JS and CSS: content-hash in filename means the URL is
        // unique per build. Cache forever — the browser will request a new URL on
        // the next deploy.
        res.setHeader('Cache-Control', 'public, immutable, max-age=31536000');
      } else {
        // All other assets (images, fonts, icons): require revalidation each time.
        // This ensures a new publish always delivers the freshest assets.
        res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      }
    }
  }));

  // Fall through to index.html for client-side routing.
  app.use("/{*path}", (_req, res) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
