import { z } from 'zod';
import sharp from 'sharp';
import { ageOn, digits, latinDigits, genders, statuses, today, type VoterDraft } from '@/lib/model';
import { ensure, Fault, text, title, past, date, id, pageFields } from './common';

const cnic = z
  .string()
  .trim()
  .regex(/^[\d٠-٩۰-۹ -]+$/u, 'Enter a numeric CNIC.')
  .transform(digits)
  .refine((s) => s.length === 13, 'CNIC must contain exactly 13 digits.');
const member = z.object({
  name: title(),
  relation: title(50),
  cnic: cnic.or(z.literal('')),
  voter: z.boolean(),
});
export const voterSchema = z.object({
  name: title(),
  fatherName: text(),
  cnic,
  issueDate: past.or(z.literal('')),
  expiryDate: date.or(z.literal('')),
  lifetime: z.boolean(),
  ntn: text(30),
  gender: z.enum(genders),
  dob: past,
  mobile: text(25)
    .transform(latinDigits)
    .refine(
      (v) => !v || (/^[+\d ().-]+$/.test(v) && digits(v).length >= 7 && digits(v).length <= 15),
      'Enter a valid phone number.',
    ),
  education: text(100),
  occupation: text(100),
  business: text(150),
  disability: text(200),
  photo: z.string().max(4300000),
  house: text(40),
  street: text(80),
  permanentAddress: text(400),
  currentAddress: text(400),
  city: text(100),
  country: title(80),
  constituencyId: id,
  status: z.enum(statuses),
  memberSince: past,
  deathDate: past.or(z.literal('')),
  family: z.array(member).max(50),
  notes: text(1000),
});
export function parseVoter(data: unknown): VoterDraft {
  const v = voterSchema.parse(data);
  if (v.country.toLowerCase() === 'pakistan' || v.country === 'پاکستان') v.country = 'Pakistan';
  ensure(v.country === 'Pakistan' || v.city, 'City is required for voters living abroad.');
  ensure((ageOn(v.dob, v.deathDate || today()) ?? 0) >= 18, 'A voter must be at least 18 years old.');
  ensure(v.memberSince >= v.dob, 'Membership cannot precede the date of birth.');
  if (v.lifetime) v.expiryDate = '';
  if (v.issueDate) ensure(v.issueDate >= v.dob, 'CNIC issue date cannot precede birth.');
  if (v.expiryDate)
    ensure(v.expiryDate > (v.issueDate || v.dob), 'Expiry must be after the CNIC issue date.');
  if (v.status !== 'Deceased') v.deathDate = '';
  else
    ensure(
      v.deathDate && v.deathDate >= v.memberSince && v.deathDate >= v.issueDate,
      'Enter a date of death on or after membership and CNIC issue.',
    );
  const cnics = [v.cnic, ...v.family.map((f) => f.cnic).filter(Boolean)];
  ensure(new Set(cnics).size === cnics.length, 'Each person in this household must have a different CNIC.');
  return v;
}
export async function cleanPhoto(value: string) {
  if (!value) return '';
  ensure(/^data:image\/(?:jpeg|png|webp);base64,/.test(value), 'Choose a JPEG, PNG or WebP photo.');
  const bytes = Buffer.from(value.slice(value.indexOf(',') + 1), 'base64');
  ensure(bytes.length <= 3 * 1024 * 1024, 'Photos must be 3 MB or less.');
  try {
    const source = sharp(bytes, { limitInputPixels: 24000000 });
    const info = await source.metadata();
    ensure(
      info.format === 'jpeg' || info.format === 'webp' || info.format === 'png',
      'Unsupported image format.',
    );
    const image = await source
      .autoOrient()
      .resize(480, 480, { fit: 'inside', withoutEnlargement: true })
      .flatten({ background: '#fff' })
      .jpeg({ quality: 86 })
      .toBuffer();
    return 'data:image/jpeg;base64,' + image.toString('base64');
  } catch {
    throw new Fault('Use a valid JPEG, PNG or WebP photo under 24 megapixels.');
  }
}
export const filters = pageFields
  .extend({
    seat: id.or(z.literal('')).default(''),
    status: z.enum([...statuses, '']).default(''),
    residence: z.enum(['', 'Pakistan', 'Abroad']).default(''),
    special: z.enum(['', 'Expiring', 'Transferred', 'Accessibility']).default(''),
    archive: z.boolean().default(false),
    start: date.or(z.literal('')).default(''),
    end: date.or(z.literal('')).default(''),
  })
  .refine((f) => !f.end || !f.start || f.start <= f.end, 'End date must be on or after start date.');
export type Filter = z.infer<typeof filters>;
