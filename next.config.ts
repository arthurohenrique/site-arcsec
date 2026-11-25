import path from 'node:path';
import type { NextConfig } from 'next';

// React usa eval() só em desenvolvimento (reconstrução de call stacks); produção segue sem 'unsafe-eval'.
const isDev = process.env.NODE_ENV === 'development';

const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      // 'unsafe-inline': script da abertura no <head> e runtime do Next.
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
      "style-src 'self' 'unsafe-inline'",
      // texturas do palco e imagens estáticas são servidas do próprio site
      "img-src 'self' data:",
      "font-src 'self'",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      'upgrade-insecure-requests',
    ].join('; '),
  },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), interest-cohort=(), payment=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // sem o selo "N" do Next no canto da tela em desenvolvimento: a jornada é revisada como fica no ar
  devIndicators: false,
  turbopack: { root: path.join(__dirname) },
  // O motor da jornada é imperativo (WebGL + canvas). O modo estrito montaria duas vezes em desenvolvimento
  // e perderia o contexto WebGL na desmontagem de teste.
  reactStrictMode: false,
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/journey/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
    ];
  },
};

export default nextConfig;
