import type { NextConfig } from 'next';
import { join } from 'path';

const nextConfig: NextConfig = {
  outputFileTracingRoot: join(__dirname),
  async redirects() {
    return [
      { source: '/about.php', destination: '/about-us', permanent: false },
      { source: '/legal/tos', destination: '/legal/terms', permanent: true },
      { source: '/legal/tos/', destination: '/legal/terms', permanent: true },
    ];
  },
  // CDN note (docs/PRODUCTION_READINESS.md § CDN): Cloudflare caches /assets/* at the edge
  // when the origin allows it. Filenames are not content-hashed, so keep a modest TTL.
  async headers() {
    const isProd = process.env.NODE_ENV === 'production';
    const scriptSrc = [
      "'self'",
      "'unsafe-inline'",
      ...(isProd ? [] : ["'unsafe-eval'"]),
      'https://unpkg.com',
      'https://cdn.jsdelivr.net',
      'https://checkout.razorpay.com',
    ].join(' ');
    const csp = [
      "default-src 'self'",
      `script-src ${scriptSrc}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://cdn.jsdelivr.net https://unpkg.com",
      "font-src 'self' https://fonts.gstatic.com https://cdn.jsdelivr.net https://unpkg.com data:",
      "img-src 'self' data: blob: https://i.ibb.co https://i.postimg.cc https://pzcredorra.b-cdn.net https://*.amazonaws.com https://*.r2.cloudflarestorage.com",
      "media-src 'self' https://cdn.pixabay.com blob:",
      "connect-src 'self' https://api.razorpay.com https://lumberjack.razorpay.com https://accounts.google.com",
      "frame-src 'self' https://api.razorpay.com https://checkout.razorpay.com https://accounts.google.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self' https://accounts.google.com",
      "frame-ancestors 'self'",
    ].join('; ');

    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
        ],
      },
      {
        source: '/assets/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=86400, stale-while-revalidate=604800',
          },
        ],
      },
    ];
  },
  async rewrites() {
    // Same-origin Garud Nest API (via Next proxy). Do not proxy to legacy garudhub.com.
    return [
      {
        source: '/api/v1/:path*',
        destination: '/platform-api/v1/:path*',
      },
      {
        source: '/api/enquiry',
        destination: '/platform-api/v1/enquiries',
      },
    ];
  },
};

export default nextConfig;
