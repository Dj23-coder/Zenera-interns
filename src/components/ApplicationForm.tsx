import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  formatResumeLabel,
  hasPdfHeader,
  isValidResumeFile,
  MAX_RESUME_BYTES,
  sanitizePdfFilename,
  trimFields,
  validateApplication,
  type ApplicationFields,
} from '../utils/application';
import { ChestIcon, EmeraldIcon } from './PixelIcons';

const INITIAL_FIELDS: ApplicationFields = {
  name: '',
  email: '',
  phone: '',
  collegeYear: '',
  interestedField: '',
  portfolio: '',
  pitch: '',
};

interface ToastState {
  url: string;
  message: string;
  resumeName: string;
  resumeFile: File;
  pdfUrl?: string;
}

function canSharePdfFile(file: File): boolean {
  return (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  );
}

export function ApplicationForm() {
  const [fields, setFields] = useState<ApplicationFields>(INITIAL_FIELDS);
  const [resume, setResume] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [copied, setCopied] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const fieldRefs = useRef<
    Partial<Record<keyof ApplicationFields, HTMLInputElement | HTMLTextAreaElement | null>>
  >({});

  const updateField = (key: keyof ApplicationFields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const resetFileInput = () => {
    setResume(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const applySelectedFile = async (file: File | undefined) => {
    if (!file) return;

    if (!isValidResumeFile(file.name, file.type)) {
      resetFileInput();
      setError('Resume must be a PDF file (.pdf). Please export your resume as PDF and try again.');
      return;
    }

    if (file.size <= 0 || file.size > MAX_RESUME_BYTES) {
      resetFileInput();
      setError('Resume PDF must be smaller than 10 MB.');
      return;
    }

    try {
      const headerBuffer = await file.slice(0, 5).arrayBuffer();
      if (!hasPdfHeader(new Uint8Array(headerBuffer))) {
        resetFileInput();
        setError('That file is not a valid PDF. Please export a real .pdf file and try again.');
        return;
      }
    } catch {
      resetFileInput();
      setError('Could not read the selected PDF file. Please try again.');
      return;
    }

    const safeName = sanitizePdfFilename(file.name);
    const normalizedPdf = new File([file], safeName, { type: 'application/pdf' });
    setResume(normalizedPdf);
    setError('');
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    void applySelectedFile(event.target.files?.[0]);
  };

  const handleDrag = (event: DragEvent<HTMLLabelElement>, active: boolean) => {
    event.preventDefault();
    setIsDragging(active);
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setIsDragging(false);
    void applySelectedFile(event.dataTransfer.files?.[0]);
  };

  const uploadPdfResume = async (file: File): Promise<string | undefined> => {
    try {
      const response = await fetch('/api/resumes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/pdf',
          'X-Resume-Filename': encodeURIComponent(sanitizePdfFilename(file.name)),
        },
        body: file,
      });
      if (!response.ok) return undefined;
      const data = (await response.json()) as { pdfUrl?: unknown };
      return typeof data.pdfUrl === 'string' ? data.pdfUrl : undefined;
    } catch {
      return undefined;
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = trimFields(fields);
    setFields(cleaned);
    setError('');

    const validation = validateApplication(
      cleaned,
      resume ? { name: resume.name, size: resume.size, type: resume.type } : null,
    );
    if (!validation.valid) {
      setError(validation.error ?? 'Please check your application details.');
      if (validation.field === 'resume') {
        fileInputRef.current?.focus();
      } else if (validation.field) {
        fieldRefs.current[validation.field]?.focus();
      }
      return;
    }

    if (!resume) return;

    setIsSubmitting(true);
    const pdfUrl = await uploadPdfResume(resume);
    const message = buildWhatsAppMessage(cleaned, resume.name, pdfUrl);
    const url = buildWhatsAppUrl(cleaned, resume.name, pdfUrl);
    setCopied(false);
    setIsSubmitting(false);
    setToast({ url, message, resumeName: resume.name, resumeFile: resume, pdfUrl });
  };

  const handleSharePdf = async () => {
    if (!toast || !canSharePdfFile(toast.resumeFile)) return;
    try {
      await navigator.share({
        title: 'Zenera Internship Application',
        text: toast.message,
        files: [toast.resumeFile],
      });
    } catch {
      // User dismissed native share sheet.
    }
  };

  const handleCopy = async () => {
    if (!toast || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(toast.message);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <div className="panel-frame mx-auto mt-[60px] max-w-[704px] scroll-mt-8 px-[22px] pb-5" id="apply">
        <h2 className="plaque-frame relative -top-6 mx-auto mb-2 flex max-w-[500px] items-center justify-center gap-3 px-2 py-1 text-[38px] leading-[1.1]">
          <ChestIcon size={34} />
          <span>SUBMIT YOUR INVENTORY</span>
          <EmeraldIcon size={30} />
        </h2>
        <p className="-mt-4 mb-4 text-center text-[#444]">
          FILL ALL SLOTS TO APPLY FOR THE INTERNSHIP QUEST
        </p>

        <form className="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-[14px]" onSubmit={handleSubmit} noValidate>
          <label className="block uppercase">
            Full Name*
            <input
              ref={(el) => {
                fieldRefs.current.name = el;
              }}
              className="pixel-input"
              name="Name"
              autoComplete="name"
              placeholder="Enter full name (e.g., Steve Craft)"
              value={fields.name}
              onChange={(e) => updateField('name', e.target.value)}
              required
            />
          </label>

          <label className="block uppercase">
            Email Address*
            <input
              ref={(el) => {
                fieldRefs.current.email = el;
              }}
              className="pixel-input"
              name="Email"
              type="email"
              autoComplete="email"
              placeholder="steve@crafting.com"
              value={fields.email}
              onChange={(e) => updateField('email', e.target.value)}
              required
            />
          </label>

          <label className="block uppercase">
            Phone*
            <input
              ref={(el) => {
                fieldRefs.current.phone = el;
              }}
              className="pixel-input"
              name="Phone"
              type="tel"
              autoComplete="tel"
              pattern="[+]?[0-9 ]{10,15}"
              value={fields.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              required
            />
          </label>

          <label className="block uppercase">
            College / Year*
            <input
              ref={(el) => {
                fieldRefs.current.collegeYear = el;
              }}
              className="pixel-input"
              name="College/Year"
              value={fields.collegeYear}
              onChange={(e) => updateField('collegeYear', e.target.value)}
              required
            />
          </label>

          <label className="col-span-full block uppercase">
            Interested Field*
            <input
              ref={(el) => {
                fieldRefs.current.interestedField = el;
              }}
              className="pixel-input"
              name="Interested Field"
              placeholder="e.g., Frontend, Backend, AI & ML, Design"
              value={fields.interestedField}
              onChange={(e) => updateField('interestedField', e.target.value)}
              required
            />
          </label>

          <label className="col-span-full block uppercase">
            Portfolio / GitHub URL (optional)
            <input
              ref={(el) => {
                fieldRefs.current.portfolio = el;
              }}
              className="pixel-input"
              name="Portfolio"
              type="url"
              placeholder="https://"
              value={fields.portfolio}
              onChange={(e) => updateField('portfolio', e.target.value)}
            />
          </label>

          <label
            className={`drop-zone col-span-full block cursor-pointer border-[3px] border-dashed border-[#888] p-4 text-center text-[24px] uppercase wrap-anywhere ${
              isDragging ? 'bg-[#bbf7d0]' : ''
            }`}
            onDragEnter={(e) => handleDrag(e, true)}
            onDragOver={(e) => handleDrag(e, true)}
            onDragLeave={(e) => handleDrag(e, false)}
            onDrop={handleDrop}
          >
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileChange}
            />
            <span className="font-pixel block">
              {resume
                ? formatResumeLabel({ name: resume.name, size: resume.size })
                : 'DROP PDF RESUME HERE*'}
            </span>
            <small className="block text-[16px] normal-case">
              PDF format only (.pdf, max 10 MB) — owner receives it as a PDF
            </small>
          </label>

          <label className="col-span-full block uppercase">
            Why join our quest? (optional)
            <textarea
              ref={(el) => {
                fieldRefs.current.pitch = el;
              }}
              className="pixel-input"
              name="Pitch"
              rows={3}
              maxLength={600}
              placeholder="Describe your skills, projects, and crafting experience..."
              value={fields.pitch}
              onChange={(e) => updateField('pitch', e.target.value)}
            />
          </label>

          {error ? (
            <div className="col-span-full text-[#991b1b]" role="alert">
              {error}
            </div>
          ) : null}

          <button
            className="quest-btn quest-btn-green col-span-full px-7 py-1.5 text-[36px] disabled:opacity-70"
            type="submit"
            disabled={isSubmitting}
          >
            <span>{isSubmitting ? 'PREPARING PDF...' : 'SEND VIA WHATSAPP'}</span>
            <EmeraldIcon size={26} />
          </button>
        </form>

        <p className="mt-3 text-center text-[14px]">
          ♡♡♡♥♥♥ READY TO TRANSMIT PDF DIRECTLY TO WHATSAPP
        </p>
      </div>

      {toast ? (
        <div
          className="fixed right-4 bottom-4 left-4 z-10 mx-auto max-w-[560px] border-4 border-[#55AA55] bg-[#18181B] p-4 text-white wrap-anywhere"
          role="status"
        >
          <p>
            {toast.pdfUrl ? (
              <>
                PDF ready! Your resume <strong>{toast.resumeName}</strong> is linked inside the
                WhatsApp message so the owner receives the PDF directly.
              </>
            ) : (
              <>
                Application ready! Open WhatsApp below, attach <strong>{toast.resumeName}</strong>{' '}
                in PDF format, and hit send.
              </>
            )}
          </p>
          <div className="mt-2 flex flex-wrap gap-4">
            <a
              className="cursor-pointer text-[#86efac] underline"
              href={toast.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open WhatsApp Chat
            </a>
            {toast.pdfUrl ? (
              <a
                className="cursor-pointer text-[#86efac] underline"
                href={toast.pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open PDF
              </a>
            ) : null}
            {canSharePdfFile(toast.resumeFile) ? (
              <button
                className="cursor-pointer bg-transparent text-[#86efac] underline"
                type="button"
                onClick={handleSharePdf}
              >
                Share PDF Directly
              </button>
            ) : null}
            <button
              className="cursor-pointer bg-transparent text-[#86efac] underline"
              type="button"
              onClick={handleCopy}
            >
              {copied ? 'Copied!' : 'Copy Message'}
            </button>
            <button
              className="cursor-pointer bg-transparent text-[#86efac] underline"
              type="button"
              onClick={() => setToast(null)}
            >
              Close
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
