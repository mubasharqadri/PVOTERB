# Paradise VoteRoll · پیراڈائز ووٹ رول

Version 1.1 · English / اردو

A login-only voter registry for authorized staff, built with Next.js App Router, PostgreSQL and Drizzle ORM. Choose English or Urdu at sign-in or from the header. Each report supports a localized screen view, A4 PDF/print, Excel and UTF-8 CSV. The report and documentation languages can be set independently. The existing Export permission covers CSV and Excel. Voter uploads are XLSX only.

یہ مجاز عملے کے لیے ووٹرز کے اندراج کا نظام ہے۔ سائن ان یا بالائی پٹی میں انگریزی یا اردو منتخب کریں۔ رپورٹ اور رہنما کی زبان الگ بھی رکھی جا سکتی ہے۔ رپورٹس اسکرین، پی ڈی ایف، پرنٹ، ایکسل اور CSV میں دستیاب ہیں۔ ووٹرز کی فہرست صرف ایکسل سے درآمد ہوتی ہے۔

| Guide | اردو |
|---|---|
| [Installation: web, Windows and Linux](manuals/INSTALLATION.md) | [تنصیب](manuals/INSTALLATION.ur.md) |
| [Options, forms, permissions and reports](manuals/USER-GUIDE.md) | [صارف کی رہنمائی](manuals/USER-GUIDE.ur.md) |
| [Technical reference and verification bridge](manuals/TECHNICAL.md) | [تکنیکی حوالہ](manuals/TECHNICAL.ur.md) |
| [Updates, backups and rollback](manuals/UPDATE.md) | [اپ ڈیٹ، بیک اپ اور بحالی](manuals/UPDATE.ur.md) |

The guides are also available after sign-in under Documentation. Use the private setup console once per fresh database. No shared password is shipped. Upgrading from 1.0 does not require fresh provisioning or a schema change. Review existing Export grants before enabling CSV. Obtain the required authorizations, secure hosting and backups, and complete independent security and privacy checks before using live records. This software does not cast ballots, change official registrations or independently verify identity. An approved provider bridge is required for live NADRA and biometric checks.

تمام رہنما سائن ان کے بعد دستاویزات میں موجود ہیں۔ پہلے سے استعمال شدہ ڈیٹا بیس پر ابتدائی تنصیب نہ دہرائیں۔ نسخہ 1.0 سے اپ ڈیٹ کے لیے جدول بدلنے کی ضرورت نہیں۔ اصل ریکارڈ سے پہلے قانونی اجازت، محفوظ میزبانی اور بیک اپ یقینی بنائیں۔ یہ نظام سرکاری ووٹ منتقل نہیں کرتا۔ براہ راست تصدیق کے لیے منظور شدہ ادارے کا رابطہ ضروری ہے۔
