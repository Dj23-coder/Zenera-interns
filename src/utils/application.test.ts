import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
  formatFileSize,
  formatResumeLabel,
  hasPdfHeader,
  isValidResumeFile,
  MAX_RESUME_BYTES,
  sanitizePdfFilename,
  validateApplication,
  type ApplicationFields,
} from './application.ts';
import {
  buildWhatsAppCaption,
  parseApplicationHeader,
  validateCloudApiConfig,
} from './resumeDelivery.ts';

const VALID_FIELDS: ApplicationFields = {
  name: 'Steve Craft',
  email: 'steve@crafting.com',
  phone: '+91 93537 39983',
  collegeYear: 'RNSIT / 4th Year',
  interestedField: 'Frontend, AI & ML',
  portfolio: 'https://github.com/stevecraft',
  pitch: 'Built pixel-perfect web apps.',
};

test('isValidResumeFile accepts only PDF files and rejects doc/docx/other types', () => {
  assert.equal(isValidResumeFile('resume.pdf'), true);
  assert.equal(isValidResumeFile('CV.PDF', 'application/pdf'), true);
  assert.equal(isValidResumeFile('resume.pdf', 'application/msword'), false);
  assert.equal(isValidResumeFile('my-cv.doc'), false);
  assert.equal(isValidResumeFile('my-cv.docx'), false);
  assert.equal(isValidResumeFile('photo.png'), false);
});

test('hasPdfHeader verifies real %PDF- magic bytes', () => {
  const validHeader = new TextEncoder().encode('%PDF-1.7\n...');
  const fakeHeader = new TextEncoder().encode('PK\x03\x04docx-data');
  assert.equal(hasPdfHeader(validHeader), true);
  assert.equal(hasPdfHeader(fakeHeader), false);
  assert.equal(hasPdfHeader(new Uint8Array([0x25, 0x50])), false);
});

test('sanitizePdfFilename removes path segments and unsafe characters', () => {
  assert.equal(sanitizePdfFilename('../../../etc/passwd.pdf'), 'passwd.pdf');
  assert.equal(sanitizePdfFilename('Steve Craft Resume (2026).PDF'), 'Steve-Craft-Resume-2026.pdf');
  assert.equal(sanitizePdfFilename('   '), 'resume.pdf');
});

test('formatFileSize formats KB and MB cleanly', () => {
  assert.equal(formatFileSize(1024), '1 KB');
  assert.equal(formatFileSize(500), '1 KB');
  assert.equal(formatFileSize(204800), '200 KB');
  assert.equal(formatFileSize(1572864), '1.5 MB');
  assert.equal(formatResumeLabel({ name: 'cv.pdf', size: 2048 }), 'cv.pdf (2 KB)');
});

test('validateApplication rejects invalid inputs, non-PDF files, and oversized PDFs', () => {
  assert.equal(validateApplication({ ...VALID_FIELDS, name: '   ' }, { name: 'cv.pdf', size: 100 }).field, 'name');
  assert.equal(validateApplication({ ...VALID_FIELDS, email: 'bad' }, { name: 'cv.pdf', size: 100 }).field, 'email');
  assert.equal(validateApplication({ ...VALID_FIELDS, phone: '123' }, { name: 'cv.pdf', size: 100 }).field, 'phone');
  assert.equal(
    validateApplication({ ...VALID_FIELDS, collegeYear: '' }, { name: 'cv.pdf', size: 100 }).field,
    'collegeYear',
  );
  assert.equal(
    validateApplication({ ...VALID_FIELDS, interestedField: '' }, { name: 'cv.pdf', size: 100 }).field,
    'interestedField',
  );
  assert.equal(
    validateApplication({ ...VALID_FIELDS, portfolio: 'javascript:alert(1)' }, { name: 'cv.pdf', size: 100 }).field,
    'portfolio',
  );
  assert.equal(validateApplication(VALID_FIELDS, null).field, 'resume');
  assert.equal(validateApplication(VALID_FIELDS, { name: 'resume.docx', size: 100 }).field, 'resume');
  assert.equal(
    validateApplication(VALID_FIELDS, { name: 'huge.pdf', size: MAX_RESUME_BYTES + 1 }).field,
    'resume',
  );
});

test('validateApplication passes for valid fields and optional blanks', () => {
  assert.deepEqual(
    validateApplication({ ...VALID_FIELDS, portfolio: '', pitch: '' }, { name: 'resume.pdf', size: 10240 }),
    { valid: true },
  );
});

test('buildWhatsAppMessage and buildWhatsAppUrl include sanitized PDF name and optional PDF link', () => {
  const pdfUrl = 'https://example.com/api/resumes/550e8400-e29b-41d4-a716-446655440000.pdf';
  const msg = buildWhatsAppMessage({ ...VALID_FIELDS, portfolio: '   ', pitch: '' }, 'steve.pdf', pdfUrl);
  assert.equal(msg.includes('*Name:* Steve Craft'), true);
  assert.equal(msg.includes('*Portfolio:*'), false);
  assert.equal(msg.includes('*Pitch:*'), false);
  assert.equal(msg.includes('*Resume (PDF):* steve.pdf'), true);
  assert.equal(msg.includes(`*Download PDF:* ${pdfUrl}`), true);

  const unsafeMsg = buildWhatsAppMessage(VALID_FIELDS, 'steve.pdf', 'javascript:alert(1)');
  assert.equal(unsafeMsg.includes('*Download PDF:*'), false);

  const url = buildWhatsAppUrl(VALID_FIELDS, 'steve.pdf', pdfUrl);
  assert.equal(url.startsWith('https://wa.me/919353739983?text='), true);
  assert.equal(url.includes(encodeURIComponent(pdfUrl)), true);

  assert.deepEqual(validateApplication(VALID_FIELDS), { valid: true });
  const noResumeMsg = buildWhatsAppMessage(VALID_FIELDS);
  assert.equal(noResumeMsg.includes('*Resume (PDF):*'), false);
  assert.equal(noResumeMsg.includes('*Download PDF:*'), false);
});

test('parseApplicationHeader decodes valid payload and rejects malformed input', () => {
  const encoded = encodeURIComponent(JSON.stringify(VALID_FIELDS));
  assert.deepEqual(parseApplicationHeader(encoded), VALID_FIELDS);
  assert.equal(parseApplicationHeader(undefined), null);
  assert.equal(parseApplicationHeader('%not-valid'), null);
});

test('buildWhatsAppCaption truncates safely at 1024 chars and preserves overflowText', () => {
  const short = buildWhatsAppCaption(VALID_FIELDS, 'steve.pdf');
  assert.equal(short.overflowText, null);
  assert.equal(short.caption.length <= 1024, true);

  const long = buildWhatsAppCaption({ ...VALID_FIELDS, pitch: 'A'.repeat(1200) }, 'steve.pdf');
  assert.equal(long.caption.length, 1024);
  assert.equal(long.caption.endsWith('...'), true);
  assert.equal(long.overflowText !== null && long.overflowText.length > 1024, true);
});

test('validateCloudApiConfig enforces numeric phoneNumberId and valid owner digits', () => {
  assert.equal(validateCloudApiConfig({}), null);
  assert.equal(
    validateCloudApiConfig({
      WHATSAPP_ACCESS_TOKEN: 'tok',
      WHATSAPP_PHONE_NUMBER_ID: 'abc/../../evil',
    }),
    null,
  );
  assert.deepEqual(
    validateCloudApiConfig({
      WHATSAPP_ACCESS_TOKEN: 'tok',
      WHATSAPP_PHONE_NUMBER_ID: '1234567890',
      WHATSAPP_OWNER_NUMBER: '+91 93537 39983',
    }),
    {
      accessToken: 'tok',
      phoneNumberId: '1234567890',
      ownerNumber: '919353739983',
    },
  );
});
