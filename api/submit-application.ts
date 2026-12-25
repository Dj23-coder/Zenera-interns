import type { IncomingMessage, ServerResponse } from 'node:http';
import {
  hasPdfHeader,
  MAX_RESUME_BYTES,
  sanitizePdfFilename,
  validateApplication,
} from '../src/utils/application.ts';
import {
  parseApplicationHeader,
  sendViaWhatsAppCloudApi,
  uploadToVercelBlob,
  validateCloudApiConfig,
} from '../src/utils/resumeDelivery.ts';

const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_UPLOADS = 20;
const uploadCounts = new Map<string, { count: number; resetAt: number }>();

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

function sendJson(res: ServerResponse, status: number, payload: Record<string, unknown>): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify(payload));
}

function readHeader(req: IncomingMessage, name: string): string | undefined {
  const value = req.headers[name.toLowerCase()];
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value[0];
  return undefined;
}

async function readPdfBody(req: IncomingMessage, maxBytes: number): Promise<Buffer | null> {
  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > maxBytes) {
      return null;
    }
    chunks.push(buf);
  }

  return Buffer.concat(chunks, total);
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const forwarded = readHeader(req, 'x-forwarded-for')?.split(',')[0]?.trim();
  const clientIp = forwarded || req.socket?.remoteAddress || 'unknown';
  if (!checkRateLimit(clientIp)) {
    sendJson(res, 429, { error: 'Too many submissions. Please try again later.' });
    return;
  }

  const contentType = readHeader(req, 'content-type') ?? '';
  if (!contentType.toLowerCase().startsWith('application/pdf')) {
    sendJson(res, 400, { error: 'Resume must be uploaded as application/pdf.' });
    return;
  }

  const pdfBuffer = await readPdfBody(req, MAX_RESUME_BYTES);
  if (!pdfBuffer) {
    sendJson(res, 413, { error: 'Resume PDF must be smaller than 4 MB.' });
    return;
  }
  if (pdfBuffer.length === 0 || !hasPdfHeader(new Uint8Array(pdfBuffer))) {
    sendJson(res, 400, { error: 'Uploaded file is not a valid PDF document.' });
    return;
  }

  const rawName = readHeader(req, 'x-resume-filename') ?? 'resume.pdf';
  let decodedName = 'resume.pdf';
  try {
    decodedName = decodeURIComponent(rawName);
  } catch {
    decodedName = rawName;
  }
  const safeName = sanitizePdfFilename(decodedName);

  const fields = parseApplicationHeader(readHeader(req, 'x-application-data'));
  if (!fields) {
    sendJson(res, 400, { error: 'Missing or invalid application details.' });
    return;
  }

  const validation = validateApplication(fields, {
    name: safeName,
    size: pdfBuffer.length,
    type: 'application/pdf',
  });
  if (!validation.valid) {
    sendJson(res, 400, { error: validation.error ?? 'Invalid application details.' });
    return;
  }

  const cloudConfig = validateCloudApiConfig(process.env);
  if (cloudConfig) {
    try {
      await sendViaWhatsAppCloudApi({
        pdfBytes: new Uint8Array(pdfBuffer),
        filename: safeName,
        fields,
        ...cloudConfig,
      });
      sendJson(res, 200, { mode: 'whatsapp_sent', filename: safeName });
      return;
    } catch (err) {
      console.error('WhatsApp Cloud API error:', err instanceof Error ? err.message : 'Unknown error');
      // Fall through to Blob link or manual fallback so the applicant isn't blocked.
    }
  }

  const blobToken = process.env.BLOB_READ_WRITE_TOKEN?.trim() ?? '';
  if (blobToken) {
    try {
      const pdfUrl = await uploadToVercelBlob({
        pdfBytes: new Uint8Array(pdfBuffer),
        filename: safeName,
        token: blobToken,
      });
      sendJson(res, 200, { mode: 'link', filename: safeName, pdfUrl });
      return;
    } catch (err) {
      console.error('Vercel Blob upload error:', err instanceof Error ? err.message : 'Unknown error');
    }
  }

  sendJson(res, 200, { mode: 'manual', filename: safeName });
}
