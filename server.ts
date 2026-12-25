import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { hasPdfHeader, MAX_RESUME_BYTES, sanitizePdfFilename } from './src/utils/application.ts';

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const UUID_V4_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_UPLOADS = 20;
const uploadCounts = new Map<string, { count: number; resetAt: number }>();

function ensureUploadsDir(): void {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

function resolveInsideUploads(fileName: string): string | null {
  const resolved = path.resolve(UPLOADS_DIR, fileName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) {
    return null;
  }
  return resolved;
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = uploadCounts.get(ip);
  if (!entry || now > entry.resetAt) {
    uploadCounts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_UPLOADS) {
    return false;
  }
  entry.count += 1;
  return true;
}

function resolvePublicOrigin(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Fall back to request origin below.
    }
  }
  const rawHost = req.get('host') ?? '';
  const safeHost = /^[a-zA-Z0-9.-]+(:\d{1,5})?$/.test(rawHost) ? rawHost : `localhost:${PORT}`;
  const protocol = req.protocol === 'https' ? 'https' : 'http';
  return `${protocol}://${safeHost}`;
}

async function startServer(): Promise<void> {
  ensureUploadsDir();

  const app = express();
  app.set('trust proxy', 1);

  app.post(
    '/api/resumes',
    express.raw({ type: 'application/pdf', limit: MAX_RESUME_BYTES }),
    (req: Request, res: Response) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkRateLimit(clientIp)) {
        res.status(429).json({ error: 'Too many uploads. Please try again later.' });
        return;
      }

      const body = req.body;
      if (!Buffer.isBuffer(body) || body.length === 0) {
        res.status(400).json({ error: 'Resume must be uploaded as a valid PDF file.' });
        return;
      }
      if (body.length > MAX_RESUME_BYTES) {
        res.status(413).json({ error: 'Resume PDF must be smaller than 10 MB.' });
        return;
      }
      if (!hasPdfHeader(new Uint8Array(body))) {
        res.status(400).json({ error: 'Uploaded file is not a valid PDF document.' });
        return;
      }

      const rawName = req.get('x-resume-filename') ?? 'resume.pdf';
      let decodedName = 'resume.pdf';
      try {
        decodedName = decodeURIComponent(rawName);
      } catch {
        decodedName = rawName;
      }
      const safeName = sanitizePdfFilename(decodedName);
      const id = crypto.randomUUID();

      const pdfPath = resolveInsideUploads(`${id}.pdf`);
      const metaPath = resolveInsideUploads(`${id}.json`);
      if (!pdfPath || !metaPath) {
        res.status(500).json({ error: 'Failed to store resume PDF.' });
        return;
      }

      try {
        fs.writeFileSync(pdfPath, body);
        fs.writeFileSync(
          metaPath,
          JSON.stringify({ filename: safeName, size: body.length, uploadedAt: new Date().toISOString() }),
          'utf8',
        );
      } catch {
        res.status(500).json({ error: 'Failed to save resume PDF.' });
        return;
      }

      const pdfUrl = `${resolvePublicOrigin(req)}/api/resumes/${id}.pdf`;
      res.status(201).json({
        id,
        filename: safeName,
        size: body.length,
        pdfUrl,
      });
    },
  );

  app.get('/api/resumes/:id.pdf', (req: Request, res: Response) => {
    const id = req.params.id;
    if (!id || !UUID_V4_PATTERN.test(id)) {
      res.status(400).json({ error: 'Invalid resume identifier.' });
      return;
    }

    const pdfPath = resolveInsideUploads(`${id}.pdf`);
    const metaPath = resolveInsideUploads(`${id}.json`);
    if (!pdfPath || !metaPath || !fs.existsSync(pdfPath)) {
      res.status(404).json({ error: 'Resume PDF not found.' });
      return;
    }

    let safeName = 'resume.pdf';
    if (fs.existsSync(metaPath)) {
      try {
        const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8')) as { filename?: unknown };
        if (typeof meta.filename === 'string') {
          safeName = sanitizePdfFilename(meta.filename);
        }
      } catch {
        safeName = 'resume.pdf';
      }
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${safeName}"`);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    res.sendFile(pdfPath);
  });

  if (IS_PRODUCTION) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Zenera server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
