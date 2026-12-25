import crypto from 'node:crypto';
import {
  buildWhatsAppMessage,
  sanitizePdfFilename,
  validateApplication,
  WHATSAPP_NUMBER,
  type ApplicationFields,
} from './application.ts';

const GRAPH_API_VERSION = 'v21.0';
const MAX_CAPTION_LENGTH = 1024;
const NUMERIC_ID_PATTERN = /^\d+$/;
const PHONE_DIGITS_PATTERN = /^\d{10,15}$/;

export function parseApplicationHeader(raw: string | undefined): ApplicationFields | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(decodeURIComponent(raw)) as Partial<Record<keyof ApplicationFields, unknown>>;
    if (!parsed || typeof parsed !== 'object') return null;

    const str = (value: unknown): string => (typeof value === 'string' ? value : '');
    return {
      name: str(parsed.name),
      email: str(parsed.email),
      phone: str(parsed.phone),
      collegeYear: str(parsed.collegeYear),
      interestedField: str(parsed.interestedField),
      portfolio: str(parsed.portfolio),
      pitch: str(parsed.pitch),
    };
  } catch {
    return null;
  }
}

export function buildWhatsAppCaption(fields: ApplicationFields, resumeName: string): {
  caption: string;
  overflowText: string | null;
} {
  const fullMessage = buildWhatsAppMessage(fields, resumeName);
  if (fullMessage.length <= MAX_CAPTION_LENGTH) {
    return { caption: fullMessage, overflowText: null };
  }
  return {
    caption: `${fullMessage.slice(0, MAX_CAPTION_LENGTH - 3)}...`,
    overflowText: fullMessage,
  };
}

export function validateCloudApiConfig(env: NodeJS.ProcessEnv): {
  accessToken: string;
  phoneNumberId: string;
  ownerNumber: string;
} | null {
  const accessToken = env.WHATSAPP_ACCESS_TOKEN?.trim() ?? '';
  const phoneNumberId = env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? '';
  const rawOwner = (env.WHATSAPP_OWNER_NUMBER?.trim() || WHATSAPP_NUMBER).replace(/[^\d]/g, '');

  if (!accessToken || !phoneNumberId) return null;
  if (!NUMERIC_ID_PATTERN.test(phoneNumberId) || !PHONE_DIGITS_PATTERN.test(rawOwner)) return null;

  return { accessToken, phoneNumberId, ownerNumber: rawOwner };
}

export async function sendViaWhatsAppCloudApi(params: {
  pdfBytes: Uint8Array;
  filename: string;
  fields: ApplicationFields;
  accessToken: string;
  phoneNumberId: string;
  ownerNumber: string;
}): Promise<{ messageId?: string }> {
  const safeName = sanitizePdfFilename(params.filename);
  const validation = validateApplication(params.fields, {
    name: safeName,
    size: params.pdfBytes.byteLength,
    type: 'application/pdf',
  });
  if (!validation.valid) {
    throw new Error(validation.error ?? 'Invalid application data.');
  }

  const formData = new FormData();
  formData.append('messaging_product', 'whatsapp');
  formData.append('type', 'application/pdf');
  const pdfCopy = new Uint8Array(params.pdfBytes.byteLength);
  pdfCopy.set(params.pdfBytes);
  formData.append('file', new Blob([pdfCopy.buffer], { type: 'application/pdf' }), safeName);

  const mediaUrl = `https://graph.facebook.com/${GRAPH_API_VERSION}/${params.phoneNumberId}/media`;
  const mediaRes = await fetch(mediaUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${params.accessToken}` },
    body: formData,
  });

  if (!mediaRes.ok) {
    const detail = await mediaRes.text().catch(() => '');
    throw new Error(`WhatsApp media upload failed (${mediaRes.status}): ${detail.slice(0, 200)}`);
  }

  const mediaData = (await mediaRes.json()) as { id?: unknown };
  if (typeof mediaData.id !== 'string' || !mediaData.id) {
    throw new Error('WhatsApp media upload did not return a media id.');
  }

  const { caption, overflowText } = buildWhatsAppCaption(params.fields, safeName);
  const messagesUrl = `https://graph.facebook.com/${GRAPH_API_VERSION}/${params.phoneNumberId}/messages`;
  const sendRes = await fetch(messagesUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: params.ownerNumber,
      type: 'document',
      document: {
        id: mediaData.id,
        filename: safeName,
        caption,
      },
    }),
  });

  if (!sendRes.ok) {
    const detail = await sendRes.text().catch(() => '');
    throw new Error(`WhatsApp document send failed (${sendRes.status}): ${detail.slice(0, 200)}`);
  }

  const sendData = (await sendRes.json()) as { messages?: Array<{ id?: string }> };

  if (overflowText) {
    await fetch(messagesUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: params.ownerNumber,
        type: 'text',
        text: { body: overflowText.slice(0, 4096) },
      }),
    }).catch(() => undefined);
  }

  return { messageId: sendData.messages?.[0]?.id };
}

export async function uploadToVercelBlob(params: {
  pdfBytes: Uint8Array;
  filename: string;
  token: string;
}): Promise<string> {
  const safeName = sanitizePdfFilename(params.filename);
  const id = crypto.randomUUID();
  const uploadUrl = `https://blob.vercel-storage.com/resumes/${id}-${safeName}`;
  const pdfCopy = new Uint8Array(params.pdfBytes.byteLength);
  pdfCopy.set(params.pdfBytes);

  const response = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${params.token}`,
      'Content-Type': 'application/pdf',
      'x-api-version': '7',
      'x-add-random-suffix': '0',
    },
    body: pdfCopy.buffer,
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    throw new Error(`Vercel Blob upload failed (${response.status}): ${detail.slice(0, 200)}`);
  }

  const result = (await response.json()) as { url?: unknown };
  if (typeof result.url !== 'string') {
    throw new Error('Vercel Blob response missing file URL.');
  }

  const parsed = new URL(result.url);
  if (parsed.protocol !== 'https:') {
    throw new Error('Vercel Blob returned an unexpected URL protocol.');
  }

  return parsed.toString();
}
