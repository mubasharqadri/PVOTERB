import type { NextConfig } from 'next';
const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  serverExternalPackages: ['pdfkit', 'sharp', 'read-excel-file'],
  outputFileTracingIncludes: {
    '/api/portal': [
      './manuals/*.md',
      './node_modules/@fontsource/noto-sans/files/noto-sans-latin-400-normal.woff',
      './node_modules/@fontsource/noto-sans/files/noto-sans-latin-700-normal.woff',
      './node_modules/@expo-google-fonts/noto-sans-arabic/400Regular/*.ttf',
      './node_modules/@expo-google-fonts/noto-sans-arabic/700Bold/*.ttf',
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Permissions-Policy', value: 'geolocation=(), microphone=(), camera=()' },
        ],
      },
    ];
  },
};
export default nextConfig;
