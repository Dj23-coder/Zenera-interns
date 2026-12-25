import { useRef, useState, type FormEvent } from 'react';
import {
  buildWhatsAppUrl,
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

export function ApplicationForm() {
  const [fields, setFields] = useState<ApplicationFields>(INITIAL_FIELDS);
  const [error, setError] = useState('');

  const fieldRefs = useRef<
    Partial<Record<keyof ApplicationFields, HTMLInputElement | HTMLTextAreaElement | null>>
  >({});

  const updateField = (key: keyof ApplicationFields, value: string) => {
    setFields((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = trimFields(fields);
    setFields(cleaned);
    setError('');

    const validation = validateApplication(cleaned);
    if (!validation.valid) {
      setError(validation.error ?? 'Please check your application details.');
      if (validation.field && validation.field !== 'resume') {
        fieldRefs.current[validation.field]?.focus();
      }
      return;
    }

    const url = buildWhatsAppUrl(cleaned);
    window.location.href = url;
  };

  return (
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

        <div className="col-span-full border-[3px] border-dashed border-[#888] p-4 text-center text-[18px] text-[#222]">
          Attach your resume PDF separately in the WhatsApp chat and send it.
        </div>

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
          className="quest-btn quest-btn-green col-span-full px-7 py-1.5 text-[36px]"
          type="submit"
        >
          <span>SEND VIA WHATSAPP</span>
          <EmeraldIcon size={26} />
        </button>
      </form>
    </div>
  );
}
