import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/noto-sans-arabic/arabic-400.css';
import '@fontsource/noto-sans-arabic/arabic-600.css';
import '@fontsource/noto-sans-arabic/arabic-700.css';
import { LanguageProvider } from '@/client/language';
import { direction, language, translate } from '@/lib/locale';
import './globals.css';

async function preference() {
  return language((await cookies()).get('vr_language')?.value);
}
export async function generateMetadata(): Promise<Metadata> {
  const locale = await preference();
  return {
    title: `Paradise VoteRoll — ${translate(locale, 'Voter Management System')}`,
    description:
      locale === 'ur'
        ? 'پیراڈائز ووٹ رول میں ووٹرز کے ریکارڈ تک محفوظ رسائی۔'
        : 'Secure access to the Paradise VoteRoll voter management workspace.',
    robots: { index: false, follow: false },
  };
}
export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await preference();
  return (
    <html lang={locale} dir={direction(locale)}>
      <body>
        <LanguageProvider initial={locale}>{children}</LanguageProvider>
      </body>
    </html>
  );
}
