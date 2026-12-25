export const WHATSAPP_NUMBER = '919353739983';
export const MAX_RESUME_BYTES = 4 * 1024 * 1024; // 4 MB (Vercel serverless-safe)

export interface ApplicationFields {
  name: string;
  email: string;
  phone: string;
  collegeYear: string;
  interestedField: string;
  portfolio: string;
  pitch: string;
}

export interface ResumeFileMeta {
  name: string;
  size: number;
  type?: string;
}

const VALID_PDF_EXTENSION = /\.pdf$/i;
const VALID_EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const VALID_PHONE_PATTERN = /^[+]?[0-9 ]{10,15}$/;
const PDF_MAGIC_BYTES = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

export function isValidResumeFile(fileName: string, mimeType?: string): boolean {
  const hasPdfExt = VALID_PDF_EXTENSION.test(fileName.trim());
  if (!hasPdfExt) return false;
  if (mimeType && mimeType !== 'application/pdf') return false;
  return true;
}

export function hasPdfHeader(bytes: Uint8Array): boolean {
  if (bytes.length < PDF_MAGIC_BYTES.length) return false;
  return PDF_MAGIC_BYTES.every((expected, index) => bytes[index] === expected);
}

export function sanitizePdfFilename(fileName: string): string {
  const baseName = fileName.trim().split(/[/\\]/).pop() ?? 'resume.pdf';
  const withoutExt = baseName.replace(/\.pdf$/i, '');
  const cleaned = withoutExt
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${cleaned || 'resume'}.pdf`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1048576) {
    return `${Math.ceil(bytes / 1024)} KB`;
  }
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

export function formatResumeLabel(file: ResumeFileMeta): string {
  return `${file.name} (${formatFileSize(file.size)})`;
}

export function trimFields(fields: ApplicationFields): ApplicationFields {
  return {
    name: fields.name.trim(),
    email: fields.email.trim(),
    phone: fields.phone.trim(),
    collegeYear: fields.collegeYear.trim(),
    interestedField: fields.interestedField.trim(),
    portfolio: fields.portfolio.trim(),
    pitch: fields.pitch.trim(),
  };
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  field?: keyof ApplicationFields | 'resume';
}

export function validateApplication(
  fields: ApplicationFields,
  resume?: ResumeFileMeta | null,
): ValidationResult {
  const cleaned = trimFields(fields);

  if (!cleaned.name) {
    return { valid: false, error: 'Please enter a valid Name.', field: 'name' };
  }
  if (!cleaned.email || !VALID_EMAIL_PATTERN.test(cleaned.email)) {
    return { valid: false, error: 'Please enter a valid Email.', field: 'email' };
  }
  if (!cleaned.phone || !VALID_PHONE_PATTERN.test(cleaned.phone)) {
    return { valid: false, error: 'Please enter a valid Phone.', field: 'phone' };
  }
  if (!cleaned.collegeYear) {
    return { valid: false, error: 'Please enter a valid College/Year.', field: 'collegeYear' };
  }
  if (!cleaned.interestedField) {
    return {
      valid: false,
      error: 'Please enter a valid Interested Field.',
      field: 'interestedField',
    };
  }
  if (cleaned.portfolio) {
    try {
      const parsed = new URL(cleaned.portfolio);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return { valid: false, error: 'Please enter a valid Portfolio.', field: 'portfolio' };
      }
    } catch {
      return { valid: false, error: 'Please enter a valid Portfolio.', field: 'portfolio' };
    }
  }
  if (resume !== undefined) {
    if (!resume) {
      return { valid: false, error: 'Please upload your resume in PDF format (.pdf).', field: 'resume' };
    }
    if (!isValidResumeFile(resume.name, resume.type)) {
      return {
        valid: false,
        error: 'Resume must be a PDF file (.pdf). Please export your resume as PDF and try again.',
        field: 'resume',
      };
    }
    if (resume.size <= 0 || resume.size > MAX_RESUME_BYTES) {
      return {
        valid: false,
        error: 'Resume PDF must be smaller than 4 MB.',
        field: 'resume',
      };
    }
  }

  return { valid: true };
}

function isSafeHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function buildWhatsAppMessage(
  fields: ApplicationFields,
  resumeName?: string,
  pdfUrl?: string,
): string {
  const cleaned = trimFields(fields);
  const entries: Array<[string, string]> = [
    ['Name', cleaned.name],
    ['Email', cleaned.email],
    ['Phone', cleaned.phone],
    ['College/Year', cleaned.collegeYear],
    ['Interested Field', cleaned.interestedField],
    ['Portfolio', cleaned.portfolio],
    ['Pitch', cleaned.pitch],
  ];

  const lines = entries
    .filter(([, value]) => value.length > 0)
    .map(([key, value]) => `*${key}:* ${value}`);

  const resumeLines: string[] = [];
  if (resumeName) {
    resumeLines.push(`*Resume (PDF):* ${sanitizePdfFilename(resumeName)}`);
    if (pdfUrl && isSafeHttpUrl(pdfUrl)) {
      resumeLines.push(`*Download PDF:* ${pdfUrl}`);
    }
  }

  return ['*Zenera Internship Application*', '', ...lines, ...resumeLines].join('\n');
}

export function buildWhatsAppUrl(
  fields: ApplicationFields,
  resumeName?: string,
  pdfUrl?: string,
): string {
  const message = buildWhatsAppMessage(fields, resumeName, pdfUrl);
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
