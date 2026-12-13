export const reports = {
  register: {
    title: 'Voter register',
    description: 'Registration details, voter numbers and contact information.',
  },
  summary: {
    title: 'Constituency summary',
    description: 'Active, inactive, deceased and overseas counts by seat.',
  },
  movements: {
    title: 'Vote transfers',
    description: 'Previous and new constituency, reference and transfer date.',
  },
  expiry: { title: 'CNIC expiry', description: 'Expired cards and cards expiring within 90 days.' },
  overseas: {
    title: 'Overseas voters',
    description: 'Voters currently living outside Pakistan, by country and city.',
  },
  deceased: { title: 'Deceased voters', description: 'Death and registration dates for deceased members.' },
  families: {
    title: 'Family members',
    description: 'Household relationships, family CNICs and voter members.',
  },
  accessibility: {
    title: 'Accessibility needs',
    description: 'Declared disability and assistance requirements.',
  },
  checks: {
    title: 'Identity verification',
    description: 'CNIC, face and thumb verification requests and outcomes.',
  },
  demographics: { title: 'Age & gender', description: 'Age group and gender totals across the register.' },
} as const;
export type ReportKey = keyof typeof reports;
export const reportKeys = Object.keys(reports) as ReportKey[];
export const modules = {
  dashboard: 'Dashboard',
  voters: 'Voters',
  transfers: 'Vote transfers',
  seats: 'Constituencies',
  identity: 'Verification',
  audit: 'Audit trail',
  users: 'Users',
  roles: 'Roles & permissions',
  docs: 'Documentation',
} as const;
export type Menu = keyof typeof modules | 'reports';
export type Area = keyof typeof modules | ReportKey;
export const actions = ['view', 'add', 'update', 'delete', 'print', 'export', 'import'] as const;
export type Action = (typeof actions)[number];
export type Grants = Partial<Record<Area, Action[]>>;
export const forms: Area[] = [
  'dashboard',
  'voters',
  'transfers',
  'seats',
  'identity',
  'users',
  'roles',
  'audit',
  'docs',
];
export const areas = [...forms, ...reportKeys];
export function available(area: Area): readonly Action[] {
  if (area === 'voters') return actions;
  if (area === 'dashboard' || area === 'docs') return ['view'];
  if (area === 'transfers') return ['view', 'add'];
  if (area === 'identity') return ['view', 'add', 'update'];
  if (area === 'users' || area === 'roles' || area === 'seats') return ['view', 'add', 'update', 'delete'];
  return ['view', 'print', 'export'];
}
export function allGrants(): Grants {
  return Object.fromEntries(areas.map((id) => [id, [...available(id)]]));
}
export type Account = {
  id: string;
  username: string;
  name: string;
  roleId: string;
  role: string;
  admin: boolean;
  grants: Grants;
  mustChange: boolean;
  expires: number;
};
export function allowed(who: Account, key: Area, action: Action = 'view') {
  return who.admin || Boolean(who.grants[key]?.includes('view') && who.grants[key]?.includes(action));
}
export type Role = {
  id: string;
  name: string;
  description: string;
  grants: Grants;
  admin: boolean;
  count: number;
};
export type Operator = {
  id: string;
  username: string;
  name: string;
  roleId: string;
  role: string;
  admin: boolean;
  active: boolean;
  lastLogin: string | null;
  resetRequested: string | null;
  lockedUntil: string | null;
  mustChange: boolean;
};
export type Seat = {
  id: string;
  code: string;
  name: string;
  district: string;
  province: string;
  count: number;
};
export const provinces = [
  'Punjab',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Balochistan',
  'Islamabad Capital Territory',
  'Gilgit-Baltistan',
  'Azad Jammu & Kashmir',
];
export const statuses = ['Active', 'Inactive', 'Deceased'] as const;
export const genders = ['Male', 'Female', 'Other', 'Not specified'] as const;
export type Family = { name: string; relation: string; cnic: string; voter: boolean };
export const blankFamily: Family = { name: '', relation: '', cnic: '', voter: false };
export const emptyVoter = {
  name: '',
  fatherName: '',
  cnic: '',
  issueDate: '',
  expiryDate: '',
  lifetime: false,
  ntn: '',
  gender: 'Not specified' as (typeof genders)[number],
  dob: '',
  mobile: '',
  education: '',
  occupation: '',
  business: '',
  disability: '',
  photo: '',
  house: '',
  street: '',
  permanentAddress: '',
  currentAddress: '',
  city: '',
  country: 'Pakistan',
  constituencyId: '',
  status: 'Active' as (typeof statuses)[number],
  memberSince: '',
  deathDate: '',
  family: [] as Family[],
  notes: '',
};
export type VoterDraft = typeof emptyVoter;
export type Voter = VoterDraft & {
  id: string;
  number: number;
  version: number;
  seat: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
};
export type VoterRow = Pick<
  Voter,
  | 'id'
  | 'number'
  | 'version'
  | 'name'
  | 'cnic'
  | 'seat'
  | 'status'
  | 'city'
  | 'country'
  | 'memberSince'
  | 'mobile'
  | 'dob'
  | 'deletedAt'
  | 'constituencyId'
>;
export type Page<T> = { rows: T[]; total: number; page: number; size: number };
export type Move = {
  id: string;
  voterId: string;
  name: string;
  number: number;
  from: string;
  to: string;
  date: string;
  reference: string;
  note: string;
  by: string;
};
export const methods = { cnic: 'CNIC', face: 'Face', thumb: 'Thumb' } as const;
export type Method = keyof typeof methods;
export const outcomes = ['Queued', 'Pending', 'Verified', 'Failed', 'Cancelled', 'Superseded'] as const;
export type Check = {
  id: string;
  voterId: string;
  name: string;
  number: number;
  method: Method;
  state: (typeof outcomes)[number];
  by: string;
  createdAt: string;
  checkedAt: string | null;
  reference: string;
  actionUrl: string;
};
export type Profile = { voter: Voter; moves: Move[]; checks: Check[]; links: Record<string, string> };
export type Counts = {
  total: number;
  active: number;
  abroad: number;
  expiring: number;
  transfers: number;
  deceased: number;
  chart: { label: string; value: number }[];
  latest: VoterRow[];
  requests: number;
};
export type Audit = {
  actorId: string | null;
  id: number;
  actor: string;
  event: string;
  area: string;
  detail: string;
  createdAt: string;
};
export type Locale = 'en' | 'ur';
export const maskable: (ReportKey | 'voters' | 'audit')[] = [
  'register',
  'expiry',
  'deceased',
  'families',
  'overseas',
  'accessibility',
  'voters',
];
export type Report = {
  locale?: Locale;
  title: string;
  columns: string[];
  data: string[][];
  widths?: number[];
  by: string;
  time: string;
  orientation: 'landscape' | 'portrait';
  caption: string;
};
export const documents = {
  'USER-GUIDE': ['User guide', 'All options, workflows and reports'],
  INSTALLATION: ['Installation', 'Web hosting, Windows and Linux'],
  UPDATE: ['Update guide', 'Backups, upgrades and rollback'],
  TECHNICAL: ['Technical reference', 'Architecture, security and verification gateway'],
} as const;
export type DocKey = keyof typeof documents;
export function today() {
  return new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
}
export function ageOn(dob: string, date = today()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  return Number(date.slice(0, 4)) - Number(dob.slice(0, 4)) - (date.slice(5) < dob.slice(5) ? 1 : 0);
}
export function fmtDate(s: string | null, locale: Locale = 'en') {
  if (!s) return '—';
  return new Date(s).toLocaleDateString(locale === 'ur' ? 'ur-PK' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Karachi',
  });
}
export function fmtTime(s: string | Date | null, locale: Locale = 'en') {
  if (!s) return '—';
  return new Date(s).toLocaleString(locale === 'ur' ? 'ur-PK' : 'en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: locale === 'en',
    timeZone: 'Asia/Karachi',
  });
}
export function refNo(n: number) {
  return `VR-${String(n).padStart(6, '0')}`;
}
export function latinDigits(s: string) {
  return s.replace(/[٠-٩۰-۹]/gu, (c) => String(c.charCodeAt(0) % 16));
}
export function digits(s: string) {
  return latinDigits(s).replace(/\D/g, '');
}
export function fmtCnic(raw: string) {
  const s = digits(raw).slice(0, 13);
  return [s.slice(0, 5), s.slice(5, 12), s.slice(12)].filter(Boolean).join('-');
}
export function maskCnic(raw: string) {
  return raw ? `•••••-••••${raw.slice(-4, -1)}-${raw.slice(-1)}` : '—';
}
export function initials(s: string) {
  return s
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
}
