import type { Locale } from './model';
import { urdu } from './urdu';

const messages: Record<string, string> = {
  'No menu is assigned to this role. Contact your administrator.':
    'اس کردار کے لیے کوئی مینو مقرر نہیں ہے۔ منتظم سے رابطہ کریں۔',
  'The new passwords do not match.': 'نئے پاس ورڈ ایک جیسے نہیں ہیں۔',
  'Passwords do not match.': 'پاس ورڈ ایک جیسے نہیں ہیں۔',
  'Something went wrong. Try again.': 'خرابی پیش آئی۔ دوبارہ کوشش کریں۔',
  'Cannot reach the server. Check your connection and try again.':
    'سرور سے رابطہ نہیں ہوا۔ کنکشن چیک کر کے دوبارہ کوشش کریں۔',
  'The request failed. Please try again.': 'درخواست ناکام ہو گئی۔ دوبارہ کوشش کریں۔',
  'Preparing your A4 PDF…': 'اے فور پی ڈی ایف تیار ہو رہی ہے…',
  'Pop-ups blocked. Open the downloaded PDF to print it.':
    'پاپ اپ بند ہیں۔ پرنٹ کے لیے ڈاؤن لوڈ کی گئی پی ڈی ایف کھولیں۔',
  'Print-ready PDF opened.': 'پرنٹ کے لیے پی ڈی ایف کھل گئی۔',
  'Download ready.': 'فائل ڈاؤن لوڈ کے لیے تیار ہے۔',
  'Choose a file no larger than 3 MB.': '3 ایم بی تک کی فائل منتخب کریں۔',
  'Could not read the file.': 'فائل نہیں پڑھی جا سکی۔',
  'Choose an Excel .xlsx workbook.': 'ایکسل کی .xlsx فائل منتخب کریں۔',
  'Select a JPEG, PNG or WebP.': 'JPEG، PNG یا WebP منتخب کریں۔',
  'Complete the required registration fields, including a 13-digit CNIC.':
    'اندراج کے تمام ضروری خانے بھریں اور 13 ہندسوں کا شناختی کارڈ نمبر درج کریں۔',
  'Enter the current country and city for an overseas voter.':
    'بیرون ملک مقیم ووٹر کا موجودہ ملک اور شہر درج کریں۔',
  'Provide a name, relationship and, if entered, a 13-digit CNIC for each family member.':
    'خاندان کے ہر فرد کا نام اور رشتہ درج کریں۔ شناختی کارڈ نمبر دیں تو تمام 13 ہندسے لکھیں۔',
  'Search for and select a voter.': 'ووٹر تلاش کر کے منتخب کریں۔',
  'You cannot manage or assign permissions beyond your own role.':
    'آپ اپنے کردار سے زیادہ اختیارات تفویض یا تبدیل نہیں کر سکتے۔',
  'Use your profile to change your own password.': 'پاس ورڈ تبدیل کرنے کے لیے اپنی پروفائل استعمال کریں۔',
  'User not found.': 'صارف نہیں ملا۔',
  'The owner account is protected. Use the private admin console to recover it.':
    'مالک کا اکاؤنٹ محفوظ ہے۔ بحالی کے لیے نجی ایڈمن کنسول استعمال کریں۔',
  'Username is reserved or cannot be changed.': 'یہ صارف نام مخصوص ہے یا تبدیل نہیں کیا جا سکتا۔',
  'Choose an existing role.': 'کوئی موجودہ کردار منتخب کریں۔',
  'An initial password is required.': 'ابتدائی پاس ورڈ ضروری ہے۔',
  'Role not found.': 'کردار نہیں ملا۔',
  'System roles and your own role are protected.': 'نظام کے کردار اور آپ کا اپنا کردار محفوظ ہیں۔',
  'View access is required for other permissions.': 'دیگر اختیارات کے لیے مشاہدے کی اجازت ضروری ہے۔',
  'Import requires Add access.': 'درآمد کے لیے اضافے کی اجازت ضروری ہے۔',
  'Choose at least one menu or report.': 'کم از کم ایک مینو یا رپورٹ منتخب کریں۔',
  'Your role does not allow this action.': 'آپ کے کردار میں اس عمل کی اجازت نہیں۔',
  'Choose a valid record.': 'درست ریکارڈ منتخب کریں۔',
  'Unexpected control character.': 'غیر مجاز حرف موجود ہے۔',
  'This field is required.': 'یہ خانہ ضروری ہے۔',
  'Use a valid date in YYYY-MM-DD format.': 'درست تاریخ سال، مہینہ، دن (YYYY-MM-DD) کی ترتیب میں لکھیں۔',
  'Enter a date after 1899.': '1899 کے بعد کی تاریخ درج کریں۔',
  'This date cannot be in the future.': 'آئندہ کی تاریخ درج نہیں کی جا سکتی۔',
  'This record changed in another session. Reopen it to see the latest version.':
    'ریکارڈ کسی اور سیشن میں تبدیل ہو گیا ہے۔ تازہ معلومات کے لیے دوبارہ کھولیں۔',
  'Narrow the filters to 10,000 voters or fewer per workbook.':
    'فلٹر سے فائل میں ووٹرز کی تعداد 10,000 یا اس سے کم کریں۔',
  'Workbook is too large. Use the supplied template.': 'فائل بہت بڑی ہے۔ فراہم کردہ نمونہ استعمال کریں۔',
  'Use one worksheet per import.': 'ہر درآمد کے لیے ایک ہی شیٹ استعمال کریں۔',
  'Remove spreadsheet formulas. Only literal values are accepted.':
    'تمام فارمولے ہٹائیں۔ صرف اصل قدریں درج کریں۔',
  'Keep the sheet within 1,000 data rows. Remove extra formatted rows.':
    'شیٹ میں زیادہ سے زیادہ 1,000 قطاریں رکھیں۔ زائد قطاریں نکالیں۔',
  'Cannot read this workbook. Use an unprotected .xlsx file based on the template.':
    'فائل نہیں پڑھی جا سکی۔ نمونے کے مطابق بغیر پاس ورڈ کی .xlsx فائل دیں۔',
  'File must be 3 MB or less.': 'فائل زیادہ سے زیادہ 3 ایم بی ہو۔',
  'Supply between 1 and 1,000 voter rows below the header.':
    'عنوان کے نیچے 1 سے 1,000 ووٹرز کی قطاریں درج کریں۔',
  'Lifetime CNIC should be Yes or No.': 'تاحیات شناختی کارڈ کے لیے ہاں یا نہیں درج کریں۔',
  'Unknown constituency code. Create it in Constituencies first.':
    'حلقے کا کوڈ موجود نہیں۔ پہلے انتخابی حلقوں میں شامل کریں۔',
  'CNIC appears more than once in this workbook.': 'شناختی کارڈ نمبر فائل میں ایک سے زیادہ مرتبہ موجود ہے۔',
  'Invalid family JSON or cell value.': 'خاندان کا JSON یا خانے کی قدر درست نہیں۔',
  'CNIC already registered (check Deleted as well).': 'شناختی کارڈ پہلے ہی درج ہے۔ حذف شدہ فہرست بھی دیکھیں۔',
  'The workbook contains no voters.': 'فائل میں کوئی ووٹر نہیں۔',
  'Duplicate or missing column. Use the supplied template.':
    'خانہ موجود نہیں یا دو بار درج ہے۔ فراہم کردہ نمونہ استعمال کریں۔',
  'Record consent before requesting verification.': 'تصدیق کی درخواست سے پہلے رضامندی درج کریں۔',
  'Select an eligible voter.': 'اہل ووٹر منتخب کریں۔',
  'Verification not found.': 'تصدیقی درخواست نہیں ملی۔',
  'Request is already closed. Refresh the queue.': 'درخواست پہلے ہی بند ہے۔ قطار تازہ کریں۔',
  'An authorized verification gateway has not been configured.': 'مجاز تصدیقی گیٹ وے ترتیب نہیں دیا گیا۔',
  'Consent is over 24 hours old. Cancel this request and obtain fresh consent.':
    'رضامندی کو 24 گھنٹے گزر گئے۔ درخواست منسوخ کر کے دوبارہ رضامندی لیں۔',
  'The provider could not confirm a result. This record has not been verified. Try again later.':
    'ادارے سے نتیجہ نہیں ملا۔ تصدیق نہیں ہوئی۔ بعد میں کوشش کریں۔',
  'The request changed. Refresh the verification queue.': 'درخواست تبدیل ہو گئی ہے۔ تصدیقی قطار تازہ کریں۔',
  'Voter not found.': 'ووٹر نہیں ملا۔',
  'Use Vote transfers to change constituency.': 'حلقہ بدلنے کے لیے ووٹ کی منتقلی استعمال کریں۔',
  'Membership cannot begin after a transfer.': 'رکنیت منتقلی کے بعد شروع نہیں ہو سکتی۔',
  'Death cannot precede an existing transfer.': 'تاریخ وفات درج شدہ منتقلی سے پہلے نہیں ہو سکتی۔',
  'This record is no longer available.': 'یہ ریکارڈ اب دستیاب نہیں۔',
  'Constituency not found.': 'حلقہ نہیں ملا۔',
  'Enter a short constituency code.': 'حلقے کا مختصر کوڈ درج کریں۔',
  'Select a different constituency.': 'دوسرا حلقہ منتخب کریں۔',
  'Choose the receiving constituency.': 'نیا حلقہ منتخب کریں۔',
  'Transfer date cannot precede membership or an earlier transfer.':
    'تاریخ منتقلی رکنیت یا پچھلی منتقلی سے پہلے نہیں ہو سکتی۔',
  'Choose a smaller date range or constituency. A single report supports 10,000 rows.':
    'مختصر مدت یا ایک حلقہ منتخب کریں۔ رپورٹ کی حد 10,000 قطاریں ہے۔',
  'Choose a valid constituency.': 'درست حلقہ منتخب کریں۔',
  'Use 3–80 letters, digits, periods, @, dashes or underscores.':
    '3 سے 80 انگریزی حروف، ہندسے، نقطے، @، ڈیش یا انڈر سکور استعمال کریں۔',
  'Use at least 12 characters.': 'کم از کم 12 حروف استعمال کریں۔',
  'Too many attempts. Wait a minute and try again.': 'بہت زیادہ کوششیں۔ ایک منٹ بعد دوبارہ کوشش کریں۔',
  'Incorrect username or password, or account temporarily locked. Try again or request help.':
    'صارف نام یا پاس ورڈ غلط ہے، یا اکاؤنٹ عارضی طور پر مقفل ہے۔ دوبارہ کوشش کریں یا مدد طلب کریں۔',
  'The new password must be different.': 'نیا پاس ورڈ پرانے سے مختلف ہونا چاہیے۔',
  'The current password is incorrect.': 'موجودہ پاس ورڈ درست نہیں۔',
  'Enter a numeric CNIC.': 'شناختی کارڈ نمبر ہندسوں میں درج کریں۔',
  'CNIC must contain exactly 13 digits.': 'شناختی کارڈ نمبر پورے 13 ہندسوں کا ہونا چاہیے۔',
  'Enter a valid phone number.': 'درست فون نمبر درج کریں۔',
  'City is required for voters living abroad.': 'بیرون ملک مقیم ووٹر کے لیے شہر ضروری ہے۔',
  'A voter must be at least 18 years old.': 'ووٹر کی عمر کم از کم 18 سال ہونی چاہیے۔',
  'Membership cannot precede the date of birth.': 'رکنیت تاریخ پیدائش سے پہلے نہیں ہو سکتی۔',
  'CNIC issue date cannot precede birth.': 'شناختی کارڈ کا اجرا پیدائش سے پہلے نہیں ہو سکتا۔',
  'Expiry must be after the CNIC issue date.': 'میعاد شناختی کارڈ کے اجرا کے بعد ختم ہونی چاہیے۔',
  'Enter a date of death on or after membership and CNIC issue.':
    'تاریخ وفات رکنیت اور شناختی کارڈ کے اجرا کے دن یا اس کے بعد کی درج کریں۔',
  'Each person in this household must have a different CNIC.':
    'خاندان کے ہر فرد کا شناختی کارڈ نمبر الگ ہونا چاہیے۔',
  'Choose a JPEG, PNG or WebP photo.': 'JPEG، PNG یا WebP تصویر منتخب کریں۔',
  'Photos must be 3 MB or less.': 'تصویر زیادہ سے زیادہ 3 ایم بی کی ہو۔',
  'Unsupported image format.': 'تصویر کی قسم قابل قبول نہیں۔',
  'Use a valid JPEG, PNG or WebP photo under 24 megapixels.':
    '24 میگاپکسل سے چھوٹی درست JPEG، PNG یا WebP تصویر استعمال کریں۔',
  'End date must be on or after start date.': 'آخری تاریخ ابتدائی تاریخ کے برابر یا بعد کی ہونی چاہیے۔',
  'Set a new password before continuing.': 'جاری رکھنے سے پہلے نیا پاس ورڈ بنائیں۔',
  'No constituency access.': 'حلقوں تک رسائی نہیں۔',
  'Unknown action.': 'نامعلوم عمل۔',
  'Use the Paradise VoteRoll application.': 'پیراڈائز ووٹ رول ایپ استعمال کریں۔',
  'Cross-origin requests are not allowed.': 'دوسری ویب سائٹ کی درخواست کی اجازت نہیں۔',
  'Upload is too large.': 'فائل بہت بڑی ہے۔',
  'Your session has ended. Sign in again.': 'آپ کا سیشن ختم ہو گیا۔ دوبارہ سائن ان کریں۔',
  'Check your data and try again.': 'معلومات دیکھ کر دوبارہ کوشش کریں۔',
  'This CNIC is already registered. Check the deleted list as well.':
    'یہ شناختی کارڈ پہلے ہی درج ہے۔ حذف شدہ فہرست بھی دیکھیں۔',
  'There is already an open request for this method.': 'اس طریقے کی ایک درخواست پہلے سے موجود ہے۔',
  'That username, name or code is already in use.': 'یہ صارف نام، نام یا کوڈ پہلے سے موجود ہے۔',
  'A linked record is missing or in use. Check existing assignments, deleted records and transfer history.':
    'منسلک ریکارڈ موجود نہیں یا زیر استعمال ہے۔ تفویض کردہ کردار، حذف شدہ ریکارڈ اور منتقلیاں دیکھیں۔',
  'The operation could not be completed. Please try again.': 'عمل مکمل نہیں ہوا۔ دوبارہ کوشش کریں۔',
};
export const auditLabels: Record<string, string> = {
  Users: 'صارفین',
  Roles: 'کردار',
  Voters: 'ووٹرز',
  Security: 'تحفظ',
  Reports: 'رپورٹس',
  Verification: 'تصدیق',
  Transfers: 'منتقلیاں',
  Constituencies: 'انتخابی حلقے',
  'Deleted user': 'صارف حذف کیا',
  'Updated user': 'صارف کی ترمیم',
  'Created user': 'صارف بنایا',
  'Deleted role': 'کردار حذف کیا',
  'Updated role': 'کردار تبدیل کیا',
  'Created role': 'کردار بنایا',
  'Downloaded template': 'نمونہ ڈاؤن لوڈ کیا',
  'Exported voter list': 'ووٹر فہرست برآمد کی',
  'Exported voter CSV': 'ووٹر CSV برآمد کی',
  'Imported Excel list': 'ایکسل فہرست درآمد کی',
  'Checked Excel list': 'ایکسل فہرست جانچی',
  'Viewed verification queue': 'تصدیقی قطار دیکھی',
  'Consent recorded': 'رضامندی درج کی',
  'Gateway unavailable': 'گیٹ وے دستیاب نہیں',
  'Viewed deleted records': 'حذف شدہ ریکارڈ دیکھے',
  'Viewed register': 'رجسٹر دیکھا',
  'Voter lookup': 'ووٹر کی تلاش',
  'Opened voter profile': 'ووٹر کی تفصیلات دیکھیں',
  'Updated voter': 'ووٹر کی ترمیم',
  'Registered voter': 'ووٹر کا اندراج',
  'Restored voter': 'ووٹر بحال کیا',
  'Deleted voter': 'ووٹر حذف کیا',
  'Deleted constituency': 'حلقہ حذف کیا',
  'Updated constituency': 'حلقہ تبدیل کیا',
  'Created constituency': 'حلقہ بنایا',
  'Viewed transfer history': 'منتقلیوں کا ریکارڈ دیکھا',
  'Transferred vote': 'ووٹ منتقل کیا',
  'Viewed report': 'رپورٹ دیکھی',
  'Exported Excel': 'ایکسل برآمد کی',
  'Exported CSV': 'CSV برآمد کی',
  'Exported PDF': 'پی ڈی ایف برآمد کی',
  'Prepared print': 'پرنٹ تیار کیا',
  'Sign-in failed': 'سائن ان ناکام',
  'Signed in': 'سائن ان کیا',
  'Password reset requested': 'نئے پاس ورڈ کی درخواست',
  'Signed out': 'سائن آؤٹ کیا',
  'Password changed': 'پاس ورڈ تبدیل کیا',
  'Access denied': 'رسائی مسترد',
  'Owner password reset': 'مالک کا پاس ورڈ دوبارہ مقرر کیا',
  'Workspace initialized': 'نظام شروع کیا',
  'Request verified': 'درخواست کی تصدیق ہوئی',
  'Request failed': 'درخواست ناکام',
  'Request pending': 'درخواست زیر التوا',
  'Request cancelled': 'درخواست منسوخ کی',
};
const systemTerms: Record<string, string> = {
  'System console': 'سسٹم کنسول',
  Unauthenticated: 'غیر مصدقہ',
  'Role details': 'کردار کی تفصیلات',
  'Other sessions ended': 'دیگر سیشن ختم',
  '7-day session': 'سات دن کا سیشن',
  '8-hour session': 'آٹھ گھنٹے کا سیشن',
  'Temporary password set': 'عارضی پاس ورڈ مقرر کیا',
  'A4 portrait': 'اے فور عمودی',
  'A4 landscape': 'اے فور افقی',
  queued: 'قطار میں',
  en: 'انگریزی',
  ur: 'اردو',
  masked: 'جزوی طور پر پوشیدہ',
};
const fields: Record<string, string> = {
  name: 'Name',
  cnic: 'CNIC',
  fatherName: 'Father or spouse',
  dob: 'Date of birth',
  photo: 'Voter photograph',
  country: 'Country',
  city: 'City',
  family: 'Family',
  status: 'Status',
  memberSince: 'Member since',
  issueDate: 'CNIC issue date',
  expiryDate: 'CNIC expiry date',
  lifetime: 'Lifetime CNIC',
  mobile: 'Mobile',
  street: 'Street #',
  house: 'House #',
  permanentAddress: 'Permanent address',
  currentAddress: 'Current address',
  ntn: 'NTN',
  education: 'Education',
  business: 'Business',
  occupation: 'Occupation',
  disability: 'Disability',
  notes: 'Notes',
  gender: 'Gender',
  deathDate: 'Date of death',
  constituencyId: 'Constituency',
  username: 'Username',
  password: 'Temporary password',
  roleId: 'Role',
  code: 'Code',
  district: 'District',
  province: 'Province / region',
  date: 'Date',
  reference: 'Reference',
  note: 'Notes',
};
const labels = { ...messages, ...urdu };
export const language = (input: unknown): Locale => (input === 'ur' ? 'ur' : 'en');
export const direction = (locale: Locale) => (locale === 'ur' ? 'rtl' : 'ltr');
export function translate(locale: Locale, key: string): string {
  return locale === 'ur' && Object.hasOwn(labels, key) ? labels[key] : key;
}
export function builtIn(locale: Locale, s: string) {
  return [
    'Registration officer',
    'Administrator',
    'Supervisor',
    'System Administrator',
    'Full access to the workspace and security settings.',
    'Manage voter records and transfer registrations.',
    'View the register, constituency reports and audit history.',
  ].includes(s)
    ? translate(locale, s)
    : s;
}
export function feedback(locale: Locale, message: string): string {
  if (locale === 'en') return message;
  if (Object.hasOwn(labels, message)) return labels[message];
  const row = message.match(/^Row (\d+): (.*)$/);
  if (row) return `قطار ${row[1]}: ${feedback(locale, row[2])}`;
  const missing = message.match(/^Missing required column: (.+)\. Use the template\.$/);
  if (missing) return `ضروری کالم موجود نہیں: ${translate(locale, missing[1])}۔ نمونہ استعمال کریں۔`;
  const field = message.match(/^([^:]+): (.+)$/);
  if (field && !/^(Invalid|Too |Expected)/.test(field[1])) {
    const key = field[1].split('.')[0];
    return `${translate(locale, fields[key] || field[1])}: ${feedback(locale, field[2])}`;
  }
  if (/^(Invalid|Too |Expected|Required)/.test(message)) return 'درست قدر درج کریں۔';
  return message;
}
export function auditText(locale: Locale, value: string) {
  return locale === 'ur' && Object.hasOwn(auditLabels, value) ? auditLabels[value] : value;
}
export function auditDetail(locale: Locale, detail: string) {
  if (locale === 'en') return detail;
  return detail
    .split(' · ')
    .map((token) => {
      if (Object.hasOwn(systemTerms, token)) return systemTerms[token];
      const n = token.match(/^(\d+) (rows|voters|problems)$/);
      if (n) return `${n[1]} ${{ rows: 'قطاریں', voters: 'ووٹرز', problems: 'مسائل' }[n[2]]}`;
      const page = token.match(/^page (\d+)$/);
      if (page) return `صفحہ ${page[1]}`;
      if (token.split(', ').every((k) => Object.hasOwn(fields, k)))
        return token
          .split(', ')
          .map((k) => translate(locale, fields[k]))
          .join('، ');
      return translate(locale, token);
    })
    .join(' · ');
}
export function pageLabel(locale: Locale, page: number | string, total: number | string) {
  return locale === 'ur' ? `صفحہ ${page} از ${total}` : `Page ${page} of ${total}`;
}
export function timeLabel(locale: Locale) {
  return locale === 'ur' ? 'پاکستانی وقت' : 'PKT';
}
